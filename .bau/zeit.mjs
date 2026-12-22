// Bildzeiten: zeichnen + malTakt mit erzwungenem Rastern, über einen ganzen Pilotenlauf.
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const [n, A] of [["hoch", { w: 390, h: 844, dpr: 3, handy: true }], ["quer", { w: 1440, h: 900, dpr: 2, handy: false }]]) {
  const { seite, kontext } = await oeffne("apfelschuss", { ...A, port: 4325 });
  await seite.waitForTimeout(1500);
  const r = await seite.evaluate(() => {
    const H = window.LernappApfelschuss, st = H.state; H.halte(20261222); document.querySelector(".cm-bar-left .cm-icon-again")?.click(); H.autopilot({ saat: 3 }); H.losGehts();
    const c = document.querySelector(".aps-canvas"), x = c.getContext("2d");
    const d = [], lang = []; const t00 = performance.now();
    // Echtzeit nachgestellt: Zwischen zwei gemessenen Bildern liegen drei ungemessene Takte.
    while (!st.endet && performance.now() - t00 < 26000 && st.S.ms < 170000) {
      for (let i = 0; i < 6; i += 1) { H.takt(1 / 60); H.malTakt(); }
      const t0 = performance.now(); H.takt(1 / 60); H.zeichnen(); H.malTakt(); x.getImageData(0, 0, 1, 1); const t = performance.now() - t0;
      d.push(t); if (t > 20) lang.push([Math.round(t), Math.round(st.S.ms), st.S.A.typ, st.wechsel ? "wechsel" : "", st.wort ? "wort" : ""].join(" "));
    }
    const s = [...d].sort((a, b) => a - b);
    return { c: [c.width, c.height], n: d.length, mittel: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2), p50: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1), bis: Math.round(st.S.ms), lang: lang.slice(0, 24) };
  });
  console.log(n, JSON.stringify(r));
  await kontext.close();
}
await ende();
