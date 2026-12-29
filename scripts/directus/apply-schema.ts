/**
 * Idempotently creates every Directus collection this site needs, all nested
 * under the "turkish_events_uk" folder so they stay apart from the other apps
 * on this shared instance, plus two scoped service accounts:
 *
 *   - "Turkish Events UK Site"    read-only, used by the Next.js site (Vercel)
 *   - "Turkish Events UK Service" read/write, used by the scheduled jobs
 *
 * Safe to re-run: creates what's missing, updates field `meta` on what exists,
 * never changes column types or data, and never touches other collections.
 * Tokens for the service users are only set when SET_SERVICE_TOKENS_FILE is
 * given (they are written to that file, never printed).
 *
 * Usage: DIRECTUS_URL=... DIRECTUS_TOKEN=<admin> pnpm directus:apply-schema
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import {
  createCollection,
  createDirectus,
  createField,
  createPermission,
  createPolicy,
  createRole,
  createUser,
  readCollections,
  readFieldsByCollection,
  readPermissions,
  readPolicies,
  readRoles,
  readUsers,
  rest,
  staticToken,
  updateCollection,
  updateField,
  updateUser,
} from "@directus/sdk";
import type { DirectusField, NestedPartial } from "@directus/sdk";

const GROUP = "turkish_events_uk";
const GROUP_NOTE = "Turkish Events UK: events feed, venues, Instagram log and site pages";

const url = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const token = process.env.DIRECTUS_TOKEN;
if (!token) throw new Error("DIRECTUS_TOKEN (an admin token) must be set.");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const directus = createDirectus<any>(url).with(rest()).with(staticToken(token));

type FieldDef = NestedPartial<DirectusField>;
type Choice = { text: string; value: string };
interface Opts {
  required?: boolean;
  note?: string;
  choices?: Choice[];
  tags?: boolean;
  unique?: boolean;
  default?: unknown;
  special?: string[];
  hidden?: boolean;
  readonly?: boolean;
  width?: "half" | "full";
}

function field(name: string, type: string, o: Opts = {}): FieldDef {
  let iface = "input";
  const options: Record<string, unknown> = {};
  if (o.choices) {
    iface = "select-dropdown";
    options.choices = o.choices;
  } else if (o.tags) iface = "tags";
  else if (type === "text") iface = "input-multiline";
  else if (type === "boolean") iface = "boolean";
  else if (type === "date" || type === "timestamp") iface = "datetime";
  else if (type === "json") iface = "input-code";
  return {
    field: name,
    type,
    meta: {
      note: o.note ?? null,
      required: o.required ?? false,
      interface: iface,
      ...(Object.keys(options).length ? { options } : {}),
      ...(o.special ? { special: o.special } : {}),
      hidden: o.hidden ?? false,
      readonly: o.readonly ?? false,
      width: o.width ?? "full",
    },
    schema: {
      is_nullable: !o.required,
      ...(o.unique ? { is_unique: true } : {}),
      ...(o.default !== undefined ? { default_value: o.default } : {}),
    },
  };
}

const stringPk = (name: string, note: string): FieldDef => ({
  field: name,
  type: "string",
  meta: { interface: "input", note, readonly: false },
  schema: { is_primary_key: true, has_auto_increment: false, is_nullable: false },
});
const intPk = (): FieldDef => ({
  field: "id",
  type: "integer",
  meta: { interface: "input", readonly: true, hidden: true },
  schema: { is_primary_key: true, has_auto_increment: true },
});
const updatedAt = (): FieldDef => field("date_updated", "timestamp", { special: ["date-updated"], readonly: true, hidden: true });

const choices = (...v: string[]): Choice[] => v.map((x) => ({ text: x[0]!.toUpperCase() + x.slice(1), value: x }));
const CATEGORIES = [
  "Music", "Party", "Talk", "Workshop", "Exhibition", "Film", "Theatre & comedy", "Festival", "Sport",
  "Faith & spiritual", "Official & embassy", "Business", "Food & drink", "Community", "Tour", "Culture",
].map((c) => ({ text: c, value: c }));

// Fields every event-shaped collection shares (the feed and the hand-curated input).
const eventFields = (): FieldDef[] => [
  field("title", "string", { required: true }),
  field("start", "date", { note: "First day (YYYY-MM-DD)", width: "half" }),
  field("end", "date", { note: "Last day; same as start for one-day events", width: "half" }),
  field("time", "string", { note: "Start time, HH:MM (London)", width: "half" }),
  field("end_time", "string", { note: "End time, HH:MM", width: "half" }),
  field("venue", "string", { width: "half" }),
  field("area", "string", { width: "half" }),
  field("address", "string", { note: "Street and postcode" }),
  field("online", "boolean", { default: false, width: "half" }),
  field("category", "string", { choices: CATEGORIES, width: "half" }),
  field("summary", "text"),
  field("url", "text", { note: "Organiser or ticket page" }),
  field("image", "text", { note: "https image URL" }),
  field("source", "string", { width: "half" }),
  field("lat", "float", { width: "half" }),
  field("lng", "float", { width: "half" }),
  field("recurring", "boolean", { default: false, note: "Bookable any day (tours); shown for a rolling 30 days", width: "half" }),
  field("schedule", "string", { note: "For recurring listings, e.g. 'Daily, 10:00 and 14:00'", width: "half" }),
  field("duration", "string", { width: "half" }),
  field("price", "string", { width: "half" }),
  field("language", "string", { width: "half" }),
];

interface CollectionDef {
  collection: string;
  note: string;
  icon: string;
  singleton?: boolean;
  archive?: { field: string; value: string; unarchive: string };
  sort?: string;
  template?: string;
  fields: FieldDef[];
}

const COLLECTIONS: CollectionDef[] = [
  {
    collection: "teu_events",
    note: "The published feed: every event the site has ever listed. Past events are archived, never deleted, so their pages and sitemap entries stay. Written by the daily job; edit teu_curated_events for hand-kept events.",
    icon: "event",
    archive: { field: "status", value: "archived", unarchive: "published" },
    template: "{{title}} · {{start}}",
    fields: [
      stringPk("id", "Stable id from the source, e.g. eb-123…, lkk-…, fx-…, or the curated id"),
      field("status", "string", {
        required: true,
        default: "published",
        choices: [
          { text: "Published (listed)", value: "published" },
          { text: "Archived (ended: page kept, not listed)", value: "archived" },
          { text: "Hidden (page and listing off)", value: "hidden" },
        ],
        width: "half",
      }),
      field("slug", "string", { unique: true, note: "URL: /events/<slug>. Set once, never changed.", width: "half" }),
      ...eventFields(),
      field("origin", "string", { choices: choices("eventbrite", "fixtures", "londrakultur", "curated"), width: "half" }),
      field("first_seen", "date", { width: "half", readonly: true }),
      field("last_seen", "date", { width: "half", readonly: true, note: "Last day a source still listed it" }),
      field("archived_at", "timestamp", { width: "half", readonly: true }),
      updatedAt(),
    ],
  },
  {
    collection: "teu_curated_events",
    note: "Hand-curated events from sources the scraper can't read (REFRESH.md step 2). The daily job merges these into teu_events; hand-checked details win over scraped duplicates.",
    icon: "edit_calendar",
    archive: { field: "status", value: "draft", unarchive: "published" },
    template: "{{title}} · {{start}}",
    fields: [
      stringPk("id", "Short unique id, e.g. yee-listening-club-2026-12-20"),
      field("status", "string", { required: true, default: "published", choices: choices("published", "draft"), width: "half" }),
      field("checked", "date", { note: "Recurring listings: date last re-checked. Dropped after 90 days without a check.", width: "half" }),
      ...eventFields(),
      field("note", "text", { note: "Internal note, not shown on the site" }),
      updatedAt(),
    ],
  },
  {
    collection: "teu_exclusions",
    note: "Scraped events judged not Turkish enough: an event id (eb-…) or its URL. The daily job skips these.",
    icon: "block",
    template: "{{value}}",
    fields: [stringPk("value", "Event id or URL"), field("note", "text"), updatedAt()],
  },
  {
    collection: "teu_category_overrides",
    note: "Fixes categories the automatic rules get wrong. First matching rule (by sort) wins.",
    icon: "label",
    sort: "sort",
    template: "{{title_pattern}}{{match_id}} → {{category}}",
    fields: [
      intPk(),
      field("sort", "integer", { hidden: true }),
      field("match_id", "string", { note: "Exact event id", width: "half" }),
      field("title_pattern", "string", { note: "Case-insensitive regular expression on the title", width: "half" }),
      field("category", "string", { required: true, choices: CATEGORIES }),
      field("note", "text"),
    ],
  },
  {
    collection: "teu_image_cache",
    note: "Share images looked up from event pages that had none, so pages aren't fetched every day.",
    icon: "image",
    template: "{{url}}",
    fields: [
      intPk(),
      field("url", "text", { required: true }),
      field("image", "text"),
      field("checked", "date"),
    ],
  },
  {
    collection: "teu_restaurants",
    note: "Turkish restaurants in London (RESTAURANTS.md). Shown on /restaurants, the map, event pages and the advent calendar.",
    icon: "restaurant",
    archive: { field: "status", value: "archived", unarchive: "published" },
    template: "{{name}} · {{area}}",
    fields: [
      stringPk("id", "Slug, e.g. wood-oven-barking"),
      field("status", "string", { required: true, default: "published", choices: choices("published", "archived"), width: "half" }),
      field("name", "string", { required: true, width: "half" }),
      field("address", "string"),
      field("area", "string", { width: "half" }),
      field("borough", "string", { width: "half" }),
      field("postcode", "string", { width: "half" }),
      field("phone", "string", { width: "half" }),
      field("lat", "float", { width: "half" }),
      field("lng", "float", { width: "half" }),
      field("website", "text"),
      field("website_type", "string", { width: "half" }),
      field("google_maps_url", "text"),
      field("google_maps_url_type", "string", { width: "half" }),
      field("style", "string", { width: "half" }),
      field("restaurant_group", "string", { width: "half", note: "Chain or group, if any" }),
      field("established", "integer", { width: "half" }),
      field("google_rating", "float", { width: "half" }),
      field("google_reviews", "integer", { width: "half" }),
      field("price", "string", { choices: ["£", "££", "£££", "££££"].map((v) => ({ text: v, value: v })), width: "half" }),
      field("accolades", "json", { tags: true }),
      field("note", "text"),
      field("sources", "json", { tags: true }),
      field("last_verified", "date", { width: "half" }),
      updatedAt(),
    ],
  },
  {
    collection: "teu_instagram_posts",
    note: "Events already posted to @turkish.events.uk, so none is posted twice. Written by the Instagram workflow.",
    icon: "photo_camera",
    template: "{{event_id}}",
    fields: [
      stringPk("event_id", "teu_events id"),
      field("design", "string", { width: "half" }),
      field("slides", "integer", { width: "half" }),
      field("posted_at", "timestamp", { width: "half" }),
      field("media_id", "string", { width: "half" }),
      field("permalink", "text"),
      field("location", "string", { note: "'refused' when Instagram rejected the location tag" }),
    ],
  },
  {
    collection: "teu_pages",
    note: "Editable site pages (About). The body is HTML.",
    icon: "article",
    archive: { field: "status", value: "draft", unarchive: "published" },
    template: "{{title}}",
    fields: [
      stringPk("slug", "URL path, e.g. about"),
      field("status", "string", { required: true, default: "published", choices: choices("published", "draft"), width: "half" }),
      field("title", "string", { required: true, width: "half" }),
      field("description", "text", { note: "Meta description for search results (about 150 characters)" }),
      { ...field("body", "text"), meta: { interface: "input-rich-text-html", note: "Page content" } },
      updatedAt(),
    ],
  },
  {
    collection: "teu_sponsorships",
    note: "Sponsored and community slots on the site (sponsorship formats 1, 7 and 12). One row per slot; the site shows it between starts_on and ends_on while status is active.",
    icon: "campaign",
    archive: { field: "status", value: "draft", unarchive: "active" },
    template: "{{format}}: {{event_id}}",
    fields: [
      intPk(),
      field("status", "string", { required: true, default: "active", choices: choices("active", "draft"), width: "half" }),
      field("format", "string", {
        required: true, default: "featured", width: "half",
        choices: [
          { text: "Featured event (paid, labelled Sponsored)", value: "featured" },
          { text: "Community pick (free)", value: "community" },
          { text: "Don't miss card on the home page", value: "dontmiss" },
          { text: "Restaurant before the event", value: "restaurant" },
          { text: "Gold pin on the maps", value: "pin" },
        ],
      }),
      field("event_id", "string", { note: "teu_events id, e.g. eb-123 or a curated id (featured, community, dontmiss)" }),
      field("restaurant_id", "string", { note: "teu_restaurants id (restaurant; or pin, to pin a listed restaurant)" }),
      field("pin_name", "string", { note: "Pin for a place that isn't a listed restaurant, e.g. a market or bakery", width: "half" }),
      field("pin_kind", "string", { note: "Shown under the name, e.g. Turkish market", width: "half" }),
      field("pin_lat", "float", { width: "half" }),
      field("pin_lng", "float", { width: "half" }),
      field("pin_address", "string"),
      field("pin_url", "string", { note: "The place's own website (https)" }),
      field("starts_on", "date", { note: "First day shown (empty: from now)", width: "half" }),
      field("ends_on", "date", { note: "Last day shown (empty: until the event ends)", width: "half" }),
      field("offer", "string", { note: "Reader offer shown with the code, e.g. 15% off early-bird tickets (featured only)" }),
      field("promo_code", "string", { width: "half", note: "Discount code readers copy" }),
      field("offer_until", "date", { width: "half", note: "Last day the code works" }),
      field("sponsor", "string", { note: "Who paid; internal, never shown" }),
      field("note", "text", { note: "Internal notes; never shown" }),
      updatedAt(),
    ],
  },
  {
    collection: "teu_event_extras",
    note: "Organiser-supplied extras for an event page (sponsorship format 4): video, programme, FAQ, more pictures. Shown while status is active.",
    icon: "auto_awesome",
    archive: { field: "status", value: "draft", unarchive: "active" },
    template: "{{event_id}}",
    fields: [
      stringPk("event_id", "teu_events id"),
      field("status", "string", { required: true, default: "active", choices: choices("active", "draft"), width: "half" }),
      field("paid", "boolean", { default: false, width: "half", note: "Paid enrichment: adds 'prepared with the organiser' to the page" }),
      field("intro", "text", { note: "Longer description from the organiser (plain text; blank lines start new paragraphs)" }),
      field("video_url", "string", { note: "YouTube or Vimeo link" }),
      field("lineup", "text", { note: "Programme, one line each, e.g. 19:30 Doors open" }),
      { ...field("faq", "json"), meta: { interface: "list", note: "Questions and answers", options: { fields: [
        { field: "q", name: "Question", type: "string", meta: { interface: "input", width: "full" } },
        { field: "a", name: "Answer", type: "text", meta: { interface: "input-multiline", width: "full" } },
      ] } } },
      field("gallery", "json", { tags: true, note: "Extra picture links (https), up to 6" }),
      field("age_limit", "string", { width: "half", note: "e.g. 18+" }),
      field("accessibility", "string", { width: "half", note: "e.g. Step-free access, accessible toilets" }),
      field("note", "text", { note: "Internal notes; never shown" }),
      updatedAt(),
    ],
  },
  {
    collection: "teu_app_users",
    note: "Members who signed in with Clerk (the site's own accounts, separate from Directus users). Kept in sync by /api/webhooks/clerk and on sign-in.",
    icon: "group",
    template: "{{email}}",
    fields: [
      stringPk("id", "Clerk user id (user_...)"),
      field("email", "string", { required: true }),
      field("first_name", "string", { width: "half" }),
      field("last_name", "string", { width: "half" }),
      field("created_at", "timestamp", { readonly: true, width: "half" }),
      field("updated_at", "timestamp", { readonly: true, width: "half" }),
    ],
  },
  {
    collection: "teu_ownership_claims",
    note: "Members asking to manage a restaurant or event. Moderated at /admin/queue on the site.",
    icon: "verified_user",
    template: "{{subject_name}} ({{status}})",
    fields: [
      intPk(),
      field("status", "string", {
        required: true, default: "pending", width: "half",
        choices: choices("pending", "approved", "rejected", "revoked", "released", "withdrawn"),
      }),
      field("subject_kind", "string", { required: true, width: "half", choices: choices("restaurant", "event") }),
      field("subject_id", "string", { required: true, width: "half" }),
      field("subject_name", "string", { width: "half" }),
      field("user_id", "string", { required: true, note: "teu_app_users id" }),
      field("relationship", "string", { width: "half" }),
      field("contact_email", "string", { width: "half" }),
      field("contact_phone", "string", { width: "half" }),
      field("evidence", "text", { note: "How we can confirm it's theirs" }),
      field("admin_note", "text", { note: "Shown to the member with the decision" }),
      field("created_at", "timestamp", { readonly: true, width: "half" }),
      field("reviewed_at", "timestamp", { readonly: true, width: "half" }),
      field("released_at", "timestamp", { readonly: true, width: "half" }),
    ],
  },
  {
    collection: "teu_owner_edits",
    note: "Changes an approved owner asked for. Nothing goes live until an admin approves it at /admin/queue.",
    icon: "edit_note",
    template: "{{subject_name}} ({{status}})",
    fields: [
      intPk(),
      field("status", "string", { required: true, default: "pending", width: "half", choices: choices("pending", "approved", "rejected", "superseded") }),
      field("claim_id", "integer", { width: "half" }),
      field("subject_kind", "string", { width: "half", choices: choices("restaurant", "event") }),
      field("subject_id", "string", { width: "half" }),
      field("subject_name", "string"),
      field("user_id", "string", { width: "half" }),
      field("owner_email", "string", { width: "half" }),
      field("changes", "json", { note: "{ field: { from, to } }" }),
      field("admin_note", "text"),
      field("created_at", "timestamp", { readonly: true, width: "half" }),
      field("reviewed_at", "timestamp", { readonly: true, width: "half" }),
    ],
  },
  {
    collection: "teu_owner_content",
    note: "Approved owner changes, laid over the scraped record when the site reads it, so the daily refresh never overwrites them.",
    icon: "layers",
    template: "{{id}}",
    fields: [
      stringPk("id", "kind:id, e.g. restaurant:kibele-fitzrovia or event:eb-123"),
      field("subject_kind", "string", { width: "half", choices: choices("restaurant", "event") }),
      field("subject_id", "string", { width: "half" }),
      field("values", "json", { note: "Field values that replace the scraped ones" }),
      field("last_edit", "integer", { width: "half", note: "teu_owner_edits id" }),
      updatedAt(),
    ],
  },
  {
    collection: "teu_email_outbox",
    note: "Emails the site asks Directus to send (claim and edit notifications). The 'Turkish Events UK — send outbox email' flow mails each new row.",
    icon: "outgoing_mail",
    template: "{{subject}}",
    fields: [
      intPk(),
      field("to", "string", { required: true }),
      field("subject", "string", { required: true }),
      { ...field("body", "text"), meta: { interface: "input-rich-text-html", note: "HTML body" } },
      field("kind", "string", { width: "half" }),
      field("created_at", "timestamp", { readonly: true, width: "half" }),
    ],
  },
  {
    collection: "teu_settings",
    note: "One row of site-wide values written by the jobs.",
    icon: "settings",
    singleton: true,
    fields: [
      intPk(),
      field("feed_updated", "timestamp", { note: "When the daily job last refreshed the feed" }),
      field("feed_count", "integer"),
      field("restaurants_updated", "timestamp"),
      field("restaurants_criteria", "text", { note: "Shown on the restaurants page" }),
    ],
  },
];

async function ensureCollections() {
  const existing = new Map((await directus.request(readCollections())).map((c: { collection: string }) => [c.collection, c]));
  if (!existing.has(GROUP)) {
    await directus.request(createCollection({ collection: GROUP, meta: { note: GROUP_NOTE, icon: "festival", collapse: "open" }, schema: null } as never));
    console.log(`created folder ${GROUP}`);
  }
  for (const [i, def] of COLLECTIONS.entries()) {
    const meta = {
      group: GROUP,
      sort: i + 1,
      note: def.note,
      icon: def.icon,
      singleton: def.singleton ?? false,
      display_template: def.template ?? null,
      sort_field: def.sort ?? null,
      archive_field: def.archive?.field ?? null,
      archive_value: def.archive?.value ?? null,
      unarchive_value: def.archive?.unarchive ?? null,
      archive_app_filter: Boolean(def.archive),
    };
    if (!existing.has(def.collection)) {
      await directus.request(createCollection({ collection: def.collection, meta, schema: {}, fields: def.fields } as never));
      console.log(`created ${def.collection}`);
      continue;
    }
    await directus.request(updateCollection(def.collection, { meta } as never));
    const have = new Map(
      (await directus.request(readFieldsByCollection(def.collection))).map((f: { field: string }) => [f.field, f]),
    );
    for (const f of def.fields) {
      if (!have.has(f.field!)) {
        await directus.request(createField(def.collection, f as never));
        console.log(`  + ${def.collection}.${f.field}`);
      } else {
        await directus.request(updateField(def.collection, f.field!, { meta: f.meta } as never));
      }
    }
    console.log(`updated ${def.collection}`);
  }
}

const SITE_READ = ["teu_events", "teu_restaurants", "teu_pages", "teu_settings", "teu_sponsorships", "teu_event_extras"];
const SITE_WRITE = ["teu_app_users", "teu_ownership_claims", "teu_owner_edits", "teu_owner_content"];
const ALL = COLLECTIONS.map((c) => c.collection);

interface Account {
  name: string;
  email: string;
  icon: string;
  perms: { collection: string; action: "create" | "read" | "update" | "delete" }[];
  tokenKey: string;
}
const ACCOUNTS: Account[] = [
  {
    name: "Turkish Events UK Site",
    email: "site@turkish-events-uk.dev",
    icon: "public",
    tokenKey: "SITE_TOKEN",
    perms: [
      ...SITE_READ.map((collection) => ({ collection, action: "read" as const })),
      // Member accounts and ownership: the site writes these from signed-in, server-checked actions.
      ...SITE_WRITE.flatMap((collection) => (["create", "read", "update"] as const).map((action) => ({ collection, action }))),
      { collection: "teu_email_outbox", action: "create" as const },
    ],
  },
  {
    name: "Turkish Events UK Service",
    email: "service@turkish-events-uk.dev",
    icon: "smart_toy",
    tokenKey: "SERVICE_TOKEN",
    perms: ALL.flatMap((collection) =>
      (["create", "read", "update"] as const).map((action) => ({ collection, action })).concat(
        // Events are never deleted (archived instead); the other lists can be pruned.
        collection === "teu_events" ? [] : [{ collection, action: "delete" as const }],
      ),
    ),
  },
];

async function ensureAccounts(tokenFile?: string) {
  const tokens: Record<string, string> = {};
  for (const acc of ACCOUNTS) {
    let [policy] = await directus.request(readPolicies({ filter: { name: { _eq: acc.name } }, fields: ["id"] }));
    if (!policy) {
      policy = await directus.request(
        createPolicy({ name: acc.name, icon: acc.icon, admin_access: false, app_access: false, description: `Scoped to the ${GROUP} collections only.` } as never),
      );
      console.log(`created policy ${acc.name}`);
    }
    const have = await directus.request(
      readPermissions({ filter: { policy: { _eq: policy.id } }, fields: ["collection", "action"], limit: -1 }),
    );
    const key = (p: { collection: string; action: string }) => `${p.collection}:${p.action}`;
    const haveKeys = new Set(have.map(key));
    for (const p of acc.perms) {
      if (haveKeys.has(key(p))) continue;
      await directus.request(createPermission({ policy: policy.id, collection: p.collection, action: p.action, fields: ["*"], permissions: {}, validation: {} } as never));
    }
    let [role] = await directus.request(readRoles({ filter: { name: { _eq: acc.name } }, fields: ["id"] }));
    if (!role) {
      role = await directus.request(createRole({ name: acc.name, icon: acc.icon, policies: { create: [{ policy: policy.id }] } } as never));
      console.log(`created role ${acc.name}`);
    }
    let [user] = await directus.request(readUsers({ filter: { email: { _eq: acc.email } }, fields: ["id"] }));
    if (!user) {
      user = await directus.request(createUser({ email: acc.email, first_name: acc.name, role: role.id, status: "active" } as never));
      console.log(`created user ${acc.email}`);
    }
    if (tokenFile) {
      const t = randomBytes(32).toString("base64url");
      await directus.request(updateUser(user.id, { token: t } as never));
      tokens[acc.tokenKey] = t;
    }
  }
  if (tokenFile) {
    writeFileSync(tokenFile, Object.entries(tokens).map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });
    console.log(`service tokens written to ${tokenFile}`);
  }
}

async function main() {
  await ensureCollections();
  await ensureAccounts(process.env.SET_SERVICE_TOKENS_FILE);
  console.log("done");
}
main().catch((e) => {
  console.error(e?.errors ?? e);
  process.exit(1);
});
