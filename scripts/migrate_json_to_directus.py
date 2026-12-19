#!/usr/bin/env python3
"""One-time (re-runnable) import of the old JSON data files into the Directus teu_* collections.

Events: every event that ever appeared in data/events.json (read from git history) goes into
teu_events. Today's feed is "published"; events that dropped out are "archived" (their pages stay
and remain in the sitemap); ids listed in data/excluded.json are "hidden".

Run from the repo root:  python3 scripts/migrate_json_to_directus.py
"""
import datetime as dt
import json
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import teu_directus as d  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


def load(name, default):
    p = DATA / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def origin_of(ev):
    src = (ev.get("source") or "").lower()
    eid = ev.get("id") or ""
    if eid.startswith("eb-") and src == "eventbrite":
        return "eventbrite"
    if eid.startswith("fx-"):
        return "fixtures"
    if eid.startswith("lkk-"):
        return "londrakultur"
    return "curated"


def history():
    """[(commit date, events list)] oldest first, from every commit that touched data/events.json."""
    shas = subprocess.run(["git", "log", "--reverse", "--format=%H %cs", "--", "data/events.json"],
                          cwd=ROOT, capture_output=True, text=True, check=True).stdout.split("\n")
    out = []
    for line in filter(None, shas):
        sha, day = line.split()
        try:
            blob = subprocess.run(["git", "show", f"{sha}:data/events.json"], cwd=ROOT, capture_output=True,
                                  text=True, check=True).stdout
            feed = json.loads(blob)
        except (subprocess.CalledProcessError, json.JSONDecodeError):
            continue
        out.append((day, feed.get("events", []) if isinstance(feed, dict) else feed))
    return out


def migrate_events():
    excluded = set(load("excluded.json", []))
    current = load("events.json", {"events": []})["events"]
    current_ids = {e["id"] for e in current}
    latest, first_seen, last_seen = {}, {}, {}
    for day, events in history():
        for ev in events:
            latest[ev["id"]] = ev
            first_seen.setdefault(ev["id"], day)
            last_seen[ev["id"]] = day
    today = dt.date.today().isoformat()
    for ev in current:  # the working copy wins over history
        latest[ev["id"]] = ev
        first_seen.setdefault(ev["id"], today)
        last_seen[ev["id"]] = today

    rows = []
    for eid, ev in latest.items():
        if eid in current_ids:
            status, archived_at = "published", None
        elif eid in excluded or ev.get("url") in excluded:
            status, archived_at = "hidden", None
        else:
            status, archived_at = "archived", f"{last_seen[eid]}T23:59:00Z"
        row = d.to_directus_event({k: v for k, v in ev.items() if k not in ("checked",)})
        row.update({
            "status": status,
            "slug": d.event_slug(eid, ev["title"]),
            "origin": origin_of(ev),
            "first_seen": first_seen[eid],
            "last_seen": last_seen[eid],
            "archived_at": archived_at,
        })
        rows.append(row)
    c, u = d.upsert("teu_events", rows)
    by = {}
    for r in rows:
        by[r["status"]] = by.get(r["status"], 0) + 1
    print(f"teu_events: {c} created, {u} updated ({by})")


def migrate_curated():
    rows = []
    for ev in load("curated.json", []):
        row = d.to_directus_event(ev)
        row["status"] = "published"
        rows.append(row)
    print("teu_curated_events:", d.upsert("teu_curated_events", rows))


def migrate_small():
    ex = [{"value": v} for v in load("excluded.json", [])]
    print("teu_exclusions:", d.upsert("teu_exclusions", ex, pk="value"))

    existing = d.get_items("teu_category_overrides", fields="id")
    d.delete_items("teu_category_overrides", [r["id"] for r in existing])
    rules = []
    for i, r in enumerate(load("overrides.json", [])):
        rules.append({"sort": i + 1, "match_id": r.get("id"), "title_pattern": r.get("title"),
                      "category": r["category"], "note": r.get("note")})
    d.create_items("teu_category_overrides", rules)
    print("teu_category_overrides:", len(rules))

    existing = d.get_items("teu_image_cache", fields="id")
    d.delete_items("teu_image_cache", [r["id"] for r in existing])
    cache = [{"url": u, "image": v.get("image") or "", "checked": v.get("checked")}
             for u, v in load("image_cache.json", {}).items()]
    d.create_items("teu_image_cache", cache)
    print("teu_image_cache:", len(cache))

    posts = []
    for eid, p in load("instagram_posted.json", {}).items():
        posts.append({"event_id": eid, "design": p.get("design"), "slides": p.get("slides"),
                      "posted_at": p.get("posted_at"), "media_id": p.get("media_id"),
                      "permalink": p.get("permalink"), "location": p.get("location")})
    print("teu_instagram_posts:", d.upsert("teu_instagram_posts", posts, pk="event_id"))


def migrate_restaurants():
    data = load("restaurants.json", {"restaurants": []})
    rows = []
    for r in data["restaurants"]:
        row = {d.RESTAURANT_FIELD_MAP.get(k, k): v for k, v in r.items()}
        row["status"] = "published"
        rows.append(row)
    print("teu_restaurants:", d.upsert("teu_restaurants", rows))
    feed = load("events.json", {})
    d.update_singleton("teu_settings", {
        "feed_updated": feed.get("updated"),
        "feed_count": feed.get("count"),
        "restaurants_updated": data.get("updated"),
        "restaurants_criteria": data.get("criteria"),
    })
    print("teu_settings: updated")


def migrate_pages():
    html = (ROOT / "about.html").read_text(encoding="utf-8")
    main = re.search(r'<main[^>]*>(.*?)</main>', html, re.S).group(1)
    main = re.sub(r'<nav class="page-links".*?</nav>', "", main, flags=re.S)
    main = main.replace('href="explore.html"', 'href="/explore"').replace('href="./"', 'href="/"')
    main = re.sub(r"\n\s*\n\s*\n", "\n\n", main).strip()
    title = re.search(r"<title>(.*?)</title>", html).group(1).split(":")[0].strip()
    desc = re.search(r'<meta name="description" content="([^"]*)"', html).group(1)
    print("teu_pages:", d.upsert("teu_pages", [{"slug": "about", "status": "published", "title": title,
                                                "description": desc, "body": main}], pk="slug"))


if __name__ == "__main__":
    migrate_events()
    migrate_curated()
    migrate_small()
    migrate_restaurants()
    migrate_pages()
