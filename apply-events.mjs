// Run from an app root:  node apply-events.mjs   (works for partner and consumer; idempotent)
import fs from "fs";
const p = (f) => `src/${f}`;
const read = (f) => fs.readFileSync(p(f), "utf8");
const write = (f, s) => fs.writeFileSync(p(f), s);

if (fs.existsSync(p("components/partner/DashboardShell.tsx"))) {
  const f = "components/partner/DashboardShell.tsx";
  let s = read(f);
  if (s.includes('"/dashboard/events"')) { console.log("partner: already patched"); process.exit(0); }
  if (!/\bTrophy\b/.test(s)) s = s.replace(/import \{([^}]*)\} from "lucide-react";/, (m, a) => `import {\n  Trophy,\n  ${a.trim()}\n} from "lucide-react";`);
  s = s.replace(/(export type NavKey =\s*)/, '$1"events" | ');
  const item = `  {\n    key: "events",\n    label: "Events",\n    to: "/dashboard/events",\n    icon: Trophy,\n    live: true,\n    ownerOnly: true,\n  },\n`;
  const re = /  \{\s*\n\s*key: "payouts"/;
  if (!re.test(s)) { console.error("Could not find payouts nav item; add Events item manually."); process.exit(1); }
  s = s.replace(re, (m) => item + m);
  write(f, s);
  console.log("partner: Events nav added");
} else if (fs.existsSync(p("routes/venues.$venueId.tsx"))) {
  const f = "routes/venues.$venueId.tsx";
  let s = read(f);
  if (s.includes("VenueEvents")) { console.log("consumer: already patched"); process.exit(0); }
  s = s.replace(/(import \{ VenueGroupCard \} from "[^"]+";\n)/, `$1import { VenueEvents } from "@/components/jp/VenueEvents";\n`);
  const re = /<VenueGroupCard[^>]*\/>/;
  if (!re.test(s)) { console.error("Could not find <VenueGroupCard />; add <VenueEvents venueId={venue.id} /> manually."); process.exit(1); }
  s = s.replace(re, (m) => `${m}\n\n            <VenueEvents venueId={venue.id} />`);
  write(f, s);
  console.log("consumer: VenueEvents added to venue page");
} else { console.error("Run from the partner or consumer app root."); process.exit(1); }
