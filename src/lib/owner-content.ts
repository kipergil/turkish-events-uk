import "server-only";
import { cache } from "react";
import { readItems } from "@directus/sdk";
import { directus } from "@/lib/directus";
import type { SubjectKind } from "@/lib/ownership";

/**
 * Approved owner changes, keyed "kind:id". Read through the cached client (tag "teu"); approving
 * an edit expires that tag. Fails open: no overrides if Directus refuses.
 */
export const getOwnerContent = cache(async (): Promise<Map<string, Record<string, string>>> => {
  try {
    const rows = await directus.request(readItems("teu_owner_content", { fields: ["id", "values"], limit: -1 }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return new Map(rows.map((r: any) => [r.id as string, (r.values ?? {}) as Record<string, string>]));
  } catch {
    return new Map();
  }
});

export const ownerKey = (kind: SubjectKind, id: string) => `${kind}:${id}`;

/** Lays approved values over a record. An empty string clears the field ("" → undefined/null). */
export function overlay<T extends object>(record: T, values: Record<string, string> | undefined, nullable = false): T {
  if (!values) return record;
  const out = { ...record } as Record<string, unknown>;
  for (const [k, v] of Object.entries(values)) out[k] = v === "" ? (nullable ? null : k === "title" ? out[k] : undefined) : v;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as T;
}
