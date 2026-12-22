// Bildzeiten: Zeichnen je Bild mit erzwungenem Rastern, dazu der Vorrat und die Welle.
const BP = "/tmp/claude-0/s/355052759298/scratchpad/bauplan";
const { oeffne, ende, bildzeit } = await import(`${BP}/seite.mjs`);
for (const [n, w, h, dpr, handy] of [["hoch", 390, 844, 3, true], ["quer", 1440, 900, 2, false]]) {
  const { seite, kontext } = await oeffne("jahreszeiten", { w, h, dpr, handy, port: 4326 });
  await seite.waitForTimeout(700);
  const r = await seite.evaluate(() => {
    const J = window.LernappJahreszeiten, st = J.state;
    J.halte(7); document.querySelector(".cm-bar-left .cm-icon-again").click();
    window.requestAnimationFrame = () => 0;
    J.autopilot(true); J.losGehts();
    const c = document.querySelector(".jhz-canvas").getContext("2d");
    const z = [], we = [], vo = [], tk = [];
    for (let i = 0; i < 900 && !st.endet; i += 1) {
      const t0 = performance.now(); J.takt(1 / 60); const t1 = performance.now();
      const welle = Boolean(st.welle);
      J.zeichnen(); c.getImageData(0, 0, 1, 1); const t2 = performance.now();
      J.vorratTakt(); c.getImageData(0, 0, 1, 1); const t3 = performance.now();
      if (i < 30) continue;
      tk.push(t1 - t0); (welle ? we : z).push(t2 - t1); vo.push(t3 - t2);
    }
    const q = (l) => { l.sort((a, b) => a - b); return { n: l.length, mittel: +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1), p95: +l[Math.floor(l.length * 0.95)].toFixed(1), max: +l[l.length - 1].toFixed(1) }; };
    return { takt: q(tk), ruhig: q(z), welle: q(we), vorrat: q(vo), px: [J.view.pw, J.view.ph], m: J.view.m, x: st.S.x };
  });
  console.log(n, JSON.stringify(r));
  await kontext.close();
}
await ende(); process.exit(0);
