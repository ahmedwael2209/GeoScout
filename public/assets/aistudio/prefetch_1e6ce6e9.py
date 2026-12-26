"""
Download rock photos and short descriptions ONCE (needs internet) so the app also works offline.
Sources: Wikipedia (text, CC BY-SA 4.0) and Wikimedia Commons (photos; each keeps its own author and licence,
shown under the photo in the app).

  python prefetch.py                     # every rock in data/rocks.json
  python prefetch.py granite basalt      # only these rocks
  python prefetch.py --photos 5 --force  # more photos / download again

Before running: put your e-mail in CONTACT below (Wikimedia asks every script to identify itself).
After running, open the app and delete any photo you do not like (edit data/rocks.json: remove its entry
from "images" and delete the file in static/rocks/<rock>/).
"""
import argparse
import json
import pathlib
import re
import time
import urllib.parse

import requests

CONTACT = "ahmed.wael.awb@gmail.com"
UA = {"User-Agent": f"GeoScoutSchoolProject/1.0 (student capstone project; {CONTACT})"}
BASE = pathlib.Path(__file__).resolve().parent
DATA = BASE / "data" / "rocks.json"
IMG_DIR = BASE / "static" / "rocks"
COMMONS = "https://commons.wikimedia.org/w/api.php"
WIKI_TITLES = {"conglomerate": "Conglomerate (geology)", "garnet_schist": "Schist"}
BAD_WORDS = ("map", "diagram", "logo", "flag", "icon")
EXT = {"image/jpeg": ".jpg", "image/png": ".png"}
PAUSE = 0.6


def get(url, **params):
    r = requests.get(url, params=params or None, headers=UA, timeout=25)
    r.raise_for_status()
    return r


def strip_html(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()


def file_meta(page):
    ii = (page.get("imageinfo") or [{}])[0]
    meta = ii.get("extmetadata") or {}

    def val(k):
        return strip_html((meta.get(k) or {}).get("value", ""))

    return {"title": page.get("title", ""), "url": ii.get("thumburl") or ii.get("url"), "page": ii.get("descriptionurl", ""),
            "credit": val("Artist") or val("Credit"), "license": val("LicenseShortName"),
            "mime": ii.get("mime", ""), "width": ii.get("width", 0)}


def wiki_summary(title):
    return get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_"), safe="")).json()


def commons_file(filename):
    j = get(COMMONS, action="query", titles="File:" + filename, prop="imageinfo",
            iiprop="url|extmetadata|size|mime", iiurlwidth=800, format="json").json()
    pages = list((j.get("query") or {}).get("pages", {}).values())
    return file_meta(pages[0]) if pages and pages[0].get("imageinfo") else None


def commons_search(term, limit=10):
    j = get(COMMONS, action="query", generator="search", gsrsearch=f"{term} filetype:bitmap", gsrnamespace=6,
            gsrlimit=limit, prop="imageinfo", iiprop="url|extmetadata|size|mime", iiurlwidth=800, format="json").json()
    pages = sorted((j.get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    return [file_meta(p) for p in pages if p.get("imageinfo")]


def good_extra(meta, tokens):
    t = meta["title"].lower()
    return (meta["mime"] == "image/jpeg" and meta["width"] >= 600 and all(w in t for w in tokens)
            and not any(b in t for b in BAD_WORDS))


def process(k, rock, photos, force):
    if rock.get("images") and not force:
        print(f"[skip] {k}: already has photos (use --force to download again)")
        return False
    name = k.replace("_", " ")
    title = WIKI_TITLES.get(k, name.capitalize())
    candidates, seen = [], set()

    try:
        s = wiki_summary(title)
        rock["wiki"] = {"title": s.get("title", title), "extract": s.get("extract", ""),
                        "url": ((s.get("content_urls") or {}).get("desktop") or {}).get("page", ""),
                        "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}
        orig = (s.get("originalimage") or {}).get("source")
        if orig:
            meta = commons_file(urllib.parse.unquote(orig.rstrip("/").split("/")[-1]))
            if meta and meta["mime"] in EXT:
                candidates.append(meta)
        time.sleep(PAUSE)
    except Exception as e:
        print(f"[warn] {k}: Wikipedia summary failed: {e}")

    tokens = name.lower().split()
    for term in (f"{name} rock", f"{name} specimen"):
        try:
            candidates += [m for m in commons_search(term) if good_extra(m, tokens)]
            time.sleep(PAUSE)
        except Exception as e:
            print(f"[warn] {k}: Commons search '{term}' failed: {e}")

    folder = IMG_DIR / k
    folder.mkdir(parents=True, exist_ok=True)
    for old in list(folder.glob("*.jpg")) + list(folder.glob("*.png")):
        old.unlink()
    images = []
    for meta in candidates:
        if len(images) >= photos:
            break
        if meta["title"] in seen or not meta.get("url"):
            continue
        seen.add(meta["title"])
        try:
            r = requests.get(meta["url"], headers=UA, timeout=40)
            r.raise_for_status()
            ext = EXT.get(r.headers.get("Content-Type", "").split(";")[0].strip())
            if not ext:
                continue
            fn = f"{len(images) + 1}{ext}"
            (folder / fn).write_bytes(r.content)
            images.append({"file": fn, "credit": meta["credit"], "license": meta["license"], "page": meta["page"]})
            time.sleep(PAUSE)
        except Exception as e:
            print(f"[warn] {k}: download failed: {e}")
    rock["images"] = images
    print(f"[ok] {k}: {len(images)} photos, text {'yes' if rock.get('wiki') else 'no'}")
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("rocks", nargs="*", help="rock keys (default: all)")
    ap.add_argument("--photos", type=int, default=4)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    if "YOUR_EMAIL" in CONTACT:
        print("Note: edit CONTACT at the top of prefetch.py and put your e-mail (Wikimedia policy).")
    data = json.load(open(DATA, encoding="utf-8"))
    keys = args.rocks or list(data)
    for k in keys:
        if k not in data:
            print(f"[skip] {k}: not in data/rocks.json")
            continue
        process(k, data[k], args.photos, args.force)
        json.dump(data, open(DATA, "w", encoding="utf-8"), indent=2, ensure_ascii=False)  # save after every rock
    print("\nDone. Start the app and check the photos.")


if __name__ == "__main__":
    main()
