"""pytest plugin: record every match_serial call the scraper's tests make.

Loaded with `-p record_plugin` (PYTHONPATH must include this directory). It
wraps reverb_scraper.serial_matcher.match_serial before the test modules
import it, then dumps one JSON vector per distinct input at exit.

The output is the golden fixture for packages/core/tests/scraperParity.test.ts.
Only inputs and decoded fields are written (no listing data).
"""

import atexit
import json
import os

import reverb_scraper.serial_matcher as sm

DEFAULT_TODAY_YEAR = int(os.environ.get("PARITY_TODAY_YEAR", "2026"))

_orig = sm.match_serial
_seen: dict[str, dict] = {}


def _wrap(text, brand, listing_year=None, model_hint=None, today_year=None):
    ty = DEFAULT_TODAY_YEAR if today_year is None else today_year
    result = _orig(text, brand, listing_year, model_hint, ty)
    vec_in = {
        "text": text,
        "brand": brand,
        "listingYear": listing_year,
        "modelHint": model_hint,
        "todayYear": ty,
    }
    key = json.dumps(vec_in, sort_keys=True)
    if key not in _seen:
        _seen[key] = {
            "in": vec_in,
            "out": None
            if result is None
            else {
                "year": result.decoded_year,
                "month": result.decoded_month,
                "day": result.decoded_day,
                "format": result.brand_format,
                "tier": result.confidence_tier,
            },
        }
    return result


sm.match_serial = _wrap


@atexit.register
def _dump() -> None:
    out_path = os.environ["PARITY_OUT"]
    vectors = sorted(_seen.values(), key=lambda v: json.dumps(v["in"], sort_keys=True))
    payload = {
        "scraperSha": os.environ.get("PARITY_SCRAPER_SHA", "unknown"),
        "recordedAt": os.environ.get("PARITY_RECORDED_AT", "unknown"),
        "vectors": vectors,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=1, ensure_ascii=False)
        fh.write("\n")
