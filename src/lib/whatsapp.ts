import { createHmac, timingSafeEqual } from "crypto";

const API_VERSION = () => process.env.WHATSAPP_API_VERSION || "v25.0";

export type WaResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: string; code?: number };

/** Customer phones are stored as 10 digits; WhatsApp wants country code + number. */
export function toWaNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

const HINTS: Record<number, string> = {
  131047:
    "The customer has not messaged you in the last 24 hours, so WhatsApp only allows an approved message template. Set WHATSAPP_TEMPLATE_NAME.",
  131030:
    "This number is not in the allowed recipient list of your Meta app (test mode). Add it under API Setup → To, or move the app to production.",
  190: "The WhatsApp access token has expired or is invalid. Generate a new token and update WHATSAPP_ACCESS_TOKEN.",
};

async function post(payload: Record<string, unknown>): Promise<WaResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    return { ok: false, error: "WhatsApp is not configured (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID)." };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/${API_VERSION()}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...payload }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code: number | undefined = data?.error?.code;
      const message: string = data?.error?.message ?? `WhatsApp API returned HTTP ${res.status}`;
      console.error("WhatsApp send failed:", res.status, JSON.stringify(data?.error ?? data));
      return { ok: false, error: (code && HINTS[code]) || message, code };
    }
    return { ok: true, messageId: data?.messages?.[0]?.id };
  } catch (e) {
    console.error("WhatsApp send error:", e);
    return { ok: false, error: "Could not reach the WhatsApp API. Please try again." };
  }
}

export function sendWhatsAppText(to: string, body: string) {
  return post({ to: toWaNumber(to), type: "text", text: { preview_url: false, body } });
}

function sendWhatsAppTemplate(to: string, name: string, language: string, params: string[]) {
  return post({
    to: toWaNumber(to),
    type: "template",
    template: {
      name,
      language: { code: language },
      components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
    },
  });
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export type ApprovalInfo = {
  customerName: string;
  customerPhone: string;
  suitName: string;
  option?: string;
  price: number;
};

/**
 * Sent when the admin approves a purchase request.
 * - With WHATSAPP_TEMPLATE_NAME set, an approved template is used (needed for
 *   customers who haven't messaged you in the last 24 hours). Body variables:
 *   {{1}} customer name, {{2}} suit name (+ option), {{3}} price.
 * - Without it, a plain text message is sent (only delivered inside the 24h window).
 */
export function sendApprovalMessage(r: ApprovalInfo) {
  const suit = r.option ? `${r.suitName} (${r.option})` : r.suitName;
  const template = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  if (template) {
    return sendWhatsAppTemplate(r.customerPhone, template, process.env.WHATSAPP_TEMPLATE_LANG || "en", [
      r.customerName,
      suit,
      inr(r.price),
    ]);
  }
  return sendWhatsAppText(
    r.customerPhone,
    [
      `Namaste ${r.customerName}! 🙏`,
      "",
      `Your purchase request for *${suit}* at Silai Studio has been *approved* ✅`,
      `Price: ${inr(r.price)}`,
      "",
      "We will call you shortly to confirm payment and delivery. Thank you for choosing Silai Studio! 🧵",
    ].join("\n")
  );
}

/** Downloads an image a customer sent (media id -> temporary URL -> bytes). Max 5 MB. */
export async function downloadWaImage(mediaId: string): Promise<{ mimeType: string; base64: string } | null> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) return null;
  try {
    const auth = { Authorization: `Bearer ${token}` };
    const metaRes = await fetch(`https://graph.facebook.com/${API_VERSION()}/${mediaId}`, {
      headers: auth,
      signal: AbortSignal.timeout(10_000),
    });
    const meta = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok || !meta?.url) return null;
    const fileRes = await fetch(meta.url, { headers: auth, signal: AbortSignal.timeout(20_000) });
    if (!fileRes.ok) return null;
    const buf = Buffer.from(await fileRes.arrayBuffer());
    if (buf.length > 5 * 1024 * 1024) return null;
    return { mimeType: meta.mime_type || "image/jpeg", base64: buf.toString("base64") };
  } catch (e) {
    console.error("WhatsApp media download failed:", e);
    return null;
  }
}

export const AUTO_REPLY_TEXT = () =>
  process.env.WHATSAPP_AUTO_REPLY?.trim() ||
  "Namaste! 🙏 Thank you for messaging Silai Studio.\n\nThis is an automated reply. We have received your message and will get back to you soon.";

/** Checks Meta's X-Hub-Signature-256 header against the raw request body. */
export function verifyMetaSignature(rawBody: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) {
    // Fail closed in production so nobody can forge webhook calls (and burn your message quota).
    if (process.env.NODE_ENV === "production") {
      console.error("WHATSAPP_APP_SECRET is not set – rejecting webhook request.");
      return false;
    }
    return true;
  }
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const received = Buffer.from(header.slice(7));
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function safeEqual(a: string, b: string) {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}
