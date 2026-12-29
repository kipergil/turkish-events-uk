import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { CLAIM_STATUS_LABELS, claimPath, signInPath, type ClaimStatus } from "@/lib/ownership";
import { releaseClaimAction } from "@/lib/ownership-actions";
import { claimsByUser } from "@/lib/ownership-data";
import { getSubject } from "@/lib/subjects";

export const metadata: Metadata = { title: "My listings", robots: { index: false, follow: false } };

const NOTE: Record<ClaimStatus, string> = {
  pending: "We're checking this by hand and may get in touch to confirm. Nothing more to do for now.",
  approved: "You can suggest changes to this listing. We check each one before it goes live.",
  rejected: "We couldn't confirm this claim. If that's a mistake, send it again with more detail.",
  revoked: "Your access to this listing was removed.",
  released: "You gave this listing up. You can claim it again if you change your mind.",
  withdrawn: "You withdrew this claim before it was reviewed.",
};
const AGAIN = new Set<ClaimStatus>(["rejected", "released", "withdrawn"]);

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const me = await currentMember();
  if (!me) redirect(signInPath("/my-listings"));
  const [claims, admin, { sent }] = await Promise.all([claimsByUser(me.id), isAdmin(), searchParams]);
  const live = new Set(claims.filter((c) => c.status === "approved" || c.status === "pending").map((c) => `${c.subject_kind}:${c.subject_id}`));
  const subjects = await Promise.all(claims.map((c) => getSubject(c.subject_kind, c.subject_id)));

  return (
    <div>
      <h1 className="prose-title">My listings</h1>
      {admin ? <p className="acc-admin-link"><a className="act" href="/admin/queue">Moderation queue</a></p> : null}
      {sent ? <p className="form-status success" role="status">Thanks, your claim is in. We&apos;ve emailed you a copy and will let you know once it&apos;s decided.</p> : null}
      {!claims.length ? (
        <div className="acc-empty">
          <p><strong>You don&apos;t manage any listings yet.</strong></p>
          <p>Open your restaurant or event on Turkish Events UK and choose <em>Claim this listing</em> at the bottom of the page.</p>
          <p><a href="/restaurants">Find your restaurant</a> · <a href="/">Find your event</a></p>
        </div>
      ) : (
        <ul className="acc-list">
          {claims.map((c, i) => {
            const s = subjects[i];
            const key = `${c.subject_kind}:${c.subject_id}`;
            return (
              <li key={c.id} className={`acc-item st-${c.status}`}>
                <div className="acc-item-head">
                  <span className="acc-kind">{c.subject_kind === "restaurant" ? "Restaurant" : "Event"}</span>
                  <span className={`acc-badge st-${c.status}`}>{CLAIM_STATUS_LABELS[c.status]}</span>
                </div>
                <h2>{s ? <a href={s.path}>{s.name}</a> : c.subject_name}</h2>
                <p>{NOTE[c.status]}</p>
                {c.admin_note && c.status !== "approved" ? <p className="acc-note">Note from us: {c.admin_note}</p> : null}
                <div className="acc-actions">
                  {c.status === "approved" ? <a className="origin-btn" href={`/my-listings/${c.id}`}>Edit details</a> : null}
                  {c.status === "approved" || c.status === "pending" ? (
                    <form action={releaseClaimAction.bind(null, c.id)}>
                      <button type="submit" className="act">{c.status === "approved" ? "Give up this listing" : "Withdraw claim"}</button>
                    </form>
                  ) : null}
                  {AGAIN.has(c.status) && !live.has(key) && s ? <a className="act" href={claimPath(c.subject_kind, c.subject_id)}>Claim again</a> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
