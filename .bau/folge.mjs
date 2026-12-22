// Ablauf in Bildern: node .bau/folge.mjs <aus.png> <w> <h> <dpr> <was> <bilder> <abstand ms>
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const [aus, w, h, dpr, ...rest] = process.argv.slice(2);
const { seite } = await oeffne("klavierzuegler", { w: +w, h: +h, dpr: +dpr, handy: +w < 1000, port: 4320, vorher: () => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { if (window.__halt) { window.__spaeter = f; return 0; } return r(f); }; } });
await seite.waitForTimeout(200);
let nr = 0;
while (rest.length) {
  const [was, n, ms] = rest.splice(0, 3);
  await seite.evaluate((was) => {
    const H = window.LernappKlavierzuegler; window.__halt = true; H.halte(7);
    document.querySelector(".cm-bar-left .cm-icon-again").click();
    document.querySelector(".klz-haende")?.remove();
    const st = H.state; st.einflug = 0; H.autopilot(true); H.losGehts();
    const K = H.kern; let i = 0; const bis = (f) => { while (!st.S.aus && !f(st.S) && i++ < 30000) H.takt(1 / 60); };
    const [art, k] = was.split(":");
    if (k) bis((S) => S.kE >= +k && !S.lieferung);
    if (art === "liefer") bis((S) => S.lieferung);
    else if (art === "offen") { bis((S) => S.lieferungen >= 1 && !S.lieferung); H.autopilot(false); const S = st.S; for (let j = 0; j < 30000 && !S.aus; j += 1) { const F = S.W.st.slice(S.kE, S.kE + 2).flatMap((s) => s.fenster).find((F) => F.art === "offen"); if (F) { S.x = F.x; S.v = 0; } H.takt(1 / 60); } }
    else if (art === "rand") { H.autopilot(false); H.druecken("links"); bis(() => false); }
    else if (art === "uhr") { st.S.stueck = "uhr"; H.autopilot(false); H.druecken("rechts"); st.S.x = 2.5; bis(() => false); }
    else if (["taube", "boee", "ruck"].includes(art)) bis((S) => S[art]);
    else if (["fass", "wanne", "uhrsteht", "kaese"].includes(art)) st.S.stueck = art === "uhrsteht" ? "uhr" : art;
    H.zeichnen();
  }, was);
  const l = [];
  for (let i = 0; i < +n; i += 1) {
    await seite.evaluate((ms) => { const H = window.LernappKlavierzuegler; if (ms) for (let t = 0; t < ms; t += 1000 / 60) H.takt(1 / 60); for (let j = 0; j < 12; j += 1) H.zeichnen(); }, i ? +ms : 0);
    const f = window_f(await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.zeichnen(); return document.querySelector(".klz-canvas").toDataURL("image/jpeg", 0.9); }));
    const p = `${aus}.f${i}.jpg`; writeFileSync(p, f); l.push(p);
  }
  const ziel = nr ? aus.replace(".png", `${nr}.png`) : aus; nr += 1;
  execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nb=min(I[0].size[0],int(1900/len(I)))\nI=[i.resize((b,i.size[1]*b//i.size[0])) for i in I]\ns=Image.new('RGB',(b*len(I),I[0].size[1]))\n[s.paste(i,(k*b,0)) for k,i in enumerate(I)]\ns.save(sys.argv[1])", ziel, ...l]);
  console.log(was, "fertig", ziel);
}
function window_f(u) { return Buffer.from(u.split(",")[1], "base64"); }
await ende();
if (fehler.length) { console.log("FEHLER", fehler.length); process.exit(1); }
