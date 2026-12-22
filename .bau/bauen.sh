#!/bin/sh
# Setzt fuchs.js aus den Teilen zusammen.
cd "$(dirname "$0")" && cat teile/00-kopf.js kern.js teile/10-spiel.js teile/40-atlas.js teile/50-gl.js teile/60-bild.js teile/70-einfach.js teile/90-ablauf.js > ../fuchs.js && node --check ../fuchs.js && wc -l ../fuchs.js
