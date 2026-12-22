process.env.KERN = "1";
const { kern, pilot } = await import("./sim.mjs");
const src = (await import("node:fs")).readFileSync(new URL("./pruefblock.mjs", import.meta.url), "utf8");
const a = src.indexOf("      const welt = (saat)"), b = src.indexOf("      H.halte(null);\n      return { laeufe");
const K = kern.K, rund = (v, n = 10) => Math.round(v * n) / n, mittel = (l) => (l.length ? l.reduce((x, y) => x + y, 0) / l.length : 0);
const f = new Function("kern", "pilot", "K", "rund", "mittel", src.slice(a, b) + "\nreturn { verschieden, pilotWeit, folge, abstandNeu, neuBei: neuBei[0], kurve, wurf, see, lohn, gegen, neuling, geuebt, koenner };");
const r = f(kern, pilot, K, rund, mittel);
console.log(JSON.stringify({ ...r, folge: [...new Set(r.folge)] }, null, 0));
