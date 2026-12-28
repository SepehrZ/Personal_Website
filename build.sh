#!/bin/sh
# Render and Vercel run this. It unpacks website.tgz into "public", the folder that goes online.
# Everything else in this repo is ignored, so old files can never end up on the site.
set -e
stop() { echo ""; echo "STOPPED: $1"; echo "FIX: $2"; echo ""; exit 1; }
count=0
for f in website*.tgz website*.tar website*.tar.gz; do
  if [ -f "$f" ]; then pack=$f; count=$((count + 1)); fi
done
[ "$count" -gt 0 ] || stop "website.tgz is missing." "Upload website.tgz to the main page of the GitHub repo, next to build.sh."
[ "$count" -eq 1 ] || stop "there is more than one website file: $(ls website*.t* | tr '\\n' ' ')" "Delete the old one on GitHub and keep only the newest."
rm -rf public
mkdir public
tar -xf "$pack" -C public || stop "$pack is broken." "Download it again and upload it again."
files=$(find public -type f | wc -l | tr -d ' ')
[ "$files" -eq 301 ] || stop "found $files files, expected 301." "Upload website.tgz and build.sh again, both from the same download."
# Vercel uses the sepehr.tech address, Render its own
if [ -n "$VERCEL" ]; then
  sed 's#https://sepehr-site.onrender.com/#https://sepehr.tech/#g' public/index.html > index.tmp
  mv index.tmp public/index.html
fi
echo "OK: website unpacked, $files files."
