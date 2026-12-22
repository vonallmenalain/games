import { kern, pilot } from "./sim.mjs";
import { readFileSync } from "node:fs";
const win = { location: { search: "", href: "http://x/" }, addEventListener() {} };
new Function("window", "document", "location", readFileSync("/home/user/games-kaleidoskop/zufall.js", "utf8"))(win, { body: { dataset: {} } }, win.location);
for (const saat of [1, 2, 3, 4].map((i) => i * 7919)) {
  const z = win.LernappZufall.fuer("kaleidoscope"); z.halte(saat); z.neu();
  const S = kern.neuerLauf(kern.neueWelt(() => z.zahl())); const P = pilot.pilotNeu({});
  while (S.lage !== "aus") { const auto = !(S.n >= 9 && S.lage === "lauf"); kern.schritt(S, auto ? pilot.ziel(S, P) : null); for (const e of S.ereignis) if (e.art === "stein" && S.n === 9) console.log("  Stein in Stufe 9 bei t =", S.t); }
  console.log(saat, S.n, "i", S.i, "steine", S.steine, S.punkte, S.grund);
}
