// Die Welle Bild für Bild (60 Hz) und der Tod: node .bau/welle.mjs ziel.png w h dpr handy art[,art…] [n] [schritt] [breite]
import path from "node:path"; import os from "node:os";
const BP = "/tmp/claude-0/s/355052759298/scratchpad/bauplan";
const { oeffne, ende } = await import(`${BP}/seite.mjs`);
import { writeFileSync, mkdtempSync } from "node:fs"; import { execFileSync } from "node:child_process";
const [ziel, w, h, dpr, handy, was, n = 6, schritt = 0.05, breite = 330] = process.argv.slice(2);
const { seite } = await oeffne("jahreszeiten", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4326 });
await seite.waitForTimeout(500);
const d = mkdtempSync(path.join(os.tmpdir(), "jhz-")); const Z = [];
for (const art of was.split(",")) {
  await seite.evaluate((art) => {
    const J = window.LernappJahreszeiten, st = J.state;
    window.__raf ||= window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
    J.halte(11); document.querySelector(".cm-bar-left .cm-icon-again").click();
    window.requestAnimationFrame = () => 0;
    st.runden = 1; st.neuling = true;
    if (art === "start") { for (let t = 0; t < 0.9; t += 0.01) { J.takt(0.01); J.vorratTakt(); } J.zeichnen(); return; }
    J.autopilot(true); J.losGehts();
    const tod = art.startsWith("tod-"), a = tod ? art.slice(4) : art;
    J.kern.weltBis(st.S.W, 700);
    const z = st.S.W.z.find((q) => q.art === a);
    let w0 = st.S.wechsel;
    for (let i = 0; i < 9000 && !st.endet; i += 1) {
      if (tod && st.S.x > z.x0 - (a === "waechte" || a === "ski" || a === "vorhang" ? 6 : 7)) { J.autopilot(false); }
      const vor = st.S.wechsel;
      J.takt(0.01); J.vorratTakt();
      if (!tod && st.S.x > z.x0 - 7 && st.S.wechsel !== vor) break;
    }
    J.zeichnen();
  }, art);
  const L = [];
  for (let i = 0; i < +n; i += 1) {
    const p = path.join(d, `${Z.length}-${i}.png`); writeFileSync(p, await seite.screenshot()); L.push(p);
    await seite.evaluate((s) => { const J = window.LernappJahreszeiten; for (let t = 0; t < s - 1e-6; t += 0.01) { J.takt(0.01); J.vorratTakt(); } J.zeichnen(); }, +schritt);
  }
  Z.push(L);
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nb=int(sys.argv[2]);n=int(sys.argv[3]);I=[Image.open(p).convert('RGB') for p in sys.argv[4:]]\nI=[i.resize((b,i.size[1]*b//i.size[0]),Image.LANCZOS) for i in I]\nh=I[0].size[1]\ns=Image.new('RGB',((b+4)*n,(h+4)*(len(I)//n)))\nfor k,i in enumerate(I): s.paste(i,((k%n)*(b+4),(k//n)*(h+4)))\ns.save(sys.argv[1])", ziel, String(breite), String(n), ...Z.flat()]);
await ende(); process.exit(0);
