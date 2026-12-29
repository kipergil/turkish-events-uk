import type { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { upsertAppUser } from "@/lib/members";

/**
 * Optional: keeps teu_app_users in step with Clerk (members are also synced whenever they sign
 * in). In the Clerk Dashboard add a webhook to /api/webhooks/clerk for user.created, user.updated
 * and user.deleted, and set CLERK_WEBHOOK_SIGNING_SECRET in Vercel.
 */
export async function POST(request: NextRequest) {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) return new Response("Webhook not configured", { status: 404 });
  let event;
  try {
    event = await verifyWebhook(request, { signingSecret });
  } catch {
    return new Response("Webhook verification failed", { status: 400 });
  }
  try {
    if (event.type === "user.created" || event.type === "user.updated") {
      const d = event.data;
      const email = d.email_addresses.find((e) => e.id === d.primary_email_address_id)?.email_address ?? d.email_addresses[0]?.email_address ?? "";
      await upsertAppUser({ id: d.id, email, firstName: d.first_name ?? "", lastName: d.last_name ?? "" });
    }
    // user.deleted: nothing is removed. The mirror row and the member's claims stay for the record,
    // and a deleted Clerk account can't sign in to use them.
  } catch (e) {
    console.error("Clerk webhook sync failed", e);
    return new Response("Failed", { status: 500 });
  }
  return new Response("OK");
}
