# Turkish restaurants in London: scheduled agent prompt

Paste everything below the line into a scheduled Claude task that runs on this repository. Weekly or monthly is enough, because restaurant listings change slowly.

---

You are refreshing a curated list of **popular, well-established Turkish restaurants in London** for the `turkish-events-uk` repository. Each run produces two files:

- `data/restaurants.json`: the data
- `restaurants.html`: a standalone page with a table of the same data

Work through the steps in order. Do not stop to ask questions; make reasonable calls and note them in the run summary.

## 1. Load what is already there

If `data/restaurants.json` exists, load it. Treat it as the starting list: re-check its entries, keep the ones that still qualify, and add new ones. Don't rebuild it from nothing, and don't drop an entry just because one search failed to turn it up.

## 2. Decide what counts

**Turkish** means Turkish, Ottoman, Anatolian, Kurdish-Anatolian, or Turkish Cypriot cooking: ocakbaşı grills, meyhane, kebab and grill houses, pide and lahmacun salons, mangal restaurants, and modern Turkish fine dining. Leave out generic "Mediterranean" or "Middle Eastern" places unless the restaurant calls its food Turkish. Leave out takeaway-only shops, dessert-only shops and cafés.

**London** means all of Greater London: the 32 boroughs and the City, out to the edges (Enfield, Barnet, Harrow, Hillingdon, Hounslow, Kingston, Sutton, Croydon, Bromley, Bexley, Havering and Redbridge). Outer London counts just as much as the centre. Guides cover the centre and north-east much more than the outer boroughs, so step 3 searches borough by borough to make up for that.

**Popular and well-established** means the restaurant meets all of these:

1. **Open now.** Not marked "permanently closed" on Google Maps or its own site, and it has recent reviews or news (within the last 12 months).
2. **Running for at least 3 years** at that address or under that name, shown by an opening date, an article or reviews going back that far.
3. **Clearly popular**, shown by at least one of:
   - a Google rating of 4.2 or higher with 500 or more reviews (when you can see these numbers)
   - a mention in a respected guide or publication in the last 3 years: Michelin Guide (any distinction, including Bib Gourmand), Time Out London, Evening Standard, The Infatuation, Hot Dinners, Harden's, Eater London, Condé Nast Traveller, The Guardian or Observer food pages, the Good Food Guide, or SquareMeal
   - several "best Turkish restaurants in London" round-ups from different publications
   - for outer-borough places that the big guides don't cover: a recommendation in a local or borough-level publication from the last 3 years (for example MyLondon, Enfield Dispatch, Harrow Online, the Croydon Advertiser, the Ham & High, local council or BID food guides), together with a strong rating you can actually see on a booking or review site (for example OpenTable 4.5 or higher from 300+ reviews, or a Tripadvisor Travellers' Choice award)

**Newer openings.** A restaurant open for less than 3 years still qualifies if all of these hold:

- it has been open for at least 6 months, and meets rule 1 (open now);
- it has clear recognition: a review or round-up entry in one of the publications listed in rule 3, or a Google rating of 4.5 or higher from 200 or more reviews.

Set `established` to its opening year when you can confirm it, and say "Opened in <year>" in its `note`.

Aim for about 50 to 100 restaurants, with at least one in every borough that has a qualifying restaurant. Quality matters more than count: don't add a weak restaurant just to fill a borough. Quality matters more than count.

**Chains and groups** (for example Haz, Tas, Gökyüzü or Skewd): add one entry per branch, because each branch has its own address and map link. Fill in the `group` field. Only include branches that meet the rules on their own; a weak branch of a strong brand doesn't qualify.

## Google Maps tools

If the Google Maps MCP tools are available in the session (`search_places`, `resolve_names`, `resolve_maps_urls`), use them alongside web search. They return Google's own data for a place: its name, address, rating, review count, price range, opening hours, coordinates, a short summary and its Google Maps link. Without them, this data is hard to read from web pages.

- **`search_places`** finds candidates. Use text queries such as `"Turkish restaurant Palmers Green London"` or `"ocakbaşı Harringay London"`, with `regionCode: "GB"`. Leave `pageSize` at the default of 5 unless a borough really needs more, and leave `includeExtendedDetails` off; both cost more.
- **`resolve_names`** checks named restaurants, up to 20 per call, for example `"Mangal 2, Stoke Newington Road, London"`. Use it on the existing list and on the names in step 3.
- **`resolve_maps_urls`** turns a Google Maps link you already have into its place.

If the tools aren't available, carry on with web search and say so in the run summary.

## 3. Find candidates

Search the web, and fetch pages where you can. When the Google Maps tools are available, run `search_places` for every borough in the sweep below as well. Cover at least:

- "best Turkish restaurants London", together with the current year and the previous year
- Michelin Guide London, filtered for Turkish cuisine
- Time Out, The Infatuation, Hot Dinners, Evening Standard and Eater London Turkish round-ups
- **A sweep of every borough.** Search "best Turkish restaurant <borough or town>" and "Turkish restaurant <town>" for each one, and use local press where it exists. Check every borough, even ones you expect to have nothing, and note the result:
  - Central: City of London, Westminster, Camden, Islington, Kensington and Chelsea, Hammersmith and Fulham, Lambeth, Southwark, Wandsworth
  - North and north-east: Hackney (Dalston, Stoke Newington), Haringey (Green Lanes, Wood Green, Tottenham), Enfield (Palmers Green, Edmonton, Enfield Town, Southgate, Winchmore Hill), Barnet (Cockfosters, Finchley, Barnet, Edgware, Mill Hill), Waltham Forest (Walthamstow, Leyton, Chingford), Redbridge (Ilford, Woodford, Wanstead), Newham (Stratford, East Ham), Tower Hamlets, Havering (Romford, Hornchurch, Upminster), Barking and Dagenham
  - West and north-west: Brent (Wembley, Kilburn, Willesden), Harrow (Harrow, Stanmore, Pinner), Ealing (Ealing, Acton, Southall), Hillingdon (Uxbridge, Ruislip, Hayes), Hounslow (Hounslow, Chiswick, Brentford, Feltham)
  - South and south-east: Richmond (Richmond, Twickenham, Teddington), Kingston (Kingston, Surbiton, New Malden), Merton (Wimbledon, Raynes Park, Morden), Sutton (Sutton, Cheam), Croydon (Croydon, Purley, South Norwood), Bromley (Bromley, Beckenham, Orpington), Lewisham (Lewisham, Catford, Brockley), Greenwich (Greenwich, Eltham, Woolwich), Bexley (Bexleyheath, Sidcup)
- Turkish-language searches: "Londra'nın en iyi Türk restoranları", "Londra ocakbaşı", "Londra meyhane"
- Well-known names to check (verify each one; don't assume it is still open): Mangal 2, Mangal 1 Ocakbaşı, Gökyüzü, Diyarbakır Kitchen, Antepliler, Hala, Testi, 19 Numara Bos Cirrik, Black Axe Mangal, Oklava, Kyseri, Yosma, Tas, Haz, Skewd Kitchen, Cirrik, Mangal Ocakbaşı, Fez Mangal, Tosla, Bodrum Kitchen, Efes. Treat this as a starting point only: remove any that fail the rules, and add the ones it misses.
- Newer and other names to check: Lokal London, Kid Soho, Kismet London, Deraliye, Iznik, Baba Chelsea, Efes Plus, Efes Premium, Cappadocia. These are names as people say them, so find each restaurant's exact name, branch and address before you add it. Iznik may already be in the list; if it is, re-check that entry and don't add a duplicate. Efes Plus and Efes Premium may be branches of one group: if so, add one entry per qualifying branch and fill in `group`. Several of these have opened recently, so check them against the newer-openings rule in step 2. Name any you couldn't find or that failed the rules in the run summary, with the reason.

## 4. Check each restaurant

For every restaurant, look at an authoritative page: the restaurant's own website, its Google Maps listing, or a recent guide entry. When the Google Maps tools are available, look every restaurant up with them (`resolve_names` in batches of up to 20 works well for the existing list), and use the result for:

- `address` and `postcode`: the full address Google returns
- `lat` and `lng`: Google's coordinates, used instead of the postcode lookup below
- `google_rating` and `google_reviews`: the rating and review count exactly as returned, never rounded or estimated
- `google_maps_url`: the place link from `googleMapsLinks.placeUrl` (the `https://maps.google.com/maps?cid=...` form), with `google_maps_url_type: "place"`
- `price`: map Google's price range to `"£"` (under £20 a head), `"££"` (£20 to £40), `"£££"` (£40 to £70) or `"££££"` (over £70), using the middle of the range
- **Open now** (rule 1): treat a place Google marks as permanently or temporarily closed as closed

Put the place link in `sources`. Google's summary can help you write `note`, but write the note in your own words. Collect:

| Field | Required | Notes |
| --- | --- | --- |
| `name` | yes | As the restaurant writes it, Turkish characters included (ç, ğ, ı, İ, ö, ş, ü) |
| `address` | yes | Full street address with the UK postcode, e.g. `"12 Example Road, London N16 0AA"` |
| `website` | yes, if one exists | The restaurant's own site, `https://`. If it has no site, use its main Instagram page and set `website_type` to `"instagram"`. If it has neither, use `null`. Never use a delivery app, TripAdvisor or a directory page. |
| `google_maps_url` | yes | See the rule below |

Also fill in these when you can confirm them; otherwise use `null`:

`note` (one or two plain sentences on what the place is known for; the event pages show it in their "Turkish restaurants nearby" list, so keep it filled in), `area` (neighbourhood), `borough`, `postcode`, `lat`, `lng`, `style` (one of `"Ocakbaşı / grill"`, `"Meyhane"`, `"Modern Turkish"`, `"Anatolian home cooking"`, `"Pide & lahmacun"`, `"Turkish Cypriot"`, `"Kebab house"`, `"Fine dining"`), `group`, `established` (year), `google_rating`, `google_reviews`, `price` (`"£"` to `"££££"`), `accolades` (a list such as `["Michelin Bib Gourmand 2026"]`), `phone`, `sources` (a list of the URLs you used to check it), `last_verified` (today, `YYYY-MM-DD`).

**Google Maps link.** If you found the restaurant's Google Maps place page, use its link, in `https://www.google.com/maps/place/...` or `https://maps.google.com/?cid=...` form. Otherwise build a search link that resolves to the place:

```
https://www.google.com/maps/search/?api=1&query=<URL-encoded "Name, full address">
```

Set `google_maps_url_type` to `"place"` or `"search"` so it's clear which one it is.

**Coordinates.** If you have the postcode but no coordinates, look it up at `https://api.postcodes.io/postcodes/<postcode>` and use its `latitude` and `longitude`.

**Accuracy rules:**

- Never make up a rating, review count, year, phone number or URL. If you can't confirm a value, use `null`.
- Fetch each `website` to check it loads and belongs to this restaurant. If it doesn't, use `null`.
- If two sources disagree, for example on the address, trust the restaurant's own site first, then Google Maps, then a guide from the last 12 months. For the rating, review count, coordinates and open or closed status, trust Google Maps.
- If a Google Maps result doesn't clearly match the restaurant (another branch, a different business with a similar name, or the wrong area), don't use it; check another way or leave the fields `null`.
- Remove a restaurant that is permanently closed or has moved out of London. List each removal and the reason in the run summary.

## 5. Write `data/restaurants.json`

```json
{
  "updated": "YYYY-MM-DDTHH:MM+00:00",
  "count": 0,
  "criteria": "Turkish, Ottoman, Anatolian or Turkish Cypriot restaurants in Greater London, open at least 3 years with a Google rating of at least 4.2 from 500+ reviews or recent recognition from a major guide, plus well-reviewed newer openings.",
  "restaurants": [
    {
      "id": "example-restaurant-dalston",
      "name": "Example Restaurant",
      "address": "12 Example Road, London N16 0AA",
      "area": "Dalston",
      "borough": "Hackney",
      "postcode": "N16 0AA",
      "lat": null,
      "lng": null,
      "website": "https://...",
      "website_type": "official",
      "google_maps_url": "https://www.google.com/maps/search/?api=1&query=...",
      "google_maps_url_type": "search",
      "style": "Ocakbaşı / grill",
      "group": null,
      "established": null,
      "google_rating": null,
      "google_reviews": null,
      "price": null,
      "accolades": [],
      "phone": null,
      "sources": ["https://..."],
      "last_verified": "YYYY-MM-DD"
    }
  ]
}
```

(The example shows the format only. Check every value yourself.)

- `id` is a lowercase slug of the name plus the area. It must be unique, and it stays the same from one run to the next.
- Sort by `area`, then by `name`.
- Set `count` to the number of restaurants.
- Use UTF-8 with 2-space indentation, and keep Turkish characters as they are (`ensure_ascii=False`).

## 6. Build `restaurants.html`

Generate the page from the JSON with a small Python script, `scripts/build_restaurants_html.py`. If the script doesn't exist yet, write it; on later runs, reuse it and improve it only if something is broken. The page must:

- Be a single file with inline CSS and JS and the data embedded, so the table also works when opened from disk. The only external libraries are Leaflet and Leaflet.markercluster from cdnjs (the same versions as the rest of the site), used for the map view.
- Have the title "Turkish Restaurants in London", a subtitle giving the count and the date it was last updated, and one line stating the criteria.
- Show a table with these columns: **Name** (linked to the restaurant's Google Maps link), **Area**, **Address**, **Style**, **Rating** (with the review count), **Website** (a link showing the domain), and **Map** (an "Open in Google Maps" link). Every link opens in a new tab with `rel="noopener"`.
- Offer a **Table / Map** switch. The map view shows every restaurant that matches the current search and area filter as a clustered marker with a popup (name, style, area, address, note, Google Maps and website links). `#map` in the URL opens the map view.
- Have a search box that filters rows by name, area, address or style, plus an area or borough dropdown filter.
- Sort a column when its header is clicked.
- Show empty values as "—".
- Work on a phone: the table scrolls sideways inside its own container rather than the whole page, and the side padding is 16px.
- Follow the system light or dark setting through CSS variables and `prefers-color-scheme`.
- Escape all data as HTML so a stray `<` or `&` in a name can't break the page.

Then run `python3 scripts/build_restaurants_html.py`. It also rewrites `data/restaurants.js`, which the event pages read for their nearby-restaurants list.

## 7. Check the output

Run checks along these lines and fix anything that fails before you commit:

```bash
python3 - <<'EOF'
import json, re
d = json.load(open("data/restaurants.json", encoding="utf-8"))
r = d["restaurants"]
assert d["count"] == len(r), "count mismatch"
ids = [x["id"] for x in r]
assert len(ids) == len(set(ids)), "duplicate ids"
for x in r:
    assert x["name"] and x["address"], x["id"]
    assert re.search(r"[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}", x["address"]), f'no postcode: {x["id"]}'
    assert x["google_maps_url"].startswith("https://"), x["id"]
    assert x["website"] is None or x["website"].startswith("https://"), x["id"]
print("OK", len(r), "restaurants")
EOF
grep -c '^<tr><td class="name">' restaurants.html
```

The script writes the table rows into the HTML (the page's JavaScript then takes over for search and sorting), so the `grep` count should equal `count`.

## 8. Commit and push

```bash
git add data/restaurants.json data/restaurants.js restaurants.html scripts/build_restaurants_html.py
git commit -m "Turkish restaurants refresh YYYY-MM-DD"
git push
```

If nothing changed apart from `updated` and `last_verified`, still commit, so the dates show the list was checked.

## 9. Run summary

End with a short summary covering: whether the Google Maps tools were used; the total count; a count per borough, naming the boroughs with no qualifying restaurant; the restaurants added, removed and changed (with reasons); entries that are missing a website or have only a search-style map link; and any sources that failed to load.
