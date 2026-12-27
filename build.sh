#!/bin/sh
# Copies only known website file types into "public". Everything else stays private and is listed in the build log.
set -e
rm -rf public
mkdir public
cp -P ./*.html ./*.css ./*.js robots.txt public/
for d in */; do
  d=${d%/}
  case "$d" in public|tests|node_modules) continue ;; esac
  cp -RP "./$d" public/
done
# the bait records are made here, because 240 files are too many to upload by hand
mkdir -p public/vault/records
awk -v out=public/vault/records -f records.awk
find public -name '.*' ! -name . -prune -exec rm -rf {} +
find public -type d \( -iname tests -o -name node_modules \) -prune -exec rm -rf {} +
find public -type l -print -exec rm -f {} +
find public -type f ! \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.woff2' -o -name '*.png' -o -name '*.jpg' -o -name '*.gif' -o -name '*.webp' -o -name '*.svg' -o -name '*LICENSE.txt' -o -path 'public/robots.txt' -o -path 'public/vault/*.txt' \) -print -exec rm -f {} +
for f in index.html monitor/index.html hotel-front-desk/index.html date-converter/index.html vault/env.txt vault/config.txt vault/db.txt vault/api.txt vault/vault.js vault/records/240.html; do
  test -f "public/$f"
done
