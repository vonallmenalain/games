import { kernBauen, wuerfel, mensch, STUFEN } from "./sim.mjs";
const kern = kernBauen(); const o = kern.schritt; let n = 0;
kern.schritt = (S, l, r) => { o(S, l, r); if (S.tick % 27 === 0) process.stdout.write(`${(S.ms / 1000).toFixed(1)} y${kern.mitte(S).toFixed(1)} x${S.x.toFixed(2)} v${S.v.toFixed(2)} n${kern.neigung(S).toFixed(2)} ${l ? "L" : ""}${r ? "R" : ""} | `); };
const S = mensch(kern, 7919 * 2, STUFEN[process.argv[2] || "neuling"]); console.log(S.verlust?.wie, S.verlust?.F?.x);
