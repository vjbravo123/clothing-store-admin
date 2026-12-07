import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import PurchaseRequest from "@/models/PurchaseRequest";

const STATUSES = ["pending", "approved", "rejected"];

export async function GET(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const status = new URL(req.url).searchParams.get("status") ?? "pending";
  if (!STATUSES.includes(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  try {
    await connectDB();
    const [requests, grouped] = await Promise.all([
      PurchaseRequest.find({ status }).sort({ createdAt: -1 }).limit(200).lean(),
      PurchaseRequest.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);
    const counts = { pending: 0, approved: 0, rejected: 0 } as Record<string, number>;
    for (const g of grouped) counts[g._id] = g.n;
    return NextResponse.json({ requests, counts });
  } catch {
    return NextResponse.json({ error: "Could not reach the database. Check MONGODB_URI." }, { status: 503 });
  }
}

/** PATCH { action: "mark-seen" } – clears the "new" state once the admin has opened the inbox. */
export async function PATCH(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (body?.action !== "mark-seen") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  try {
    await connectDB();
    await PurchaseRequest.updateMany({ adminSeen: false }, { $set: { adminSeen: true } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not reach the database." }, { status: 503 });
  }
}
