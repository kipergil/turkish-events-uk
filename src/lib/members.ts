import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { createItem, readItem, updateItem } from "@directus/sdk";
import { directusLive } from "@/lib/directus";

export interface Member { id: string; email: string; firstName: string; lastName: string }

/** Mirrors a Clerk user into teu_app_users (create or update). Used by the webhook and on sign-in. */
export async function upsertAppUser(m: Member) {
  const stamp = new Date().toISOString();
  const exists = await directusLive.request(readItem("teu_app_users", m.id, { fields: ["id"] })).then(() => true).catch(() => false);
  const data = { email: m.email, first_name: m.firstName || null, last_name: m.lastName || null, updated_at: stamp };
  if (exists) await directusLive.request(updateItem("teu_app_users", m.id, data));
  else await directusLive.request(createItem("teu_app_users", { id: m.id, ...data, created_at: stamp }));
}

/** The signed-in member, mirrored into Directus so claims can point at them. Null when signed out. */
export async function currentMember(): Promise<Member | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const u = await currentUser();
  if (!u) return null;
  const m: Member = {
    id: u.id,
    email: u.primaryEmailAddress?.emailAddress ?? u.emailAddresses[0]?.emailAddress ?? "",
    firstName: u.firstName ?? "",
    lastName: u.lastName ?? "",
  };
  await upsertAppUser(m).catch((e) => console.error("app user sync failed", e));
  return m;
}

const adminEmails = () => (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

/** True if the signed-in member's verified email is on the ADMIN_EMAILS allowlist. */
export async function isAdmin(): Promise<boolean> {
  const list = adminEmails();
  if (!list.length) return false;
  const u = await currentUser();
  return Boolean(u?.emailAddresses.some((a) => a.verification?.status === "verified" && list.includes(a.emailAddress.toLowerCase())));
}
