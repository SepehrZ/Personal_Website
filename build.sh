#!/bin/sh
# Render and Vercel run this. It unpacks website.tgz into "public", the folder that goes online.
# Everything else in this repo is ignored, so old files can never end up on the site.
set -e
stop() { echo ""; echo "STOPPED: $1"; echo "FIX: $2"; echo ""; exit 1; }
# Every website file has a line inside with its build time and its number of files.
# If there are several, like "website (1).tgz", the newest one is used.
stamp() { tar -xOf "$1" robots.txt 2>/dev/null | sed -n 's/^# build \([0-9]*\) files \([0-9]*\).*/\1 \2/p' | head -n 1; }
pack=""; newest=0; expected=0
for f in website*.tgz website*.tar website*.tar.gz; do
  [ -f "$f" ] || continue
  info=$(stamp "$f")
  time=${info%% *}
  [ -n "$time" ] || time=1
  if [ "$time" -gt "$newest" ]; then newest=$time; pack=$f; expected=${info##* }; fi
done
[ -n "$pack" ] || stop "website.tgz is missing." "Upload website.tgz to the main page of the GitHub repo, next to build.sh."
[ -n "$expected" ] || stop "$pack is an old version." "Upload the newest website.tgz."
rm -rf public
mkdir public
tar -xf "$pack" -C public || stop "$pack is broken." "Download it again and upload it again."
files=$(find public -type f | wc -l | tr -d ' ')
[ "$files" -eq "$expected" ] || stop "found $files files, expected $expected." "Download website.tgz again and upload it again."
sed '/^# build /d' public/robots.txt > robots.tmp && mv robots.tmp public/robots.txt
# Vercel uses the sepehr.tech address, Render its own
if [ -n "$VERCEL" ]; then
  sed 's#https://sepehr-site.onrender.com/#https://sepehr.tech/#g' public/index.html > index.tmp
  mv index.tmp public/index.html
fi
echo "OK: $pack unpacked, $files files, build $newest."
