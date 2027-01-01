import type { AtlasIndex } from "./atlas-index";
import type { CatalogManifest, EcosystemId, Locale, RepoRecord, SkillManifest } from "../types/atlas";

export type BuilderLang = "python" | "typescript" | "go";
export type BuilderPattern = "single" | "multi" | "coding" | "voice" | "local";
export type BuilderIntegration = "mcp" | "workspace" | "firebase" | "cloud-run" | "rag" | "evals";

export interface BuilderConfig {
  preset?: string;
  ecosystem: EcosystemId | "all";
  lang: BuilderLang;
  pattern: BuilderPattern;
  integrations: BuilderIntegration[];
}

export interface BuilderPreset {
  id: string;
  label_en: string;
  label_tr: string;
  desc_en: string;
  desc_tr: string;
  config: BuilderConfig;
  tools: string[];
  skills: string[];
}

export const BUILDER_PRESETS: BuilderPreset[] = [
  {
    id: "adk-workspace",
    label_en: "Google ADK + Workspace",
    label_tr: "Google ADK + Workspace",
    desc_en: "Production multi-agent backend with MCP database access, Workspace CLI, and Cloud Run.",
    desc_tr: "MCP veritabanı erişimi, Workspace CLI ve Cloud Run ile üretim çoklu ajan mimarisi.",
    config: { ecosystem: "google", lang: "python", pattern: "multi", integrations: ["mcp", "workspace", "cloud-run"] },
    tools: ["google/adk-python", "googleapis/python-genai", "googleapis/mcp-toolbox", "googleworkspace/cli", "a2aproject/A2A", "google/skills"],
    skills: ["agent-frameworks", "google-official-skills", "mcp-servers-tools", "workspace-saas-ops", "cloud-run-k8s-deploy"],
  },
  {
    id: "claude-mcp-skills",
    label_en: "Claude Code + MCP + Skills",
    label_tr: "Claude Code + MCP + Skills",
    desc_en: "High-leverage coding harness paired with portable SKILL.md modules and typed MCP servers.",
    desc_tr: "Taşınabilir SKILL.md modülleri ve tipli MCP sunucularıyla güçlü kodlama ortamı.",
    config: { ecosystem: "claude", lang: "typescript", pattern: "coding", integrations: ["mcp", "evals"] },
    tools: ["anthropics/claude-code", "anthropics/skills", "modelcontextprotocol/typescript-sdk", "modelcontextprotocol/servers", "agentskills/agentskills", "promptfoo/promptfoo"],
    skills: ["terminal-coding-agents", "claude-codex-skills", "mcp-sdk-security", "spec-driven-dev", "llm-eval-benchmarks"],
  },
  {
    id: "openai-codex-agents",
    label_en: "OpenAI Agents + Codex",
    label_tr: "OpenAI Agents + Codex",
    desc_en: "Fast Python handoff workflows, sandboxed Codex CLI execution, and eval guardrails.",
    desc_tr: "Hızlı Python görev devri, sandbox'lı Codex CLI ve ölçüm korkulukları.",
    config: { ecosystem: "openai", lang: "python", pattern: "multi", integrations: ["evals", "rag"] },
    tools: ["openai/openai-agents-python", "openai/codex", "openai/skills", "openai/openai-cookbook", "qdrant/qdrant", "confident-ai/deepeval"],
    skills: ["agent-frameworks", "multi-agent-orchestration", "terminal-coding-agents", "rag-pipelines", "llm-eval-benchmarks"],
  },
  {
    id: "local-privacy",
    label_en: "Local Privacy LLM",
    label_tr: "Yerel ve Gizli LLM",
    desc_en: "Zero-cloud local stack running quantized weights with Ollama, llama.cpp, Chroma, and Open WebUI.",
    desc_tr: "Ollama, llama.cpp, Chroma ve Open WebUI ile %100 yerel ve gizli çalışma yığını.",
    config: { ecosystem: "open", lang: "python", pattern: "local", integrations: ["rag", "mcp"] },
    tools: ["ollama/ollama", "ggml-org/llama.cpp", "open-webui/open-webui", "chroma-core/chroma", "unslothai/unsloth", "jlowin/fastmcp"],
    skills: ["local-runners-gguf", "quantization-compression", "self-hosted-chat-uis", "vector-databases", "lora-sft-training"],
  },
  {
    id: "voice-live",
    label_en: "Voice Live Multimodal",
    label_tr: "Gerçek Zamanlı Ses",
    desc_en: "Low-latency bidirectional WebRTC audio/video assistants powered by Gemini Live & LiveKit.",
    desc_tr: "Gemini Live ve LiveKit tabanlı düşük gecikmeli çift yönlü sesli/görsel asistanlar.",
    config: { ecosystem: "google", lang: "typescript", pattern: "voice", integrations: ["cloud-run"] },
    tools: ["google-gemini/gemini-live-api-examples", "google-gemini/live-api-web-console", "google-gemini/gemini-live-translate-livekit", "googleapis/js-genai", "google-gemini/genai-processors"],
    skills: ["realtime-voice-live", "asr-speech-to-text", "tts-voice-synthesis", "vision-vlm-video"],
  },
  {
    id: "prod-multi-evals",
    label_en: "Production Multi-Agent + Evals",
    label_tr: "Üretim Çoklu Ajan + Eval",
    desc_en: "Vendor-agnostic graph runtime with strict schemas, CI red-teaming, DSPy tuning, and tracing.",
    desc_tr: "Sağlayıcı bağımsız grafik motoru, sıkı şemalar, CI testleri ve DSPy optimizasyonu.",
    config: { ecosystem: "open", lang: "python", pattern: "multi", integrations: ["evals", "rag", "mcp"] },
    tools: ["langchain-ai/langgraph", "pydantic/pydantic-ai", "stanfordnlp/dspy", "promptfoo/promptfoo", "confident-ai/deepeval", "qdrant/qdrant"],
    skills: ["multi-agent-orchestration", "structured-outputs", "prompt-optimization-dspy", "llm-eval-benchmarks", "guardrails-redteam"],
  },
];

export interface BuilderRecommendation {
  tools: RepoRecord[];
  skills: SkillManifest[];
  flowSteps: string[];
  quickstart: string;
}

export function buildRecommendation(
  config: BuilderConfig,
  index: AtlasIndex,
  manifest: CatalogManifest,
  locale: Locale
): BuilderRecommendation {
  const preset = config.preset ? BUILDER_PRESETS.find((p) => p.id === config.preset) : undefined;
  const toolIds = new Set<string>();
  const skillIds = new Set<string>();

  if (preset) {
    preset.tools.forEach((id) => toolIds.add(id));
    preset.skills.forEach((id) => skillIds.add(id));
  } else {
    // Ecosystem + Language foundation
    if (config.ecosystem === "google" || config.ecosystem === "all") {
      if (config.lang === "python") {
        toolIds.add("google/adk-python");
        toolIds.add("googleapis/python-genai");
      } else if (config.lang === "typescript") {
        toolIds.add("genkit-ai/genkit");
        toolIds.add("googleapis/js-genai");
      } else {
        toolIds.add("google/adk-go");
        toolIds.add("googleapis/go-genai");
      }
      skillIds.add("google-official-skills");
    }
    if (config.ecosystem === "claude") {
      toolIds.add("anthropics/claude-code");
      toolIds.add("anthropics/skills");
      toolIds.add(config.lang === "typescript" ? "anthropics/anthropic-sdk-typescript" : "anthropics/anthropic-sdk-python");
      skillIds.add("claude-codex-skills");
    }
    if (config.ecosystem === "openai") {
      toolIds.add("openai/codex");
      toolIds.add("openai/skills");
      toolIds.add(config.lang === "typescript" ? "openai/openai-agents-js" : "openai/openai-agents-python");
      skillIds.add("claude-codex-skills");
    }
    if (config.ecosystem === "open") {
      toolIds.add(config.pattern === "local" ? "ollama/ollama" : "pydantic/pydantic-ai");
      toolIds.add("langchain-ai/langgraph");
      skillIds.add("agent-frameworks");
    }

    // Pattern picks
    if (config.pattern === "multi") {
      toolIds.add("a2aproject/A2A");
      skillIds.add("multi-agent-orchestration");
      skillIds.add("a2a-agent-interop");
    } else if (config.pattern === "coding") {
      toolIds.add("google-gemini/gemini-cli");
      toolIds.add("agentskills/agentskills");
      skillIds.add("terminal-coding-agents");
      skillIds.add("spec-driven-dev");
    } else if (config.pattern === "voice") {
      toolIds.add("google-gemini/gemini-live-api-examples");
      toolIds.add("google-gemini/gemini-live-translate-livekit");
      skillIds.add("realtime-voice-live");
    } else if (config.pattern === "local") {
      toolIds.add("ollama/ollama");
      toolIds.add("ggml-org/llama.cpp");
      toolIds.add("open-webui/open-webui");
      skillIds.add("local-runners-gguf");
      skillIds.add("quantization-compression");
    } else {
      skillIds.add("agent-frameworks");
      skillIds.add("prompt-design-patterns");
    }

    // Integration picks
    for (const ig of config.integrations) {
      if (ig === "mcp") {
        toolIds.add(config.ecosystem === "google" ? "googleapis/mcp-toolbox" : "modelcontextprotocol/servers");
        skillIds.add("mcp-servers-tools");
      } else if (ig === "workspace") {
        toolIds.add("googleworkspace/cli");
        skillIds.add("workspace-saas-ops");
      } else if (ig === "firebase") {
        toolIds.add("firebase/agent-skills");
        toolIds.add("genkit-ai/genkit");
      } else if (ig === "cloud-run") {
        toolIds.add("GoogleCloudPlatform/agent-starter-pack");
        skillIds.add("cloud-run-k8s-deploy");
      } else if (ig === "rag") {
        toolIds.add("qdrant/qdrant");
        toolIds.add("run-llama/llama_index");
        skillIds.add("rag-pipelines");
        skillIds.add("vector-databases");
      } else if (ig === "evals") {
        toolIds.add("promptfoo/promptfoo");
        toolIds.add("confident-ai/deepeval");
        skillIds.add("llm-eval-benchmarks");
      }
    }
  }

  const tools = Array.from(toolIds)
    .map((id) => index.toolMap.get(id))
    .filter((r): r is RepoRecord => Boolean(r))
    .slice(0, 7);

  const skillMap = new Map<string, SkillManifest>();
  for (const d of manifest.disciplines) {
    for (const s of d.skills) skillMap.set(s.id, s);
  }
  const skills = Array.from(skillIds)
    .map((id) => skillMap.get(id))
    .filter((s): s is SkillManifest => Boolean(s))
    .slice(0, 6);

  const flowSteps =
    locale === "tr"
      ? [
          `1. Çalışma Zamanı (${config.lang.toUpperCase()}): ${tools[0]?.name || "SDK"}`,
          `2. Beceriler & Protokol: SKILL.md${config.integrations.includes("mcp") ? " + MCP" : ""}${config.pattern === "multi" ? " + A2A" : ""}`,
          `3. Kalite & Güvenlik: ${config.integrations.includes("evals") ? "CI Evals + Guardrails" : "Şema Doğrulama + İzleme"}`,
          `4. Yayınlama: ${config.pattern === "local" ? "Yerel Ollama / Docker" : config.integrations.includes("cloud-run") ? "Cloud Run / Serverless" : "CI/CD Container"}`,
        ]
      : [
          `1. Runtime (${config.lang.toUpperCase()}): ${tools[0]?.name || "SDK"}`,
          `2. Skills & Protocols: SKILL.md${config.integrations.includes("mcp") ? " + MCP" : ""}${config.pattern === "multi" ? " + A2A" : ""}`,
          `3. Quality & Safety: ${config.integrations.includes("evals") ? "CI Evals + Guardrails" : "Strict Schemas + Tracing"}`,
          `4. Deploy: ${config.pattern === "local" ? "Local Ollama / Docker" : config.integrations.includes("cloud-run") ? "Cloud Run / Serverless" : "CI/CD Container"}`,
        ];

  const installLines = tools
    .map((r) => r.install || `gh repo clone ${r.full_name}`)
    .filter((cmd, i, arr) => arr.indexOf(cmd) === i)
    .slice(0, 5);

  return {
    tools,
    skills,
    flowSteps,
    quickstart: installLines.join("\n"),
  };
}

export function serializeBuilderConfig(config: BuilderConfig): string {
  const params = new URLSearchParams();
  params.set("view", "builder");
  if (config.preset) params.set("preset", config.preset);
  params.set("eco", config.ecosystem);
  params.set("lang", config.lang);
  params.set("pattern", config.pattern);
  if (config.integrations.length > 0) params.set("int", config.integrations.join(","));
  return `?${params.toString()}`;
}

export function parseBuilderConfigFromUrl(search: string): BuilderConfig {
  const p = new URLSearchParams(search);
  const presetId = p.get("preset") || undefined;
  const matchedPreset = presetId ? BUILDER_PRESETS.find((x) => x.id === presetId) : undefined;
  if (matchedPreset && !p.has("eco")) {
    return { ...matchedPreset.config, preset: matchedPreset.id };
  }
  const eco = p.get("eco") as EcosystemId | "all" | null;
  const lang = p.get("lang") as BuilderLang | null;
  const pattern = p.get("pattern") as BuilderPattern | null;
  const intsRaw = (p.get("int") || "").split(",").filter(Boolean) as BuilderIntegration[];

  const validEco = new Set(["all", "google", "claude", "openai", "open"]);
  const validLang = new Set(["python", "typescript", "go"]);
  const validPat = new Set(["single", "multi", "coding", "voice", "local"]);
  const validInt = new Set(["mcp", "workspace", "firebase", "cloud-run", "rag", "evals"]);

  return {
    preset: matchedPreset?.id,
    ecosystem: eco && validEco.has(eco) ? eco : "all",
    lang: lang && validLang.has(lang) ? lang : "python",
    pattern: pattern && validPat.has(pattern) ? pattern : "multi",
    integrations: intsRaw.filter((i) => validInt.has(i)),
  };
}
