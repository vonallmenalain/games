import { readFileSync, existsSync } from "node:fs";
const W = "/home/user/games-zapping";
const q = process.env.KERN || (existsSync(`${W}/zapping.js`) ? `${W}/zapping.js` : `${W}/.bau/t/1kern.js`);
const t = readFileSync(q, "utf8");
const a = t.indexOf("// --- Kern: Anfang ---"), b = t.indexOf("// --- Kern: Ende ---");
export const { kernBauen, pilotBauen } = new Function(`${t.slice(a, b)}\nreturn { kernBauen, pilotBauen };`)();
export const kern = kernBauen();
export const pilot = pilotBauen(kern);
export const MENSCH = {
  neu: { v: 0.3, s: 0.07, f: 2.6, lese: 1.25, irr: 0.1, kraft: 170, denk: 1.25 },
  gut: { v: 0.25, s: 0.045, f: 1.7, lese: 0.95, irr: 0.05, kraft: 230, denk: 0.95, erfahren: true },
  koenner: { v: 0.22, s: 0.03, f: 1.1, lese: 0.8, irr: 0.025, kraft: 290, denk: 0.8, erfahren: true },
};
