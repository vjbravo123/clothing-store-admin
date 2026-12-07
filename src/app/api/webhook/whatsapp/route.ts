import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { AUTO_REPLY_TEXT, safeEqual, sendWhatsAppText, verifyMetaSignature } from "@/lib/whatsapp";
import InboundMessage from "@/models/InboundMessage";

// Public on purpose (Meta calls it) – no admin session here. Protected by the verify token + signature.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

type WaMessage = { id: string; from: string; type: string; text?: { body?: string } };
type WaChangeValue = {
  messages?: WaMessage[];
  contacts?: { wa_id: string; profile?: { name?: string } }[];
};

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
        // Delivery/read "statuses" arrive here too – only real customer messages are handled.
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
              text: msg.text?.body?.slice(0, 2000),
            });
          } catch (e) {
            if ((e as { code?: number }).code === 11000) continue; // already handled
            throw e;
          }

          const reply = await sendWhatsAppText(msg.from, AUTO_REPLY_TEXT());
          if (reply.ok) await InboundMessage.updateOne({ _id: saved._id }, { $set: { autoReplied: true } });
        }
      }
    }
  } catch (e) {
    console.error("WhatsApp webhook error:", e);
  }
  return NextResponse.json({ ok: true });
}
