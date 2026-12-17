#!/usr/bin/env bash
# Re-record the scraper parity fixture.
#
# Usage: scripts/parity/record.sh /path/to/reverb-scrapper
#
# Runs the scraper's serial-matcher pytest files with record_plugin.py and
# writes packages/core/tests/fixtures/scraper-parity.json. The scraper repo is
# private; CI only replays the committed fixture.
set -euo pipefail

SCRAPER="${1:?usage: record.sh /path/to/reverb-scrapper}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
OUT="$REPO/packages/core/tests/fixtures/scraper-parity.json"

SHA="$(git -C "$SCRAPER" rev-parse --short=8 HEAD)"
DATE="$(date -u +%Y-%m-%d)"

cd "$SCRAPER"
PYTHONPATH="$HERE" \
PARITY_OUT="$OUT" \
PARITY_SCRAPER_SHA="$SHA" \
PARITY_RECORDED_AT="$DATE" \
  .venv/bin/python -m pytest -q -p record_plugin -p no:cacheprovider --no-header \
    tests/test_serial_matcher.py \
    tests/test_serial_matcher_coverage.py \
    tests/test_serial_matcher_prs_boundaries.py \
    tests/test_serial_format_docs.py \
    tests/test_serial_recall.py

echo "wrote $OUT (scraper $SHA)"
