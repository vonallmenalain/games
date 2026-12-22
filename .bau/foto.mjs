// node .bau/foto.mjs aus.png w,h,dpr,handy,modus [weitere …]   (modus: start | lauf:<sek+sek+…>[:saat] | tod)
import { execFileSync } from "node:child_process";
const { oeffne, ende, fehler } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const [aus, ...jobs] = process.argv.slice(2);
const SP = "/tmp/claude-0/s/355052759298/scratchpad"; let nr = 0;
for (const j of jobs) {
  const [w, h, dpr, handy, modus = "start"] = j.split(",");
  const { seite, kontext } = await oeffne("zapping", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4329 });
  await seite.waitForTimeout(700);
  const L = []; const knips = async () => { const p = `${SP}/zf${process.pid}_${nr}_${L.length}.png`; await seite.screenshot({ path: p }); L.push(p); };
  if (modus === "start") { await knips(); await seite.waitForTimeout(1500); await knips(); }
  else {
    const [m, zeiten = "1+3", saat = "7"] = modus.split(":");
    await seite.evaluate(([s, m]) => { const Z = window.LernappZapping; Z.halte(Number(s)); document.querySelector(".cm-bar-left .cm-icon-again").click(); Z.autopilot(m !== "tod"); Z.losGehts(); }, [saat, m]);
    if (m === "tod") { await seite.waitForFunction(() => window.LernappZapping.state.S.phase === "nach", null, { timeout: 20000 }).catch(() => {}); for (const t of [30, 180]) { await seite.waitForTimeout(t); await knips(); } await seite.waitForFunction(() => window.LernappZapping.state.S.aus || window.LernappZapping.state.phase === "ende", null, { timeout: 40000 }).catch(() => {}); for (const t of [30, 120, 1500]) { await seite.waitForTimeout(t); await knips(); } }
    else for (const z of zeiten.split("+").map(Number)) { await seite.evaluate((z) => { const Z = window.LernappZapping; while (Z.state.S.ms / 1000 < z && !Z.state.S.aus) Z.takt(0.022); Z.zeichnen(); }, z); await knips(); }
  }
  console.log(j, JSON.stringify(await seite.evaluate(() => { const Z = window.LernappZapping, T = Z.view.T; return { u: Z.view.u, dpr: Z.view.dpr, T: T && [T.gx, T.gy, T.gw, T.gh, T.boden].map(Math.round), frei: Z.view.frei, w: Z.view.cssW, h: Z.view.cssH, phase: Z.state.phase, pkt: Z.state.punkte }; })));
  await kontext.close();
  execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nh=I[0].size[0]<I[0].size[1]\nb=min(I[0].size[0],620 if len(I)<3 else 400) if h else (1200 if len(I)<3 else 900)\nI=[i.resize((b,i.size[1]*b//i.size[0])) for i in I]\nq=min(5,len(I)) if h else 2 if len(I)>1 else 1\nz=(len(I)+q-1)//q\ns=Image.new('RGB',(b*q,I[0].size[1]*z))\n[s.paste(i,((k%q)*b,(k//q)*I[0].size[1])) for k,i in enumerate(I)]\ns.save(sys.argv[1])", aus.replace(".png", `${nr}.png`), ...L]);
  nr += 1;
}
console.log("fehler:", fehler.length);
await ende(); process.exit(0);
