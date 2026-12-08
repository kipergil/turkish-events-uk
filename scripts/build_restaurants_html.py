#!/usr/bin/env python3
"""Build restaurants.html from data/restaurants.json.

The page is a single self-contained file: inline CSS and JS, data embedded,
so it also works when opened straight from disk.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "restaurants.json"
OUT = ROOT / "restaurants.html"


def e(v):
    return html.escape("" if v is None else str(v), quote=True)


def domain(u):
    from urllib.parse import urlparse
    h = urlparse(u).hostname or u
    h = h[4:] if h.startswith("www.") else h
    return "Instagram" if h == "instagram.com" else h


def row_html(r):
    dash = "—"
    rating = dash
    if r.get("google_rating") is not None:
        rating = e(r["google_rating"])
        if r.get("google_reviews") is not None:
            rating += f' <small>({int(r["google_reviews"]):,})</small>'
    site = f'<a href="{e(r["website"])}" target="_blank" rel="noopener">{e(domain(r["website"]))}</a>' if r.get("website") else dash
    acc = " ".join(f'<span class="tag">{e(a)}</span>' for a in (r.get("accolades") or []))
    grp = f'<small>{e(r["group"])}</small>' if r.get("group") and not r["name"].startswith(r["group"]) else ""
    bor = f'<br><small>{e(r["borough"])}</small>' if r.get("borough") and r.get("borough") != r.get("area") else ""
    name = (f'<a class="name-link" href="{e(r["google_maps_url"])}" target="_blank" rel="noopener" title="Open {e(r["name"])} in Google Maps">'
            f'<strong>{e(r["name"])}</strong></a>') if r.get("google_maps_url") else f'<strong>{e(r["name"])}</strong>'
    return (f'<tr><td class="name">{name}{grp}{f"<div>{acc}</div>" if acc else ""}</td>'
            f'<td>{e(r.get("area")) or dash}{bor}</td><td>{e(r.get("address")) or dash}</td>'
            f'<td>{e(r.get("style")) or dash}</td><td class="num">{rating}</td><td>{site}</td>'
            f'<td><a class="map" href="{e(r["google_maps_url"])}" target="_blank" rel="noopener">Open in Google Maps</a></td></tr>')


def main():
    d = json.loads(DATA.read_text(encoding="utf-8"))
    rows = d["restaurants"]
    updated = d.get("updated", "")[:10]
    # Keep only the fields the page needs, and make the JSON safe inside <script>.
    keep = ["id", "name", "area", "borough", "address", "style", "group", "google_rating",
            "google_reviews", "price", "website", "website_type", "google_maps_url", "accolades", "note", "lat", "lng"]
    slim = [{k: r.get(k) for k in keep} for r in rows]
    for r in slim:  # only web links reach href attributes
        for k in ("website", "google_maps_url"):
            if r.get(k) and not re.match(r"https?://[^\s]+$", r[k], re.I):
                r[k] = None
    blob = json.dumps(slim, ensure_ascii=False).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")

    prerendered = "\n".join(row_html(r) for r in sorted(rows, key=lambda r: (r.get("area") or "", r["name"])))
    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Venues: Turkish Events UK</title>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta property="og:title" content="Venues: Turkish Events UK">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Turkish Events UK">
<meta property="og:image" content="https://turkish-events-uk.vercel.app/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Turkish Events UK: Turkish events in London, refreshed every morning">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2348B8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap">
<meta name="description" content="{e(len(rows))} popular, well-established Turkish restaurants in London, with addresses, websites and Google Maps links.">
<style>
:root {{
  --bg: #F5F7FA; --surface: #FFFFFF; --text: #16224A; --muted: #566079; --line: #E1E6EE;
  --accent: #2348B8; --accent-soft: #E8EDFB; --head: #F5F7FA; --link: #2348B8; --focus: #2348B8; --rest: #9B2335;
  color-scheme: light;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --bg: #0F1730; --surface: #172142; --text: #EEF1F8; --muted: #A6AEC6; --line: #26325A;
    --accent: #93A9FF; --accent-soft: #22306A; --head: #0F1730; --link: #93A9FF; --focus: #93A9FF; --rest: #F08A94;
    color-scheme: dark;
  }}
}}
:root[data-theme="dark"] {{
  --bg: #0F1730; --surface: #172142; --text: #EEF1F8; --muted: #A6AEC6; --line: #26325A;
  --accent: #93A9FF; --accent-soft: #22306A; --head: #0F1730; --link: #93A9FF; --focus: #93A9FF; --rest: #F08A94;
  color-scheme: dark;
}}
* {{ box-sizing: border-box; }}
html {{ -webkit-text-size-adjust: 100%; }}
body {{ margin: 0; background: var(--bg); color: var(--text);
  font: .9375rem/1.5 "Bricolage Grotesque", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }}
.skip {{ position: absolute; left: 16px; top: -48px; z-index: var(--z-skip); background: var(--surface); color: var(--text); padding: 8px 12px; border-radius: 8px; }}
.skip:focus {{ top: 12px; }}
:focus-visible {{ outline: 2px solid var(--focus); outline-offset: 2px; }}
.wrap {{ max-width: 1280px; margin: 0 auto; padding: 28px 16px 48px; }}
h1 {{ margin: 0 0 6px; font-size: clamp(1.75rem, 4vw, 2.25rem); font-weight: 760; line-height: 1.1; letter-spacing: -.025em; font-variation-settings: "opsz" 48; }}
.sub {{ margin: 0; color: var(--muted); }}
.criteria {{ margin: 10px 0 24px; font-size: .875rem; color: var(--muted); max-width: 72ch; }}
.controls {{ display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; align-items: center; }}
.controls input, .controls select {{ font: inherit; color: var(--text); background: var(--surface);
  border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; min-height: 44px; }}
.controls input:hover, .controls select:hover {{ border-color: var(--accent); }}
.controls input {{ flex: 1 1 240px; min-width: 0; }}
.controls select {{ flex: 0 1 220px; min-width: 0; }}
.count {{ color: var(--muted); font-size: .875rem; font-variant-numeric: tabular-nums; margin-left: auto; }}
.table-wrap {{ overflow-x: auto; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); }}
table {{ width: 100%; border-collapse: collapse; min-width: 920px; }}
th, td {{ text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }}
tbody tr:last-child td {{ border-bottom: 0; }}
th {{ background: var(--head); font-size: .75rem; font-weight: 600; text-transform: uppercase; letter-spacing: .04em;
  color: var(--muted); position: sticky; top: 0; }}
th button {{ all: unset; cursor: pointer; display: inline-flex; gap: 4px; align-items: center; }}
th button:focus-visible {{ outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 3px; }}
th[aria-sort="ascending"] button::after {{ content: "▲"; font-size: .7em; }}
th[aria-sort="descending"] button::after {{ content: "▼"; font-size: .7em; }}
tbody tr:hover {{ background: var(--accent-soft); }}
td.name strong {{ display: block; }}
td.name small {{ color: var(--muted); }}
.tag {{ display: inline-block; font-size: .75rem; font-weight: 600; background: var(--accent-soft); color: var(--accent);
  padding: 1px 8px; border-radius: 6px; margin-top: 3px; }}
td.num {{ white-space: nowrap; font-variant-numeric: tabular-nums; }}
td.name strong {{ font-weight: 600; }}
a {{ color: var(--link); text-underline-offset: 3px; }}
a:hover {{ text-decoration-thickness: 2px; }}
a.map {{ white-space: nowrap; }}
.empty {{ padding: 24px; text-align: center; color: var(--muted); }}
body .site-nav-in, body .site-foot-in {{ max-width: 1280px; }}
td.name .name-link {{ color: var(--text); text-decoration: none; }}
td.name .name-link:hover strong {{ color: var(--link); text-decoration: underline; text-underline-offset: 3px; }}
/* Table / Map switch */
.seg {{ display: inline-flex; padding: 3px; gap: 2px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; }}
.seg button {{ font: inherit; font-size: .875rem; font-weight: 600; color: var(--muted); background: none; border: 0; border-radius: 8px;
  height: 36px; padding: 0 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }}
.seg button svg {{ width: 16px; height: 16px; }}
.seg button:hover {{ color: var(--text); }}
.seg button[aria-selected="true"] {{ background: var(--accent); color: #fff; }}
@media (prefers-color-scheme: dark) {{ .seg button[aria-selected="true"] {{ color: #0F1730; }} }}
.rest-map {{ height: calc(100dvh - 260px); min-height: 420px; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--line); }}
.rest-map .empty {{ display: grid; place-items: center; height: 100%; }}
[hidden] {{ display: none !important; }}
.rest-badge {{ width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--rest); color: #fff;
  border: 2px solid #fff; box-shadow: 0 2px 6px rgba(15, 23, 48, .35); }}
.rest-badge svg {{ width: 16px; height: 16px; }}
.cluster {{ display: grid; place-items: center; border-radius: 50%; background: var(--rest); color: #fff; font-weight: 700; font-size: .875rem;
  border: 2px solid #fff; box-shadow: 0 0 0 5px color-mix(in srgb, var(--rest) 25%, transparent), 0 2px 6px rgba(15, 23, 48, .3); }}
@media (prefers-color-scheme: dark) {{ .rest-badge, .cluster {{ color: #0F1730; border-color: #0F1730; }} }}
body .leaflet-container {{ font-family: inherit; font-size: .875rem; }}
.leaflet-popup-content-wrapper {{ border-radius: 14px; background: var(--surface); color: var(--text); box-shadow: 0 8px 28px rgba(15, 23, 48, .25); }}
.leaflet-popup-tip {{ background: var(--surface); }}
.leaflet-popup-content {{ margin: 16px 18px; width: 280px !important; font-size: .875rem; line-height: 1.45; }}
.leaflet-container a.leaflet-popup-close-button {{ color: var(--muted); top: 6px; right: 6px; }}
.pop-name {{ font-weight: 700; font-size: 1.0625rem; margin: 0 18px 2px 0; }}
.pop-meta {{ color: var(--rest); font-weight: 600; font-size: .8125rem; }}
.pop-addr, .pop-note {{ color: var(--muted); margin-top: 4px; }}
.pop-actions {{ display: flex; gap: 14px; margin-top: 8px; }}
.pop-actions a {{ font-weight: 600; font-size: .8125rem; color: var(--link) !important; text-decoration: none; }}
.pop-actions a:hover {{ text-decoration: underline; }}
@media (prefers-color-scheme: dark) {{
  .leaflet-tile-pane {{ filter: brightness(.7) invert(1) contrast(.9) hue-rotate(200deg) saturate(.5) brightness(.95); }}
  .leaflet-bar a {{ background: var(--surface); color: var(--text); border-color: var(--line); }}
}}
@media (max-width: 559px) {{ .seg {{ order: -1; width: 100%; }} .seg button {{ flex: 1; justify-content: center; }} .rest-map {{ height: calc(100dvh - 300px); }} }}
.note {{ margin-top: 16px; font-size: .875rem; color: var(--muted); }}
</style>
<link rel="stylesheet" href="nav.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css">
  <script defer src="https://cloud.umami.is/script.js" data-website-id="4c596162-7a51-4b0e-a334-fc88eb0e720a" data-domains="turkish-events-uk.vercel.app"></script>
  <script defer src="https://kipergil.github.io/feedback/feedback.js?v=1" data-endpoint="https://directus-kips-u25134.vm.elestio.app" data-app="Turkish Events UK" data-position="left"></script>
</head>
<body>
<a class="skip" href="#rows">Skip to the restaurants</a>
<nav class="site-nav" aria-label="Main menu"><div class="site-nav-in"><a class="site-brand" href="./"><img class="site-logo" src="favicon.svg" alt="" width="32" height="32">Turkish Events UK</a><ul class="site-links"><li><a href="./">Events</a></li><li><a href="explore.html">See on Map</a></li><li><a href="restaurants.html" aria-current="page">Venues</a></li><li><a href="advent.html">Advent<span class="nl-long"> calendar</span></a></li><li><a href="about.html">About</a></li></ul><a class="site-kofi" href="https://ko-fi.com/kipergil" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/></g></svg>Support</a></div></nav>
<main class="wrap" id="content">
  <h1>Turkish Venues in London</h1>
  <p class="sub">{e(len(rows))} restaurants · last updated {e(updated)}</p>
  <p class="criteria">{e(d.get("criteria", ""))}</p>
  <div class="controls">
    <input id="q" type="search" placeholder="Search name, area, address or style" aria-label="Search restaurants">
    <select id="area" aria-label="Filter by area"><option value="">All areas</option></select>
    <div class="seg" role="tablist" aria-label="View">
      <button type="button" role="tab" id="tabTable" data-view="table" aria-selected="true" aria-controls="tableView"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></g></svg>Table</button>
      <button type="button" role="tab" id="tabMap" data-view="map" aria-selected="false" aria-controls="mapView"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/></g></svg>Map</button>
    </div>
    <span class="count" id="count" aria-live="polite"></span>
  </div>
  <div id="mapView" class="rest-map" role="tabpanel" aria-labelledby="tabMap" hidden></div>
  <div class="table-wrap" id="tableView" role="tabpanel" aria-labelledby="tabTable">
    <table>
      <thead><tr>
        <th data-k="name"><button type="button">Name</button></th>
        <th data-k="area"><button type="button">Area</button></th>
        <th data-k="address"><button type="button">Address</button></th>
        <th data-k="style"><button type="button">Style</button></th>
        <th data-k="google_rating"><button type="button">Rating</button></th>
        <th data-k="website"><button type="button">Website</button></th>
        <th>Map</th>
      </tr></thead>
      <tbody id="rows">
{prerendered}
      </tbody>
    </table>
  </div>
  <p class="note">Picked from recent London food guides and checked by hand. Ratings are shown only where confirmed. Check opening hours before you go.</p>
</main>
  <footer class="site-foot">
    <div class="site-foot-in">
      <nav class="foot-nav" aria-label="Footer menu"><div><h2>Find things to do</h2><ul><li><a href="./">All events</a></li><li><a href="explore.html">See on Map</a></li><li><a href="restaurants.html" aria-current="page">Venues</a></li><li><a href="advent.html">Advent calendar</a></li></ul></div><div><h2>This site</h2><ul><li><a href="about.html">About and how to use it</a></li><li><a href="https://ko-fi.com/kipergil" target="_blank" rel="noopener">Support on Ko-fi</a></li><li><a href="https://www.instagram.com/turkish.events.uk/" target="_blank" rel="noopener">Instagram @turkish.events.uk</a></li></ul></div></nav>
      <p class="site-foot-base"><img class="site-foot-logo" src="favicon.svg" alt="" width="28" height="28"><span><strong>Turkish Events UK</strong> · Turkish events and food in London, refreshed every morning.</span></p>
    </div>
  </footer>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js"></script>
<script src="locate.js"></script>
<script>
const DATA = {blob};
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}})[c]);
const dash = "—";
const domain = (u) => {{ try {{ const h = new URL(u).hostname.replace(/^www\\./, ""); return h === "instagram.com" ? "Instagram" : h; }} catch {{ return u; }} }};
const areaSel = document.getElementById("area");
[...new Set(DATA.map((r) => r.area).filter(Boolean))].sort((a, b) => a.localeCompare(b)).forEach((a) => {{
  const o = document.createElement("option"); o.value = a; o.textContent = a; areaSel.appendChild(o);
}});
let sortKey = "area", sortDir = 1;
function row(r) {{
  const rating = r.google_rating != null
    ? `${{esc(r.google_rating)}}${{r.google_reviews != null ? ` <small>(${{Number(r.google_reviews).toLocaleString("en-GB")}})</small>` : ""}}` : dash;
  const site = r.website ? `<a href="${{esc(r.website)}}" target="_blank" rel="noopener">${{esc(domain(r.website))}}</a>` : dash;
  const acc = (r.accolades || []).map((a) => `<span class="tag">${{esc(a)}}</span>`).join(" ");
  return `<tr>
    <td class="name">${{r.google_maps_url ? `<a class="name-link" href="${{esc(r.google_maps_url)}}" target="_blank" rel="noopener" title="Open ${{esc(r.name)}} in Google Maps"><strong>${{esc(r.name)}}</strong></a>` : `<strong>${{esc(r.name)}}</strong>`}}${{r.group && !String(r.name).startsWith(r.group) ? `<small>${{esc(r.group)}}</small>` : ""}}${{acc ? `<div>${{acc}}</div>` : ""}}</td>
    <td>${{esc(r.area) || dash}}${{r.borough && r.borough !== r.area ? `<br><small>${{esc(r.borough)}}</small>` : ""}}</td>
    <td>${{esc(r.address) || dash}}</td>
    <td>${{esc(r.style) || dash}}</td>
    <td class="num">${{rating}}</td>
    <td>${{site}}</td>
    <td><a class="map" href="${{esc(r.google_maps_url)}}" target="_blank" rel="noopener">Open in Google Maps</a></td>
  </tr>`;
}}
// ---------- map view ----------
const FORK = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v5"/><path d="M16 21V3c2.5 0 3.5 2.5 3.5 6S18.2 13 16 13"/></g></svg>';
let view = location.hash === "#map" ? "map" : "table";
let map = null, layer = null, current = [], fitted = "";
function popup(r) {{
  const rating = r.google_rating != null ? ` · ★ ${{esc(r.google_rating)}}` : "";
  return `<div class="pop-name">${{esc(r.name)}}</div>
    <div class="pop-meta">${{esc([r.style, r.area].filter(Boolean).join(" · "))}}${{rating}}</div>
    <div class="pop-addr">${{esc(r.address)}}</div>
    ${{r.note ? `<div class="pop-note">${{esc(r.note)}}</div>` : ""}}
    <div class="pop-actions">
      ${{r.google_maps_url ? `<a href="${{esc(r.google_maps_url)}}" target="_blank" rel="noopener">Open in Google Maps</a>` : ""}}
      ${{r.website ? `<a href="${{esc(r.website)}}" target="_blank" rel="noopener">Website</a>` : ""}}
    </div>`;
}}
function drawMap() {{
  const box = document.getElementById("mapView");
  if (box.hidden) return;
  if (!window.L) {{ box.innerHTML = `<div class="empty">The map didn’t load. Check your connection, or use the table.</div>`; return; }}
  if (!map) {{
    map = L.map(box, {{ scrollWheelZoom: true, zoomSnap: 0.5 }}).setView([51.507, -0.128], 11);
    if (window.addLocateControl) addLocateControl(map, "topleft");
    L.tileLayer("https://{{s}}.tile.openstreetmap.org/{{z}}/{{x}}/{{y}}.png", {{
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }}).addTo(map);
    layer = L.markerClusterGroup({{ showCoverageOnHover: false, maxClusterRadius: 40,
      iconCreateFunction: (c) => {{ const n = c.getChildCount(), size = n < 10 ? 36 : 42;
        return L.divIcon({{ className: "", iconSize: [size, size], html: `<div class="cluster" style="width:${{size}}px;height:${{size}}px">${{n}}</div>` }}); }} }}).addTo(map);
  }}
  map.invalidateSize();
  const pts = current.filter((r) => r.lat != null && r.lng != null);
  const key = pts.map((r) => r.id).join(",");
  if (key === fitted) return;
  fitted = key;
  layer.clearLayers();
  layer.addLayers(pts.map((r) => {{
    const label = `${{r.name}}, ${{r.area || ""}}`;
    return L.marker([r.lat, r.lng], {{ title: label, alt: label, riseOnHover: true,
      icon: L.divIcon({{ className: "", iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14], html: `<div class="rest-badge">${{FORK}}</div>` }}) }})
      .bindPopup(popup(r), {{ maxWidth: 300, autoPanPadding: [20, 20] }});
  }}));
  if (pts.length) map.fitBounds(L.latLngBounds(pts.map((r) => [r.lat, r.lng])), {{ padding: [32, 32], maxZoom: 15 }});
}}
function setView(v, push) {{
  view = v;
  document.querySelectorAll(".seg button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
  document.getElementById("tableView").hidden = v !== "table";
  document.getElementById("mapView").hidden = v !== "map";
  if (push) history.replaceState(null, "", v === "map" ? "#map" : location.pathname + location.search);
  if (v === "map") drawMap();
}}
document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view, true)));
function render() {{
  const q = document.getElementById("q").value.trim().toLowerCase();
  const a = areaSel.value;
  const list = DATA.filter((r) => (!a || r.area === a) &&
      (!q || [r.name, r.area, r.borough, r.address, r.style, r.group].some((v) => String(v ?? "").toLowerCase().includes(q))))
    .sort((x, y) => {{
      const p = x[sortKey], s = y[sortKey];
      if (p == null && s == null) return 0;
      if (p == null) return 1;
      if (s == null) return -1;
      const c = typeof p === "number" ? p - s : String(p).localeCompare(String(s), "tr");
      return c * sortDir || String(x.name).localeCompare(String(y.name), "tr");
    }});
  document.getElementById("rows").innerHTML = list.length ? list.map(row).join("")
    : `<tr><td colspan="7" class="empty">No restaurants match.</td></tr>`;
  document.getElementById("count").textContent = `${{list.length}} of ${{DATA.length}}`;
  current = list;
  if (!document.getElementById("mapView").hidden) drawMap();
  document.querySelectorAll("th[data-k]").forEach((th) => th.setAttribute("aria-sort",
    th.dataset.k === sortKey ? (sortDir === 1 ? "ascending" : "descending") : "none"));
}}
document.querySelectorAll("th[data-k] button").forEach((b) => b.addEventListener("click", () => {{
  const k = b.parentElement.dataset.k;
  sortDir = k === sortKey ? -sortDir : (k === "google_rating" ? -1 : 1);
  sortKey = k; render();
}}));
document.getElementById("q").addEventListener("input", render);
areaSel.addEventListener("change", render);
render();
setView(view, false);
</script>
</body>
</html>
"""
    OUT.write_text(page, encoding="utf-8")
    # Keep the event pages' "nearby restaurants" list (data/restaurants.js) in step with the JSON.
    (DATA.parent / "restaurants.js").write_text(
        "// Generated from data/restaurants.json - edit that file instead.\n"
        "window.RESTAURANTS_DATA = " + json.dumps(rows, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUT.relative_to(ROOT)} and data/restaurants.js with {len(rows)} restaurants")


if __name__ == "__main__":
    main()
