// Small, dependency-free checks for the static site.
//   node scripts/check.mjs src    -> checks the source folder
//   node scripts/check.mjs dist   -> checks the built output (no placeholders left)
import { readFile, readdir, access } from "node:fs/promises";
import { join } from "node:path";

const root = process.argv[2] || "src";
const isDist = root === "dist";
const errors = [];
const fail = (msg) => errors.push(msg);
const exists = (p) => access(p).then(() => true, () => false);

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

if (!(await exists(root))) {
  console.error(`Folder "${root}" does not exist. Run "npm run build" first for dist checks.`);
  process.exit(1);
}

const files = await walk(root);
const htmlFiles = files.filter((f) => f.endsWith(".html"));

// 1. Required files
for (const required of ["index.html", "404.html", "_headers", "_redirects", "robots.txt", "sitemap.xml"]) {
  if (!(await exists(join(root, required)))) fail(`missing required file: ${required}`);
}

// 2. HTML checks
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  const rel = file;
  if (!/^<!doctype html>/i.test(html.trim())) fail(`${rel}: missing <!doctype html>`);
  if (!/<html[^>]*\slang="[a-z-]+"/i.test(html)) fail(`${rel}: <html> needs a lang attribute`);
  if (!/<title>[^<]{3,}<\/title>/i.test(html)) fail(`${rel}: needs a non-empty <title>`);
  if (!/<meta[^>]+name="description"[^>]+content="[^"]{20,}"/i.test(html)) fail(`${rel}: needs a meta description (20+ chars)`);
  if (!/<meta[^>]+name="viewport"/i.test(html)) fail(`${rel}: needs a viewport meta tag`);
  for (const img of html.match(/<img\b[^>]*>/gi) || []) {
    if (!/\salt="/i.test(img)) fail(`${rel}: <img> without alt: ${img}`);
  }
  if (/<script\b/i.test(html)) fail(`${rel}: inline/external scripts are blocked by the CSP (script-src 'none')`);
  if (/\sstyle="/i.test(html)) fail(`${rel}: inline style attributes are blocked by the CSP (style-src 'self')`);
  if (isDist && html.includes("%SITE_URL%")) fail(`${rel}: unreplaced %SITE_URL% placeholder`);

  // 3. Internal links and assets must resolve
  const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/gi)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|data:|#)/i.test(ref) || ref.includes("%SITE_URL%")) continue;
    const path = ref.split("#")[0].split("?")[0];
    if (!path.startsWith("/")) { fail(`${rel}: use root-relative links, found "${ref}"`); continue; }
    const target = path === "/" ? "index.html" : path.slice(1);
    if (!(await exists(join(root, target)))) fail(`${rel}: broken internal reference "${ref}"`);
  }
  // 4. In-page anchors must exist
  for (const m of html.matchAll(/\shref="#([^"]+)"/g)) {
    if (!new RegExp(`\\sid="${m[1]}"`).test(html)) fail(`${rel}: anchor #${m[1]} has no matching id`);
  }
}

// 5. Security headers present in _headers
const headersPath = join(root, "_headers");
if (await exists(headersPath)) {
  const headers = await readFile(headersPath, "utf8");
  for (const h of ["Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Content-Security-Policy"]) {
    if (!headers.includes(`${h}:`)) fail(`_headers: missing ${h}`);
  }
}

// 6. Redirect targets must exist
const redirectsPath = join(root, "_redirects");
if (await exists(redirectsPath)) {
  for (const line of (await readFile(redirectsPath, "utf8")).split("\n")) {
    const l = line.trim();
    if (!l || l.startsWith("#")) continue;
    const [from, to, status] = l.split(/\s+/);
    if (!from?.startsWith("/") || !to || !/^30[1278]$/.test(status || "")) fail(`_redirects: bad rule "${l}"`);
    if (to?.startsWith("/") && !to.includes("#") && to !== "/") {
      if (!(await exists(join(root, to.slice(1))))) fail(`_redirects: target "${to}" does not exist`);
    }
  }
}

if (errors.length) {
  console.error(`\n${errors.length} problem(s) found in ${root}/:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`OK: ${htmlFiles.length} HTML files and config in ${root}/ passed all checks`);
