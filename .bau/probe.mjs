import { gruppe, STUFEN } from "./sim.mjs";
for (const o of [{}, { weit: 1300 }, { weit: 1700 }, { weit: 1400, tempo: 1000 }, { weit: 1400, tempo: 1000, mut: 260 }, { weit: 1400, tempo: 1000, mut: 330 }, { weit: 1400, tempo: 1000, mut: 170 }]) gruppe(JSON.stringify(o).slice(0, 40), { lese: 60, ...o }, 12, 300000);
