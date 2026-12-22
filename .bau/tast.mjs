// Tastatur nachgebildet (wie handSchritt in 7lauf.js): Wischen und Führen.
import { kern, pilot } from "./kern-laden.mjs";
const { KANAL } = kern;
for (const id of ["wetter", "roesti", "schirm", "draht", "blitz", "holz"]) for (const st of [1, 2, 3]) {
  let ok = 0; const g = {};
  for (let seed = 1; seed <= 60; seed += 1) {
    const Z = { id, st, film: null, t: 0, f: [0, 1, 1.35, 1.7][st] ** KANAL[id].hoch10, dauer: 3, uhr: true, aus: 0, bonus: 0, grund: "", ev: "" };
    KANAL[id].neu(Z, st, kern.wuerfel(seed * 7919), 0);
    const S = { phase: "kanal", nr: 0, Z, T: 1 }, P = pilot.pilotNeu({}), E = { an: false, li: false, re: false, neu: false, liN: false, reN: false, dx: 0, dy: 0 };
    let hx = 0, hy = 0, sx = 0, sy = 0, ex = 0, ey = 0, ax = 0, ay = 0, ruhe = 0, lauf = 0, bx = 0, by = 0;
    for (let n = 0; n < 900 && !Z.aus; n += 1) {
      const A = pilot.ein(P, S), ge = KANAL[id].geste;
      let li = 0, re = 0, ho = 0, ru = 0;
      if (ge === "waag") { const d = A.zx - ex; li = d < -2.5; re = d > 2.5; } else if (ge === "senk") { const d = A.zy - ey; ho = d < -1.4; ru = d > 1.4; } else if (ge === "saege") { if (n % 9 === 0) sx = Math.floor(n / 9) % 2 ? 32 : -32; } else { ruhe = Math.max(0, ruhe - 1); const wx = A.zx - ax, wy = A.zy - ay; if (!ruhe && Math.hypot(wx, wy) > 1.5) { if (Math.abs(wx) > Math.abs(wy)) { sx = Math.sign(wx) * 20; sy = 0; } else { sy = Math.sign(wy) * 20; sx = 0; } ruhe = 40; } if (ruhe) { ax = A.zx; ay = A.zy; } }
      if (n % 3 === 0) { lauf = li !== re && ge === "waag" || ho !== ru && ge === "senk" ? lauf + 0.033 : 0; const q = Math.min(1, lauf / 0.2); hx += (re - li) * (90 + 80 * q) * 0.033; hy += (ru - ho) * (52 + 88 * q) * 0.033; const dx = Math.max(-11, Math.min(11, sx)), dy = Math.max(-11, Math.min(11, sy)); hx += dx; hy += dy; sx -= dx; sy -= dy; }
      E.probe = n % 3 === 0; E.dx = hx - bx; E.dy = hy - by; bx = hx; by = hy; ex = hx; ey = hy;
      Z.t += kern.DT * Z.f; Z.ev = ""; KANAL[id].schritt(Z, kern.DT * Z.f, E); if (!Z.aus && Z.t >= Z.dauer) KANAL[id].ende?.(Z);
    }
    if (Z.aus > 0) ok += 1; else g[Z.grund] = (g[Z.grund] || 0) + 1;
  }
  console.log(id, st, ok, JSON.stringify(g));
}
