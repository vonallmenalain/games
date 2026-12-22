// Bildzeiten: node .bau/mess.mjs – nur Rechnen (JS) und mit Rastern (readPixels erzwingt es).
import { oeffne, ende, fehler, bildzeit } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const lauf = async (w, h, dpr, handy, guete) => {
  const { seite, kontext } = await oeffne("klavierzuegler", { w, h, dpr, handy, port: 4320, vorher: () => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { if (window.__halt) return 0; return r(f); }; } });
  await seite.waitForTimeout(300);
  const e = await seite.evaluate((guete) => {
    window.__halt = true;
    const H = window.LernappKlavierzuegler, c = document.querySelector(".klz-canvas"), gl = c.getContext("webgl2");
    H.guete(guete); H.halte(7); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.state.einflug = 0; H.autopilot(true); H.losGehts();
    let ruf = 0, dreiecke = 0; const de = gl.drawElements.bind(gl); gl.drawElements = (m, n, a, b) => { ruf += 1; dreiecke += n / 3; de(m, n, a, b); };
    const px = new Uint8Array(4), nur = [], ganz = []; let schlimm = [];
    for (let i = 0; i < 420 && !H.state.endet; i += 1) {
      // Erst schnell in die Höhe: je Bild ein Sechzigstel, zwischendurch vorspulen.
      const t0 = performance.now(); H.takt(1 / 60); H.zeichnen(); const t1 = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t2 = performance.now();
      nur.push(t1 - t0); ganz.push(t2 - t0); if (t1 - t0 > 12) schlimm.push([i, H.state.S.kE, +(t1 - t0).toFixed(1)]);
      if (i % 3 === 0) for (let j = 0; j < 20; j += 1) H.takt(1 / 60);
    }
    const z = (l) => { const s = [...l].sort((a, b) => a - b); return { mittel: +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1) }; };
    return { flaeche: `${c.width}x${c.height}`, bilder: nur.length, k: H.state.S.kE, js: z(nur), ganz: z(ganz), aufrufe: Math.round(ruf / nur.length), dreiecke: Math.round(dreiecke / nur.length), schlimm: schlimm.slice(0, 8) };
  }, guete);
  console.log(w, h, dpr, "Güte", guete, JSON.stringify(e));
  await kontext.close();
};
await lauf(390, 844, 1, true, 1);
await lauf(390, 844, 3, true, 1);
await lauf(1440, 900, 1, false, 1);
{ const { seite, kontext } = await oeffne("kaminfeger", { w: 390, h: 844, dpr: 1, port: 4320 }); await seite.waitForTimeout(500); console.log("kaminfeger", JSON.stringify(await bildzeit(seite, 3))); await kontext.close(); }
{ const { seite, kontext } = await oeffne("klavierzuegler", { w: 390, h: 844, dpr: 1, port: 4320 }); await seite.waitForTimeout(2500); console.log("klavierzuegler", JSON.stringify(await bildzeit(seite, 3))); await kontext.close(); }
await ende(); if (fehler.length) process.exit(1);
