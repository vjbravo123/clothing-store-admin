/**
 * Minimal Gemini client (REST, no SDK). Env:
 *   GEMINI_API_KEY, GEMINI_CHAT_MODEL, GEMINI_VISION_MODEL
 */
export type GeminiTurn = { role: "user" | "model"; text: string };
export type GeminiImage = { mimeType: string; base64: string };

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function geminiChat(opts: {
  systemPrompt: string;
  history: GeminiTurn[];
  userInput: string;
  image?: GeminiImage; // when present the vision model is used
}): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");

  const model = opts.image
    ? process.env.GEMINI_VISION_MODEL || process.env.GEMINI_CHAT_MODEL
    : process.env.GEMINI_CHAT_MODEL;
  if (!model) throw new Error("GEMINI_CHAT_MODEL / GEMINI_VISION_MODEL is not set");

  const userParts: Record<string, unknown>[] = [];
  if (opts.image) userParts.push({ inlineData: { mimeType: opts.image.mimeType, data: opts.image.base64 } });
  userParts.push({ text: opts.userInput || "(the customer sent only an image)" });

  const res = await fetch(`${BASE}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.systemPrompt }] },
      contents: [
        ...opts.history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        { role: "user", parts: userParts },
      ],
      generationConfig: { temperature: 0.7 },
    }),
    signal: AbortSignal.timeout(25_000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${data?.error?.message ?? "request failed"}`);

  const parts: { text?: string; thought?: boolean }[] = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim();
  if (!text) {
    const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "empty response";
    throw new Error(`Gemini returned no text (${why})`);
  }
  return text;
}
