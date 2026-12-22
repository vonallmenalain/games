#!/bin/bash
# setzt trychler.js aus den Bauteilen zusammen
cd /home/user/games-trychler/.bau
cat teile/1-kopf.js kern.js <(echo) pilot.js teile/3-lauf.js teile/4-flaeche.js teile/5-orte.js teile/6-figuren.js teile/7-zeichnen.js teile/8-ablauf.js > ../trychler.js
node --check ../trychler.js
