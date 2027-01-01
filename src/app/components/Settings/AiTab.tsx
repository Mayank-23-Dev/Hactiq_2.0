// src/app/components/Settings/AiTab.tsx
import { useState, useEffect } from "react";
import { useApp } from "../../store";
import { useAuth } from "../../../contexts/AuthContext";
import { Switch } from "@/app/components/ui/switch";
import { Eye, EyeOff, Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AI_PROVIDERS,
  type AIProviderId,
  getProviderMeta,
  loadAIConfig,
  saveAIConfig,
  testAIConnection,
} from "../../../lib/ai";

const AI_FEATURES = [
  { id: "naturalLanguageEntry", label: "Natural language entry", description: "Parse plain text into goal title, category, and priority." },
  { id: "voiceEntry", label: "Voice entry", description: "Dictate goals using your microphone (uses OS browser prompt)." },
  { id: "autoCategorization", label: "Auto-tag & rename", description: "Refine goal title and assign matching category & priority." },
  { id: "dailyBriefing", label: "Daily briefing", description: "Show a short AI summary on Today." },
  { id: "smartRescheduling", label: "Smart rescheduling", description: "Suggest whether to carry forward or break down missed goals." },
  { id: "autoReflection", label: "Auto-reflection", description: "Add a short reflection note when completing a goal." },
  { id: "aiInsights", label: "AI summary in Insights", description: "Analyze recent trends and suggest next steps." },
  { id: "smartTemplates", label: "Smart plan suggestions", description: "Offer to save a recurring goal as a reusable plan." },
  { id: "goalDecomposition", label: "Goal decomposition", description: "Break large goals into smaller subtasks." },
  { id: "predictiveAlert", label: "Streak risk alert", description: "Warn if recent patterns suggest a missed day ahead." },
];

export function AiTab() {
  const { groqApiKey, setGroqApiKey, aiFeaturesConfig, toggleAiFeature } = useApp();
  const { uid } = useAuth();

  const [config, setConfig] = useState(() => loadAIConfig());
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<"idle" | "ok" | "error">("idle");
  const [copiedMcp, setCopiedMcp] = useState(false);

  const activeProvider: AIProviderId = config.provider;
  const meta = getProviderMeta(activeProvider);
  const activeKey =
    config.apiKeys[activeProvider] !== undefined
      ? config.apiKeys[activeProvider] || ""
      : activeProvider === "groq"
      ? groqApiKey || ""
      : "";
  const activeModel = config.models[activeProvider] || meta.defaultModel;

  useEffect(() => {
    setTestState("idle");
  }, [activeProvider, activeKey, activeModel]);

  const updateConfig = (next: typeof config) => {
    setConfig(next);
    saveAIConfig(next);
  };

  const handleSelectProvider = (id: AIProviderId) => {
    updateConfig({ ...config, provider: id });
  };

  const handleKeyChange = (val: string) => {
    const next = {
      ...config,
      apiKeys: { ...config.apiKeys, [activeProvider]: val },
    };
    setConfig(next);
  };

  const handleSave = () => {
    const trimmed = activeKey.trim();
    const next = {
      ...config,
      apiKeys: { ...config.apiKeys, [activeProvider]: trimmed },
      models: { ...config.models, [activeProvider]: activeModel.trim() || meta.defaultModel },
    };
    saveAIConfig(next);
    setConfig(next);
    if (activeProvider === "groq") {
      setGroqApiKey(trimmed);
    }
    toast.success(`${meta.label} settings saved`);
  };

  const handleTest = async () => {
    if (meta.requiresKey && !activeKey.trim()) {
      toast.error(`Enter a ${meta.label} API key first`);
      return;
    }
    setTesting(true);
    setTestState("idle");
    try {
      await testAIConnection(
        activeProvider,
        activeKey.trim(),
        activeModel.trim() || meta.defaultModel,
        config.ollamaUrl
      );
      setTestState("ok");
      toast.success(`${meta.label} connected successfully`);
    } catch (err: any) {
      setTestState("error");
      toast.error(err?.message || `Could not connect to ${meta.label}`);
    } finally {
      setTesting(false);
    }
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        hactiq: {
          command: "node",
          args: ["<path-to-hactiq>/mcp-server/index.mjs"],
          env: {
            SUPABASE_URL: "<your-supabase-url>",
            SUPABASE_SERVICE_ROLE_KEY: "<your-own-server-key>",
            HACTIQ_USER_ID: uid || "<your-user-id>",
          },
        },
      },
    },
    null,
    2
  );

  const handleCopyMcp = () => {
    navigator.clipboard.writeText(mcpSnippet);
    setCopiedMcp(true);
    toast.success("MCP config copied to clipboard");
    setTimeout(() => setCopiedMcp(false), 2000);
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          AI Coach
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Use your own API key from any supported provider, or run Ollama locally.
        </p>
      </div>

      {/* Provider Selector + Key + Model */}
      <div className="border-t border-b border-border py-5 space-y-4">
        <div className="space-y-2">
          <p className="text-[12px] font-medium text-foreground">Provider</p>
          <div className="flex flex-wrap gap-1.5">
            {AI_PROVIDERS.map((p) => {
              const selected = activeProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p.id)}
                  className={`h-7 px-3 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#2563eb] text-white border-[#2563eb]"
                      : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">{meta.docsHint}</p>
        </div>

        {/* API Key or Ollama Base URL */}
        {meta.requiresKey ? (
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-foreground block">
              {meta.label} API key
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <input
                  type={showKey ? "text" : "password"}
                  value={activeKey}
                  onChange={(e) => handleKeyChange(e.target.value)}
                  placeholder={meta.keyPlaceholder}
                  className="w-full h-8 pl-3 pr-9 rounded-[8px] border border-border bg-background text-[12px] font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2563eb]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  title={showKey ? "Hide key" : "Show key"}
                >
                  {showKey ? <EyeOff size={13} strokeWidth={1.6} /> : <Eye size={13} strokeWidth={1.6} />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : testState === "ok" ? (
                  <Check size={12} className="text-[#16a34a]" />
                ) : null}
                Test
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="h-8 px-3.5 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer shrink-0"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-foreground block">
              Ollama server URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={config.ollamaUrl || "http://localhost:11434"}
                onChange={(e) => setConfig({ ...config, ollamaUrl: e.target.value })}
                placeholder="http://localhost:11434"
                className="flex-1 min-w-0 h-8 px-3 rounded-[8px] border border-border bg-background text-[12px] font-mono text-foreground focus:outline-none focus:border-[#2563eb]"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer shrink-0"
              >
                {testing ? "Testing..." : "Test"}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="h-8 px-3.5 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer shrink-0"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* Model Picker */}
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-foreground block">Model</label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={activeModel}
              onChange={(e) =>
                updateConfig({
                  ...config,
                  models: { ...config.models, [activeProvider]: e.target.value },
                })
              }
              className="flex-1 min-w-[200px] h-8 px-3 rounded-[8px] border border-border bg-background text-[12px] font-mono text-foreground focus:outline-none focus:border-[#2563eb]"
            />
            <div className="flex flex-wrap gap-1">
              {meta.suggestedModels.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    updateConfig({
                      ...config,
                      models: { ...config.models, [activeProvider]: m },
                    })
                  }
                  className={`h-7 px-2 rounded-[6px] text-[11px] font-mono border transition-colors cursor-pointer ${
                    activeModel === m
                      ? "border-[#2563eb]/40 bg-[#2563eb]/10 text-[#2563eb] dark:text-[#93c5fd]"
                      : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m.split("/").pop()?.replace(":free", " (free)")}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Feature Toggles */}
      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Features
        </p>
        <div className="divide-y divide-border border-t border-b border-border">
          {AI_FEATURES.map((f) => (
            <div key={f.id} className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-foreground">{f.label}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5">{f.description}</p>
              </div>
              <Switch
                checked={aiFeaturesConfig[f.id] ?? false}
                onCheckedChange={(val) => toggleAiFeature(f.id, val)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* MCP Server Config (Self-hosted / Developer) */}
      <div className="space-y-2.5 pt-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[14px] font-medium text-foreground">MCP Server (Optional)</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              For self-hosters and developers: connect AI tools using your own local MCP server. Never share your server key.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyMcp}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer shrink-0"
          >
            {copiedMcp ? <Check size={12} className="text-[#16a34a]" /> : <Copy size={12} />}
            {copiedMcp ? "Copied" : "Copy template"}
          </button>
        </div>
        <pre className="text-[11px] font-mono bg-background border border-border rounded-[10px] p-3.5 overflow-x-auto text-muted-foreground leading-relaxed">
          {mcpSnippet}
        </pre>
      </div>
    </div>
  );
}
