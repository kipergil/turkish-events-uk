import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EditForm } from "@/components/account/forms";
import { currentMember } from "@/lib/members";
import { EDITABLE, EDIT_STATUS_LABELS, signInPath } from "@/lib/ownership";
import { submitEditAction } from "@/lib/ownership-actions";
import { claimById, editsByClaim } from "@/lib/ownership-data";
import { getSubject } from "@/lib/subjects";

export const metadata: Metadata = { title: "Edit your listing", robots: { index: false, follow: false } };

export default async function EditListingPage({ params }: { params: Promise<{ claimId: string }> }) {
  const { claimId: raw } = await params;
  const claimId = Number(raw);
  const me = await currentMember();
  if (!me) redirect(signInPath(`/my-listings/${raw}`));
  const claim = await claimById(claimId);
  if (!claim || claim.user_id !== me.id) notFound();
  if (claim.status !== "approved") redirect("/my-listings");
  const [subject, edits] = await Promise.all([getSubject(claim.subject_kind, claim.subject_id), editsByClaim(claim.id)]);
  if (!subject) notFound();
  const fields = EDITABLE[claim.subject_kind];
  const waiting = edits.find((e) => e.status === "pending");
  const pendingValues = waiting ? Object.fromEntries(Object.entries(waiting.changes).map(([k, v]) => [k, v.to])) : undefined;
  const labels = Object.fromEntries(fields.map((f) => [f.key, f.label]));

  return (
    <div className="acc-narrow">
      <p className="acc-crumb"><a href="/my-listings">My listings</a> › {subject.name}</p>
      <h1 className="prose-title">Edit {subject.name}</h1>
      <p className="account-lede">
        Change what&apos;s wrong or missing and send it to us. We check each change by hand and email you when it&apos;s live; until then the listing stays as it is.
        {claim.subject_kind === "event" ? " To change the date or venue, message us on Instagram @turkish.events.uk." : ""}
        {" "}<a href={subject.path}>See the public page</a>
      </p>
      {waiting ? (
        <p className="form-status info" role="status">Your changes from {new Date(waiting.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })} are waiting for review. The form shows them; sending again replaces them.</p>
      ) : null}
      <EditForm action={submitEditAction.bind(null, claim.id)} fields={fields} values={subject.values} pendingValues={pendingValues} />
      {edits.length ? (
        <section className="acc-history">
          <h2>Your changes</h2>
          <ul>
            {edits.map((e) => (
              <li key={e.id}>
                <span className={`acc-badge st-${e.status}`}>{EDIT_STATUS_LABELS[e.status]}</span>{" "}
                {new Date(e.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}:{" "}
                {Object.keys(e.changes).map((k) => labels[k] ?? k).join(", ")}
                {e.admin_note ? <span className="acc-note"> · Note from us: {e.admin_note}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
