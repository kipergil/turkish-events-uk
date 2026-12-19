"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    EVENTS_DATA?: unknown;
    RESTAURANTS_DATA?: unknown;
    TEU_PAGE?: unknown;
  }
}

function load(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (document.querySelector(`script[data-legacy="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.dataset.legacy = src;
    s.onload = () => resolve();
    s.onerror = () => resolve(); // a failed CDN script shouldn't stop the rest (the pages show a fallback)
    document.body.appendChild(s);
  });
}

/**
 * Runs the site's interactive browser scripts (filters, calendar, maps, advent calendar) after React
 * has hydrated the server-rendered page, in order. They read their data from the inert
 * <script id="teu-data"> JSON block that the page rendered on the server.
 */
export function LegacyScripts({ src }: { src: string[] }) {
  useEffect(() => {
    let stop = false;
    const blob = document.getElementById("teu-data");
    if (blob) {
      try {
        const d = JSON.parse(blob.textContent || "{}");
        if (d.events) window.EVENTS_DATA = d.events;
        if (d.restaurants) window.RESTAURANTS_DATA = d.restaurants;
        if (d.page) window.TEU_PAGE = d.page;
      } catch {
        /* the scripts show their own empty states */
      }
    }
    (async () => {
      for (const s of src) {
        if (stop) return;
        await load(s);
      }
    })();
    return () => {
      stop = true;
    };
  }, [src]);
  return null;
}
