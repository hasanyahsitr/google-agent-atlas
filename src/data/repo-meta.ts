import type { EcosystemId } from "../types/atlas";

export interface RepoMeta {
  monogram: string;
  install: string;
  docsUrl?: string;
  ecosystem: EcosystemId;
}

export const REPO_META: Record<string, RepoMeta> = {
  // 56 Official Google Repositories
  "google/skills": { monogram: "GSK", install: "npx skills add google/skills", docsUrl: "https://github.com/google/skills", ecosystem: "google" },
  "google-gemini/gemini-skills": { monogram: "GMS", install: "npx skills add google-gemini/gemini-skills", docsUrl: "https://ai.google.dev/gemini-api/docs", ecosystem: "google" },
  "google-labs-code/design.md": { monogram: "DMD", install: "gh repo clone google-labs-code/design.md", docsUrl: "https://github.com/google-labs-code/design.md", ecosystem: "google" },
  "google-labs-code/stitch-skills": { monogram: "STS", install: "npx skills add google-labs-code/stitch-skills", docsUrl: "https://stitch.withgoogle.com/", ecosystem: "google" },
  "firebase/agent-skills": { monogram: "FBS", install: "npx skills add firebase/agent-skills", docsUrl: "https://firebase.google.com/docs", ecosystem: "google" },
  "gemini-cli-extensions/conductor": { monogram: "CND", install: "gemini extensions install https://github.com/gemini-cli-extensions/conductor", ecosystem: "google" },
  "gemini-cli-extensions/workspace": { monogram: "GWE", install: "gemini extensions install https://github.com/gemini-cli-extensions/workspace", docsUrl: "https://developers.google.com/workspace", ecosystem: "google" },
  "googleworkspace/cli": { monogram: "GWS", install: "npm install -g @googleworkspace/cli", docsUrl: "https://developers.google.com/workspace", ecosystem: "google" },
  "GoogleCloudPlatform/knowledge-compiler": { monogram: "KCP", install: "gh repo clone GoogleCloudPlatform/knowledge-compiler", ecosystem: "google" },
  "a2aproject/a2a-cli": { monogram: "A2C", install: "go install github.com/a2aproject/a2a-cli@latest", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "google-antigravity/antigravity-cli": { monogram: "AGY", install: "gh repo clone google-antigravity/antigravity-cli", docsUrl: "https://antigravity.google/", ecosystem: "google" },
  "google-antigravity/antigravity-sdk-python": { monogram: "ASP", install: "pip install google-antigravity", docsUrl: "https://antigravity.google/", ecosystem: "google" },
  "google-gemini/gemini-cli": { monogram: "GCL", install: "npm install -g @google/gemini-cli", docsUrl: "https://google-gemini.github.io/gemini-cli/", ecosystem: "google" },
  "google/adk-python": { monogram: "ADP", install: "pip install google-adk", docsUrl: "https://google.github.io/adk-docs/", ecosystem: "google" },
  "google/adk-js": { monogram: "ADJ", install: "npm install @google/adk", docsUrl: "https://google.github.io/adk-docs/", ecosystem: "google" },
  "google/adk-go": { monogram: "ADG", install: "go get google.golang.org/adk", docsUrl: "https://google.github.io/adk-docs/", ecosystem: "google" },
  "google/adk-java": { monogram: "ADV", install: "gh repo clone google/adk-java", docsUrl: "https://google.github.io/adk-docs/", ecosystem: "google" },
  "genkit-ai/genkit": { monogram: "GNK", install: "npm install genkit @genkit-ai/googleai", docsUrl: "https://genkit.dev/docs/get-started/", ecosystem: "google" },
  "genkit-ai/genkit-dart": { monogram: "GND", install: "dart pub add genkit", docsUrl: "https://genkit.dev/", ecosystem: "google" },
  "a2aproject/A2A": { monogram: "A2A", install: "gh repo clone a2aproject/A2A", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "GoogleCloudPlatform/agent-starter-pack": { monogram: "STR", install: "uvx agent-starter-pack create", docsUrl: "https://google.github.io/adk-docs/", ecosystem: "google" },
  "google-gemini/gemini-managed-agents-templates": { monogram: "MGA", install: "gh repo clone google-gemini/gemini-managed-agents-templates", ecosystem: "google" },
  "googleapis/python-genai": { monogram: "PGI", install: "pip install google-genai", docsUrl: "https://ai.google.dev/gemini-api/docs", ecosystem: "google" },
  "googleapis/js-genai": { monogram: "JGI", install: "npm install @google/genai", docsUrl: "https://ai.google.dev/gemini-api/docs", ecosystem: "google" },
  "googleapis/go-genai": { monogram: "GGI", install: "go get google.golang.org/genai", docsUrl: "https://ai.google.dev/gemini-api/docs", ecosystem: "google" },
  "googleapis/java-genai": { monogram: "VGI", install: "gh repo clone googleapis/java-genai", docsUrl: "https://ai.google.dev/gemini-api/docs", ecosystem: "google" },
  "googleapis/mcp-toolbox": { monogram: "MTB", install: "gh repo clone googleapis/mcp-toolbox", docsUrl: "https://googleapis.github.io/genai-toolbox/", ecosystem: "google" },
  "google-gemini/gemini-api-cli": { monogram: "GAC", install: "go install github.com/google-gemini/gemini-api-cli@latest", ecosystem: "google" },
  "google-gemini/genai-processors": { monogram: "GPR", install: "pip install genai-processors", ecosystem: "google" },
  "a2aproject/a2a-python": { monogram: "A2P", install: "pip install a2a-sdk", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "a2aproject/a2a-js": { monogram: "A2J", install: "npm install @a2a-js/sdk", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "a2aproject/a2a-go": { monogram: "A2G", install: "go get github.com/a2aproject/a2a-go", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "a2aproject/a2a-java": { monogram: "A2V", install: "gh repo clone a2aproject/a2a-java", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "a2aproject/a2a-dotnet": { monogram: "A2N", install: "dotnet add package A2A", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "a2aproject/a2a-rs": { monogram: "A2R", install: "cargo add a2a-rs", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "google-github-actions/run-gemini-cli": { monogram: "RGC", install: "gh repo clone google-github-actions/run-gemini-cli", ecosystem: "google" },
  "google-labs-code/stitch-sdk": { monogram: "STK", install: "gh repo clone google-labs-code/stitch-sdk", docsUrl: "https://stitch.withgoogle.com/", ecosystem: "google" },
  "google/mantis": { monogram: "MNT", install: "gh repo clone google/mantis", ecosystem: "google" },
  "google/osv-scanner": { monogram: "OSV", install: "go install github.com/google/osv-scanner/cmd/osv-scanner@latest", docsUrl: "https://google.github.io/osv-scanner/", ecosystem: "google" },
  "google/sec-gemini": { monogram: "SEC", install: "gh repo clone google/sec-gemini", ecosystem: "google" },
  "a2aproject/a2a-inspector": { monogram: "A2I", install: "gh repo clone a2aproject/a2a-inspector", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "gemini-cli-extensions/security": { monogram: "GCS", install: "gemini extensions install https://github.com/gemini-cli-extensions/security", ecosystem: "google" },
  "gemini-cli-extensions/code-review": { monogram: "GCR", install: "gemini extensions install https://github.com/gemini-cli-extensions/code-review", ecosystem: "google" },
  "google-gemini/cookbook": { monogram: "GCB", install: "gh repo clone google-gemini/cookbook", docsUrl: "https://ai.google.dev/gemini-api/docs", ecosystem: "google" },
  "google-gemini/gemini-live-api-examples": { monogram: "GLE", install: "gh repo clone google-gemini/gemini-live-api-examples", docsUrl: "https://ai.google.dev/gemini-api/docs/live", ecosystem: "google" },
  "google-gemini/live-api-web-console": { monogram: "LWC", install: "gh repo clone google-gemini/live-api-web-console", docsUrl: "https://ai.google.dev/gemini-api/docs/live", ecosystem: "google" },
  "google-gemini/gemini-live-translate-livekit": { monogram: "GLT", install: "gh repo clone google-gemini/gemini-live-translate-livekit", ecosystem: "google" },
  "google-gemini/jot-gemini-transcribe-macOS": { monogram: "JOT", install: "gh repo clone google-gemini/jot-gemini-transcribe-macOS", ecosystem: "google" },
  "google-gemini/api-examples": { monogram: "GAE", install: "gh repo clone google-gemini/api-examples", ecosystem: "google" },
  "google-gemini/gemini-fullstack-langgraph-quickstart": { monogram: "GLG", install: "gh repo clone google-gemini/gemini-fullstack-langgraph-quickstart", ecosystem: "google" },
  "google-gemini/computer-use-preview": { monogram: "CUP", install: "gh repo clone google-gemini/computer-use-preview", ecosystem: "google" },
  "google-gemini/demolab": { monogram: "DML", install: "gh repo clone google-gemini/demolab", ecosystem: "google" },
  "google/adk-recipes": { monogram: "ADR", install: "gh repo clone google/adk-recipes", docsUrl: "https://google.github.io/adk-docs/", ecosystem: "google" },
  "a2aproject/a2a-samples": { monogram: "A2S", install: "gh repo clone a2aproject/a2a-samples", docsUrl: "https://a2a-protocol.org/", ecosystem: "google" },
  "gemini-cli-extensions/jules": { monogram: "JUL", install: "gemini extensions install https://github.com/gemini-cli-extensions/jules", ecosystem: "google" },
  "gemini-cli-extensions/ralph": { monogram: "RLP", install: "gemini extensions install https://github.com/gemini-cli-extensions/ralph", ecosystem: "google" },
  "google-labs-code/stitch-cli": { monogram: "STC", install: "gh repo clone google-labs-code/stitch-cli", ecosystem: "google" },
  "google-gemini/gemini-cli-action": { monogram: "GCA", install: "gh repo clone google-gemini/gemini-cli-action", ecosystem: "google" },

  // Flagship Multi-Vendor Tools (Claude / OpenAI / MCP / Open Source)
  "anthropics/skills": { monogram: "ASK", install: "gh repo clone anthropics/skills", docsUrl: "https://agentskills.io/", ecosystem: "claude" },
  "anthropics/claude-code": { monogram: "CC", install: "npm i -g @anthropic-ai/claude-code", docsUrl: "https://docs.anthropic.com/en/docs/claude-code/overview", ecosystem: "claude" },
  "anthropics/anthropic-sdk-python": { monogram: "APY", install: "pip install anthropic", docsUrl: "https://docs.anthropic.com/", ecosystem: "claude" },
  "anthropics/anthropic-sdk-typescript": { monogram: "ATS", install: "npm install @anthropic-ai/sdk", docsUrl: "https://docs.anthropic.com/", ecosystem: "claude" },
  "anthropics/courses": { monogram: "ACR", install: "gh repo clone anthropics/courses", docsUrl: "https://github.com/anthropics/courses", ecosystem: "claude" },
  "anthropics/prompt-eng-interactive-tutorial": { monogram: "PET", install: "gh repo clone anthropics/prompt-eng-interactive-tutorial", ecosystem: "claude" },
  "openai/codex": { monogram: "CDX", install: "npm i -g @openai/codex", docsUrl: "https://developers.openai.com/codex", ecosystem: "openai" },
  "openai/skills": { monogram: "OSK", install: "gh repo clone openai/skills", docsUrl: "https://github.com/openai/skills", ecosystem: "openai" },
  "openai/openai-agents-python": { monogram: "OAP", install: "pip install openai-agents", docsUrl: "https://openai.github.io/openai-agents-python/", ecosystem: "openai" },
  "openai/openai-agents-js": { monogram: "OJS", install: "npm install @openai/agents", docsUrl: "https://openai.github.io/openai-agents-js/", ecosystem: "openai" },
  "openai/openai-cookbook": { monogram: "OCK", install: "gh repo clone openai/openai-cookbook", docsUrl: "https://cookbook.openai.com/", ecosystem: "openai" },
  "openai/openai-python": { monogram: "OPY", install: "pip install openai", docsUrl: "https://platform.openai.com/docs", ecosystem: "openai" },
  "modelcontextprotocol/servers": { monogram: "MCP", install: "gh repo clone modelcontextprotocol/servers", docsUrl: "https://modelcontextprotocol.io/", ecosystem: "open" },
  "modelcontextprotocol/python-sdk": { monogram: "MPY", install: "pip install mcp", docsUrl: "https://modelcontextprotocol.io/", ecosystem: "open" },
  "modelcontextprotocol/typescript-sdk": { monogram: "MTS", install: "npm install @modelcontextprotocol/sdk", docsUrl: "https://modelcontextprotocol.io/", ecosystem: "open" },
  "agentskills/agentskills": { monogram: "AGS", install: "gh repo clone agentskills/agentskills", docsUrl: "https://agentskills.io/", ecosystem: "open" },
  "jlowin/fastmcp": { monogram: "FMC", install: "pip install fastmcp", docsUrl: "https://gofastmcp.com/", ecosystem: "open" },
  "langchain-ai/langgraph": { monogram: "LG", install: "pip install langgraph", docsUrl: "https://langchain-ai.github.io/langgraph/", ecosystem: "open" },
  "run-llama/llama_index": { monogram: "LI", install: "pip install llama-index", docsUrl: "https://docs.llamaindex.ai/", ecosystem: "open" },
  "crewAIInc/crewAI": { monogram: "CRW", install: "pip install crewai", docsUrl: "https://docs.crewai.com/", ecosystem: "open" },
  "pydantic/pydantic-ai": { monogram: "PAI", install: "pip install pydantic-ai", docsUrl: "https://ai.pydantic.dev/", ecosystem: "open" },
  "microsoft/autogen": { monogram: "AG", install: "pip install autogen-agentchat", docsUrl: "https://microsoft.github.io/autogen/", ecosystem: "open" },
  "microsoft/ai-agents-for-beginners": { monogram: "AAB", install: "gh repo clone microsoft/ai-agents-for-beginners", ecosystem: "open" },
  "huggingface/transformers": { monogram: "HF", install: "pip install transformers", docsUrl: "https://huggingface.co/docs/transformers", ecosystem: "open" },
  "huggingface/smolagents": { monogram: "SMG", install: "pip install smolagents", docsUrl: "https://huggingface.co/docs/smolagents", ecosystem: "open" },
  "huggingface/lerobot": { monogram: "LRB", install: "pip install lerobot", docsUrl: "https://huggingface.co/docs/lerobot", ecosystem: "open" },
  "vllm-project/vllm": { monogram: "VLM", install: "pip install vllm", docsUrl: "https://docs.vllm.ai/", ecosystem: "open" },
  "ollama/ollama": { monogram: "OLL", install: "curl -fsSL https://ollama.com/install.sh | sh", docsUrl: "https://docs.ollama.com/", ecosystem: "open" },
  "ggml-org/llama.cpp": { monogram: "LLC", install: "gh repo clone ggml-org/llama.cpp", docsUrl: "https://github.com/ggml-org/llama.cpp", ecosystem: "open" },
  "stanfordnlp/dspy": { monogram: "DSP", install: "pip install dspy", docsUrl: "https://dspy.ai/", ecosystem: "open" },
  "promptfoo/promptfoo": { monogram: "PF", install: "npx promptfoo@latest init", docsUrl: "https://www.promptfoo.dev/docs/intro/", ecosystem: "open" },
  "confident-ai/deepeval": { monogram: "DEV", install: "pip install deepeval", docsUrl: "https://docs.confident-ai.com/", ecosystem: "open" },
  "n8n-io/n8n": { monogram: "N8N", install: "npx n8n", docsUrl: "https://docs.n8n.io/", ecosystem: "open" },
  "langgenius/dify": { monogram: "DFY", install: "gh repo clone langgenius/dify", docsUrl: "https://docs.dify.ai/", ecosystem: "open" },
  "browser-use/browser-use": { monogram: "BRU", install: "pip install browser-use", docsUrl: "https://docs.browser-use.com/", ecosystem: "open" },
  "All-Hands-AI/OpenHands": { monogram: "OH", install: "gh repo clone All-Hands-AI/OpenHands", docsUrl: "https://docs.all-hands.dev/", ecosystem: "open" },
  "unslothai/unsloth": { monogram: "UNS", install: "pip install unsloth", docsUrl: "https://docs.unsloth.ai/", ecosystem: "open" },
  "open-webui/open-webui": { monogram: "OWU", install: "pip install open-webui", docsUrl: "https://docs.openwebui.com/", ecosystem: "open" },
  "qdrant/qdrant": { monogram: "QDR", install: "docker pull qdrant/qdrant", docsUrl: "https://qdrant.tech/documentation/", ecosystem: "open" },
  "chroma-core/chroma": { monogram: "CHR", install: "pip install chromadb", docsUrl: "https://docs.trychroma.com/", ecosystem: "open" },
};

export function deriveMonogram(fullName: string): string {
  const name = fullName.split("/")[1] || fullName;
  const parts = name.split(/[-_.]+/).filter(Boolean);
  if (parts.length >= 3) return (parts[0][0] + parts[1][0] + parts[2][0]).toUpperCase();
  if (parts.length === 2) return (parts[0].slice(0, 2) + parts[1][0]).toUpperCase();
  return name.slice(0, 3).toUpperCase();
}

export function getRepoMeta(fullName: string): RepoMeta {
  return (
    REPO_META[fullName] ?? {
      monogram: deriveMonogram(fullName),
      install: `gh repo clone ${fullName}`,
      ecosystem: fullName.startsWith("anthropics/")
        ? "claude"
        : fullName.startsWith("openai/")
          ? "openai"
          : "open",
    }
  );
}
