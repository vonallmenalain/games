/*
 * musketier.js – Musketier.
 * ---------------------------------------------------------------------------
 * Ein Fechter allein gegen die ganze Garde, gemalt wie ein Plakat: farbiges
 * Papier, eine riesige Sonne, schwarze Tusche. Auf zwei geschwungenen
 * Treppen kommen die Gegner von links und rechts auf ihn zu, und jeder
 * Treffer spritzt Farbe aufs Blatt – der Kampf malt das Bild.
 *
 * Zwei Eingaben: Links tippen (linke Bildhälfte, A, Pfeil links) sticht nach
 * links, rechts nach rechts. Ein Stich trifft nur, wer in Reichweite steht
 * (K.R; am Boden gezeichnet, der Gegner leuchtet auf). Wer ins Leere sticht,
 * stolpert und steht kurz offen – beim zweiten Mal kurz danach länger
 * (K.STOLPER). Wer einen zu lange in Reichweite lässt (frist), wird
 * getroffen: Ende. Ein Stich darf dem Gegner einen Hauch vorauseilen
 * (K.PUFFER).
 *
 * Punkte: jeder Stich, der trifft, einer; wer einen Gegner ganz an der
 * goldenen Spitze der Reichweite erwischt (K.TIP), bekommt zwei. Jeder
 * Streich im Duell einer, der letzte K.MEISTER dazu.
 *
 * Die Gegner, jeder an seiner Silhouette und seiner Farbe zu erkennen und
 * zuerst allein (NEU im Kern):
 *
 *   Gardist         blau    ein Stich
 *   Hauptmann       gold    gross, mit Federbusch: zwei Stiche
 *   Mantelträger    violett springt nach dem ersten Stich über den Musketier
 *                           auf die andere Seite
 *   Messerwerfer    grün    bleibt stehen und wirft: Das Messer im richtigen
 *                           Moment zurückschlagen, dann trifft es ihn selbst
 *   Schildträger    türkis  erst offen, wenn er ausholt
 *   Läufer          pink    doppelt so schnell wie die andern
 *
 * Nach den Gegnern eines Bogens (K.JE_BOGEN) kommt ein Duell mit einem
 * Meister: Klingen fallen links und rechts herab, in steigendem Takt, und
 * jede wird auf ihrer Seite pariert. Dann ein neues Blatt: Schlosshof,
 * Ballsaal, Dächer im Gewitter, Wehrgang, Nebelsee, das rote Blatt – und
 * wieder von vorn, immer schneller (beat).
 *
 * Der Fahrplan (wer wann von wo) kommt aus der Saat (zufall.js) und hängt nur
 * an der Spielzeit: Im Turnier haben alle denselben. Nie wird mehr als einer
 * zugleich fällig, und zwischen zweien bleibt immer Zeit für einen Stich.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS). Aufgezeichnet werden nur
 * die Tipps (geist.js: a wie viele, b im wievielten Schritt der letzte + 1,
 * c 1 links, 2 rechts, dazu 10, sobald er getroffen ist); beim Zuschauen
 * entsteht der Lauf aus der Saat und denselben Tipps Schritt für Schritt neu.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "musketier") return;

  const host = document.querySelector("#mus-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Fahrplan der Gegner. Kleckse, Funken und Federn
  // nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("musketeer") || {
    fest: false, neu() {}, zahl: Math.random,
  };

