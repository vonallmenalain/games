#!/bin/bash
# Setzt roesselsprung.js aus den Teilen zusammen.
cd "$(dirname "$0")"
cat teile/10-kopf.js kern.js <(echo) teile/20-zustand.js teile/30-netze.js <(echo) teile/40-licht.js <(echo) teile/45-zweid.js teile/50-bild.js <(echo) teile/51-gl.js <(echo) teile/60-ablauf.js > ../roesselsprung.js
node --check ../roesselsprung.js && wc -l ../roesselsprung.js
