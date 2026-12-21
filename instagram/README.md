# Instagram auto-posting

Each upcoming event becomes a fixed-layout 1080×1350 post with a ready-made caption. Posts go out through Meta's
official Instagram API (no unofficial bots, so the account stays safe).

**Design:** every post uses the same **Ticket** layout. The event's photo or poster fills the top of the ticket
when it has a proper one (it loads and is at least 600 px wide), and a pattern in the category's colour fills it when
not. Eventbrite and Drupal-style thumbnails are swapped for the full-size originals, and posters of any shape are
shown whole over a blurred backdrop. The card background is the `--paper` colour in `card.html`.

**Slide 2: Turkish venues nearby.** When the event page lists Turkish restaurants within 3 km of the venue (up to 6,
nearest first, from Directus `teu_restaurants`), the post becomes a 2-image carousel and the second slide lists them
with their distance and walking time. With 3 or fewer, each gets its one-line description. Events with none within
3 km, online events and events without a location get a single image. The caption then adds a "swipe" line.

## How it runs

`.github/workflows/instagram.yml` runs twice a day (10:23 and 17:23 UTC) and posts 1 event per run, so at most 2 posts a day. Meta blocked the app after bursts of posts, so every run, manual ones included, also checks the Directus post log and posts nothing if the 24-hour cap is reached or the last post was too recent:

1. **Pick.** It takes events starting 0–28 days from now (same-day events only until they start) that haven't been posted yet. Events in the next 3 days go first, then exhibitions already running (closing soonest first), then the rest by date. Exhibitions
   still open for at least another week also qualify.
2. **Render.** It makes the card and caption. Every run keeps them as the `instagram-cards` artifact.
3. **Upload.** It force-pushes the card to a throwaway `instagram-media` branch, so Instagram can fetch it from
   `raw.githubusercontent.com`. This needs the repo to stay **public**. Main never stores the images.
4. **Publish** through the API, then **record** the post in the Directus `teu_instagram_posts` collection so it's never posted twice.
5. **Every Monday,** refresh the 60-day access token.

**Until the secrets below exist, it is a dry run:** cards are rendered and uploaded as an artifact, and nothing is posted.
To post on demand, go to Actions → *Instagram posts* → *Run workflow* and choose how many.

## Location tags: `instagram/locations.json`

Posts can be tagged with the venue as their Instagram location. Instagram identifies a location by the venue's
**Facebook Page ID**. Looking IDs up automatically needs Meta's "Page Public Metadata Access" (App Review), so
they are listed by hand:

```json
{ "V&A South Kensington": "123456789012345", "eb-2005743787662": "987654321098765" }
```

- Key: the venue name exactly as on the event (it then covers every event there), or a single event id.
- Value: on the venue's Facebook page, **About → Page transparency → Page ID**. The page must have an address.
- Venues not listed are posted without a location. If Instagram refuses an ID, the post goes out without it, and
  `teu_instagram_posts` records `"location": "refused"` so the ID can be fixed.

## Settings: `instagram/config.json`

| Key | Meaning |
| --- | --- |
| `postsPerRun` | Events per run (2 runs a day) |
| `maxPostsPer24h` | Hard cap on posts in any rolling 24 hours, counted from Directus (default 2) |
| `minHoursBetweenPosts` | Minimum hours since the last post; when set, a run posts at most 1 (default 5) |
| `lookaheadDays` / `minDaysAhead` | The window of start dates to pick from |
| `urgentDays` | Events starting within this many days go first; exhibitions already running come next |
| `skipCategories` | Never post these categories (default: `Tour`) |
| `skipIds` | Event ids never to post |
| `priorityIds` | Event ids to post first |

## One-time setup (about 30 minutes)

1. **Create the Instagram account** in the Instagram app, e.g. `@turkisheventsuk`. Add the profile photo
   (`apple-touch-icon.png` works), a bio, and `https://turkish-events-uk.vercel.app` as the bio link.
2. **Switch it to a Professional account**: Settings → *Account type and tools* → *Switch to professional account*
   → choose **Creator** or **Business** (category: *Community* or *Event planner*). A Facebook Page is **not** required.
3. **Create a Meta developer app**
   - Go to <https://developers.facebook.com/apps> → *Create app* → use case **"Manage messaging & content on Instagram"**.
   - In the app, open **Instagram → API setup with Instagram login**.
   - Under *Generate access tokens*, click **Add account** and log in with the new Instagram account.
   - Click **Generate token** and copy it. This is a long-lived (60-day) token with the
     `instagram_business_basic` and `instagram_business_content_publish` permissions.
   - The app can stay in **Development mode**. You're posting to your own account, so no App Review is needed.
4. **Find the account ID**: open
   `https://graph.instagram.com/me?fields=user_id,username&access_token=YOUR_TOKEN` in a browser and copy `user_id`.
5. **Add GitHub secrets** (repo → Settings → Secrets and variables → Actions → *New repository secret*):
   - `IG_ACCESS_TOKEN`: the token from step 3
   - `IG_USER_ID`: the `user_id` from step 4
   - Optional, `GH_SECRETS_PAT`: a fine-grained GitHub token for this repo with **Secrets: Read and write**. It lets
     the weekly refresh save a renewed Instagram token by itself. Without it, you may need to paste a new token
     every ~60 days, and the workflow warns you when that's needed.

   Never paste tokens into chat or commit them to the repo.
6. **Merge this branch into `main`.** Scheduled workflows only run from the default branch. Then start the first
   post from Actions → *Instagram posts* → *Run workflow*.

## Local commands

```bash
node scripts/instagram_cards.js --sheet                       # preview the next 5 events (auto design)
node scripts/instagram_cards.js --designs poster,ticket --sheet  # compare designs side by side
node scripts/instagram_post.js prepare --out /tmp/ig          # exactly what the next run would post
```

| File | What it does |
| --- | --- |
| `instagram/card.html` | Card template (`auto` = `ticket`; the older `poster` and `iznik` designs are kept but unused) |
| `scripts/instagram_lib.js` | Captions, image fetching, rendering |
| `scripts/instagram_cards.js` | Preview tool |
| `scripts/instagram_post.js` | prepare / publish / record / refresh-token, used by the workflow |

## Notes

- Limits: the API allows 100 posts per 24 hours. 2 a day keeps the account from looking spammy.
- Instagram captions can't contain clickable links, so posts say "link in bio".
- Photos come from organisers' listings. If an organiser objects to their image being used, add the event id
  to `skipIds`, or set its `image` to empty in the curated event (see REFRESH.md) so it gets a Ticket card.
