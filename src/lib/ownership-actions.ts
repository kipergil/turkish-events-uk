"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { adminInbox, sendEmail } from "@/lib/email";
import { currentMember, isAdmin } from "@/lib/members";
import {
  CLAIM_STATUS_LABELS, EDITABLE, MAX_PENDING_CLAIMS, RELATIONSHIPS, cleanValue, isSubjectKind, type SubjectKind,
} from "@/lib/ownership";
import {
  activeClaim, approvedClaimFor, claimById, claimsByUser, createClaim, createEdit, editById, editsByClaim, ownerValues,
  saveOwnerValues, setClaimStatus, setEditStatus,
} from "@/lib/ownership-data";
import { getSubject } from "@/lib/subjects";

export type ActionState = { status: "idle" | "error" | "success"; message: string };

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const isEmail = (s: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(s) && s.length <= 200;
const kindLabel = (k: SubjectKind) => (k === "restaurant" ? "restaurant" : "event");

/** A signed-in member asks to manage a listing. Nothing changes until an admin has checked it. */
export async function submitClaimAction(kind: SubjectKind, subjectId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await currentMember();
  if (!me) return { status: "error", message: "Sign in to claim a listing." };
  if (!isSubjectKind(kind)) return { status: "error", message: "Unknown listing." };
  const subject = await getSubject(kind, subjectId);
  if (!subject) return { status: "error", message: "That listing no longer exists." };
  if (subject.ended) return { status: "error", message: "This event has ended, so it can't be claimed." };

  const relationship = text(fd, "relationship");
  if (!RELATIONSHIPS[kind].some((r) => r.value === relationship)) return { status: "error", message: "Tell us how you're connected to this listing." };
  const contactEmail = text(fd, "contactEmail");
  if (!isEmail(contactEmail)) return { status: "error", message: "Enter an email address we can reach you on." };
  const contactPhone = text(fd, "contactPhone");
  if (contactPhone && !/^\+?[\d\s()-]{6,30}$/.test(contactPhone)) return { status: "error", message: "Enter the phone number using digits, spaces and an optional leading +." };
  const evidence = text(fd, "evidence");
  if (evidence.length < 10) return { status: "error", message: "Tell us how we can confirm it's yours (at least a sentence)." };
  if (evidence.length > 1000) return { status: "error", message: "Keep the note under 1000 characters." };

  if (await activeClaim(me.id, kind, subjectId)) return { status: "error", message: "You've already claimed this listing. See My listings." };
  const mine = await claimsByUser(me.id);
  if (mine.filter((c) => c.status === "pending").length >= MAX_PENDING_CLAIMS) {
    return { status: "error", message: "You have several claims waiting already. We'll review those first." };
  }

  const claim = await createClaim({
    subject_kind: kind, subject_id: subjectId, subject_name: subject.name, user_id: me.id,
    relationship, contact_email: contactEmail, contact_phone: contactPhone || null, evidence,
  });
  const rel = RELATIONSHIPS[kind].find((r) => r.value === relationship)?.label ?? relationship;
  await sendEmail(adminInbox(), `Claim: ${subject.name}`, [
    `Someone asked to manage a ${kindLabel(kind)} on Turkish Events UK.`,
    { list: [["Listing", `${subject.name} (${kind} ${subjectId})`], ["Relationship", rel], ["Account", me.email], ["Contact email", contactEmail], ["Contact phone", contactPhone || "-"], ["How to confirm", evidence]] },
    { link: subject.path, text: "See the listing" },
    { link: "/admin/queue", text: "Review in the moderation queue" },
  ], "claim-new");
  await sendEmail(contactEmail, `We got your claim for ${subject.name}`, [
    `Thanks. We've received your request to manage ${subject.name} on Turkish Events UK.`,
    "We check every claim by hand and may get in touch to confirm. We'll email you as soon as it's decided.",
    { link: "/my-listings", text: "See your listings" },
  ], "claim-received");
  void claim;
  revalidatePath("/my-listings");
  redirect("/my-listings?sent=1");
}

/** The member withdraws a waiting claim or gives up a listing they manage. */
export async function releaseClaimAction(claimId: number): Promise<void> {
  const me = await currentMember();
  if (!me) redirect("/sign-in");
  const claim = await claimById(claimId);
  if (!claim || claim.user_id !== me.id || (claim.status !== "approved" && claim.status !== "pending")) redirect("/my-listings");
  const status = claim.status === "approved" ? "released" : "withdrawn";
  await setClaimStatus(claimId, status);
  for (const e of (await editsByClaim(claimId)).filter((x) => x.status === "pending")) await setEditStatus(e.id, "superseded");
  await sendEmail(adminInbox(), `${status === "released" ? "Listing given up" : "Claim withdrawn"}: ${claim.subject_name}`, [
    `${me.email} ${status === "released" ? "gave up managing" : "withdrew their claim for"} ${claim.subject_name}.`,
  ], `claim-${status}`);
  revalidatePath("/my-listings");
  revalidatePath("/admin/queue");
  redirect("/my-listings");
}

/** An approved owner proposes changes. They wait for an admin; nothing goes live yet. */
export async function submitEditAction(claimId: number, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await currentMember();
  if (!me) return { status: "error", message: "Sign in to manage your listing." };
  const claim = await claimById(claimId);
  if (!claim || claim.user_id !== me.id || claim.status !== "approved") return { status: "error", message: "You don't have permission to edit this listing." };
  const subject = await getSubject(claim.subject_kind, claim.subject_id);
  if (!subject) return { status: "error", message: "That listing no longer exists." };

  const changes: Record<string, { from: string; to: string }> = {};
  for (const f of EDITABLE[claim.subject_kind]) {
    if (!fd.has(f.key)) continue;
    const c = cleanValue(f, String(fd.get(f.key) ?? ""));
    if (!c.ok) return { status: "error", message: c.message };
    const from = subject.values[f.key] ?? "";
    if (c.value !== from) changes[f.key] = { from, to: c.value };
  }
  if (!Object.keys(changes).length) return { status: "error", message: "Nothing has changed yet." };

  await createEdit({
    claim_id: claim.id, subject_kind: claim.subject_kind, subject_id: claim.subject_id, subject_name: subject.name,
    user_id: me.id, owner_email: me.email, changes,
  });
  const labels = Object.fromEntries(EDITABLE[claim.subject_kind].map((f) => [f.key, f.label]));
  await sendEmail(adminInbox(), `Change to approve: ${subject.name}`, [
    `${me.email} asked to change ${subject.name}. Nothing is live until you approve it.`,
    { list: Object.entries(changes).map(([k, v]) => [labels[k] ?? k, `${v.from || "(empty)"} → ${v.to || "(empty)"}`] as [string, string]) },
    { link: "/admin/queue", text: "Review in the moderation queue" },
  ], "edit-new");
  revalidatePath(`/my-listings/${claimId}`);
  revalidatePath("/admin/queue");
  return { status: "success", message: "Sent for review. We'll email you when it's live." };
}

// ---------- admin ----------
async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Not authorized.");
}

/** Approve or reject a waiting claim, or revoke an approved one. */
export async function moderateClaimAction(claimId: number, decision: "approved" | "rejected" | "revoked", fd: FormData): Promise<void> {
  await requireAdmin();
  const claim = await claimById(claimId);
  if (!claim) redirect("/admin/queue");
  const note = text(fd, "note").slice(0, 1000);
  if (decision === "approved") {
    const other = await approvedClaimFor(claim.subject_kind, claim.subject_id);
    if (other && other.id !== claim.id) redirect(`/admin/queue?error=${encodeURIComponent(`${claim.subject_name} already has an owner (claim #${other.id}). Revoke that first.`)}`);
  }
  await setClaimStatus(claimId, decision, note);
  if (decision === "revoked") for (const e of (await editsByClaim(claimId)).filter((x) => x.status === "pending")) await setEditStatus(e.id, "rejected", "Access removed");
  const to = claim.contact_email;
  if (decision === "approved") {
    await sendEmail(to, `You can now manage ${claim.subject_name}`, [
      `Your claim for ${claim.subject_name} on Turkish Events UK has been approved.`,
      "You can now suggest changes to its details. We check each change before it goes live.",
      ...(note ? [`Note from us: ${note}`] : []),
      { link: `/my-listings/${claimId}`, text: "Manage your listing" },
      "Sign in with the same email you used for the claim.",
    ], "claim-approved");
  } else {
    await sendEmail(to, decision === "rejected" ? `About your claim for ${claim.subject_name}` : `Your access to ${claim.subject_name}`, [
      decision === "rejected"
        ? `We couldn't confirm your claim for ${claim.subject_name}.`
        : `Your access to manage ${claim.subject_name} has been removed.`,
      ...(note ? [`Note from us: ${note}`] : []),
      "If you think this is a mistake, reply via Instagram @turkish.events.uk or send a new claim with more detail.",
    ], `claim-${decision}`);
  }
  revalidatePath("/admin/queue");
  revalidatePath("/my-listings");
  redirect(`/admin/queue?done=${encodeURIComponent(`${claim.subject_name}: ${CLAIM_STATUS_LABELS[decision]}`)}`);
}

/** Approve (publish) or reject an owner's change. */
export async function moderateEditAction(editId: number, decision: "approved" | "rejected", fd: FormData): Promise<void> {
  await requireAdmin();
  const edit = await editById(editId);
  if (!edit || edit.status !== "pending") redirect("/admin/queue");
  const note = text(fd, "note").slice(0, 1000);
  const claim = await claimById(edit.claim_id);
  if (decision === "approved") {
    if (!claim || claim.status !== "approved") redirect(`/admin/queue?error=${encodeURIComponent("The owner no longer has access, so this change can't be published.")}`);
    const values = await ownerValues(edit.subject_kind, edit.subject_id);
    for (const [k, v] of Object.entries(edit.changes)) values[k] = v.to;
    await saveOwnerValues(edit.subject_kind, edit.subject_id, values, edit.id);
    updateTag("teu"); // expire cached public reads so the change shows at once
  }
  await setEditStatus(editId, decision, note);
  const subject = await getSubject(edit.subject_kind, edit.subject_id);
  if (subject) revalidatePath(subject.path);
  revalidatePath("/");
  revalidatePath("/admin/queue");
  if (claim) revalidatePath(`/my-listings/${claim.id}`);
  await sendEmail(claim?.contact_email || edit.owner_email, decision === "approved" ? `Your changes to ${edit.subject_name} are live` : `About your changes to ${edit.subject_name}`, [
    decision === "approved"
      ? `We've checked and published your changes to ${edit.subject_name}.`
      : `We couldn't publish your latest changes to ${edit.subject_name}.`,
    ...(note ? [`Note from us: ${note}`] : []),
    ...(decision === "approved" && subject ? [{ link: subject.path, text: "See the listing" }] : [{ link: `/my-listings/${edit.claim_id}`, text: "Edit and send again" }]),
  ], `edit-${decision}`);
  redirect(`/admin/queue?done=${encodeURIComponent(`${edit.subject_name}: change ${decision}`)}`);
}
