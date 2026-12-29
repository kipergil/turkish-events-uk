"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/ownership-actions";
import type { EditableField } from "@/lib/ownership";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
const idle: ActionState = { status: "idle", message: "" };

function Status({ s }: { s: ActionState }) {
  if (s.status === "idle") return null;
  return <p className={`form-status ${s.status}`} role={s.status === "error" ? "alert" : "status"}>{s.message}</p>;
}

export function ClaimForm({ action, relationships, defaultEmail }: { action: Action; relationships: { value: string; label: string }[]; defaultEmail: string }) {
  const [state, run, pending] = useActionState(action, idle);
  return (
    <form action={run} className="acc-form">
      <fieldset>
        <legend>How are you connected to it?</legend>
        {relationships.map((r, i) => (
          <label className="radio" key={r.value}>
            <input type="radio" name="relationship" value={r.value} required defaultChecked={i === 0} /> {r.label}
          </label>
        ))}
      </fieldset>
      <label>Email we can reach you on
        <input type="email" name="contactEmail" required defaultValue={defaultEmail} autoComplete="email" maxLength={200} />
      </label>
      <label>Phone (optional)
        <input type="tel" name="contactPhone" autoComplete="tel" maxLength={30} />
      </label>
      <label>How can we confirm it&apos;s yours?
        <textarea name="evidence" required minLength={10} maxLength={1000} rows={5}
          placeholder="e.g. I'm the owner. You can call the restaurant on its listed number and ask for me, or check our Instagram @..." />
      </label>
      <p className="form-hint">Only our team sees this. We may get in touch to confirm before approving.</p>
      <Status s={state} />
      <button type="submit" className="origin-btn" disabled={pending}>{pending ? "Sending…" : "Send claim"}</button>
    </form>
  );
}

export function EditForm({ action, fields, values, pendingValues }: { action: Action; fields: EditableField[]; values: Record<string, string>; pendingValues?: Record<string, string> }) {
  const [state, run, pending] = useActionState(action, idle);
  return (
    <form action={run} className="acc-form">
      {fields.map((f) => {
        const v = pendingValues?.[f.key] ?? values[f.key] ?? "";
        const common = { name: f.key, defaultValue: v, maxLength: f.max, "aria-describedby": f.hint ? `${f.key}-hint` : undefined };
        return (
          <label key={f.key}>{f.label}
            {f.kind === "textarea" ? <textarea {...common} rows={6} />
              : <input {...common} type={f.kind === "url" || f.kind === "image" ? "url" : f.kind === "phone" ? "tel" : "text"}
                  inputMode={f.kind === "time" ? "numeric" : undefined} placeholder={f.kind === "time" ? "19:30" : undefined} required={f.key === "title"} />}
            {f.hint ? <span className="form-hint" id={`${f.key}-hint`}>{f.hint}</span> : null}
          </label>
        );
      })}
      <Status s={state} />
      <button type="submit" className="origin-btn" disabled={pending}>{pending ? "Sending…" : "Send changes for review"}</button>
    </form>
  );
}
