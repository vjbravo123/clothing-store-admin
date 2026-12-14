/**
 * Multi-provider chat client (REST, no SDK) with automatic fail-over.
 * The file name and the `geminiChat` / `geminiConfigured` exports are kept so nothing else changes.
 *
 * Providers are tried in order; the first one that answers wins. A provider is used only when its
 * API key is set in .env.local. Only KEYS live in env; the model lists are in MODELS below
 * (edit them there when a provider retires a model).
 *
 *   GEMINI_API_KEY   GROQ_API_KEY   OPENROUTER_API_KEY   (MISTRAL_API_KEY optional, needs credit)
 *   AI_PROVIDER_ORDER   optional, e.g. "gemini,groq,openrouter"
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
  text: boolean; // can answer text messages
  vision: boolean; // can answer photos
  baseUrl: string;
  headers?: Record<string, string>;
};

/** Models per provider, tried in this order. `text` = chat, `vision` = photos. Edit here, not in env. */
const MODELS: Record<string, { text: string[]; vision: string[] }> = {
  gemini: {
    text: ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"],
    vision: ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"],
  },
  groq: {
    text: ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-20b"],
    vision: [], // Groq has no vision model in the current list
  },
  openrouter: {
    text: [
      "google/gemma-4-31b-it:free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "google/gemma-4-26b-a4b-it:free",
      "inclusionai/ling-3.2-flash:free",
    ],
    vision: ["google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free"],
  },
  mistral: { text: ["mistral-small-latest"], vision: ["mistral-small-latest"] },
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
  const byName: Record<string, Provider[]> = { gemini: [], groq: [], openrouter: [], mistral: [] };

  // Every model variable may be a comma-separated list: each model is its own fail-over entry,
  // so a retired / unavailable model name cannot take the whole provider down.
  const add = (
    name: string, kind: Provider["kind"], baseUrl: string, keys: string[],
    models: string[], visionModels: string[], headers?: Record<string, string>
  ) => {
    keys.forEach((key, i) => {
      const all = [...new Set([...models, ...visionModels])];
      for (const model of all) {
        byName[name].push({
          id: `${name}#${i + 1}/${model}`, kind, key, model, baseUrl, headers,
          text: models.includes(model), vision: visionModels.includes(model),
        });
      }
    });
  };

  const M = MODELS;
  add("gemini", "gemini", GEMINI_BASE, keysOf(e.GEMINI_API_KEY), M.gemini.text, M.gemini.vision);
  add("groq", "openai", "https://api.groq.com/openai/v1", keysOf(e.GROQ_API_KEY), M.groq.text, M.groq.vision);
  add("openrouter", "openai", "https://openrouter.ai/api/v1", keysOf(e.OPENROUTER_API_KEY),
    M.openrouter.text, M.openrouter.vision, { "X-Title": "Silai Studio" });
  add("mistral", "openai", "https://api.mistral.ai/v1", keysOf(e.MISTRAL_API_KEY), M.mistral.text, M.mistral.vision);

  const order = keysOf(e.AI_PROVIDER_ORDER).map((x) => x.toLowerCase());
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
  const model = p.model;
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
  providers = providers.filter((p) => (opts.image ? p.vision : p.text));
  if (!providers.length) {
    throw new Error(
      "No AI provider configured: set at least one of GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, MISTRAL_API_KEY"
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