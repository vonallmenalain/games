// Drei erfundene Gegner mit derselben Saat: Bild und Zeit.
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
for (const [n, w, h, dpr, handy] of [["h", 390, 844, 2, true], ["q", 1440, 900, 1, false]]) {
  const { seite, kontext } = await oeffne("musketier", { w, h, dpr, handy, port: 4323 });
  await seite.waitForFunction(() => window.LernappMusketier?.state.S);
  console.log(await seite.evaluate(() => {
    const H = window.LernappMusketier, st = H.state, K = H.K;
    window.requestAnimationFrame = () => 0;
    const bahnen = [];
    const los = () => { H.halte(4711); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.losGehts(); };
    for (const [spaet, leer] of [[60, 0], [190, 1], [260, 1]]) {
      los(); const p = []; let n = 0;
      while (!st.endet && st.S.ms < 12000) { const d = H.kern.pilot(st.S, spaet); if (d) H.tippe(d); else if (leer && n % 211 === 200) H.tippe(1); n++; H.takt(1 / 90); const i = Math.floor(st.S.ms / 33); while (p.length <= i) p.push({ ...st.ziel }); }
      bahnen.push({ p, punkte: st.S.punkte, fehl: st.S.fehl, tipps: st.S.tipps, dauer: st.S.ms });
    }
    const S0 = st.S;
    const namen = ["Anna", "Beat", "Carla"], farben = ["#2f9bff", "#19b36b", "#b04cff"];
    const laeufe = bahnen.map((b) => ({ saat: 4711, dauer: b.dauer, ort: (ms) => b.p[Math.min(b.p.length - 1, Math.max(0, Math.round(ms / 33)))] }));
    window.LernappGeist.orte = () => laeufe.map((l, i) => ({ lauf: l, name: namen[i], farbe: farben[i], blass: 1 }));
    los();
    while (st.S.ms < 9000) { const d = H.kern.pilot(st.S, 40); if (d) H.tippe(d); H.takt(1 / 60); H.zeichnen(); }
    void S0;
    return JSON.stringify(bahnen.map((b) => ({ punkte: b.punkte, fehl: b.fehl, tipps: b.tipps }))) + " saat " + window.LernappZufall?.fuer?.("musketeer")?.saat?.();
  }));
  await seite.waitForTimeout(500);
  await seite.screenshot({ path: `/tmp/claude-0/s/355052759298/scratchpad/mus/g-${n}.png` });
  await kontext.close();
}
await ende();
