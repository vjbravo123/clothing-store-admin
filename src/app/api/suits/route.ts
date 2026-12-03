import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { parseSuitInput } from "@/lib/suit-input";
import Suit from "@/models/Suit";

export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    return NextResponse.json(await Suit.find().sort({ createdAt: -1 }).lean());
  } catch {
    return NextResponse.json({ error: "Could not reach the database. Check MONGODB_URI." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = parseSuitInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    await connectDB();
    const created = await Suit.create(parsed.set);
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save the suit" }, { status: 503 });
  }
}
