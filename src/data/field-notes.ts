import type { CuratorNote } from "../types/atlas";

/**
 * Curator's Field Notes by Hasan Yahşi (@hasanyahsitr)
 * Short, experience-backed engineering guidance on key repositories across Google's agent stack.
 */
export const FIELD_NOTES: Record<string, CuratorNote> = {
  "google/skills": {
    tag_en: "Workflow",
    tag_tr: "İş Akışı",
    note_en:
      "Start here before hand-writing agent instructions. Pair Antigravity Skills with MCP Toolbox so agents load product guidance on demand while querying live databases safely.",
    note_tr:
      "Kendi ajan talimatlarınızı yazmadan önce buradan başlayın. Antigravity Skill'lerini MCP Toolbox ile eşleştirerek hem güncel ürün rehberliğini hem güvenli veritabanı erişimini tek akışta birleştirin.",
  },
  "google-antigravity/antigravity-cli": {
    tag_en: "Orchestration",
    tag_tr: "Orkestrasyon",
    note_en:
      "Strongest when driving multi-step repo workflows with structured skills and MCP tools. Keep your skill folders tight so context loads only when a task actually matches.",
    note_tr:
      "Yapılandırılmış skill'ler ve MCP araçlarıyla çok adımlı depo akışlarını yönetirken en verimli sonucu verir. Bağlamı temiz tutmak için skill açıklamalarını net ve dar kapsamlı yazın.",
  },
  "google/adk-python": {
    tag_en: "ADK vs Genkit",
    tag_tr: "ADK vs Genkit",
    note_en:
      "Pick ADK when building hierarchical multi-agent graphs, evaluation pipelines, or A2A services deployed on Cloud Run / Vertex AI. For single-service web apps in TS/Firebase, Genkit gets you shipping faster.",
    note_tr:
      "Hiyerarşik çoklu ajan grafikleri, değerlendirme hatları veya Cloud Run / Vertex AI üzerinde A2A servisleri kuruyorsanız ADK seçin. TS/Firebase odaklı tek servis web uygulamalarında Genkit daha hızlı sonuç verir.",
  },
  "google/adk-js": {
    tag_en: "ADK vs Genkit",
    tag_tr: "ADK vs Genkit",
    note_en:
      "Great option when your TypeScript team wants ADK's structured agent lifecycle and A2A parity with Python/Go teams. Compare against Genkit before locking in your runtime.",
    note_tr:
      "TypeScript ekibiniz Python/Go ekipleriyle aynı ADK ajan yaşam döngüsünü ve A2A uyumluluğunu istiyorsa idealdir. Çalışma zamanını sabitlemeden önce Genkit ile karşılaştırın.",
  },
  "genkit-ai/genkit": {
    tag_en: "ADK vs Genkit",
    tag_tr: "ADK vs Genkit",
    note_en:
      "My first pick for full-stack TypeScript/Go apps needing typed flows, local trace inspection, and Firebase integration. Reach for ADK instead when multi-agent delegation and evals dominate.",
    note_tr:
      "Tip güvenli akışlar, yerel izleme arayüzü ve Firebase entegrasyonu gereken tam yığın TS/Go uygulamalarında ilk tercihim. Çoklu ajan devri ve değerlendirme ön plandaysa ADK'ya geçin.",
  },
  "googleworkspace/cli": {
    tag_en: "DWD Pitfall",
    tag_tr: "DWD Uyarısı",
    note_en:
      "Watch out for Domain-Wide Delegation scope drift: Google rejects tokens if a single requested scope doesn't match Admin Console character-for-character. Pin exact scopes and never store minted tokens on disk.",
    note_tr:
      "Domain-Wide Delegation (DWD) kapsam eşleşmesine dikkat edin: Admin Console'daki izinlerle tek bir karakter bile uyuşmazsa token reddedilir. Kapsamları birebir sabitleyin ve token'ları diske yazmayın.",
  },
  "gemini-cli-extensions/workspace": {
    tag_en: "Auth Hygiene",
    tag_tr: "Yetki Hijyeni",
    note_en:
      "Keep personal Gmail/Drive accounts strictly isolated from corporate Workspace DWD credentials. Verify the target account before running mutating mail or Drive commands.",
    note_tr:
      "Şahsi Gmail/Drive hesaplarıyla kurumsal Workspace DWD kimliklerini kesinlikle ayırın. E-posta gönderme veya dosya değiştirme öncesi hedef hesabı mutlaka doğrulayın.",
  },
  "googleapis/mcp-toolbox": {
    tag_en: "Data Layer",
    tag_tr: "Veri Katmanı",
    note_en:
      "Don't give agents raw DB credentials or ad-hoc SQL prompts. Define parameterized tools in MCP Toolbox and pair them with Antigravity Skills for auditable Postgres, Cloud SQL, and BigQuery access.",
    note_tr:
      "Ajanlara ham veritabanı şifresi veya serbest SQL istemi vermeyin. Parametreli araçları MCP Toolbox'ta tanımlayın; denetlenebilir Postgres, Cloud SQL ve BigQuery erişimi için Antigravity Skill'leriyle eşleştirin.",
  },
  "google-gemini/gemini-cli": {
    tag_en: "Daily Driver",
    tag_tr: "Günlük Araç",
    note_en:
      "The hub of Google's terminal agent ecosystem—most extensions in gemini-cli-extensions plug right in. Combine with run-gemini-cli to reuse the same instructions in GitHub Actions.",
    note_tr:
      "Google'ın terminal ajan ekosisteminin merkezi; gemini-cli-extensions altındaki çoğu eklenti doğrudan bağlanır. Aynı talimatları GitHub Actions'ta çalıştırmak için run-gemini-cli ile eşleştirin.",
  },
  "google-labs-code/design.md": {
    tag_en: "UI Craft",
    tag_tr: "Arayüz Kalitesi",
    note_en:
      "One of the highest-leverage files you can add to a frontend repo: a concrete DESIGN.md stops coding agents from inventing generic purple gradients and keeps typography consistent.",
    note_tr:
      "Bir frontend deposuna ekleyebileceğiniz en yüksek etkili dosyalardan biri: somut bir DESIGN.md, kodlama ajanlarının jenerik mor degrade üretmesini engeller ve tipografiyi tutarlı kılar.",
  },
  "google-labs-code/stitch-skills": {
    tag_en: "Design-to-Code",
    tag_tr: "Tasarımdan Koda",
    note_en:
      "Best paired with design.md and stitch-sdk when you want structured component extraction rather than one-shot wireframe dumps.",
    note_tr:
      "Tek seferlik taslak çıktıları yerine yapılandırılmış bileşen çıkarımı istiyorsanız design.md ve stitch-sdk ile birlikte kullanın.",
  },
  "firebase/agent-skills": {
    tag_en: "Security",
    tag_tr: "Güvenlik",
    note_en:
      "Essential when letting agents touch Firestore: always run a separate read-only rules audit pass before deploying any firestore.rules change.",
    note_tr:
      "Ajanların Firestore'a dokunmasına izin verirken kritik: herhangi bir firestore.rules değişikliğini yayınlamadan önce mutlaka bağımsız salt okunur denetim adımı çalıştırın.",
  },
  "gemini-cli-extensions/conductor": {
    tag_en: "Spec-Driven",
    tag_tr: "Spesifikasyon",
    note_en:
      "Prevents long agent sessions from drifting on architecture. Use Conductor to lock down the spec and task checklist before writing implementation code.",
    note_tr:
      "Uzun ajan oturumlarının mimariden sapmasını önler. Uygulama koduna geçmeden önce teknik şartnameyi ve görev listesini Conductor ile netleştirin.",
  },
  "a2aproject/A2A": {
    tag_en: "Interoperability",
    tag_tr: "Birlikte Çalışabilirlik",
    note_en:
      "Use MCP for agent-to-tool calls and A2A for agent-to-agent delegation across separate services, languages, or vendors.",
    note_tr:
      "Ajan-araç çağrıları için MCP'yi, farklı servis, dil veya sağlayıcılar arasındaki ajan-ajan görev devri için A2A protokolünü kullanın.",
  },
  "GoogleCloudPlatform/agent-starter-pack": {
    tag_en: "Archived Ref",
    tag_tr: "Arşiv Referans",
    note_en:
      "Archived on GitHub — still useful as a reference blueprint for ADK Terraform, Cloud Run/Vertex AI Agent Engine CI/CD, and evaluation scaffolding.",
    note_tr:
      "GitHub'da arşivlendi — ADK Terraform, Cloud Run/Vertex AI Agent Engine CI/CD ve değerlendirme iskeleti için hâlâ iyi bir referans kaynağıdır.",
  },
  "googleapis/python-genai": {
    tag_en: "Foundation SDK",
    tag_tr: "Temel SDK",
    note_en:
      "Standardize on this unified SDK instead of legacy google-generativeai. One client surface covers both AI Studio API keys and Vertex AI.",
    note_tr:
      "Eski google-generativeai yerine bu birleşik SDK'ya geçin. Tek istemci arayüzü hem AI Studio API anahtarlarını hem Vertex AI'yi kapsar.",
  },
  "google/mantis": {
    tag_en: "AppSec",
    tag_tr: "Uygulama Güvenliği",
    note_en:
      "Pair with osv-scanner inside CI pipelines: OSV catches known vulnerable dependencies deterministically, while Mantis focuses agents on reproducing and patching logic flaws.",
    note_tr:
      "CI hatlarında osv-scanner ile eşleştirin: OSV bilinen bağımlılık zafiyetlerini deterministik olarak yakalar, Mantis ise ajanları mantık açıklarını doğrulayıp yamamaya odaklar.",
  },
  "google-gemini/gemini-live-api-examples": {
    tag_en: "Voice / Video",
    tag_tr: "Ses / Video",
    note_en:
      "Keep API keys off the client by minting short-lived ephemeral auth tokens on your backend before opening bidirectional Live API WebRTC/WebSocket streams.",
    note_tr:
      "Çift yönlü Live API WebRTC/WebSocket akışlarını açmadan önce API anahtarını tarayıcıya sızdırmamak için backend'de kısa ömürlü geçici (ephemeral) token üretin.",
  },
};

export function getCuratorNote(fullName: string): CuratorNote | null {
  return FIELD_NOTES[fullName] ?? null;
}

export const FIELD_NOTE_COUNT = Object.keys(FIELD_NOTES).length;
