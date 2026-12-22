cd /home/user/games-zapping
timeout 60 node .bau/drahttast.mjs > /tmp/claude-0/s/355052759298/scratchpad/z-draht.txt 2>&1
timeout 100 node .bau/foto.mjs /tmp/claude-0/s/355052759298/scratchpad/zs.png 844,390,2,1,start 390,844,3,1,lauf:18.6+31+52+63:21 1440,900,2,0,lauf:26+52:33 > /tmp/claude-0/s/355052759298/scratchpad/z-foto.txt 2>&1
timeout 200 node scripts/filme-aufnehmen.mjs --standbild zapping --port 4429 > /tmp/claude-0/s/355052759298/scratchpad/z-film.txt 2>&1
PORT=4329 timeout 170 node /tmp/claude-0/s/355052759298/scratchpad/bauplan/teillauf.mjs 4g97 > /tmp/claude-0/s/355052759298/scratchpad/z-teil.txt 2>&1
echo fertig
