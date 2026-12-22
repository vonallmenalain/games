#!/bin/bash
cd /home/user/games-kaleidoskop
cat .bau/teil1.js .bau/kern.js <(echo) .bau/pilot.js .bau/teil3.js .bau/teil4.js .bau/teil5.js .bau/teil6.js > kaleidoskop.js && node --check kaleidoskop.js
