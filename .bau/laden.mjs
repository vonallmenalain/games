import { readFileSync, existsSync } from "node:fs";
// Kern (und Pilot) aus dem Spiel oder aus den Bauteilen laden.
const d = "/home/user/games-trychler/";
const teil = (t, n) => t.slice(t.indexOf(`// --- ${n}: Anfang ---`), t.indexOf(`// --- ${n}: Ende ---`));
let q = existsSync(d + "trychler.js") && !process.env.BAU ? readFileSync(d + "trychler.js", "utf8") : readFileSync(d + ".bau/kern.js", "utf8") + (existsSync(d + ".bau/pilot.js") ? readFileSync(d + ".bau/pilot.js", "utf8") : "");
export const kernBauen = new Function(`${teil(q, "Kern")}; return kernBauen;`)();
export const pilotBauen = q.includes("// --- Pilot: Anfang ---") ? new Function(`${teil(q, "Pilot")}; return pilotBauen;`)() : null;
export const saatZahl = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
