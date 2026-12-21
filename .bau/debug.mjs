globalThis.PRUEF = true;
const { kern } = await import("./sim.mjs");
for (let i = 0; i < 4; i += 1) { const W = kern.neueWelt(1000 + 77 * i); kern.weltBis(W, 2600); console.log((W.ausL || []).join("\n") + "\n--"); }
