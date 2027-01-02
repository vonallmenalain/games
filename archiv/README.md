# Das Archiv

Spiele, die es in der App nicht mehr gibt. Sie sind am 2. Januar 2027
herausgekommen: Nach vielen Runden war klar, dass aus ihnen nichts mehr
wird. Ihr Code bleibt hier liegen, ausgeliefert wird davon nichts
(`netlify/build.mjs` bricht ab, wenn `archiv/` in `dist/` landet).

| Spiel | id | Ordner |
|---|---|---|
| [Boxbude](boxbude/) | `boxingBooth` | `boxbude` |
| [Burgbelagerung](burgbelagerung/) | `castleSiege` | `burgbelagerung` |
| [Champagner](champagner/) | `champagneTray` | `champagner` |
| [Die Welle](welle/) | `waveRide` | `welle` |
| [Dünnes Eis](duenneseis/) | `thinIce` | `duenneseis` |
| [Eiskanal](eiskanal/) | `iceRun` | `eiskanal` |
| [Fahnenschwinger](fahnenschwinger/) | `flagThrow` | `fahnenschwinger` |
| [Fischteich](fischteich/) | `fishPond` | `fischteich` |
| [Flipperturm](flipperturm/) | `flipperTower` | `flipperturm` |
| [Freitaucher](freitaucher/) | `freeDive` | `freitaucher` |
| [Geisselchlöpfer](geisselchloepfer/) | `whipCrack` | `geisselchloepfer` |
| [Hosenlupf](hosenlupf/) | `swissWrestling` | `hosenlupf` |
| [Jongleur](jongleur/) | `juggler` | `jongleur` |
| [Kranhafen](kranhafen/) | `craneHarbor` | `kranhafen` |
| [Lawinenpieps](lawinenpieps/) | `avalancheBeacon` | `lawinenpieps` |
| [Rundlauf](rundlauf/) | `tableRun` | `rundlauf` |
| [Schneemann im Sommer](schneemann/) | `summerSnowman` | `schneemann` |
| [Trychler](trychler/) | `bellRinger` | `trychler` |
| [Wanderfalke](wanderfalke/) | `falconDive` | `wanderfalke` |
| [Windschichten](ballon/) | `balloonRide` | `ballon` |
| [Zapping](zapping/) | `channelZap` | `zapping` |

## Was in einem Ordner liegt

| Datei | Was es ist |
|---|---|
| `<seite>.js` | das Spiel, unverändert |
| `<seite>.css` | sein Stil, herausgelöst aus `styles.css` |
| `bilder/`, `filme/`, `klang/` | seine Bilder und, wo es sie gab, Filme und eigene Aufnahmen |
| `vorfuehrung.mjs` | die Vorführung für seine Bilder (früher `scripts/vorfuehrung/<seite>.mjs`) |
| `pruefung.mjs` | sein Abschnitt aus `scripts/check-spiele.mjs` |
| `eintraege.md` | seine Zeilen aus `scripts/seiten-bauen.mjs`, `mini-games.js` und `klang.js`, mit den Klängen, die nur es brauchte |
| `README.md` | sein Abschnitt aus der README: die Regeln, wie es gerechnet und gezeichnet wird |

Der letzte Stand, in dem alle noch liefen, ist der Commit `23c7ae85`.

## Was von ihnen noch da ist

- **Die Datenbank.** Runden, Ranglisten und die Turniere, in denen sie
  vorkamen, sind nicht gelöscht. Darum stehen ihre ids weiter in
  `firestore.rules` (`miniSpiele`) und Titel und Einheit in `highscore.js`.
- **Die Liste `ARCHIV`** in `scripts/seiten-bauen.mjs` und `mini-games.js`.
  Sie sorgt dafür, dass die Spiele auch im Adminbereich nicht mehr
  auftauchen, dass eine alte Runde in der Aktivität ihren Titel behält und
  dass ein alter Link (`/boxbude`) auf die Startseite führt.
  `scripts/pruefen.mjs` (9b) passt auf, dass sonst keine Spur bleibt.

## Ein Spiel zurückholen

1. `git mv archiv/<seite>/<seite>.js .`, die Bilder nach `bilder/`, Filme
   nach `filme/`, Aufnahmen nach `klang/` und `vorfuehrung.mjs` nach
   `scripts/vorfuehrung/<seite>.mjs`.
2. Jedes Stück aus `eintraege.md` wieder an seinen Ort setzen und den
   Inhalt von `<seite>.css` in `styles.css`.
3. Die Zeile aus `ARCHIV` nehmen, in `scripts/seiten-bauen.mjs` und in
   `mini-games.js`.
4. `pruefung.mjs` in `scripts/check-spiele.mjs` einsetzen, die Zahl der
   Klangplätze anpassen (`scripts/pruefen.mjs` und 4q in
   `scripts/check-spiele.mjs`).
5. `FASSUNG` erhöhen, `npm run bauen`, `npm run pruefen`.
