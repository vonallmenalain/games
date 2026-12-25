// Ohne Bremsen: Der eingebaute Fahrer rast voll beladen durch die Stadt am
// Vulkan, und vor ihm fliegt gerade ein Haus in die Luft.
export default {
  bereit: () => Boolean(window.LernappOhneBremsen?.bereit),
  stil: ".ohb-hud, .ohb-ansage, .ohb-pause { display: none !important; }",
  spiele: () => {
    const L = window.LernappOhneBremsen;
    L.halte(20261224);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    L.scharf(1.35);
    L.autopilot(true);
    L.losGehts();
    L.vor(41.9);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 0,
  guete: 72,             // Pflaster und Glut sind sehr fein: Mit 88 wird das Bild ein Megabyte schwer
  // Im richtigen Augenblick stehen bleiben: Gezeichnet wird in voller Schärfe,
  // und ein Bild dauert ohne Grafikkarte mehrere Sekunden.
  bildWenn: () => {
    const L = window.LernappOhneBremsen;
    if (L.ms < 42000) return false;
    L.pause();
    return true;
  },
};
