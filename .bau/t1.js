/*
 * apfelschuss.js – Apfelschuss.
 * ---------------------------------------------------------------------------
 * Ein altes Schweizer Reiseplakat, das lebt: der Marktplatz von Altdorf am
 * Fuss des grossen Bergs, in ein paar flachen Farben gedruckt wie eine
 * Lithografie. Rot sind auf dem ganzen Blatt nur die Äpfel. Tell kniet vorne
 * mit der Armbrust, Walter und Hedwig werfen Äpfel hoch.
 *
 * Gesteuert wird wie mit einer Schleuder, auf jedem Gerät gleich: irgendwo
 * aufsetzen, zurückziehen, loslassen. Der Zug gibt Richtung und Kraft (voll
 * nach ZUG_VOLL Bildpunkten; wer weiter zieht, zielt feiner). Mit der
 * Tastatur: ← → drehen, die Leertaste spannt, loslassen schiesst. Der Bolzen
 * fliegt schnell, aber sichtbar (K.V1), und fällt ein wenig (K.GB): Man muss
 * vorhalten. Nachladen dauert K.LADEN Schritte; wer vorher loslässt, schiesst,
 * sobald der Bolzen liegt.
 *
 * Fällt ein Apfel zu Boden, ist die Runde vorbei. Punkte: Der erste Apfel
 * eines Bolzens zählt 1, der zweite 2, der dritte 3 … – zwei auf einer Linie
 * geben 3, drei 6, vier 10. Die Gruppen sind so geworfen, dass es solche
 * Linien immer wieder für einen Augenblick gibt (linie: zuerst der Schuss,
 * dann die Bahnen dazu). Der goldene Apfel gibt K.GOLD dazu und darf fallen.
 *
 * Der Ablauf ist fest (PLAN), gewürfelt ist nur, was darin fliegt: einzelne
 * Äpfel, Paare, Hedwig, ein ganzer Korb, Der Schuss – dann der goldene
 * Apfel, Steine (daran prallt der Bolzen ab), das rollende Fass – Wind,
 * Pechtöpfe (nicht treffen!), das Wirtshausschild – die Lauben – und immer
 * mehr davon zusammen. Jeder fünfte Abschnitt ist Der Schuss: Stille,
 * Walter steht drüben mit dem Apfel auf dem Kopf, die Hand zittert, ein
 * einziger Bolzen. Daneben oder zu tief beendet die Runde (der Bolzen steckt
 * im Stamm, verletzt wird niemand). Nach jedem Schuss kommt ein neues Plakat:
 * Gold, Abend, Mondnacht, Föhn, Schnee, Nordlicht, Morgen.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in Metern, nur mit
 * Grundrechenarten und Wurzeln; jede Bahn ist eine Formel in der Zeit seit
 * dem Abwurf. Dieselbe Saat (zufall.js – im Turnier für alle dieselbe) und
 * dieselben Schüsse geben auf jedem Gerät denselben Lauf. Aufgezeichnet wird
 * alle drei Schritte (33 ms, geist.js): a, wohin die Armbrust zeigt (Grad),
 * b, wie weit sie gespannt ist (0 … 15), c der Schuss in diesen drei Schritten
 * ((Stärke · 2048 + Richtung) · 8 + Schritt 1 … 3, sonst 0), 4 nach dem Ende.
 * Beim Zuschauen rechnet das Spiel aus Saat und Schüssen Schritt für Schritt
 * neu. Die Gegner stehen als blasse Schützen auf dem Platz.
 *
 * Gemalt wird jedes Plakat einmal, in kleinen Stücken während des Spiels
 * (plakatHolen, malTakt), und dann nur noch hingelegt; auch das nächste ist
 * schon trocken, bevor es gebraucht wird.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "apfelschuss") return;

  const host = document.querySelector("#aps-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Würfe – was wann woher wohin fliegt. Schnitze, Saft
  // und Schnee nehmen Math.random, die Plakate eigene feste Saaten.
  const zufall = window.LernappZufall?.fuer?.("appleShot") || {
    fest: false, neu() {}, zahl: Math.random,
  };

