// Event details page: event.html?id=<event id>
// Shows one event in full, a map of the venue, and well-known Turkish restaurants nearby.
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const spanDays = (e) => Math.round((parse(e.end || e.start) - parse(e.start)) / 864e5);
  const fmtLong = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fmtShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
  const today = new Date(); today.setHours(0, 0, 0, 0);

  // Same colours and outbound tags as the main page.
  const CAT_VAR = {
    Music: "music", Party: "party", Talk: "talk", Workshop: "workshop", Exhibition: "exhibition", Film: "film",
    Business: "business", Festival: "festival", Community: "community", "Food & drink": "food",
    "Theatre & comedy": "comedy", "Faith & spiritual": "faith", "Official & embassy": "official", Sport: "sport", Tour: "tour", Culture: "culture",
  };
  const cvar = (cat) => `var(--c-${CAT_VAR[cat] || "culture"})`;
  const UTM = { utm_source: "turkish-events-uk", utm_medium: "referral" };
  function eventUrl(raw) {
    try {
      const u = new URL(raw);
      for (const [k, v] of Object.entries(UTM)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
      return u.toString();
    } catch { return ""; }
  }
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "the organiser's site"; } };
  const hasPlace = (e) => !e.online && (e.venue || e.address || e.lat != null);
  const mapsSearch = (text) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(text);
  function gcalLink(e) {
    const d = (s) => s.replace(/-/g, "");
    let dates;
    if (e.time && spanDays(e) < 2) {
      const st = `${d(e.start)}T${e.time.replace(":", "")}00`;
      dates = `${st}/${st}`;
    } else {
      dates = `${d(e.start)}/${d(iso(addDays(parse(e.end || e.start), 1)))}`;
    }
    const p = new URLSearchParams({
      action: "TEMPLATE", text: e.title, dates, ctz: "Europe/London",
      location: [e.venue, e.address].filter(Boolean).join(", "), details: `${e.summary || ""}\n\n${e.url || ""}`,
    });
    return "https://calendar.google.com/calendar/render?" + p;
  }

  // Straight-line distance in metres.
  function metres(aLat, aLng, bLat, bLng) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // Walking time from straight-line distance, allowing for streets not being straight.
  const walk = (m) => Math.max(1, Math.round((m * 1.3) / 80));
  const distLabel = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

  const ICON = {
    ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></g></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></g></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-6.2-6.5-11.3a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.7" r="2.3"/></g></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></g></svg>',
    cup: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5"/></g></svg>',
  };

  // Only web links may reach href/src, whatever ends up in the data files.
  const safeUrl = (u, httpsOnly) => {
    try { const x = new URL(u); return x.protocol === "https:" || (!httpsOnly && x.protocol === "http:") ? x.href : ""; } catch { return ""; }
  };
  const cleanEvent = (e) => ({ ...e, url: safeUrl(e.url), image: safeUrl(e.image, true) });
  const cleanRest = (r) => ({ ...r, website: safeUrl(r.website) || null, google_maps_url: safeUrl(r.google_maps_url) || null });
  const rawFeed = window.EVENTS_DATA || { events: [] };
  const feed = { ...rawFeed, events: (rawFeed.events || []).map(cleanEvent) };
  const restaurants = (window.RESTAURANTS_DATA || []).map(cleanRest).filter((r) => r.lat != null && r.lng != null);
  const id = new URLSearchParams(location.search).get("id");
  const ev = (feed.events || []).find((e) => e.id === id);
  const root = $("#eventRoot");

  if (!ev || (ev.end || ev.start) < iso(today)) {
    document.title = "Event not found: Turkish Events UK";
    root.innerHTML = `<div class="empty"><strong>This event has ended or is no longer listed</strong>
      Events drop off the feed once they're over. <a href="./">See what's on now</a>.</div>`;
    return;
  }

  document.title = `${ev.title}: Turkish Events UK`;
  const long = spanDays(ev) >= 2;
  const when = ev.recurring
    ? (ev.schedule || "Bookable any day")
    : long
    ? `${fmtShort.format(parse(ev.start))} to ${fmtLong.format(parse(ev.end))}`
    : `${fmtLong.format(parse(ev.start))}${ev.time ? `, ${ev.time}` : ""}`;
  const place = ev.online ? "Online event" : [ev.venue, ev.address, ev.area].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");

  // ---------- nearby restaurants ----------
  let nearby = [];
  let nearbyNote = "";
  if (!ev.online && ev.lat != null && ev.lng != null && restaurants.length) {
    const ranked = restaurants.map((r) => ({ ...r, m: metres(ev.lat, ev.lng, r.lat, r.lng) })).sort((a, b) => a.m - b.m);
    nearby = ranked.filter((r) => r.m <= 3000).slice(0, 6);
    if (!nearby.length) {
      nearby = ranked.slice(0, 3);
      nearbyNote = "None of our picks are within walking distance of this venue, so here are the closest ones.";
    }
  }
  const restaurantRow = (r, i) => `<li class="rest">
      <span class="rest-num" aria-hidden="true">${i + 1}</span>
      <div class="rest-main">
        <h3>${esc(r.name)}</h3>
        <p class="rest-meta">${esc(r.area)}, ${distLabel(r.m)} away (about ${walk(r.m)} min walk)</p>
        <p class="rest-note">${esc(r.note)}</p>
        <p class="rest-links">
          <a href="${esc(mapsSearch(`${r.name}, ${r.address}, London`))}" target="_blank" rel="noopener">${ICON.pin}Directions</a>
          ${r.website ? `<a href="${esc(r.website)}" target="_blank" rel="noopener">${ICON.ext}Website</a>` : ""}
        </p>
      </div>
    </li>`;

  // ---------- more like this ----------
  const more = (feed.events || [])
    .filter((e) => e.id !== ev.id && e.category === ev.category && (e.end || e.start) >= iso(today))
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  root.innerHTML = `
    <article class="event-detail" style="--c: ${cvar(ev.category)}">
      ${ev.image
        ? `<span class="hero-media has-img"><img class="ev-bg" src="${esc(ev.image)}" alt="" aria-hidden="true" decoding="async" referrerpolicy="no-referrer"><img class="ev-img" src="${esc(ev.image)}" alt="" decoding="async" referrerpolicy="no-referrer"></span>`
        : `<span class="hero-media ph">${window.CAT_ICON ? window.CAT_ICON(ev.category) : ""}</span>`}
      <p class="ev-tag cat"><span class="dot" aria-hidden="true"></span>${esc(ev.category)}</p>
      <h1 class="event-title">${esc(ev.title)}</h1>
      <dl class="event-facts">
        <div><dt>When</dt><dd>${esc(when)}${long && !ev.recurring && ev.start <= iso(today) ? " (on now)" : ""}</dd></div>
        ${ev.duration ? `<div><dt>Duration</dt><dd>${esc(ev.duration)}</dd></div>` : ""}
        ${ev.price ? `<div><dt>Price</dt><dd>${esc(ev.price)}</dd></div>` : ""}
        ${ev.language ? `<div><dt>Language</dt><dd>${esc(ev.language)}</dd></div>` : ""}
        <div><dt>Where</dt><dd>${hasPlace(ev) ? `<a href="${esc(mapsSearch([ev.venue, ev.address].filter(Boolean).join(", ") + ", London"))}" target="_blank" rel="noopener">${esc(place)}</a>` : esc(place)}</dd></div>
        ${ev.source ? `<div><dt>Listed by</dt><dd>${esc(ev.source)}</dd></div>` : ""}
      </dl>
      <div class="ev-actions event-actions">
        <a class="act" href="${esc(gcalLink(ev))}" target="_blank" rel="noopener">${ICON.cal}<span class="long">Add to calendar</span><span class="short" aria-hidden="true">Calendar</span></a>
        ${hasPlace(ev) ? `<a class="act" href="${esc(mapsSearch([ev.venue, ev.address].filter(Boolean).join(", ") + ", London"))}" target="_blank" rel="noopener">${ICON.pin}<span class="long">Venue on map</span><span class="short" aria-hidden="true">Map</span></a>` : ""}
        <button type="button" class="act" id="copyLink">${ICON.link}<span class="long">Copy link</span><span class="short" aria-hidden="true">Link</span></button>
      </div>
      <p class="copy-status" id="copyStatus" role="status"></p>
      ${ev.url ? `<div class="origin-cta">
        <a class="origin-btn" href="${esc(eventUrl(ev.url))}" target="_blank" rel="noopener">Open original event${ICON.ext}</a>
        <p>Tickets, booking and the latest details are on ${esc(hostOf(ev.url))}. Opens in a new tab.</p>
      </div>` : ""}
      ${ev.summary && ev.summary.trim().toLowerCase() !== ev.title.trim().toLowerCase() ? `<div class="event-desc"><h2>About this event</h2><p>${esc(ev.summary)}</p>
        <p class="event-check">Details can change. Check the organiser's page with <strong>Open original event</strong> before you go or buy tickets.</p></div>` : ""}
    </article>

    ${hasPlace(ev) && ev.lat != null ? `<section class="event-section" aria-labelledby="mapTitle">
      <h2 id="mapTitle">Venue${nearby.length ? " and nearby Turkish restaurants" : ""}</h2>
      <div id="eventMap" class="event-map" role="region" aria-label="Map of the venue${nearby.length ? " and nearby restaurants" : ""}"></div>
    </section>` : ""}

    ${nearby.length ? `<section class="event-section" aria-labelledby="restTitle">
      <h2 id="restTitle">Turkish restaurants nearby</h2>
      <p class="section-note">Well-known Turkish places picked from London food guides, nearest first, for a meal before or after. ${esc(nearbyNote)} Distances are approximate; check opening hours before you go.</p>
      <ol class="rest-list">${nearby.map(restaurantRow).join("")}</ol>
    </section>` : ""}

    ${more.length ? `<section class="event-section" aria-labelledby="moreTitle">
      <h2 id="moreTitle">More ${esc(ev.category.toLowerCase())} events</h2>
      <ul class="more-list">${more.map((e) => `<li style="--c: ${cvar(e.category)}"><a href="event.html?id=${encodeURIComponent(e.id)}">${esc(e.title)}</a><span>${esc(fmtShort.format(parse(e.start)))}${e.venue ? `, ${esc(e.venue)}` : ""}</span></li>`).join("")}</ul>
    </section>` : ""}

    <aside class="support-card" aria-labelledby="supportTitle">
      <div class="lattice" aria-hidden="true"></div>
      <span class="support-icon" aria-hidden="true">${ICON.cup}</span>
      <div class="support-text">
        <h2 id="supportTitle">Enjoying the feed? Help keep it free</h2>
        <p>Every morning this site checks dozens of event pages so you don't have to. It's free, has no ads and is run by one person in spare time. A coffee on Ko&#8209;fi keeps it going.</p>
        <p class="support-small">One-off or monthly, any amount helps. Thank you!</p>
      </div>
      <a class="support-cta" href="https://ko-fi.com/kipergil" target="_blank" rel="noopener">${ICON.cup}Buy me a coffee</a>
    </aside>`;

  const heroImg = document.querySelector(".hero-media img");
  if (heroImg) heroImg.addEventListener("error", () => {
    const box = heroImg.parentElement;
    box.classList.add("ph");
    box.innerHTML = window.CAT_ICON ? window.CAT_ICON(ev.category) : "";
  });

  // ---------- copy / share link ----------
  $("#copyLink").addEventListener("click", async () => {
    const url = location.href;
    const status = $("#copyStatus");
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: ev.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      status.textContent = "Link copied. Paste it anywhere to share this event.";
    } catch {
      status.textContent = `Copy this link to share: ${url}`;
    }
  });

  // ---------- map ----------
  if (window.L && $("#eventMap")) {
    const map = L.map("eventMap", { scrollWheelZoom: false }).setView([ev.lat, ev.lng], 15);
    if (window.addLocateControl) addLocateControl(map, "topleft");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const venueIcon = L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30],
      html: `<div class="pin pin-venue" style="--c: ${cvar(ev.category)}"><span>★</span></div>` });
    const pts = [[ev.lat, ev.lng]];
    L.marker([ev.lat, ev.lng], { icon: venueIcon, title: ev.venue || ev.title, zIndexOffset: 1000 })
      .addTo(map).bindPopup(`<div class="pop-venue">${esc(ev.venue || ev.title)}</div><div class="pop-addr">${esc(ev.address || "")}</div>`);
    nearby.forEach((r, i) => {
      const icon = L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12],
        html: `<div class="rest-pin">${i + 1}</div>` });
      L.marker([r.lat, r.lng], { icon, title: r.name }).addTo(map)
        .bindPopup(`<div class="pop-venue">${esc(r.name)}</div><div class="pop-addr">${esc(r.address)}</div><div class="pop-sum">${esc(r.note)}</div>`);
      pts.push([r.lat, r.lng]);
    });
    if (pts.length > 1) map.fitBounds(pts, { padding: [36, 36], maxZoom: 16 });
  }
})();
