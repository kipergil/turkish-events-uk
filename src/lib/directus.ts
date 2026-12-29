import "server-only";
import { createDirectus, rest, staticToken } from "@directus/sdk";

/** Seconds a rendered page (and its Directus reads) stays cached before Vercel rebuilds it. */
export const REVALIDATE = 900;

const url = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const token = process.env.DIRECTUS_TOKEN;
if (!token) {
  throw new Error('Missing DIRECTUS_TOKEN: the read-only "Turkish Events UK Site" token (see README).');
}

/**
 * Directus has a small database pool and turns requests away with 503 ("Under pressure") or 429
 * when a build fires many at once. Wait and try again instead of failing the page (and the
 * whole Vercel build). Only reads are retried, so a write is never sent twice.
 */
const retryingFetch: typeof fetch = async (input, init) => {
  const method = (init?.method ?? "GET").toUpperCase();
  const tries = method === "GET" ? 5 : 1;
  for (let i = 1; ; i++) {
    const res = await fetch(input, init);
    if (i >= tries || (res.status !== 503 && res.status !== 429)) return res;
    await new Promise((r) => setTimeout(r, 400 * 2 ** (i - 1) + Math.random() * 300));
  }
};
const options = { globals: { fetch: retryingFetch } };

/**
 * Server-only Directus client. It reads with the "Turkish Events UK Site" token, which can only
 * read the public teu_* collections (and add claims, owner edits and members). Every request is cached by Next
 * for REVALIDATE seconds, so the site stays fast and Directus sees only a few reads an hour.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const directus = createDirectus<any>(url, options)
  .with(
    rest({
      onRequest: (options) => ({ ...options, next: { revalidate: REVALIDATE, tags: ["teu"] } }) as RequestInit,
    }),
  )
  .with(staticToken(token));

/**
 * The same account, uncached: for member data (claims, edits) that must be read back fresh and
 * for writes. Never used for public pages.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const directusLive = createDirectus<any>(url, options)
  .with(rest({ onRequest: (options) => ({ ...options, cache: "no-store" }) as RequestInit }))
  .with(staticToken(token));
