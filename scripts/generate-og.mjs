import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = path.resolve(import.meta.dirname, "..");
const publicDir = path.join(rootDir, "public");
const latestPath = path.join(rootDir, "data", "latest.json");
const manifestPath = path.join(rootDir, "data", "catalog", "manifest.json");
const templatePath = path.join(rootDir, "scripts", "og-template.html");
const tmpHtml = path.join(rootDir, "scripts", ".og-rendered.tmp.html");
const tmpPng = path.join(rootDir, "scripts", ".og-rendered.tmp.png");
const tmpIconPng = path.join(rootDir, "scripts", ".icon-rendered.tmp.png");

const outJpg = path.join(publicDir, "og-image-v2.jpg");
const outPng = path.join(publicDir, "og-image.png");
const outTouchIcon = path.join(publicDir, "apple-touch-icon.png");
const outFaviconIco = path.join(publicDir, "favicon.ico");

mkdirSync(publicDir, { recursive: true });

const latest = JSON.parse(readFileSync(latestPath, "utf8"));
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const disciplines = String(manifest.stats.disciplines);
const skills = String(manifest.stats.skills);
const resources = Number(manifest.stats.resources).toLocaleString("en-US");
const tools = String(manifest.stats.flagship_tools || latest.stats.repos + (manifest.featured_tools?.length || 0));

const serifWoff = pathToFileURL(
  path.join(rootDir, "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2")
).href;
const geistWoff = pathToFileURL(
  path.join(rootDir, "node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")
).href;
const geistMonoWoff = pathToFileURL(
  path.join(
    rootDir,
    "node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2"
  )
).href;
const fontCss = `
  @font-face { font-family: "Instrument Serif"; src: url("${serifWoff}") format("woff2"); font-weight: 400; font-display: block; }
  @font-face { font-family: "Geist Variable"; src: url("${geistWoff}") format("woff2"); font-weight: 100 900; font-display: block; }
  @font-face { font-family: "Geist Mono Variable"; src: url("${geistMonoWoff}") format("woff2"); font-weight: 100 900; font-display: block; }
`;

const renderedHtml = readFileSync(templatePath, "utf8")
  .replace("{{FONT_CSS}}", fontCss)
  .replaceAll("{{DISCIPLINES}}", disciplines)
  .replaceAll("{{SKILLS}}", skills)
  .replaceAll("{{RESOURCES}}", resources)
  .replaceAll("{{TOOLS}}", tools);
writeFileSync(tmpHtml, renderedHtml, "utf8");

// Render OG card with headless Chrome
execFileSync(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1200,630",
    `--screenshot=${tmpPng}`,
    pathToFileURL(tmpHtml).href,
  ],
  { stdio: "inherit" }
);

// Render 180x180 icon from public/favicon.svg
const iconSvgUrl = pathToFileURL(path.join(publicDir, "favicon.svg")).href;
const tmpIconHtml = path.join(rootDir, "scripts", ".icon.tmp.html");
writeFileSync(
  tmpIconHtml,
  `<!DOCTYPE html><html><body style="margin:0;padding:0;width:180px;height:180px;overflow:hidden;background:#0c0f0e"><img src="${iconSvgUrl}" width="180" height="180" style="display:block"/></body></html>`,
  "utf8"
);
execFileSync(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=180,180",
    `--screenshot=${tmpIconPng}`,
    pathToFileURL(tmpIconHtml).href,
  ],
  { stdio: "inherit" }
);

// Optimize OG JPEG (<150KB), quantized OG PNG (<220KB), apple-touch-icon.png, and favicon.ico via Pillow
execFileSync(
  "python3",
  [
    "-c",
    `
from PIL import Image
og = Image.open(${JSON.stringify(tmpPng)}).convert("RGB")
og.save(${JSON.stringify(outJpg)}, format="JPEG", quality=88, optimize=True, progressive=True)
og_q = og.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
og_q.save(${JSON.stringify(outPng)}, format="PNG", optimize=True)

icon = Image.open(${JSON.stringify(tmpIconPng)}).convert("RGBA")
icon.resize((180, 180), Image.Resampling.LANCZOS).save(${JSON.stringify(outTouchIcon)}, format="PNG", optimize=True)
icon.save(${JSON.stringify(outFaviconIco)}, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
`,
  ],
  { stdio: "inherit" }
);

for (const f of [tmpHtml, tmpPng, tmpIconHtml, tmpIconPng]) {
  rmSync(f, { force: true });
}

for (const f of [outJpg, outPng, outTouchIcon, outFaviconIco]) {
  const bytes = statSync(f).size;
  console.log(`[generate-og] Wrote ${path.relative(rootDir, f)} (${(bytes / 1024).toFixed(1)} KB)`);
}
