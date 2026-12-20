import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import http from "node:http";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL_NODE_MODULES = "C:/Users/Nghia/.gemini/config/skills/visualize/node_modules";

const require = createRequire(import.meta.url);
const esbuild = require(
  existsSync(join(HERE, "node_modules/esbuild"))
    ? join(HERE, "node_modules/esbuild")
    : join(SKILL_NODE_MODULES, "esbuild")
);

async function build() {
  const result = await esbuild.build({
    entryPoints: [join(HERE, "src/main.js")],
    bundle: true,
    minify: true,
    format: "iife",
    target: ["es2020"],
    write: false,
    nodePaths: [join(HERE, "node_modules"), SKILL_NODE_MODULES],
  });

  const jsCode = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const cssCode = readFileSync(join(HERE, "src/styles.css"), "utf8").replace(/<\/style/gi, "<\\/style");
  const template = readFileSync(join(HERE, "index.html"), "utf8");

  const finalHtml = template
    .replace("<!-- __INLINE_CSS__ -->", () => `<style>\n${cssCode}\n</style>`)
    .replace("<!-- __INLINE_JS__ -->", () => `<script>\n${jsCode}\n</script>`);

  const distDir = join(HERE, "dist");
  mkdirSync(distDir, { recursive: true });
  const outPath = join(distDir, "christmas-tree-3d.html");
  writeFileSync(outPath, finalHtml, "utf8");
  console.log(`Built standalone HTML: ${outPath} (${(finalHtml.length / 1024).toFixed(1)} KB)`);
  return outPath;
}

const outPath = await build();

if (process.argv.includes("--serve")) {
  const port = Number(process.env.PORT || 4173);
  const html = readFileSync(outPath, "utf8");
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(`Serving Christmas Tree 3D at http://127.0.0.1:${port}`);
  });
}
