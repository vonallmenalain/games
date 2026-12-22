// Welche Saat trägt den eingebauten Piloten weit (genau wie im Spiel)? node .bau/saat.mjs von bis
import { kern, wuerfel } from "./sim.mjs";
const [a, b] = process.argv.slice(2).map(Number);
for (let s = a; s <= b; s += 1) {
  const S = kern.neuerLauf(kern.neueWelt(Math.floor(wuerfel(s)() * 4294967296) >>> 0)); let plan = null, ab = 0;
  while (!S.aus && S.ms < 400000) { const t = S.ms / 1000; if (!plan || t >= ab + 0.099) { plan = kern.pilot(S); ab = t; } kern.schritt(S, t - ab < plan[1] ? plan[0] : plan[2]); }
  console.log(s, (S.ms / 1000).toFixed(1), "s", S.punkte, "P", S.ko, "KO Kette", S.beste, S.grund, Math.round(Math.hypot(S.f.x, S.f.y)), "m");
}
