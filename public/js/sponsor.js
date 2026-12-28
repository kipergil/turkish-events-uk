// Counts views and clicks of sponsored and community slots in Umami (no cookies, no personal data).
// Works for rows the server renders and rows app.js draws later.
(() => {
  "use strict";
  const seen = new Set();
  const track = (name, el) => {
    const data = { event: el.dataset.sponsorId, kind: el.dataset.sponsor, page: location.pathname };
    try { window.umami && window.umami.track(name, data); } catch { /* analytics blocked */ }
  };
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target, key = el.dataset.sponsorId + location.pathname;
      io.unobserve(el);
      if (seen.has(key)) continue;
      seen.add(key);
      // umami loads deferred; wait for it briefly.
      let n = 0;
      const go = () => (window.umami ? track("sponsor-view", el) : ++n < 20 && setTimeout(go, 500));
      go();
    }
  }, { threshold: 0.5 }) : null;
  const scan = () => document.querySelectorAll("[data-sponsor-id]:not([data-sp-watched])").forEach((el) => {
    el.dataset.spWatched = "1";
    if (io) io.observe(el);
  });
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("a");
    const el = a && a.closest("[data-sponsor-id]");
    if (el && el.dataset.sponsor !== "offer") track("sponsor-click", el);
  }, true);
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  scan();

  // Organiser video (format 4): load the player only when asked.
  document.querySelectorAll(".video[data-id]").forEach((box) => {
    const btn = box.querySelector(".video-play");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const id = encodeURIComponent(box.dataset.id);
      const src = box.dataset.provider === "vimeo"
        ? `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`
        : `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      const f = document.createElement("iframe");
      f.src = src;
      f.title = btn.getAttribute("aria-label") || "Video";
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      box.replaceChildren(f);
    }, { once: true });
  });

  // Reader offer: copy the code.
  const btn = document.getElementById("promoCopy"), code = document.getElementById("promoCode");
  if (btn && code) btn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(code.textContent.trim()); btn.textContent = "Copied"; }
    catch { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = "Selected"; }
    setTimeout(() => (btn.textContent = "Copy code"), 2500);
  });
})();
