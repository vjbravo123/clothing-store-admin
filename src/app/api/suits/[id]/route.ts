import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { parseSuitInput } from "@/lib/suit-input";
import Suit from "@/models/Suit";

type Ctx = { params: Promise<{ id: string }> };

async function guard(id: string) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isValidObjectId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  return null;
}

export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await guard(id);
  if (denied) return denied;
  try {
    await connectDB();
    const suit = await Suit.findById(id).lean();
    return suit ? NextResponse.json(suit) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Could not reach the database" }, { status: 503 });
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await guard(id);
  if (denied) return denied;
  const parsed = parseSuitInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    await connectDB();
    const update: Record<string, unknown> = { $set: parsed.set };
    const unset: Record<string, ""> = {};
    if (parsed.unsetMrp) unset.mrp = "";
    if (parsed.unsetDiscount) unset.discountPrice = "";
    if (Object.keys(unset).length) update.$unset = unset;
    const suit = await Suit.findByIdAndUpdate(id, update, { new: true }).lean();
    return suit ? NextResponse.json(suit) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Could not save the suit" }, { status: 503 });
  }
}

export async function DELETE(_: Request, { params }: Ctx) {
  const { id } = await params;
  const denied = await guard(id);
  if (denied) return denied;
  try {
    await connectDB();
    await Suit.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete the suit" }, { status: 503 });
  }
}
