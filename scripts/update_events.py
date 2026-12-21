#!/usr/bin/env python3
"""Refresh the Turkish events feed for London, stored in Directus.

Pulls listings from Eventbrite's London search pages, football fixtures and Londra Kültür
Kulübü, keeps only events that are actually Turkish-related, merges them with hand-curated
events (teu_curated_events), drops anything already over, and syncs the result to the
teu_events collection:

  - events in today's feed are stored as "published" (new ones get a permanent URL slug)
  - published events that are no longer in the feed become "archived". They are never
    deleted: their pages stay online (marked as ended) and stay in the sitemap.
  - teu_settings gets the feed's update time and count.

Run:  DIRECTUS_TOKEN=... python3 scripts/update_events.py [--dry-run]
Standard library only; no installs needed. See scripts/teu_directus.py for the settings.
"""
import datetime as dt
import html
import json
import os
import pathlib
import re
import sys
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import teu_directus as directus  # noqa: E402

DRY_RUN = "--dry-run" in sys.argv
LONDON = ZoneInfo("Europe/London")

SEARCH_TERMS = [
    "turkish", "turkey", "turkiye", "turk", "ottoman", "istanbul",
    "anatolia", "turkish-cypriot", "meyhane", "turkish-music", "turkish-party",
    # wider net: cinema, theatre, festivals, community, faith and official events
    "turkish-cinema", "turkish-theatre", "turkish-festival", "turkish-community",
    "turkish-language", "turkish-food", "turkish-embassy", "mevlevi", "alevi",
    # sport: matches, watch parties, community leagues and tournaments
    "turkish-football", "fenerbahce", "galatasaray", "besiktas", "turkish-sports",
]
PAGES_PER_TERM = 3
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"

# Must match the title, summary or organiser tags for an event to count as Turkish.
RELEVANT = re.compile(
    r"turk|türk|türkiye|ottoman|osmanl|istanbul|constantinople|anatoli|anadolu|"
    # Cypriot only counts when it is Turkish Cypriot; Greek Cypriot events are out of scope
    r"turkish[- ]cypriot|kıbrıs|kibris|\btrnc\b|\bkktc\b|"
    r"meyhane|rakı|\braki\b|baklava|mevlevi|\bsema\b|semah|ebru|"
    r"türkçe|turkce|bağlama|baglama|\bsaz\b|kebab|lokum|halay|zeybek|"
    # cinema, theatre and shadow play
    r"sinema|tiyatro|karagöz|karagoz|hacivat|nasreddin|"
    # faith and community institutions specific to Turkish-speaking London
    r"mevlid|mevlit|kandil|kermes|süleymaniye|suleymaniye|aziziye|diyanet|cemevi|alevi|ilahi|tasavvuf|"
    r"türkevi|halkevi|day-mer|büyükelçi|cumhuriyet bayram|"
    # Turkish clubs and national teams
    r"fenerbah[cç]e|galatasaray|be[sş]ikta[sş]|trabzonspor|ba[sş]ak[sş]ehir|samsunspor|g[oö]ztepe|"
    r"anadolu efes|eczac[iı]ba[sş][iı]|vak[iı]fbank|ay-?y[iı]ld[iı]zl[iı]lar|milli tak[iı]m",
    re.I,
)
# Letters that only Turkish uses among the major Latin-script languages (ğ, dotless ı, dotted İ, ş).
TURKISH_LETTERS = re.compile(r"[ğĞıİşŞ]")
# Titles that use a Turkish word for something unrelated (e.g. "Turkey" dinners at Christmas).
IRRELEVANT = re.compile(
    r"christmas turkey|roast turkey|turkey dinner|turkey trot|cold turkey|turkey burner|turk'?s head", re.I)

CATEGORIES = [  # first match wins, so the more specific kinds come first
    ("Sport", r"football|futbol|soccer|\bmatch\b|\bmaç|basketball|basketbol|volleyball|voleybol|table tennis|masa tenisi|"
              r"\btennis|boxing|\bboks|wrestling|güreş|\bufc\b|\bmma\b|kickbox|taekwondo|judo|karate|chess|satranç|"
              r"tournament|turnuva|halı saha|five-a-side|5-a-side|watch party|maç izleme|derby|derbi|\bvs\.? |running club|marathon"),
    ("Official & embassy", r"embassy|consulate|consul general|ambassador|büyükelçi|high commission|republic day|"
                           r"cumhuriyet|national day|commemorat|anma|resepsiyon|official reception"),
    # "play" alone is left out: bands "play" too. Theatre needs a theatre word.
    ("Theatre & comedy", r"comedy|stand-up|stand up|theatre|theater|tiyatro|stage play|opera|ballet|karagöz|karagoz|shadow pupp"),
    ("Business", r"business|b2b|expo\b|supplier|sourcing|networking|entrepreneur|investor|trade|startup|founder|tech"),
    ("Talk", r"talk|lecture|presentation|seminar|panel|conference|book launch|in conversation|symposium|webinar|reading|"
             r"söyleşi|soyleşi|konferans|sunum|kitap tanıtım|imza günü"),
    ("Film", r"film|cinema|sinema|screening|movie|documentary"),
    ("Festival", r"festival|\bfair\b|bazaar|şenlik|carnival|karnaval|kermes|street party"),
    ("Tour", r"walking tour|city tour|guided tour|museum tour|gallery tour|food tour|day trip|\btour\b|gezi turu|rehberli|şehir turu"),
    ("Exhibition", r"exhibition|gallery|museum|installation|on view|retrospective|sergi|galeri|müze"),
    ("Workshop", r"workshop|class|course|lesson|masterclass|atölye|atolye|learn|craft|ebru|calligraphy|mosaic"),
    ("Party", r"party|club|night|dj|rave|house|disco|dance|eve\b|gala|meyhane|parti"),
    ("Music", r"concert|music|live|band|sing|recital|sufi|sema|jazz|orchestra|konser|şarkı|acoustic|performance|listening"),
    ("Faith & spiritual", r"mosque|camii|cami\b|mevlid|mevlit|kandil|iftar|ramazan|ramadan|\beid\b|bayram|cemevi|semah|"
                          r"prayer|\bdua\b|quran|kuran|ilahi|tasavvuf|sohbet|religio|spiritual"),
    ("Food & drink", r"coffee|food|dinner|brunch|breakfast|kahvaltı|tasting|cook|supper|kebab|baklava|wine|rakı|raki"),
    ("Community", r"meet|meetup|social|community|reception|celebrat|charity|fundrais|picnic|family|kids|children|"
                  r"buluşma|tanışma|sohbet|dernek|piknik"),
]


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-GB,en"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def server_data(page_html):
    marker = "__SERVER_DATA__ = "
    i = page_html.find(marker)
    if i < 0:
        return None
    obj, _ = json.JSONDecoder().raw_decode(page_html[i + len(marker):])
    return obj


def categorize(text):
    for name, pattern in CATEGORIES:
        if re.search(pattern, text, re.I):
            return name
    return "Culture"


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(s or "")).strip()


def canonical_url(url):
    m = re.search(r"-(\d{9,})(?:[/?]|$)", url or "")
    return f"https://www.eventbrite.co.uk/e/{m.group(1)}" if m else url


# Eventbrite "format" values that map cleanly onto our categories. Organisers pick these
# deliberately, so they beat keyword guesses. Vaguer formats ("Performance", "Other") fall through.
EVENTBRITE_FORMATS = {
    "Seminar or Talk": "Talk",
    "Conference": "Talk",
    "Class, Training, or Workshop": "Workshop",
    "Screening": "Film",
    "Festival or Fair": "Festival",
    "Party or Social Gathering": "Party",
    "Tour": "Tour",
    "Expo": "Business",
    "Networking": "Business",
}


def eventbrite_category(r, title, summary, tags):
    fmt = next((t.get("display_name") for t in r.get("tags", []) if t.get("prefix") == "EventbriteFormat"), None)
    text_cat = categorize(f"{title} {summary}")
    # Sport, comedy, official and business events are clear from their wording even when the format says otherwise.
    if text_cat in ("Sport", "Theatre & comedy", "Official & embassy", "Business"):
        return text_cat
    if fmt in EVENTBRITE_FORMATS:
        return EVENTBRITE_FORMATS[fmt]
    if text_cat != "Culture":
        return text_cat
    # Last resort: Eventbrite's broad category tags (e.g. "Performing & Visual Arts").
    return categorize(tags)


def from_eventbrite(r):
    tags = " ".join(t.get("display_name", "") for t in r.get("tags", []))
    title, summary = clean(r.get("name")), clean(r.get("summary"))
    if IRRELEVANT.search(title) or IRRELEVANT.search(summary):
        return None
    text_match = RELEVANT.search(title) or RELEVANT.search(summary)
    # An organiser's "Turkish" tag alone is unreliable (mis-tagged networking events), so a
    # tag-only match also needs Turkish-only letters in the title or summary.
    tag_match = "Turkish" in tags and TURKISH_LETTERS.search(f"{title} {summary}")
    if not (text_match or tag_match):
        return None
    if r.get("is_cancelled"):
        return None
    venue = r.get("primary_venue") or {}
    addr = venue.get("address") or {}
    area = next((l["name"] for l in r.get("locations", []) if l.get("type") == "neighbourhood" and l.get("name")), "")
    online = bool(r.get("is_online_event"))
    if not online and addr.get("city") and "london" not in (addr.get("city") or "").lower() \
            and "Greater London" not in [l.get("name") for l in r.get("locations", [])]:
        return None
    url = r.get("url") or ""
    try:
        lat, lng = round(float(addr["latitude"]), 6), round(float(addr["longitude"]), 6)
    except (KeyError, TypeError, ValueError):
        lat = lng = None
    return {
        "id": "eb-" + str(r.get("id")),
        "title": title,
        "start": r.get("start_date"),
        "end": r.get("end_date") or r.get("start_date"),
        "time": r.get("start_time") or "",
        "endTime": r.get("end_time") or "",
        "venue": "Online" if online else clean(venue.get("name")),
        "area": area,
        "address": clean(", ".join(x for x in [addr.get("address_1"), addr.get("postal_code")] if x)),
        "online": online,
        "lat": None if online else lat,
        "lng": None if online else lng,
        "category": eventbrite_category(r, title, summary, tags),
        "summary": summary[:600],
        "url": canonical_url(url),
        "image": (r.get("image") or {}).get("url") or "",
        "source": "Eventbrite",
    }


class EventbriteUnavailable(RuntimeError):
    pass


def scrape_eventbrite():
    found, pages_ok = {}, 0
    for term in SEARCH_TERMS:
        for page in range(1, PAGES_PER_TERM + 1):
            url = f"https://www.eventbrite.co.uk/d/united-kingdom--london/{term}/?page={page}"
            # Eventbrite sometimes answers a burst of requests with an empty first page.
            # Wait and ask again before treating the search as genuinely empty.
            results, data = [], None
            for attempt in range(3 if page == 1 else 1):
                if attempt:
                    time.sleep(5 * attempt)
                try:
                    data = server_data(fetch(url))
                except Exception as e:  # keep going: one bad page shouldn't sink the run
                    print(f"  ! {url}: {e}", file=sys.stderr)
                    data = None
                    continue
                results = (((data or {}).get("search_data") or {}).get("events") or {}).get("results") or []
                if results:
                    break
            if data is None:
                print(f"  ! {url}: no event data in page", file=sys.stderr)
                break
            pages_ok += 1
            kept = 0
            for r in results:
                ev = from_eventbrite(r)
                if ev:
                    found[ev["id"]] = ev
                    kept += 1
            print(f"  {term} p{page}: {len(results)} results, {kept} Turkish")
            if not results or kept == 0:
                break  # later pages only get less relevant
            time.sleep(1.5)
    if pages_ok == 0:
        # Every request failed (e.g. Eventbrite blocking this network). Writing a feed now would
        # silently drop every Eventbrite event from the site, so stop instead.
        raise EventbriteUnavailable("no Eventbrite search page could be loaded")
    return list(found.values())


# ---------- Sports fixtures (ESPN public scoreboard, no key) ----------
# Turkish clubs and national teams that play a match in London: European away games,
# "home" games played in London (e.g. Shakhtar Donetsk), and internationals at Wembley.
FIXTURE_LEAGUES = {
    "uefa.champions": "UEFA Champions League",
    "uefa.europa": "UEFA Europa League",
    "uefa.europa.conf": "UEFA Conference League",
    "uefa.wchampions": "UEFA Women's Champions League",
    "uefa.nations": "UEFA Nations League",
    "uefa.euroq": "European Championship qualifier",
    "fifa.worldq.uefa": "World Cup qualifier",
    "fifa.friendly": "International friendly",
    "fifa.friendly.w": "Women's international friendly",
}
FIXTURE_MONTHS_AHEAD = 5
TURKISH_TEAM = re.compile(
    r"galatasaray|fenerbah|be[sş]ikta[sş]|trabzon|ba[sş]ak[sş]ehir|samsun|g[oö]ztepe|kas[iı]mpa[sş]a|"
    r"rizespor|sivasspor|konyaspor|alanyaspor|antalyaspor|kayserispor|ey[uü]pspor|kocaelispor|gaziantep|"
    r"hatayspor|bodrum|^turkey\b|t[uü]rkiye", re.I)
TEAM_SPELLING = {  # ESPN drops Turkish letters; put them back
    "Fenerbahce": "Fenerbahçe", "Besiktas": "Beşiktaş", "Istanbul Basaksehir": "İstanbul Başakşehir",
    "Basaksehir": "Başakşehir", "Goztepe": "Göztepe", "Kasimpasa": "Kasımpaşa", "Turkey": "Türkiye",
    "Eyupspor": "Eyüpspor",
}
LONDON_STADIUMS = {  # venue -> (area, address)
    "stamford bridge": ("Fulham", "Fulham Road, SW6 1HS"),
    "wembley stadium": ("Wembley", "Wembley Stadium, HA9 0WS"),
    "emirates stadium": ("Holloway", "Hornsey Road, N7 7AJ"),
    "tottenham hotspur stadium": ("Tottenham", "782 High Road, N17 0BX"),
    "london stadium": ("Stratford", "Queen Elizabeth Olympic Park, E20 2ST"),
    "selhurst park": ("South Norwood", "Holmesdale Road, SE25 6PU"),
    "craven cottage": ("Fulham", "Stevenage Road, SW6 6HH"),
    "gtech community stadium": ("Brentford", "Lionel Road South, TW8 0RU"),
    "brentford community stadium": ("Brentford", "Lionel Road South, TW8 0RU"),
    "the valley": ("Charlton", "Floyd Road, SE7 8BL"),
    "the den": ("Bermondsey", "Zampa Road, SE16 3LN"),
}


def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "identity"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def scrape_fixtures():
    """Upcoming matches in London involving a Turkish team. Failures are logged and skipped."""
    found = {}
    now = dt.datetime.now(LONDON)
    months = []
    y, m = now.year, now.month
    for _ in range(FIXTURE_MONTHS_AHEAD):
        months.append(f"{y}{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    for league, comp in FIXTURE_LEAGUES.items():
        for month in months:
            url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/scoreboard?dates={month}&limit=500"
            try:
                data = fetch_json(url)
            except Exception as e:
                print(f"  ! {league} {month}: {e}", file=sys.stderr)
                continue
            for ev in data.get("events", []):
                comp_ = (ev.get("competitions") or [{}])[0]
                venue = comp_.get("venue") or {}
                vname = (venue.get("fullName") or "").strip()
                city = ((venue.get("address") or {}).get("city") or "")
                if "london" not in city.lower() and vname.lower() not in LONDON_STADIUMS:
                    continue
                sides = sorted(comp_.get("competitors") or [], key=lambda c: c.get("homeAway") != "home")
                names = [TEAM_SPELLING.get(c["team"]["displayName"], c["team"]["displayName"]) for c in sides]
                if len(names) != 2 or not any(TURKISH_TEAM.search(n) for n in names):
                    continue
                kickoff = dt.datetime.fromisoformat(ev["date"].replace("Z", "+00:00")).astimezone(LONDON)
                area, address = LONDON_STADIUMS.get(vname.lower(), ("", ""))
                link = next((l["href"] for l in ev.get("links", []) if "summary" in l.get("rel", []) or "gamecast" in l.get("rel", [])), "")
                found[ev["id"]] = {
                    "id": "fx-" + str(ev["id"]),
                    "title": f"{names[0]} v {names[1]}",
                    "start": kickoff.date().isoformat(),
                    "end": kickoff.date().isoformat(),
                    "time": kickoff.strftime("%H:%M"),
                    "endTime": "",
                    "venue": vname,
                    "area": area,
                    "address": address,
                    "online": False,
                    "category": "Sport",
                    "summary": f"{comp} match in London. Tickets are sold by the home club; away sections are usually allocated through the visiting club.",
                    "url": link,
                    "source": "ESPN fixtures",
                }
    print(f"  {len(found)} London fixture(s) with a Turkish team")
    return list(found.values())


# ---------- Londra Kültür Kulübü (londrakultur.co.uk) ----------
# A London culture club that posts Turkish-language meet-ups (exhibition visits, film and talk
# evenings). Its events page lists each event as a card:
#   <article class="card"> <h2><a href=LINK>TITLE</a></h2>
#   <div class="meta"><span>22 Kasım 2026 · 14:00 (Londra)</span><span>VENUE · ADDRESS</span><span>NOTE</span></div>
#   <p>SUMMARY</p> </article>
LONDRAKULTUR_URL = "https://londrakultur.co.uk/etkinlikler/"
TR_MONTHS = {"ocak": 1, "şubat": 2, "subat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "mayis": 5, "haziran": 6,
             "temmuz": 7, "ağustos": 8, "agustos": 8, "eylül": 9, "eylul": 9, "ekim": 10, "kasım": 11,
             "kasim": 11, "aralık": 12, "aralik": 12}
TR_DATE = re.compile(r"(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(\d{4})(?:\s*[·\-–,]\s*(\d{1,2})[:.](\d{2}))?")


def scrape_londrakultur():
    """Events from londrakultur.co.uk. Any failure is logged and the source is skipped."""
    found = []
    for page in range(1, 6):
        url = LONDRAKULTUR_URL if page == 1 else f"{LONDRAKULTUR_URL}page/{page}/"
        try:
            page_html = fetch(url)
        except Exception as e:
            if page == 1:
                print(f"  ! {url}: {e}", file=sys.stderr)
            break  # a missing page 2 just means there is only one page
        cards = re.findall(r'<article class="card">(.*?)</article>', page_html, re.S)
        if not cards:
            break
        for card in cards:
            link = re.search(r'<h2><a href="([^"]+)">(.*?)</a></h2>', card, re.S)
            img = re.search(r'<img[^>]+src="(https://[^"]+)"', card)
            spans = [clean(re.sub(r"<[^>]+>", " ", x)) for x in re.findall(r"<span>(.*?)</span>", card, re.S)]
            summary = re.search(r"</div>\s*<p>(.*?)</p>", card, re.S)
            if not link or not spans:
                continue
            m = TR_DATE.search(spans[0])
            month = TR_MONTHS.get(m.group(2).lower()) if m else None
            if not month:
                print(f"  ! londrakultur: unreadable date {spans[0]!r}", file=sys.stderr)
                continue
            start = dt.date(int(m.group(3)), month, int(m.group(1))).isoformat()
            venue, address = (spans[1].split(" · ", 1) + [""])[:2] if len(spans) > 1 else ("", "")
            # "Bankside, London SE1 9TG" -> area "Bankside"
            area = address.split(",")[0].strip() if "," in address else ""
            title = clean(re.sub(r"<[^>]+>", " ", link.group(2)))
            text = clean(re.sub(r"<[^>]+>", " ", summary.group(1))) if summary else ""
            note = spans[2] if len(spans) > 2 else ""
            found.append({
                "id": "lkk-" + link.group(1).rstrip("/").rsplit("/", 1)[-1],
                "title": title,
                "start": start,
                "end": start,
                "time": f"{int(m.group(4)):02d}:{m.group(5)}" if m.group(4) else "",
                "endTime": "",
                "venue": venue.strip(),
                "area": area,
                "address": address.strip(),
                "online": False,
                "category": categorize(f"{title} {text}"),
                "summary": (f"{text} {note}".strip())[:600],
                "url": link.group(1),
                "image": img.group(1) if img else "",
                "source": "Londra Kültür Kulübü",
            })
    print(f"  {len(found)} event(s)")
    return found


POSTCODE = re.compile(r"\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b", re.I)


def geocode_postcodes(postcodes):
    """Look up postcodes on postcodes.io (free, no key). Returns {postcode: (lat, lng)}."""
    out, todo = {}, sorted(set(postcodes))
    for i in range(0, len(todo), 100):
        body = json.dumps({"postcodes": todo[i:i + 100]}).encode()
        req = urllib.request.Request("https://api.postcodes.io/postcodes", data=body,
                                     headers={"Content-Type": "application/json", "User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                for item in json.load(r).get("result", []):
                    res = item.get("result")
                    if res:
                        out[item["query"]] = (round(res["latitude"], 6), round(res["longitude"], 6))
        except Exception as e:
            print(f"  ! postcodes.io: {e}", file=sys.stderr)
    # Retired postcodes (common for big institutions) still resolve through the terminated-postcodes API.
    for pc in todo:
        if pc in out:
            continue
        try:
            url = "https://api.postcodes.io/terminated_postcodes/" + urllib.parse.quote(pc)
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                res = json.load(r).get("result") or {}
            if res.get("latitude") is not None:
                out[pc] = (round(res["latitude"], 6), round(res["longitude"], 6))
        except Exception:
            print(f"  ! postcode not found: {pc}", file=sys.stderr)
    return out


def add_coordinates(curated, scraped):
    """Give curated events a lat/lng: explicit values win, then a scraped event at the same venue, then the postcode."""
    by_venue = {e["venue"].lower(): (e["lat"], e["lng"]) for e in scraped if e.get("lat") is not None}
    need_pc = {}
    for ev in curated:
        if ev.get("online") or ev.get("lat") is not None:
            continue
        hit = by_venue.get((ev.get("venue") or "").lower())
        if hit:
            ev["lat"], ev["lng"] = hit
            continue
        m = POSTCODE.search(ev.get("address") or "")
        if m:
            need_pc[ev["id"]] = m.group(1).upper()
    found = geocode_postcodes(need_pc.values()) if need_pc else {}
    for ev in curated:
        pc = need_pc.get(ev["id"])
        if pc in found:
            ev["lat"], ev["lng"] = found[pc]
        ev.setdefault("lat", None)
        ev.setdefault("lng", None)


def norm_title(t):
    return re.sub(r"[^a-z0-9ğüşöçı]+", "", t.lower())[:40]


# ---------- Event images ----------
# Listings without an image get the event page's share image (og:image / twitter:image).
# Results are cached in data/image_cache.json so pages aren't fetched every day.
IMAGE_FETCH_LIMIT = 30          # new pages to look at per run
IMAGE_RETRY_DAYS = 14           # look again at pages that had no image after this long
IMAGE_SKIP_HOSTS = ("getyourguide.", "espn.com")  # block automated access / no useful image
OG_IMAGE = re.compile(
    r'<meta[^>]+(?:property|name)=["\'](?:og:image(?::secure_url)?|twitter:image)["\'][^>]*content=["\']([^"\']+)["\']'
    r'|<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\'](?:og:image|twitter:image)["\']', re.I)


def safe_link(u, https_only=False):
    """Keep only absolute web links: scraped or hand-added data must never carry
    javascript:, data: or other schemes into the site's href/src attributes."""
    u = (u or "").strip()
    p = urllib.parse.urlparse(u)
    ok = ("https",) if https_only else ("http", "https")
    return u if p.scheme.lower() in ok and p.netloc and not re.search(r"[\s\x00-\x1f]", u) else ""


def looks_like_logo(image, page_url):
    """A site's own logo or default share picture, e.g. galleriesnow.net/.../GalleriesNow.png."""
    name = urllib.parse.urlparse(image).path.rsplit("/", 1)[-1].lower()
    host = urllib.parse.urlparse(page_url).hostname or ""
    parts = host.lower().removeprefix("www.").split(".")
    brand = parts[0] if parts else ""
    return bool(re.search(r"logo|favicon|default[-_]?(share|og|image)|placeholder", name)) or \
        (len(brand) > 3 and brand in re.sub(r"[^a-z0-9]", "", name))


def load_image_cache():
    rows = directus.get_items("teu_image_cache", fields="id,url,image,checked")
    return {r["url"]: {"id": r["id"], "image": r.get("image") or "", "checked": r.get("checked") or "1970-01-01"}
            for r in rows if r.get("url")}


def save_image_cache(cache, changed):
    if DRY_RUN or not changed:
        return
    new = [{"url": u, "image": cache[u]["image"], "checked": cache[u]["checked"]} for u in changed if "id" not in cache[u]]
    old = [{"id": cache[u]["id"], "image": cache[u]["image"], "checked": cache[u]["checked"]} for u in changed if "id" in cache[u]]
    directus.create_items("teu_image_cache", new)
    directus.update_items("teu_image_cache", old)


def fill_images(events, today):
    cache = load_image_cache()
    changed = []
    fetched = 0
    for ev in events:
        url = ev.get("url") or ""
        if ev.get("image") or not url.startswith("http") or any(h in url for h in IMAGE_SKIP_HOSTS):
            continue
        hit = cache.get(url)
        if hit and (hit.get("image") or (dt.date.fromisoformat(today) - dt.date.fromisoformat(hit["checked"])).days < IMAGE_RETRY_DAYS):
            ev["image"] = hit.get("image", "")
            continue
        if fetched >= IMAGE_FETCH_LIMIT:
            continue
        fetched += 1
        image = ""
        try:
            m = OG_IMAGE.search(fetch(url)[:200000])
            if m:
                cand = html.unescape(m.group(1) or m.group(2)).strip()
                cand = urllib.parse.urljoin(url, cand)
                if cand.startswith("https://"):
                    image = cand
        except Exception as e:
            print(f"  ! image lookup failed for {url}: {e}", file=sys.stderr)
        cache[url] = {**cache.get(url, {}), "image": image, "checked": today}
        changed.append(url)
        ev["image"] = image
    save_image_cache(cache, changed)
    # A page image shared by differently titled events (e.g. one news article announcing several
    # concerts) probably shows only one of them, so those events fall back to the placeholder.
    from_page = [e for e in events if e.get("image") and e.get("url") in cache]
    titles_by_image = {}
    for e in from_page:
        titles_by_image.setdefault(e["image"], set()).add(e["title"].strip().lower())
    for e in from_page:
        if len(titles_by_image[e["image"]]) > 1 or looks_like_logo(e["image"], e["url"]):
            e["image"] = ""
    print(f"  images: {sum(1 for e in events if e.get('image'))}/{len(events)} have one ({fetched} pages looked up)")


RECURRING_WINDOW_DAYS = 30   # how far ahead a bookable-any-day tour is shown
RECURRING_RECHECK_DAYS = 90  # drop a recurring listing nobody has re-checked for this long


def roll_recurring(curated, today):
    """Tours and other experiences bookable on any day have "recurring": true and a "checked" date
    (YYYY-MM-DD) instead of fixed dates. They are shown from today across a rolling window, and
    dropped once their "checked" date is older than RECURRING_RECHECK_DAYS, so a tour that stops
    running can't linger on the site."""
    out = []
    t = dt.date.fromisoformat(today)
    for ev in curated:
        if not ev.get("recurring"):
            out.append(ev)
            continue
        try:
            checked = dt.date.fromisoformat(ev.get("checked", ""))
        except ValueError:
            print(f"  ! recurring listing without a valid 'checked' date, skipped: {ev.get('id')}", file=sys.stderr)
            continue
        if (t - checked).days > RECURRING_RECHECK_DAYS:
            print(f"  ! recurring listing not re-checked for over {RECURRING_RECHECK_DAYS} days, dropped: {ev.get('id')}", file=sys.stderr)
            continue
        out.append({**ev, "start": today, "end": (t + dt.timedelta(days=RECURRING_WINDOW_DAYS)).isoformat()})
    return out


def apply_category_overrides(events):
    """teu_category_overrides fixes categories the automatic rules get wrong, e.g. an organiser
    filing a talk series as a party. Each rule has title_pattern (a regex) and/or match_id
    (an event id), plus the category; rules are tried in "sort" order and the first match wins."""
    rules = [{"id": r.get("match_id"), "title": r.get("title_pattern"), "category": r["category"]}
             for r in directus.get_items("teu_category_overrides", sort="sort") if r.get("category")]
    for ev in events:
        for rule in rules:
            by_id = rule.get("id") and rule["id"] == ev.get("id")
            by_title = rule.get("title") and re.search(rule["title"], ev.get("title", ""), re.I)
            if by_id or by_title:
                ev["category"] = rule["category"]
                break


def load_curated():
    """Hand-checked events from teu_curated_events (status "published"), in the scraper's shape."""
    out = []
    for row in directus.get_items("teu_curated_events", filter_={"status": {"_eq": "published"}}):
        ev = directus.from_directus_event(row)
        if row.get("checked"):
            ev["checked"] = str(row["checked"])[:10]
        if not ev.get("id") or not ev.get("title") or not (ev.get("start") or ev.get("recurring")):
            print(f"  ! curated event without id, title or start, skipped: {row.get('id')}", file=sys.stderr)
            continue
        out.append(ev)
    return out


def origin_of(ev):
    eid = ev.get("id") or ""
    if eid.startswith("eb-") and (ev.get("source") or "").lower() == "eventbrite":
        return "eventbrite"
    if eid.startswith("fx-"):
        return "fixtures"
    if eid.startswith("lkk-"):
        return "londrakultur"
    return "curated"


INDEXNOW_KEY = "d4a81eb03d4823d2518942b507d682a1"  # public by design: the same key is served at /<key>.txt
SITE_URL = (os.environ.get("SITE_URL") or "https://turkish-events-uk.vercel.app").rstrip("/")


def indexnow(paths):
    """Tell Bing, Yandex and other IndexNow engines which pages changed. Google doesn't use IndexNow;
    it reads the sitemap. Failure never stops the refresh."""
    if not paths:
        return
    host = urllib.parse.urlparse(SITE_URL).netloc
    body = json.dumps({"host": host, "key": INDEXNOW_KEY, "keyLocation": f"{SITE_URL}/{INDEXNOW_KEY}.txt",
                       "urlList": [f"{SITE_URL}{p}" for p in paths][:10000]}).encode()
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, method="POST",
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            print(f"IndexNow: {len(paths)} URL(s) submitted (HTTP {r.status})")
    except Exception as e:  # noqa: BLE001
        print(f"  ! IndexNow: {e}", file=sys.stderr)


MAX_ARCHIVE_SHARE = 0.5  # refuse to archive more than half the live events in one run


def sync_events(merged, excluded, today, stamp):
    """Store today's feed in teu_events. Events are never deleted: ones that dropped out of the
    feed are archived, so their pages and sitemap entries stay."""
    existing = {r["id"]: r for r in directus.get_items("teu_events", fields="id,status,slug,first_seen")}
    live_ids = {e["id"] for e in merged}
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

    rows = []
    for ev in merged:
        row = directus.to_directus_event({k: v for k, v in ev.items() if k not in ("checked", "note")})
        row.update({"status": "published", "last_seen": today, "archived_at": None, "origin": origin_of(ev)})
        if ev["id"] not in existing:
            row.update({"slug": directus.event_slug(ev["id"], ev["title"]), "first_seen": today})
        rows.append(row)

    gone = [r for r in existing.values() if r["status"] == "published" and r["id"] not in live_ids]
    published = sum(1 for r in existing.values() if r["status"] == "published")
    if published and len(gone) > MAX_ARCHIVE_SHARE * published and "--force" not in sys.argv:
        print(f"ERROR: {len(gone)} of {published} live events would be archived; that looks like a broken "
              "source, so nothing was changed. Re-run with --force if it is real.", file=sys.stderr)
        sys.exit(4)
    archive = [{"id": r["id"], "status": "hidden" if r["id"] in excluded else "archived", "archived_at": now}
               for r in gone]

    new = sum(1 for r in rows if r["id"] not in existing)
    print(f"Directus: {new} new, {len(rows) - new} updated, {len(archive)} archived")
    if DRY_RUN:
        print("Dry run: nothing written.")
        return
    directus.upsert("teu_events", rows)
    directus.update_items("teu_events", archive)
    directus.update_singleton("teu_settings", {"feed_updated": stamp, "feed_count": len(merged)})
    changed = [f"/events/{r['slug']}" for r in rows if r["id"] not in existing and r.get("slug")]
    changed += [f"/events/{existing[a['id']]['slug']}" for a in archive if existing[a["id"]].get("slug")]
    if changed:
        indexnow(["/", "/sitemap.xml", *changed])


def main():
    today = dt.datetime.now(LONDON).date().isoformat()
    print("Eventbrite:")
    try:
        scraped = scrape_eventbrite()
    except EventbriteUnavailable as e:
        print(f"ERROR: {e}. Feed left unchanged.", file=sys.stderr)
        sys.exit(3)

    print("Fixtures:")
    fixtures = scrape_fixtures()
    print("Londra Kültür Kulübü:")
    # Treated like fixtures: extra scraped sources that need geocoding by postcode.
    fixtures += scrape_londrakultur()

    # teu_exclusions: ids or URLs of scraped events judged not Turkish enough.
    excluded = {r["value"] for r in directus.get_items("teu_exclusions", fields="value")}
    scraped = [e for e in scraped if e["id"] not in excluded and e["url"] not in excluded]

    curated = load_curated()
    curated = roll_recurring(curated, today)
    for ev in curated:
        ev.setdefault("end", ev["start"])
        ev.setdefault("source", "Curated")
        ev.setdefault("online", False)
        ev.setdefault("category", categorize(f"{ev['title']} {ev.get('summary', '')}"))

    # Fixtures have a postcode but no coordinates, so geocode them like curated events.
    add_coordinates(curated + fixtures, scraped)
    scraped = scraped + fixtures

    apply_category_overrides(curated + scraped)
    print("Images:")
    fill_images(curated + scraped, today)

    # Curated first so hand-checked details win over scraped duplicates.
    merged, seen_keys = [], set()
    for ev in curated + scraped:
        if (ev.get("end") or ev["start"]) < today:
            continue
        key = (ev["start"], norm_title(ev["title"]))
        # Same link on the same day is the same event. A shared link alone isn't: one news
        # article can announce several concerts.
        url_key = (ev.get("url"), ev["start"]) if ev.get("url") else None
        # Organisers sometimes post one event twice under slightly different titles
        # (e.g. two listings of the same match screening): same day, time and venue is one event.
        slot_key = (ev["start"], ev["time"], ev["venue"].lower()) if ev.get("time") and ev.get("venue") and not ev.get("online") else None
        if key in seen_keys or (url_key and url_key in seen_keys) or (slot_key and slot_key in seen_keys):
            continue
        seen_keys.update({key, url_key, slot_key})
        merged.append(ev)

    for ev in merged:
        if "url" in ev:
            ev["url"] = safe_link(ev["url"])
        if "image" in ev:
            ev["image"] = safe_link(ev["image"], https_only=True)
    merged.sort(key=lambda e: (e["start"], e.get("time") or "99:99", e["title"]))
    stamp = dt.datetime.now(LONDON).isoformat(timespec="minutes")
    sync_events(merged, excluded, today, stamp)
    print(f"Feed has {len(merged)} events ({len(scraped) - len(fixtures)} from Eventbrite, "
          f"{len(fixtures)} from fixtures and club sites, {len(curated)} curated).")

if __name__ == "__main__":
    main()
