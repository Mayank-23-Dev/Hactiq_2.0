// src/lib/ai.ts
// Unified multi-provider AI adapter for Hactiq Desktop.
// Supports Groq, OpenAI, Google Gemini, Anthropic Claude, OpenRouter, and local Ollama.

export type AIProviderId =
  | "groq"
  | "openai"
  | "gemini"
  | "anthropic"
  | "openrouter"
  | "ollama";

export interface AIProviderMeta {
  id: AIProviderId;
  label: string;
  keyPlaceholder: string;
  requiresKey: boolean;
  defaultModel: string;
  suggestedModels: string[];
  docsHint: string;
}

export const AI_PROVIDERS: AIProviderMeta[] = [
  {
    id: "groq",
    label: "Groq",
    keyPlaceholder: "gsk_...",
    requiresKey: true,
    defaultModel: "openai/gpt-oss-120b",
    suggestedModels: [
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "llama-3.3-70b-versatile",
    ],
    docsHint: "Fast free-tier keys from console.groq.com",
  },
  {
    id: "openai",
    label: "OpenAI",
    keyPlaceholder: "sk-...",
    requiresKey: true,
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"],
    docsHint: "Keys from platform.openai.com/api-keys",
  },
  {
    id: "gemini",
    label: "Gemini",
    keyPlaceholder: "AIza...",
    requiresKey: true,
    defaultModel: "gemini-2.5-flash",
    suggestedModels: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro"],
    docsHint: "Free keys from aistudio.google.com/apikey",
  },
  {
    id: "anthropic",
    label: "Claude",
    keyPlaceholder: "sk-ant-...",
    requiresKey: true,
    defaultModel: "claude-3-5-haiku-latest",
    suggestedModels: ["claude-3-5-haiku-latest", "claude-3-7-sonnet-latest"],
    docsHint: "Keys from console.anthropic.com",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    keyPlaceholder: "sk-or-...",
    requiresKey: true,
    defaultModel: "openai/gpt-4o-mini",
    suggestedModels: [
      "openai/gpt-4o-mini",
      "google/gemini-2.5-flash",
      "anthropic/claude-3.5-haiku",
      "meta-llama/llama-3.3-70b-instruct:free",
    ],
    docsHint: "One key for 200+ models from openrouter.ai/keys",
  },
  {
    id: "ollama",
    label: "Ollama",
    keyPlaceholder: "No key needed (local)",
    requiresKey: false,
    defaultModel: "llama3.2",
    suggestedModels: ["llama3.2", "qwen2.5", "mistral"],
    docsHint: "Runs locally via http://localhost:11434 — 100% private & free",
  },
];

export interface AIConfig {
  provider: AIProviderId;
  apiKeys: Partial<Record<AIProviderId, string>>;
  models: Partial<Record<AIProviderId, string>>;
  ollamaUrl?: string;
}

const STORAGE_KEY = "hactiq_ai_config";

export function getProviderMeta(id: AIProviderId): AIProviderMeta {
  return AI_PROVIDERS.find((p) => p.id === id) || AI_PROVIDERS[0];
}

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        provider: parsed.provider || "groq",
        apiKeys: parsed.apiKeys || {},
        models: parsed.models || {},
        ollamaUrl: parsed.ollamaUrl || "http://localhost:11434",
      };
    }
  } catch {
    // ignore corrupt local cache
  }
  return {
    provider: "groq",
    apiKeys: {},
    models: {},
    ollamaUrl: "http://localhost:11434",
  };
}

export function saveAIConfig(config: AIConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  window.dispatchEvent(new Event("hactiq:ai-config"));
}

export function getEffectiveApiKey(provider: AIProviderId, fallbackGroqKey?: string): string {
  const cfg = loadAIConfig();
  const saved = (cfg.apiKeys[provider] || "").trim();
  if (saved) return saved;
  if (provider === "groq" && fallbackGroqKey) return fallbackGroqKey.trim();
  return "";
}

export function getEffectiveModel(provider: AIProviderId): string {
  const cfg = loadAIConfig();
  const saved = (cfg.models[provider] || "").trim();
  return saved || getProviderMeta(provider).defaultModel;
}

export function isAIConfigured(fallbackGroqKey?: string): boolean {
  const cfg = loadAIConfig();
  const meta = getProviderMeta(cfg.provider || "groq");
  if (!meta.requiresKey) return true;
  return Boolean(getEffectiveApiKey(cfg.provider || "groq", fallbackGroqKey));
}

function isAuthError(status: number, message: string): boolean {
  return (
    status === 401 ||
    status === 403 ||
    /invalid api key|invalid_api_key|incorrect api key|authentication|api_key_invalid/i.test(
      message
    )
  );
}

export interface AICallOptions {
  jsonMode?: boolean;
  temperature?: number;
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt: string,
  providerLabel: string,
  extraHeaders?: Record<string, string>,
  options?: AICallOptions
): Promise<string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extraHeaders || {}),
  };
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

  const makeBody = (includeJsonFormat: boolean) => ({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: prompt },
    ],
    temperature: options?.temperature ?? 0.5,
    max_tokens: 2048,
    ...(includeJsonFormat ? { response_format: { type: "json_object" } } : {}),
  });

  let response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(makeBody(Boolean(options?.jsonMode))),
  });

  // Some OpenRouter / Ollama models reject response_format; retry once without it
  if (!response.ok && response.status === 400 && options?.jsonMode) {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(makeBody(false)),
    });
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const msg = errBody?.error?.message || `HTTP ${response.status}`;
    if (isAuthError(response.status, msg)) {
      throw Object.assign(
        new Error(`Invalid ${providerLabel} API key. Update it in Settings → AI Coach.`),
        { fatal: true }
      );
    }
    throw new Error(`${providerLabel}: ${msg}`);
  }

  const data = await response.json();
  return (data?.choices?.[0]?.message?.content || "").trim();
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt: string,
  options?: AICallOptions
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: options?.temperature ?? 0.5,
        maxOutputTokens: 2048,
        ...(options?.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const msg = errBody?.error?.message || `HTTP ${response.status}`;
    if (isAuthError(response.status, msg)) {
      throw Object.assign(
        new Error("Invalid Gemini API key. Update it in Settings → AI Coach."),
        { fatal: true }
      );
    }
    throw new Error(`Gemini: ${msg}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return text.trim();
}

async function callAnthropic(
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt: string,
  options?: AICallOptions
): Promise<string> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      temperature: options?.temperature ?? 0.5,
      system: systemPrompt,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const msg = errBody?.error?.message || `HTTP ${response.status}`;
    if (isAuthError(response.status, msg)) {
      throw Object.assign(
        new Error("Invalid Claude API key. Update it in Settings → AI Coach."),
        { fatal: true }
      );
    }
    throw new Error(`Claude: ${msg}`);
  }

  const data = await response.json();
  const text = data?.content?.[0]?.text || "";
  return text.trim();
}

export async function callActiveAI(
  prompt: string,
  systemPrompt: string,
  fallbackGroqKey?: string,
  preferredModel?: string,
  options?: AICallOptions
): Promise<string> {
  const cfg = loadAIConfig();
  const provider = cfg.provider || "groq";
  const meta = getProviderMeta(provider);
  const apiKey = getEffectiveApiKey(provider, fallbackGroqKey);
  const model = preferredModel && provider === "groq"
    ? preferredModel
    : getEffectiveModel(provider);

  if (meta.requiresKey && !apiKey) {
    throw new Error(`Add your ${meta.label} API key in Settings → AI Coach.`);
  }

  switch (provider) {
    case "groq": {
      const candidates = Array.from(
        new Set([
          cfg.models.groq?.trim() || preferredModel || meta.defaultModel,
          ...meta.suggestedModels,
        ])
      );
      let lastErr: Error | null = null;
      for (const m of candidates) {
        try {
          return await callOpenAICompatible(
            "https://api.groq.com/openai/v1/chat/completions",
            apiKey,
            m,
            prompt,
            systemPrompt,
            "Groq",
            undefined,
            options
          );
        } catch (err: any) {
          if (err?.fatal) throw err;
          lastErr = err;
        }
      }
      throw lastErr || new Error("Could not reach Groq AI.");
    }
    case "openai":
      return callOpenAICompatible(
        "https://api.openai.com/v1/chat/completions",
        apiKey,
        model,
        prompt,
        systemPrompt,
        "OpenAI",
        undefined,
        options
      );
    case "openrouter":
      return callOpenAICompatible(
        "https://openrouter.ai/api/v1/chat/completions",
        apiKey,
        model,
        prompt,
        systemPrompt,
        "OpenRouter",
        { "X-Title": "Hactiq" },
        options
      );
    case "gemini":
      return callGemini(apiKey, model, prompt, systemPrompt, options);
    case "anthropic":
      return callAnthropic(apiKey, model, prompt, systemPrompt, options);
    case "ollama": {
      const base = (cfg.ollamaUrl || "http://localhost:11434").replace(/\/+$/, "");
      return callOpenAICompatible(
        `${base}/v1/chat/completions`,
        "",
        model,
        prompt,
        systemPrompt,
        "Ollama",
        undefined,
        options
      );
    }
  }
}

export async function fetchGroqModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.data || [])
      .map((m: any) => m?.id)
      .filter((id: any) => typeof id === "string" && !/whisper|tts|guard|embed/i.test(id));
  } catch {
    return [];
  }
}

export async function testAIConnection(
  provider: AIProviderId,
  apiKey: string,
  model: string,
  ollamaUrl?: string
): Promise<string> {
  const prompt = "Reply with exactly: OK";
  const system = "You are a connection check. Reply with OK only.";
  switch (provider) {
    case "groq":
      try {
        return await callOpenAICompatible(
          "https://api.groq.com/openai/v1/chat/completions",
          apiKey,
          model,
          prompt,
          system,
          "Groq"
        );
      } catch (err: any) {
        if (/does not exist|not found|access/i.test(err?.message || "")) {
          const live = await fetchGroqModels(apiKey);
          if (live.length > 0) {
            throw new Error(`Model "${model}" unavailable. Try one of: ${live.slice(0, 4).join(", ")}`);
          }
        }
        throw err;
      }
    case "openai":
      return callOpenAICompatible(
        "https://api.openai.com/v1/chat/completions",
        apiKey,
        model,
        prompt,
        system,
        "OpenAI"
      );
    case "openrouter":
      return callOpenAICompatible(
        "https://openrouter.ai/api/v1/chat/completions",
        apiKey,
        model,
        prompt,
        system,
        "OpenRouter",
        { "X-Title": "Hactiq" }
      );
    case "gemini":
      return callGemini(apiKey, model, prompt, system);
    case "anthropic":
      return callAnthropic(apiKey, model, prompt, system);
    case "ollama": {
      const base = (ollamaUrl || "http://localhost:11434").replace(/\/+$/, "");
      return callOpenAICompatible(
        `${base}/v1/chat/completions`,
        "",
        model,
        prompt,
        system,
        "Ollama"
      );
    }
  }
}
