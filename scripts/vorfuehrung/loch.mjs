// Loch: Mitten in der Stadt sackt der erste Wolkenkratzer ins Loch.
export default {
  bereit: () => Boolean(window.LernappLoch?.bereit),
  stil: ".loc-breite, .loc-zahlen, .loc-pause { display: none !important; }",
  spiele: () => {
    const L = window.LernappLoch;
    L.halte(2444);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    L.scharf(2);
    L.autopilot(true);
    L.losGehts();
    // Zuerst ohne Bild, die letzten Sekunden mit allem, was dabei einstürzt
    L.vor(44);
    L.vorMitBild(4.15);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 0,
  guete: 76,             // Wiese und Fassaden sind sehr fein: Mit 88 wird das Bild ein Megabyte schwer
  // Im richtigen Augenblick stehen bleiben: Gezeichnet wird in voller Schärfe,
  // und ein Bild dauert ohne Grafikkarte mehrere Sekunden.
  bildWenn: () => {
    const L = window.LernappLoch;
    if (L.ms < 48200) return false;
    L.pause();
    return true;
  },
};
