/**
 * Idempotently creates the Directus Flow this site needs: one flow that mails
 * every new row of teu_email_outbox. The site composes each email (claims,
 * decisions, owner edits) and writes it to the outbox; Directus sends it with
 * the instance's own email transport. Skips the flow if one with the same name
 * exists, and never touches other apps' flows.
 *
 * Usage: DIRECTUS_URL=... DIRECTUS_TOKEN=<admin> pnpm directus:apply-flows
 */
import { createDirectus, createFlow, createOperation, readFlows, rest, staticToken, updateFlow } from "@directus/sdk";

const url = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const token = process.env.DIRECTUS_TOKEN;
if (!token) throw new Error("DIRECTUS_TOKEN (an admin token) must be set.");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const directus = createDirectus<any>(url).with(rest()).with(staticToken(token));

const NAME = "Turkish Events UK — send outbox email";

async function main() {
  const existing = await directus.request(readFlows({ filter: { name: { _eq: NAME } }, fields: ["id"] }));
  if (existing.length) {
    console.log(`= "${NAME}" already exists, skipping`);
    return;
  }
  const flow = await directus.request(
    createFlow({
      name: NAME,
      icon: "outgoing_mail",
      description: "Mails each new teu_email_outbox row (claim, decision and owner-edit notifications from the Turkish Events UK site).",
      status: "active",
      trigger: "event",
      accountability: "all",
      options: { type: "action", scope: ["items.create"], collections: ["teu_email_outbox"] },
    }),
  );
  const mail = await directus.request(
    createOperation({
      name: "Send the email",
      key: "send_outbox_email",
      type: "mail",
      position_x: 19,
      position_y: 1,
      flow: flow.id,
      options: {
        to: ["{{$trigger.payload.to}}"],
        subject: "{{$trigger.payload.subject}}",
        type: "wysiwyg",
        body: "{{$trigger.payload.body}}",
      },
    }),
  );
  await directus.request(updateFlow(flow.id, { operation: mail.id }));
  console.log(`+ created "${NAME}"`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
