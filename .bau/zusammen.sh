#!/bin/sh
# Setzt klavierzuegler.js aus den Teilen in .bau/ zusammen.
cd "$(dirname "$0")" || exit 1
{ cat haupt1.js kern.js; echo; cat pilot.js haupt2.js; echo; cat grafik1.js; echo; cat grafik2.js; echo; cat grafik3.js; echo; cat grafik4.js; echo; cat grafik5.js haupt3.js; } > ../klavierzuegler.js
node --check ../klavierzuegler.js && wc -l ../klavierzuegler.js
