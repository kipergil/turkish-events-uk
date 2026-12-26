# Daily refresh playbook

The scheduled morning run follows these steps. A person can follow them too.

All the data lives in Directus, in the collections under the **turkish_events_uk** folder (`teu_*`). Never touch any other Directus collection. The scripts read `DIRECTUS_URL` and `DIRECTUS_TOKEN`; in the Claude cloud environment the Directus credential is added automatically, so no token is needed there. Nothing is committed to git: the site reads Directus and refreshes its pages every 15 minutes.

## 1. Pull Eventbrite automatically

```bash
python3 scripts/update_events.py
```

This merges Eventbrite, football fixtures and Londra Kültür Kulübü with the curated events and syncs the result to `teu_events`. Events that are over or no longer listed are archived, never deleted: their pages stay online, marked as ended.

Then export the hand-edited lists to work on:

```bash
mkdir -p /tmp/teu
python3 scripts/teu_data.py export curated   > /tmp/teu/curated.json
python3 scripts/teu_data.py export excluded  > /tmp/teu/excluded.json
python3 scripts/teu_data.py export overrides > /tmp/teu/overrides.json
curl -s https://www.turkish-events-uk.xyz/data/events.json > /tmp/teu/events.json   # today's live feed
```

## 2. Curate events from other sources

Search the web, and fetch pages where you can, for **upcoming Turkish, Turkish Cypriot and Türkiye-related events in London** (in-person, or online events run by London organisations). Cover concerts, parties and club nights, meyhane nights, talks, workshops and classes, exhibitions, cinema and film festivals, theatre and comedy, faith and spiritual gatherings, festivals, carnivals and fairs, embassy and official events, business and networking events, meetups, receptions, bayram and community events, and family events.

Work through every group below. Within a group, check the sources that are most likely to have something new this week.

### Culture and learning

- Yunus Emre Institute London: yeelondon.org.uk, and its Eventbrite organiser page
- SOFOS: sofos.com.tr, for Turkish-language museum tours and talks in London (see Tours below)
- Anglo-Turkish Society: angloturkishsociety.org.uk
- Cornucopia "What's on": cornucopia.net/events
- LSE Contemporary Turkish Studies: lse.ac.uk/contemporary-turkish-studies
- British Institute at Ankara: biaa.ac.uk (London lectures)
- Community press: t-vine.com, avrupatimes.com, tbmag.co.uk, londragazete.com, dailysabah.com (London arts)
- Venues: Sadler's Wells, Barbican, Southbank Centre, Rich Mix, Kings Place, Jazz Cafe, Dingwalls, V&A, British Museum

### Cinema and film

- Taste of Anatolia (Turkish film festival in London), CineMediterra (Hackney Picturehouse), London Turkish Film Festival (check whether it is running)
- Repertory and independent cinemas: BFI Southbank, Barbican Cinema, Rio Cinema (Dalston), Genesis (Mile End), Curzon, Picturehouse, The Nickel (Clerkenwell), ICA, Ciné Lumière
- UK releases of new Turkish films: search "Turkish film UK cinema release" for the current month. Cinema chains often show Turkish blockbusters for a week or two, with Turkish-language screenings in Edmonton, Wood Green and Enfield.

### Theatre, comedy and performance

- Arcola Theatre (Dalston, founded by Mehmet Ergen, often stages Turkish work and Turkish-language nights)
- Turkish-language theatre and stand-up tours: search "Londra tiyatro", "Londra stand-up", "Türkçe tiyatro Londra"
- Theatro Technis (Camden, Cypriot community theatre), and Karagöz shadow-play shows at museums and festivals

### Faith and spiritual

- Mosques run by the Turkish-speaking community: Süleymaniye Mosque (Kingsland Road), Aziziye Mosque (Stoke Newington), UK Turkish Islamic Trust (UKTIT, Diyanet), Shacklewell Lane Mosque, Edmonton and Enfield mosques. Look for mevlid, kandil nights, iftar dinners, bayram prayers and kermes charity fairs.
- Alevi cultural centres and cemevi: London Alevi Cultural Centre and Cemevi (Wood Green), and other Alevi associations. Look for cem gatherings, semah, concerts and commemorations.
- Mevlevi and Sufi gatherings: whirling dervish ceremonies and Sufi music nights.
- Treat faith events neutrally. List them when they are open to the public, and use the organiser's own description.

### Festivals, carnivals and fairs

- Turkish Cypriot Festival (CTCA UK), Anatolian and Turkish food festivals, Green Lanes and Haringey street festivals, Enfield and Edmonton community fairs
- Kermes and charity bazaars (often at mosques and community centres), children's festivals around 23 Nisan (23 April)
- Seasonal: bayram celebrations, New Year (yılbaşı) parties, Hıdrellez in early May, Nevruz in March

### Embassy and official

- Embassy of Türkiye in London (london.emb.mfa.gov.tr) and the Turkish Consulate General in London
- TRNC London Representation (Turkish Cypriot official events, e.g. 15 November)
- Türkiye Tourism (GoTürkiye), Turkish Airlines and Turkish trade bodies (DEİK, MÜSİAD UK, TÜSİAD UK) for receptions and promotions
- National days and commemorations: 29 October (Republic Day), 10 November (Atatürk commemoration), 23 April, 19 May, 30 August, 18 March (Çanakkale). Many are invitation-only; list only public ones.

### Tours (bookable any day)

Turkish tours that run on any day rather than on one date. Examples: London city or museum tours with a Turkish-speaking guide, Ottoman-heritage walks, Turkish food tours (e.g. Green Lanes), and day trips with Turkish guides.

- **Where to look:**
  - Withlocals, GetYourGuide, Viator, Civitatis, ToursByLocals and Airbnb Experiences: search "Turkish" plus "London".
  - Guide London (Blue Badge guides who speak Turkish).
  - Halal Tourism Britain / Muslim History Tours ("Ottomans in Britain").
  - SOFOS (sofos.com.tr, *SofoslaGez* tours and *SofoslaOgren* talks): Turkish-language museum and art tours in London on fixed dates, e.g. with art historian Feride Bozcu (her guide page: sofos.com.tr/SofoslaGez/Tour/GuideList/01969115-6970-76b6-a1a9-c8683ca9747a). List only London visits (not packages departing from Turkey) as dated `Tour` events with `"source": "SOFOS"`.
  - Open House and Open City programmes.
  - Turkish-language travel sites: search "Türkçe rehberli Londra turu".
- **How to save one:** add it to `/tmp/teu/curated.json` with `"recurring": true` and `"checked": "YYYY-MM-DD"` (today), instead of fixed dates. The script shows it from today for the next 30 days.
- **Extra fields to fill in when the page states them:**
  - `"schedule"` (e.g. "Daily at 10:00", "Any day, private tour (book ahead)")
  - `"duration"`
  - `"price"` (as written, e.g. "From €78")
  - `"language"` (e.g. "Turkish available", "English")
- **Category:** use `"category": "Tour"`.
- **Rules:**
  - Only list a tour if its booking page loads and shows it's offered now. For a language claim, the page must list Turkish.
  - Pages you can't load (some booking sites block automated access) are skipped, not guessed.
  - Each day, re-check a few existing tours and update their `"checked"` date. A tour not re-checked for 90 days drops off the site automatically.
  - Remove tours whose page is gone or no longer offers Turkish.
- **One-off tours:** for a tour on a specific date (e.g. a Turkish-language museum tour on Eventbrite), use normal `start`/`end` dates instead.

### Sport

The script already finds football matches in London involving a Turkish club or the national team (Champions League, Europa League, Conference League, women's Champions League, Nations League, qualifiers and friendlies), and Eventbrite match screenings. Check the rest by hand:

- **Football screenings and fan meet-ups:** Galatasaray, Fenerbahçe, Beşiktaş and Trabzonspor supporters' groups in London, and screenings at BOXPARK, Turkish restaurants and bars (search "maç izleme Londra", "watch party Galatasaray London").
- **Basketball:** EuroLeague, EuroCup and Basketball Champions League games between Turkish clubs (Anadolu Efes, Fenerbahçe Beko, Galatasaray, Beşiktaş, Türk Telekom, Bahçeşehir) and London teams such as the London Lions. Also Turkish players in exhibition games at the O2.
- **Volleyball:** CEV competitions with Turkish clubs (VakıfBank, Eczacıbaşı, Fenerbahçe, Halkbank) playing in London, and national team friendlies.
- **Table tennis, tennis, wrestling, judo and taekwondo:** WTT and ETTU events, Queen's and Wimbledon (Turkish players), and London open tournaments with Turkish entrants.
- **Combat sports:** boxing, kickboxing and MMA cards in London (O2, York Hall, Copper Box) with Turkish or Turkish Cypriot fighters.
- **Community sport:** the Turkish Community Football Federation (TCFF) leagues, cup and its 19 Mayıs tournament (White Hart Lane Community Sports Centre), other Turkish and Turkish Cypriot football leagues and tournaments in north London, five-a-side and halı saha groups, running clubs, chess clubs and charity runs.

Only list matches with a confirmed London venue and date. For screenings, the venue must be in London and the event public.

### Community and diaspora

- Turkish Cypriot groups: CTCA UK, Turkish Cypriot Community Association, TWPA
- Community centres: Türkevi, Day-Mer, Halkevi, Turkish Education Group, Turkish-speaking parent and children's groups
- Student societies: Turkish societies at UCL, LSE, King's, Imperial and SOAS
- Luma, for example Turks in Tech UK and Turkish Builders
- Meetup.com Turkish groups in London

### Aggregators and concert listings

- Londra Kültür Kulübü (londrakultur.co.uk/etkinlikler): read automatically by the script. Check it by hand only if the run log shows an error for it.

- TurkishAgenda (turkishagenda.co.uk/events). Its dates have no year, so check the weekday matches before you trust the year.
- Turkish-language London press: Avrupa Gazete, Londra Gazete, Olay Gazete, Eurovizyon. Look for concert round-ups such as "Londra'da konser takvimi".
- Touring Turkish artists: search Songkick, Ents24 and Bandsintown for "London" plus the artist, and check AXS, Ticketmaster and eventurk.com.

### Ticket sites

- Dice, Skiddle, Fatsoma, Ticket Tailor, Humanitix, Resident Advisor, Biletix and Passo (Turkish tours abroad). Search for "Turkish", "Türk", "Türkçe", "meyhane", "Anatolian", "Londra".

For each event that is **not** already in `/tmp/teu/events.json`, add an object to `/tmp/teu/curated.json`:

```json
{
  "id": "short-unique-slug",
  "title": "Event title",
  "start": "YYYY-MM-DD",
  "end": "YYYY-MM-DD",
  "time": "HH:MM",
  "endTime": "HH:MM",
  "venue": "Venue name, or Online",
  "online": false,
  "area": "Neighbourhood",
  "address": "Street, postcode",
  "lat": 51.5,
  "lng": -0.12,
  "category": "Music | Party | Talk | Workshop | Exhibition | Tour | Film | Theatre & comedy | Sport | Faith & spiritual | Festival | Official & embassy | Business | Community | Food & drink | Culture",
  "summary": "One or two plain sentences.",
  "url": "Most specific event or ticket page",
  "image": "https://… the event's own picture (optional)",
  "source": "Where you found it"
}
```

Rules:

- Include only events whose date and year you have confirmed on a page. Skip listings with no year, or with a weekday that doesn't match the date.
- Leave fields empty rather than guessing.
- **Images:**
  - Set `"image"` to the event's own picture when the page has one. Usually that's the page's share image (`og:image`) or the poster or flyer on the event page.
  - Use an absolute `https://` link to the image file, and only an image of that event, its artist or its venue.
  - Never use a logo, a generic stock photo or an image from a news article about several events.
  - If you leave it out, the script looks up the page's `og:image` itself (cached in the `teu_image_cache` collection). Events that still have no image get a placeholder in their category colour with the category icon.
- Only list events that the public can attend, by ticket, registration or free entry. Skip invitation-only receptions.
- `lat`/`lng` are optional. Include the postcode in `address` and the script looks it up on postcodes.io, or reuses the location of an Eventbrite event at the same venue. Only set `lat`/`lng` yourself for a venue with no postcode, and only if you've checked them.
- Remove curated events that ended before today.
- If an event lands in the wrong category, add a rule to `/tmp/teu/overrides.json` (`{"title": "<regex>", "category": "Talk"}` or `{"id": "eb-…", "category": "…"}`) rather than editing the generated feed.
- If an Eventbrite result is not really Turkish-related (the word only appears in passing, or "turkey" means the bird), add its `id` to `/tmp/teu/excluded.json`.

## 3. Save, rebuild, check

```bash
for k in curated excluded overrides; do python3 scripts/teu_data.py import $k /tmp/teu/$k.json --dry-run; done
# if the counts look right, save them for real:
for k in curated excluded overrides; do python3 scripts/teu_data.py import $k /tmp/teu/$k.json; done
python3 scripts/update_events.py
```

`import curated` publishes every event in the file and moves curated events missing from the file to draft, so always edit a fresh export. Nothing needs committing; the site shows the changes within 15 minutes. If `update_events.py` stops with "would be archived", a source probably failed: check its output before re-running with `--force`.
