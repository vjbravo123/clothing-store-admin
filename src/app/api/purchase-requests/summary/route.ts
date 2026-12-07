import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import PurchaseRequest from "@/models/PurchaseRequest";

export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    const [pending, unseen] = await Promise.all([
      PurchaseRequest.countDocuments({ status: "pending" }),
      PurchaseRequest.countDocuments({ status: "pending", adminSeen: false }),
    ]);
    return NextResponse.json({ pending, unseen }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach the database." }, { status: 503 });
  }
}
