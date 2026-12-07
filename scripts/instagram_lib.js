// Shared helpers for Instagram cards: captions, image fetching and rendering.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SITE = "https://turkish-events-uk.vercel.app";
const CARD_HTML = "file://" + path.join(ROOT, "instagram/card.html");

const londonToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

const nice = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("en-GB",
  { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const CATEGORY_TAG = {
  "Music": "#TurkishMusic", "Exhibition": "#LondonExhibitions", "Theatre & comedy": "#StandUpComedy",
  "Party": "#LondonNightlife", "Workshop": "#LondonWorkshops", "Talk": "#LondonTalks", "Sport": "#Football",
  "Tour": "#LondonTours", "Festival": "#LondonFestival", "Community": "#LondonCommunity",
};

// "Paper Marbling Course | In Person | Beginner" -> "Paper Marbling Course"
const cleanTitle = (t) => t.split(/\s+\|\s+/)[0].trim() || t;

function caption(e) {
  const tags = ["#TurkishLondon", "#LondonEvents", "#TürklerLondra", "#Londra"];
  if (CATEGORY_TAG[e.category]) tags.push(CATEGORY_TAG[e.category]);
  return [
    cleanTitle(e.title),
    "",
    e.summary || "",
    "",
    `📍 ${[e.venue, e.area].filter(Boolean).join(", ")}`,
    `🗓 ${nice(e.start)}${e.end && e.end !== e.start ? " to " + nice(e.end) : ""}${e.time ? " · " + e.time : ""}`,
    "",
    `Full details and tickets: link in bio, or ${SITE}/event.html?id=${encodeURIComponent(e.id)}`,
    "",
    tags.join(" "),
  ].join("\n").replace(/\n{3,}/g, "\n\n");
}

// Prefer full-size originals over the small thumbnails stored in the feed
function bestImageUrl(url) {
  if (!url) return "";
  // Eventbrite: img.evbuc.com/<encoded original>?w=512... -> the original upload
  const eb = url.match(/^https:\/\/img\.evbuc\.com\/(https%3A%2F%2Fcdn\.evbuc\.com[^?]+)/);
  if (eb) return decodeURIComponent(eb[1]);
  // Drupal image styles (e.g. Barbican): /files/styles/large/public/x.png.avif?itok=... -> /files/x.png
  const dr = url.match(/^(https?:\/\/[^?]+\/files)\/styles\/[^/]+\/public\/([^?]+?)(\.(?:webp|avif))?(\?.*)?$/);
  if (dr) return `${dr[1]}/${dr[2]}`;
  return url;
}

// Image type from the first bytes (some CDNs send binary/octet-stream)
function sniff(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.slice(0, 4).toString("hex") === "89504e47") return "image/png";
  if (buf.slice(0, 3).toString() === "GIF") return "image/gif";
  if (buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return "image/webp";
  if (buf.slice(4, 12).toString().startsWith("ftypavi")) return "image/avif";
  return "";
}

// Fetch outside the page and return a data: URI, so CDN cross-origin rules can't block it
async function fetchImage(page, url) {
  for (const u of [...new Set([bestImageUrl(url), url])].filter(Boolean)) {
    try {
      const r = await page.request.get(u, { timeout: 20000 });
      if (!r.ok()) continue;
      const body = await r.body();
      const type = sniff(body);
      if (type) return `data:${type};base64,${body.toString("base64")}`;
    } catch (err) { /* try the next candidate */ }
  }
  return "";
}

// Renders one card to `file` (JPEG). design: "auto" | "iznik" | "poster" | "ticket". Returns the design used.
async function renderCard(page, event, { design = "auto", today = londonToday(), file }) {
  const image = event.image ? await fetchImage(page, event.image) : "";
  await page.goto(CARD_HTML);
  const used = await page.evaluate((c) => { window.CARD = c; return window.render(); }, { design, event: { ...event, title: cleanTitle(event.title), image }, today });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type: "jpeg", quality: 92 });
  return used;
}

async function newCardPage(browser) {
  return browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
}

module.exports = { cleanTitle, ROOT, SITE, londonToday, caption, bestImageUrl, renderCard, newCardPage };
