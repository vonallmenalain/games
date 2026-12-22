/*
 * klavierzuegler.js – Klavierzügler.
 * ---------------------------------------------------------------------------
 * Ein Puppenhaus in echtem 3D: Hinter jedem Fenster liegt ein Zimmer, in dem
 * jemand wohnt. Davor hängt ein Balken an zwei Seilen, darauf steht ein
 * Konzertflügel auf Rollen – und zwei Zügelmänner ziehen ihn hinauf, immer
 * weiter, durch sechs Häuser, die übereinander stehen.
 *
 * Der Balken steigt von selbst (tempo(), je höher, desto schneller). Links
 * halten hebt das linke Ende, rechts halten das rechte (K.ZUG); beide Seiten
 * zusammen: Es geht schneller hinauf (K.BEIDE). Eine Neigung bleibt, bis man
 * gegenhält – und auf der Schräge rollt das Stück mit seiner ganzen Trägheit
 * zur tiefen Seite. Rollt es über das Ende hinaus (K.RAND), fällt es.
 *
 * Offene Fenster sind Löcher: Steht das Stück davor, fällt es in die falsche
 * Wohnung. In jedem fünften Stockwerk (K.GOLD_ALLE) winkt im goldenen Fenster
 * die Kundschaft: Wer das Stück davor bringt, liefert ab, bekommt ein
 * Trinkgeld – umso mehr, je rascher es ging – und das nächste Stück. Fass,
 * Badewanne, Standuhr und Käselaib rollen jedes auf seine Art (STUECKE).
 *
 * Punkte: jeder Meter einer, dazu die Trinkgelder.
 *
 * Alles kommt einzeln und an fester Stelle dazu (FEST, TERRASSE): offene
 * Fenster im 2. Stock, das goldene im 5., Rollläden im Takt im 8., die Tauben
 * im 11., die Böe im 16., das Seil, das nachgibt, im 21. Danach mischt die
 * Saat; stockBauen sucht dabei immer zuerst den Weg, den man rollen kann,
 * und stellt die offenen Fenster darum herum.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten
 * und Wurzeln: Dieselbe Saat (zufall.js) und dieselben Züge geben auf jedem
 * Gerät denselben Lauf. Gezogen wird auf den Schritt genau; die Aufzeichnung
 * (geist.js) fasst je drei Schritte (33 ms) in eine Probe: c hält für jeden
 * davon links und rechts als Bits, dazu 64, wenn hier Schluss war. a und b
 * sagen, wo das Stück ist (in Zentimetern). Wer einen Lauf anschaut, sieht
 * ihn daraus Schritt für Schritt neu entstehen.
 *
 * Das Bild (WebGL 2): Jedes Stockwerk ist ein einziges Netz, im Voraus
 * gebaut (stockSchritte, je Bild ein Fenster); die Muster und Papierfiguren
 * werden beim Laden einmal gemalt (musterMalen). Das Auge steht auf der Höhe
 * des Balkens: Dort decken sich Stück und Fenster genau, und in die Zimmer
 * darüber schaut man von unten hinein. Ohne WebGL zeichnet maleFlach ein
 * einfacheres Bild derselben Welt.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "klavierzuegler") return;

  const host = document.querySelector("#klz-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Haus – welche Fenster offen stehen und was am Balken
  // rüttelt. Funken, Staub und Schnee nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("pianoHoist") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

