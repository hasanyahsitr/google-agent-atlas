import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = path.resolve(import.meta.dirname, "..");
const templateUrl = pathToFileURL(path.join(rootDir, "scripts", "og-template.html")).href;
const publicDir = path.join(rootDir, "public");
const outPath = path.join(publicDir, "og-image.png");

mkdirSync(publicDir, { recursive: true });

execFileSync(
  "/usr/bin/google-chrome",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1200,630",
    `--screenshot=${outPath}`,
    templateUrl,
  ],
  { stdio: "inherit" }
);

console.log(`[generate-og] Wrote ${path.relative(rootDir, outPath)} (1200x630)`);
