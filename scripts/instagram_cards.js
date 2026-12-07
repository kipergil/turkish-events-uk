#!/usr/bin/env node
// Renders Instagram post cards (1080x1350 JPEG) and captions for events in data/events.json.
//
//   node scripts/instagram_cards.js --ids id1,id2 --designs iznik,poster,ticket --out instagram/preview
//
// Options:
//   --ids       comma-separated event ids (default: the next 5 upcoming events)
//   --designs   any of iznik, poster, ticket (default: all three)
//   --out       output folder (default: instagram/preview)
//   --today     YYYY-MM-DD, for "on now" wording (default: today, London)
//   --sheet     also write contact-sheet.png showing every card side by side
// Needs Playwright (preinstalled in Claude cloud sessions; `npm i playwright` elsewhere).

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const SITE = "https://turkish-events-uk.vercel.app";

function args() {
  const a = {}; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (!v[i].startsWith("--")) continue;
    const k = v[i].slice(2); const next = v[i + 1];
    a[k] = next && !next.startsWith("--") ? (i++, next) : true;
  }
  return a;
}

const londonToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

const nice = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("en-GB",
  { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function caption(e) {
  const tags = ["#TurkishLondon", "#LondonEvents", "#TürklerLondra", "#Londra"];
  const cat = { "Music": "#TurkishMusic", "Exhibition": "#LondonExhibitions", "Theatre & comedy": "#StandUpComedy",
    "Party": "#LondonNightlife", "Workshop": "#LondonWorkshops", "Talk": "#LondonTalks", "Sport": "#Football",
    "Tour": "#LondonTours", "Festival": "#LondonFestival", "Community": "#LondonCommunity" }[e.category];
  if (cat) tags.push(cat);
  const lines = [
    e.title,
    "",
    e.summary || "",
    "",
    `📍 ${[e.venue, e.area].filter(Boolean).join(", ")}`,
    `🗓 ${nice(e.start)}${e.end && e.end !== e.start ? " to " + nice(e.end) : ""}${e.time ? " · " + e.time : ""}`,
    "",
    `Full details and tickets: link in bio, or ${SITE}/event.html?id=${encodeURIComponent(e.id)}`,
    "",
    tags.join(" "),
  ];
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

(async () => {
  const opt = args();
  const today = opt.today || londonToday();
  const designs = (opt.designs || "iznik,poster,ticket").split(",");
  const out = path.resolve(ROOT, opt.out || "instagram/preview");
  const { events } = JSON.parse(fs.readFileSync(path.join(ROOT, "data/events.json"), "utf8"));

  let picked;
  if (opt.ids) {
    picked = opt.ids.split(",").map((id) => events.find((e) => e.id === id) || (() => { throw new Error(`No event ${id}`); })());
  } else {
    picked = events.filter((e) => (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 5);
  }

  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const files = [];
  for (const e of picked) {
    // Fetch the photo outside the page and embed it, so CDN cross-origin rules can't block it
    let image = "";
    if (e.image) {
      try {
        const r = await page.request.get(e.image, { timeout: 20000 });
        if (r.ok()) image = `data:${r.headers()["content-type"] || "image/jpeg"};base64,${(await r.body()).toString("base64")}`;
      } catch (err) { console.warn("image failed for", e.id, err.message); }
    }
    for (const design of designs) {
      await page.goto("file://" + path.join(ROOT, "instagram/card.html"));
      await page.evaluate((c) => { window.CARD = c; return window.render(); }, { design, event: { ...e, image }, today });
      const file = path.join(out, `${e.id}--${design}.jpg`);
      await page.screenshot({ path: file, type: "jpeg", quality: 92 });
      files.push({ file, design, id: e.id });
      console.log("wrote", path.relative(ROOT, file));
    }
    fs.writeFileSync(path.join(out, `${e.id}.caption.txt`), caption(e));
  }

  if (opt.sheet) {
    // Contact sheet: one row per event, one column per design
    const cell = 360, gap = 24;
    const rows = picked.map((e) => designs.map((d) => {
      const f = files.find((x) => x.id === e.id && x.design === d).file;
      return `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString("base64")}">`;
    }).join("")).map((r) => `<div class="r">${r}</div>`).join("");
    const head = designs.map((d) => `<div>${{ iznik: "A · İznik", poster: "B · Poster", ticket: "C · Ticket" }[d] || d}</div>`).join("");
    const w = designs.length * cell + (designs.length + 1) * gap;
    await page.setViewportSize({ width: w, height: 800 });
    await page.setContent(`<style>body{margin:0;padding:${gap}px;background:#E9ECF2;font:700 22px system-ui;color:#16224A}
      .h,.r{display:flex;gap:${gap}px;margin-bottom:${gap}px}.h div{width:${cell}px;text-align:center}
      img{width:${cell}px;height:${cell * 1.25}px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.15)}</style>
      <div class="h">${head}</div>${rows}`);
    await page.screenshot({ path: path.join(out, "contact-sheet.png"), fullPage: true });
    console.log("wrote", path.relative(ROOT, path.join(out, "contact-sheet.png")));
  }
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
