import { kernBauen, pilotBauen, saatZahl } from "./laden.mjs";
const kern = kernBauen(), K = kern.K, pilot = pilotBauen(kern);
const L = [];
for (let s = 1; s <= 400; s += 1) {
  const S = kern.neuerLauf(kern.neuerPlan(saatZahl(s))), P = pilot.pilotNeu({});
  let letzte = -99, n = 0; 
  while (!S.aus && S.ms < 103000) {
    const z = pilot.ziel(S, P); kern.schritt(S, kern.eingabe(z.x, z.y));
    for (const e of S.ereignis) if (e.art === "weg" && e.n >= 3) { letzte = S.tick; n = e.n; }
    const seit = S.tick - letzte;
    if (S.ms > 91500 && seit >= 4 && seit <= 8 && S.laeuft && kern.tempo(S) > K.SCHNELL * 1.35) {
      const r = Math.hypot(S.bx - S.x, S.by - S.y);
      const F = S.F.filter((f) => f.z !== "kommt" && !f.weg), arten = new Set(F.map((f) => f.art));
      const nah = F.filter((f) => { const d = Math.hypot(f.x - S.x, f.y - S.y); return d > 17 && d < 60; });
      const mitte = Math.hypot((S.x - 50) / 50, (S.y - 85) / 80);
      const p = arten.size * 3 + Math.min(10, nah.length) + n * 1.2 - mitte * 6 + (r > 13 ? 3 : 0) + (arten.has("bozen") ? 2 : 0) + (arten.has("geiss") ? 1 : 0);
      L.push([p.toFixed(1), s, S.ms, n, seit, [...arten].join(","), nah.length, S.x | 0, S.y | 0, r | 0]);
    }
  }
}
L.sort((a, b) => b[0] - a[0]); const da = new Set(); let k = 0;
for (const l of L) { if (da.has(l[1])) continue; da.add(l[1]); console.log(l.join(" ")); if ((k += 1) > 14) break; }
