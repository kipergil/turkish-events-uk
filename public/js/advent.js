// Turkish London Advent Calendar.
// Each browser session gets its own shuffle of restaurants behind the doors.
// Once a door is opened, the restaurant behind it is saved in localStorage so it stays put.
(function () {
  "use strict";

  const YEAR = 2026;
  const DOORS = 24;
  const OPEN_KEY = "advent-open-" + YEAR;   // { day: restaurantId }
  const EGG_KEY = "advent-eggs";            // [eggName]
  const SEED_KEY = "advent-seed";           // per-session shuffle seed
  const EGG_TOTAL = 7;

  const restaurants = (window.RESTAURANTS_DATA || []).filter((r) => r && r.id && r.name);
  const events = ((window.EVENTS_DATA && window.EVENTS_DATA.events) || []);
  const byId = Object.fromEntries(restaurants.map((r) => [r.id, r]));

  const $ = (id) => document.getElementById(id);
  const cal = $("calendar");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- storage (always guarded: private windows can throw) ----------
  function load(store, key, fallback) {
    try { const v = store.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(store, key, value) {
    try { store.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  // ---------- which day is it? ----------
  function todayDay() {
    const now = new Date();
    if (now.getFullYear() === YEAR && now.getMonth() === 11) return now.getDate();
    if (now.getFullYear() > YEAR) return 31;   // the season is over: every door can be opened
    return 0;                                  // before December: everything is still locked
  }
  const today = todayDay();

  // ---------- per-session shuffle ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let seed = load(sessionStorage, SEED_KEY, null);
  if (typeof seed !== "number") { seed = Math.floor(Math.random() * 2 ** 31); save(sessionStorage, SEED_KEY, seed); }

  let opened = load(localStorage, OPEN_KEY, {});
  // drop doors whose restaurant has since left the list
  Object.keys(opened).forEach((d) => { if (!byId[opened[d]]) delete opened[d]; });

  function assignments() {
    const rnd = mulberry32(seed);
    const pool = restaurants.map((r) => r.id);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const used = new Set(Object.values(opened));
    const free = pool.filter((id) => !used.has(id));
    const out = {};
    for (let d = 1; d <= DOORS; d++) {
      out[d] = opened[d] || free.shift() || pool[(d - 1) % pool.length];
    }
    return out;
  }
  let behind = assignments();

  // ---------- door layout: a fixed jumble, like a printed calendar ----------
  const ORDER = [3, 2, 23, 12, 6, 20, 1, 18, 24, 21, 19, 9, 15, 7, 5, 14, 17, 4, 8, 13, 10, 22, 11, 16];
  const TALL = new Set([6, 12, 19]);
  const TINTS = ["t-cobalt", "t-turq", "t-red", "t-white", "t-turq", "t-cobalt", "t-white", "t-red"];

  function emojiFor(r) {
    const s = (r.style || "").toLowerCase();
    if (s.includes("ocakba") || s.includes("grill")) return "🔥";
    if (s.includes("kebab")) return "🥙";
    if (s.includes("pide") || s.includes("lahmacun")) return "🫓";
    if (s.includes("cypriot")) return "🧀";
    if (s.includes("home")) return "🍲";
    if (s.includes("modern")) return "🍽️";
    return "🍢";
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  const doorEls = {};
  function build() {
    cal.textContent = "";
    ORDER.forEach((d, i) => {
      const r = byId[behind[d]];
      const b = el("button", "door " + TINTS[i % TINTS.length]);
      b.type = "button";
      b.dataset.day = d;
      if (d === 24) b.classList.add("big");
      else if (TALL.has(d)) b.classList.add("tall");

      const inside = el("span", "door-inside");
      inside.append(el("span", "emoji", r ? emojiFor(r) : "🎁"));
      inside.append(el("span", "rname", r ? r.name : "Lokum"));
      if (r) inside.append(el("span", "rarea", r.area));

      const leaf = el("span", "leaf");
      const front = el("span", "leaf-front");
      front.append(el("span", "num", String(d)), el("span", "knob"));
      leaf.append(front, el("span", "leaf-back"));
      b.append(inside, leaf);

      b.addEventListener("click", () => onDoor(d));
      doorEls[d] = b;
      cal.append(b);
      paint(d);
    });
    progress();
  }

  function paint(d) {
    const b = doorEls[d];
    const r = byId[behind[d]];
    const isOpen = !!opened[d];
    b.classList.toggle("open", isOpen);
    b.classList.toggle("locked", d > today);
    b.classList.toggle("today", d === today);
    b.setAttribute("aria-label",
      isOpen ? `December ${d}: ${r ? r.name : ""}. Open the details.`
      : d > today ? `December ${d}, locked until then`
      : `December ${d}, open this door`);
  }

  function progress() {
    const n = Object.keys(opened).length;
    $("progressFill").style.width = (n / DOORS * 100) + "%";
    const avail = Math.min(today, DOORS);
    let t = `${n} of ${DOORS} doors open`;
    if (today === 0) t += " · the doors unlock on 1 December";
    else if (n < avail) t += ` · ${avail - n} waiting for you`;
    $("progressText").textContent = t;
  }

  // ---------- opening ----------
  const LOCKED_LINES = [
    ["Sabır acı, meyvesi tatlıdır.", "Patience is bitter, its fruit is sweet. Back on {d} December."],
    ["This door is still marinating.", "Good kebab takes time. Try again on {d} December."],
    ["The çay hasn't brewed yet.", "Two-tier teapot says: {d} December."],
    ["Your teyze says no.", "And she has already set the table for {d} December."],
    ["Nice try, peeking early!", "The ocakbaşı coals are not lit until {d} December."],
    ["Kapalı! Closed!", "The owner went for a sigara break. Back on {d} December."],
    ["Shh, the lahmacun is sleeping.", "Wake it gently on {d} December."],
  ];
  let lockedTaps = 0;

  function onDoor(d) {
    const b = doorEls[d];
    if (d > today) {
      lockedTaps++;
      b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake");
      if (lockedTaps === 5) {
        toast("Sabır taşı çatladı! 🪨", "Even the stone of patience cracked. Here's a lokum for trying: 🍬");
        egg("patience");
      } else {
        const [a, s] = LOCKED_LINES[Math.floor(Math.random() * LOCKED_LINES.length)];
        toast(a, s.replace("{d}", d));
      }
      return;
    }
    if (opened[d]) { showReveal(d); return; }

    opened[d] = behind[d];
    save(localStorage, OPEN_KEY, opened);
    paint(d);
    progress();
    sparkle(b);
    setTimeout(() => showReveal(d), reduceMotion ? 50 : 750);

    if (d === 24) setTimeout(() => rain(["⭐", "🎁", "🧆", "🍢", "✨"], 60), 900);
    if (Object.keys(opened).length === DOORS) {
      setTimeout(() => { rain(["🎉", "🥙", "🍾", "⭐", "🧿"], 90); toast("All 24 doors open. Afiyet olsun!", "You are now an honorary London meyhane regular."); }, 1500);
    }
  }

  function fmtDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  }

  function km(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function safeUrl(u) {
    try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch (e) { return null; }
  }

  function showReveal(d) {
    const r = byId[opened[d]];
    if (!r) return;
    $("revealArt").textContent = emojiFor(r);
    $("revealDay").textContent = `${d} December · door ${d}`;
    $("revealName").textContent = r.name;
    $("revealMeta").textContent = [r.style, r.area].filter(Boolean).join(" · ");
    $("revealNote").textContent = r.note || "";
    $("revealAddress").textContent = r.address || "";

    const acts = $("revealActions");
    acts.textContent = "";
    const maps = safeUrl(r.google_maps_url);
    if (maps) { const a = el("a", "", "Open in Google Maps"); a.href = maps; a.target = "_blank"; a.rel = "noopener"; acts.append(a); }
    const site = safeUrl(r.website);
    if (site) { const a = el("a", "ghost", "Website"); a.href = site; a.target = "_blank"; a.rel = "noopener"; acts.append(a); }

    // Turkish events running on that December day, nearest to the restaurant first
    const iso = `${YEAR}-12-${String(d).padStart(2, "0")}`;
    const onDay = events.filter((e) => e.start && e.start <= iso && (e.end || e.start) >= iso);
    onDay.sort((a, b) => {
      const da = a.lat != null && r.lat != null ? km(r, a) : 999;
      const db = b.lat != null && r.lat != null ? km(r, b) : 999;
      return da - db;
    });
    const box = $("revealEvents");
    box.textContent = "";
    box.append(el("h3", "", "Make a night of it: Turkish events that day"));
    if (!onDay.length) {
      box.append(el("p", "", "Nothing listed yet for this day. A quiet dinner it is. Check the events page closer to the date."));
    } else {
      const ul = el("ul");
      onDay.slice(0, 3).forEach((e) => {
        const li = el("li");
        const a = el("a");
        a.href = e.slug ? "/events/" + encodeURIComponent(e.slug) : "/event.html?id=" + encodeURIComponent(e.id);
        a.append(el("b", "", e.title));
        const dist = e.lat != null && r.lat != null ? ` · ${km(r, e).toFixed(1)} km away` : e.online ? " · online" : "";
        a.append(el("span", "", [e.time, e.venue || e.area].filter(Boolean).join(" · ") + dist));
        li.append(a);
        ul.append(li);
      });
      box.append(ul);
    }
    const dlg = $("reveal");
    if (typeof dlg.showModal === "function") { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
  }
  $("reveal").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  // ---------- toast ----------
  let toastTimer;
  function toast(title, sub) {
    const t = $("toast");
    t.textContent = title;
    if (sub) t.append(el("small", "", sub));
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3800);
  }

  // ---------- particles ----------
  function snow() {
    if (reduceMotion) return;
    const box = $("snow");
    const n = window.innerWidth < 620 ? 30 : 60;
    for (let i = 0; i < n; i++) {
      const f = el("span", "flake");
      const s = 1.5 + Math.random() * 3.5;
      f.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;opacity:${.25 + Math.random() * .6};` +
        `animation-duration:${8 + Math.random() * 14}s;animation-delay:${-Math.random() * 20}s;--dx:${(Math.random() - .5) * 120}px`;
      box.append(f);
    }
  }

  function rain(chars, count) {
    if (reduceMotion) return;
    const box = $("rain");
    for (let i = 0; i < count; i++) {
      const s = el("span", "drop", chars[i % chars.length]);
      s.style.cssText = `left:${Math.random() * 100}%;animation-duration:${2.2 + Math.random() * 2.5}s;` +
        `animation-delay:${Math.random() * 1.2}s;--rot:${(Math.random() - .5) * 720}deg;--dx:${(Math.random() - .5) * 200}px;font-size:${1.4 + Math.random() * 1.6}rem`;
      box.append(s);
      setTimeout(() => s.remove(), 6000);
    }
  }

  function sparkle(node) {
    if (reduceMotion) return;
    const r = node.getBoundingClientRect();
    const box = $("rain");
    for (let i = 0; i < 14; i++) {
      const s = el("span", "drop", ["✨", "⭐", "❄️"][i % 3]);
      s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;font-size:1rem;` +
        `animation:none;transition:transform .9s cubic-bezier(.2,.8,.2,1),opacity .9s;`;
      box.append(s);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const a = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 70;
        s.style.transform = `translate(${Math.cos(a) * dist}px,${Math.sin(a) * dist}px) scale(.4)`;
        s.style.opacity = "0";
      }));
      setTimeout(() => s.remove(), 1000);
    }
  }

  // ---------- easter eggs ----------
  let eggs = load(localStorage, EGG_KEY, []);
  if (!Array.isArray(eggs)) eggs = [];
  function egg(name) {
    if (!eggs.includes(name)) {
      eggs.push(name);
      save(localStorage, EGG_KEY, eggs);
      $("eggCount").textContent = eggs.length;
      if (eggs.length === EGG_TOTAL) setTimeout(() => {
        toast("All 7 easter eggs found! 🥚👑", "You are officially the mahalle's nosiest neighbour.");
        rain(["🥚", "🐣", "👑", "🧿"], 50);
      }, 4000);
    }
  }
  $("eggCount").textContent = eggs.length;

  // 1. Nazar: tap the evil eye seven times
  let nazarTaps = 0, nazarTimer;
  $("nazar").addEventListener("click", () => {
    nazarTaps++;
    clearTimeout(nazarTimer);
    nazarTimer = setTimeout(() => { nazarTaps = 0; }, 2500);
    const n = $("nazar");
    n.classList.remove("blink"); void n.offsetWidth; n.classList.add("blink");
    if (nazarTaps === 3) toast("Stop poking me.", "I am working. Very busy deflecting envy.");
    if (nazarTaps === 7) {
      nazarTaps = 0;
      n.classList.add("mad");
      cal.classList.add("wiggle");
      setTimeout(() => { cal.classList.remove("wiggle"); n.classList.remove("mad"); }, 1300);
      toast("Maşallah! Nazar deflected. 🧿", "Your calendar is now protected from jealous neighbours until 2027.");
      egg("nazar");
    }
  });

  // 2-5. Things you can type: kebab / doner, raki, cay / tea, and the Konami code
  const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  let keys = [], typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    const k = (e.key || "").toLowerCase();
    keys = keys.concat(k).slice(-KONAMI.length);
    if (keys.join() === KONAMI.join()) {
      keys = [];
      rain(["🥯", "🍯", "🧆", "🥙", "🍢", "🫖"], 70);
      toast("Baklava fırtınası! 🍯", "Up, up, down, down... and now everything is sticky with şerbet.");
      egg("konami");
    }
    if (k.length !== 1) return;
    typed = (typed + k.replace("ı", "i").replace("ç", "c").replace("ö", "o")).slice(-12);
    if (/(kebab|doner)$/.test(typed)) {
      typed = "";
      const dn = el("div", "doner", "🥙");
      document.body.append(dn);
      setTimeout(() => dn.remove(), 3400);
      toast("Bir döner, bol soğanlı! 🥙", "One döner, extra onions, coming right through.");
      egg("kebab");
    } else if (/raki$/.test(typed)) {
      typed = "";
      document.body.classList.add("raki");
      setTimeout(() => document.body.classList.remove("raki"), 4000);
      toast("Şerefe! 🥛", "Add water and everything goes cloudy. Lion's milk is strong stuff.");
      egg("raki");
    } else if (/(cay|tea)$/.test(typed)) {
      typed = "";
      rain(["🍵", "🫖", "🧊"], 30);
      toast("Bir çay daha? 🍵", "In Turkey this would be your eleventh glass today.");
      egg("cay");
    }
  });

  // 6. The street cat that peeks over the calendar now and then
  const cat = $("cat");
  const CAT_LINES = [
    ["Miyav. 🐈", "This calendar is now property of the mahalle cats."],
    ["The cat approves.", "It has sniffed every door and would like the döner one."],
    ["Pisi pisi!", "Istanbul cats run the city. London ones are learning."],
  ];
  function peekCat() {
    if (document.hidden) return;
    const frame = document.querySelector(".board-frame").getBoundingClientRect();
    cat.style.left = Math.max(10, Math.random() * (frame.width - 100)) + "px";
    cat.classList.add("out");
    setTimeout(() => cat.classList.remove("out"), 4500);
  }
  cat.addEventListener("click", () => {
    const [a, s] = CAT_LINES[Math.floor(Math.random() * CAT_LINES.length)];
    toast(a, s);
    cat.classList.remove("out");
    egg("cat");
  });
  setTimeout(peekCat, 9000);
  setInterval(peekCat, 26000);

  // 7. Patience egg lives in onDoor (tap locked doors five times)

  // ---------- reset ----------
  $("resetBtn").addEventListener("click", () => {
    if (!confirm("Close all your doors? The restaurants behind them will be reshuffled.")) return;
    opened = {};
    save(localStorage, OPEN_KEY, opened);
    seed = Math.floor(Math.random() * 2 ** 31);
    save(sessionStorage, SEED_KEY, seed);
    behind = assignments();
    build();
    toast("All doors closed.", "Fresh shuffle, new surprises.");
  });

  // Hint for the curious who open the console
  try {
    console.log("%c🧿 Merhaba, meraklı! %cThere are 7 easter eggs on this page. Try typing a few Turkish favourites…",
      "font-size:16px;font-weight:bold;color:#2348B8", "color:#B7790B");
  } catch (e) { /* ignore */ }

  build();
  snow();
})();
