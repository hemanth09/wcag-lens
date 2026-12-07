#!/bin/sh
# Packages dist/ as wcag-lens.zip for the Chrome Web Store.
#
# The zip is reproducible: the same commit always gives the same bytes, so anyone
# can check a published build against the one CI makes from the source (R8).
# File times, permissions and order are fixed, and hidden files are left out.
set -eu
export TZ=UTC LC_ALL=C

rm -f wcag-lens.zip
cd dist
find . -type f ! -path '*/.*' ! -path './__MACOSX/*' -exec chmod 644 {} + -exec touch -t 198001010000 {} +
find . -type f ! -path '*/.*' ! -path './__MACOSX/*' | sed 's|^\./||' | sort | zip -X -D -q ../wcag-lens.zip -@
cd ..
echo "wcag-lens.zip SHA-256: $(shasum -a 256 wcag-lens.zip | cut -d' ' -f1)"
