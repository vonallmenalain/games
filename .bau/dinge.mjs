// Jedes Ding in beiden Jahreszeiten: node .bau/dinge.mjs ziel.png [x-Verschiebung der Stimmung]
import path from "node:path";
const BP = "/tmp/claude-0/s/355052759298/scratchpad/bauplan";
const { oeffne, ende } = await import(`${BP}/seite.mjs`);
import { writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
const ziel = process.argv[2]; const nur = (process.argv[3] || "see,waechte,kuehe,stufe,galerie,spalte,ski,fuder,baer,vorhang,bach,lift,front").split(",");
const welcher = Number(process.argv[4] || 0);
const { seite } = await oeffne("jahreszeiten", { w: 1000, h: 700, dpr: 1, handy: false, port: 4326 });
await seite.waitForTimeout(400);
const d = mkdtempSync(path.join(os.tmpdir(), "jhz-")); const L = [];
await seite.evaluate(() => { window.requestAnimationFrame = () => 0; });
await seite.waitForTimeout(100);
for (const art of nur) for (const jahr of [0, 1]) {
  const ok = await seite.evaluate(([art, jahr, welcher]) => {
    const J = window.LernappJahreszeiten, S = J.state.S, W = S.W;
    let l = W.z.filter((z) => z.art === art);
    while (l.length <= welcher && W.px < 1500) { J.kern.weltBis(W, W.px + 40); l = W.z.filter((z) => z.art === art); }
    const z = l[welcher]; if (!z) return false;
    J.state.demo = 0; J.state.welle = null; J.state.bildJahr = jahr;
    S.x = z.x0 - 1.6; S.z0 = Math.max(0, z.nr - 4); S.d0 = 0; S.jahr = jahr; S.P = jahr;
    S.y = J.kern.grund(W, S.x, jahr, 1, J.kern.dingBei(W, S.x), 0);
    J.state.camY = J.kern.boden(W, z.x0 + 1); J.state.camLang = J.state.camY;
    S.ms = 0; S.fest = true; S.v = 8; J.state.phase = "spiel"; J.state.schritt = 0.2; J.state.vor.x = S.x; J.state.vor.y = S.y; J.state.rest = 0; J.state.runden = 9; J.state.neuling = false;
    J.zeichnen(); return true;
  }, [art, jahr, welcher]);
  if (!ok) { console.log("fehlt", art); continue; }
  const p = path.join(d, `${L.length}.png`); writeFileSync(p, await seite.locator(".jhz-canvas").screenshot()); L.push(p);
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nw,h=I[0].size\nI=[i.crop((0,int(h*.08),w,int(h*.9))).resize((500,int(500*h*.82/w)),Image.LANCZOS) for i in I]\nh=I[0].size[1];n=4\ns=Image.new('RGB',(n*504,((len(I)+n-1)//n)*(h+4)))\nfor k,i in enumerate(I): s.paste(i,((k%n)*504,(k//n)*(h+4)))\ns.save(sys.argv[1])", ziel, ...L]);
await ende(); process.exit(0);
