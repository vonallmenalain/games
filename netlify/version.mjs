/*
 * Welche Version gerade gebaut wird: der Commit, der Pull Request dazu und
 * wann – für den Adminbereich (admin-version.js) und netlify/build.mjs.
 * ---------------------------------------------------------------------------
 * Netlify sagt beim Bauen, welcher Commit es ist (COMMIT_REF). Der Pull
 * Request steht in seiner Nachricht: GitHub hängt beim Squash-Merge «(#444)»
 * an den Titel. Bei der Vorschau eines Pull Requests nennt Netlify ihn selbst
 * (REVIEW_ID). Ausserhalb von Netlify gilt, was git sagt; ohne git steht eben
 * nichts da.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// «Aktivität: … (#446)» → { pr: "446", titel: "Aktivität: …" }
export function ausBetreff(betreff) {
  const zeile = String(betreff || "").split("\n")[0].trim();
  const pr = /\(#(\d+)\)\s*$/.exec(zeile)?.[1] || /^Merge pull request #(\d+)\b/.exec(zeile)?.[1] || "";
  return { pr, titel: zeile.replace(/\s*\(#\d+\)\s*$/, "") };
}

export function version({ wurzel, env = process.env, jetzt = Date.now() }) {
  const git = (...was) => {
    try { return execFileSync("git", was, { cwd: wurzel, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
    catch { return ""; }
  };
  const commit = /^[0-9a-f]{7,40}$/.test(env.COMMIT_REF || "") ? env.COMMIT_REF : git("rev-parse", "HEAD");
  const { pr, titel } = ausBetreff(git("log", "-1", "--format=%s", commit || "HEAD"));
  const vorschau = /^\d+$/.test(env.REVIEW_ID || "") && env.CONTEXT === "deploy-preview";
  return { commit, pr: vorschau ? env.REVIEW_ID : pr, titel, vorschau, zeitMs: jetzt };
}

/*
 * Der Abdruck von allem, was ein Gerät von der App bekommt. Er hängt an der
 * Fassung des Service Workers: Ein Publish, der nur die Doku, den Adminbereich
 * oder die Regeln betrifft, ist für die App keine neue Fassung – niemandes
 * Seite lädt neu. Alles andere ist eine, ob jemand daran dachte oder nicht.
 */
const NICHT_DIE_APP = /^(admin(-[a-z]+)?\.(js|html)|404\.html|version\.json|downloads\/.*)$/;
export function abdruck(ordner) {
  const alle = [];
  const sammle = (wo) => readdirSync(path.join(ordner, wo)).forEach((name) => {
    const datei = wo ? `${wo}/${name}` : name;
    if (statSync(path.join(ordner, datei)).isDirectory()) sammle(datei);
    else if (!NICHT_DIE_APP.test(datei)) alle.push(datei);
  });
  sammle("");
  const h = createHash("sha256");
  alle.sort().forEach((datei) => { h.update(`${datei}\0`); h.update(readFileSync(path.join(ordner, datei))); });
  return h.digest("hex").slice(0, 8);
}
