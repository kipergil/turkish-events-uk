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
    return (f'<tr><td class="name"><strong>{e(r["name"])}</strong>{grp}{f"<div>{acc}</div>" if acc else ""}</td>'
            f'<td>{e(r.get("area")) or dash}{bor}</td><td>{e(r.get("address")) or dash}</td>'
            f'<td>{e(r.get("style")) or dash}</td><td class="num">{rating}</td><td>{site}</td>'
            f'<td><a class="map" href="{e(r["google_maps_url"])}" target="_blank" rel="noopener">Open in Google Maps</a></td></tr>')


def main():
    d = json.loads(DATA.read_text(encoding="utf-8"))
    rows = d["restaurants"]
    updated = d.get("updated", "")[:10]
    # Keep only the fields the page needs, and make the JSON safe inside <script>.
    keep = ["id", "name", "area", "borough", "address", "style", "group", "google_rating",
            "google_reviews", "price", "website", "website_type", "google_maps_url", "accolades", "note"]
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
<title>Turkish Restaurants in London</title>
<meta name="description" content="{e(len(rows))} popular, well-established Turkish restaurants in London, with addresses, websites and Google Maps links.">
<style>
:root {{
  --bg: #faf8f5; --surface: #ffffff; --text: #1d1b19; --muted: #6b655e; --line: #e6e0d8;
  --accent: #b3261e; --accent-soft: #fbe9e7; --head: #f3efe9; --link: #9b1c14;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --bg: #161412; --surface: #1f1c19; --text: #ece7e1; --muted: #a39b92; --line: #35302b;
    --accent: #f2766b; --accent-soft: #3a211e; --head: #26221f; --link: #ff9b91;
  }}
}}
:root[data-theme="dark"] {{
  --bg: #161412; --surface: #1f1c19; --text: #ece7e1; --muted: #a39b92; --line: #35302b;
  --accent: #f2766b; --accent-soft: #3a211e; --head: #26221f; --link: #ff9b91;
}}
* {{ box-sizing: border-box; }}
html {{ -webkit-text-size-adjust: 100%; }}
body {{ margin: 0; background: var(--bg); color: var(--text);
  font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }}
.wrap {{ max-width: 1280px; margin: 0 auto; padding: 28px 16px 48px; }}
h1 {{ margin: 0 0 4px; font-size: clamp(1.5rem, 4vw, 2.1rem); letter-spacing: -0.01em; }}
.sub {{ margin: 0; color: var(--muted); }}
.criteria {{ margin: 10px 0 20px; font-size: .9rem; color: var(--muted); max-width: 72ch; }}
.controls {{ display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; align-items: center; }}
.controls input, .controls select {{ font: inherit; color: var(--text); background: var(--surface);
  border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; min-height: 40px; }}
.controls input {{ flex: 1 1 240px; min-width: 0; }}
.controls select {{ flex: 0 1 220px; min-width: 0; }}
.count {{ color: var(--muted); font-size: .9rem; margin-left: auto; }}
.table-wrap {{ overflow-x: auto; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }}
table {{ width: 100%; border-collapse: collapse; min-width: 920px; }}
th, td {{ text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }}
tbody tr:last-child td {{ border-bottom: 0; }}
th {{ background: var(--head); font-size: .8rem; text-transform: uppercase; letter-spacing: .04em;
  color: var(--muted); position: sticky; top: 0; }}
th button {{ all: unset; cursor: pointer; display: inline-flex; gap: 4px; align-items: center; }}
th button:focus-visible {{ outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 3px; }}
th[aria-sort="ascending"] button::after {{ content: "▲"; font-size: .7em; }}
th[aria-sort="descending"] button::after {{ content: "▼"; font-size: .7em; }}
tbody tr:hover {{ background: var(--accent-soft); }}
td.name strong {{ display: block; }}
td.name small {{ color: var(--muted); }}
.tag {{ display: inline-block; font-size: .75rem; background: var(--accent-soft); color: var(--accent);
  padding: 1px 7px; border-radius: 99px; margin-top: 3px; }}
td.num {{ white-space: nowrap; }}
a {{ color: var(--link); }}
a.map {{ white-space: nowrap; }}
.empty {{ padding: 24px; text-align: center; color: var(--muted); }}
body .site-nav-in, body .site-foot-in {{ max-width: 1280px; }}
.note {{ margin-top: 18px; font-size: .85rem; color: var(--muted); }}
</style>
<link rel="stylesheet" href="nav.css">
  <script defer src="https://cloud.umami.is/script.js" data-website-id="4c596162-7a51-4b0e-a334-fc88eb0e720a" data-domains="turkish-events-uk.vercel.app"></script>
  <script defer src="https://kipergil.github.io/feedback/feedback.js?v=1" data-endpoint="https://directus-kips-u25134.vm.elestio.app" data-app="Turkish Events UK" data-position="left"></script>
</head>
<body>
<nav class="site-nav" aria-label="Main menu"><div class="site-nav-in"><a class="site-brand" href="./">Turkish Events UK</a><ul class="site-links"><li><a href="./">Events</a></li><li><a href="explore.html">Big map</a></li><li><a href="restaurants.html" aria-current="page">Restaurants</a></li><li><a href="advent.html">Advent<span class="nl-long"> calendar</span></a></li><li><a href="about.html">About</a></li></ul><a class="site-kofi" href="https://ko-fi.com/kipergil" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/></g></svg>Support</a></div></nav>
<div class="wrap">
  <h1>Turkish Restaurants in London</h1>
  <p class="sub">{e(len(rows))} restaurants · last updated {e(updated)}</p>
  <p class="criteria">{e(d.get("criteria", ""))}</p>
  <div class="controls">
    <input id="q" type="search" placeholder="Search name, area, address or style" aria-label="Search restaurants">
    <select id="area" aria-label="Filter by area"><option value="">All areas</option></select>
    <span class="count" id="count" aria-live="polite"></span>
  </div>
  <div class="table-wrap">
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
</div>
  <footer class="site-foot">
    <div class="site-foot-in">
      <nav class="foot-nav" aria-label="Footer menu"><div><h2>Find things to do</h2><ul><li><a href="./">All events</a></li><li><a href="explore.html">Big map: events and restaurants</a></li><li><a href="restaurants.html" aria-current="page">Turkish restaurants</a></li><li><a href="advent.html">Advent calendar</a></li></ul></div><div><h2>This site</h2><ul><li><a href="about.html">About and how to use it</a></li><li><a href="https://ko-fi.com/kipergil" target="_blank" rel="noopener">Support on Ko-fi</a></li></ul></div></nav>
      <p class="site-foot-base">Turkish Events UK · Turkish events and food in London, refreshed every morning.</p>
    </div>
  </footer>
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
    <td class="name"><strong>${{esc(r.name)}}</strong>${{r.group && !String(r.name).startsWith(r.group) ? `<small>${{esc(r.group)}}</small>` : ""}}${{acc ? `<div>${{acc}}</div>` : ""}}</td>
    <td>${{esc(r.area) || dash}}${{r.borough && r.borough !== r.area ? `<br><small>${{esc(r.borough)}}</small>` : ""}}</td>
    <td>${{esc(r.address) || dash}}</td>
    <td>${{esc(r.style) || dash}}</td>
    <td class="num">${{rating}}</td>
    <td>${{site}}</td>
    <td><a class="map" href="${{esc(r.google_maps_url)}}" target="_blank" rel="noopener">Open in Google Maps</a></td>
  </tr>`;
}}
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
