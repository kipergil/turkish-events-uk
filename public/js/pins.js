// Sponsored gold pins (format 6). Each map calls window.teuPins(map) once it exists.
// Pins sit in their own layer above the clusters and never merge into them.
(() => {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let data = null;
  const get = () => (data ||= fetch("/data/pins.json").then((r) => r.json()).then((d) => d.pins || []).catch(() => []));
  const track = (name, p) => { try { window.umami && window.umami.track(name, { event: p.id, kind: "pin", page: location.pathname }); } catch { /* blocked */ } };
  const maps = "https://www.google.com/maps/search/?api=1&query=";
  window.teuPins = async (map) => {
    if (!window.L || !map || map._teuPins) return;
    map._teuPins = true;
    const pins = await get();
    if (!pins.length) return;
    const layer = L.layerGroup().addTo(map);
    for (const p of pins) {
      const icon = L.divIcon({ className: "", iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -34], html: '<div class="gold-pin"><span>★</span></div>' });
      const html = `<div class="pop-kind pop-kind-sp">★ Sponsored</div>
        <div class="pop-venue">${p.href ? `<a href="${esc(p.href)}">${esc(p.name)}</a>` : esc(p.name)}</div>
        ${p.kind ? `<div class="pop-style">${esc(p.kind)}</div>` : ""}
        ${p.address ? `<div class="pop-addr">${esc(p.address)}</div>` : ""}
        ${p.offer || p.code ? `<div class="pop-sum"><b>Reader offer:</b> ${esc(p.offer)}${p.code ? ` · code <code>${esc(p.code)}</code>` : ""}</div>` : ""}
        <div class="pop-actions">
          <a href="${esc(maps + encodeURIComponent(`${p.name}, ${p.address || ""}`))}" target="_blank" rel="sponsored noopener" data-pin-act="directions">Directions</a>
          ${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="sponsored noopener" data-pin-act="website">Website</a>` : ""}
        </div>`;
      const label = `${p.name}, sponsored`;
      const m = L.marker([p.lat, p.lng], { icon, title: label, alt: label, riseOnHover: true, zIndexOffset: 2000 })
        .bindPopup(html, { maxWidth: 300, autoPanPadding: [20, 20] }).addTo(layer);
      m.on("popupopen", (e) => {
        track("pin-open", p);
        e.popup.getElement()?.querySelectorAll("[data-pin-act]").forEach((a) => a.addEventListener("click", () => track(`pin-${a.dataset.pinAct}`, p), { once: true }));
      });
    }
  };
})();
