import { kern } from "./sim.mjs";
const neu = {}, weg = {};
for (let s = 1; s <= 60; s += 1) { const W = kern.neueWelt(kern.wuerfel(s * 31)); for (let n = 1; n <= 28; n += 1) { const st = kern.stufeNeu(W, n); for (let i = 0; i < 3; i += 1) kern.stueckBauen(st); weg[n] = (weg[n] || 0) + st.weg; neu[n] = (neu[n] || 0) + st.G.length; } }
console.log(Object.keys(weg).map((n) => `${n}:${weg[n]}/${weg[n] + neu[n]}`).join(" "));
