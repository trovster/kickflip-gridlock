#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for pair in favicon-32:32 apple-touch-icon:180 icon-192:192 icon-512:512; do
  rsvg-convert -w "${pair#*:}" brand/icon.svg > "public/assets/ui/${pair%:*}.png"
done
rsvg-convert -w 1860 brand/logo.svg | magick png:- -quality 94 public/assets/ui/logo.webp
