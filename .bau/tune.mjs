// Varianten vergleichen: KZ='{"STEIL":0.62}' node .bau/tune.mjs stufe n '{"luft":0.2}'
import { lauf, STUFEN, stat } from "./sim.mjs";
const [st, n, o] = process.argv.slice(2);
const l = Array.from({ length: Number(n) }, (_, i) => lauf(i * 104729 + 17, { ...STUFEN[st], ...JSON.parse(o || "{}") }));
const g = {}; l.forEach((r) => { g[r.grund] = (g[r.grund] || 0) + 1; });
console.log(st, o || "", process.env.KZ || "", "| Zeit", stat(l, "t"), "| P", stat(l, "p"), "| KO", stat(l, "ko"), JSON.stringify(g));
