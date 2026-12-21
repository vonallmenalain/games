#!/bin/bash
# Browserläufe hintereinander statt alle zugleich (4 Kerne, 10 Agenten).
#   schwer.sh <befehl …>          einer von drei Plätzen
#   schwer.sh --allein <befehl …> alle Plätze (nur für Zeitmessungen, kurz halten!)
D=/tmp/claude-0/s/355052759298/scratchpad/bauplan/plaetze; mkdir -p "$D"
if [ "$1" = "--allein" ]; then shift
  exec 7>"$D/1" 8>"$D/2" 9>"$D/3"; flock 7; flock 8; flock 9
  timeout 300 "$@"; exit $?
fi
while true; do
  for n in 1 2 3; do
    exec 9>"$D/$n"
    if flock -n 9; then timeout 540 "$@"; exit $?; fi
  done
  sleep 1.5
done
