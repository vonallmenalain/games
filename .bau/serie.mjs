// node .bau/serie.mjs '[{"n":"a","w":390,"h":844,"dpr":2,"t":[0,8]},{"n":"b","tod":"feuer"},…]' – alles in einem Browserlauf
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
const D = "/tmp/claude-0/s/355052759298/scratchpad/motte";
const kleben = (aus, m, l) => execFileSync("python3", ["/home/user/games-motte/.bau/kleben.py", aus, String(m), ...l]);
for (const b of JSON.parse(process.argv[2])) {
  const { n, w = 390, h = 844, dpr = 2, t = [], saat = 7919, tod = "", suche = "", m = 0.66, art = { lese: 40, mut: 90 }, hilfe = true } = b;
  const { seite, kontext } = await oeffne("motte", { w, h, dpr, handy: w < 900, port: 4322, suche });
  await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0, null, { timeout: 20000 });
  await seite.evaluate((s) => {
    window.requestAnimationFrame = () => 0; window.setTimeout = () => 0;
    const H = window.LernappMotte; H.view.fest = true; H.halte(s); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.view.cssW = 0;
    window.dispatchEvent(new Event("resize"));
    const st = document.createElement("style"); st.textContent = ".mot-stage:not([data-phase=intro]) .mot-prompt{display:none}"; document.head.append(st);
  }, saat);
  const l = [];
  for (const z of t) {
    const r = await seite.evaluate(({ z, art, hilfe }) => {
      const H = window.LernappMotte, st = H.state;
      if (!hilfe) st.neuling = false;
      if (z > 0 && st.phase === "bereit") { H.autopilot(art); H.losGehts(); }
      if (z > 0) while (st.S.ms < z * 1000 && !st.endet) H.takt(1 / 60); else for (let i = 0; i < 40; i += 1) H.takt(1 / 60);
      H.zeichnen();
      return [st.S.ms, st.S.punkte, st.grund, st.S.W.szenen.filter((s) => s.t0 <= st.S.ms && s.t1 + 1500 > st.S.ms).map((s) => s.name).join("+"), st.S.n];
    }, { z, art, hilfe });
    console.log(n, z, JSON.stringify(r));
    await seite.screenshot({ path: `${D}/${n}-${z}.png` }); l.push(`${n}-${z}`);
  }
  if (tod) {
    const r = await seite.evaluate((grund) => {
      const H = window.LernappMotte, st = H.state;
      H.autopilot({ lese: 40, mut: 90 }); H.losGehts();
      const bis = { funke: 24000, feuer: 9000, fledermaus: 11000, flamme: 15600, regen: 62000 }[grund];
      while (st.S.ms < bis && !st.endet) H.takt(1 / 60);
      if (grund === "fledermaus") { st.autopilot.mut = 470; for (let k = 0; k < 2000 && !st.S.fleder.some((f) => f.tE > st.S.ms && f.tS < st.S.ms + 300); k += 1) H.takt(1 / 60); }
      H.autopilot(false);
      for (let k = 0; k < 1200 && !st.endet; k += 1) {
        const w = Math.atan2(st.S.y, st.S.x);
        if (grund === "feuer") { st.zx = 0; st.zy = 0; } else if (grund === "flamme") { st.zx = Math.cos(w) * 140; st.zy = Math.sin(w) * 140; } else if (grund === "regen") { const q = st.S.W.regen.find((g) => g.t > st.S.ms); if (q) { st.zx = q.x; st.zy = q.y; } }
        H.takt(1 / 60);
      }
      H.zeichnen();
      return [st.S.ms, st.grund, st.S.punkte];
    }, tod);
    console.log(n, tod, JSON.stringify(r));
    for (let i = 0; i < 7; i += 1) {
      await seite.screenshot({ path: `${D}/${n}-${i}.png` }); l.push(`${n}-${i}`);
      await seite.evaluate(() => { const H = window.LernappMotte; for (let i = 0; i < 9; i += 1) H.takt(1 / 60); H.zeichnen(); });
    }
  }
  kleben(n, tod ? 0.42 : m, l);
  await kontext.close();
}
await ende();
