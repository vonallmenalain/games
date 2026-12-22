// Bildzeiten: Rechnen + Zeichnen (gemessen mit einem Lesen aus der Leinwand)
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const formen = { hoch: { w: 390, h: 844, dpr: 3 }, quer: { w: 1440, h: 900, dpr: 2, handy: false }, klein: { w: 390, h: 844, dpr: 1 } };
const [welche = "hoch,quer", bis = "20", suche = "", saat = "12"] = process.argv.slice(2);
for (const f of welche.split(",")) {
  const { seite, kontext } = await oeffne("fuchs", { ...formen[f], port: 4328, suche });
  const r = await seite.evaluate(async ([bis, saat]) => {
    const L = window.LernappFuchs; L.halte(saat); L.neu(); L.messen();
    const S = () => L.state.S, { gl } = L.bild(), px = new Uint8Array(4), c2 = gl ? null : document.querySelector(".fux-canvas").getContext("2d");
    const lies = () => (gl ? gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) : c2.getImageData(0, 0, 1, 1));
    L.autopilot(true); L.losGehts();
    const js = [], ganz = []; let n = 0;
    while (S().ms < bis * 1000 && !S().aus) {
      L.autopilot(true); 
      const e = L.kern.pilot(S()); L.autopilot(false);
      for (let i = 0; i < 6 && !S().aus; i += 1) {
        L.lenke(i * 0.0167 < e[1] ? e[0] : e[2]);
        const t0 = performance.now(); L.takt(0.0167); L.zeichnen(); const t1 = performance.now();
        if (n % 6 === 0) { lies(); ganz.push(performance.now() - t0); }
        js.push(t1 - t0); n += 1;
      }
    }
    const m = (a) => { const s = [...a].sort((x, y) => x - y); return { mittel: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1) }; };
    return { t: S().ms / 1000, px: `${L.view.pw}×${L.view.ph}`, rechnen: m(js), mitRastern: m(ganz) };
  }, [Number(bis), Number(saat)]);
  console.log(f, JSON.stringify(r)); await kontext.close();
}
await ende();
