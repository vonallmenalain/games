// Zapping
// =======
// Grosis alter Röhrenfernseher schaltet von selbst um. Alle paar Sekunden
// läuft ein anderer Kanal, und jeder stellt eine Aufgabe in einem Wort:
// SPRING! BAU! WISCH! FINGER WEG! Geschafft – weiter. Nicht geschafft – eine
// von drei Sicherungen brennt durch. Nach sechs Kanälen ist Sendepause, dann
// läuft alles schneller; nach zwölf kommt ein Spielfilm mit mehreren Hürden am
// Stück, der eine Sicherung zurückbringt.
//
// Jeder Kanal hat seinen eigenen Stil: Pixelgrafik, Film noir, Holzschnitt,
// Tusche, Neon, Scherenschnitt, Wetterkarte … Zusammen hält sie das Röhrenbild.
//
// Aufbau:
//   kernBauen()   die Regel, ohne Bild und Ton: das Programm aus der Saat, die
//                 21 Kanäle (KANAL), Punkte, Sicherungen, Tempo
//   pilotBauen()  der eingebaute Spieler (Vorführung, Prüfungen, Simulation)
//   BILD          je Kanal der vorgemalte Hintergrund und das bewegte Bild
//   Stube         Zimmer, Gerät, Kater, Licht: eigene Ebenen, nur bei Bedarf
//                 neu gemalt
//   Lauf          Eingabe, Takt, Aufzeichnung, Klang, Tafel
//
// Ein neuer Kanal braucht: KANAL.<id> im Kern (neu, schritt, ende, pilot) und
// BILD.<id> (licht, hg, mal). Alles andere kommt von selbst.
(() => {
  "use strict";
  const host = document.getElementById("zap-stage") || document.querySelector("[data-spiel=channelZap]");
  if (!host || document.body.dataset.page !== "zapping") return;

  // Der Zufall der Runde: gestellt vom Spiel, damit Gegner und Aufzeichnungen
  // dasselbe Programm sehen.
  const zufall = window.LernappZufall?.fuer?.("channelZap") || { fest: false, neu() {}, zahl: Math.random };

