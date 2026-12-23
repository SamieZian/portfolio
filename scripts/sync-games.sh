#!/usr/bin/env bash
# Copy the latest Honk Arcade games into the portfolio and re-apply the portfolio patches.
# Run from the repo root after every HonkArcade update:  bash scripts/sync-games.sh
set -euo pipefail
SRC="${HONK_SRC:-$HOME/Desktop/HonkArcade}"
DST="public/games"
SLUGS="trust-issues honk-royale sneeze-sumo wobble-waiter honk-city rickshaw-rampage"

for s in $SLUGS; do
  rsync -a --delete --exclude '.DS_Store' "$SRC/games/$s/play/" "$DST/$s/play/"
done
rsync -a --delete --exclude '.DS_Store' "$SRC/games/shared/" "$DST/shared/"
rsync -a --exclude '.DS_Store' "$SRC/assets/img/" "$DST/img/"
cp "$SRC/favicon.svg" "$DST/honk.svg"

python3 - "$DST" $SLUGS <<'EOF'
import pathlib, re, sys
dst, slugs = pathlib.Path(sys.argv[1]), sys.argv[2:]
SNIPPET = ('  <!-- Vercel Web Analytics: each load of this page counts as one play of the game -->\n'
           '  <script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>\n'
           '  <script defer src="/_vercel/insights/script.js"></script>\n')
for s in slugs:
    p = dst / s / "play" / "index.html"
    h = p.read_text()
    h = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="https://sampathake.in/games/{s}">', h)
    h = h.replace('href="/favicon.svg"', 'href="/games/honk.svg"')
    if "/_vercel/insights/script.js" not in h:
        h = h.replace("</head>", SNIPPET + "</head>", 1)
    p.write_text(h)
# no ads on the portfolio build (fake ad screen only with ?ads=mock)
ads = dst / "rickshaw-rampage/play/src/ads.js"
a = ads.read_text()
a2 = re.sub(r"\n(\s*)return 'mock';", r"\n\1return params.get('ads') === 'mock' ? 'mock' : 'none'; // portfolio build: no ads", a, count=1)
assert a2 != a or "portfolio build" in a, "ads.js patch did not apply"
ads.write_text(a2)
print("patched", len(slugs), "play pages + ads.js")
EOF

python3 scripts/honk_extract.py
echo "Done. Check the level counts in src/content/blog and run: npm run build"
