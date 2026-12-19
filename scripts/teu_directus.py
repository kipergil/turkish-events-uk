"""Small Directus REST client for the Turkish Events UK collections (standard library only).

Every collection lives under the "turkish_events_uk" folder in Directus and is prefixed teu_.
Configure with:
  DIRECTUS_URL    default https://directus-kips-u25134.vm.elestio.app
  DIRECTUS_TOKEN  the "Turkish Events UK Service" token (read/write on teu_* only)
"""
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

URL = (os.environ.get("DIRECTUS_URL") or "https://directus-kips-u25134.vm.elestio.app").rstrip("/")
TOKEN = os.environ.get("DIRECTUS_TOKEN", "")

# Field names differ slightly between the old JSON files and Directus (snake_case, and
# "group" is avoided because Directus uses it as a query keyword).
EVENT_FIELD_MAP = {"endTime": "end_time"}
RESTAURANT_FIELD_MAP = {"group": "restaurant_group"}
EVENT_FIELDS = ["title", "start", "end", "time", "end_time", "venue", "area", "address", "online", "category",
                "summary", "url", "image", "source", "lat", "lng", "recurring", "schedule", "duration", "price",
                "language"]


class DirectusError(RuntimeError):
    pass


def _request(method, path, body=None, params=None, attempts=3):
    url = f"{URL}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    headers = {"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "turkish-events-uk-job"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    for attempt in range(attempts):
        req = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:500]
            if e.code >= 500 and attempt + 1 < attempts:
                time.sleep(3 * (attempt + 1))
                continue
            raise DirectusError(f"{method} {path}: {e.code} {detail}") from None
        except urllib.error.URLError as e:
            if attempt + 1 < attempts:
                time.sleep(3 * (attempt + 1))
                continue
            raise DirectusError(f"{method} {path}: {e}") from None


def get_items(collection, fields="*", filter_=None, sort=None):
    params = {"limit": "-1", "fields": fields}
    if filter_:
        params["filter"] = json.dumps(filter_)
    if sort:
        params["sort"] = sort
    return (_request("GET", f"/items/{collection}", params=params) or {}).get("data") or []


def get_singleton(collection):
    return (_request("GET", f"/items/{collection}") or {}).get("data") or {}


def update_singleton(collection, data):
    return _request("PATCH", f"/items/{collection}", body=data)


def create_items(collection, items, chunk=100):
    for i in range(0, len(items), chunk):
        _request("POST", f"/items/{collection}", body=items[i:i + chunk])


def update_items(collection, items, pk="id", chunk=100):
    """Each item carries its own primary key; Directus applies each item's own changes."""
    for i in range(0, len(items), chunk):
        part = items[i:i + chunk]
        for it in part:
            if pk != "id" and pk not in it:
                raise ValueError(f"missing {pk}")
        _request("PATCH", f"/items/{collection}", body=part)


def delete_items(collection, keys):
    if keys:
        _request("DELETE", f"/items/{collection}", body=list(keys))


def upsert(collection, items, pk="id"):
    """Create the items that don't exist yet and update the rest. Returns (created, updated)."""
    if not items:
        return 0, 0
    existing = {str(r[pk]) for r in get_items(collection, fields=pk)}
    new = [it for it in items if str(it[pk]) not in existing]
    old = [it for it in items if str(it[pk]) in existing]
    create_items(collection, new)
    update_items(collection, old, pk=pk)
    return len(new), len(old)


# ---------- slugs ----------
TR = str.maketrans({"ç": "c", "Ç": "c", "ğ": "g", "Ğ": "g", "ı": "i", "İ": "i", "ö": "o", "Ö": "o",
                    "ş": "s", "Ş": "s", "ü": "u", "Ü": "u", "&": " and "})


def slugify(text, max_len=60):
    s = unicodedata.normalize("NFKD", (text or "").translate(TR))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    if len(s) > max_len:
        s = s[:max_len].rsplit("-", 1)[0]
    return s or "event"


def event_slug(event_id, title):
    """URL slug for /events/<slug>: readable title plus a short stable hash of the id, so two
    events with the same title never collide. Set once when an event is first stored."""
    return f"{slugify(title)}-{hashlib.sha1(event_id.encode()).hexdigest()[:6]}"


def to_directus_event(ev):
    out = {EVENT_FIELD_MAP.get(k, k): v for k, v in ev.items()}
    for k in ("start", "end", "checked"):
        if out.get(k) == "":
            out[k] = None
    for k in ("time", "end_time"):
        if out.get(k) is None:
            out[k] = ""
    return out


def from_directus_event(row):
    """Directus row -> the event dict shape the scraper and site scripts use (camelCase endTime)."""
    ev = {k: row.get(k) for k in ["id"] + EVENT_FIELDS if row.get(k) not in (None, "")}
    if row.get("end_time"):
        ev["endTime"] = ev.pop("end_time")
    ev.setdefault("time", "")
    ev.setdefault("online", bool(row.get("online")))
    if row.get("recurring"):
        ev["recurring"] = True
    else:
        ev.pop("recurring", None)
    return ev


if __name__ == "__main__":  # quick connectivity check
    try:
        print(len(get_items("teu_events", fields="id")), "events")
    except DirectusError as e:
        print(e, file=sys.stderr)
        sys.exit(1)
