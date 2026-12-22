// Sucht packende Momente fürs Standbild: node .bau/moment.mjs von bis abSek bisSek
import { kern, wuerfel } from "./sim.mjs";
const [a, b, t0, t1] = process.argv.slice(2).map(Number); const alle = [];
for (let s = a; s <= b; s += 1) {
  const S = kern.neuerLauf(kern.neueWelt(Math.floor(wuerfel(s)() * 4294967296) >>> 0)); let plan = null, ab = 0, ko = [];
  while (!S.aus && S.ms < t1 * 1000) { const t = S.ms / 1000; if (!plan || t >= ab + 0.099) { plan = kern.pilot(S); ab = t; } kern.schritt(S, t - ab < plan[1] ? plan[0] : plan[2]);
    for (const e of S.ereignis) if (e.art === "ko") ko.push([S.ms, e.x, e.y, e.punkte]);
    if (t < t0 || S.tick % 5) continue;
    let p = 0, n = 0;
    for (const D of S.hunde) { const dx = Math.abs(D.x - S.f.x), dy = Math.abs(D.y - S.f.y); if (dx > 6.5 || dy > 6.5) continue; const vor = (D.x - S.f.x) * Math.cos(S.f.h) + (D.y - S.f.y) * Math.sin(S.f.h); if (D.z < 10) { n += 1; p += D.dist < 5 ? 3 : 2; if (D.z === 2 || D.z === 4) p += 1; if (vor > 1) p -= 1; } else p += D.z === 10 ? 1.5 : 0.7; }
    for (const k of ko) if (S.ms - k[0] < 420 && S.ms - k[0] > 120 && Math.abs(k[1] - S.f.x) < 6 && Math.abs(k[2] - S.f.y) < 6) p += k[3] / 5 + 1;
    const T = kern.kachelBei(S.W, S.f.x, S.f.y); p += Math.min(3, T.b.length) * 0.7 + (T.s.length ? 1 : 0) + (T.d.length ? 1 : 0) + (T.h.some((h) => !S.geholt.has(h.id)) ? 0.6 : 0);
    if (Math.abs(S.f.w) > 2) p += 1; if (S.f.hak > 0) p += 1.5;
    if (n < 3) continue; alle.push([p, s, S.ms, n, S.punkte, S.f.eis]); }
}
alle.sort((x, y) => y[0] - x[0]); const da = []; for (const m of alle) { if (da.some((q) => q[1] === m[1] && Math.abs(q[2] - m[2]) < 2500)) continue; da.push(m); if (da.length >= 9) break; }
for (const m of da) console.log(`Wert ${m[0].toFixed(1)} Saat ${m[1]} ms ${Math.round(m[2])} Hunde ${m[3]} P ${m[4]} ${m[5] ? "Eis" : ""}`);
