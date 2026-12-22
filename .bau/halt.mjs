import { kern, wuerfel } from "./sim.mjs";
for (let s = 1; s <= 24; s += 1) { const raus = [s];
  for (const bis of [16000, 20000]) { const S = kern.neuerLauf(kern.neueWelt(Math.floor(wuerfel(s)() * 4294967296) >>> 0)); let plan = null, ab = 0;
    while (!S.aus && S.ms < 90000) { const t = S.ms / 1000; if (S.ms >= bis) { kern.schritt(S, 0); continue; } if (!plan || t >= ab + 0.099) { plan = kern.pilot(S); ab = t; } kern.schritt(S, t - ab < plan[1] ? plan[0] : plan[2]); }
    raus.push(`${bis / 1000}: ${(S.ms / 1000).toFixed(1)} s ${S.punkte} P ${S.ko} KO ${S.beste} ${S.grund} |`); }
  console.log(...raus); }
