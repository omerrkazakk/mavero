// Sayfa kataloğundan docs/PAGES.md üretir ve kataloğun gerçek rotalarla aynı olduğunu denetler.
import { readFileSync, writeFileSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url);
const pages = JSON.parse(readFileSync(at("../src/pages/catalog.json"), "utf8"));
const source = readFileSync(at("../src/main.tsx"), "utf8");
const [children, rest] = [source.slice(0, source.indexOf("const router")), source.slice(source.indexOf("const router"))];
const paths = (text) => [...text.matchAll(/path: "([^"]+)", lazy/g)].map((m) => m[1]);
const guest = rest.slice(rest.indexOf('path: "r/:slug"'), rest.indexOf('path: "rezervasyon/:token"'));
const real = new Set(["/", "/studio", "/r/:slug", ...paths(children).map((p) => `/studio/${p}`), ...paths(guest).map((p) => `/r/:slug/${p}`), ...paths(rest.replace(guest, "")).filter((p) => p !== "*").map((p) => `/${p}`)]);
const listed = new Set(pages.map((p) => p.path));
const gap = [...real].filter((p) => !listed.has(p)).concat([...listed].filter((p) => !real.has(p)));
if (gap.length) { console.error("Katalog ve rotalar farklı:", gap.join(", ")); process.exit(1); }
if (process.argv.includes("--check")) { console.log(`${listed.size} sayfa rotalarla eşleşiyor`); process.exit(0); }
const base = "http://127.0.0.1:5173";
let out = `# Mavero sayfaları\n\nBu dosya \`frontend/src/pages/catalog.json\` dosyasından \`npm run pages\` komutuyla üretilir. Adresler varsayılan \`${base}\` içindir; MAVERO_BASLAT.bat başka bir port seçerse pencerede yazan adresi kullanın. Geliştirme ortamında aynı liste \`/dev/pages\` adresindedir.\n\n\`:slug\` restoranın sayfa adresi, \`:qr\` masanın QR kodu, \`:token\` rezervasyon bağlantısıdır. Yetkiler ayrıca her API çağrısında sunucuda denetlenir.\n`;
for (const g of new Set(pages.map((p) => p.group))) {
	out += `\n## ${g}\n\n| Sayfa | Adres | Roller | Amaç | Kullandığı API | Durum | Bilinen eksik |\n|---|---|---|---|---|---|---|\n`;
	for (const p of pages.filter((x) => x.group === g)) out += `| ${p.name} | \`${base}${p.path}\` | ${p.roles} | ${p.purpose} | ${p.api} | ${p.status} | ${p.gap || "Yok"} |\n`;
}
out += "\n## Eski adresler\n\n`/welcome`, `/login`, `/reserve`, `/guest/*`, `/operations` ve `/immersive` yeni karşılıklarına yönlendirir.\n";
writeFileSync(at("../../docs/PAGES.md"), out);
