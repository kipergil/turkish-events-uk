import "server-only";
import { createItem } from "@directus/sdk";
import { directusLive } from "@/lib/directus";
import { SITE_URL } from "@/lib/site";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const adminInbox = () => (process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_EMAILS?.split(",")[0] || "").trim();

/** Queues an email; the Directus flow "Turkish Events UK — send outbox email" sends it. Never throws. */
export async function sendEmail(to: string, subject: string, paragraphs: (string | { link: string; text: string } | { list: [string, string][] })[], kind: string) {
  if (!to) return;
  const body = [
    ...paragraphs.map((p) =>
      typeof p === "string" ? `<p>${esc(p)}</p>`
      : "link" in p ? `<p><a href="${esc(p.link.startsWith("http") ? p.link : SITE_URL + p.link)}">${esc(p.text)}</a></p>`
      : `<ul>${p.list.map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v)}</li>`).join("")}</ul>`,
    ),
    `<p style="color:#666;font-size:13px">Turkish Events UK · ${esc(SITE_URL.replace(/^https?:\/\//, ""))}</p>`,
  ].join("\n");
  try {
    await directusLive.request(createItem("teu_email_outbox", { to, subject: subject.slice(0, 250), body, kind, created_at: new Date().toISOString() }));
  } catch (e) {
    console.error("email outbox write failed", kind, e);
  }
}
