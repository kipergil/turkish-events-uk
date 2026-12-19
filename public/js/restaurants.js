// Venues page (/restaurants): search, area filter, sorting and the map view. The table is
// rendered on the server; this re-renders it as you filter.
(() => {
const DATA = (window.RESTAURANTS_DATA || []);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const dash = "—";
const domain = (u) => { try { const h = new URL(u).hostname.replace(/^www\./, ""); return h === "instagram.com" ? "Instagram" : h; } catch { return u; } };
const areaSel = document.getElementById("area");
[...new Set(DATA.map((r) => r.area).filter(Boolean))].sort((a, b) => a.localeCompare(b)).forEach((a) => {
  const o = document.createElement("option"); o.value = a; o.textContent = a; areaSel.appendChild(o);
});
let sortKey = "area", sortDir = 1;
function row(r) {
  const rating = r.google_rating != null
    ? `${esc(r.google_rating)}${r.google_reviews != null ? ` <small>(${Number(r.google_reviews).toLocaleString("en-GB")})</small>` : ""}` : dash;
  const site = r.website ? `<a href="${esc(r.website)}" target="_blank" rel="noopener">${esc(domain(r.website))}</a>` : dash;
  const acc = (r.accolades || []).map((a) => `<span class="tag">${esc(a)}</span>`).join(" ");
  return `<tr>
    <td class="name">${r.google_maps_url ? `<a class="name-link" href="${esc(r.google_maps_url)}" target="_blank" rel="noopener" title="Open ${esc(r.name)} in Google Maps"><strong>${esc(r.name)}</strong></a>` : `<strong>${esc(r.name)}</strong>`}${r.group && !String(r.name).startsWith(r.group) ? `<small>${esc(r.group)}</small>` : ""}${acc ? `<div>${acc}</div>` : ""}</td>
    <td>${esc(r.area) || dash}${r.borough && r.borough !== r.area ? `<br><small>${esc(r.borough)}</small>` : ""}</td>
    <td>${esc(r.address) || dash}</td>
    <td>${esc(r.style) || dash}</td>
    <td class="num">${rating}</td>
    <td>${site}</td>
    <td><a class="map" href="${esc(r.google_maps_url)}" target="_blank" rel="noopener">Open in Google Maps</a></td>
  </tr>`;
}
// ---------- map view ----------
const FORK = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v5"/><path d="M16 21V3c2.5 0 3.5 2.5 3.5 6S18.2 13 16 13"/></g></svg>';
let view = location.hash === "#map" ? "map" : "table";
let map = null, layer = null, current = [], fitted = "";
function popup(r) {
  const rating = r.google_rating != null ? ` · ★ ${esc(r.google_rating)}` : "";
  return `<div class="pop-name">${esc(r.name)}</div>
    <div class="pop-meta">${esc([r.style, r.area].filter(Boolean).join(" · "))}${rating}</div>
    <div class="pop-addr">${esc(r.address)}</div>
    ${r.note ? `<div class="pop-note">${esc(r.note)}</div>` : ""}
    <div class="pop-actions">
      ${r.google_maps_url ? `<a href="${esc(r.google_maps_url)}" target="_blank" rel="noopener">Open in Google Maps</a>` : ""}
      ${r.website ? `<a href="${esc(r.website)}" target="_blank" rel="noopener">Website</a>` : ""}
    </div>`;
}
function drawMap() {
  const box = document.getElementById("mapView");
  if (box.hidden) return;
  if (!window.L) { box.innerHTML = `<div class="empty">The map didn’t load. Check your connection, or use the table.</div>`; return; }
  if (!map) {
    map = L.map(box, { scrollWheelZoom: true, zoomSnap: 0.5 }).setView([51.507, -0.128], 11);
    if (window.addLocateControl) addLocateControl(map, "topleft");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    layer = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 40,
      iconCreateFunction: (c) => { const n = c.getChildCount(), size = n < 10 ? 36 : 42;
        return L.divIcon({ className: "", iconSize: [size, size], html: `<div class="cluster" style="width:${size}px;height:${size}px">${n}</div>` }); } }).addTo(map);
  }
  map.invalidateSize();
  const pts = current.filter((r) => r.lat != null && r.lng != null);
  const key = pts.map((r) => r.id).join(",");
  if (key === fitted) return;
  fitted = key;
  layer.clearLayers();
  layer.addLayers(pts.map((r) => {
    const label = `${r.name}, ${r.area || ""}`;
    return L.marker([r.lat, r.lng], { title: label, alt: label, riseOnHover: true,
      icon: L.divIcon({ className: "", iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14], html: `<div class="rest-badge">${FORK}</div>` }) })
      .bindPopup(popup(r), { maxWidth: 300, autoPanPadding: [20, 20] });
  }));
  if (pts.length) map.fitBounds(L.latLngBounds(pts.map((r) => [r.lat, r.lng])), { padding: [32, 32], maxZoom: 15 });
}
function setView(v, push) {
  view = v;
  document.querySelectorAll(".seg button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
  document.getElementById("tableView").hidden = v !== "table";
  document.getElementById("mapView").hidden = v !== "map";
  if (push) history.replaceState(null, "", v === "map" ? "#map" : location.pathname + location.search);
  if (v === "map") drawMap();
}
document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view, true)));
function render() {
  const q = document.getElementById("q").value.trim().toLowerCase();
  const a = areaSel.value;
  const list = DATA.filter((r) => (!a || r.area === a) &&
      (!q || [r.name, r.area, r.borough, r.address, r.style, r.group].some((v) => String(v ?? "").toLowerCase().includes(q))))
    .sort((x, y) => {
      const p = x[sortKey], s = y[sortKey];
      if (p == null && s == null) return 0;
      if (p == null) return 1;
      if (s == null) return -1;
      const c = typeof p === "number" ? p - s : String(p).localeCompare(String(s), "tr");
      return c * sortDir || String(x.name).localeCompare(String(y.name), "tr");
    });
  document.getElementById("rows").innerHTML = list.length ? list.map(row).join("")
    : `<tr><td colspan="7" class="empty">No restaurants match.</td></tr>`;
  document.getElementById("count").textContent = `${list.length} of ${DATA.length}`;
  current = list;
  if (!document.getElementById("mapView").hidden) drawMap();
  document.querySelectorAll("th[data-k]").forEach((th) => th.setAttribute("aria-sort",
    th.dataset.k === sortKey ? (sortDir === 1 ? "ascending" : "descending") : "none"));
}
document.querySelectorAll("th[data-k] button").forEach((b) => b.addEventListener("click", () => {
  const k = b.parentElement.dataset.k;
  sortDir = k === sortKey ? -sortDir : (k === "google_rating" ? -1 : 1);
  sortKey = k; render();
}));
document.getElementById("q").addEventListener("input", render);
areaSel.addEventListener("change", render);
render();
setView(view, false);
})();
