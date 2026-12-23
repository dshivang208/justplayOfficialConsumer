// Rebrand JustPlay -> Sporyn. Run from the ROOT of each app (consumer, partner, admin):
//   node rebrand-sporyn.mjs
// Safe to run twice. Only touches UI text, logo box and favicon.
import fs from "node:fs";
import path from "node:path";

const FAVICON_B64 = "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";
const ENTITY = "JustPlay Sports Pvt. Ltd."; // legal company name is left as-is

const MARK = `export function SporynMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      <path
        d="M22.2 10.4C21 8.7 18.9 7.8 16.4 7.8c-3.2 0-5.4 1.6-5.4 4 0 5.4 10.4 2.6 10.4 8.2 0 2.5-2.3 4.2-5.6 4.2-2.6 0-4.9-1-6.3-2.8"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
`;

const exists = (p) => fs.existsSync(p);
const app = exists("src/components/jp/Navbar.tsx") ? "consumer"
  : exists("src/components/partner/Logo.tsx") ? "partner"
  : exists("src/components/admin/AdminShell.tsx") ? "admin" : null;
if (!app) { console.error("Run this from the project root (folder with package.json and src/)."); process.exit(1); }
const markDir = { consumer: "src/components/jp", partner: "src/components/partner", admin: "src/components/admin" }[app];
const markImport = `import { SporynMark } from "@/${markDir.replace("src/", "")}/SporynMark";`;

function walk(p, out = []) {
  if (!exists(p)) return out;
  const st = fs.statSync(p);
  if (st.isFile()) { out.push(p); return out; }
  for (const f of fs.readdirSync(p)) {
    if (f === "node_modules" || f === "migrations") continue;
    walk(path.join(p, f), out);
  }
  return out;
}

let changed = 0;
const files = [...walk("src"), ...walk("public"), ...walk("supabase/functions"), "index.html"]
  .filter((f) => /\.(tsx?|css|html|js|mjs)$/.test(f) && exists(f) && !f.endsWith("routeTree.gen.ts"));
for (const f of files) {
  let s = fs.readFileSync(f, "utf8");
  const o = s;
  s = s.split(ENTITY).join("@@ENTITY@@").replace(/JustPlay/g, "Sporyn").replace(/JUSTPLAY/g, "SPORYN").split("@@ENTITY@@").join(ENTITY);
  if (s !== o) { fs.writeFileSync(f, s); changed++; }
}

// logo box: "J" / "JP" letter -> S mark
const logoFiles = { consumer: ["src/components/jp/Navbar.tsx", "src/components/jp/Footer.tsx"],
  partner: ["src/components/partner/Logo.tsx"],
  admin: ["src/components/admin/AdminShell.tsx", "src/routes/login.tsx"] }[app];
for (const f of logoFiles) {
  if (!exists(f)) continue;
  let s = fs.readFileSync(f, "utf8");
  const n = s.replace(/(>\s*)(JP|J)(\s*<\/(?:span|div)>)/g, '$1<SporynMark className="h-5 w-5" />$3');
  if (n !== s) {
    s = n;
    if (!s.includes("SporynMark }")) s = markImport + "\n" + s;
    fs.writeFileSync(f, s); changed++;
  }
}
fs.writeFileSync(path.join(markDir, "SporynMark.tsx"), MARK);

if (app === "consumer") {
  for (const [f, pairs] of [
    ["src/routes/profile.tsx", [['initials || "JP"', 'initials || "SP"']]],
    ["src/routes/__root.tsx", [['title: "Lovable App"', 'title: "Sporyn — Book Sports Venues & Host Games"'],
      ['content: "Lovable App"', 'content: "Sporyn — Book Sports Venues & Host Games"'],
      ['content: "Lovable Generated Project"', 'content: "Book sports venues, host games and find players near you."']]],
  ]) {
    if (!exists(f)) continue;
    let s = fs.readFileSync(f, "utf8");
    for (const [a, b] of pairs) s = s.split(a).join(b);
    fs.writeFileSync(f, s);
  }
}

fs.mkdirSync("public", { recursive: true });
fs.writeFileSync("public/favicon.ico", Buffer.from(FAVICON_B64, "base64"));
console.log(`[${app}] Sporyn rebrand done. ${changed} files updated, logo + favicon replaced.`);
