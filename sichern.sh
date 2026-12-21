#!/bin/bash
# Zwischenstände aller Spiele als Eltern-Commits in den Arbeitsbranch hängen (Baum = main), damit nichts verloren geht,
# falls der Container verschwindet. Nur solange noch kein PR offen ist (Datei $BP/halt beendet die Schleife).
cd /home/user/games || exit 1
BP=/tmp/claude-0/s/355052759298/scratchpad/bauplan; Z=claude/amazing-mendel-u6c0k2; alt=""
einmal() {
  git fetch -q origin main; git fetch -q origin "$Z" 2>/dev/null && fern=$(git rev-parse FETCH_HEAD) || fern=""
  export GIT_INDEX_FILE=$BP/../sicher.index; rm -f "$GIT_INDEX_FILE"
  git --work-tree="$BP" add -A -f . 2>/dev/null; plan=$(git write-tree); unset GIT_INDEX_FILE
  heads=$(git for-each-ref --format='%(objectname)' 'refs/heads/spiel/')
  neu="$heads"; [ "$neu" = "$alt" ] && return
  pc=$(echo "Bauplan (Zwischenstand)" | git commit-tree "$plan")
  p=(); [ -n "$fern" ] && p+=(-p "$fern"); p+=(-p "$(git rev-parse origin/main)" -p "$pc"); for h in $heads; do p+=(-p "$h"); done
  c=$(printf 'Zwischenstand der neuen Spiele (nur gesichert, Dateien unverändert)\n' | git commit-tree "$(git rev-parse origin/main^{tree})" "${p[@]}")
  git push -q origin "$c:refs/heads/$Z" && alt="$neu" && echo "$(date +%T) gesichert $c"
}
if [ "$1" = "--einmal" ]; then einmal; exit; fi
while [ ! -e "$BP/halt" ]; do einmal; sleep 900; done
