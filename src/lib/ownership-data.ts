import "server-only";
import { createItem, readItem, readItems, updateItem } from "@directus/sdk";
import { directusLive } from "@/lib/directus";
import type { ClaimStatus, EditStatus, SubjectKind } from "@/lib/ownership";

export interface Claim {
  id: number;
  status: ClaimStatus;
  subject_kind: SubjectKind;
  subject_id: string;
  subject_name: string;
  user_id: string;
  relationship: string;
  contact_email: string;
  contact_phone: string | null;
  evidence: string;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}
export interface OwnerEdit {
  id: number;
  status: EditStatus;
  claim_id: number;
  subject_kind: SubjectKind;
  subject_id: string;
  subject_name: string;
  user_id: string;
  owner_email: string;
  changes: Record<string, { from: string; to: string }>;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

const now = () => new Date().toISOString();

export async function claimsByUser(userId: string): Promise<Claim[]> {
  return (await directusLive.request(readItems("teu_ownership_claims", { filter: { user_id: { _eq: userId } }, sort: ["-created_at"], limit: -1 }))) as Claim[];
}
export async function claimById(id: number): Promise<Claim | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  return ((await directusLive.request(readItem("teu_ownership_claims", id)).catch(() => null)) as Claim | null) ?? null;
}
export async function claimsByStatus(status: ClaimStatus[]): Promise<Claim[]> {
  return (await directusLive.request(readItems("teu_ownership_claims", { filter: { status: { _in: status } }, sort: ["created_at"], limit: -1 }))) as Claim[];
}
/** Live claim (pending or approved) by this member on this listing. */
export async function activeClaim(userId: string, kind: SubjectKind, id: string): Promise<Claim | undefined> {
  return (await claimsByUser(userId)).find((c) => c.subject_kind === kind && c.subject_id === id && (c.status === "pending" || c.status === "approved"));
}
/** Anyone's approved claim on this listing (one owner at a time). */
export async function approvedClaimFor(kind: SubjectKind, id: string): Promise<Claim | undefined> {
  const rows = (await directusLive.request(
    readItems("teu_ownership_claims", { filter: { subject_kind: { _eq: kind }, subject_id: { _eq: id }, status: { _eq: "approved" } }, limit: 1 }),
  )) as Claim[];
  return rows[0];
}
export async function createClaim(input: Omit<Claim, "id" | "status" | "admin_note" | "created_at" | "reviewed_at">): Promise<Claim> {
  return (await directusLive.request(createItem("teu_ownership_claims", { ...input, status: "pending", created_at: now() }))) as Claim;
}
export async function setClaimStatus(id: number, status: ClaimStatus, adminNote?: string) {
  const patch: Record<string, unknown> = { status };
  if (status === "released" || status === "withdrawn") patch.released_at = now();
  else patch.reviewed_at = now();
  if (adminNote !== undefined) patch.admin_note = adminNote || null;
  await directusLive.request(updateItem("teu_ownership_claims", id, patch));
}

export async function editsByClaim(claimId: number): Promise<OwnerEdit[]> {
  return (await directusLive.request(readItems("teu_owner_edits", { filter: { claim_id: { _eq: claimId } }, sort: ["-created_at"], limit: 20 }))) as OwnerEdit[];
}
export async function pendingEdits(): Promise<OwnerEdit[]> {
  return (await directusLive.request(readItems("teu_owner_edits", { filter: { status: { _eq: "pending" } }, sort: ["created_at"], limit: -1 }))) as OwnerEdit[];
}
export async function editById(id: number): Promise<OwnerEdit | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  return ((await directusLive.request(readItem("teu_owner_edits", id)).catch(() => null)) as OwnerEdit | null) ?? null;
}
/** A new change request replaces the member's earlier one that is still waiting. */
export async function createEdit(input: Omit<OwnerEdit, "id" | "status" | "admin_note" | "created_at" | "reviewed_at">): Promise<OwnerEdit> {
  for (const old of (await editsByClaim(input.claim_id)).filter((e) => e.status === "pending")) {
    await directusLive.request(updateItem("teu_owner_edits", old.id, { status: "superseded", reviewed_at: now() }));
  }
  return (await directusLive.request(createItem("teu_owner_edits", { ...input, status: "pending", created_at: now() }))) as OwnerEdit;
}
export async function setEditStatus(id: number, status: EditStatus, adminNote?: string) {
  await directusLive.request(updateItem("teu_owner_edits", id, { status, reviewed_at: now(), ...(adminNote !== undefined ? { admin_note: adminNote || null } : {}) }));
}

/** Current approved overrides for one listing. */
export async function ownerValues(kind: SubjectKind, id: string): Promise<Record<string, string>> {
  const row = (await directusLive.request(readItem("teu_owner_content", `${kind}:${id}`)).catch(() => null)) as { values?: Record<string, string> } | null;
  return row?.values ?? {};
}
export async function saveOwnerValues(kind: SubjectKind, id: string, values: Record<string, string>, editId: number) {
  const key = `${kind}:${id}`;
  const exists = await directusLive.request(readItem("teu_owner_content", key, { fields: ["id"] })).then(() => true).catch(() => false);
  if (exists) await directusLive.request(updateItem("teu_owner_content", key, { values, last_edit: editId }));
  else await directusLive.request(createItem("teu_owner_content", { id: key, subject_kind: kind, subject_id: id, values, last_edit: editId }));
}

export async function appUserEmail(userId: string): Promise<string | undefined> {
  const u = (await directusLive.request(readItem("teu_app_users", userId, { fields: ["email"] })).catch(() => null)) as { email?: string } | null;
  return u?.email;
}
