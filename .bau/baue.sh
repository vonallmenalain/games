#!/bin/bash
cd /home/user/games-zapping/.bau/t && cat 0kopf.js 1kern.js 2hilfen.js 3bilder.js 4bilder.js 5bilder.js 6*.js 7*.js 8*.js > ../../zapping.js 2>/dev/null; node --check ../../zapping.js && wc -l ../../zapping.js
