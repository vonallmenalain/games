import { lauf, STUFEN } from "./sim.mjs";
for (const st of ["neuling", "geuebt"]) for (let i = 0; i < 60; i += 1) { const r = lauf(i * 104729 + 17, STUFEN[st]); if (r.t < 9) console.log(st, i * 104729 + 17, r.t.toFixed(1), r.grund, "Weite", r.r.toFixed(0), "Haken", r.haken, "KO", r.ko, "Huhn", r.huhn); }
