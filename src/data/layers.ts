import type { LayerDefinition, LayerId } from "../types/atlas";

export const LAYERS: LayerDefinition[] = [
  {
    id: "skills",
    label_en: "Skills & Extensions",
    label_tr: "Yetenek & Eklentiler",
    short_en: "Skills",
    short_tr: "Skills",
    desc_en: "On-demand agent skills, persistent design specs, and official CLI/IDE extension packages.",
    desc_tr: "Ajanların ihtiyaç anında yüklediği tekrar kullanılabilir yetenekler, tasarım standartları ve eklenti paketleri.",
    colorVar: "--layer-skills",
  },
  {
    id: "foundation",
    label_en: "Foundation & Orchestration",
    label_tr: "Temel & Orkestrasyon",
    short_en: "Foundation",
    short_tr: "Foundation",
    desc_en: "Coding agents, multi-agent SDKs (ADK, Antigravity, Genkit), and the open A2A protocol.",
    desc_tr: "Kodlama ajanları, çoklu ajan SDK'ları (ADK, Antigravity, Genkit) ve açık A2A protokolü.",
    colorVar: "--layer-foundation",
  },
  {
    id: "infra",
    label_en: "Infrastructure & SDKs",
    label_tr: "Altyapı & SDK'lar",
    short_en: "Infra & SDK",
    short_tr: "Infra & SDK",
    desc_en: "Multi-language Gen AI SDKs, database MCP gateways, media CLIs, and stream processors.",
    desc_tr: "Çok dilli Gen AI SDK'ları, veritabanı MCP geçitleri, medya CLI araçları ve paralel akış işlemcileri.",
    colorVar: "--layer-infra",
  },
  {
    id: "security",
    label_en: "Review, CI & Security",
    label_tr: "İnceleme, CI & Güvenlik",
    short_en: "Security",
    short_tr: "Security",
    desc_en: "Autonomous vulnerability patching (Mantis), OSV scanning, Sec-Gemini, and CI reviews.",
    desc_tr: "Otonom zafiyet keşfi/yama (Mantis), OSV tarama, Sec-Gemini ve GitHub Actions CI incelemeleri.",
    colorVar: "--layer-security",
  },
  {
    id: "kits",
    label_en: "Quickstarts, Live & Kits",
    label_tr: "Başlangıç, Live & Kitler",
    short_en: "Kits & Live",
    short_tr: "Kits & Live",
    desc_en: "Cookbooks, ADK recipes, real-time Live API apps, Computer Use, and async agent kits.",
    desc_tr: "Hızlı başlangıç reçeteleri, gerçek zamanlı ses/video (Live API), Computer Use ve asenkron ajan kitleri.",
    colorVar: "--layer-kits",
  },
];

export const LAYER_MAP = new Map<LayerId, LayerDefinition>(LAYERS.map((l) => [l.id, l]));
