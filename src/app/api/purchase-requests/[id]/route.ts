import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sendApprovalMessage, type WaResult } from "@/lib/whatsapp";
import PurchaseRequest from "@/models/PurchaseRequest";

type Ctx = { params: Promise<{ id: string }> };

/** Saves the outcome of the WhatsApp send on the request and returns the fresh document. */
async function recordWhatsApp(id: string, result: WaResult) {
  return PurchaseRequest.findByIdAndUpdate(
    id,
    result.ok
      ? { $set: { whatsappStatus: "sent", whatsappMessageId: result.messageId, whatsappSentAt: new Date() }, $unset: { whatsappError: "" } }
      : { $set: { whatsappStatus: "failed", whatsappError: result.error } },
    { returnDocument: "after" }
  ).lean();
}

/**
 * PATCH { action: "approve" | "reject" | "resend", finalPrice?: number, adminNote?: string }
 * - approve: pending → approved, then WhatsApp the customer
 * - reject:  pending → rejected (no message is sent)
 * - resend:  re-send the approval WhatsApp for an approved request
 */
export async function PATCH(req: Request, { params }: Ctx) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isValidObjectId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (!["approve", "reject", "resend"].includes(action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  const adminNote = typeof body?.adminNote === "string" ? body.adminNote.trim().slice(0, 500) : undefined;

  try {
    await connectDB();

    if (action === "reject") {
      // Atomic: only a request that is still pending can be rejected.
      const doc = await PurchaseRequest.findOneAndUpdate(
        { _id: id, status: "pending" },
        { $set: { status: "rejected", reviewedAt: new Date(), adminSeen: true, ...(adminNote ? { adminNote } : {}) } },
        { returnDocument: "after" }
      ).lean();
      if (!doc) return NextResponse.json({ error: "This request was already reviewed." }, { status: 409 });
      return NextResponse.json({ request: doc });
    }

    if (action === "approve") {
      const raw = body?.finalPrice;
      if (raw !== undefined && raw !== null && raw !== "" && !(Number.isFinite(Number(raw)) && Number(raw) >= 0)) {
        return NextResponse.json({ error: "Enter a valid final price." }, { status: 400 });
      }
      const finalPrice = raw === undefined || raw === null || raw === "" ? undefined : Number(raw);

      // Atomic: two admins clicking Approve can never send the WhatsApp twice.
      const approved = await PurchaseRequest.findOneAndUpdate(
        { _id: id, status: "pending" },
        {
          $set: {
            status: "approved",
            reviewedAt: new Date(),
            adminSeen: true,
            ...(finalPrice !== undefined ? { finalPrice } : {}),
            ...(adminNote ? { adminNote } : {}),
          },
        },
        { returnDocument: "after" }
      ).lean();
      if (!approved) return NextResponse.json({ error: "This request was already reviewed." }, { status: 409 });

      const result = await sendApprovalMessage({
        customerName: approved.customerName,
        customerPhone: approved.customerPhone,
        suitName: approved.suitName,
        option: approved.option,
        price: approved.finalPrice ?? approved.listedPrice,
      });
      const doc = await recordWhatsApp(id, result);
      return NextResponse.json({ request: doc, whatsapp: result.ok ? { ok: true } : { ok: false, error: result.error } });
    }

    // resend
    const existing = await PurchaseRequest.findOne({ _id: id, status: "approved" }).lean();
    if (!existing) return NextResponse.json({ error: "Only approved requests can be re-sent." }, { status: 409 });
    const result = await sendApprovalMessage({
      customerName: existing.customerName,
      customerPhone: existing.customerPhone,
      suitName: existing.suitName,
      option: existing.option,
      price: existing.finalPrice ?? existing.listedPrice,
    });
    const doc = await recordWhatsApp(id, result);
    return NextResponse.json({ request: doc, whatsapp: result.ok ? { ok: true } : { ok: false, error: result.error } });
  } catch (e) {
    console.error("Purchase request update failed:", e);
    return NextResponse.json({ error: "Could not update the request." }, { status: 503 });
  }
}
