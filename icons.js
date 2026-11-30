// Category icons for image placeholders, shared by the list (app.js) and event pages (event.js).
// Simple 24px stroke icons; drawn in the category colour on a tint of it.
(() => {
  "use strict";
  const s = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  const ICONS = {
    Music: s('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
    Party: s('<path d="M4 20 9.5 7.5l7 7L4 20Z"/><path d="M14 4.5c.6 1.4.4 2.6-.5 3.5M19.5 10c-1.4-.6-2.6-.4-3.5.5M16 3v1M21 8h-1M19 5l-.7.7"/>'),
    Talk: s('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
    Workshop: s('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1.1.3-2.2 1.5-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15.5" cy="8" r="1"/>'),
    Exhibition: s('<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="m3 15 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.3"/><path d="M8 21h8"/>'),
    Film: s('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'),
    Business: s('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18"/>'),
    Festival: s('<path d="M4 21V4"/><path d="M4 4h11l-2 3.5L15 11H4"/><path d="M10 21l4-7 4 7"/>'),
    Community: s('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9.5" r="2.3"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0M14.5 15.5a4.2 4.2 0 0 1 6 4"/>'),
    "Food & drink": s('<path d="M5 3v8a2 2 0 0 0 2 2v8M9 3v8a2 2 0 0 1-2 2M7 3v6"/><path d="M15 21V3c2.8 0 4 2.5 4 6s-1.5 4-4 4"/>'),
    "Theatre & comedy": s('<path d="M3 4h10v6a5 5 0 0 1-10 0V4Z"/><path d="M11 10h10v5a5 5 0 0 1-9.6 2"/><path d="M6 8h.01M10 8h.01M6.5 11.5c.8.7 2.2.7 3 0M14 13h.01M18 13h.01M14.5 16.5c.8-.7 2.2-.7 3 0"/>'),
    "Faith & spiritual": s('<path d="M4 21h16M6 21v-7a6 6 0 0 1 12 0v7"/><path d="M12 3v2.5M10.5 4.2h3M10 21v-4a2 2 0 0 1 4 0v4"/>'),
    "Official & embassy": s('<path d="M3 21h18M4 10h16M12 3 4 7.5h16L12 3Z"/><path d="M6.5 10v8M10 10v8M14 10v8M17.5 10v8"/>'),
    Sport: s('<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10l4-3ZM12 3v4M20.5 9.5 16 10M17.5 19.5 14.5 14.5M6.5 19.5l3-5M3.5 9.5 8 10"/>'),
    Tour: s('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>'),
    Culture: s('<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3Z"/>'),
  };
  window.CAT_ICON = (cat) => ICONS[cat] || ICONS.Culture;
})();
