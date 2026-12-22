import { kern, pilot } from "./sim.mjs";
import { readFileSync } from "node:fs";
const win = { location: { search: "", href: "http://x/" }, addEventListener() {} };
new Function("window", "document", "location", readFileSync("/home/user/games-kaleidoskop/zufall.js", "utf8"))(win, { body: { dataset: {} } }, win.location);
for (const saat of (process.argv[2] || "20261224").split(",")) {
  const z = win.LernappZufall.fuer("kaleidoscope"); z.halte(+saat); z.neu();
  const S = kern.neuerLauf(kern.neueWelt(() => z.zahl()));
  const P = pilot.pilotNeu({ v: 19, takt: 3, luft: 17, denken: 170, lesen: 260 });
  const l = [];
  while (S.lage !== "aus" && S.n < 10) { kern.schritt(S, pilot.ziel(S, P)); if (S.n === 8 && S.tick % 6 === 0) { const t = S.t / 1000; l.push(`${S.i}/${t.toFixed(1)}/${Math.round(Math.hypot(S.x, S.y))}/${S.st.G.filter((G) => t > G.t0 + 0.6 && t < G.t1 - 0.9).length}`); } }
  console.log(saat, S.grund, S.n, (S.ms / 1000).toFixed(1), l.join("  "));
}
