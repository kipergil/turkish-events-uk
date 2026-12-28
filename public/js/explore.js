// Big map page (explore.html): every upcoming event and every recommended restaurant on one map.
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const spanDays = (e) => Math.round((parse(e.end || e.start) - parse(e.start)) / 864e5);
  const fmtDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const fmtShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayIso = iso(today);

  // Same category colours as the rest of the site.
  const CAT_VAR = {
    Music: "music", Party: "party", Talk: "talk", Workshop: "workshop", Exhibition: "exhibition", Film: "film",
    Business: "business", Festival: "festival", Community: "community", "Food & drink": "food",
    "Theatre & comedy": "comedy", "Faith & spiritual": "faith", "Official & embassy": "official", Sport: "sport", Tour: "tour", Culture: "culture",
  };
  const cvar = (cat) => `var(--c-${CAT_VAR[cat] || "culture"})`;
  const dot = (cat) => `<span class="dot" style="--c: ${cvar(cat)}" aria-hidden="true"></span>`;
  const detailUrl = (e) => (e.slug ? `/events/${encodeURIComponent(e.slug)}` : `/event.html?id=${encodeURIComponent(e.id)}`);
  const mapsSearch = (text) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(text);
  const whenText = (e) => spanDays(e) >= 2
    ? `${fmtShort.format(parse(e.start))} – ${fmtShort.format(parse(e.end))}`
    : `${fmtDay.format(parse(e.start))}${e.time ? ", " + e.time : ""}`;

  const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-6.2-6.5-11.3a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.7" r="2.3"/></g></svg>';
  const FORK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v5"/><path d="M16 21V3c2.5 0 3.5 2.5 3.5 6S18.2 13 16 13"/></g></svg>';

  // ---------- data ----------
  const dow = (today.getDay() + 6) % 7; // Mon=0 … Sun=6
  const sunday = addDays(today, 6 - dow);
  const RANGES = {
    any: null,
    today: [today, today],
    weekend: [dow >= 4 ? today : addDays(today, 4 - dow), sunday],
    week: [today, sunday],
    month: [today, addDays(today, 30)],
  };
  // Only web links may reach href/src, whatever ends up in the data files.
  const safeUrl = (u, httpsOnly) => {
    try { const x = new URL(u); return x.protocol === "https:" || (!httpsOnly && x.protocol === "http:") ? x.href : ""; } catch { return ""; }
  };
  const cleanEvent = (e) => ({ ...e, url: safeUrl(e.url), image: safeUrl(e.image, true) });
  const cleanRest = (r) => ({ ...r, website: safeUrl(r.website) || null, google_maps_url: safeUrl(r.google_maps_url) || null });
  const allEvents = ((window.EVENTS_DATA || {}).events || []).map(cleanEvent)
    .filter((e) => (e.end || e.start) >= todayIso);
  const restaurants = (window.RESTAURANTS_DATA || []).map(cleanRest).filter((r) => r.lat != null && r.lng != null);

  const state = { when: "any", events: true, rest: true };
  try {
    const saved = JSON.parse(localStorage.getItem("tel.bigmap") || "{}");
    if (saved.when in RANGES) state.when = saved.when;
    if (typeof saved.events === "boolean") state.events = saved.events;
    if (typeof saved.rest === "boolean") state.rest = saved.rest;
  } catch { /* storage unavailable: use defaults */ }
  const save = () => { try { localStorage.setItem("tel.bigmap", JSON.stringify(state)); } catch { /* ignore */ } };

  function eventsInRange() {
    const r = RANGES[state.when];
    if (!r) return allEvents;
    const [from, to] = r.map(iso);
    return allEvents.filter((e) => e.start <= to && (e.end || e.start) >= from);
  }

  // ---------- map ----------
  if (!window.L) {
    $("#bigMap").innerHTML = '<div class="empty"><strong>The map didn\'t load</strong>Check your connection, or go back to the list.</div>';
    return;
  }
  const map = L.map("bigMap", { scrollWheelZoom: true, zoomControl: false, zoomSnap: 0.5 }).setView([51.507, -0.128], 11);
  if (window.teuPins) teuPins(map);
  L.control.zoom({ position: "topright" }).addTo(map);
  if (window.addLocateControl) addLocateControl(map, "topright");
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  const clusterOpts = (cls, count) => ({
    showCoverageOnHover: false, maxClusterRadius: 40, spiderfyOnMaxZoom: true,
    iconCreateFunction: (c) => {
      const n = c.getAllChildMarkers().reduce((sum, m) => sum + (count ? m.options.eventCount || 1 : 1), 0);
      const size = n < 10 ? 36 : n < 30 ? 42 : 48;
      return L.divIcon({ className: "", iconSize: [size, size], html: `<div class="cluster ${cls}" style="width:${size}px;height:${size}px">${n}</div>` });
    },
  });
  const eventLayer = L.markerClusterGroup(clusterOpts("", true));
  const restLayer = L.markerClusterGroup(clusterOpts("cluster-rest", false));

  // Restaurants never change with the filter, so build them once.
  restaurants.forEach((r) => {
    const icon = L.divIcon({ className: "", iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14], html: `<div class="rest-badge">${FORK_SVG}</div>` });
    const label = `${r.name}, Turkish restaurant in ${r.area}`;
    const html = `<div class="pop-kind pop-kind-rest">${FORK_SVG}Turkish restaurant</div>
      <div class="pop-venue">${esc(r.name)}</div>
      <div class="pop-addr">${esc(r.address)}</div>
      ${r.style ? `<div class="pop-style">${esc(r.style)}</div>` : ""}
      ${r.note ? `<div class="pop-sum">${esc(r.note)}</div>` : ""}
      <div class="pop-actions">
        <a href="${esc(mapsSearch(`${r.name}, ${r.address}`))}" target="_blank" rel="noopener">Directions</a>
        ${r.website ? `<a href="${esc(r.website)}" target="_blank" rel="noopener">Website</a>` : ""}
      </div>`;
    restLayer.addLayer(L.marker([r.lat, r.lng], { icon, title: label, alt: label, riseOnHover: true }).bindPopup(html, { maxWidth: 320, autoPanPadding: [20, 20] }));
  });

  function eventPopup(evs) {
    const v = evs[0];
    const items = evs.map((e) => `<div class="pop-ev">
        <div class="pop-when">${esc(whenText(e))}</div>
        <div class="pop-cat">${dot(e.category)}${esc(e.category)}</div>
        <div class="pop-title"><a href="${detailUrl(e)}">${esc(e.title)}</a></div>
        <div class="pop-actions"><a href="${detailUrl(e)}">Event details</a></div>
      </div>`).join("");
    return `<div class="pop-venue">${esc(v.venue || "Venue")}</div>
      ${v.address || v.area ? `<div class="pop-addr">${esc([v.address, v.area].filter(Boolean).join(", "))}</div>` : ""}
      <a class="pop-gmaps" href="${esc(mapsSearch([v.venue, v.address].filter(Boolean).join(", ")))}" target="_blank" rel="noopener">${PIN_SVG}Open in Google Maps</a>
      <div class="pop-list">${items}</div>`;
  }

  let placedCount = 0, offMap = 0;
  function buildEvents() {
    const list = eventsInRange();
    const placed = list.filter((e) => !e.online && e.lat != null && e.lng != null);
    placedCount = placed.length;
    offMap = list.length - placed.length;
    const byVenue = new Map();
    placed.forEach((e) => {
      const k = `${e.lat.toFixed(5)},${e.lng.toFixed(5)}`;
      if (!byVenue.has(k)) byVenue.set(k, []);
      byVenue.get(k).push(e);
    });
    eventLayer.clearLayers();
    const markers = [];
    for (const evs of byVenue.values()) {
      evs.sort((a, b) => spanDays(a) - spanDays(b) || a.start.localeCompare(b.start) || (a.time || "").localeCompare(b.time || ""));
      const tally = new Map();
      evs.forEach((e) => tally.set(e.category, (tally.get(e.category) || 0) + 1));
      const cat = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const icon = L.divIcon({
        className: "", iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28],
        html: `<div class="pin" style="--c: ${cvar(cat)}"><span>${evs.length > 1 ? evs.length : ""}</span></div>`,
      });
      const label = `${evs[0].venue || evs[0].title}: ${evs.length} event${evs.length === 1 ? "" : "s"}`;
      markers.push(L.marker([evs[0].lat, evs[0].lng], { icon, title: label, alt: label, riseOnHover: true, eventCount: evs.length })
        .bindPopup(eventPopup(evs), { maxWidth: 320, autoPanPadding: [20, 20] }));
    }
    eventLayer.addLayers(markers);
  }

  function render(fit) {
    buildEvents();
    state.events ? map.addLayer(eventLayer) : map.removeLayer(eventLayer);
    state.rest ? map.addLayer(restLayer) : map.removeLayer(restLayer);
    $("#nEvents").textContent = placedCount;
    $("#nRest").textContent = restaurants.length;
    $("#showEvents").checked = state.events;
    $("#showRest").checked = state.rest;
    $("#when").value = state.when;
    $("#when").disabled = !state.events;
    const notes = [];
    if (state.events && !placedCount) notes.push("No events with a venue for this time.");
    if (state.events && offMap) notes.push(`${offMap} online or without a confirmed venue: see the list.`);
    $("#panelNote").textContent = notes.join(" ");
    if (fit) {
      const b = L.latLngBounds([]);
      if (state.events && placedCount) b.extend(eventLayer.getBounds());
      if (state.rest && restaurants.length) b.extend(restLayer.getBounds());
      if (b.isValid()) map.fitBounds(b, { padding: [24, 24], maxZoom: 14 });
    }
  }

  $("#showEvents").addEventListener("change", (e) => { state.events = e.target.checked; save(); render(false); });
  $("#showRest").addEventListener("change", (e) => { state.rest = e.target.checked; save(); render(false); });
  $("#when").addEventListener("change", (e) => { state.when = e.target.value; save(); render(true); });

  render(true);
})();
