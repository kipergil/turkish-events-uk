#!/usr/bin/env node
// Preview tool: renders Instagram post cards (1080x1350 JPEG) and captions for events in data/events.json.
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
// Needs Playwright (preinstalled in Claude cloud sessions; `npm i playwright` elsewhere).

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { ROOT, londonToday, caption, renderCard, newCardPage } = require("./instagram_lib");

function args() {
  const a = {}; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (!v[i].startsWith("--")) continue;
    const k = v[i].slice(2); const next = v[i + 1];
    a[k] = next && !next.startsWith("--") ? (i++, next) : true;
  }
  return a;
}

const LABEL = { iznik: "A · İznik", poster: "B · Poster", ticket: "C · Ticket" };

(async () => {
  const opt = args();
  const today = opt.today || londonToday();
  const designs = (opt.designs || "auto").split(",");
  const out = path.resolve(ROOT, opt.out || "instagram/preview");
  const { events } = JSON.parse(fs.readFileSync(path.join(ROOT, "data/events.json"), "utf8"));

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
    fs.writeFileSync(path.join(out, `${e.id}.caption.txt`), caption(e));
  }

  if (opt.sheet) {
    // Contact sheet: one row per event, one column per design
    const cell = 360, gap = 24;
    const rows = picked.map((e) => designs.map((d) => {
      const x = files.find((f) => f.id === e.id && f.design === d);
      const tag = d === "auto" ? `<span>${LABEL[x.used]}</span>` : "";
      return `<figure><img src="data:image/jpeg;base64,${fs.readFileSync(x.file).toString("base64")}">${tag}</figure>`;
    }).join(""));
    // One design: flow all cards in a 3-wide grid. Several: one row per event.
    const body = designs.length === 1 ? `<div class="r">${rows.join("")}</div>` : rows.map((r) => `<div class="r">${r}</div>`).join("");
    const head = designs.length > 1 || designs[0] !== "auto"
      ? `<div class="h">${designs.map((d) => `<div>${LABEL[d] || "Auto"}</div>`).join("")}</div>` : "";
    const cols = designs.length === 1 ? Math.min(3, picked.length) : designs.length;
    const w = cols * cell + (cols + 1) * gap;
    await page.setViewportSize({ width: w, height: 800 });
    await page.setContent(`<style>body{margin:0;padding:${gap}px;background:#E9ECF2;font:700 22px system-ui;color:#16224A}
      .h,.r{display:flex;flex-wrap:wrap;gap:${gap}px;margin-bottom:${gap}px}.h div{width:${cell}px;text-align:center}
      figure{margin:0;width:${cell}px;text-align:center}figure span{display:block;margin-top:10px;font-size:18px;color:#566079}
      img{width:${cell}px;height:${cell * 1.25}px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.15)}</style>
      ${head}${body}`);
    await page.screenshot({ path: path.join(out, "contact-sheet.png"), fullPage: true });
    console.log("wrote", path.relative(ROOT, path.join(out, "contact-sheet.png")));
  }
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
