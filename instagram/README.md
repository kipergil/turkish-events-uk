# Instagram auto-posting

Each event becomes a fixed-layout 1080×1350 post card with a ready-made caption. It is published through Meta's official
Instagram API (no unofficial bots, so the account stays safe).

## What's here

| File | What it does |
| --- | --- |
| `instagram/card.html` | The card template, with three designs: `iznik`, `poster`, `ticket` |
| `scripts/instagram_cards.js` | Renders cards (JPEG) and captions for chosen events |
| `instagram/preview/` | Sample output: 5 events × 3 designs, plus `contact-sheet.png` |

Render samples yourself:

```bash
node scripts/instagram_cards.js --sheet                     # next 5 upcoming events, all designs
node scripts/instagram_cards.js --ids vam-constantinople-istanbul --designs poster
```

## Still to build (after a design is chosen)

1. `scripts/instagram_post.js`: picks events not yet posted (recorded in `data/instagram_posted.json`), renders them,
   and publishes them through the API.
2. Cards are committed to `ig/<id>.jpg` so Vercel serves them at a public URL, which the API requires.
3. `.github/workflows/instagram.yml`: posts 1–2 events a day, plus an optional weekly "This week" carousel.
   It runs in dry-run mode until the secrets below exist.

## What you need to set up (one-time, about 30 minutes)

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
     The workflow will refresh it automatically before it expires.
   - The app can stay in **Development mode**. You are posting to your own account, so no App Review is needed.
4. **Find the account ID**: open
   `https://graph.instagram.com/me?fields=user_id,username&access_token=YOUR_TOKEN` in a browser and copy `user_id`.
5. **Add GitHub secrets** (repo → Settings → Secrets and variables → Actions → *New repository secret*):
   - `IG_ACCESS_TOKEN`: the token from step 3
   - `IG_USER_ID`: the `user_id` from step 4

   Never paste the token into chat or commit it to the repo.

## Notes

- Limits: the API allows up to 100 published posts per 24 hours. The plan uses 1–3 a day so the account doesn't look spammy.
- Photos come from organisers' listings. They are often low resolution (Eventbrite gives 512 px) and may be
  copyrighted, so the type-only designs (`iznik`, `ticket`) are the safer default. `poster` falls back to a pattern
  when an event has no photo.
- Instagram captions can't contain clickable links, so posts say "link in bio". A link-in-bio page on the site
  that lists the latest posted events could be added later.
