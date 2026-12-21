// Event details page (/events/<slug>). The page itself is rendered on the server; this script only
// adds the interactive parts: the image fallback, copy/share link and the venue map.
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CAT_VAR = {
    Music: "music", Party: "party", Talk: "talk", Workshop: "workshop", Exhibition: "exhibition", Film: "film",
    Business: "business", Festival: "festival", Community: "community", "Food & drink": "food",
    "Theatre & comedy": "comedy", "Faith & spiritual": "faith", "Official & embassy": "official", Sport: "sport", Tour: "tour", Culture: "culture",
  };
  const cvar = (cat) => `var(--c-${CAT_VAR[cat] || "culture"})`;
  const page = window.TEU_PAGE || {};
  const ev = page.event;
  if (!ev) return;
  const nearby = page.nearby || [];

  // Placeholder icon for events without a picture, and for pictures that fail to load.
  const ph = document.querySelector(".hero-media.ph");
  if (ph && window.CAT_ICON) ph.innerHTML = window.CAT_ICON(ev.category);
  const heroImg = document.querySelector(".hero-media img.ev-img");
  if (heroImg) {
    const fail = () => {
      const box = heroImg.parentElement;
      box.classList.remove("has-img");
      box.classList.add("ph");
      box.innerHTML = window.CAT_ICON ? window.CAT_ICON(ev.category) : "";
    };
    if (heroImg.complete && heroImg.naturalWidth === 0) fail();
    else heroImg.addEventListener("error", fail);
  }

  const copy = $("#copyLink");
  if (copy) copy.addEventListener("click", async () => {
    const url = location.href.split("#")[0];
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

  if (window.L && ev.map && $("#eventMap")) {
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
      if (r.lat == null || r.lng == null) return;
      const icon = L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12],
        html: `<div class="rest-pin">${i + 1}</div>` });
      L.marker([r.lat, r.lng], { icon, title: r.name }).addTo(map)
        .bindPopup(`<div class="pop-venue">${esc(r.name)}</div><div class="pop-addr">${esc(r.address)}</div><div class="pop-sum">${esc(r.note || "")}</div>`);
      pts.push([r.lat, r.lng]);
    });
    if (pts.length > 1) map.fitBounds(pts, { padding: [36, 36], maxZoom: 16 });
  }
})();

// Phones: a ticket bar slides up once the main "Tickets and booking" button is out of view.
(() => {
  const bar = document.querySelector(".ticket-bar");
  const cta = document.getElementById("ticketCta");
  if (!bar || !cta || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([e]) => bar.classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0))
    .observe(cta);
})();
