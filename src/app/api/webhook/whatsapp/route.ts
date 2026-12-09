import { after, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { AI_FALLBACK_NON_TEXT, AI_FAILED_TEXT, replyToCustomer } from "@/lib/ai-chat";
import { geminiConfigured } from "@/lib/gemini";
import { AUTO_REPLY_TEXT, downloadWaImage, safeEqual, sendWhatsAppText, verifyMetaSignature } from "@/lib/whatsapp";
import InboundMessage from "@/models/InboundMessage";
import PurchaseRequest from "@/models/PurchaseRequest";

// Public on purpose (Meta calls it) – no admin session here. Protected by the verify token + signature.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The AI answer is produced after Meta gets its 200, and may take a while. On Vercel-like hosts this is the
// longest the background work may run (seconds); on your own server/`next start` there is no such limit.
export const maxDuration = 300;

/** Meta's "Verify and save" step: echo hub.challenge when the verify token matches. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  const token = sp.get("hub.verify_token");
  if (expected && sp.get("hub.mode") === "subscribe" && token && safeEqual(token, expected)) {
    return new Response(sp.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

type WaMessage = {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  image?: { id: string; mime_type?: string; caption?: string };
};
type WaStatus = {
  id: string; // wamid of the message we sent
  status: "sent" | "delivered" | "read" | "failed" | string;
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
};
type WaChangeValue = {
  messages?: WaMessage[];
  statuses?: WaStatus[];
  contacts?: { wa_id: string; profile?: { name?: string } }[];
};

const RANK: Record<string, number> = { none: 0, sent: 1, delivered: 2, read: 3 };

/** Save Meta's delivery result (delivered / read / failed + reason) on the purchase request it belongs to. */
async function applyStatus(st: WaStatus) {
  const failed = st.status === "failed";
  const err = st.errors?.[0];
  const reason = failed
    ? `${err?.code ? `(#${err.code}) ` : ""}${err?.error_data?.details || err?.message || err?.title || "Delivery failed"}`
    : undefined;
  const at = new Date();

  // 1) "We received your request" message, sent by the customer website.
  if (failed) {
    await PurchaseRequest.updateOne(
      { ackMessageId: st.id },
      { $set: { ackStatus: "failed", ackError: reason, ackErrorCode: err?.code } }
    );
  } else if (RANK[st.status]) {
    // never downgrade (e.g. a late "sent" after "delivered")
    const lower = Object.keys(RANK).filter((k) => RANK[k] < RANK[st.status]);
    await PurchaseRequest.updateOne(
      { ackMessageId: st.id, ackStatus: { $in: lower } },
      {
        $set: { ackStatus: st.status, ...(st.status === "delivered" ? { ackDeliveredAt: at } : {}) },
        $unset: { ackError: "", ackErrorCode: "" },
      }
    );
  }

  // 2) Approval message sent from this admin site: only a failure needs attention.
  if (failed) {
    await PurchaseRequest.updateOne(
      { whatsappMessageId: st.id },
      { $set: { whatsappStatus: "failed", whatsappError: reason } }
    );
  }
  if (failed) console.error("WhatsApp delivery failed:", st.id, reason);
}

/** AI answer for text and photos; the generic auto-reply is only a fallback if the AI is off or fails. */
async function buildReply(msg: WaMessage, profileName?: string): Promise<string> {
  const isText = msg.type === "text" && !!msg.text?.body;
  const isImage = msg.type === "image" && !!msg.image?.id;
  if (!isText && !isImage) return geminiConfigured() ? AI_FALLBACK_NON_TEXT : AUTO_REPLY_TEXT();
  if (!geminiConfigured()) return AUTO_REPLY_TEXT();
  try {
    const image = isImage ? await downloadWaImage(msg.image!.id) : null;
    if (isImage && !image) return "Sorry, I could not open that photo. Please send it again 🙏";
    return await replyToCustomer({
      phone: msg.from,
      profileName,
      text: (msg.text?.body ?? msg.image?.caption ?? "").slice(0, 2000),
      image: image ?? undefined,
    });
  } catch (e) {
    console.error("AI reply failed:", e);
    return AI_FAILED_TEXT;
  }
}

/**
 * One customer's messages are answered strictly one after another (in the order they were sent),
 * while different customers are handled in parallel.
 */
const queues = new Map<string, Promise<void>>();
function enqueue(phone: string, job: () => Promise<void>) {
  const next = (queues.get(phone) ?? Promise.resolve()).then(job, job).finally(() => {
    if (queues.get(phone) === next) queues.delete(phone);
  });
  queues.set(phone, next);
  after(next); // keeps the work alive after the response has been sent
}

/** Incoming messages and delivery statuses. Always answers 200 so Meta doesn't keep retrying. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 403 });
  }

  try {
    const body = JSON.parse(raw);
    if (body?.object !== "whatsapp_business_account") return NextResponse.json({ ok: true });

    await connectDB();

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value: WaChangeValue = change?.value ?? {};
        // Delivery results for messages we sent (the reason a message never arrived is here).
        for (const st of value.statuses ?? []) {
          try {
            await applyStatus(st);
          } catch (e) {
            console.error("WhatsApp status update failed:", e);
          }
        }

        for (const msg of value.messages ?? []) {
          if (msg.type === "reaction") continue;

          // Meta retries on slow responses; the unique waMessageId makes this idempotent.
          let saved;
          try {
            saved = await InboundMessage.create({
              waMessageId: msg.id,
              from: msg.from,
              profileName: value.contacts?.find((c) => c.wa_id === msg.from)?.profile?.name,
              type: msg.type,
              text: (msg.text?.body ?? msg.image?.caption)?.slice(0, 2000),
            });
          } catch (e) {
            if ((e as { code?: number }).code === 11000) continue; // already handled
            throw e;
          }

          // Answered in the background so Meta gets its 200 straight away (no retries), however long Gemini takes.
          const profileName = value.contacts?.find((c) => c.wa_id === msg.from)?.profile?.name;
          const messageId = saved._id;
          enqueue(msg.from, async () => {
            try {
              const reply = await sendWhatsAppText(msg.from, await buildReply(msg, profileName));
              if (reply.ok) await InboundMessage.updateOne({ _id: messageId }, { $set: { autoReplied: true } });
            } catch (e) {
              console.error("WhatsApp reply job failed:", e);
            }
          });
        }
      }
    }
  } catch (e) {
    console.error("WhatsApp webhook error:", e);
  }
  return NextResponse.json({ ok: true });
}