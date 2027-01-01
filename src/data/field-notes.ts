import type { CuratorNote, RepoRecord } from "../types/atlas";

/**
 * Curator's Field Notes by Hasan Yahşi (@hasanyahsitr)
 * Short, experience-backed engineering guidance across Google's 56 official agent repositories
 * and flagship Claude, OpenAI, MCP, and Open-Source tools.
 */
export const FIELD_NOTES: Record<string, CuratorNote> = {
  // Core 18 curated notes (preserved verbatim)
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

  // Remaining 38 official Google repositories (56/56 full coverage)
  "google-gemini/gemini-skills": {
    tag_en: "API Skills",
    tag_tr: "API Skill",
    note_en: "Drop these into Gemini CLI, Antigravity, or Claude Code so agents stop hallucinating outdated legacy SDK syntax.",
    note_tr: "Ajanların eski SDK sözdizimini uydurmasını önlemek için bu skill'leri doğrudan CLI/IDE ortamınıza ekleyin.",
  },
  "google-antigravity/antigravity-sdk-python": {
    tag_en: "SDK",
    tag_tr: "SDK",
    note_en: "Programmatic entry point for embedding Antigravity agent harnesses into backend workers and custom orchestrators.",
    note_tr: "Antigravity ajan motorunu backend servislere ve özel orkestratörlere gömmek için programatik SDK.",
  },
  "google/adk-go": {
    tag_en: "Go Runtime",
    tag_tr: "Go",
    note_en: "Low-latency compiled Go runtime for Cloud Run agent microservices needing predictable memory and high concurrency.",
    note_tr: "Öngörülebilir bellek ve yüksek eşzamanlılık isteyen Cloud Run mikroservisleri için derlenmiş Go ajan çatısı.",
  },
  "google/adk-java": {
    tag_en: "Enterprise",
    tag_tr: "Kurumsal",
    note_en: "Brings ADK agent graphs and A2A parity directly into JVM / Spring enterprise backend fleets.",
    note_tr: "ADK ajan grafiklerini ve A2A uyumluluğunu doğrudan JVM / Spring kurumsal sistemlerine taşır.",
  },
  "googleapis/js-genai": {
    tag_en: "TS SDK",
    tag_tr: "TS SDK",
    note_en: "Use @google/genai instead of deprecated @google/generative-ai for unified AI Studio and Vertex AI support.",
    note_tr: "Eski @google/generative-ai yerine AI Studio ve Vertex AI'yi tek çatıdan kapsayan @google/genai paketini kullanın.",
  },
  "googleapis/go-genai": {
    tag_en: "Go SDK",
    tag_tr: "Go SDK",
    note_en: "Clean idiomatic Go client pairing naturally with adk-go and mcp-toolbox inside single static containers.",
    note_tr: "Tek statik konteynerde adk-go ve mcp-toolbox ile doğal uyum sağlayan resmi Go istemcisi.",
  },
  "googleapis/java-genai": {
    tag_en: "Java SDK",
    tag_tr: "Java SDK",
    note_en: "Standard typed Gemini & Vertex AI client for enterprise Java backends.",
    note_tr: "Kurumsal Java servisleri için resmi ve tip güvenli Gemini & Vertex AI istemcisi.",
  },
  "google-gemini/gemini-api-cli": {
    tag_en: "CLI Tool",
    tag_tr: "CLI Aracı",
    note_en: "Handy shell utility for multimodal file analysis, TTS, image generation, and Deep Research without writing Python.",
    note_tr: "Python yazmadan medya analizi, TTS, görsel üretimi ve Deep Research çalıştırmak için pratik kabuk aracı.",
  },
  "google-gemini/genai-processors": {
    tag_en: "Streaming",
    tag_tr: "Akış",
    note_en: "Composable async pipelines for parallelizing audio, video frame, and document preprocessing ahead of Gemini.",
    note_tr: "Gemini öncesinde ses, video karesi ve belge önişlemeyi paralelleştirmek için hafif Python hatları.",
  },
  "a2aproject/a2a-python": {
    tag_en: "A2A SDK",
    tag_tr: "A2A SDK",
    note_en: "Reference Python server/client SDK for publishing Agent Cards and delegating long-running tasks.",
    note_tr: "Agent Card yayınlamak ve uzun süren görevleri devretmek için referans Python A2A SDK'sı.",
  },
  "google-github-actions/run-gemini-cli": {
    tag_en: "CI/CD",
    tag_tr: "CI/CD",
    note_en: "Enforce read-only permissions on PR triggers from forks; reserve write/comment tokens for trusted events.",
    note_tr: "Fork PR tetikleyicilerinde salt okunur yetki kullanın; yazma token'larını yalnızca güvenilir olaylara açın.",
  },
  "google-labs-code/stitch-sdk": {
    tag_en: "Design API",
    tag_tr: "Tasarım API",
    note_en: "Automate Stitch screen generation and token export inside CI pipelines or custom design-to-code tools.",
    note_tr: "Stitch ekran üretimini ve tasarım belirteci aktarımını CI hatlarında otomatikleştirmek için SDK.",
  },
  "google/osv-scanner": {
    tag_en: "Supply Chain",
    tag_tr: "Tedarik Zinciri",
    note_en: "Run on every PR before letting agents merge dependency bumps — fast, deterministic, zero LLM cost.",
    note_tr: "Ajanların bağımlılık güncellemesi birleştirmesinden önce her PR'da çalıştırın; deterministik ve ücretsiz.",
  },
  "google/sec-gemini": {
    tag_en: "Cyber AI",
    tag_tr: "Siber AI",
    note_en: "Experimental security research tooling combining threat intelligence with agentic vulnerability triage.",
    note_tr: "Tehdit istihbaratını ajansal zafiyet ayıklamayla birleştiren deneysel güvenlik araştırma aracı.",
  },
  "gemini-cli-extensions/security": {
    tag_en: "Security",
    tag_tr: "Güvenlik",
    note_en: "Adds quick local diff auditing and OWASP checklist sweeps right inside Gemini CLI sessions.",
    note_tr: "Gemini CLI oturumlarına hızlı yerel diff denetimi ve OWASP güvenlik taraması ekler.",
  },
  "gemini-cli-extensions/code-review": {
    tag_en: "PR Review",
    tag_tr: "PR İnceleme",
    note_en: "Useful sanity-check pass before opening pull requests, especially for spotting missing error handling.",
    note_tr: "PR açmadan önce eksik hata yakalama ve kenar durumlarını yakalamak için pratik ön inceleme eklentisi.",
  },
  "google-gemini/cookbook": {
    tag_en: "Recipes",
    tag_tr: "Tarifler",
    note_en: "Bookmark the live notebooks here when prototyping structured outputs, caching, audio, or embeddings.",
    note_tr: "Yapılandırılmış çıktı, caching, ses ve embedding prototiplerinde güncel defterler için ilk durak.",
  },
  "google-gemini/live-api-web-console": {
    tag_en: "Live Demo",
    tag_tr: "Canlı Demo",
    note_en: "Great starter React console for testing microphone audio, screen sharing, and tool calls over Live API.",
    note_tr: "Live API üzerinden mikrofon, ekran paylaşımı ve araç çağrısını test etmek için hazır React konsolu.",
  },
  "google-gemini/gemini-fullstack-langgraph-quickstart": {
    tag_en: "Research Kit",
    tag_tr: "Araştırma Kiti",
    note_en: "Shows clean separation between LangGraph research loops and a streaming React frontend.",
    note_tr: "LangGraph araştırma döngüleri ile akışlı React arayüzü arasındaki temiz mimariyi gösterir.",
  },
  "google-gemini/computer-use-preview": {
    tag_en: "GUI Agent",
    tag_tr: "GUI Ajanı",
    note_en: "Always run browser/desktop computer-use previews in disposable containers without logged-in personal sessions.",
    note_tr: "Bilgisayar kullanımı demolarını her zaman kişisel oturum içermeyen yalıtılmış konteynerlerde çalıştırın.",
  },
  "google-gemini/demolab": {
    tag_en: "Experiments",
    tag_tr: "Deneyler",
    note_en: "Reference sandboxes illustrating newer Gemini multimodal and interactive UI capabilities.",
    note_tr: "Yeni Gemini çok modlu ve etkileşimli arayüz yeteneklerini gösteren referans deneme projeleri.",
  },
  "google/adk-recipes": {
    tag_en: "Patterns",
    tag_tr: "Kalıplar",
    note_en: "Copy proven multi-agent, memory, and Cloud Run templates from here instead of starting from blank files.",
    note_tr: "Sıfırdan başlamak yerine doğrulanmış çoklu ajan, bellek ve Cloud Run şablonlarını buradan uyarlayın.",
  },
  "a2aproject/a2a-samples": {
    tag_en: "Interop Kit",
    tag_tr: "Entegrasyon",
    note_en: "Side-by-side examples wiring A2A agents across Python, JS, Go, ADK, and LangGraph.",
    note_tr: "Python, JS, Go, ADK ve LangGraph ajanlarını A2A ile birbirine bağlayan uygulamalı örnekler.",
  },
  "gemini-cli-extensions/jules": {
    tag_en: "Async Coding",
    tag_tr: "Asenkron",
    note_en: "Delegate long refactors or dependency sweeps asynchronously while keeping your main terminal session free.",
    note_tr: "Uzun refaktör ve bağımlılık işlerini ana terminal oturumunu kilitlemeden asenkron devredin.",
  },
  "gemini-cli-extensions/ralph": {
    tag_en: "Loop Pattern",
    tag_tr: "Döngü Kalıbı",
    note_en: "Pair iterative Ralph loops with strict test exit criteria and iteration caps to prevent runaway edits.",
    note_tr: "Kontrolsüz değişiklikleri önlemek için Ralph döngülerine net test koşulları ve adım sınırı koyun.",
  },
  "google-gemini/gemini-managed-agents-templates": {
    tag_en: "Templates",
    tag_tr: "Şablonlar",
    note_en: "Fastest scaffolding if you prefer hosted managed runtimes over maintaining self-deployed containers.",
    note_tr: "Kendi konteynerinizi yönetmek yerine yönetilen çalışma zamanıyla hızlı çıkmak için hazır şablonlar.",
  },
  "GoogleCloudPlatform/knowledge-compiler": {
    tag_en: "Agent Memory",
    tag_tr: "Ajan Belleği",
    note_en: "Turns scattered PDFs, decks, and notes into a structured local Markdown wiki agents can search accurately.",
    note_tr: "Dağınık PDF, sunum ve notları ajanların güvenle arayabildiği yerel Markdown wiki belleğine derler.",
  },
  "a2aproject/a2a-js": {
    tag_en: "A2A TS SDK",
    tag_tr: "A2A TS",
    note_en: "Official TypeScript client/server SDK for adding A2A Agent Cards to Node.js and web services.",
    note_tr: "Node.js ve web servislerine A2A Agent Card eklemek için resmi TypeScript istemci/sunucu SDK'sı.",
  },
  "a2aproject/a2a-go": {
    tag_en: "A2A Go SDK",
    tag_tr: "A2A Go",
    note_en: "Lightweight high-throughput Go implementation matching adk-go microservices cleanly.",
    note_tr: "adk-go mikroservisleriyle temiz bütünleşen hafif ve yüksek performanslı Go A2A SDK'sı.",
  },
  "a2aproject/a2a-java": {
    tag_en: "A2A Java SDK",
    tag_tr: "A2A Java",
    note_en: "Connect enterprise JVM systems into cross-vendor multi-agent meshes via standard A2A JSON-RPC.",
    note_tr: "Kurumsal JVM servislerini standart A2A JSON-RPC ile çok sağlayıcılı ajan ağlarına bağlar.",
  },
  "a2aproject/a2a-dotnet": {
    tag_en: "A2A .NET SDK",
    tag_tr: "A2A .NET",
    note_en: "First-class C#/.NET support for exposing ASP.NET services as interoperable A2A agents.",
    note_tr: "ASP.NET servislerini uyumlu A2A ajanları olarak açmak için resmi C# / .NET SDK'sı.",
  },
  "a2aproject/a2a-rs": {
    tag_en: "A2A Rust SDK",
    tag_tr: "A2A Rust",
    note_en: "Memory-safe Rust SDK ideal for low-overhead edge gateways and protocol proxies.",
    note_tr: "Düşük kaynaklı edge ağ geçitleri ve protokol proxy'leri için bellek güvenli Rust A2A SDK'sı.",
  },
  "a2aproject/a2a-cli": {
    tag_en: "A2A CLI",
    tag_tr: "A2A CLI",
    note_en: "Handy terminal debugger to inspect Agent Cards, send test tasks, and watch streaming SSE updates.",
    note_tr: "Agent Card'ları incelemek, test görevleri göndermek ve akışları izlemek için pratik terminal aracı.",
  },
  "a2aproject/a2a-inspector": {
    tag_en: "Conformance",
    tag_tr: "Uyumluluk",
    note_en: "Validate your A2A server schema and streaming edge cases before integrating external partner agents.",
    note_tr: "Dış ortak ajanlarını bağlamadan önce A2A şemanızı ve akış kenar durumlarını doğrulayın.",
  },
  "genkit-ai/genkit-dart": {
    tag_en: "Flutter/Dart",
    tag_tr: "Flutter/Dart",
    note_en: "Bring structured flows, tool calling, and typed model outputs straight to Flutter & Dart teams.",
    note_tr: "Yapılandırılmış akışları ve tip güvenli çıktıları doğrudan Flutter ve Dart ekiplerine taşır.",
  },
  "google-gemini/api-examples": {
    tag_en: "Go Examples",
    tag_tr: "Go Örnekleri",
    note_en: "Concise runnable Go snippets complementing the official go-genai SDK reference.",
    note_tr: "Resmi go-genai SDK referansını tamamlayan kısa ve çalıştırılabilir Go örnekleri.",
  },
  "google-gemini/gemini-live-translate-livekit": {
    tag_en: "LiveKit",
    tag_tr: "LiveKit",
    note_en: "Practical blueprint combining WebRTC SFU transport via LiveKit with Gemini Live real-time translation.",
    note_tr: "LiveKit WebRTC altyapısını Gemini Live gerçek zamanlı çeviriyle birleştiren pratik mimari örneği.",
  },
  "google-gemini/jot-gemini-transcribe-macOS": {
    tag_en: "macOS Demo",
    tag_tr: "macOS Demo",
    note_en: "Clean native Swift reference for push-to-talk smart dictation using Gemini transcription.",
    note_tr: "Gemini transkripsiyonuyla bas-konuş akıllı dikte için temiz yerel Swift referans uygulaması.",
  },
};

export function getCuratorNote(fullName: string, repo?: RepoRecord | null): CuratorNote | null {
  if (FIELD_NOTES[fullName]) return FIELD_NOTES[fullName];
  if (repo?.note_en || repo?.note_tr) {
    return {
      tag_en: repo.ecosystem ? `${repo.ecosystem.toUpperCase()} Pick` : "Field Note",
      tag_tr: repo.ecosystem ? `${repo.ecosystem.toUpperCase()} Seçimi` : "Saha Notu",
      note_en: repo.note_en || repo.note_tr || "",
      note_tr: repo.note_tr || repo.note_en || "",
    };
  }
  return null;
}

export const FIELD_NOTE_COUNT = Object.keys(FIELD_NOTES).length;
