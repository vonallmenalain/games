import { gruppe, STUFEN } from "./sim.mjs";
for (const st of ["mittel","geuebt"]) for (const mut of [440, 330, 230, 150]) gruppe(st+mut, { ...STUFEN[st], mut }, 12, 300000);
