// Der rechnende Teil des Prüfblocks in node (ohne Browser).
import { readFileSync } from "node:fs";
import { kernBauen, pilotBauen, wuerfel } from "./sim.mjs";
const q = readFileSync(new URL("./pruefblock.mjs", import.meta.url), "utf8");
const a = q.indexOf("const befund = await seite.evaluate(") + "const befund = await seite.evaluate(".length, b = q.indexOf("    pruefe(satz ===");
const f = q.slice(a, q.lastIndexOf(");", b)), rest = q.slice(q.indexOf("    pruefe(befund.genau"), q.indexOf("    // Finger: links, rechts"));
const kern = kernBauen(), pilot = pilotBauen(kern);
const st = { S: null, endet: 0, autopilot: false, punkte: 0, grund: "", rest: 0 }; let saat = 1, halt = [false, false], P;
const H = { K: kern.K, kern, pilot, state: st, bild: { ok: true }, halte: (s) => { saat = s; }, autopilot: (v) => { st.autopilot = v; }, losGehts() {}, allesLos() { halt = [false, false]; }, druecken: (s) => { halt[s === "links" ? 0 : 1] = true; },
  takt: (dt) => { st.rest += dt * 1000; while (st.rest >= 11 && !st.endet) { st.rest -= 11; const z = st.autopilot ? pilot.ziel(st.S, P) : halt; kern.schritt(st.S, z[0], z[1]); st.punkte = st.S.punkte; if (st.S.aus) { st.endet = 1; st.grund = st.S.verlust.wie; } } } };
globalThis.window = { LernappKlavierzuegler: H };
globalThis.document = { querySelector: () => ({ click: () => { Object.assign(st, { S: kern.neuerLauf(kern.neueWelt(wuerfel(saat))), endet: 0, punkte: 0, grund: "", rest: 0 }); halt = [false, false]; P = pilot.pilotNeu({}); } }) };
const t0 = performance.now(); const befund = eval(`(${f})`)(); console.log("ms", Math.round(performance.now() - t0));
let rot = 0; const pruefe = (ok, m) => { if (!ok) { rot += 1; console.log("ROT", m); } };
new Function("befund", "pruefe", rest)(befund, pruefe);
if (process.argv[2]) console.log(JSON.stringify(befund, null, 1));
console.log("rot", rot);
