/*
 * KOPFKOMMENTAR
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "fuchs") return;

  const host = document.querySelector("#fux-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Land und wer wann dazukommt (eine einzige Zahl, die
  // Saat). Schnee, Funken und Fell nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("foxHunt") || {
    fest: false, neu() {}, zahl: Math.random,
  };

