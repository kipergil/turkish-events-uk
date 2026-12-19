#!/usr/bin/env node
// Preview tool: renders Instagram post cards (1080x1350 JPEG) and captions for upcoming events in Directus
// (needs DIRECTUS_TOKEN, see scripts/teu_directus.js).
//
//   node scripts/instagram_cards.js --sheet
//   node scripts/instagram_cards.js --ids id1,id2 --designs auto,iznik,poster,ticket --out instagram/preview
//
// Options:
//   --ids       comma-separated event ids (default: the next 5 upcoming events)
//   --designs   any of auto, iznik, poster, ticket (default: auto = Poster if the event has a proper photo, else Ticket)
//   --out       output folder (default: instagram/preview)
//   --today     YYYY-MM-DD, for "on now" wording (default: today, London)
//   --sheet     also write contact-sheet.png showing every card side by side
//   --no-nearby skip slide 2 (Turkish restaurants within 3 km of the venue, only made when there are some)
// Needs Playwright (preinstalled in Claude cloud sessions; `npm i playwright` elsewhere).

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { ROOT, londonToday, caption, renderCard, newCardPage, nearbyVenues, cleanTitle, loadRestaurants } = require("./instagram_lib");
const directus = require("./teu_directus");

function args() {
  const a = {}; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (!v[i].startsWith("--")) continue;
    const k = v[i].slice(2); const next = v[i + 1];
    a[k] = next && !next.startsWith("--") ? (i++, next) : true;
  }
  return a;
}

const LABEL = { iznik: "A · İznik", poster: "B · Poster", ticket: "C · Ticket", nearby: "Slide 2 · Nearby" };

(async () => {
  const opt = args();
  const today = opt.today || londonToday();
  const designs = (opt.designs || "auto").split(",");
  const out = path.resolve(ROOT, opt.out || "instagram/preview");
  const events = await directus.upcomingEvents(today);
  await loadRestaurants();

  const picked = opt.ids
    ? opt.ids.split(",").map((id) => events.find((e) => e.id === id) || (() => { throw new Error(`No event ${id}`); })())
    : events.filter((e) => (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 5);

  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await newCardPage(browser);
  const files = [];
  for (const e of picked) {
    for (const design of designs) {
      const file = path.join(out, `${e.id}--${design}.jpg`);
      const used = await renderCard(page, e, { design, today, file });
      files.push({ file, design, used, id: e.id });
      console.log("wrote", path.relative(ROOT, file), design === "auto" ? `(${used})` : "");
    }
    const venues = opt["no-nearby"] ? [] : nearbyVenues(e);
    if (venues.length) {
      const file = path.join(out, `${e.id}--nearby.jpg`);
      await renderCard(page, e, { design: "nearby", today, file, venues });
      files.push({ file, design: "nearby", used: "nearby", id: e.id });
      console.log("wrote", path.relative(ROOT, file), `(${venues.length} nearby)`);
    }
    fs.writeFileSync(path.join(out, `${e.id}.caption.txt`), caption(e, { nearby: venues.length }));
  }

  if (opt.sheet) {
    // Contact sheet: one group per event holding its slides (each design, then slide 2 if any)
    const cell = 340, gap = 24;
    const cols = [...designs, ...(opt["no-nearby"] ? [] : ["nearby"])];
    const img = (f) => `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString("base64")}">`;
    const groups = picked.map((e) => {
      const slides = cols.map((d) => {
        const x = files.find((f) => f.id === e.id && f.design === d);
        if (!x) return `<figure><div class="none">No Turkish restaurants within 3 km<br>→ single-image post</div><span>${LABEL[d]}</span></figure>`;
        return `<figure>${img(x.file)}<span>${d === "auto" ? LABEL[x.used] : LABEL[d]}</span></figure>`;
      }).join("");
      return `<section><h3>${cleanTitle(e.title).replace(/</g, "&lt;")}</h3><div class="s">${slides}</div></section>`;
    }).join("");
    const groupW = cols.length * cell + (cols.length - 1) * 10;
    const perRow = cols.length > 2 ? 1 : 2;
    await page.setViewportSize({ width: perRow * groupW + (perRow + 1) * gap + (perRow - 1) * 16, height: 800 });
    await page.setContent(`<style>body{margin:0;padding:${gap}px;background:#E9ECF2;font:700 20px system-ui;color:#16224A;display:flex;flex-wrap:wrap;gap:${gap}px ${gap + 16}px}
      section{width:${groupW}px}h3{margin:0 0 10px;font-size:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .s{display:flex;gap:10px}figure{margin:0;width:${cell}px;text-align:center}figure span{display:block;margin-top:8px;font-size:16px;color:#566079}
      img,.none{width:${cell}px;height:${cell * 1.25}px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.15)}
      .none{box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;padding:30px;background:#DDE2EC;box-shadow:none;border:2px dashed #B8C1D3;color:#566079;font-size:17px;line-height:1.4}</style>
      ${groups}`);
    await page.screenshot({ path: path.join(out, "contact-sheet.png"), fullPage: true });
    console.log("wrote", path.relative(ROOT, path.join(out, "contact-sheet.png")));
  }
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
