// Kontaktbogen: alle Kanäle auf einem Blatt, ohne Seite (leeres Dokument).
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync, writeFileSync } from "node:fs";
const T = "/home/user/games-zapping/.bau/t/";
const code = ["1kern.js", "2hilfen.js", "3bilder.js", "4bilder.js", "5bilder.js"].map((f) => readFileSync(T + f, "utf8")).join("\n");
const args = process.argv.slice(2), aus = args[0], ids = (args[1] || "").split(",").filter(Boolean), arten = (args[2] || "vor,mitte,gut").split(","), st = Number(args[3] || 2), film = args[4] === "film";
const b = await chromium.launch();
const s = await b.newPage({ viewport: { width: 1300, height: 1200 } });
const fehler = []; s.on("pageerror", (e) => fehler.push(e.message)); s.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
await s.setContent("<body style='margin:0;background:#222;font:11px sans-serif;color:#fff'></body>");
await s.addScriptTag({ content: `window.X=(()=>{${code}\nreturn { kern, pilot, BILD, bau, KANAL, lager };})();` });
const zeiten = await s.evaluate(({ ids, arten, st, film }) => {
  const { kern, pilot, BILD, bau, KANAL } = X; bau.u = 4.2;
  const liste = ids.length ? ids : kern.IDS, zeiten = {};
  for (const id of liste) for (const art of arten) {
    const F = film ? kern.FILME.find((f) => f.id === id) : null;
    const Z = { id, st, film: F, t: 0, f: 1, dauer: 3, uhr: true, aus: 0, bonus: 0, grund: "", ev: "" };
    let saat = 5; for (const ch of id) saat = saat * 31 + ch.charCodeAt(0);
    KANAL[id].neu(Z, st, kern.wuerfel(saat), F ? F.n : 0);
    const P = pilot.pilotNeu({}); const E = { an: false, li: false, re: false, dx: 0, dy: 0, probe: true }; let zx = 0, zy = 0, n = 0;
    const S = { phase: "kanal", nr: 0, Z, T: 1 };
    const schritt = (nichts) => { const e = nichts ? { an: false, li: false, re: false, zx, zy } : pilot.ein(P, S); E.dx = e.zx - zx; E.dy = e.zy - zy; zx = e.zx; zy = e.zy; E.neu = e.an && !E.an; E.liN = e.li && !E.li; E.reN = e.re && !E.re; E.an = e.an; E.li = e.li; E.re = e.re; Z.t += kern.DT; Z.ev = ""; KANAL[id].schritt(Z, kern.DT, E); if (!Z.aus && Z.t >= Z.dauer) KANAL[id].ende?.(Z); n += 1; };
    const V = { z: 0.3, nach: -1, vorlauf: 0 };
    const zahl = (s) => { while (!Z.aus && Z.t < s) schritt(false); };
    if (art === "mitte") zahl(1.25); else if (/^\d/.test(art)) zahl(Number(art)); else if (art === "gut") { while (!Z.aus && n < 2000) schritt(false); V.nach = 0.16; } else if (art === "weg") { while (!Z.aus && n < 2000) schritt(true); V.nach = 0.2; }
    V.z = 0.7 + Z.t + Math.max(0, V.nach); if (art !== "vor") V.vorlauf = 0;
    const k = document.createElement("canvas"); k.width = 420; k.height = 378; k.style.margin = "3px"; const c = k.getContext("2d");
    const h = document.createElement("canvas"); h.width = 420; h.height = 378; const hc = h.getContext("2d"); hc.scale(4.2, 4.2);
    const t0 = performance.now(); BILD[id].hg(hc, Z); hc.getImageData(0, 0, 1, 1); BILD[id].vorher?.(Z); const t1 = performance.now();
    c.setTransform(4.2, 0, 0, 4.2, 0, 0); if (!BILD[id].eigen) c.drawImage(h, 0, 0, 100, 90); BILD[id].mal(c, Z, V); c.getImageData(0, 0, 1, 1);
    const t2 = performance.now(); BILD[id].mal(c, Z, V); c.getImageData(0, 0, 1, 1); const t3 = performance.now();
    zeiten[id] = `${(t1 - t0).toFixed(0)}/${(t3 - t2).toFixed(1)}`;
    document.body.append(k);
  }
  return zeiten;
}, { ids, arten, st, film });
await s.screenshot({ path: aus, fullPage: true });
console.log(JSON.stringify(zeiten)); if (fehler.length) console.log("FEHLER", fehler);
await b.close();
