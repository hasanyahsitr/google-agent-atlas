import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

const dataRoot = path.resolve(import.meta.dirname, "data");

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: "serve-local-open-data",
      configureServer(server) {
        server.middlewares.use("/data", (req, res, next) => {
          const clean = decodeURIComponent((req.url || "").split("?")[0]).replace(/^\/+/, "");
          const target = path.resolve(dataRoot, clean);
          if (!target.startsWith(dataRoot) || !existsSync(target) || !statSync(target).isFile()) {
            return next();
          }
          res.setHeader(
            "Content-Type",
            target.endsWith(".json")
              ? "application/json; charset=utf-8"
              : target.endsWith(".md")
                ? "text/markdown; charset=utf-8"
                : "application/octet-stream"
          );
          createReadStream(target).pipe(res);
        });
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
  },
});
