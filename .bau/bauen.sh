#!/bin/bash
cd /home/user/games-motte/.bau && cat kopf.js kern.js <(echo) pilot.js spiel.js bild1.js bild2.js bild3.js huelle.js > ../motte.js && node --check ../motte.js && wc -l ../motte.js
