/**
 * Minimal Gemini client (REST, no SDK). Env:
 *   GEMINI_API_KEY, GEMINI_CHAT_MODEL, GEMINI_VISION_MODEL
 *
 * There is deliberately NO request timeout: a slow answer is waited for. Temporary failures
 * (overloaded / rate limited / network hiccup / empty answer) are retried with a growing pause.
 * Permanent failures (bad key, wrong model name, bad request) are thrown straight away.
 */
export type GeminiTurn = { role: "user" | "model"; text: string };
export type GeminiImage = { mimeType: string; base64: string };

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_ATTEMPTS = 6;
const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
class Temporary extends Error {}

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

  const attempt = async (): Promise<string> => {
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
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = `Gemini HTTP ${res.status}: ${data?.error?.message ?? "request failed"}`;
      throw RETRY_STATUS.has(res.status) ? new Temporary(err) : new Error(err);
    }

    const parts: { text?: string; thought?: boolean }[] = data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim();
    if (!text) {
      const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "empty response";
      throw new Temporary(`Gemini returned no text (${why})`);
    }
    return text;
  };

  let lastError: unknown;
  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    try {
      return await attempt();
    } catch (e) {
      lastError = e;
      // Network errors (TypeError from fetch) and Temporary ones are retried; everything else is permanent.
      const retryable = e instanceof Temporary || e instanceof TypeError;
      if (!retryable || i === MAX_ATTEMPTS) break;
      const wait = Math.min(2000 * 2 ** (i - 1), 30_000);
      console.warn(`Gemini attempt ${i}/${MAX_ATTEMPTS} failed (${(e as Error).message}); retrying in ${wait / 1000}s`);
      await sleep(wait);
    }
  }
  throw lastError;
}
