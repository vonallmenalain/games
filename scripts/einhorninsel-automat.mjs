/*
 * Spielt die Karten der Einhorninsel durch, wie zwei geduldige Kinder es
 * täten: hingehen, wo Funkels Rat hinzeigt, einander die Wege öffnen,
 * Murrlinge verzaubern, Schatten ausweichen. Genutzt von scripts/pruefen.mjs
 * (geht jede Karte mit jeder Verteilung der Magien auf?).
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { pathToFileURL } from "node:url";

const HIER = new URL("..", import.meta.url);
export function weltLaden() {
  const fenster = {};
  const kontext = vm.createContext({ window: fenster, console, Math, Map, Set, Float32Array, Int16Array, Int32Array });
  for (const d of ["einhorninsel-welt.js", "einhorninsel-karten.js", "einhorninsel-karten2.js"]) vm.runInContext(readFileSync(new URL(d, HIER), "utf8"), kontext, { filename: d });
  return fenster;
}
// Alle zwanzig Arten, sechs Magien drei zu drei zu teilen.
export function verteilungen() {
  const alle = [];
  for (let a = 0; a < 6; a += 1) for (let b = a + 1; b < 6; b += 1) for (let c = b + 1; c < 6; c += 1) { const x = [a, b, c]; alle.push([x, [0, 1, 2, 3, 4, 5].filter((n) => !x.includes(n))]); }
  return alle;
}

// Zwei geduldige Kinder: alle 0,15 Sekunden schauen sie, was zu tun ist.
// nur: Auf zwei Geräten lenkt jeder Automat bloss seine Figur (für
// scripts/check-einhorninsel.mjs, dort läuft diese Funktion im Browser).
export function automat(E0, W, karte, nur = null) {
  const lenkt = (f) => nur === null || nur === f;
  // klug: um die trügerischen Steine herum – das sagt ja die andere an.
  const E = { ...E0, zaubere: (w, f, m) => lenkt(f) && E0.zaubere(w, f, m), geheZu: (w, P, x, y) => (lenkt(P.f) ? E0.geheZu(w, P, x, y, { klug: true }) : true), weg: (w, P, z, o = {}) => E0.weg(w, P, z, { klug: true, ...o }) };
  const auftrag = [null, null];
  const zuletzt = [0, 0];
  const frei = (f, P) => (m) => W.magien[f].includes(m) && P.cd[m] <= W.zeit;
  const kaempfe = (f, P) => {
    const nah = W.monster.filter((m) => m.da && !m.tot && E.weit(m, P) < 4.4 + E.MONSTER[m.art].r).sort((a, b) => E.weit(a, P) - E.weit(b, P));
    for (const m of nah) {
      const M = E.MONSTER[m.art];
      const kann = frei(f, P);
      if (M.gross) { const b = E.braucht(W, m); if (b >= 0 && b !== E.REGENBOGEN && kann(b) && !(m.sperreBis > W.zeit) && (!M.schild || E.dahinter(m, P))) { E.zaubere(W, f, b); return true; } continue; }
      if (E.weit(m, P) > 2.6) continue;
      const w = W.magien[f].filter((g) => kann(g) && (M.wirkt?.[g] ?? 1) > 0).sort((a, b) => (M.wirkt?.[b] ?? 1) - (M.wirkt?.[a] ?? 1) || E.ATEM[a] - E.ATEM[b])[0];
      if (w !== undefined) { E.zaubere(W, f, w); return true; }
    }
    return false;
  };
  const weiche = (f, P) => {
    const k = W.kreise.find((x) => x.t > W.zeit && Math.hypot(x.x - P.x, x.y - P.y) < x.r + 0.45);
    if (!k) return false;
    let best = null;
    for (let a = 0; a < 8; a += 1) { const w = (a / 8) * Math.PI * 2; const x = P.x + Math.cos(w) * 1.2; const y = P.y + Math.sin(w) * 1.2; if (E.zu(W, E.feldBei(W, x, y), P)) continue; const d = Math.min(...W.kreise.map((q) => Math.hypot(q.x - x, q.y - y) - q.r)); if (!best || d > best.d) best = { d, w }; }
    if (best) { P.pfad = null; P.will = { x: Math.cos(best.w), y: Math.sin(best.w) }; return true; }
    return false;
  };
  const geh = (P, x, y, nah = 0.4) => {
    P.will = null;
    if (Math.hypot(x - P.x, y - P.y) < nah) { P.pfad = null; return true; }
    if (!P.pfad || P.zielX !== x || P.zielY !== y) { P.zielX = x; P.zielY = y; return E.geheZu(W, P, x, y) ? false : null; }
    return false;
  };
  // Der Rückweg ist wieder zu (Eis taut): noch einmal selbst zaubern.
  const zurueck = (f, P, mitte, r) => {
    const felder = [];
    for (const j of mitte) for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) { const i = E.feldBei(W, (j % W.breit) + dx + 0.5, Math.floor(j / W.breit) + dy + 0.5); if (i >= 0 && Math.hypot(dx, dy) <= r - 0.25 && ".:".includes(W.fest[i]) && W.grp[i] < 0) felder.push({ art: "feld", x: (i % W.breit) + 0.5, y: Math.floor(i / W.breit) + 0.5 }); }
    const z = felder.length ? E.rat(W, f, { wuensche: felder }) : null;
    if (z?.art !== "zauber" || z.fuer !== f || !W.magien[f].includes(z.magie)) return false;
    if (Math.hypot(z.x - P.x, z.y - P.y) > 1) return geh(P, z.x, z.y, 0.6) !== null;
    if (frei(f, P)(z.magie)) E.zaubere(W, f, z.magie);
    return true;
  };
  // Der Riese im Garten: Blinzelt er, stehen alle still.
  const still = (P) => {
    const r = E.riese(W);
    if (!r || P.x <= (karte.riese.ab || 0) - 0.3 || (r.art !== "schaut" && !(r.art === "blinzelt" && r.seit > 0.5)) || E.versteckt(W, P)) return false;
    P.pfad = null;
    P.will = null;
    return true;
  };
  // Die Grossen mit einer List: Rumpel (eine lenkt ab, die andere kommt von
  // hinten), das Naschmonster (durchs Karamell locken) und die Königin (am
  // Schluss der doppelte Regenbogen).
  const karamell = [...W.fest].map((c, i) => (c === "≈" ? { x: (i % W.breit) + 0.5, y: Math.floor(i / W.breit) + 0.5 } : null)).filter(Boolean);
  const list = () => {
    const m = W.monster.find((x) => x.da && !x.tot && x.boss && ["rumpel", "nasch", "koenigin"].includes(x.art));
    if (!m || W.monster.some((x) => x.ruf && x.da && !x.tot) || W.spieler.some((s) => s.muede)) return false;
    const b = E.braucht(W, m);
    if (m.art === "koenigin") {
      if (b !== E.REGENBOGEN) return false;
      const [P, A] = W.spieler;
      for (const s of W.spieler) if (!weiche(s.f, s)) { s.will = null; geh(s, (P.x + A.x + m.x) / 3 + (s.f ? 1 : -1), (P.y + A.y + m.y) / 3 + 1, 2); }
      if (E.weit(P, A) < 6 && E.weit(P, m) < 6 && P.cd[6] <= W.zeit && A.cd[6] <= W.zeit && !(m.sperreBis > W.zeit)) { E.zaubere(W, 0, 6); E.zaubere(W, 1, 6); }
      return true;
    }
    if (m.art === "nasch") {
      for (const s of W.spieler) {
        if (weiche(s.f, s)) continue;
        s.will = null;
        if (m.zustand === "klebt") { if (!kaempfe(s.f, s)) geh(s, m.x + (s.f ? 1.8 : -1.8), m.y + 1, 1.4); continue; }
        // Hinter die nächste Pfütze stellen.
        const k = karamell.slice().sort((x, y) => E.weit(x, m) - E.weit(y, m))[0];
        const mitte = karamell.filter((x) => E.weit(x, k) < 4);
        const c = { x: mitte.reduce((x, y) => x + y.x, 0) / mitte.length, y: mitte.reduce((x, y) => x + y.y, 0) / mitte.length };
        const d = Math.max(0.5, E.weit(c, m));
        geh(s, c.x + ((c.x - m.x) / d) * 3.2 + (s.f ? 0.5 : -0.5), c.y + ((c.y - m.y) / d) * 3, 0.7);
      }
      return true;
    }
    const wer = W.magien[0].includes(b) ? 0 : 1;
    for (const s of W.spieler) {
      if (weiche(s.f, s)) continue;
      s.will = null;
      if (s.f === wer) {
        if (kaempfe(s.f, s)) continue;
        // Im Bogen nach hinten.
        const hinten = Math.atan2(-Math.sin(m.blick), -Math.cos(m.blick));
        const jetzt = Math.atan2(s.y - m.y, s.x - m.x);
        let q = hinten - jetzt;
        while (q > Math.PI) q -= Math.PI * 2;
        while (q < -Math.PI) q += Math.PI * 2;
        const w = jetzt + Math.max(-0.9, Math.min(0.9, q));
        s.pfad = null;
        const x = m.x + Math.cos(w) * 3.6;
        const y = m.y + Math.sin(w) * 3.4;
        if (Math.hypot(x - s.x, y - s.y) > 0.3) geh(s, x, y, 0.3);
      } else {
        const w = Math.atan2(s.y - m.y, s.x - m.x);
        s.pfad = null;
        geh(s, m.x + Math.cos(w) * 2.5, m.y + Math.sin(w) * 2.4, 0.3);
      }
    }
    return true;
  };
  const haltetore = W.gruppen.filter((g) => karte.tore?.[g.art]?.platten && !karte.tore[g.art].bleibt).map((g) => g.nr);
  let halt = null;
  const haltAn = (f, P, r) => {
    if (r?.art !== "platte" || r.bleibt || r.platten.length !== 2) return false;
    const p1 = r.platten.find((p) => E.weg(W, P, E.feldBei(W, p.x, p.y)));
    if (!p1) return false;
    halt = { f, p1, p2: r.platten.find((p) => p !== p1), stufe: 1, bis: W.zeit + 45 };
    auftrag[0] = auftrag[1] = null;
    zuletzt[0] = zuletzt[1] = 0;
    return true;
  };
  // Zaubern, wo der Rat es will: hingehen, dann die Magie.
  const erledige = (f, P, a) => {
    const g = a.gruppe;
    const felder = g ? g.felder : a.feld !== undefined && a.feld >= 0 ? [a.feld] : null;
    const d = a.schalter ? E.weit(a.schalter, P) : felder ? Math.min(...felder.map((j) => Math.hypot((j % W.breit) + 0.5 - P.x, Math.floor(j / W.breit) + 0.5 - P.y))) : Math.hypot(a.x - P.x, a.y - P.y);
    const r = a.magie === 2 && !g ? 5.6 : 3.5;
    // Am Runentor die Rune, die gerade dunkel ist.
    const magie = g?.runen ? g.runen.find((m, j) => W.magien[f].includes(m) && g.runeBis[j] < W.zeit + 1) ?? a.magie : a.magie;
    if (d <= r) { P.pfad = null; if (frei(f, P)(magie)) E.zaubere(W, f, magie); return true; }
    // So nah heran, wie es von hier aus geht.
    const ziel = [];
    const mitte = a.schalter ? [E.feldBei(W, a.schalter.x, a.schalter.y)] : felder || [E.feldBei(W, a.x, a.y)];
    for (const j of mitte) for (let dy = -5; dy <= 5; dy += 1) for (let dx = -5; dx <= 5; dx += 1) { const i = E.feldBei(W, (j % W.breit) + dx + 0.5, Math.floor(j / W.breit) + dy + 0.5); if (i >= 0 && Math.hypot(dx, dy) <= r - 0.25 && !E.zu(W, i, P)) ziel.push(i); }
    if (!ziel.length) return zurueck(f, P, mitte, r);
    if (P.pfad && P.fuer === a.schluessel) return true;
    const w = E.weg(W, P, ziel);
    if (!w) {
      if (!halt && haltAn(f, P, E.rat(W, f, { wuensche: ziel.slice(0, 20).map((j) => ({ art: "feld", x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 })) }))) return true;
      return zurueck(f, P, mitte, r);
    }
    P.fuer = a.schluessel;
    P.will = null;
    P.pfad = w.map((j) => ({ x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 }));
    return true;
  };
  // Ein Tor, das nur offen bleibt, solange jemand auf der Platte steht: Eine
  // hält auf, die andere geht durch und hält es drüben auf.
  const halten = () => {
    const h = halt;
    const P = W.spieler[h.f];
    const A = W.spieler[1 - h.f];
    if (W.zeit > h.bis || P.muede || A.muede) { halt = null; return false; }
    if (h.stufe === 1) {
      if (!weiche(h.f, P)) { if (P.will) P.will = null; kaempfe(h.f, P); geh(P, h.p1.x, h.p1.y, 0.2); }
      if (weiche(1 - h.f, A)) return true;
      if (A.will) A.will = null;
      if (kaempfe(1 - h.f, A)) return true;
      const z = E.rat(W, 1 - h.f, { wuensche: [{ art: "platte", x: h.p2.x, y: h.p2.y }] });
      if (z?.art === "zauber" && z.fuer === 1 - h.f) erledige(1 - h.f, A, { ...z, schluessel: `H${z.feld}` });
      else if (z?.art === "zauber" && z.fuer === h.f && E.weit(z, h.p1) > 3) { halt = null; auftrag[h.f] = { ...z, schluessel: `H${z.feld}`, bis: W.zeit + 14 }; return false; }
      else if (z && z.x !== undefined) { geh(A, z.x, z.y, 0.2); if (z.art === "geh" && Math.hypot(A.x - h.p2.x, A.y - h.p2.y) < 0.4) h.stufe = 2; }
      return true;
    }
    geh(A, h.p2.x, h.p2.y, 0.2);
    kaempfe(1 - h.f, A);
    if (!weiche(h.f, P) && !kaempfe(h.f, P)) { if (P.will) P.will = null; geh(P, h.p2.x, h.p2.y, 0.9); }
    if (E.weit(P, h.p2) < 1.3) halt = null;
    return true;
  };
  return (t) => {
    if (list()) return;
    if (halt && halten()) return;
    const raete = [0, 1].map((f) => (W.spieler[f].muede ? null : t % 2 === 0 || !zuletzt[f] || zuletzt[f].sprung ? (zuletzt[f] = E.rat(W, f)) : zuletzt[f]));
    for (const f of [0, 1]) {
      const P = W.spieler[f];
      const A = W.spieler[1 - f];
      if (P.muede || P.kerker || P.netzBis > W.zeit || still(P)) continue;
      if (weiche(f, P)) { kaempfe(f, P); continue; }
      if (P.will) P.will = null;
      if (kaempfe(f, P)) continue;
      // Wer auf der Platte steht, wartet, bis die andere durch das Tor ist.
      if (haltetore.length && A.pfad && W.platten.some((p) => E.weit(p, P) < 0.6) && A.pfad.some((q) => haltetore.includes(W.grp[E.feldBei(W, q.x, q.y)]))) { P.pfad = null; continue; }
      if (auftrag[f]) {
        const a = auftrag[f];
        if (W.zeit > a.bis || (a.gruppe && E.offen(W, a.gruppe)) || (a.schalter && E.wert(W, a.schalter.id))) auftrag[f] = null;
        else if (a.platte) {
          const zurueck = E.rat(W, f, { wuensche: [{ art: "platte", x: a.platte.x, y: a.platte.y }] });
          if (zurueck?.art === "geh") { geh(P, a.platte.x, a.platte.y, 0.3); continue; }
          // Der Rückweg ist wieder zu (Eis taut): noch einmal zaubern.
          if (zurueck?.art === "zauber" && zurueck.fuer === f && erledige(f, P, { ...zurueck, schluessel: `Z${zurueck.feld}` })) continue;
          auftrag[f] = null;
        } else if (erledige(f, P, a)) continue;
        else auftrag[f] = null;
      }
      const r = raete[f];
      if (!r || r.art === "nichts") continue;
      if (r.art === "zauber") {
        const a = { ...r, schluessel: `${r.magie}:${r.gruppe?.nr ?? r.schalter?.id ?? r.feld}`, bis: W.zeit + 14 };
        if (r.fuer === f) { erledige(f, P, a); continue; }
        if (!auftrag[1 - f] && !A.muede) auftrag[1 - f] = a;
        geh(P, r.x, r.y, 0.8);
      } else if (r.art === "runen") {
        const m = r.gruppe.runen.map((x, j) => ({ x, j })).filter(({ x, j }) => W.magien[f].includes(x) && r.gruppe.runeBis[j] < W.zeit + 1)[0];
        const nah = (Q) => r.gruppe.felder.some((j) => Math.hypot((j % W.breit) + 0.5 - Q.x, Math.floor(j / W.breit) + 0.5 - Q.y) < 3.4);
        if (nah(P)) { P.pfad = null; if (m && (nah(A) || r.gruppe.runen.every((x) => W.magien[f].includes(x))) && frei(f, P)(m.x)) E.zaubere(W, f, m.x); if (!nah(A) && !auftrag[1 - f]) { const g = A; void g; auftrag[1 - f] = { ...r, magie: r.gruppe.runen.find((x) => W.magien[1 - f].includes(x)) ?? 0, schluessel: `K${r.gruppe.nr}`, bis: W.zeit + 10 }; } } else geh(P, r.x, r.y, 0.5);
      } else if (r.art === "platte" && !r.bleibt && r.platten.length === 2 && r.platten[0].nr === r.platten[1].nr) {
        // Braucht die andere gerade eine Magie von hier, geht das vor.
        const bitte = raete[1 - f];
        if (bitte?.art === "zauber" && bitte.fuer === f && E.weg(W, P, E.feldBei(W, bitte.x, bitte.y))) { auftrag[f] = { ...bitte, schluessel: `${bitte.magie}:${bitte.gruppe?.nr ?? bitte.schalter?.id ?? bitte.feld}`, bis: W.zeit + 14 }; continue; }
        if (haltAn(f, P, r)) break;
        geh(P, r.x, r.y, 0.8);
      } else if (r.art === "platte") {
        const da = r.platten.filter((p) => !E.gedrueckt(W, p.nr));
        const meine = r.platten.map((p) => ({ p, w: E.weg(W, P, E.feldBei(W, p.x, p.y)) })).filter((x) => x.w).sort((a, b) => a.w.length - b.w.length);
        const auf = r.platten.find((p) => Math.abs(p.x - P.x) < 0.6 && Math.abs(p.y - P.y) < 0.6);
        if (auf) { P.pfad = null; const rest = da[0]; if (rest && !auftrag[1 - f]) auftrag[1 - f] = { platte: rest, bis: W.zeit + 20 }; } else if (meine.length) { const w = meine.find((x) => da.includes(x.p)) || meine[0]; geh(P, w.p.x, w.p.y, 0.25); } else { if (da[0] && !auftrag[1 - f]) auftrag[1 - f] = { platte: da[0], bis: W.zeit + 20 }; geh(P, r.x, r.y, 0.8); }
      } else if (r.art === "warte") geh(P, r.x, r.y, 0.8);
      // Schon auf dem Ring: gleich wieder hinüber.
      else if (r.sprung && Math.hypot(r.x - P.x, r.y - P.y) < 0.5) { if (!P.flug) E.geheZu(W, P, r.nach.x, r.nach.y); }
      else {
        const m = r.wunsch?.m || r.m;
        const nah = m ? (E.MONSTER[m.art].gross ? 3.4 : 1.8) : r.wunsch?.art === "ziel" ? 0.9 : r.wunsch?.art === "wecken" || (r.wunsch?.art === "befreien" && A.netzBis > W.zeit) ? 0.9 : 0.35;
        if (m && Math.hypot(P.zielX - m.x, P.zielY - m.y) > 1.5) P.pfad = null;
        geh(P, r.x, r.y, nah);
      }
    }
  };
}

// Eine Karte von Anfang bis Ende, ohne Bild und ohne Netz.
const LEITUNG = /^[0-9,;|]{0,40000}$/;
export function spiele(E, karte, o = {}) {
  const W = E.laden(karte, { magien: o.magien, saat: o.saat || 1, schwer: o.schwer, siebte: o.siebte });
  const DT = 0.05;
  const zeitlimit = o.zeit || 600;
  const takt = automat(E, W, karte);
  let steht = 0;
  let letzterStand = "";
  for (let t = 0; W.zeit < zeitlimit && !W.fertig; t += 1) {
    if (t % 3 === 0) takt(t / 3);
    E.schritt(W, DT);
    W.ereignisse.length = 0;
    // Was über die schnelle Leitung ginge: Die Regeln der Datenbank lassen
    // dort nur Ziffern und Trenner durch.
    if (o.leitung && t % 20 === 0) for (const text of [E.packeIch(W, 0), E.packeIch(W, 1), E.packeMerker(W, 0), E.packeMerker(W, 1), E.packeHost(W)]) if (!LEITUNG.test(text)) o.leitung.add(text.slice(0, 60));
    if (t % 40 === 0) {
      const stand = `${W.reg.size},${W.monster.reduce((s, m) => s + (m.tot ? 1 : 0), 0)},${W.spieler.map((p) => `${Math.round(p.x / 3)}:${Math.round(p.y / 3)}`)}`;
      steht = stand === letzterStand ? steht + 1 : 0;
      letzterStand = stand;
      if (steht > 60) break;
    }
  }
  return { W, fertig: W.fertig, zeit: Math.round(W.zeit), mueden: E.mueden(W), sterne: E.sterne(W), truhen: E.truhen(W), hufeisen: E.hufeisen(W) };
}

// Ist jedes Ziel mit allen sechs Magien überhaupt zu erreichen?
export function erreichbar(E, karte) {
  const W = E.laden(karte, {});
  for (const g of W.gruppen) E.setze(W, g.id, 1, 0);
  // Von beiden Startplätzen aus: Manche Karten haben zwei getrennte Wege.
  const beide = W.spieler.map((s) => ({ ...s, blaseBis: Infinity }));
  W.eisBis.fill(Infinity);
  const fehlt = [];
  const ziele = [...W.dinge.map((d) => ({ was: d.art, x: d.x, y: d.y, neben: d.art === "schalter" })), ...(W.ziel ? [{ was: "ziel", x: W.ziel.x, y: W.ziel.y }] : []), ...W.platten.map((p) => ({ was: `platte ${p.nr}`, x: p.x, y: p.y })), ...W.orte.map((q) => ({ was: q.ort, x: q.x, y: q.y + 1 })), ...W.spieler.map((s) => ({ was: "start", x: s.x, y: s.y }))];
  for (const z of ziele) {
    const felder = z.neben ? [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => E.feldBei(W, z.x + dx, z.y + dy)).filter((i) => !E.zu(W, i, beide[0])) : [E.feldBei(W, z.x, z.y)];
    if (!felder.length || !beide.some((P) => E.weg(W, P, felder))) fehlt.push(`${z.was} (${Math.floor(z.x)},${Math.floor(z.y)})`);
  }
  return fehlt;
}

// Als eigener Lauf: jede Karte mit wechselnden Verteilungen der Magien, bei
// Tag und bei Mondlicht. Schreibt eine Zeile JSON – scripts/pruefen.mjs lässt
// das nebenher laufen. Mehr davon:  node scripts/einhorninsel-automat.mjs 20
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { EinhornWelt: E, EinhornKarten: KARTEN } = weltLaden();
  const alle = verteilungen();
  const mal = Number(process.argv[2]) || 2;
  // node scripts/einhorninsel-automat.mjs 6 burg   nur die Karten, die so beginnen
  const nurDiese = process.argv[3] || "";
  // … 2 "" 1/3   nur jede dritte Karte, damit mehrere Prozesse sich die Arbeit teilen
  const [teil, von] = (process.argv[4] || "0/1").split("/").map(Number);
  const raus = { karten: 0, laeufe: 0, fehlt: [], haengt: [], leitung: [] };
  const leitung = new Set();
  Object.entries(KARTEN).forEach(([name, karte], nr) => {
    if (!name.startsWith(nurDiese) || nr % von !== teil) return;
    raus.karten += 1;
    raus.fehlt.push(...erreichbar(E, karte).map((x) => `${name}: ${x}`));
    if (karte.art === "insel") return;
    for (let i = 0; i <= mal; i += 1) {
      const v = (nr * 7 + i * 9) % alle.length;
      const schwer = i === mal;
      // Das grosse Labyrinth rechnet lange; am Tag reicht dort ein Lauf.
      if (name === "lab2" && i > 0 && mal < 5) continue;
      raus.laeufe += 1;
      const r = spiele(E, karte, { magien: alle[v], saat: v + 1, schwer, leitung, siebte: name.startsWith("stern") });
      if (!r.fertig) raus.haengt.push(`${name}${schwer ? " bei Mondlicht" : ""} mit ${alle[v][0].join("")}|${alle[v][1].join("")}`);
    }
  });
  raus.leitung = [...leitung].slice(0, 5);
  console.log(JSON.stringify(raus));
}
