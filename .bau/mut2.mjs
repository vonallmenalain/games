import { gruppe, STUFEN } from "./sim.mjs";
for (const mut of [230, 150, 125]) gruppe("pilot"+mut, { lese: 60, mut }, 8, 300000);
gruppe("koenner150", { ...STUFEN.koenner, mut: 150 }, 8, 300000);
