// Trägt ein neues Spiel in alle gemeinsamen Dateien ein. Aufruf im Arbeitsordner (Worktree):
//   node <bauplan>/registrieren.mjs <seite> [--basis origin/main] [--fassung 2026-12-22-1]
// Holt zuerst die gemeinsamen Dateien frisch von der Basis und setzt dann alles neu ein – beliebig oft wiederholbar.
// NICHT angefasst wird firestore.rules: die eine Zeile dort mit dem Edit-Werkzeug (siehe Meldung am Schluss).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
const W = process.cwd();
const args = process.argv.slice(2);
const wert = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null; };
const seite = args[0];
const basis = wert("basis") || "origin/main";
const B = (f) => path.join(W, ".bau", f);
const r = JSON.parse(readFileSync(B("reg.json"), "utf8"));
if (r.seite !== seite) throw new Error(`.bau/reg.json gehört zu ${r.seite}, nicht zu ${seite}`);
for (const f of ["seite", "id", "titel", "praefix", "einheit", "block", "global", "text", "baut", "tierKommentar", "ansehbar", "ansehbarKommentar", "klang"]) if (!r[f]) throw new Error(`reg.json: ${f} fehlt`);
const GEMEINSAM = ["highscore.js", "klang.js", "mini-games.js", "netlify/functions/widget/spiele.mjs", "scripts/pruefen.mjs", "scripts/seiten-bauen.mjs", "scripts/check-spiele.mjs", "styles.css", "README.md"];
if (!args.includes("--behalten")) execFileSync("git", ["checkout", basis, "--", ...GEMEINSAM], { cwd: W, stdio: "inherit" });
const fehler = [];
function datei(name, f) {
  const p = path.join(W, name);
  let t = readFileSync(p, "utf8");
  const vor = (anker, was, ab = 0) => {
    const i = t.indexOf(anker, ab);
    if (i < 0) { fehler.push(`${name}: Anker nicht gefunden: ${anker.slice(0, 80)}`); return; }
    t = t.slice(0, i) + was + t.slice(i);
  };
  const ersetze = (re, durch, was) => {
    if (!re.test(t)) { fehler.push(`${name}: Muster nicht gefunden: ${was || re}`); return; }
    re.lastIndex = 0;
    t = t.replace(re, durch);
  };
  f({ vor, ersetze, text: () => t, setze: (n) => { t = n; } });
  writeFileSync(p, t);
}
const zeile = (n, txt, breite = 100) => {
  const wrt = String(txt).split(/\s+/); const aus = []; let z = "";
  for (const w of wrt) { if ((z + " " + w).length > breite && z) { aus.push(z); z = w; } else z = z ? `${z} ${w}` : w; }
  if (z) aus.push(z);
  return aus.map((s) => `${" ".repeat(n)}// ${s}\n`).join("");
};
const klangListe = Object.entries(r.klang);
for (const [k] of klangListe) if (!/^[a-z]+\.[a-z]+$/.test(k)) fehler.push(`Klangplatz «${k}»: nur Kleinbuchstaben a–z und ein Punkt`);
datei("highscore.js", ({ vor }) => vor(`    { id: "speedClimb"`, `    { id: "${r.id}", titel: ${JSON.stringify(r.titel)}, bereich: "geschwindigkeit", art: "punkte", key: "lernapp.${r.seite}", einheit: ${JSON.stringify(r.einheit)} },\n`));
datei("klang.js", ({ vor }) => {
  vor(`  };\n\n  // Welche Seite welche Plätze braucht`, (r.klangKommentar ? zeile(4, r.klangKommentar, 74) : "") + klangListe.map(([k, v]) => `    "${k}": { ${v.s ? `s: "${v.s}"` : `d: "${v.d}"`}${v.schleife ? ", schleife: true" : ""}${v.extra ? `, ${v.extra}` : ""} },\n`).join(""));
  vor(`  };\n\n  // ---`, `    ${r.id}: "${r.seite}",\n`, readFileSync(path.join(W, "klang.js"), "utf8").indexOf("    lampLighter:"));
});
datei("mini-games.js", ({ vor }) => {
  vor(`  ];\n\n  // Seit wann es jedes Spiel hier gibt`, `    { id: "${r.id}", seite: "${r.seite}", page: "${r.seite}" },\n`);
  vor(`  };\n\n  // Die Tiers: wie der Admin`, `    ${r.id}: "2026-12-22",\n`);
  vor(`  };\n  // Hinter Tier 5 zwei Fächer`, `${zeile(4, `${r.titel}: ${r.tierKommentar}`, 110)}    ${r.id}: 1,\n`);
  vor(`  };\n\n  // Und die Spiele ohne Figur im Bild`, `${zeile(4, r.ansehbarKommentar)}    ${r.id}: ${r.ansehbar},\n`);
});
datei("netlify/functions/widget/spiele.mjs", ({ text, setze }) => {
  const t = text(); const i = t.lastIndexOf("};");
  setze(`${t.slice(0, i)}  "${r.id}": [${JSON.stringify(r.titel)}, ${JSON.stringify(r.einheit)}],\n${t.slice(i)}`);
});
const plus = (n, um) => String(Number(n) + um);
datei("scripts/pruefen.mjs", ({ ersetze }) => ersetze(/klang\.js nennt (\d+) Plätze \(gefunden: \$\{plaetze\.length\}\)`, plaetze\.length === (\d+)\)/, (_, a, b) => `klang.js nennt ${plus(a, klangListe.length)} Plätze (gefunden: \${plaetze.length})\`, plaetze.length === ${plus(b, klangListe.length)})`, "Klangplätze"));
datei("scripts/seiten-bauen.mjs", ({ vor, ersetze }) => {
  vor(`];\n\n// Das Firebase-SDK`, `  {\n    seite: "${r.seite}", spiel: "${r.id}", page: "${r.seite}", js: "${r.seite}.js",\n    titel: ${JSON.stringify(r.titel)}, buehne: { id: "${r.praefix}-stage", klasse: "cm-stage ${r.praefix}-stage" },\n    text: ${JSON.stringify(r.text)},\n    baut: ${JSON.stringify(r.baut)},\n  },\n`);
  const f = wert("fassung");
  ersetze(/export const FASSUNG = "(\d+-\d+-\d+)-(\d+)";/, (_, d, n) => `export const FASSUNG = "${f || `2026-12-22-${d === "2026-12-22" ? Number(n) + 1 : 1}`}";`, "FASSUNG");
});
const stil = readFileSync(B("style.css"), "utf8").trim();
datei("styles.css", ({ text, setze, vor }) => {
  let zahl = { platz: 0, feld: 0, prompt: 0 };
  setze(text().split("\n").map((z) => {
    for (const art of ["platz", "feld", "prompt"]) if (z.length > 400 && z.endsWith(`-${art} {`)) { zahl[art] += 1; return z.replace(/ \{$/, `, .${r.praefix}-${art} {`); }
    return z;
  }).join("\n"));
  if (zahl.platz !== 1 || zahl.feld !== 1 || zahl.prompt !== 2) fehler.push(`styles.css: Listen gefunden: ${JSON.stringify(zahl)} (erwartet 1, 1, 2)`);
  vor(`/* === Fallschirm (fallschirm.js) – Anfang`, `${stil}\n\n\n\n`);
});
const block = existsSync(B("pruefblock.mjs")) ? readFileSync(B("pruefblock.mjs"), "utf8").replace(/\s+$/, "\n") : "";
datei("scripts/check-spiele.mjs", ({ ersetze, vor, text, setze }) => {
  ersetze(/const UNSER = \/\^\(([^)]*)\)/, (_, l) => `const UNSER = /^(${l}|${r.praefix})`, "UNSER");
  ersetze(/(name: "Geschickcup"[^\n]*?spiele: \[)([^\]]*)\]/, (_, a, l) => `${a}${l}, "${r.id}"]`, "Geschickcup");
  vor(`    ["/drift", "Drift-Rennen", () => {`, `    ["/${r.seite}", ${JSON.stringify(r.titel)}, ${r.kursText || `() => window.${r.global}.kursText(20)`}],\n`);
  if (block) {
    const nr = Number(r.block.slice(2));
    const t = text(); let stelle = t.indexOf("  // --- 4h. ");
    for (const m of t.matchAll(/^  \/\/ --- 4g(\d+)\. /gm)) if (Number(m[1]) > nr && Number(m[1]) >= 88) { stelle = Math.min(stelle, m.index); }
    setze(`${t.slice(0, stelle)}${block}\n${t.slice(stelle)}`);
  }
  ersetze(/"Tier 1 (\d+) Spiele"/, (_, n) => `"Tier 1 ${plus(n, 1)} Spiele"`, "Tier 1 (Liste)");
  ersetze(/umgeteilt\.tiers\?\.leafFlow === 2 && \/(\d+)\/\.test/, (_, n) => `umgeteilt.tiers?.leafFlow === 2 && /${plus(n, 1)}/.test`, "umgeteilt");
  ersetze(/\/\^Tier 1\\s\*(\d+) Spiele\$\//, (_, n) => `/^Tier 1\\s*${plus(n, 1)} Spiele$/`, "imTop");
  ersetze(/(JSON\.stringify\(tierEins\) === JSON\.stringify\(\[)([^\]]*)\]/, (_, a, l) => `${a}${[...l.split(", "), `"${r.id}"`].sort().join(", ")}]`, "tierEins");
  ersetze(/klang\.ids === (\d+), `klang\.js kennt nicht alle (\d+) Plätze/, (_, a, b) => `klang.ids === ${plus(a, klangListe.length)}, \`klang.js kennt nicht alle ${plus(b, klangListe.length)} Plätze`, "Klangplätze");
});
if (existsSync(B("readme.md"))) datei("README.md", ({ vor }) => vor(`### Blätter im Strom: Raten kostet`, `${readFileSync(B("readme.md"), "utf8").trim()}\n\n`));
if (fehler.length) { console.error("FEHLER:\n  " + fehler.join("\n  ")); process.exit(1); }
execFileSync(process.execPath, ["scripts/seiten-bauen.mjs"], { cwd: W, stdio: ["ignore", "ignore", "inherit"] });
let regeln = ""; try { regeln = execFileSync("git", ["grep", "-c", `"${r.id}",`, "--", "firestore.rules"], { cwd: W, encoding: "utf8" }).trim(); } catch { /* fehlt */ }
console.log(`Eingetragen: ${r.titel} (${klangListe.length} Klangplätze, Block ${block ? r.block : "noch ohne"}). firestore.rules: ${regeln ? "ok" : `FEHLT – mit dem Edit-Werkzeug nach "lampLighter", die Zeile "${r.id}", einfügen`}`);
