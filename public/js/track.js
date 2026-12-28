// Counts useful clicks in our own Umami: tickets, calendar, directions, sharing, filters. Anonymous and
// cookie-free: what was clicked, never who clicked or what they typed. One listener covers the rows the
// server renders and the ones app.js draws later. Sponsored slots are counted in sponsor.js.
(() => {
  "use strict";
  const send = (name, data) => {
    const url = location.pathname;
    let n = 0;
    const go = () => {
      if (window.umami) {
        try { window.umami.track((d) => ({ ...d, url, referrer: "", name, ...(data ? { data } : {}) })); } catch { /* analytics blocked */ }
      } else if (++n < 20) setTimeout(go, 500);
    };
    go();
  };

  const linkEvent = (a) => {
    const href = a.getAttribute("href") || "";
    if (a.matches(".origin-btn")) return ["ticket-click", { from: a.closest(".ticket-bar") ? "bar" : "details" }];
    if (href.startsWith("tel:")) return ["restaurant-call"];
    let u;
    try { u = new URL(a.href); } catch { return null; }
    if (u.origin === location.origin) return null;
    if (u.hostname === "calendar.google.com") return ["calendar-add"];
    if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname.startsWith("/maps") || u.hostname === "maps.app.goo.gl") return ["directions-click"];
    if (u.hostname === "ko-fi.com") return ["kofi-click"];
    if (u.hostname.endsWith("instagram.com")) return ["instagram-click"];
    // Pop-ups and rows that go straight to the organiser's page.
    if (a.textContent.trim() === "View") return ["ticket-click", { from: "map" }];
    if (/^\/restaurants(\/|$)|^\/explore$/.test(location.pathname)) return ["restaurant-website"];
    return null;
  };

  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("a, button");
    if (!t) return;
    if (t.tagName === "A") {
      const hit = linkEvent(t);
      if (hit) send(...hit);
      return;
    }
    if (t.id === "copyLink") send("share-click");
    else if (t.matches("#when .chip")) send("filter-date", { value: t.dataset.when });
    else if (t.matches("#chips .chip")) send("filter-type", { value: t.dataset.cat });
    else if (t.matches(".seg button") && t.dataset.view) send("view-change", { view: t.dataset.view });
  }, true);

  document.addEventListener("change", (ev) => {
    const id = ev.target.id;
    if (id === "whenSel") send("filter-date", { value: ev.target.value });
    else if (id === "catSel") send("filter-type", { value: ev.target.value });
    // Fires once when the visitor leaves the box, so half-typed words are not counted. The words are not sent.
    else if (id === "q" && ev.target.value.trim()) send("search");
  }, true);
})();
