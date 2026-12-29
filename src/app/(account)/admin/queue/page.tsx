import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { EDITABLE, RELATIONSHIPS, signInPath } from "@/lib/ownership";
import { moderateClaimAction, moderateEditAction } from "@/lib/ownership-actions";
import { appUserEmail, claimsByStatus, pendingEdits } from "@/lib/ownership-data";
import { getSubject } from "@/lib/subjects";

export const metadata: Metadata = { title: "Moderation queue", robots: { index: false, follow: false } };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const safeHref = (u: string) => { try { return ["http:", "https:"].includes(new URL(u).protocol) ? u : null; } catch { return null; } };

function Decide({ action, buttons }: { action: (d: string, fd: FormData) => Promise<void>; buttons: { d: string; label: string; primary?: boolean }[] }) {
  return (
    <form className="mod-form">
      <label>Note to the member (optional)<textarea name="note" rows={2} maxLength={1000} /></label>
      <div className="acc-actions">
        {buttons.map((b) => (
          <button key={b.d} type="submit" formAction={action.bind(null, b.d)} className={b.primary ? "origin-btn" : "act"}>{b.label}</button>
        ))}
      </div>
    </form>
  );
}

export default async function AdminQueuePage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const me = await currentMember();
  if (!me) redirect(signInPath("/admin/queue"));
  if (!(await isAdmin())) notFound();
  const [{ done, error }, claims, owners, edits] = await Promise.all([searchParams, claimsByStatus(["pending"]), claimsByStatus(["approved"]), pendingEdits()]);
  const accountEmails = await Promise.all(claims.map((c) => appUserEmail(c.user_id)));
  const editSubjects = await Promise.all(edits.map((e) => getSubject(e.subject_kind, e.subject_id)));
  const claimSubjects = await Promise.all(claims.map((c) => getSubject(c.subject_kind, c.subject_id)));

  return (
    <div>
      <h1 className="prose-title">Moderation queue</h1>
      {done ? <p className="form-status success" role="status">Done: {done}</p> : null}
      {error ? <p className="form-status error" role="alert">{error}</p> : null}

      <section className="mod-sec">
        <h2>Claims waiting ({claims.length})</h2>
        {!claims.length ? <p className="acc-empty-line">No claims waiting.</p> : claims.map((c, i) => (
          <article key={c.id} className="acc-item">
            <div className="acc-item-head"><span className="acc-kind">{c.subject_kind} · #{c.id}</span><span>{when(c.created_at)}</span></div>
            <h3>{claimSubjects[i] ? <a href={claimSubjects[i]!.path} target="_blank" rel="noopener">{c.subject_name}</a> : c.subject_name}</h3>
            <dl className="mod-facts">
              <div><dt>Relationship</dt><dd>{RELATIONSHIPS[c.subject_kind].find((r) => r.value === c.relationship)?.label ?? c.relationship}</dd></div>
              <div><dt>Account</dt><dd>{accountEmails[i] ?? c.user_id}</dd></div>
              <div><dt>Contact</dt><dd>{c.contact_email}{c.contact_phone ? ` · ${c.contact_phone}` : ""}</dd></div>
              <div><dt>How to confirm</dt><dd className="pre">{c.evidence}</dd></div>
            </dl>
            <Decide action={moderateClaimAction.bind(null, c.id) as never} buttons={[{ d: "approved", label: "Approve", primary: true }, { d: "rejected", label: "Reject" }]} />
          </article>
        ))}
      </section>

      <section className="mod-sec">
        <h2>Changes waiting ({edits.length})</h2>
        {!edits.length ? <p className="acc-empty-line">No changes waiting.</p> : edits.map((e, i) => {
          const labels = Object.fromEntries(EDITABLE[e.subject_kind].map((f) => [f.key, f]));
          return (
            <article key={e.id} className="acc-item">
              <div className="acc-item-head"><span className="acc-kind">{e.subject_kind} · change #{e.id}</span><span>{when(e.created_at)} · {e.owner_email}</span></div>
              <h3>{editSubjects[i] ? <a href={editSubjects[i]!.path} target="_blank" rel="noopener">{e.subject_name}</a> : e.subject_name}</h3>
              <table className="diff">
                <thead><tr><th>Field</th><th>Now</th><th>Proposed</th></tr></thead>
                <tbody>
                  {Object.entries(e.changes).map(([k, v]) => {
                    const f = labels[k];
                    const link = f && (f.kind === "url" || f.kind === "image") ? safeHref(v.to) : null;
                    return (
                      <tr key={k}>
                        <th scope="row">{f?.label ?? k}</th>
                        <td className="pre old">{v.from || <em>empty</em>}</td>
                        <td className="pre new">{v.to ? (link ? <a href={link} target="_blank" rel="noopener nofollow">{v.to}</a> : v.to) : <em>empty</em>}
                          {f?.kind === "image" && link ? <img src={link} alt="" className="diff-img" referrerPolicy="no-referrer" /> : null}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Decide action={moderateEditAction.bind(null, e.id) as never} buttons={[{ d: "approved", label: "Approve and publish", primary: true }, { d: "rejected", label: "Reject" }]} />
            </article>
          );
        })}
      </section>

      <section className="mod-sec">
        <h2>Current owners ({owners.length})</h2>
        {!owners.length ? <p className="acc-empty-line">Nobody manages a listing yet.</p> : (
          <ul className="acc-list compact">
            {owners.map((c) => (
              <li key={c.id} className="acc-item">
                <div className="acc-item-head"><span className="acc-kind">{c.subject_kind} · #{c.id}</span><span>since {when(c.reviewed_at)}</span></div>
                <h3>{c.subject_name}</h3>
                <p>{c.contact_email}</p>
                <Decide action={moderateClaimAction.bind(null, c.id) as never} buttons={[{ d: "revoked", label: "Remove access" }]} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
