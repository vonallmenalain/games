/*
 * einhornsalon.js – Einhornsalon: Bild und Finger. Die Regeln: einhornsalon-logik.js,
 * der Rahmen: vier.js.
 */
(() => {
  "use strict";
  const STAND = "?v=1";
  const L = window.LernappVierLogik;
  if (document.body?.dataset?.page !== "einhornsalon" || !L || !window.LernappVier) return;

  function buehne(ctx) {
    const { W, wirt, plan, meine } = ctx;
    const s = W.szene(wirt);
    const funken = W.glitzer();
    const finger = W.finger(wirt, {
      ab: (f) => { const p = meine[f.halb]; ctx.ereignis(p, "tipp"); ctx.setze(p, 1); ctx.klang("plopp", { hoehe: 1 + f.halb * 0.2 }); },
      auf: (f) => ctx.setze(meine[f.halb], 0),
    });
    const mitte = (platz) => [s.b * (0.125 + platz * 0.25), s.h * 0.6];
    return {
      zeichne(w, dt) {
        const g = s.frisch();
        for (let p = 0; p < 4; p += 1) {
          const [x, y] = mitte(p);
          const mein = meine.includes(p);
          const F = W.FARBEN[plan.leute[p].farbe];
          g.fillStyle = mein ? F.hell : "#5b4a92";
          g.fillRect(x - s.b * 0.12, 80, s.b * 0.24, s.h - 100);
          const zieht = mein ? ctx.eigen(p) : w.zieh[p];
          W.figurMalen(g, plan.leute[p].tier, plan.leute[p].farbe, x, y, Math.min(s.b * 0.2, 200) * (zieht ? 1.1 : 1));
          g.fillStyle = F.farbe;
          g.font = "800 40px system-ui";
          g.textAlign = "center";
          g.fillText(`${w.zahl[p]} / ${plan.ziel[p]}`, x, y + 60);
        }
        funken.male(g, dt);
      },
      effekt(art, [platz]) { if (art === "puff") { const [x, y] = mitte(platz); funken.streu({ x, y: y - 80, form: ["stern", "herz"] }); } },
      halt() { finger.halt(); s.halt(); },
    };
  }

  window.LernappVier.starte({
    logik: L,
    stand: STAND,
    unter: "Vier schmutzige Einhörner, vier Stationen: waschen, flechten, beschlagen, schmücken. Den Wunsch des Einhorns sieht nur das andere Tablet.",
    held: "einhornsalon/kachel",
    grund: "einhornsalon/karte",
    musik: { karte: "", runde: "" },
    rolle: () => ({ symbol: "\u{1F449}", text: "Tippe!" }),
    buehne,
  });
})();
