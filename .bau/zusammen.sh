#!/bin/sh
# Setzt apfelschuss.js aus seinen Teilen zusammen (nur während des Baus).
cd /home/user/games-apfelschuss/.bau && cat t1.js kern.js t2.js t3.js t4.js t5.js > ../apfelschuss.js && node --check ../apfelschuss.js && wc -c ../apfelschuss.js
