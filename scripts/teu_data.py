"""Export and import the hand-edited Turkish Events UK data as JSON files, so the refresh
tasks can edit a file and push it back to Directus.

  python3 scripts/teu_data.py export curated     > /tmp/curated.json
  python3 scripts/teu_data.py import curated     /tmp/curated.json [--dry-run]

Datasets (file shape matches the old data/*.json files):
  curated       teu_curated_events      list of events; missing from the file -> status "draft"
  excluded      teu_exclusions          list of ids/URLs; missing -> deleted
  overrides     teu_category_overrides  list of {"title"|"id", "category", "note"}; replaced in order
  restaurants   teu_restaurants         {"updated", "criteria", "restaurants": [...]}; missing -> "archived"

Events themselves (teu_events) are written only by scripts/update_events.py and are never deleted.
Needs DIRECTUS_TOKEN (the "Turkish Events UK Service" token); see scripts/teu_directus.py.
"""
import json
import sys

import teu_directus as d

DRY = "--dry-run" in sys.argv


def say(msg):
    print(msg, file=sys.stderr)


# ---------- export ----------

def export_curated():
    out = []
    for row in d.get_items("teu_curated_events", filter_={"status": {"_eq": "published"}}, sort="start"):
        ev = d.from_directus_event(row)
        if row.get("checked"):
            ev["checked"] = str(row["checked"])[:10]
        if row.get("note"):
            ev["note"] = row["note"]
        out.append(ev)
    return out


def export_excluded():
    return [r["value"] for r in d.get_items("teu_exclusions", fields="value", sort="value")]


def export_overrides():
    out = []
    for r in d.get_items("teu_category_overrides", sort="sort"):
        rule = {}
        if r.get("match_id"):
            rule["id"] = r["match_id"]
        if r.get("title_pattern"):
            rule["title"] = r["title_pattern"]
        rule["category"] = r["category"]
        if r.get("note"):
            rule["note"] = r["note"]
        out.append(rule)
    return out


SYSTEM = {"status", "date_created", "date_updated", "user_created", "user_updated", "sort"}


def export_restaurants():
    s = d.get_singleton("teu_settings")
    rows = d.get_items("teu_restaurants", filter_={"status": {"_eq": "published"}}, sort="name")
    back = {v: k for k, v in d.RESTAURANT_FIELD_MAP.items()}
    rest = [{back.get(k, k): v for k, v in r.items() if k not in SYSTEM and v is not None} for r in rows]
    return {"updated": s.get("restaurants_updated"), "criteria": s.get("restaurants_criteria"),
            "count": len(rest), "restaurants": rest}


# ---------- import ----------

def import_curated(data):
    if not isinstance(data, list):
        raise SystemExit("curated: expected a JSON list of events")
    rows = []
    for ev in data:
        if not ev.get("id") or not ev.get("title"):
            raise SystemExit(f"curated: every event needs an id and a title: {ev}")
        row = d.to_directus_event(ev)
        row["status"] = "published"
        rows.append(row)
    ids = {r["id"] for r in rows}
    gone = [{"id": r["id"], "status": "draft"} for r in d.get_items("teu_curated_events", fields="id,status")
            if r["id"] not in ids and r["status"] == "published"]
    say(f"curated: {len(rows)} published, {len(gone)} moved to draft")
    if not DRY:
        d.upsert("teu_curated_events", rows)
        d.update_items("teu_curated_events", gone)


def import_excluded(data):
    values = sorted({str(v) for v in data})
    have = {r["value"] for r in d.get_items("teu_exclusions", fields="value")}
    add = [{"value": v} for v in values if v not in have]
    drop = [v for v in have if v not in values]
    say(f"excluded: {len(add)} added, {len(drop)} removed")
    if not DRY:
        d.create_items("teu_exclusions", add)
        d.delete_items("teu_exclusions", drop)


def import_overrides(data):
    rules = [{"sort": i + 1, "match_id": r.get("id"), "title_pattern": r.get("title"),
              "category": r["category"], "note": r.get("note")} for i, r in enumerate(data)]
    say(f"overrides: {len(rules)} rules")
    if not DRY:
        d.delete_items("teu_category_overrides", [r["id"] for r in d.get_items("teu_category_overrides", fields="id")])
        d.create_items("teu_category_overrides", rules)


def import_restaurants(data):
    if not isinstance(data, dict) or not isinstance(data.get("restaurants"), list):
        raise SystemExit('restaurants: expected {"updated", "criteria", "restaurants": [...]}')
    rows = []
    for r in data["restaurants"]:
        if not r.get("id") or not r.get("name"):
            raise SystemExit(f"restaurants: every entry needs an id and a name: {r.get('name')}")
        row = {d.RESTAURANT_FIELD_MAP.get(k, k): v for k, v in r.items() if k not in SYSTEM}
        row["status"] = "published"
        rows.append(row)
    ids = {r["id"] for r in rows}
    gone = [{"id": r["id"], "status": "archived"} for r in d.get_items("teu_restaurants", fields="id,status")
            if r["id"] not in ids and r["status"] == "published"]
    say(f"restaurants: {len(rows)} published, {len(gone)} archived")
    if not DRY:
        d.upsert("teu_restaurants", rows)
        d.update_items("teu_restaurants", gone)
        d.update_singleton("teu_settings", {"restaurants_updated": data.get("updated"),
                                            "restaurants_criteria": data.get("criteria")})


EXPORT = {"curated": export_curated, "excluded": export_excluded, "overrides": export_overrides,
          "restaurants": export_restaurants}
IMPORT = {"curated": import_curated, "excluded": import_excluded, "overrides": import_overrides,
          "restaurants": import_restaurants}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2 or args[0] not in ("export", "import") or args[1] not in EXPORT:
        raise SystemExit(__doc__)
    if args[0] == "export":
        json.dump(EXPORT[args[1]](), sys.stdout, ensure_ascii=False, indent=1)
        print()
    else:
        if len(args) < 3:
            raise SystemExit("import needs a file")
        with open(args[2], encoding="utf-8") as f:
            IMPORT[args[1]](json.load(f))
        if DRY:
            say("Dry run: nothing written.")


if __name__ == "__main__":
    main()
