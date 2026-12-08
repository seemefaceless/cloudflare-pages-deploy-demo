// Copies src/ to dist/ and fills in the %SITE_URL% placeholder.
// No dependencies, so the build is fast and reproducible.
import { cp, rm, readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";

const SRC = "src";
const OUT = "dist";
const SITE_URL = (process.env.SITE_URL || "https://saltgrass-demo.pages.dev").replace(/\/+$/, "");
const TEXT_EXT = new Set([".html", ".txt", ".xml", ".css", ".svg", ""]);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(p)));
    else files.push(p);
  }
  return files;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(SRC, OUT, { recursive: true });

let replaced = 0;
for (const file of await walk(OUT)) {
  if (!TEXT_EXT.has(extname(file))) continue;
  const text = await readFile(file, "utf8");
  if (text.includes("%SITE_URL%")) {
    await writeFile(file, text.replaceAll("%SITE_URL%", SITE_URL));
    replaced++;
  }
}

const files = await walk(OUT);
console.log(`Built ${files.length} files into ${OUT}/ (SITE_URL=${SITE_URL}, placeholders filled in ${replaced} files)`);
