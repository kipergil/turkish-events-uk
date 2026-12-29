/** Shared rules for claiming and editing listings (no server imports, safe anywhere). */

export type SubjectKind = "restaurant" | "event";
export const SUBJECT_KINDS: SubjectKind[] = ["restaurant", "event"];
export const isSubjectKind = (v: unknown): v is SubjectKind => v === "restaurant" || v === "event";

export type ClaimStatus = "pending" | "approved" | "rejected" | "revoked" | "released" | "withdrawn";
export type EditStatus = "pending" | "approved" | "rejected" | "superseded";

/** A brake on anyone claiming half the site at once. */
export const MAX_PENDING_CLAIMS = 5;

export const RELATIONSHIPS: Record<SubjectKind, { value: string; label: string }[]> = {
  restaurant: [
    { value: "owner", label: "I own or run this restaurant" },
    { value: "manager", label: "I work here and look after its listing" },
  ],
  event: [
    { value: "organiser", label: "I'm the organiser or promoter" },
    { value: "artist", label: "I'm the artist or performer, or their manager" },
    { value: "venue", label: "I run the venue" },
  ],
};

export const CLAIM_STATUS_LABELS: Record<ClaimStatus, string> = {
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Not approved",
  revoked: "Access removed",
  released: "Given up",
  withdrawn: "Withdrawn",
};

export const EDIT_STATUS_LABELS: Record<EditStatus, string> = {
  pending: "Waiting for review",
  approved: "Live",
  rejected: "Not approved",
  superseded: "Replaced by a newer change",
};

export interface EditableField {
  key: string;
  label: string;
  kind: "text" | "textarea" | "url" | "image" | "time" | "phone";
  max: number;
  hint?: string;
}

/** What an owner may change. Dates and the venue stay with the daily refresh (they drive the listing). */
export const EDITABLE: Record<SubjectKind, EditableField[]> = {
  event: [
    { key: "title", label: "Event name", kind: "text", max: 140 },
    { key: "summary", label: "Description", kind: "textarea", max: 1500, hint: "Plain text. What it is, who's on, anything people should know." },
    { key: "time", label: "Start time", kind: "time", max: 5, hint: "24-hour, e.g. 19:30" },
    { key: "endTime", label: "End time", kind: "time", max: 5 },
    { key: "price", label: "Price", kind: "text", max: 120, hint: "e.g. £15 advance, £20 on the door" },
    { key: "url", label: "Ticket or booking link", kind: "url", max: 500 },
    { key: "image", label: "Poster or picture link", kind: "image", max: 500, hint: "An https link to the image" },
    { key: "language", label: "Language", kind: "text", max: 60, hint: "e.g. Turkish, English" },
  ],
  restaurant: [
    { key: "note", label: "Description", kind: "textarea", max: 600, hint: "Plain text. What you're known for." },
    { key: "style", label: "Style", kind: "text", max: 80, hint: "e.g. Ocakbaşı / grill" },
    { key: "price", label: "Price range", kind: "text", max: 20, hint: "e.g. ££" },
    { key: "website", label: "Website", kind: "url", max: 500 },
    { key: "phone", label: "Phone", kind: "phone", max: 30 },
  ],
};

export const claimPath = (kind: SubjectKind, id: string) => `/claim/${kind}/${encodeURIComponent(id)}`;
export const signInPath = (returnTo: string) => `/sign-in?redirect_url=${encodeURIComponent(returnTo)}`;

/** Validates one submitted value; returns the clean value ("" clears it) or an error message. */
export function cleanValue(f: EditableField, raw: string): { ok: true; value: string } | { ok: false; message: string } {
  const v = raw.replace(/\r\n/g, "\n").trim();
  if (v.length > f.max) return { ok: false, message: `${f.label}: keep it under ${f.max} characters.` };
  if (!v) return f.key === "title" ? { ok: false, message: "The event needs a name." } : { ok: true, value: "" };
  if (f.kind === "url" || f.kind === "image") {
    try {
      const u = new URL(v);
      if (u.protocol !== "https:" && !(f.kind === "url" && u.protocol === "http:")) throw new Error();
      return { ok: true, value: u.href };
    } catch {
      return { ok: false, message: `${f.label}: enter a full link starting with https://` };
    }
  }
  if (f.kind === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return { ok: false, message: `${f.label}: use 24-hour time like 19:30.` };
  if (f.kind === "phone" && !/^\+?[\d\s()-]{6,30}$/.test(v)) return { ok: false, message: "Phone: use digits, spaces and an optional leading +." };
  if (f.kind !== "textarea" && /[\n<>]/.test(v)) return { ok: false, message: `${f.label}: no line breaks or < > characters.` };
  return { ok: true, value: v };
}
