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
 * Server-only Directus client. It reads with the "Turkish Events UK Site" token, which can only
 * read teu_events, teu_restaurants, teu_pages and teu_settings. Every request is cached by Next
 * for REVALIDATE seconds, so the site stays fast and Directus sees only a few reads an hour.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const directus = createDirectus<any>(url)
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
export const directusLive = createDirectus<any>(url)
  .with(rest({ onRequest: (options) => ({ ...options, cache: "no-store" }) as RequestInit }))
  .with(staticToken(token));
