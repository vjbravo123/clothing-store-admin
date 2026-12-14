/**
 * Multi-provider chat client (REST, no SDK) with automatic fail-over.
 * The file name and the `geminiChat` / `geminiConfigured` exports are kept so nothing else changes.
 *
 * Providers are tried in order; the first one that answers wins. A provider is used only when its
 * API key is set, so you can add or remove providers purely through .env.local:
 *
 *   gemini      GEMINI_API_KEY      GEMINI_CHAT_MODEL  GEMINI_VISION_MODEL  GEMINI_FALLBACK_MODEL
 *   groq        GROQ_API_KEY        GROQ_MODEL         GROQ_VISION_MODEL
 *   openrouter  OPENROUTER_API_KEY  OPENROUTER_MODEL   OPENROUTER_VISION_MODEL
 *   cerebras    CEREBRAS_API_KEY    CEREBRAS_MODEL
 *   mistral     MISTRAL_API_KEY     MISTRAL_MODEL
 *
 *   AI_PROVIDER_ORDER   optional, e.g. "gemini,groq,openrouter" (default: all, in the order above)
 *
 * Any key may hold several comma-separated keys (e.g. from different Google projects); each one
 * is its own fail-over entry with its own quota.
 *
 * Fail-over rules: rate limit (429), bad key / model name, or any other error -> next provider
 * immediately. Server errors / network hiccups / empty answers get one quick retry first.
 * A provider that just failed is skipped for COOLDOWN_MS so later messages are not slowed down.
 */
export type GeminiTurn = { role: "user" | "model"; text: string };
export type GeminiImage = { mimeType: string; base64: string };

type Provider = {
  id: string; // for logs only
  kind: "gemini" | "openai"; // openai = any OpenAI-compatible /chat/completions API
  key: string;
  model: string;
  visionModel?: string; // empty -> this provider is skipped for photos
  baseUrl: string;
  headers?: Record<string, string>;
};

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const REQUEST_TIMEOUT_MS = 45_000; // so a hanging provider cannot block fail-over
const COOLDOWN_MS = 60_000;
const RETRY_STATUS = new Set([408, 500, 502, 503, 504]); // 429 is NOT retried: we move on instead
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
class Temporary extends Error {}

const cooldownUntil = new Map<string, number>();

const keysOf = (v?: string) => (v ?? "").split(",").map((k) => k.trim()).filter(Boolean);

function buildProviders(): Provider[] {
  const e = process.env;
  const byName: Record<string, Provider[]> = {
    gemini: [],
    groq: [],
    openrouter: [],
    cerebras: [],
    mistral: [],
  };

  keysOf(e.GEMINI_API_KEY).forEach((key, i) => {
    const chat = e.GEMINI_CHAT_MODEL || "gemini-2.5-flash";
    const n = i + 1;
    byName.gemini.push({
      id: `gemini#${n}/${chat}`, kind: "gemini", key, model: chat,
      visionModel: e.GEMINI_VISION_MODEL || chat, baseUrl: GEMINI_BASE,
    });
    // A second model on the same key has its own quota, so it is a cheap extra safety net.
    const fb = e.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash-lite";
    if (fb !== chat) {
      byName.gemini.push({
        id: `gemini#${n}/${fb}`, kind: "gemini", key, model: fb, visionModel: fb, baseUrl: GEMINI_BASE,
      });
    }
  });

  keysOf(e.GROQ_API_KEY).forEach((key, i) =>
    byName.groq.push({
      id: `groq#${i + 1}`, kind: "openai", key,
      model: e.GROQ_MODEL || "llama-3.3-70b-versatile",
      visionModel: e.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct",
      baseUrl: "https://api.groq.com/openai/v1",
    })
  );

  keysOf(e.OPENROUTER_API_KEY).forEach((key, i) =>
    byName.openrouter.push({
      id: `openrouter#${i + 1}`, kind: "openai", key,
      model: e.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
      visionModel: e.OPENROUTER_VISION_MODEL || "google/gemma-3-27b-it:free",
      baseUrl: "https://openrouter.ai/api/v1",
      headers: { "X-Title": "Silai Studio" },
    })
  );

  keysOf(e.CEREBRAS_API_KEY).forEach((key, i) =>
    byName.cerebras.push({
      id: `cerebras#${i + 1}`, kind: "openai", key,
      model: e.CEREBRAS_MODEL || "gpt-oss-120b",
      baseUrl: "https://api.cerebras.ai/v1",
    })
  );

  keysOf(e.MISTRAL_API_KEY).forEach((key, i) =>
    byName.mistral.push({
      id: `mistral#${i + 1}`, kind: "openai", key,
      model: e.MISTRAL_MODEL || "mistral-small-latest",
      visionModel: e.MISTRAL_MODEL || "mistral-small-latest",
      baseUrl: "https://api.mistral.ai/v1",
    })
  );

  const order = keysOf(e.AI_PROVIDER_ORDER).map((s) => s.toLowerCase());
  const names = order.length ? order : Object.keys(byName);
  return names.flatMap((n) => byName[n] ?? []);
}

export function geminiConfigured() {
  return buildProviders().length > 0;
}

type Req = { systemPrompt: string; history: GeminiTurn[]; userInput: string; image?: GeminiImage };

async function callGemini(p: Provider, r: Req, model: string): Promise<string> {
  const userParts: Record<string, unknown>[] = [];
  if (r.image) userParts.push({ inlineData: { mimeType: r.image.mimeType, data: r.image.base64 } });
  userParts.push({ text: r.userInput || "(the customer sent only an image)" });

  const res = await fetch(`${p.baseUrl}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": p.key },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: r.systemPrompt }] },
      contents: [
        ...r.history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        { role: "user", parts: userParts },
      ],
      generationConfig: { temperature: 0.7 },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = `HTTP ${res.status}: ${data?.error?.message ?? "request failed"}`;
    throw RETRY_STATUS.has(res.status) ? new Temporary(err) : new Error(err);
  }
  const parts: { text?: string; thought?: boolean }[] = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter((x) => x.text && !x.thought).map((x) => x.text).join("").trim();
  if (!text) {
    const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "empty response";
    throw new Temporary(`no text (${why})`);
  }
  return text;
}

async function callOpenAI(p: Provider, r: Req, model: string): Promise<string> {
  const userContent = r.image
    ? [
        { type: "image_url", image_url: { url: `data:${r.image.mimeType};base64,${r.image.base64}` } },
        { type: "text", text: r.userInput || "(the customer sent only an image)" },
      ]
    : r.userInput;

  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}`, ...p.headers },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({
      model,
      temperature: 0.7,
      messages: [
        { role: "system", content: r.systemPrompt },
        ...r.history.map((m) => ({ role: m.role === "model" ? "assistant" : "user", content: m.text })),
        { role: "user", content: userContent },
      ],
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.error === "string" ? data.error : data?.error?.message;
    const err = `HTTP ${res.status}: ${msg ?? "request failed"}`;
    throw RETRY_STATUS.has(res.status) ? new Temporary(err) : new Error(err);
  }
  const text = String(data?.choices?.[0]?.message?.content ?? "").trim();
  if (!text) throw new Temporary(`no text (${data?.choices?.[0]?.finish_reason || "empty response"})`);
  return text;
}

async function tryProvider(p: Provider, r: Req): Promise<string> {
  const model = r.image ? p.visionModel! : p.model;
  const call = p.kind === "gemini" ? callGemini : callOpenAI;
  for (let i = 1; ; i++) {
    try {
      return await call(p, r, model);
    } catch (e) {
      // Timeouts / network errors (TypeError, TimeoutError, AbortError) count as temporary too.
      const name = (e as Error)?.name;
      const temporary = e instanceof Temporary || e instanceof TypeError || name === "TimeoutError" || name === "AbortError";
      if (!temporary || i >= 2) throw e;
      await sleep(1500);
    }
  }
}

export async function geminiChat(opts: Req): Promise<string> {
  let providers = buildProviders();
  if (opts.image) providers = providers.filter((p) => p.visionModel);
  if (!providers.length) {
    throw new Error(
      "No AI provider configured: set at least one of GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, CEREBRAS_API_KEY, MISTRAL_API_KEY"
    );
  }

  // Healthy providers first (configured order); recently failed ones go last as a final resort.
  const now = Date.now();
  const healthy = providers.filter((p) => (cooldownUntil.get(p.id) ?? 0) <= now);
  const cooling = providers.filter((p) => (cooldownUntil.get(p.id) ?? 0) > now);

  const errors: string[] = [];
  for (const p of [...healthy, ...cooling]) {
    try {
      const text = await tryProvider(p, opts);
      cooldownUntil.delete(p.id);
      return text;
    } catch (e) {
      const msg = (e as Error).message;
      errors.push(`${p.id}: ${msg}`);
      cooldownUntil.set(p.id, Date.now() + COOLDOWN_MS);
      console.warn(`AI provider ${p.id} failed (${msg}); trying the next one`);
    }
  }
  throw new Error(`All AI providers failed -> ${errors.join(" | ")}`);
}