// Nur den eigenen Prüfblock aus scripts/check-spiele.mjs laufen lassen (im Worktree):
//   PORT=43xx <bauplan>/schwer.sh node <bauplan>/teillauf.mjs 4g88 [4g2 …]
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
const W = process.cwd();
const z = readFileSync(path.join(W, "scripts/check-spiele.mjs"), "utf8").split("\n");
const start = z.reduce((a, s, i) => (s === "try {" ? [...a, i] : a), [])[1];
const ende = z.findIndex((s, i) => i > start && s === "} finally {");
const teile = process.argv.slice(2).map((nr) => {
  const a = z.findIndex((s) => s.startsWith(`  // --- ${nr}.`));
  if (a < 0) throw new Error(`Block ${nr} fehlt`);
  let b = z.findIndex((s, i) => i > a && /^  \/\/ --- /.test(s));
  if (b < 0 || b > ende) b = ende;
  return z.slice(a, b);
});
const ziel = path.join(W, "scripts", `__teil-${process.env.PORT || 0}.mjs`);
writeFileSync(ziel, [...z.slice(0, start + 1), ...teile.flat(), ...z.slice(ende)].join("\n"));
const r = spawnSync(process.execPath, [ziel], { cwd: W, stdio: "inherit", env: process.env });
rmSync(ziel, { force: true });
process.exit(r.status ?? 1);
