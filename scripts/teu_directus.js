// Small Directus REST client for the Instagram scripts (Node 20+, no dependencies).
// Same settings as scripts/teu_directus.py:
//   DIRECTUS_URL    default https://directus-kips-u25134.vm.elestio.app
//   DIRECTUS_TOKEN  the "Turkish Events UK Service" token (read/write on teu_* only)

const URL_BASE = (process.env.DIRECTUS_URL || "https://directus-kips-u25134.vm.elestio.app").replace(/\/$/, "");

async function request(method, path, { params, body } = {}) {
  const token = process.env.DIRECTUS_TOKEN;
  if (!token) throw new Error("DIRECTUS_TOKEN must be set.");
  const qs = params ? "?" + new URLSearchParams(params) : "";
  const res = await fetch(URL_BASE + path + qs, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Directus ${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

async function getItems(collection, { fields = "*", filter, sort } = {}) {
  const params = { limit: "-1", fields };
  if (filter) params.filter = JSON.stringify(filter);
  if (sort) params.sort = sort;
  return (await request("GET", `/items/${collection}`, { params }))?.data || [];
}

// Directus row -> the event shape the card and caption code uses (camelCase endTime).
function toEvent(row) {
  const e = {};
  for (const [k, v] of Object.entries(row)) if (v !== null && v !== "") e[k === "end_time" ? "endTime" : k] = v;
  e.time ??= "";
  e.online = !!row.online;
  return e;
}

// Live (published) events that haven't ended yet.
async function upcomingEvents(today) {
  const rows = await getItems("teu_events", {
    filter: { _and: [{ status: { _eq: "published" } }, { end: { _gte: today } }] },
    sort: "start,time,title",
  });
  return rows.map(toEvent);
}

async function restaurants() {
  return getItems("teu_restaurants", { fields: "id,name,area,style,price,google_rating,note,lat,lng", filter: { status: { _eq: "published" } } });
}

// { event_id: {design, slides, posted_at, media_id, permalink, location} }
async function postedLog() {
  const rows = await getItems("teu_instagram_posts");
  return Object.fromEntries(rows.map(({ event_id, ...rest }) => [event_id, rest]));
}

async function recordPosts(results) {
  if (!results.length) return;
  const have = new Set((await getItems("teu_instagram_posts", { fields: "event_id" })).map((r) => r.event_id));
  const rows = results.map(({ id, design, slides, posted_at, media_id, permalink, location }) =>
    ({ event_id: id, design, slides, posted_at, media_id, permalink, location: location ?? null }));
  const create = rows.filter((r) => !have.has(r.event_id));
  const update = rows.filter((r) => have.has(r.event_id));
  if (create.length) await request("POST", "/items/teu_instagram_posts", { body: create });
  if (update.length) await request("PATCH", "/items/teu_instagram_posts", { body: update });
}

module.exports = { request, getItems, upcomingEvents, restaurants, postedLog, recordPosts };
