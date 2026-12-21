#!/usr/bin/env node
// Instagram auto-posting, run by .github/workflows/instagram.yml.
//
//   node scripts/instagram_post.js prepare --out DIR [--count N] [--today YYYY-MM-DD]
//       Picks events not yet posted, renders DIR/<id>.jpg (Poster if the event has a proper photo, else Ticket)
//       and writes DIR/queue.json. Changes nothing in the repo; on its own this is the dry run.
//   node scripts/instagram_post.js publish --queue DIR/queue.json --base-url URL --results FILE
//       Publishes each queued card through the Instagram API. The image must be public at <base-url>/<id>.jpg.
//       Needs IG_ACCESS_TOKEN and IG_USER_ID.
//   node scripts/instagram_post.js record --results FILE
//       Adds the published posts to the teu_instagram_posts collection in Directus.
//
// Events, restaurants and the posted log come from Directus (DIRECTUS_TOKEN, see scripts/teu_directus.js).
//   node scripts/instagram_post.js check [--github-output FILE]
//       Read-only access check (account, publishing quota). Writes ok=true|false to FILE. When Meta has
//       blocked the app (code 200, subcode 5258005 "API access blocked") it warns and exits 0, so the
//       workflow skips posting quietly until Meta lifts the block.
//   node scripts/instagram_post.js refresh-token [--write FILE]
//       Extends the long-lived token by 60 days. Writes the new token to FILE only if it changed.
//
// Which events get picked is set in instagram/config.json.

const fs = require("fs");
const path = require("path");
const { ROOT, londonToday, caption, renderCard, newCardPage, nearbyVenues, loadRestaurants } = require("./instagram_lib");
const directus = require("./teu_directus");

// Instagram-login tokens ("IG...") use graph.instagram.com. Tokens from Meta's Business/Unified login
// ("EAA...") use graph.facebook.com. IG_API_BASE overrides either, for testing.
const apiBase = (token) => process.env.IG_API_BASE ||
  (String(token).startsWith("EAA") ? "https://graph.facebook.com/v22.0" : "https://graph.instagram.com/v22.0");
const CONFIG = path.join(ROOT, "instagram/config.json");
const LOCATIONS = path.join(ROOT, "instagram/locations.json");

// Location tag: instagram/locations.json maps an event id or venue name to the venue's Facebook Page ID
function locationFor(e) {
  const map = readJson(LOCATIONS, {});
  const id = map[e.id] || map[e.venue];
  return id && /^\d+$/.test(String(id)) ? String(id) : "";
}

const readJson = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + "\n");
const londonNow = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

function args() {
  const a = { _: [] }; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (!v[i].startsWith("--")) { a._.push(v[i]); continue; }
    const k = v[i].slice(2); const next = v[i + 1];
    a[k] = next && !next.startsWith("--") ? (i++, next) : true;
  }
  return a;
}

// ---------- choosing events ----------

async function pickEvents(today, count) {
  const cfg = readJson(CONFIG, {});
  const posted = await directus.postedLog();
  const events = await directus.upcomingEvents(today);
  const from = addDays(today, cfg.minDaysAhead ?? 1);
  const until = addDays(today, cfg.lookaheadDays ?? 28);
  const skipCat = new Set(cfg.skipCategories || []);
  const skipId = new Set(cfg.skipIds || []);
  const priority = cfg.priorityIds || [];

  const eligible = events.filter((e) => {
    if (posted[e.id] || skipId.has(e.id) || skipCat.has(e.category)) return false;
    const end = e.end || e.start;
    // Same-day events only while they haven't started yet (London time)
    if (e.start === today && today === londonToday() && e.time && e.time <= londonNow()) return false;
    const upcoming = e.start >= from && e.start <= until;
    const runningOn = e.start < from && end >= addDays(today, 7);   // exhibitions etc. still open for a week+
    return upcoming || runningOn;
  });
  // Order, by tier:
  //   0  priorityIds from the config, in the order listed
  //   1  events starting within `urgentDays`, soonest first: post them now or never
  //   2  events already running (exhibitions, courses), closing soonest first: flexible, so they come after tier 1
  //   3  everything else upcoming, soonest first
  const urgentUntil = addDays(today, cfg.urgentDays ?? 3);
  const tier = (e) => {
    if (priority.includes(e.id)) return 0;
    if (e.start < from) return 2;
    return e.start <= urgentUntil ? 1 : 3;
  };
  const key = (e) => (priority.includes(e.id) ? String(priority.indexOf(e.id)).padStart(4, "0")
    : tier(e) === 2 ? (e.end || e.start) : e.start);
  eligible.sort((a, b) => tier(a) - tier(b) || key(a).localeCompare(key(b)) || a.id.localeCompare(b.id));
  return eligible.slice(0, count);
}

// Meta blocked the app after bursts of posts, so every run, scheduled or manual, stays inside
// a rolling 24-hour cap and a minimum gap between posts, counted from the Directus post log.
async function postingBudget(cfg, wanted) {
  const max = Number(cfg.maxPostsPer24h ?? 2);
  const gapHours = Number(cfg.minHoursBetweenPosts ?? 0);
  const times = Object.values(await directus.postedLog())
    .map((r) => Date.parse(r.posted_at)).filter(Number.isFinite);
  const now = Date.now();
  const last24h = times.filter((t) => now - t < 864e5).length;
  const last = times.length ? Math.max(...times) : 0;
  const hoursSince = (now - last) / 36e5;
  let budget = Math.max(0, Math.min(wanted, max - last24h));
  if (gapHours > 0) {
    if (last && hoursSince < gapHours) budget = 0;
    else budget = Math.min(budget, 1); // with a gap set, never more than one post per run
  }
  console.log(`Posting budget: ${budget} (asked ${wanted}; ${last24h}/${max} posted in the last 24 h` +
    (last ? `, last post ${hoursSince.toFixed(1)} h ago, minimum gap ${gapHours} h)` : ")"));
  return budget;
}

async function prepare(opt) {
  const today = opt.today || londonToday();
  const cfg = readJson(CONFIG, {});
  const out = path.resolve(opt.out || "instagram-out");
  const count = await postingBudget(cfg, Number(opt.count || cfg.postsPerRun || 1));
  const picked = count ? await pickEvents(today, count) : [];
  await loadRestaurants();
  fs.mkdirSync(out, { recursive: true });
  const queue = [];
  if (picked.length) {
    const { chromium } = require("playwright");
    const browser = await chromium.launch();
    const page = await newCardPage(browser);
    for (const e of picked) {
      const file = path.join(out, `${e.id}.jpg`);
      const design = await renderCard(page, e, { design: "auto", today, file });
      const files = [`${e.id}.jpg`];
      // Slide 2 only when the event page lists Turkish restaurants within 3 km
      const venues = nearbyVenues(e);
      if (venues.length) {
        await renderCard(page, e, { design: "nearby", today, file: path.join(out, `${e.id}-2.jpg`), venues });
        files.push(`${e.id}-2.jpg`);
      }
      const text = caption(e, { nearby: venues.length });
      fs.writeFileSync(path.join(out, `${e.id}.caption.txt`), text);
      const location_id = locationFor(e);
      queue.push({ id: e.id, title: e.title, design, caption: text, files, ...(location_id && { location_id }) });
      console.log(`prepared ${e.id} (${design}${venues.length ? ` + ${venues.length} nearby` : ""}): ${e.title}`);
    }
    await browser.close();
  } else console.log("Nothing new to post.");
  writeJson(path.join(out, "queue.json"), queue);
}

// ---------- Instagram API ----------

function creds() {
  const token = process.env.IG_ACCESS_TOKEN, user = process.env.IG_USER_ID;
  if (!token || !user) throw new Error("IG_ACCESS_TOKEN and IG_USER_ID must be set.");
  return { token, user };
}

async function api(method, pathname, params) {
  const url = new URL(apiBase(params.access_token) + pathname);
  const init = { method };
  if (method === "GET") Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  else init.body = new URLSearchParams(params);
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(`${method} ${pathname}: ${res.status} ${JSON.stringify(body.error || body)}`);
  return body;
}

async function waitForUrl(url, minutes = 5) {
  for (let i = 0; i < minutes * 6; i++) {
    const r = await fetch(url, { method: "HEAD" }).catch(() => null);
    if (r && r.ok) return;
    await sleep(10000);
  }
  throw new Error(`Image never became reachable: ${url}`);
}

// Instagram fetches and processes media asynchronously
async function waitForContainer(token, id) {
  for (let i = 0; i < 15; i++) {
    const s = await api("GET", `/${id}`, { fields: "status_code,status", access_token: token });
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Container ${s.status_code}: ${s.status}`);
    await sleep(10000);
  }
  throw new Error(`Container ${id} not ready in time`);
}

// One image: a single post. Two or more: a carousel (slide 1 the event, slide 2 nearby restaurants).
// With item.location_id the post is tagged with that place; if Instagram refuses the tag,
// it posts again without it rather than not at all.
async function publishOne(c, item, imageUrls) {
  if (item.location_id) {
    try { return { ...(await publishMedia(c, item, imageUrls, item.location_id)), location: "tagged" }; }
    catch (err) { console.warn(`Location ${item.location_id} refused for ${item.id}, posting without it: ${err.message}`); }
  }
  return { ...(await publishMedia(c, item, imageUrls, "")), ...(item.location_id && { location: "refused" }) };
}

async function publishMedia({ token, user }, item, imageUrls, locationId) {
  for (const u of imageUrls) await waitForUrl(u);
  const loc = locationId ? { location_id: locationId } : {};
  let container;
  if (imageUrls.length === 1) {
    container = await api("POST", `/${user}/media`, { image_url: imageUrls[0], caption: item.caption, ...loc, access_token: token });
  } else {
    const children = [];
    for (const u of imageUrls) {
      const child = await api("POST", `/${user}/media`, { image_url: u, is_carousel_item: "true", access_token: token });
      await waitForContainer(token, child.id);
      children.push(child.id);
    }
    container = await api("POST", `/${user}/media`, { media_type: "CAROUSEL", children: children.join(","), caption: item.caption, ...loc, access_token: token });
  }
  await waitForContainer(token, container.id);
  const media = await api("POST", `/${user}/media_publish`, { creation_id: container.id, access_token: token });
  const info = await api("GET", `/${media.id}`, { fields: "permalink", access_token: token }).catch(() => ({}));
  return { media_id: media.id, permalink: info.permalink || "" };
}

async function publish(opt) {
  const c = creds();
  const queue = readJson(path.resolve(opt.queue), []);
  const base = String(opt["base-url"]).replace(/\/$/, "");
  const results = [];
  let failed = 0;
  for (const item of queue) {
    try {
      const r = await publishOne(c, item, (item.files || [item.file]).map((f) => `${base}/${f}`));
      results.push({ id: item.id, design: item.design, slides: (item.files || [item.file]).length, posted_at: new Date().toISOString(), ...r });
      console.log(`published ${item.id}: ${r.permalink || r.media_id}`);
    } catch (err) {
      failed++;
      console.error(`FAILED ${item.id}: ${err.message}`);
    }
  }
  writeJson(path.resolve(opt.results), results);
  if (failed) process.exitCode = 1;
}

async function record(opt) {
  const results = readJson(path.resolve(opt.results), []);
  await directus.recordPosts(results);
  console.log(`recorded ${results.length} post(s) in Directus`);
}

const BLOCKED_SUBCODE = 5258005;

async function check(opt) {
  const { token, user } = creds();
  const out = (k, v) => opt["github-output"] && fs.appendFileSync(opt["github-output"], `${k}=${v}\n`);
  try {
    // By account id, not /me: with a Facebook-login token (EAA...) /me is the Facebook user, not Instagram.
    const me = await api("GET", `/${user}`, { fields: "username", access_token: token });
    const quota = await api("GET", `/${user}/content_publishing_limit`, { fields: "quota_usage,config", access_token: token })
      .catch((err) => ({ error: err.message }));
    const used = quota.data?.[0]?.quota_usage, total = quota.data?.[0]?.config?.quota_total;
    console.log(`Instagram access OK: @${me.username}${used != null ? `, ${used}/${total ?? "?"} posts used in the last 24 hours` : ""}`);
    out("ok", "true");
  } catch (err) {
    out("ok", "false");
    if (err.message.includes(`"error_subcode":${BLOCKED_SUBCODE}`)) {
      console.log(`::warning::Meta is blocking this app ("API access blocked", subcode ${BLOCKED_SUBCODE}). ` +
        "Nothing was posted. Check the Meta developer dashboard (developers.facebook.com/apps) for alerts or a " +
        "'Confirm account' step, and the Instagram app for account notices. Posting resumes once Meta lifts the block.");
      return;
    }
    throw err;
  }
}

async function refreshToken(opt) {
  const { token } = creds();
  if (token.startsWith("EAA")) { console.log("Business-login token: nothing to refresh."); return; }
  const res = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  const body = await res.json();
  if (!res.ok || !body.access_token) throw new Error(`Token refresh failed: ${JSON.stringify(body.error || body)}`);
  console.log(`Token valid for ${Math.round(body.expires_in / 86400)} more days.`);
  if (opt.write && body.access_token !== token) fs.writeFileSync(opt.write, body.access_token, { mode: 0o600 });
}

const opt = args();
const cmd = { prepare, publish, record, check, "refresh-token": refreshToken }[opt._[0]];
if (!cmd) { console.error("Usage: instagram_post.js prepare|publish|record|check|refresh-token [options]"); process.exit(2); }
Promise.resolve(cmd(opt)).catch((err) => { console.error(err.message); process.exit(1); });
