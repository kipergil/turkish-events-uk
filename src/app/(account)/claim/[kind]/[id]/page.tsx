import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ClaimForm } from "@/components/account/forms";
import { currentMember } from "@/lib/members";
import { RELATIONSHIPS, claimPath, isSubjectKind, signInPath } from "@/lib/ownership";
import { submitClaimAction } from "@/lib/ownership-actions";
import { activeClaim, approvedClaimFor } from "@/lib/ownership-data";
import { getSubject } from "@/lib/subjects";

export const metadata: Metadata = { title: "Claim a listing", robots: { index: false, follow: false } };

export default async function ClaimPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id: raw } = await params;
  if (!isSubjectKind(kind)) notFound();
  const id = decodeURIComponent(raw);
  const subject = await getSubject(kind, id);
  if (!subject) notFound();
  const me = await currentMember();
  if (!me) redirect(signInPath(claimPath(kind, id)));
  if (await activeClaim(me.id, kind, id)) redirect("/my-listings");
  const taken = await approvedClaimFor(kind, id);
  const what = kind === "restaurant" ? "restaurant" : "event";

  return (
    <div className="acc-narrow">
      <p className="acc-crumb"><a href={subject.path}>{subject.name}</a> › Claim</p>
      <h1 className="prose-title">Claim {subject.name}</h1>
      {subject.ended ? (
        <p className="form-status error">This event has ended, so it can&apos;t be claimed.</p>
      ) : taken ? (
        <p className="form-status error">Someone already manages this {what}. If that&apos;s wrong, message us on Instagram @turkish.events.uk.</p>
      ) : (
        <>
          <p className="account-lede">
            Once we&apos;ve confirmed this {what} is yours, you can suggest changes to its details:
            {kind === "restaurant" ? " description, style, price range, website and phone." : " name, description, times, price, ticket link, poster and language."}
            {" "}We check every claim and every change by hand, so it can take a few days.
          </p>
          <ClaimForm action={submitClaimAction.bind(null, kind, id)} relationships={RELATIONSHIPS[kind]} defaultEmail={me.email} />
        </>
      )}
      <p className="acc-back">Not yours? <a href={subject.path}>Back to the listing</a></p>
    </div>
  );
}
