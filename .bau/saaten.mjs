import { kernBauen, pilotBauen, saatZahl } from "./laden.mjs";
const kern = kernBauen(), pilot = pilotBauen(kern);
const o = JSON.parse(process.argv[3] || "{}"); const L = [];
for (let s = 1; s <= Number(process.argv[2] || 40); s += 1) {
  const S = kern.neuerLauf(kern.neuerPlan(saatZahl(s))), P = pilot.pilotNeu(o);
  while (!S.aus && S.ms < 200000) { const z = pilot.ziel(S, P); kern.schritt(S, kern.eingabe(z.x, z.y)); }
  L.push([s, Math.round(S.ms / 1000), S.punkte, S.grund, S.best]);
}
L.sort((a, b) => b[1] - a[1]); console.log(L.slice(0, 14).map((l) => l.join(" ")).join("\n"));
