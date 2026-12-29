/*
 * Einhorninsel – zusammen unterwegs: die Lorenfahrt, der Schatzsee, der
 * Drachenflug und der Weg über den Regenbogen.
 *
 * Überall hängen die beiden aneinander, jedes Mal anders:
 *   mine     Eine Lore, zwei Knöpfe: Das eine Einhorn springt, das andere
 *            duckt sich. Im Dunkeln sieht jede nur, was die andere tun muss.
 *   bucht    Ein Schiff: Die eine steuert, die andere setzt die Segel, liest
 *            die Schatzkarte und zielt mit der Herzkanone.
 *   drachen  Zwei Drachen nebeneinander: Doppelringe zählen nur zusammen,
 *            und eine Wolkenmauer öffnet immer nur eine der beiden.
 *   bruecke  Der Regenbogen trägt, solange beide den Finger halten.
 *
 * Wie auf dem Reitplatz rechnet jedes Gerät selbst und meldet über den
 * Live-Kanal, was es getan hat. Nur das Schiff führt ein Gerät allein (das
 * von Einhorn 0, sonst das andere). Fehlt die andere, springt jemand ein:
 * der Maulwurf, der Papagei, die Drachenmama. Hängen bleibt niemand.
 *
 * Die Strecken und das Rechnen sind ohne Bild (EinhornFahrt.regeln), damit
 * scripts/pruefen.mjs sie abfahren kann.
 */
(() => {
  const L = window.EinhornLogik;
  const TAU = Math.PI * 2;
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
  const naeher = (x, ziel, wie) => x + (ziel - x) * Math.min(1, wie);
  const winkelWeg = (von, nach) => { let d = (nach - von) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const sterneFuer = (fehler, drei, zwei) => (fehler <= drei ? 3 : fehler <= zwei ? 2 : 1);

  // ==========================================================================
  // Die Strecken – ohne Bild
  // ==========================================================================
  // --- Die Lorenfahrt ---
  const MINE = [
    { tempo: 4.5, zahl: 11, abstand: 2.5, wechsel: 0, dunkel: 0, beide: 0 },
    { tempo: 5.1, zahl: 15, abstand: 2.3, wechsel: 7, dunkel: 1, beide: 0 },
    { tempo: 5.9, zahl: 19, abstand: 2.0, wechsel: 6, dunkel: 1, beide: 5 },
  ];
  const LUFT = 0.95;            // so lange dauert ein Sprung …
  const HOCH = 2.2;             // … und so hoch geht er
  const DUCKT = 0.9;            // so lange bleibt man unten
  const FREI = 0.62;            // so hoch muss die Lore über einem Stein sein
  const sprungHoehe = (seit) => { const t = seit / LUFT; return t > 0 && t < 1 ? 4 * HOCH * t * (1 - t) : 0; };
  function mineStrecke({ e, saat, schwer }) {
    const rnd = L.zufall((saat ^ 0x3111e) >>> 0);
    const s = MINE[e] || MINE[0];
    const tempo = s.tempo * (schwer ? 1.13 : 1);
    const abstand = tempo * s.abstand * (schwer ? 0.92 : 1);
    const teile = [];
    const sterne = [];
    const dunkel = [];
    let springt = rnd() < 0.5 ? 0 : 1;
    const rollen = [{ x: -99, springt }];      // wer ab hier springt
    let x = tempo * 3.4;
    let gleich = 0;
    let vorher = "";
    let nacht = -1;
    for (let i = 0; i < s.zahl; i += 1) {
      if (s.wechsel && i && i % s.wechsel === 0) {
        if (nacht >= 0) { dunkel.push([nacht, x - tempo * 0.4]); nacht = -1; }
        teile.push({ art: "wechsel", x, fuer: -1 });
        springt = 1 - springt;
        rollen.push({ x, springt });
        x += tempo * 2.3;
      }
      // Nach dem ersten Drittel eines Abschnitts geht das Licht aus.
      if (s.dunkel && nacht < 0 && i % (s.wechsel || 99) === 2) nacht = x - tempo * 1.5;
      const beide = s.beide && i % s.beide === s.beide - 1;
      let art = beide ? "brocken" : rnd() < 0.5 ? "stein" : rnd() < 0.6 ? "balken" : "fleder";
      const oben = art === "stein" || art === "brocken";
      if (!beide && (vorher === "s") === oben && (gleich += 1) >= 2) { art = oben ? "balken" : "stein"; gleich = 0; }
      const hoch = art === "stein" || art === "brocken";
      if ((vorher === "s") !== hoch) gleich = 0;
      vorher = hoch ? "s" : "d";
      const fuer = beide ? 2 : hoch ? springt : 1 - springt;
      teile.push({ art, x, nr: teile.filter((t) => t.nr !== undefined).length, fuer });
      if (hoch) for (const d of [-1.1, 0, 1.1]) sterne.push({ x: x + d, y: beide ? 2.9 : 2.3 - Math.abs(d) * 0.35, fuer: beide ? 0 : fuer });
      x += abstand * (0.94 + rnd() * 0.3);
      if (rnd() < 0.55) for (const d of [0, 0.8, 1.6]) sterne.push({ x: x - abstand * 0.55 + d, y: 0.75, fuer: i % 2 });
    }
    if (nacht >= 0) dunkel.push([nacht, x - tempo]);
    return { tempo, teile, sterne, dunkel, rollen, ziel: x + tempo * 0.8, hindernisse: teile.filter((t) => t.nr !== undefined) };
  }
  const mussSpringen = (t) => t.art === "stein" || t.art === "brocken";
  // Geht es gut, wenn die Lore bei t.x ist und die Tat so lange her ist?
  const klappt = (t, sprungSeit, duckSeit) => (mussSpringen(t) ? sprungHoehe(sprungSeit) > FREI : duckSeit >= 0 && duckSeit < DUCKT);

  // --- Der Schatzsee ---
  const SEE = { breit: 60, hoch: 40 };
  const BUCHT = [
    { art: "flaschen", ziele: 5, riffe: 15, strudel: 2 },
    { art: "schatz", ziele: 3, inseln: 7, riffe: 11, strudel: 3 },
    { art: "kueken", ziele: 4, riffe: 14, strudel: 2, haie: 3 },
    { art: "piraten", ziele: 1, riffe: 9, strudel: 2, wellen: [2, 3, 4] },
  ];
  const [WEITE, FAHRT, TREIBT, WENDIG] = [1.7, 3.9, 0.5, 2.6];
  function seeBauen({ e, saat, schwer }) {
    const rnd = L.zufall((saat ^ 0x5ee) >>> 0);
    const b = BUCHT[e] || BUCHT[0];
    const belegt = [{ x: SEE.breit / 2, y: SEE.hoch / 2, r: 5 }];
    const platz = (r, rand = 4) => {
      let best = null;
      for (let i = 0; i < 200; i += 1) {
        const p = { x: rand + rnd() * (SEE.breit - rand * 2), y: rand + rnd() * (SEE.hoch - rand * 2), r };
        const eng = Math.min(...belegt.map((q) => Math.hypot(q.x - p.x, q.y - p.y) - q.r - r));
        if (!best || eng > best.eng) best = { ...p, eng };
        if (eng > 2.6) break;
      }
      belegt.push({ x: best.x, y: best.y, r });
      return { x: best.x, y: best.y };
    };
    const W = { e, art: b.art, schwer: Boolean(schwer), ziele: [], inseln: [], riffe: [], strudel: [], haie: [], boote: [], turm: null, schaedel: null };
    if (b.art === "kueken") W.turm = platz(2.6, 5);
    if (b.art === "piraten") W.schaedel = platz(3, 6);
    if (b.art === "schatz") { W.inseln = Array.from({ length: b.inseln }, () => platz(2.2, 5)); W.ziele = L.mischen(W.inseln.map((_, i) => i), rnd).slice(0, b.ziele).map((i) => ({ ...W.inseln[i], insel: i })); } else if (b.art !== "piraten") W.ziele = Array.from({ length: b.ziele }, () => platz(1.4));
    W.riffe = Array.from({ length: b.riffe + (schwer ? 5 : 0) }, () => platz(1.1, 3));
    W.strudel = Array.from({ length: b.strudel + (schwer ? 2 : 0) }, () => platz(1.8));
    W.haie = Array.from({ length: (b.haie || 0) + (schwer && b.haie ? 1 : 0) }, () => { const p = platz(1); return { ...p, hx: p.x, hy: p.y, w: rnd() * TAU, ruhe: 0 }; });
    // Was sich ändert:
    Object.assign(W, { zeit: 0, x: SEE.breit / 2, y: SEE.hoch / 2, w: 0, v: 0, geholt: 0, steuert: rnd() < 0.5 ? 0 : 1, fehler: 0, dreht: 0, stoss: 0, graebt: 0, gelacht: 0, welle: 0, bomben: [], schuss: 0, laedt: 0, gerettet: 0, wal: 0, fertig: false, eisen: 0, ereignisse: [], rnd });
    return W;
  }
  const zieleDa = (W) => W.ziele.filter((_, i) => W.geholt & (1 << i)).length;
  function seeNeueWelle(W) {
    const b = BUCHT[W.e];
    const zahl = b.wellen[W.welle];
    W.welle += 1;
    for (let i = 0; i < zahl; i += 1) { const w = (i / zahl) * TAU + W.rnd(); W.boote.push({ x: klemm(W.x + Math.cos(w) * 13, 2, SEE.breit - 2), y: klemm(W.y + Math.sin(w) * 11, 2, SEE.hoch - 2), hp: W.schwer ? 3 : 2, froh: 0, seite: i % 2 ? 1 : -1, wirft: 2.4 + i * 1.1, stoss: 0 }); }
    W.ereignisse.push({ art: "welle", nr: W.welle });
  }
  // Ein kleiner Schritt auf dem See. ein: { kurs: Winkel oder null, segel, feuer }
  function seeSchritt(W, ein, dt) {
    if (W.fertig) return;
    W.zeit += dt;
    const melde = (art, mehr) => W.ereignisse.push({ art, ...mehr });
    if (W.wal > 0) {
      // Der Wal trägt das Schiff heim.
      W.wal += dt;
      if (W.wal > 1.4) { const w = Math.atan2(W.turm.y + 3 - W.y, W.turm.x - W.x); W.w = w; const d = Math.hypot(W.turm.x - W.x, W.turm.y + 3 - W.y); if (d < 0.8) { W.fertig = true; melde("fertig"); return; } W.x += Math.cos(w) * Math.min(d, 9 * dt); W.y += Math.sin(w) * Math.min(d, 9 * dt); }
      return;
    }
    W.stoss = Math.max(0, W.stoss - dt);
    if (W.dreht > 0) { W.dreht -= dt; W.w += dt * 7; W.v = naeher(W.v, 0, dt * 3); } else {
      if (ein.kurs !== null && ein.kurs !== undefined) { const d = winkelWeg(W.w, ein.kurs); W.w += klemm(d, -WENDIG * dt, WENDIG * dt); }
      W.v = naeher(W.v, ein.segel ? FAHRT : TREIBT, dt * (ein.segel ? 1.6 : 2.2));
    }
    W.x += Math.cos(W.w) * W.v * dt;
    W.y += Math.sin(W.w) * W.v * dt;
    if (W.x < 2 || W.x > SEE.breit - 2 || W.y < 2 || W.y > SEE.hoch - 2) { W.x = klemm(W.x, 2, SEE.breit - 2); W.y = klemm(W.y, 2, SEE.hoch - 2); }
    const rumms = (q, wie) => { const w = Math.atan2(W.y - q.y, W.x - q.x); W.x = q.x + Math.cos(w) * wie; W.y = q.y + Math.sin(w) * wie; W.v *= 0.3; if (W.stoss <= 0) { W.stoss = 1.1; W.fehler += 1; melde("rumms", { x: q.x, y: q.y }); } };
    for (const q of W.riffe) if (Math.hypot(W.x - q.x, W.y - q.y) < 1.55) rumms(q, 1.65);
    for (const q of [...W.inseln, W.turm, W.schaedel].filter(Boolean)) { const d = Math.hypot(W.x - q.x, W.y - q.y); if (d < 2) { const w = Math.atan2(W.y - q.y, W.x - q.x); W.x = q.x + Math.cos(w) * 2; W.y = q.y + Math.sin(w) * 2; } }
    for (const q of W.strudel) if (Math.hypot(W.x - q.x, W.y - q.y) < 1.3 && W.dreht <= 0 && W.stoss <= 0) { W.dreht = 1.5; W.stoss = 3.2; W.fehler += 1; melde("strudel", { x: q.x, y: q.y }); }
    // Die Haie jagen, wer langsam ist, und geben auf, wenn man schnell genug weg ist.
    for (const h of W.haie) {
      const d = Math.hypot(W.x - h.x, W.y - h.y);
      const jagt = d < 7.5 && h.ruhe <= 0;
      if (jagt && !h.jagt) melde("hai", { x: h.x, y: h.y });
      h.jagt = jagt;
      h.ruhe = Math.max(0, h.ruhe - dt);
      const soll = jagt ? Math.atan2(W.y - h.y, W.x - h.x) : Math.hypot(h.hx - h.x, h.hy - h.y) > 4 ? Math.atan2(h.hy - h.y, h.hx - h.x) : h.w + 0.4;
      h.w += klemm(winkelWeg(h.w, soll), -2 * dt, 2 * dt);
      h.x = klemm(h.x + Math.cos(h.w) * (jagt ? 3.0 : 1.2) * dt, 1, SEE.breit - 1);
      h.y = klemm(h.y + Math.sin(h.w) * (jagt ? 3.0 : 1.2) * dt, 1, SEE.hoch - 1);
      if (d < 1.2 && h.ruhe <= 0) { h.ruhe = 6; if (W.stoss <= 0) { W.stoss = 1.4; W.fehler += 1; } melde("biss", { x: h.x, y: h.y }); }
    }
    // Was es zu holen gibt.
    if (W.art === "schatz") {
      const i = W.inseln.findIndex((q) => Math.hypot(W.x - q.x, W.y - q.y) < 3.3);
      if (i >= 0 && !ein.segel && W.v < 1.6) {
        W.graebt += dt;
        if (W.graebt > 1.1) {
          W.graebt = -1.5;
          const z = zieleDa(W);
          if (W.ziele[z]?.insel === i) {
            W.geholt |= 1 << z;
            W.eisen += 6;
            W.steuert = 1 - W.steuert;
            melde("schatz", { x: W.inseln[i].x, y: W.inseln[i].y, nr: z });
            if (zieleDa(W) === W.ziele.length) { W.fertig = true; melde("fertig"); } else melde("wechsel");
          } else if (!W.ziele.some((q, n) => q.insel === i && W.geholt & (1 << n))) { W.fehler += 1; melde("nichts", { x: W.inseln[i].x, y: W.inseln[i].y }); }
        }
      } else W.graebt = Math.min(0, W.graebt + dt);
    } else W.ziele.forEach((q, i) => {
      if (W.geholt & (1 << i) || Math.hypot(W.x - q.x, W.y - q.y) > WEITE) return;
      W.geholt |= 1 << i;
      W.eisen += 3;
      melde("geholt", { x: q.x, y: q.y, nr: i });
      const n = zieleDa(W);
      if (n < W.ziele.length) { if (n % 2 === 0) { W.steuert = 1 - W.steuert; melde("wechsel"); } return; }
      if (W.art === "kueken") { W.wal = 0.01; melde("wal", { x: W.x, y: W.y }); } else { W.fertig = true; melde("fertig"); }
    });
    if (W.art !== "piraten") return;
    // Die Piraten: Sie umkreisen das Schiff und werfen Wasserbomben.
    if (W.boote.every((b) => b.froh) && W.welle < BUCHT[W.e].wellen.length && W.zeit > 2.5) seeNeueWelle(W);
    W.laedt = Math.max(0, W.laedt - dt);
    if (ein.feuer && W.laedt <= 0) {
      const nah = W.boote.filter((b) => !b.froh).map((b) => ({ b, d: Math.hypot(b.x - W.x, b.y - W.y) })).sort((p, q) => p.d - q.d)[0];
      W.laedt = 0.75;
      W.schuss += 1;
      if (nah && nah.d < 9) {
        const { b } = nah;
        b.hp -= 1;
        b.stoss = 0.4;
        melde("herz", { x: W.x, y: W.y, zx: b.x, zy: b.y });
        if (b.hp <= 0) { b.froh = 0.01; W.gerettet += 1; W.eisen += 2; melde("froh", { x: b.x, y: b.y }); }
      } else melde("herz", { x: W.x, y: W.y, zx: W.x + Math.cos(W.w) * 6, zy: W.y + Math.sin(W.w) * 6 });
    }
    for (const b of W.boote) {
      const d = Math.hypot(b.x - W.x, b.y - W.y) || 1;
      const zu = Math.atan2(W.y - b.y, W.x - b.x);
      b.stoss = Math.max(0, b.stoss - dt);
      if (b.froh) { b.froh += dt; if (d > 5) { b.x += Math.cos(zu) * 2.6 * dt; b.y += Math.sin(zu) * 2.6 * dt; } continue; }
      const w = zu + (d > 7.5 ? 0 : d < 5.4 ? Math.PI : (Math.PI / 2) * b.seite);
      b.x = klemm(b.x + Math.cos(w) * (d > 7.5 ? 2.7 : d < 4 ? 4.2 : 1.9) * dt, 1.5, SEE.breit - 1.5);
      b.y = klemm(b.y + Math.sin(w) * (d > 7.5 ? 2.7 : d < 4 ? 4.2 : 1.9) * dt, 1.5, SEE.hoch - 1.5);
      b.wirft -= dt;
      if (b.wirft <= 0 && d < 9) { b.wirft = (W.schwer ? 3 : 4) + W.rnd() * 1.6; W.bomben.push({ x: W.x + Math.cos(W.w) * W.v * 0.7, y: W.y + Math.sin(W.w) * W.v * 0.7, vx: b.x, vy: b.y, t: 0, d: 1.5 }); melde("wurf", { x: b.x, y: b.y }); }
    }
    for (let i = W.bomben.length - 1; i >= 0; i -= 1) {
      const q = W.bomben[i];
      q.t += dt;
      if (q.t < q.d) continue;
      W.bomben.splice(i, 1);
      melde("platsch", { x: q.x, y: q.y });
      if (Math.hypot(q.x - W.x, q.y - W.y) < 1.35 && W.stoss <= 0) { W.stoss = 1.2; W.fehler += 1; melde("nass", { x: W.x, y: W.y }); }
    }
    if (W.welle >= BUCHT[W.e].wellen.length && W.boote.every((b) => b.froh) && Math.hypot(W.x - W.schaedel.x, W.y - W.schaedel.y) < 3.3) { W.geholt = 1; W.eisen += 10; W.fertig = true; melde("schatz", { x: W.schaedel.x, y: W.schaedel.y, nr: 0 }); melde("fertig"); }
  }
  // Wohin der Papagei zeigen würde – auch für die Prüfung, die den See abfährt.
  function seeZiel(W) {
    if (W.art === "schatz") return W.ziele[zieleDa(W)] || null;
    if (W.art === "piraten") return W.welle >= BUCHT[W.e].wellen.length && W.boote.every((b) => b.froh) ? W.schaedel : null;
    return W.ziele.filter((_, i) => !(W.geholt & (1 << i))).sort((p, q) => Math.hypot(p.x - W.x, p.y - W.y) - Math.hypot(q.x - W.x, q.y - W.y))[0] || W.turm;
  }

  // --- Der Drachenflug ---
  const DRACHEN = [
    { tempo: 8.5, teile: ["r", "r", "d", "s", "m", "r", "d", "s", "r", "m", "d", "r", "d"] },
    { tempo: 9.6, teile: ["r", "w", "d", "m", "w", "r", "s", "d", "w", "m", "r", "w", "d", "w", "r", "d"] },
    { tempo: 10.8, teile: ["s", "d", "w", "m", "d", "s", "w", "r", "d", "m", "w", "s", "d", "w", "r", "m", "d", "s", "d"] },
  ];
  const RING = 0.27;            // so nahe an der Mitte zählt ein Ring
  function drachenStrecke({ e, saat, schwer, magien }) {
    const rnd = L.zufall((saat ^ 0xd7ac) >>> 0);
    const s = DRACHEN[e] || DRACHEN[0];
    const tempo = s.tempo * (schwer ? 1.14 : 1);
    const teile = [];
    let d = tempo * 4;
    let fuer = rnd() < 0.5 ? 0 : 1;
    let [px, py] = [0, 0];
    const wohin = (weit) => { const x = klemm(px + (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * weit), -0.68, 0.68); if (Math.abs(x - px) < 0.25) px = -Math.sign(px || 1) * 0.5; else px = x; py = klemm(py + (rnd() - 0.5) * 0.9, -0.5, 0.42); return { x: px, y: py }; };
    s.teile.forEach((art) => {
      if (art === "r") for (const f of [0, 1]) { const p = wohin(0.6); teile.push({ art: "ring", d, ...p, fuer: f }); d += tempo * 1.15; }
      if (art === "d") { const p = wohin(0.45); const x = klemm(p.x, -0.45, 0.45); const links = rnd() < 0.5 ? 0 : 1; for (const f of [0, 1]) teile.push({ art: "ring", doppel: true, d, x: x + (f === links ? -0.34 : 0.34), y: p.y, fuer: f }); d += tempo * 1.9; }
      if (art === "s") { const p = wohin(0.5); const q = wohin(0.5); for (let i = 0; i < 9; i += 1) { const t = i / 8; teile.push({ art: "stern", d: d + i * tempo * 0.22, x: p.x + (q.x - p.x) * t + Math.sin(t * Math.PI) * 0.16, y: p.y + (q.y - p.y) * t }); } d += tempo * 2.8; }
      if (art === "w") { const l = schwer ? 6 : 4; for (let i = 0; i < l; i += 1) teile.push({ art: "wolke", d: d + (i % 2) * tempo * 0.5, x: -0.75 + (i / (l - 1)) * 1.5 + (rnd() - 0.5) * 0.2, y: (rnd() - 0.5) * 0.9 }); d += tempo * 1.9; }
      if (art === "m") { const eigene = magien[fuer]; d += tempo * 0.9; teile.push({ art: "mauer", d, fuer, m: eigene[Math.floor(rnd() * eigene.length)] }); fuer = 1 - fuer; d += tempo * 1.7; }
    });
    teile.forEach((t, i) => { t.nr = i; });
    return { tempo, teile, ringe: teile.filter((t) => t.art === "ring"), mauern: teile.filter((t) => t.art === "mauer"), ziel: d + tempo * 1.2 };
  }

  const regeln = { MINE, LUFT, DUCKT, mineStrecke, klappt, mussSpringen, sprungHoehe, BUCHT, SEE, seeBauen, seeSchritt, seeZiel, zieleDa, DRACHEN, RING, drachenStrecke, sterneFuer };

  // ==========================================================================
  // Was alle Fahrten gemeinsam haben
  // ==========================================================================
  const FIGUR = ["#f2639f", "#f58233"];
  const STILL = 4500;           // so lange nichts gehört: dann hilft jemand aus
  const PFEIL = (auf) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${auf ? "M50 10L88 52H66V90H34V52H12Z" : "M50 90L12 48H34V10H66V48H88Z"}" fill="currentColor" stroke="rgba(60,30,90,.35)" stroke-width="4" stroke-linejoin="round"/></svg>`;

  function basis(ctx, klasse, o) {
    const { B, el } = ctx;
    const BU = window.EinhornBuehne;
    const SZ = window.EinhornSzenen;
    const allein = ctx.allein();
    const ich = ctx.zuschauer() ? null : ctx.figur();
    const lokal = allein ? [0, 1] : ich === null ? [] : [ich];
    const wirt = el("div", `ei-fahrt ist-${klasse}${allein ? " ist-allein" : ""}`);
    const c = el("canvas", "ei-fahrt-bild");
    wirt.append(c);
    ctx.feld.append(wirt);
    const O = { wirt, c, g: c.getContext("2d"), breit: 1, hoch: 1, T: 30, allein, ich, lokal, pause: false, da: true, teilchen: [], ruhig: B.ruhig(), zeit: 0 };
    const { g } = O;

    // Drei Sterne oben: So viele gibt es noch. Wer anstösst, verliert sie.
    const stand = el("div", "ei-fahrt-stand");
    const sterne = [0, 1, 2].map(() => { const x = el("span", "ei-stern ist-voll"); stand.append(x); return x; });
    const eisen = el("b", "ei-fahrt-eisen", "0");
    const eisenKnoten = el("span", "ei-fahrt-hufeisen");
    eisenKnoten.append(B.ding("sachen", 13), eisen);
    stand.append(eisenKnoten);
    if (o.stand !== false) wirt.append(stand);
    let standAlt = 3;
    O.standZeigen = (noch, hufe) => {
      sterne.forEach((x, i) => x.classList.toggle("ist-voll", i < noch));
      if (noch < standAlt) SZ.kurz(stand, "ist-nein", 500);
      standAlt = noch;
      const t = String(hufe);
      if (eisen.textContent !== t) { eisen.textContent = t; SZ.kurz(eisenKnoten, "ist-froh", 350); }
    };

    O.funken = (x, y, farben, zahl, wucht = 1) => {
      if (O.ruhig) return;
      for (let i = 0; i < zahl && O.teilchen.length < 260; i += 1) { const w = Math.random() * TAU; const v = (1 + Math.random() * 4) * wucht; O.teilchen.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, t: 0, d: 0.5 + Math.random() * 0.6, f: farben[i % farben.length], r: 0.05 + Math.random() * 0.09 }); }
    };
    O.teilchenSchritt = (dt, schwer) => { for (let i = O.teilchen.length - 1; i >= 0; i -= 1) { const t = O.teilchen[i]; t.t += dt; t.x += t.vx * dt; t.y += t.vy * dt; t.vy += schwer * dt; if (t.t > t.d) O.teilchen.splice(i, 1); } };
    O.teilchenMalen = (X, Y) => { for (const t of O.teilchen) { g.globalAlpha = 1 - t.t / t.d; g.fillStyle = t.f; g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * O.T * (1 + t.t), 0, 7); g.fill(); } g.globalAlpha = 1; };
    // Ein Bild: Mitte unten auf (x, y), gr Punkte gross.
    O.setz = (blatt, nr, x, y, gr, { dreh = 0, spiegel = false, alpha = 1, quer = 1 } = {}) => {
      if (alpha <= 0.01 || x < -gr || x > O.breit + gr) return;
      const b = BU.ding(blatt, nr, Math.ceil(gr));
      if (!b) return;
      g.globalAlpha = alpha;
      if (!dreh && !spiegel && quer === 1) g.drawImage(b, Math.round(x - gr / 2), Math.round(y - gr), Math.round(gr), Math.round(gr));
      else { g.save(); g.translate(x, y - gr / 2); if (dreh) g.rotate(dreh); g.scale(spiegel ? -quer : quer, 1); g.drawImage(b, -gr / 2, -gr / 2, gr, gr); g.restore(); }
      g.globalAlpha = 1;
    };
    // Die Einhörner als fertige Bilder je Haltung, klein gerechnet.
    const tiere = [{}, {}];
    O.tier = (f, pose) => tiere[f][pose] || tiere[f].steh;
    O.tiereLaden = (posen) => [0, 1].forEach((f) => { const a = ctx.aussehen(f); posen.forEach((pose) => B.einhornBild(pose, a.maehne, a.schmuck).then((b) => { tiere[f][pose] = b; })); });
    O.taste = (klasseT, name, bild, beim) => {
      const b = SZ.knopf(`ei-fahrtknopf ${klasseT}`, name, null);
      if (typeof bild === "string") b.innerHTML = bild; else if (bild) b.append(bild);
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); beim(e); });
      return b;
    };

    // --- Die Leitung zum anderen Gerät ---
    const live = lokal.length < 2 ? ctx.live() : null;
    const abmelden = [];
    const texte = {};
    let gehoert = performance.now();
    let gesendet = 0;
    O.live = live;
    O.hoere = (nr, fn) => { if (live) abmelden.push(live.hoere(`${ctx.runde()}-${nr}`, (text) => fn(String(text || "")))); };
    O.gehoert = () => { gehoert = performance.now(); };
    O.sende = (nr, text, sofort = false, alle = 110) => {
      if (!live || !lokal.length) return;
      const jetzt = performance.now();
      if ((!sofort && jetzt - gesendet < alle) || texte[nr] === text) return;
      gesendet = jetzt;
      texte[nr] = text;
      live.schreibe(`${ctx.runde()}-${nr}`, text);
    };
    // Die andere fehlt: seit ein paar Sekunden kein Zeichen von ihr.
    O.fehlt = () => lokal.length === 1 && (!live || Boolean(ctx.fehlt?.()) || performance.now() - gehoert > STILL);

    // --- Geschafft ---
    let gemeldet = false;
    O.fertig = (sterneZahl, hufeisen) => {
      if (gemeldet || !lokal.length) return;
      gemeldet = true;
      // Einhorn 0 meldet es; das andere nur, wenn es niemand sonst tut.
      const warte = lokal.includes(0) || O.fehlt() ? 0 : 2600;
      window.setTimeout(() => { if (O.da) o.geschafft({ sterne: sterneZahl, hufeisen }); }, warte);
    };

    const taste = (e) => { if (!O.pause && o.taste?.(e)) e.preventDefault(); };
    window.addEventListener("keydown", taste);
    let vorher = 0;
    let rahmen = 0;
    O.los = (rechne, zeichne) => {
      const bild = (jetzt) => {
        if (!O.da) return;
        rahmen = window.requestAnimationFrame(bild);
        const dt = Math.min(0.1, (jetzt - vorher) / 1000 || 0);
        vorher = jetzt;
        if (!wirt.isConnected || document.hidden) return;
        const n = Math.max(1, Math.ceil(dt / 0.02));
        if (!O.pause) for (let i = 0; i < n; i += 1) { O.zeit += dt / n; rechne(dt / n); }
        zeichne(jetzt / 1000, dt);
      };
      rahmen = window.requestAnimationFrame((t) => { vorher = t; bild(t); });
    };
    O.groesse = (masstab) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wirt.clientWidth;
      const h = wirt.clientHeight;
      if (!w || !h) return;
      O.breit = Math.round(w * dpr);
      O.hoch = Math.round(h * dpr);
      if (c.width !== O.breit) c.width = O.breit;
      if (c.height !== O.hoch) c.height = O.hoch;
      O.dpr = dpr;
      O.T = masstab(O.breit, O.hoch);
    };
    O.ende = () => { O.da = false; window.cancelAnimationFrame(rahmen); window.removeEventListener("keydown", taste); abmelden.forEach((f) => f?.()); };
    return O;
  }
  // Ein Hintergrundbild, das deckt; verschoben um dx (-1 … 1) in dem, was übersteht.
  function deckt(g, bild, breit, hoch, dx = 0, dy = 0, mehr = 1) {
    const m = Math.max(breit / bild.naturalWidth, hoch / bild.naturalHeight) * mehr;
    const [w, h] = [bild.naturalWidth * m, bild.naturalHeight * m];
    const [x, y] = [-(w - breit) * (0.5 + dx / 2), -(h - hoch) * (0.5 + dy / 2)];
    g.drawImage(gross(bild, w, h), Math.round(x), Math.round(y));
    return { x, y, w, h };
  }
  // Ein grosses Bild auf die richtige Grösse vorgemalt: Danach ist es nur noch
  // ein Kopieren, kein Strecken in jedem Bild (das bremst Tablets).
  const vorgemalt = new Map();
  function gross(bild, w, h, spiegel = false) {
    const [b, o] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
    const k = `${bild.src}|${b}|${o}|${spiegel}`;
    if (!vorgemalt.has(k)) {
      if (vorgemalt.size > 5) vorgemalt.clear();
      const c = document.createElement("canvas");
      c.width = b;
      c.height = o;
      const q = c.getContext("2d");
      if (spiegel) { q.translate(b, 0); q.scale(-1, 1); }
      q.drawImage(bild, 0, 0, b, o);
      vorgemalt.set(k, c);
    }
    return vorgemalt.get(k);
  }
  // Ein weicher Lichtschein, einmal vorgemalt.
  const scheine = new Map();
  function schein(r, farbe) {
    const k = `${Math.round(r)}|${farbe}`;
    if (!scheine.has(k)) {
      if (scheine.size > 24) scheine.clear();
      const b = document.createElement("canvas");
      b.width = b.height = Math.round(r * 2);
      const q = b.getContext("2d");
      const v = q.createRadialGradient(r, r, 0, r, r, r);
      v.addColorStop(0, farbe);
      v.addColorStop(1, farbe.replace(/[\d.]+\)$/, "0)"));
      q.fillStyle = v;
      q.fillRect(0, 0, r * 2, r * 2);
      scheine.set(k, b);
    }
    return scheine.get(k);
  }

  // ==========================================================================
  // Die Lorenfahrt
  // ==========================================================================
  function mine(ctx, k, { geschafft }) {
    const { B } = ctx;
    const P = mineStrecke(k);
    const lore = { x: 0, v: 0, stoss: 0, wackelt: 0, fertig: 0 };
    const taten = [0, 1].map(() => ({ art: "", seit: 99, nr: 0, hits: 0, gut: 0 }));
    const geholt = new Set();
    let eisenDu = 0;
    let zielX = 0;                 // wo die Lore beim anderen Gerät ist
    let zielV = 0;
    let gewechselt = 0;
    let los = B.ruhig() ? 1.4 : 2.4;
    let gelesen = true;
    let hinten = null;
    const O = basis(ctx, "mine", {
      geschafft,
      taste(e) {
        if (e.repeat) return false;
        if (O.allein && (e.code === "KeyA" || e.code === "ShiftLeft")) { tue(0); return true; }
        if (O.allein && (e.code === "KeyL" || e.code === "ShiftRight")) { tue(1); return true; }
        if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) { if (O.allein) tue(e.code === "ArrowDown" ? 1 - springer() : springer()); else O.lokal.forEach(tue); return true; }
        return false;
      },
    });
    const { g } = O;
    B.bild("b-mine").then((b) => { hinten = b; });
    B.laden(["mine", "raeuber2", "land2"]);
    O.tiereLaden(["steh", "jubel", "zauber"]);

    const springer = (x = lore.x) => P.rollen.filter((r) => r.x <= x).pop().springt;
    const naechstes = () => P.hindernisse.find((t) => t.x > lore.x + 0.2);
    const riesig = () => { const t = naechstes(); return Boolean(t && t.fuer === 2 && t.x - lore.x < P.tempo * 2); };
    const artFuer = (f) => (springer() === f || riesig() ? "s" : "d");
    // Zwei grosse Knöpfe, einer je Einhorn: Pfeil hinauf oder hinunter.
    const tasten = O.lokal.map((f) => { const b = O.taste(`ist-f${f} ist-${O.allein ? (f ? "rechts" : "links") : "rechts"}`, "Springen oder ducken", PFEIL(true), () => tue(f)); O.wirt.append(b); return { f, b, art: "s" }; });
    O.c.addEventListener("pointerdown", (e) => { e.preventDefault(); if (O.allein) { const r = O.c.getBoundingClientRect(); tue(e.clientX - r.left < r.width / 2 ? 0 : 1); } else O.lokal.forEach(tue); });
    function tue(f) {
      const t = taten[f];
      if (O.pause || !O.lokal.includes(f) || lore.fertig) return;
      ctx.tippUhr();
      const art = artFuer(f);
      if (t.art === "s" && t.seit < LUFT * 0.8) return;
      los_(f, art);
      schicke(true);
    }
    function los_(f, art) { Object.assign(taten[f], { art, seit: 0, nr: taten[f].nr + 1 }); B.klang(art === "s" ? "huepf" : "wusch"); }
    function rumms(f, nr) {
      taten[f].hits |= 1 << nr;
      lore.stoss = 0.7;
      lore.wackelt = 0.8;
      B.klang("poch");
      O.funken(lore.x + 1, -1, ["#d9b98a", "#8f7a66", "#ffffff"], 16);
    }
    const viele = (z) => { let n = 0; for (let b = z; b; b &= b - 1) n += 1; return n; };
    const fehler = () => viele(taten[0].hits | taten[1].hits);
    const noch = () => sterneFuer(fehler(), 1, 4);
    const hufe = () => Math.floor(Math.max(geholt.size, eisenDu) / 3) + (lore.fertig ? 3 : 0);

    // --- Das andere Gerät ---
    const packe = () => { const t = taten[O.ich]; return [Math.round(lore.x * 20), Math.round(lore.v * 10), t.art === "s" ? 1 : 2, Math.min(999, Math.round(t.seit * 100)), t.nr % 1000, t.hits, t.gut, geholt.size, lore.fertig ? 1 : 0].join(","); };
    const schicke = (sofort) => { if (O.lokal.length === 1 && gelesen) O.sende(O.ich, packe(), sofort); };
    function lies(f, text) {
      const w = text.split(",").map(Number);
      if (w.length < 9 || w.some((x) => !Number.isFinite(x))) return;
      const t = taten[f];
      O.gehoert();
      zielX = w[0] / 20;
      zielV = w[1] / 10;
      if (Math.abs(zielX - lore.x) > 5) lore.x = zielX;
      if (w[4] !== t.nr % 1000) { if (w[3] < 60) los_(f, w[2] === 1 ? "s" : "d"); t.nr = w[4]; }
      for (const h of P.hindernisse) if (w[5] & ~t.hits & (1 << h.nr)) rumms(f, h.nr);
      t.hits |= w[5];
      t.gut |= w[6];
      eisenDu = w[7];
    }
    if (O.live) {
      [0, 1].filter((f) => !O.lokal.includes(f)).forEach((f) => O.hoere(f, (text) => { if (text) lies(f, text); }));
      if (O.lokal.length) {
        gelesen = false;
        let erst = true;
        O.hoere(O.ich, (text) => { if (!erst) return; erst = false; gelesen = true; const w = text.split(",").map(Number); if (w.length < 9 || w.some((x) => !Number.isFinite(x))) return; lore.x = w[0] / 20; Object.assign(taten[O.ich], { nr: w[4], hits: w[5], gut: w[6] }); los = Math.min(los, 1); });
      }
    }

    function rechne(dt) {
      if (!gelesen) return;
      if (los > 0) { los -= dt; schicke(false); return; }
      const vor = lore.x;
      lore.stoss = Math.max(0, lore.stoss - dt);
      lore.wackelt = Math.max(0, lore.wackelt - dt);
      taten.forEach((t) => { t.seit += dt; });
      zielX += zielV * dt;
      const fehlt = O.fehlt();
      const vorne = O.lokal.length === 1 && !fehlt && zielX ? klemm((zielX - lore.x) * 0.12, -0.1, 0.16) : 0;
      const soll = lore.fertig ? 0 : P.tempo * (lore.stoss > 0 ? 0.4 : 1) * (1 + vorne);
      lore.v = naeher(lore.v, soll, dt * (lore.fertig ? 1.6 : 3));
      lore.x += lore.v * dt;
      if (!O.lokal.length && zielX) lore.x = naeher(lore.x, zielX, dt * 5);
      const steht = hoehe();
      P.sterne.forEach((q, i) => { if (!geholt.has(i) && q.x > vor - 0.4 && q.x <= lore.x + 0.5 && Math.abs(q.y - 0.9 - steht) < 1.25) { geholt.add(i); B.klang("nimm", { hoehe: 1 + (geholt.size % 8) * 0.06 }); O.funken(q.x, -q.y, ["#ffe07a", "#ffffff"], 5, 0.6); } });
      for (const t of P.hindernisse) {
        const wer = t.fuer === 2 ? [0, 1] : [t.fuer];
        for (const f of wer) {
          const meins = O.lokal.includes(f);
          const hilft = !meins && fehlt;
          // Der Maulwurf springt für die Fehlende ein.
          if (hilft && t.x - lore.x < P.tempo * (mussSpringen(t) ? 0.42 : 0.3) && t.x > lore.x && !(taten[f].hilfe === t.nr)) { taten[f].hilfe = t.nr; los_(f, mussSpringen(t) ? "s" : "d"); }
          if (!(vor < t.x && lore.x >= t.x) || !(meins || hilft)) continue;
          const q = taten[f];
          if (hilft || klappt(t, q.art === "s" ? q.seit : 99, q.art === "d" ? q.seit : -1)) { q.gut |= 1 << t.nr; if (t.fuer !== 2) { B.klang("richtig"); O.funken(t.x, -2, ["#ffffff", FIGUR[f]], 8, 0.7); } } else rumms(f, t.nr);
          schicke(true);
        }
        if (t.fuer === 2 && !t.froh && taten[0].gut & taten[1].gut & (1 << t.nr)) { t.froh = true; B.klang("glitzer"); O.funken(lore.x, -2, B.REGENBOGEN, 34, 1.4); }
      }
      const w = P.rollen.filter((r) => r.x <= lore.x).length - 1;
      if (w > gewechselt) { gewechselt = w; lore.dreht = 0.6; B.klang("ring"); ctx.ausrufen("Tausch!", "ist-gold"); O.funken(lore.x, -1.5, B.REGENBOGEN, 26, 1.2); }
      lore.dreht = Math.max(0, (lore.dreht || 0) - dt);
      if (!lore.fertig && lore.x >= P.ziel) { lore.fertig = 0.01; B.klang("fertig"); O.funken(P.ziel, -2, B.REGENBOGEN, 60, 1.6); schicke(true); }
      if (lore.fertig) { lore.fertig += dt; if (lore.fertig > 2) O.fertig(noch(), hufe()); }
      tasten.forEach((t) => { const a = artFuer(t.f); if (a !== t.art) { t.art = a; t.b.innerHTML = PFEIL(a === "s"); window.EinhornSzenen.kurz(t.b, "ist-froh", 500); } t.b.classList.toggle("ist-riesig", riesig()); });
      O.standZeigen(noch(), hufe());
      O.teilchenSchritt(dt, 7);
      schicke(false);
    }
    const hoehe = () => Math.max(...taten.map((t) => (t.art === "s" ? sprungHoehe(t.seit) * (riesig() && taten.every((q) => q.art === "s" && q.seit < LUFT) ? 1.25 : 1) : 0)));
    const duckt = () => Math.max(...taten.map((t) => (t.art === "d" && t.seit < DUCKT ? Math.min(1, t.seit * 9, (DUCKT - t.seit) * 7) : 0)));

    // --- Zeichnen ---
    let nacht = 0;
    const welle = (x) => Math.sin(x * 0.23) * 0.45 + Math.sin(x * 0.097 + 2) * 0.5;
    const links = () => Math.min(5.6, (O.breit / O.T) * (O.breit < O.hoch ? 0.24 : 0.28));
    const X = (x) => (x - lore.x + links()) * O.T;
    const boden = () => O.hoch * (O.breit < O.hoch ? 0.62 : 0.74);
    const Y = (y, x = lore.x) => boden() + (y - welle(x) + welle(lore.x) * 0.55) * O.T;
    // Wer muss, sieht man an der Farbe – und am Pfeil, was.
    function schild(t, alpha, z) {
      const auf = mussSpringen(t);
      const farben = t.fuer === 2 ? FIGUR : [FIGUR[t.fuer]];
      const T = O.T;
      const x = X(t.x);
      const y = Y(-(auf ? (t.fuer === 2 ? 3.5 : 2.9) : 3.3), t.x) + Math.sin(z * 5) * T * 0.08;
      g.globalAlpha = alpha;
      farben.forEach((f, i) => {
        const px = x + (farben.length > 1 ? (i - 0.5) * T * 1.1 : 0);
        g.fillStyle = f;
        g.strokeStyle = "#fff";
        g.lineWidth = T * 0.09;
        g.beginPath();
        g.arc(px, y, T * 0.5, 0, 7);
        g.fill();
        g.stroke();
        g.fillStyle = "#fff";
        const r = auf ? -1 : 1;
        g.beginPath();
        g.moveTo(px, y + r * T * 0.3);
        g.lineTo(px - T * 0.27, y);
        g.lineTo(px - T * 0.1, y);
        g.lineTo(px - T * 0.1, y - r * T * 0.26);
        g.lineTo(px + T * 0.1, y - r * T * 0.26);
        g.lineTo(px + T * 0.1, y);
        g.lineTo(px + T * 0.27, y);
        g.fill();
      });
      g.globalAlpha = 1;
    }
    function zeichne(z, dt) {
      const { breit, hoch, T } = O;
      const imDunkeln = P.dunkel.some(([a, b]) => lore.x > a && lore.x < b);
      nacht = naeher(nacht, imDunkeln ? 1 : 0, dt * 2.4);
      if (hinten) {
        const bh = hoch * 0.86;
        const bw = bh * 1.5;
        const ab = (((lore.x * T * 0.3) % (bw * 2)) + bw * 2) % (bw * 2);
        for (let i = 0, x = -ab; x < breit; x += bw, i += 1) {
          if (x + bw < 0) continue;
          g.drawImage(gross(hinten, bw + 1, bh, i % 2 === 1), Math.round(x), 0);
        }
      } else { g.fillStyle = "#2c2236"; g.fillRect(0, 0, breit, hoch); }
      if (nacht > 0.02) { g.globalAlpha = nacht * 0.94; g.fillStyle = "#0d0818"; g.fillRect(0, 0, breit, hoch); g.globalAlpha = 1; }
      // Der Fels unter dem Gleis.
      g.fillStyle = "#31232c";
      g.beginPath();
      g.moveTo(0, hoch);
      for (let px = 0; px <= breit + T; px += T * 0.7) { const x = lore.x - links() + px / T; g.lineTo(px, Y(0.32, x)); }
      g.lineTo(breit + T, hoch);
      g.fill();
      g.fillStyle = "#43313a";
      for (let i = Math.floor(lore.x - links()) - 1; X(i) < breit + T; i += 1) { const q = Math.abs(Math.sin(i * 91.7)); g.beginPath(); g.ellipse(X(i + q), Y(0.9 + q * 3.4, i), T * (0.35 + q * 0.5), T * (0.16 + q * 0.2), 0, 0, 7); g.fill(); }
      // Kristalle und Laternen am Weg.
      for (let i = Math.floor((lore.x - links()) / 3) - 1; X(i * 3) < breit + T * 2; i += 1) {
        const q = Math.abs(Math.sin(i * 37.3));
        const x = i * 3 + q * 1.4;
        if (i % 3 === 0) { const px = X(x); const py = Y(-4.6, x); g.strokeStyle = "rgba(20,12,20,.7)"; g.lineWidth = T * 0.06; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, py - T); g.stroke(); const s = schein(T * 1.9, "rgba(255,206,120,.5)"); g.drawImage(s, px - T * 1.9, py - T * 2.5); O.setz("mine", 7, px, py, T * 1.3); } else O.setz("mine", q > 0.5 ? 4 : 5, X(x), Y(2.4 + q, x), T * (1.1 + q * 0.7), { alpha: 0.92 });
      }
      // Gleis: Schwellen und zwei Schienen.
      g.fillStyle = "#7a5236";
      const a = Math.floor((lore.x - links() - 1) / 0.8);
      for (let i = a; X(i * 0.8) < breit + T; i += 1) { const x = i * 0.8; g.fillRect(X(x) - T * 0.14, Y(0.02, x), T * 0.28, T * 0.36); }
      for (const [dy, f, d] of [[0.16, "#5f6574", 0.13], [0.1, "#c3cad8", 0.06]]) { g.strokeStyle = f; g.lineWidth = T * d; g.beginPath(); for (let px = -T; px <= breit + T; px += T * 0.5) { const x = lore.x - links() + px / T; if (px === -T) g.moveTo(px, Y(dy, x)); else g.lineTo(px, Y(dy, x)); } g.stroke(); }
      // Was am Weg liegt.
      P.sterne.forEach((q, i) => { if (!geholt.has(i)) O.setz("mine", 6, X(q.x), Y(-q.y + 0.3, q.x) + Math.sin(z * 4 + i) * T * 0.06, T * 0.62, { quer: Math.max(0.25, Math.abs(Math.cos(z * 2.4 + i))) }); });
      for (const t of P.teile) {
        const x = X(t.x);
        if (x < -T * 4 || x > breit + T * 4) continue;
        if (t.art === "wechsel") { O.setz("mine", 8, x - T * 0.9, Y(0.1, t.x), T * 1.9); O.setz("mine", 9, x + T * 0.9, Y(0.1, t.x), T * 1.9); continue; }
        // Im Dunkeln sieht jede nur, was die andere tun muss – das eigene
        // Hindernis taucht erst kurz vorher auf.
        const nah = (t.x - lore.x) / P.tempo;
        const eigenes = O.lokal.length === 1 && t.fuer === O.ich && !O.fehlt();
        const sicht = eigenes && nah > 0 ? 1 - nacht * klemm((nah - 0.62) * 3, 0, 1) : 1;
        if (t.art === "stein") O.setz("mine", 1, x, Y(0.35, t.x), T * 1.75, { alpha: sicht });
        if (t.art === "brocken") O.setz("raeuber2", 1, x, Y(0.35, t.x), T * 2.3, { alpha: sicht });
        if (t.art === "balken") { const y = Y(-1.62, t.x); g.globalAlpha = sicht; g.strokeStyle = "#a98a5c"; g.lineWidth = T * 0.09; g.beginPath(); g.moveTo(x - T * 0.92, 0); g.lineTo(x - T * 0.92, y - T * 1.2); g.moveTo(x + T * 0.92, 0); g.lineTo(x + T * 0.92, y - T * 1.2); g.stroke(); g.globalAlpha = 1; O.setz("mine", 2, x, y + T * 0.2, T * 2.6, { alpha: sicht }); }
        if (t.art === "fleder") for (let i = 0; i < 3; i += 1) O.setz("mine", 3, x + (i - 1) * T * 0.75, Y(-1.5 - (i % 2) * 0.5, t.x) + Math.sin(z * 7 + i * 2) * T * 0.15, T * 1.15, { alpha: sicht, quer: 0.75 + Math.abs(Math.sin(z * 11 + i)) * 0.3 });
        if (t.x > lore.x - 0.5) schild(t, klemm((x - X(lore.x)) / T, 0, 1) * (eigenes ? sicht : 1), z);
      }
      // Am Ziel: der Maulwurf winkt – und zuletzt liegt da das Drachenei.
      const zx = X(P.ziel + 6.8);
      if (zx < breit + T * 4) {
        const s = schein(T * 3.4, "rgba(255,240,170,.75)");
        g.drawImage(s, zx - T * 3.4, Y(-2, P.ziel) - T * 3.4);
        if (k.e === 2) O.setz("mine", 10, zx, Y(0.2, P.ziel) - Math.abs(Math.sin(z * 3)) * T * 0.12, T * 3, { dreh: Math.sin(z * 9) * 0.05 }); else { O.setz("mine", 4, zx - T * 0.8, Y(0.3, P.ziel), T * 2.8); O.setz("mine", 5, zx + T * 1, Y(0.3, P.ziel), T * 2.4); }
        O.setz("mine", 11, zx - T * 2.2, Y(0.25, P.ziel) - (lore.fertig ? Math.abs(Math.sin(z * 6)) * T * 0.4 : 0), T * 1.9);
      }
      // Hinter der Lore rollt am Schluss ein Riesenfelsen her.
      if (k.e === 2 && P.rollen.length > 1 && lore.x > P.rollen[P.rollen.length - 1].x) {
        const seit = lore.x - P.rollen[P.rollen.length - 1].x;
        const rx = klemm(seit * 0.16 - 2.2, -2.2, lore.stoss > 0 ? 1.5 : 1) - (lore.fertig ? lore.fertig * 2 : 0);
        O.setz("raeuber2", 1, rx * T, Y(0.7, lore.x - links() + rx), T * 5, { dreh: lore.x * 0.9 });
      }
      // Die Lore mit den beiden Einhörnern.
      const h = hoehe();
      const tief = duckt();
      const lx = X(lore.x) + (lore.wackelt > 0 ? Math.sin(z * 60) * T * 0.09 : 0);
      const ly = Y(0.12 - h) - (los <= 0 && !lore.fertig ? Math.abs(Math.sin(z * 17)) * T * 0.035 : 0);
      const steigt = Math.atan2(-(welle(lore.x + 0.6) - welle(lore.x - 0.6)), 1.2) * 0.8 + (h > 0 ? (taten.find((t) => t.art === "s" && t.seit < LUFT)?.seit / LUFT - 0.5 || 0) * 0.35 : 0) + (lore.dreht > 0 ? Math.sin(lore.dreht * 21) * 0.12 : 0);
      if (nacht > 0.02) { const s = schein(T * 5.2, "rgba(255,206,130,.5)"); g.globalAlpha = nacht; g.drawImage(s, lx - T * 4.4, ly - T * 6.4); g.globalAlpha = 1; }
      if (h > 0.05) { g.fillStyle = "rgba(10,5,15,.35)"; g.beginPath(); g.ellipse(lx, Y(0.14), T * (1.1 - h * 0.12), T * 0.14, 0, 0, 7); g.fill(); }
      g.save();
      g.translate(lx, ly);
      g.rotate(steigt);
      const tausch = gewechselt % 2;
      [0, 1].forEach((f) => {
        const jubelt = lore.fertig || (taten[f].art === "s" && taten[f].seit < LUFT);
        const b = O.tier(f, jubelt && taten[f].art === "s" ? "zauber" : lore.fertig ? "jubel" : "steh");
        if (!b) return;
        const gr = T * 2.5;
        const seite = (f === 1) !== Boolean(tausch) ? 0.52 : -0.5;
        g.drawImage(b, T * seite - gr / 2, -T * 0.95 - gr + tief * T * 1.35 - (taten[f].art === "s" && taten[f].seit < LUFT ? T * 0.16 : 0), gr, gr);
      });
      const lb = window.EinhornBuehne.ding("mine", 0, Math.ceil(T * 2.9));
      if (lb) { g.scale(-1, 1); g.drawImage(lb, -T * 1.45, -T * 2.62, T * 2.9, T * 2.9); }
      g.restore();
      if (lore.v > 1 && h < 0.05 && !O.ruhig && Math.random() < 0.5) O.teilchen.push({ x: lore.x - 0.9 + Math.random(), y: 0.1, vx: -2 - Math.random() * 2, vy: -1 - Math.random() * 2, t: 0, d: 0.3, f: "#ffc35c", r: 0.035 });
      O.teilchenMalen(X, (y) => Y(y));
      strichZiel(O, lore.x / P.ziel);
    }
    O.los(rechne, zeichne);
    return {
      groesse: () => O.groesse((b, h) => Math.max(b / 19, Math.min(b / 11.5, h / 10.5))),
      pause(an) { O.pause = an; }, weg: O.ende,
      fuerPruefung: { P, lore, taten, tue, geholt, fehler, naechstes },
    };
  }
  // Wie weit es noch ist: ein feiner Balken am unteren Rand.
  function strichZiel(O, wie) {
    const { g, breit, hoch } = O;
    const [bx, bb, by] = [breit * 0.32, breit * 0.36, hoch - Math.max(9, hoch * 0.02)];
    const h = Math.max(6, hoch * 0.009);
    g.fillStyle = "rgba(20,10,40,.45)";
    g.fillRect(bx, by - h / 2, bb, h);
    g.fillStyle = "#ffd75e";
    g.fillRect(bx, by - h / 2, bb * klemm(wie, 0, 1), h);
    g.beginPath();
    g.arc(bx + bb * klemm(wie, 0, 1), by, h * 1.4, 0, 7);
    g.fill();
  }

  // ==========================================================================
  // Der Schatzsee
  // ==========================================================================
  const EREIGNIS = ["welle", "rumms", "strudel", "hai", "biss", "geholt", "schatz", "nichts", "wechsel", "wal", "herz", "froh", "wurf", "platsch", "nass", "fertig"];
  function bucht(ctx, k, { geschafft }) {
    const { B, el } = ctx;
    const SZ = window.EinhornSzenen;
    const W = seeBauen(k);
    W.segel = false;
    const ein = [0, 1].map(() => ({ kurs: null, segelNr: 0, segel: false, feuerNr: 0, zeigNr: 0, zx: 0, zy: 0 }));
    const gesehen = [0, 1].map(() => ({ segelNr: 0, feuerNr: 0, zeigNr: 0 }));
    let feuer = false;
    let finger = null;
    const tasten = new Set();
    let los = B.ruhig() ? 1 : 1.8;
    let fertigSeit = 0;
    let ohneZiel = 0;
    let geholtAlt = 0;
    let zeichen = null;                // wohin die andere gezeigt hat
    const spur = [];
    const strahlen = [];
    const ruf = { nr: 0, liste: [] };  // die letzten Ereignisse, für das andere Gerät
    let gehoertNr = 0;
    let gelesen = true;
    let ZX = W.x;
    let ZY = W.y;
    let ZW = W.w;
    let meer = null;
    const O = basis(ctx, "bucht", {
      geschafft,
      taste(e) {
        if (/^Arrow/.test(e.code)) { tasten.add(e.code); return true; }
        if (e.repeat) return false;
        if (e.code === "Space") { if (W.art === "piraten" && darfSegeln()) schiesse(); else segeln(); return true; }
        if (e.code === "Enter" || e.key === "s" || e.key === "S") { segeln(); return true; }
        return false;
      },
    });
    const taste0 = (e) => tasten.delete(e.code);
    window.addEventListener("keyup", taste0);
    const { g } = O;
    B.bild("t-meer").then((b) => { meer = b; });
    B.laden(["see", "tierchen", "gross", "murr2", "sachen"]);
    O.tiereLaden(["steh", "jubel"]);
    const ich = O.ich ?? 0;
    const solo = () => O.allein || O.fehlt();
    const darfSteuern = () => O.lokal.length > 0 && (solo() || W.steuert === ich);
    const darfSegeln = () => O.lokal.length > 0 && (solo() || W.steuert !== ich);

    // --- Die Knöpfe: Segel, Herzkanone, Schatzkarte ---
    const SEGEL = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8V80" stroke="#8a5a34" stroke-width="6" stroke-linecap="round"/><path class="ei-segel-auf" d="M54 14C80 22 88 46 84 66L54 62Z" fill="#8d5bea"/><path class="ei-segel-auf" d="M46 20C26 30 18 48 18 62L46 58Z" fill="#b9a0f5"/><path class="ei-segel-zu" d="M22 24H78" stroke="#b9a0f5" stroke-width="13" stroke-linecap="round"/><path d="M12 78H88C84 92 74 95 64 95H36C26 95 16 92 12 78Z" fill="#c98a4e" stroke="#8a5a34" stroke-width="3"/></svg>';
    const HERZ = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 88C14 62 8 42 14 28C22 10 44 12 50 30C56 12 78 10 86 28C92 42 86 62 50 88Z" fill="#ff5d92" stroke="#fff" stroke-width="6"/></svg>';
    const segelknopf = O.taste("ist-segel ist-rechts", "Segel", SEGEL, () => segeln());
    O.wirt.append(segelknopf);
    const kanone = W.art === "piraten" ? O.taste("ist-kanone ist-rechts2", "Herzkanone", HERZ, () => schiesse()) : null;
    if (kanone) O.wirt.append(kanone);
    const blatt = W.art === "schatz" ? el("canvas", "ei-schatzkarte") : null;
    if (blatt) O.wirt.append(blatt);
    function segeln() {
      if (O.pause || !darfSegeln() || W.fertig) return;
      ctx.tippUhr();
      const m = ein[ich];
      m.segel = !W.segel;
      m.segelNr = (m.segelNr % 900) + 1;
      B.klang("wusch");
      SZ.kurz(segelknopf, "ist-froh", 350);
      W.segel = m.segel;
      m.gewollt = O.zeit;
      schicke(true);
    }
    function schiesse() {
      if (O.pause || !kanone || !darfSegeln() || W.fertig) return;
      ctx.tippUhr();
      ein[ich].feuerNr = (ein[ich].feuerNr % 900) + 1;
      SZ.kurz(kanone, "ist-froh", 250);
      schicke(true);
    }
    const ort = (e) => { const r = O.c.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * O.breit, y: ((e.clientY - r.top) / r.height) * O.hoch }; };
    O.c.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (O.pause || !O.lokal.length) return;
      ctx.tippUhr();
      const p = ort(e);
      if (darfSteuern()) { finger = p; O.c.setPointerCapture?.(e.pointerId); return; }
      // Wer nicht steuert, zeigt: Ein Stern leuchtet für beide auf.
      const m = ein[ich];
      Object.assign(m, { zeigNr: (m.zeigNr % 900) + 1, zx: klemm((p.x - O.breit / 2) / O.T + kam.x, 0, SEE.breit), zy: klemm((p.y - O.hoch / 2) / O.T + kam.y, 0, SEE.hoch) });
      zeichen = { x: m.zx, y: m.zy, t: 0 };
      B.klang("glitzer");
      schicke(true);
    });
    O.c.addEventListener("pointermove", (e) => { if (finger) finger = ort(e); });
    ["pointerup", "pointercancel"].forEach((n) => O.c.addEventListener(n, () => { finger = null; }));

    // --- Zwei Geräte, ein Schiff ---
    // Einhorn 0 führt; fehlt es, das andere. Beide kennen denselben See.
    const fuehrt = () => O.lokal.length === 2 || (O.lokal.length === 1 && gelesen && (ich === 0 || O.fehlt()));
    const Z = (x, m = 20) => Math.max(0, Math.round(x * m));
    const W2 = (w) => Math.round((((w % TAU) + TAU) % TAU) * 100);
    const packeEin = () => { const m = ein[ich]; return [m.kurs === null ? 999 : W2(m.kurs), m.segelNr, m.segel ? 1 : 0, m.feuerNr, m.zeigNr, Z(m.zx), Z(m.zy), Math.floor(O.zeit) % 1000].join(","); };
    const packeSee = () => [
      [Z(W.zeit, 10), Z(W.x), Z(W.y), W2(W.w), Z(W.v), W.geholt, W.steuert, W.fehler, Z(W.dreht, 10), Z(W.stoss, 10), W.welle, W.gerettet, Z(W.wal, 10), W.fertig ? 1 : 0, W.eisen, W.segel ? 1 : 0, Z(W.graebt, 10)].join(","),
      W.haie.map((h) => [Z(h.x), Z(h.y), W2(h.w), h.jagt ? 1 : 0].join(",")).join("|"),
      W.boote.map((b) => [Z(b.x), Z(b.y), Math.max(0, b.hp), b.froh ? 1 : 0, b.seite > 0 ? 1 : 0].join(",")).join("|"),
      W.bomben.map((b) => [Z(b.x), Z(b.y), Z(b.vx), Z(b.vy), Z(b.t, 100)].join(",")).join("|"),
      ruf.liste.map((r) => [r.nr, EREIGNIS.indexOf(r.art), Z(r.x || 0), Z(r.y || 0), Z(r.zx || 0), Z(r.zy || 0)].join(",")).join("|"),
    ].join(";");
    function liesSee(text, ganz) {
      const teile = text.split(";");
      const w = (teile[0] || "").split(",").map(Number);
      if (teile.length < 5 || w.length < 17 || w.some((x) => !Number.isFinite(x))) return;
      const felder = (t) => (t ? t.split("|").map((q) => q.split(",").map(Number)) : []);
      if (w[0] / 10 < W.zeit - 3 && !ganz) return;
      if (fuehrt() && w[0] / 10 < W.zeit + 0.3) return;
      W.zeit = w[0] / 10;
      [ZX, ZY, ZW] = [w[1] / 20, w[2] / 20, w[3] / 100];
      if (ganz || fuehrt() || Math.hypot(W.x - ZX, W.y - ZY) > 4) { W.x = ZX; W.y = ZY; W.w = ZW; }
      Object.assign(W, { v: w[4] / 20, geholt: w[5], steuert: w[6], fehler: w[7], dreht: w[8] / 10, stoss: w[9] / 10, welle: w[10], gerettet: w[11], wal: w[12] / 10, fertig: Boolean(w[13]), eisen: w[14], graebt: w[16] / 10 });
      if (!(O.zeit - (ein[ich].gewollt ?? -9) < 0.7)) W.segel = Boolean(w[15]);
      felder(teile[1]).forEach((h, i) => { if (W.haie[i]) Object.assign(W.haie[i], { zx: h[0] / 20, zy: h[1] / 20, w: h[2] / 100, jagt: Boolean(h[3]) }); });
      W.boote = felder(teile[2]).map((b, i) => ({ stoss: 0, wirft: 3, ...(W.boote[i] || { x: b[0] / 20, y: b[1] / 20 }), zx: b[0] / 20, zy: b[1] / 20, hp: b[2], froh: b[3] ? W.boote[i]?.froh || 0.01 : 0, seite: b[4] ? 1 : -1 }));
      W.bomben = felder(teile[3]).map((b) => ({ x: b[0] / 20, y: b[1] / 20, vx: b[2] / 20, vy: b[3] / 20, t: b[4] / 100, d: 1.5 }));
      for (const r of felder(teile[4])) { if (r[0] <= gehoertNr) continue; gehoertNr = r[0]; ruf.nr = Math.max(ruf.nr, r[0]); if (!ganz) erlebe({ art: EREIGNIS[r[1]], x: r[2] / 20, y: r[3] / 20, zx: r[4] / 20, zy: r[5] / 20 }); }
    }
    function liesEin(f, text) {
      const w = text.split(",").map(Number);
      if (w.length < 8 || w.some((x) => !Number.isFinite(x))) return;
      O.gehoert();
      const m = ein[f];
      Object.assign(m, { kurs: w[0] === 999 ? null : w[0] / 100, segelNr: w[1], segel: Boolean(w[2]), feuerNr: w[3], zx: w[5] / 20, zy: w[6] / 20 });
      if (w[4] !== m.zeigNr) { m.zeigNr = w[4]; if (w[4]) { zeichen = { x: m.zx, y: m.zy, t: 0 }; B.klang("glitzer"); } }
    }
    function schicke(sofort) {
      if (O.lokal.length !== 1 || !gelesen) return;
      O.sende(ich, packeEin(), sofort, 90);
      if (fuehrt()) O.sende(2 + ich, packeSee(), sofort || ruf.neu, 90);
      ruf.neu = false;
    }
    if (O.live) {
      const du = 1 - ich;
      gelesen = !O.lokal.length;
      let zwei = 2;
      const einmal = () => { zwei -= 1; if (zwei <= 0) gelesen = true; };
      if (O.lokal.length) window.setTimeout(() => { gelesen = true; }, 2500);
      [2, 3].forEach((nr) => { let erst = true; O.hoere(nr, (text) => { if (text) { if (nr !== 2 + ich || !O.lokal.length) O.gehoert(); if (erst || nr !== 2 + ich || !O.lokal.length) liesSee(text, erst); if (erst && text) los = Math.min(los, 0.5); } if (erst) { erst = false; einmal(); } }); });
      (O.lokal.length ? [du] : [0, 1]).forEach((f) => O.hoere(f, (text) => { if (text) liesEin(f, text); }));
    }

    // --- Was passiert, sieht und hört man ---
    function erlebe(e) {
      const wo = (farben, n, wucht) => O.funken(e.x, e.y, farben, n, wucht);
      if (e.art === "rumms") { B.klang("poch"); wo(["#ffffff", "#9b8c80"], 14); }
      if (e.art === "strudel") { B.klang("wusch"); wo(["#ffffff", "#9fe6ff"], 20); }
      if (e.art === "hai") B.klang("ueberfall");
      if (e.art === "biss" || e.art === "nass") { B.klang("platsch"); wo(["#ffffff", "#bfeaff"], 20); }
      if (e.art === "platsch") { B.klang("platsch"); wo(["#ffffff", "#bfeaff"], 10); }
      if (e.art === "wurf") B.klang("schuss");
      if (e.art === "geholt") { B.klang("richtig"); B.klang("nimm"); wo(["#ffe07a", "#ffffff"], 22); }
      if (e.art === "schatz") { B.klang("fertig"); wo(["#ffd23f", "#fff3b0", "#ff8fc0"], 46, 1.5); strahlen.push({ art: "truhe", x: e.x, y: e.y, t: 0, d: 2.2 }); ctx.konfetti(O.wirt); }
      if (e.art === "nichts") { B.klang("tipp"); wo(["#e2c48c", "#c9a368"], 16); strahlen.push({ art: "krabbe", x: e.x, y: e.y, t: 0, d: 1.6 }); }
      if (e.art === "wechsel") { finger = null; B.klang("ring"); if (!solo()) ctx.ausrufen("Tausch!", "ist-gold"); }
      if (e.art === "welle") B.klang("ueberfall");
      if (e.art === "herz") { B.klang("kanone"); strahlen.push({ art: "herz", x: e.x, y: e.y, zx: e.zx, zy: e.zy, t: 0, d: 0.35 }); }
      if (e.art === "froh") { B.klang("glitzer"); B.klang("kicher"); wo(["#ff8fc0", "#ffffff", "#ffd23f"], 26, 1.2); }
      if (e.art === "wal") { B.klang("doppelbogen"); wo(["#ffffff", "#9fe6ff"], 60, 2); ctx.ausrufen("Ein Wal!", "ist-gold"); }
      if (e.art === "fertig") { B.klang("fertig"); O.funken(W.x, W.y, B.REGENBOGEN, 60, 1.8); }
    }

    let kursAlt = 0;
    let pruefKurs = null;
    function rechne(dt) {
      if (!gelesen) return;
      O.teilchenSchritt(dt, 0);
      if (zeichen && (zeichen.t += dt) > 3) zeichen = null;
      for (let i = strahlen.length - 1; i >= 0; i -= 1) { strahlen[i].t += dt; if (strahlen[i].t > strahlen[i].d) strahlen.splice(i, 1); }
      if (los > 0) { los -= dt; schicke(false); return; }
      // Steuern: zum Finger hin, oder mit den Pfeiltasten.
      const m = ein[ich];
      if (O.lokal.length) {
        const px = (tasten.has("ArrowRight") ? 1 : 0) - (tasten.has("ArrowLeft") ? 1 : 0);
        const py = (tasten.has("ArrowDown") ? 1 : 0) - (tasten.has("ArrowUp") ? 1 : 0);
        m.kurs = !darfSteuern() ? null : pruefKurs !== null ? pruefKurs : px || py ? Math.atan2(py, px) : finger ? Math.atan2((finger.y - O.hoch / 2) / O.T + kam.y - W.y, (finger.x - O.breit / 2) / O.T + kam.x - W.x) : null;
        if (m.kurs !== null && Math.abs(winkelWeg(kursAlt, m.kurs)) > 0.05) kursAlt = m.kurs; else if (m.kurs !== null) m.kurs = kursAlt;
      }
      const steuert = solo() && O.lokal.length ? ich : W.steuert;
      const segelt = solo() && O.lokal.length ? ich : 1 - W.steuert;
      if (fuehrt()) {
        for (const f of [0, 1]) {
          const [q, v] = [ein[f], gesehen[f]];
          if (q.segelNr !== v.segelNr) { v.segelNr = q.segelNr; if (f === segelt) W.segel = q.segel; }
          if (q.feuerNr !== v.feuerNr) { v.feuerNr = q.feuerNr; if (f === segelt) feuer = true; }
        }
        seeSchritt(W, { kurs: ein[steuert].kurs, segel: W.segel, feuer }, dt);
        if (W.laedt > 0.7) feuer = false;
        for (const e of W.ereignisse) { ruf.nr += 1; ruf.liste.push({ nr: ruf.nr, ...e }); if (ruf.liste.length > 8) ruf.liste.shift(); ruf.neu = true; gehoertNr = ruf.nr; erlebe(e); if (e.art === "wechsel") { /* Wer jetzt steuert, hat freie Bahn. */ ein.forEach((q) => { q.kurs = null; }); } }
        W.ereignisse.length = 0;
      } else {
        // Mitfahren: sanft dorthin, wo das Schiff gemeldet wurde.
        ZX += Math.cos(ZW) * W.v * dt;
        ZY += Math.sin(ZW) * W.v * dt;
        if (darfSteuern() && m.kurs !== null && W.dreht <= 0) ZW += klemm(winkelWeg(ZW, m.kurs), -WENDIG * dt, WENDIG * dt);
        if (W.dreht > 0) { W.dreht -= dt; ZW += dt * 7; }
        W.x = naeher(W.x, ZX, dt * 7);
        W.y = naeher(W.y, ZY, dt * 7);
        W.w += winkelWeg(W.w, ZW) * Math.min(1, dt * 10);
        for (const q of [...W.haie, ...W.boote]) if (q.zx !== undefined) { q.x = naeher(q.x, q.zx, dt * 6); q.y = naeher(q.y, q.zy, dt * 6); }
        W.bomben.forEach((b) => { b.t += dt; });
        W.boote.forEach((b) => { if (b.froh) b.froh += dt; });
      }
      ohneZiel = W.geholt !== geholtAlt ? 0 : ohneZiel + dt;
      geholtAlt = W.geholt;
      const da = spur[spur.length - 1];
      if (!da || Math.hypot(da.x - W.x, da.y - W.y) > 0.28) { spur.push({ x: W.x, y: W.y }); if (spur.length > 70) spur.shift(); }
      if (W.fertig) { fertigSeit += dt; if (fertigSeit > 2) O.fertig(sterneFuer(W.fehler, 2, 6), W.eisen); }
      segelknopf.classList.toggle("ist-an", W.segel);
      segelknopf.classList.toggle("ist-weg", !darfSegeln());
      kanone?.classList.toggle("ist-weg", !darfSegeln());
      kanone?.classList.toggle("ist-dran", W.boote.some((b) => !b.froh && Math.hypot(b.x - W.x, b.y - W.y) < 9));
      blatt?.classList.toggle("ist-weg", !(solo() || W.steuert !== ich || ohneZiel > 45 || !O.lokal.length));
      // Beim ersten Mal soll der Segelknopf auffallen.
      segelknopf.classList.toggle("ist-dran", !W.segel && W.zeit < 14 && !W.geholt);
      O.standZeigen(sterneFuer(W.fehler, 2, 6), W.eisen);
      schicke(false);
    }

    // --- Zeichnen ---
    const kam = { x: W.x, y: W.y };
    const X = (x) => (x - kam.x) * O.T + O.breit / 2;
    const Y = (y) => (y - kam.y) * O.T + O.hoch / 2;
    // Rundherum ragen Felsen aus dem Wasser: Dort ist der See zu Ende.
    const rand = [];
    for (let x = -1; x <= SEE.breit + 1; x += 2.6) rand.push([x, -0.6], [x + 1, SEE.hoch + 1.6]);
    for (let y = 1; y <= SEE.hoch; y += 2.4) rand.push([-1, y], [SEE.breit + 1, y + 1]);
    const zeigtZiel = () => solo() || !O.lokal.length || W.steuert !== ich || ohneZiel > 30;
    function maleSchiff(z) {
      const T = O.T;
      const [x, y] = [X(W.x), Y(W.y)];
      const kippt = Math.sin(z * 1.7) * 0.05 + (W.stoss > 0.6 ? Math.sin(z * 40) * 0.08 : 0);
      const hebt = Math.sin(z * 2.1) * T * 0.07 + (W.wal ? T * 1.1 * Math.min(1, W.wal) : 0);
      const nachLinks = Math.cos(W.w) < 0;
      if (W.wal) { const gr = T * 5.6 * Math.min(1, 0.3 + W.wal); O.setz("gross", 11, x, y + T * 2.7, gr, { spiegel: !nachLinks }); if (Math.random() < 0.6) O.teilchen.push({ x: W.x + (Math.random() - 0.5) * 0.6, y: W.y - 1.2, vx: (Math.random() - 0.5) * 3, vy: -4 - Math.random() * 3, t: 0, d: 0.7, f: "#dff6ff", r: 0.12 }); }
      g.save();
      g.translate(x, y - hebt);
      g.rotate(kippt + Math.sin(W.w) * (nachLinks ? -0.1 : 0.1));
      const gr = T * 3.9;
      const schiff = window.EinhornBuehne.ding("see", 0, Math.ceil(gr));
      if (nachLinks) g.scale(-1, 1);
      if (schiff) g.drawImage(schiff, -gr / 2, -gr * 0.74, gr, gr);
      // Vorne am Bug und hinten auf dem Deck; die Reling verdeckt die Beine.
      [[0, 1.02, -0.5], [1, -1.08, -0.78]].forEach(([f, x0, unten]) => {
        const b = O.tier(f, W.fertig || W.wal ? "jubel" : "steh");
        if (!b) return;
        const p = T * 1.75;
        const hoeher = Math.abs(Math.sin(z * (W.fertig ? 7 : 2.4) + f * 2)) * T * (W.fertig ? 0.22 : 0.05);
        const teil = 0.66 + hoeher / p;
        g.drawImage(b, 0, 0, b.width, b.height * teil, x0 * T - p / 2, unten * T - p * 0.66 - hoeher, p, p * teil);
      });
      g.restore();
      return y;
    }
    function pfeil(x, y, w, r, farbe, z) {
      const T = O.T;
      g.save();
      g.translate(x + Math.cos(w) * r, y + Math.sin(w) * r);
      g.rotate(w);
      const s = T * (0.62 + Math.sin(z * 6) * 0.05);
      g.fillStyle = farbe;
      g.strokeStyle = "#ffffff";
      g.lineWidth = T * 0.11;
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(s, 0);
      g.lineTo(-s * 0.55, -s * 0.72);
      g.lineTo(-s * 0.2, 0);
      g.lineTo(-s * 0.55, s * 0.72);
      g.closePath();
      g.stroke();
      g.fill();
      g.restore();
    }
    let kachel = null;
    let karteAlt = -1;
    function zeichne(z, dt) {
      const { breit, hoch, T } = O;
      kam.x = naeher(kam.x, W.x + Math.cos(W.w) * W.v * 0.45, dt * 3);
      kam.y = naeher(kam.y, W.y + Math.sin(W.w) * W.v * 0.35, dt * 3);
      if (meer) {
        const p = Math.round(T * 6.5);
        if (!kachel || kachel.width !== p) kachel = gross(meer, p, p);
        const ox = -(((kam.x * T - breit / 2) % p) + p) % p;
        const oy = -(((kam.y * T - hoch / 2) % p) + p) % p;
        for (let x = ox; x < breit; x += p) for (let y = oy; y < hoch; y += p) g.drawImage(kachel, Math.round(x), Math.round(y));
        g.fillStyle = "rgba(20,96,150,.34)";
        g.fillRect(0, 0, breit, hoch);
      } else { g.fillStyle = "#3f9fb5"; g.fillRect(0, 0, breit, hoch); }
      // Kleine Wellen, die kommen und gehen.
      g.strokeStyle = "rgba(255,255,255,.5)";
      g.lineWidth = Math.max(2, T * 0.05);
      g.lineCap = "round";
      for (let i = 0; i < 26; i += 1) { const wx = (((i * 7.31 + Math.floor(z / 3 + i * 0.37) * 5.7) % 24) + 24) % 24 - 12 + Math.floor(kam.x / 24) * 24; for (const s of [0, 24, -24]) { const a = Math.sin((((z / 3 + i * 0.37) % 1) + 1) % 1 * Math.PI); const px = X(wx + s); const py = Y((((i * 4.77) % 16) - 8) + Math.floor(kam.y / 16 + 0.5) * 16); if (px < -T || px > breit + T) continue; g.globalAlpha = a * 0.7; g.beginPath(); g.moveTo(px - T * 0.4, py); g.quadraticCurveTo(px - T * 0.2, py - T * 0.18, px, py); g.quadraticCurveTo(px + T * 0.2, py - T * 0.18, px + T * 0.4, py); g.stroke(); } }
      g.globalAlpha = 1;
      // Das Kielwasser.
      g.fillStyle = "#ffffff";
      spur.slice(-26).forEach((s, i, alle) => { const a = (i + 1) / alle.length; g.globalAlpha = a * 0.32; g.beginPath(); g.arc(X(s.x), Y(s.y) + T * 0.4, T * (0.2 + (1 - a) * 0.6), 0, 7); g.fill(); });
      g.globalAlpha = 1;
      // Alles nach der Höhe geordnet: Was weiter unten ist, liegt vorne.
      const liste = [];
      const sichtbar = (x, y, r = 3) => Math.abs(X(x) - breit / 2) < breit / 2 + r * T && Math.abs(Y(y) - hoch / 2) < hoch / 2 + r * T;
      const dazu = (y, malen) => liste.push([y, malen]);
      for (const q of W.strudel) if (sichtbar(q.x, q.y)) { g.save(); g.translate(X(q.x), Y(q.y)); g.scale(1, 0.72); g.rotate(-z * 2.4); const b = window.EinhornBuehne.ding("see", 2, Math.ceil(T * 3.4)); if (b) g.drawImage(b, -T * 1.7, -T * 1.7, T * 3.4, T * 3.4); g.restore(); }
      rand.forEach(([x, y], i) => { if (sichtbar(x, y)) dazu(y, () => O.setz("see", 3, X(x), Y(y) + T * 1.1, T * (2.9 + (i % 3) * 0.3), { spiegel: i % 2 === 1 })); });
      W.riffe.forEach((q, i) => { if (sichtbar(q.x, q.y)) dazu(q.y, () => O.setz("see", 3, X(q.x), Y(q.y) + T * 0.85, T * 2.5, { spiegel: i % 2 === 1 })); });
      W.inseln.forEach((q, i) => { if (sichtbar(q.x, q.y)) dazu(q.y, () => { O.setz("see", 4, X(q.x), Y(q.y) + T * 1.35, T * 3.8, { spiegel: i % 2 === 1 }); if (W.ziele.some((t, n) => t.insel === i && W.geholt & (1 << n))) O.setz("see", 6, X(q.x), Y(q.y) + T * 0.7, T * 1.5); }); });
      if (W.turm && sichtbar(W.turm.x, W.turm.y, 5)) dazu(W.turm.y, () => { const px = X(W.turm.x); const py = Y(W.turm.y); O.setz("see", 7, px, py + T * 1.4, T * 4.6); const s = schein(T * 1.5, "rgba(255,240,170,.8)"); g.globalAlpha = 0.6 + Math.sin(z * 3) * 0.3; g.drawImage(s, px - T * 1.5, py - T * 4.1); g.globalAlpha = 1; });
      if (W.schaedel && sichtbar(W.schaedel.x, W.schaedel.y, 5)) dazu(W.schaedel.y, () => { O.setz("see", 10, X(W.schaedel.x), Y(W.schaedel.y) + T * 1.6, T * 5); O.setz("see", W.geholt ? 6 : 5, X(W.schaedel.x) + T * 1.3, Y(W.schaedel.y) + T * 1.3, T * 1.7); });
      if (W.art === "flaschen" || W.art === "kueken") W.ziele.forEach((q, i) => {
        if (W.geholt & (1 << i) || !sichtbar(q.x, q.y)) return;
        dazu(q.y, () => {
          const px = X(q.x); const py = Y(q.y) + Math.sin(z * 2.6 + i) * T * 0.1;
          const s = schein(T * 1.3, "rgba(255,245,190,.65)");
          g.drawImage(s, px - T * 1.3, py - T * 1.3);
          if (W.art === "flaschen") O.setz("see", 9, px, py + T * 0.8, T * 1.9); else { g.strokeStyle = "#ff6b6b"; g.lineWidth = T * 0.26; g.beginPath(); g.ellipse(px, py + T * 0.35, T * 0.62, T * 0.28, 0, 0, 7); g.stroke(); g.strokeStyle = "#ffffff"; g.setLineDash([T * 0.35, T * 0.35]); g.stroke(); g.setLineDash([]); O.setz("tierchen", 2, px, py + T * 0.42, T * 1.35); }
        });
      });
      // Gerettete Küken schwimmen in einer Reihe hinterher.
      if (W.art === "kueken" && !W.wal) for (let i = 0; i < zieleDa(W); i += 1) { const s = spur[spur.length - 9 - i * 5]; if (s) dazu(s.y, () => O.setz("tierchen", 2, X(s.x), Y(s.y) + T * 0.5 + Math.sin(z * 5 + i) * T * 0.06, T * 1.05, { spiegel: Math.cos(W.w) > 0 })); }
      W.haie.forEach((h) => { if (sichtbar(h.x, h.y)) dazu(h.y, () => { O.setz("see", 8, X(h.x), Y(h.y) + T * 0.8, T * (h.jagt ? 2.2 : 1.8), { spiegel: Math.cos(h.w) < 0, alpha: h.ruhe > 0 ? 0.4 : 1 }); if (h.jagt) { g.fillStyle = "#ff4d4d"; g.strokeStyle = "#fff"; g.lineWidth = T * 0.08; g.beginPath(); g.arc(X(h.x), Y(h.y) - T * 1.25, T * 0.36, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.fillRect(X(h.x) - T * 0.06, Y(h.y) - T * 1.46, T * 0.12, T * 0.24); g.fillRect(X(h.x) - T * 0.06, Y(h.y) - T * 1.15, T * 0.12, T * 0.1); } }); });
      W.boote.forEach((b, i) => { if (sichtbar(b.x, b.y)) dazu(b.y, () => {
        const px = X(b.x) + (b.stoss > 0 ? Math.sin(z * 50) * T * 0.1 : 0);
        const py = Y(b.y) + Math.sin(z * 2.2 + i) * T * 0.07;
        O.setz("murr2", b.froh ? 7 : 3, px, py - T * 0.1 - (b.froh ? Math.abs(Math.sin(z * 5 + i)) * T * 0.2 : 0), T * 1.5);
        O.setz("see", 1, px, py + T * 0.95, T * 2.9, { spiegel: b.x > W.x });
        if (b.froh) { const t = (z * 0.7 + i * 0.4) % 1; O.setz("sachen", 13, px, py - T * (1.6 + t), T * 0.01); g.globalAlpha = 1 - t; herz(px + T * 0.5, py - T * (1.5 + t), T * 0.24, "#ff6fa5"); g.globalAlpha = 1; }
        else for (let n = 0; n < b.hp; n += 1) herz(px + (n - (b.hp - 1) / 2) * T * 0.5, py - T * 2.05, T * 0.2, "#5b3f7a");
      }); });
      dazu(W.y + 0.3, () => maleSchiff(z));
      liste.sort((a, b) => a[0] - b[0]).forEach((l) => l[1]());
      // Wasserbomben: Ein Kreis zeigt, wo sie landen.
      for (const b of W.bomben) {
        const a = b.t / b.d;
        g.strokeStyle = "rgba(255,90,90,.9)";
        g.fillStyle = "rgba(255,90,90,.25)";
        g.lineWidth = T * 0.08;
        g.beginPath();
        g.ellipse(X(b.x), Y(b.y), T * 1.3, T * 0.95, 0, 0, 7);
        g.fill();
        g.stroke();
        const [px, py] = [X(b.vx + (b.x - b.vx) * a), Y(b.vy + (b.y - b.vy) * a) - Math.sin(a * Math.PI) * T * 3];
        g.fillStyle = "#6fc6f2";
        g.strokeStyle = "#ffffff";
        g.beginPath();
        g.arc(px, py, T * 0.34, 0, 7);
        g.fill();
        g.stroke();
      }
      for (const s of strahlen) {
        const a = s.t / s.d;
        if (s.art === "herz") herz(X(s.x + (s.zx - s.x) * a), Y(s.y + (s.zy - s.y) * a) - T, T * 0.46, "#ff5d92");
        if (s.art === "truhe") O.setz("see", 6, X(s.x), Y(s.y) - Math.sin(Math.min(1, a * 1.6) * Math.PI * 0.5) * T * 1.4, T * 3.4 * Math.min(1, a * 5), { alpha: Math.min(1, (1 - a) * 4) });
        if (s.art === "krabbe") O.setz("land2", 26, X(s.x), Y(s.y) - Math.sin(a * Math.PI) * T * 0.8, T * 2, { alpha: Math.min(1, (1 - a) * 4) });
      }
      if (W.graebt > 0 && !W.fertig) { g.strokeStyle = "#ffd23f"; g.lineWidth = T * 0.2; g.beginPath(); g.arc(X(W.x), Y(W.y) - T * 2.9, T * 0.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, W.graebt / 1.1)); g.stroke(); }
      if (zeichen) { const s = T * (1.4 + Math.sin(z * 9) * 0.2); O.setz("mine", 6, X(zeichen.x), Y(zeichen.y) + s / 2, s); }
      O.teilchenMalen(X, Y);
      // Der Kurs, solange gesteuert wird – und wohin der Papagei zeigt.
      if (O.lokal.length && darfSteuern() && ein[ich].kurs !== null) pfeil(X(W.x), Y(W.y), W.w, T * 2.5, "rgba(141,91,234,.95)", z);
      const ziel = seeZiel(W);
      if (ziel && W.art !== "schatz" && zeigtZiel() && !W.wal && los <= 0) {
        const w = Math.atan2(ziel.y - W.y, ziel.x - W.x);
        if (Math.hypot(ziel.x - W.x, ziel.y - W.y) > 3.4) { pfeil(X(W.x), Y(W.y) - T * 0.4, w, T * 3.4, "#ffc42e", z); O.setz("tierchen", 9, X(W.x) + Math.cos(w) * T * 4.5, Y(W.y) - T * 0.4 + Math.sin(w) * T * 4.5 + T * 0.6, T * 1.3, { spiegel: Math.cos(w) < 0 }); }
      }
      if (blatt && !blatt.classList.contains("ist-weg")) { const jetzt = Math.floor(z * 6); if (jetzt !== karteAlt) { karteAlt = jetzt; maleKarte(z); } }
    }
    function herz(x, y, r, f) { g.fillStyle = f; g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.24; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.8, y - r * 1.3, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.1, x, y + r); g.fill(); g.stroke(); }
    // Die Schatzkarte: Nur wer die Segel hält, sieht, auf welcher Insel das Kreuz ist.
    function maleKarte(z) {
      const m = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(blatt.clientWidth * m);
      const h = Math.round(blatt.clientHeight * m);
      if (!w || !h) return;
      if (blatt.width !== w || blatt.height !== h) { blatt.width = w; blatt.height = h; }
      const q = blatt.getContext("2d");
      const s = Math.min(w / SEE.breit, h / SEE.hoch) * 0.94;
      const px = (x) => w / 2 + (x - SEE.breit / 2) * s;
      const py = (y) => h / 2 + (y - SEE.hoch / 2) * s;
      q.clearRect(0, 0, w, h);
      const da = W.ziele[zieleDa(W)];
      W.inseln.forEach((i, n) => {
        q.fillStyle = "#c79a52";
        q.beginPath();
        q.ellipse(px(i.x), py(i.y), s * 2.7, s * 2, 0, 0, 7);
        q.fill();
        const b = window.EinhornBuehne.ding("land2", 27, Math.ceil(s * 5));
        if (b) q.drawImage(b, px(i.x) - s * 2.5, py(i.y) - s * 4.6);
        if (da?.insel === n) { const r = s * (2.6 + Math.sin(z * 5) * 0.4); q.strokeStyle = "#e02f3f"; q.lineWidth = s * 1.1; q.lineCap = "round"; q.beginPath(); q.moveTo(px(i.x) - r, py(i.y) - r); q.lineTo(px(i.x) + r, py(i.y) + r); q.moveTo(px(i.x) + r, py(i.y) - r); q.lineTo(px(i.x) - r, py(i.y) + r); q.stroke(); }
      });
      const b = window.EinhornBuehne.ding("see", 0, Math.ceil(s * 8));
      q.save();
      q.translate(px(W.x), py(W.y));
      if (Math.cos(W.w) < 0) q.scale(-1, 1);
      if (b) q.drawImage(b, -s * 4, -s * 5);
      q.restore();
    }
    O.los(rechne, zeichne);
    return {
      groesse: () => { O.groesse((b, h) => Math.max(b / 23, Math.min(b / 12, h / 11))); kachel = null; },
      pause(an) { O.pause = an; }, weg() { window.removeEventListener("keyup", taste0); O.ende(); },
      fuerPruefung: { W, ein, segeln, schiesse, fuehrt, solo, steure: (w) => { pruefKurs = w; }, darfSteuern, darfSegeln, regeln },
    };
  }

  // ==========================================================================
  // Der Drachenflug
  // ==========================================================================
  // Die vier Flügelschläge mit der Mähne der Reiterin; der zweite Drache ist
  // korallenrot, damit jede den ihren gleich findet. Ringe und Mauern tragen
  // die Farbe des Drachens, für den sie sind.
  const DRACHENFARBE = ["#2fd8c4", "#ff6f61"];
  async function drachenBilder(ctx, f) {
    const { B } = ctx;
    const quelle = await B.bild("drachenritt");
    if (!quelle) return null;
    const a = ctx.aussehen(f);
    return [0, 1, 2, 3].map((nr) => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 640;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(quelle, (nr % 2) * 560, Math.floor(nr / 2) * 520, 560, 520, 40, 60, 560, 520);
      if (f) {
        const d = g.getImageData(0, 0, 640, 640);
        for (let i = 0; i < d.data.length; i += 4) { const [r, gr, b] = [d.data[i], d.data[i + 1], d.data[i + 2]]; if (d.data[i + 3] && gr > r + 8 && b > r + 8) { d.data[i] = Math.min(255, Math.max(gr, b) * 1.12); d.data[i + 1] = r * 0.72 + gr * 0.22; d.data[i + 2] = r * 0.8 + b * 0.2; } }
        g.putImageData(d, 0, 0);
      }
      c.naturalWidth = 640;
      c.naturalHeight = 640;
      return B.faerben(c, a.maehne).c;
    });
  }
  function drachen(ctx, k, { geschafft }) {
    const { B, el } = ctx;
    const SZ = window.EinhornSzenen;
    const P = drachenStrecke(k);
    const { magien } = k;
    const wir = { d: 0, v: 0, fertig: 0 };
    const flieger = [0, 1].map((f) => ({ x: f ? 0.35 : -0.35, y: 0, tx: f ? 0.35 : -0.35, ty: 0, vx: 0, gut: 0, weg: 0, rumms: 0, schuettelt: 0, zauber: 0, ruht: 9 }));
    let offenIch = 0;
    let offenDu = 0;
    const offen = (nr) => Boolean((offenIch | offenDu) & (1 << nr));
    P.ringe.forEach((t, i) => { t.i = i; });
    P.mauern.forEach((t, i) => { t.i = i; });
    const geholt = new Set();
    let eisenDu = 0;
    let zielD = 0;
    let zielV = 0;
    let los = B.ruhig() ? 1.2 : 2.2;
    let gelesen = true;
    let hinten = null;
    const bilder = [null, null];
    const tasten = new Set();
    const O = basis(ctx, "drachen", {
      geschafft,
      taste(e) {
        if (/^Arrow/.test(e.code) || /^Key[WASD]$/.test(e.code)) { tasten.add(e.code); return true; }
        const n = "123456".indexOf(e.key);
        if (e.repeat || n < 0 || e.key === "") return false;
        const l = leisten[Math.floor(n / 3)];
        if (l?.tasten[n % 3]) zaubere(l.f, l.tasten[n % 3].m, l.tasten[n % 3].b);
        return true;
      },
    });
    O.wirt.classList.add("ei-ritt");
    const hoch0 = (e) => tasten.delete(e.code);
    window.addEventListener("keyup", hoch0);
    const { g } = O;
    B.bild("b-nachtflug").then((b) => { hinten = b; });
    B.laden(["mine", "land2", "magien", "see"]);
    [0, 1].forEach((f) => drachenBilder(ctx, f).then((b) => { bilder[f] = b; }));
    const leisten = O.lokal.map((f) => {
      const l = el("div", `ei-ritt-magien ist-${f}`);
      const knoepfe = magien[f].map((m) => {
        const b = SZ.knopf(`ei-magietaste ist-m${m}`, `Magie ${m + 1}`, null);
        b.style.setProperty("--farbe", SZ.FARBEM[m]);
        b.append(B.ding("magien", m));
        b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); zaubere(f, m, b); });
        l.append(b);
        return { b, m };
      });
      O.wirt.append(l);
      return { f, tasten: knoepfe };
    });

    // Fliegen: Der Drache folgt dem Finger.
    const zeiger = new Map();
    function folge(e) {
      const r = O.c.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * O.breit;
      const py = ((e.clientY - r.top) / r.height) * O.hoch;
      const f = zeiger.get(e.pointerId);
      const q = flieger[f];
      const mitte = O.allein ? O.breit * (f ? 0.75 : 0.25) : O.breit / 2;
      const weit = O.allein ? Math.min(RX(), O.breit * 0.24) : RX();
      q.tx = klemm((px - mitte) / weit, -1, 1);
      q.ty = klemm((py - CY()) / RY() - 0.16, -0.8, 0.75);
      q.ruht = 0;
    }
    O.c.addEventListener("pointerdown", (e) => { e.preventDefault(); if (O.pause || !O.lokal.length) return; ctx.tippUhr(); const r = O.c.getBoundingClientRect(); zeiger.set(e.pointerId, O.allein ? (e.clientX - r.left < r.width / 2 ? 0 : 1) : O.ich); O.c.setPointerCapture?.(e.pointerId); folge(e); });
    O.c.addEventListener("pointermove", (e) => { if (zeiger.has(e.pointerId)) folge(e); });
    ["pointerup", "pointercancel"].forEach((n) => O.c.addEventListener(n, (e) => zeiger.delete(e.pointerId)));

    const mauer = () => P.mauern.find((t) => !offen(t.i) && t.d > wir.d);
    function zaubere(f, m, b) {
      if (O.pause) return;
      ctx.tippUhr();
      const t = mauer();
      if (b) SZ.kurz(b, "ist-froh", 350);
      flieger[f].zauber = 0.5;
      if (t && t.m === m && t.d - wir.d < P.tempo * 3.2) { offenIch |= 1 << t.i; B.klang(SZ.MAGIEKLANG[m]); B.klang("richtig"); schicke(true); } else B.klang("tipp");
    }
    const viele = (z) => { let n = 0; for (let b = z; b; b &= b - 1) n += 1; return n; };
    const fehler = () => flieger.reduce((s, q) => s + viele(q.weg) + q.rumms, 0);
    const noch = () => sterneFuer(fehler(), 3, 8);
    const hufe = () => Math.floor(Math.max(geholt.size, eisenDu) / 2) + viele(flieger[0].gut | flieger[1].gut) + (wir.fertig ? 4 : 0);

    // --- Das andere Gerät ---
    const packe = () => { const q = flieger[O.ich]; return [Math.round(wir.d * 20), Math.round(wir.v * 10), Math.round(q.x * 100) + 200, Math.round(q.y * 100) + 200, q.gut, q.weg, q.rumms, offenIch, geholt.size, wir.fertig ? 1 : 0, q.zauber > 0 ? 1 : 0].join(","); };
    const schicke = (sofort) => { if (O.lokal.length === 1 && gelesen) O.sende(O.ich, packe(), sofort); };
    function lies(f, text) {
      const w = text.split(",").map(Number);
      if (w.length < 11 || w.some((x) => !Number.isFinite(x))) return;
      const q = flieger[f];
      O.gehoert();
      zielD = w[0] / 20;
      zielV = w[1] / 10;
      if (Math.abs(zielD - wir.d) > P.tempo) wir.d = zielD;
      q.tx = (w[2] - 200) / 100;
      q.ty = (w[3] - 200) / 100;
      for (const t of P.ringe) if (w[4] & ~q.gut & (1 << t.i)) freu(t, f);
      if (w[6] > q.rumms) { q.schuettelt = 0.7; B.klang("poch"); }
      Object.assign(q, { gut: q.gut | w[4], weg: q.weg | w[5], rumms: Math.max(q.rumms, w[6]) });
      if (w[7] & ~offenDu) B.klang("richtig");
      offenDu |= w[7];
      eisenDu = w[8];
      if (w[10] && q.zauber <= 0) q.zauber = 0.5;
    }
    if (O.live) {
      [0, 1].filter((f) => !O.lokal.includes(f)).forEach((f) => O.hoere(f, (text) => { if (text) lies(f, text); }));
      if (O.lokal.length) {
        gelesen = false;
        let erst = true;
        O.hoere(O.ich, (text) => { if (!erst) return; erst = false; gelesen = true; const w = text.split(",").map(Number); if (w.length < 11 || w.some((x) => !Number.isFinite(x))) return; wir.d = w[0] / 20; Object.assign(flieger[O.ich], { gut: w[4], weg: w[5], rumms: w[6] }); offenIch = w[7]; los = Math.min(los, 1); });
      }
    }

    // Ein Ring ist geschafft: Er zerspringt – und beide zusammen erst recht.
    const wellen = [];
    function freu(t, f) {
      const q = flieger[f];
      q.gut |= 1 << t.i;
      B.klang("ring", { hoehe: 1 + (viele(q.gut) % 6) * 0.08 });
      wellen.push({ x: t.x, y: t.y, t: 0, d: 0.5, f: DRACHENFARBE[f] });
      const paar = t.doppel && P.ringe.find((o) => o.doppel && o.d === t.d && o !== t);
      if (paar && flieger[paar.fuer].gut & (1 << paar.i)) {
        B.klang("doppelbogen");
        wellen.push({ x: (t.x + paar.x) / 2, y: t.y, t: 0, d: 0.9, f: "bogen" });
        for (let i = 0; i < 26; i += 1) O.funken((t.x + paar.x) / 2, t.y, B.REGENBOGEN, 1, 0.5);
      }
    }
    function rechne(dt) {
      if (!gelesen) return;
      O.teilchenSchritt(dt, 0.3);
      for (let i = wellen.length - 1; i >= 0; i -= 1) { wellen[i].t += dt; if (wellen[i].t > wellen[i].d) wellen.splice(i, 1); }
      if (O.lokal.length === 1 || O.allein) {
        const steuer = (f, l, r, o, u) => { const px = (tasten.has(r) ? 1 : 0) - (tasten.has(l) ? 1 : 0); const py = (tasten.has(u) ? 1 : 0) - (tasten.has(o) ? 1 : 0); const q = flieger[f]; if (px || py) { q.tx = klemm(q.tx + px * dt * 1.7, -1, 1); q.ty = klemm(q.ty + py * dt * 1.5, -0.8, 0.75); q.ruht = 0; } };
        if (O.allein) { steuer(0, "KeyA", "KeyD", "KeyW", "KeyS"); steuer(1, "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"); } else { steuer(O.ich, "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"); steuer(O.ich, "KeyA", "KeyD", "KeyW", "KeyS"); }
      }
      const fehlt = O.fehlt();
      flieger.forEach((q, f) => {
        q.ruht += dt;
        q.schuettelt = Math.max(0, q.schuettelt - dt);
        q.zauber = Math.max(0, q.zauber - dt);
        const meins = O.lokal.includes(f);
        // Wen niemand lenkt, den lenkt die Drachenmama von Ring zu Ring.
        q.hilfe = (!meins && fehlt) || (O.allein && q.ruht > 2);
        if (q.hilfe) { const t = P.ringe.find((r) => r.fuer === f && r.d > wir.d); if (t && t.d - wir.d < P.tempo * 2.2) { q.tx = t.x; q.ty = t.y; } }
        const vx = q.x;
        q.x = naeher(q.x, q.tx, dt * (meins ? 7.5 : 6));
        q.y = naeher(q.y, q.ty, dt * (meins ? 7.5 : 6));
        q.vx = naeher(q.vx, (q.x - vx) / Math.max(0.001, dt), dt * 8);
      });
      if (los > 0) { los -= dt; schicke(false); return; }
      const vor = wir.d;
      zielD += zielV * dt;
      const vorne = O.lokal.length === 1 && !fehlt && zielD ? klemm((zielD - wir.d) * 0.06, -0.1, 0.16) : 0;
      wir.v = naeher(wir.v, wir.fertig ? P.tempo * 0.5 : P.tempo * (1 + vorne), dt * 2);
      wir.d += wir.v * dt;
      if (!O.lokal.length && zielD) wir.d = naeher(wir.d, zielD, dt * 4);
      for (const t of P.teile) {
        if (!(vor < t.d && wir.d >= t.d)) continue;
        if (t.art === "ring") {
          const q = flieger[t.fuer];
          const meins = O.lokal.includes(t.fuer);
          if (!meins && !q.hilfe) continue;
          if (q.hilfe || Math.hypot(q.x - t.x, (q.y - t.y) * 0.8) < RING) freu(t, t.fuer); else { q.weg |= 1 << t.i; B.klang("tipp"); }
          schicke(true);
        } else if (t.art === "stern") {
          if (flieger.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < 0.3)) { geholt.add(t.nr); B.klang("nimm", { hoehe: 1 + (geholt.size % 8) * 0.06 }); wellen.push({ x: t.x, y: t.y, t: 0, d: 0.3, f: "#ffe07a" }); }
        } else if (t.art === "wolke") {
          for (const f of O.lokal) { const q = flieger[f]; if (!q.hilfe && Math.hypot(q.x - t.x, (q.y - t.y) * 0.9) < 0.23) { q.rumms += 1; q.schuettelt = 0.8; B.klang("donner"); t.zuckt = 0.4; schicke(true); } }
        } else if (t.art === "mauer") {
          const meins = O.lokal.includes(t.fuer);
          if (offen(t.i)) { B.klang("regenbogen"); continue; }
          if (!meins && fehlt) { offenIch |= 1 << t.i; B.klang("richtig"); continue; }
          if (meins) { flieger[t.fuer].rumms += 1; offenIch |= 1 << t.i; flieger.forEach((q) => { q.schuettelt = 0.8; }); B.klang("donner"); schicke(true); }
        }
      }
      if (!wir.fertig && wir.d >= P.ziel) { wir.fertig = 0.01; B.klang("fertig"); schicke(true); for (let i = 0; i < 4; i += 1) O.funken((i - 1.5) * 0.4, -0.2, B.REGENBOGEN, 16, 0.4); }
      if (wir.fertig) { wir.fertig += dt; if (wir.fertig > 2.4) O.fertig(noch(), hufe()); }
      const t = mauer();
      leisten.forEach(({ f, tasten: l }) => l.forEach(({ b, m }) => b.classList.toggle("ist-dran", Boolean(t && t.fuer === f && t.m === m && t.d - wir.d < P.tempo * 3.2))));
      O.standZeigen(noch(), hufe());
      schicke(false);
    }

    // --- Zeichnen: von hinten, alles kommt auf einen zu ---
    const TIEF = 9;
    const RX = () => Math.min(O.breit * 0.44, O.hoch * 0.72);
    const RY = () => Math.min(O.hoch * 0.4, RX() * 1.2);
    const CY = () => O.hoch * 0.52;
    const nahe = (z) => TIEF / Math.max(0.6, TIEF + z);
    const px = (x, s) => O.breit / 2 + (x * RX() - schau.x * O.breit * 0.12 * (s - 0.6)) * s;
    const py = (y, s) => O.hoch * 0.4 + (y * RY() + CY() - O.hoch * 0.4) * s - schau.y * O.hoch * 0.06 * (1 - s);
    const schau = { x: 0, y: 0 };
    const sterne = Array.from({ length: 34 }, (_, i) => ({ x: Math.sin(i * 91.3) * 2.6, y: Math.cos(i * 47.7) * 1.7 - 0.2, z: (i * 5.3) % 70 }));
    function ring(t, s, alpha, z) {
      const [x, y, r] = [px(t.x, s), py(t.y, s), RING * 1.12 * RX() * s];
      if (r < 2) return;
      const f = DRACHENFARBE[t.fuer];
      const da = flieger[t.fuer].gut & (1 << t.i);
      if (da) return;
      g.globalAlpha = alpha * (flieger[t.fuer].weg & (1 << t.i) ? 0.35 : 1);
      g.lineWidth = r * 0.3;
      g.strokeStyle = "rgba(255,255,255,.95)";
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
      g.lineWidth = r * 0.2;
      g.strokeStyle = f;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
      // Funken laufen im Ring herum.
      g.fillStyle = "#fff8c9";
      for (let i = 0; i < 6; i += 1) { const w = z * 1.6 + (i / 6) * TAU; g.beginPath(); g.arc(x + Math.cos(w) * r, y + Math.sin(w) * r, r * 0.075, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    function zeichne(z, dt) {
      const { breit, hoch } = O;
      schau.x = naeher(schau.x, O.lokal.length === 1 ? flieger[O.ich].x : (flieger[0].x + flieger[1].x) / 2, dt * 2);
      schau.y = naeher(schau.y, O.lokal.length === 1 ? flieger[O.ich].y : (flieger[0].y + flieger[1].y) / 2, dt * 2);
      if (hinten) deckt(g, hinten, breit, hoch, schau.x * 0.8, schau.y * 0.6 + 0.1, 1.12); else { g.fillStyle = "#1c2150"; g.fillRect(0, 0, breit, hoch); }
      // Sternenstaub rast vorbei.
      g.fillStyle = "#ffffff";
      for (const q of sterne) { const w = ((((q.z - wir.d * 1.4 - (los > 0 ? z * 3 : 0)) % 70) + 70) % 70) - 5; const s = nahe(w); const [x, y] = [breit / 2 + q.x * RX() * s, hoch * 0.4 + q.y * RY() * s]; if (x < 0 || x > breit || y < 0 || y > hoch) continue; g.globalAlpha = Math.min(1, s * 0.9); const l = Math.max(1.5, hoch * 0.004 * s); g.fillRect(x, y, l, l); }
      g.globalAlpha = 1;
      const vorDrache = [];
      const teile = P.teile.filter((t) => t.d - wir.d < 60 && t.d - wir.d > -5).sort((a, b) => b.d - a.d);
      const male = (t) => {
        const tief = t.d - wir.d;
        const s = nahe(tief);
        const alpha = tief < 0 ? Math.max(0, 1 + tief / 4) : Math.min(1, (60 - tief) / 14);
        if (alpha <= 0.02) return;
        if (t.art === "ring") {
          if (t.doppel) {
            const p = P.ringe.find((o) => o.doppel && o.d === t.d && o !== t);
            // Zwei Ringe, ein Regenbogen dazwischen: nur zusammen.
            if (p && p.i > t.i && !(flieger[t.fuer].gut & (1 << t.i) && flieger[p.fuer].gut & (1 << p.i))) { g.globalAlpha = alpha * 0.85; const [x0, x1, y] = [px(t.x, s), px(p.x, s), py(t.y, s)]; B.REGENBOGEN.forEach((f, i) => { g.strokeStyle = f; g.lineWidth = Math.max(1, RX() * 0.022 * s); const r = Math.abs(x1 - x0) / 2; g.beginPath(); g.ellipse((x0 + x1) / 2, y - RING * RX() * s * 0.72, Math.max(1, r - i * RX() * 0.02 * s + RX() * 0.05 * s), Math.max(1, r * 0.8 - i * RX() * 0.02 * s + RX() * 0.05 * s), 0, Math.PI, TAU); g.stroke(); }); g.globalAlpha = 1; }
          }
          ring(t, s, alpha, z);
        } else if (t.art === "stern") { if (!geholt.has(t.nr)) { const gr = RX() * 0.2 * s; O.setz("mine", 6, px(t.x, s), py(t.y, s) + gr / 2, gr, { alpha, quer: Math.max(0.25, Math.abs(Math.cos(z * 2.4 + t.nr))) }); } } else if (t.art === "wolke") {
          const gr = RX() * 0.62 * s;
          O.setz("land2", 23, px(t.x, s), py(t.y, s) + gr / 2, gr, { alpha });
          // Ein Blitz zuckt darunter: nicht hinein!
          if (Math.sin(z * 7 + t.nr * 3) > 0.35) { const [bx, by] = [px(t.x, s), py(t.y, s) + gr * 0.14]; g.globalAlpha = alpha; g.fillStyle = "#ffe45c"; g.strokeStyle = "#ffffff"; g.lineWidth = gr * 0.015; g.beginPath(); g.moveTo(bx + gr * 0.05, by); g.lineTo(bx - gr * 0.07, by + gr * 0.17); g.lineTo(bx, by + gr * 0.16); g.lineTo(bx - gr * 0.05, by + gr * 0.32); g.lineTo(bx + gr * 0.1, by + gr * 0.11); g.lineTo(bx + gr * 0.02, by + gr * 0.12); g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1; }
        } else if (t.art === "mauer") {
          t.auf = naeher(t.auf || 0, offen(t.i) ? 1 : 0, dt * 5);
          const gr = RX() * 0.78 * s;
          for (let r = 0; r < 3; r += 1) for (let i = -3; i <= 3; i += 1) { const seite = i < 0 || (i === 0 && r % 2) ? -1 : 1; O.setz("land2", 23, px(i * 0.42 + (r % 2) * 0.2 + seite * t.auf * 1.5, s), py((r - 1) * 0.62, s) + gr / 2, gr, { alpha: alpha * (1 - t.auf * 0.7) }); }
          if (t.auf < 0.6) {
            const r = RX() * 0.24 * s * (1 + Math.sin(z * 5) * 0.05);
            const [mx, my] = [px(0, s), py(-0.05, s)];
            g.globalAlpha = alpha;
            g.fillStyle = "rgba(255,255,255,.96)";
            g.strokeStyle = DRACHENFARBE[t.fuer];
            g.lineWidth = r * 0.17;
            g.beginPath();
            g.arc(mx, my, r, 0, 7);
            g.fill();
            g.stroke();
            O.setz("magien", t.m, mx, my + r * 0.82, r * 1.64, { alpha });
            g.globalAlpha = 1;
          }
        }
      };
      teile.forEach((t) => { if (t.d - wir.d >= 0) male(t); else vorDrache.push(t); });
      // Am Schluss taucht die Drachenmama auf und fliegt ein Stück mit.
      if (wir.d > P.ziel - P.tempo * 3) { const a = klemm((wir.d - P.ziel + P.tempo * 3) / (P.tempo * 3), 0, 1); const gr = hoch * 0.4 * a; O.setz("tierchen", 10, breit / 2 + Math.sin(z) * breit * 0.05, hoch * (0.42 - a * 0.1) + gr / 2, gr); }
      const reihe = [0, 1].sort((a, b) => flieger[a].y - flieger[b].y);
      for (const f of reihe) {
        const q = flieger[f];
        const b = bilder[f];
        const gr = Math.min(hoch * 0.46, RX() * 0.86);
        const x = px(q.x, 1) + (q.schuettelt > 0 ? Math.sin(z * 55) * gr * 0.03 : 0);
        const y = py(q.y, 1) + Math.sin(z * 3.2 + f * 2) * gr * 0.03;
        // Der Schein sagt, welcher Drache wem gehört.
        const s = schein(gr * 0.46, f ? "rgba(255,130,110,.42)" : "rgba(90,240,220,.36)");
        g.drawImage(s, Math.round(x - gr * 0.46), Math.round(y - gr * 0.46));
        if (!b) continue;
        const kurve = Math.abs(q.vx) > 0.75;
        const schlag = [0, 1, 2, 1][Math.floor(z * 5.5 + f * 1.7) % 4];
        g.save();
        g.translate(x, y);
        g.rotate(klemm(q.vx * 0.2, -0.45, 0.45) + (q.schuettelt > 0 ? Math.sin(z * 40) * 0.12 : 0));
        if (kurve && q.vx < 0) g.scale(-1, 1);
        g.globalAlpha = q.hilfe && !O.allein ? 0.85 : 1;
        g.drawImage(b[kurve ? 3 : schlag], -gr / 2, -gr / 2, gr, gr);
        g.restore();
        if (q.zauber > 0) { const s2 = schein(gr * 0.3, "rgba(255,255,255,.9)"); g.globalAlpha = q.zauber * 2; g.drawImage(s2, x - gr * 0.3, y - gr * 0.55); g.globalAlpha = 1; }
      }
      vorDrache.forEach(male);
      for (const w of wellen) {
        const a = w.t / w.d;
        const r = RING * RX() * (1.1 + a * (w.f === "bogen" ? 3.4 : 1.1));
        g.globalAlpha = 1 - a;
        if (w.f === "bogen") B.REGENBOGEN.forEach((f, i) => { g.strokeStyle = f; g.lineWidth = RX() * 0.035; g.beginPath(); g.arc(px(w.x, 1), py(w.y, 1), Math.max(1, r - i * RX() * 0.032), 0, 7); g.stroke(); });
        else { g.strokeStyle = w.f; g.lineWidth = RX() * 0.05 * (1 - a) + 1; g.beginPath(); g.arc(px(w.x, 1), py(w.y, 1), r, 0, 7); g.stroke(); }
        g.globalAlpha = 1;
      }
      O.T = RX() * 0.4;
      O.teilchenMalen((x) => px(x, 1), (y) => py(y, 1));
      strichZiel(O, wir.d / P.ziel);
    }
    O.los(rechne, zeichne);
    return {
      groesse: () => O.groesse((b, h) => Math.min(b, h) / 10),
      pause(an) { O.pause = an; }, weg() { window.removeEventListener("keyup", hoch0); O.ende(); },
      fuerPruefung: { P, wir, flieger, fehler, mauer, zaubere: (f, m) => zaubere(f, m, null), lenke: (f, x, y) => Object.assign(flieger[f], { tx: x, ty: y, ruht: 0 }) },
    };
  }

  // ==========================================================================
  // Über den Regenbogen
  // ==========================================================================
  // Der Weg im Bild b-bruecke (Mitte des Regenbogens, 0 … 1).
  const BOGEN = [[-0.04, 0.93], [0.1, 0.845], [0.25, 0.775], [0.4, 0.735], [0.55, 0.722], [0.7, 0.735], [0.82, 0.752], [0.88, 0.7], [0.8, 0.6]];
  function aufBogen(t) {
    const p = klemm(t, 0, 1) * (BOGEN.length - 1);
    const i = Math.min(BOGEN.length - 2, Math.floor(p));
    const f = p - i;
    return [BOGEN[i][0] + (BOGEN[i + 1][0] - BOGEN[i][0]) * f, BOGEN[i][1] + (BOGEN[i + 1][1] - BOGEN[i][1]) * f];
  }
  function bruecke(ctx, { erst, heim, allein, fertig }) {
    const { B, el } = ctx;
    const SZ = window.EinhornSzenen;
    const O = basis(ctx, "bruecke", {
      geschafft: () => fertig(), stand: false,
      taste(e) { if (e.code === "Space" || e.code === "Enter") { halten(true); return true; } return false; },
    });
    const { g } = O;
    const ich = O.ich ?? 0;
    let bild = null;
    let weg = 0;                     // 0 … 1
    let haelt = false;
    let du = false;
    let duWeg = 0;
    let zeit = 0;
    let wartet = 0;
    let klangNr = 0;
    let da = 0;
    const schnuppen = [];
    const spuren = [];
    B.bild("b-bruecke").then((b) => { bild = b; });
    B.laden(["mine", "gross"]);
    O.tiereLaden(["steh", "trab1", "trab2", "jubel"]);
    // Der grosse Hufabdruck zum Draufhalten; nur beim ersten Mal nötig.
    const platte = O.taste("ist-halten", "Halten", '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 12C24 12 14 34 18 58C20 74 28 88 38 88C46 88 42 74 40 62C38 48 42 38 50 38C58 38 62 48 60 62C58 74 54 88 62 88C72 88 80 74 82 58C86 34 76 12 50 12Z" fill="#fff" stroke="rgba(90,50,140,.35)" stroke-width="3"/></svg>', () => halten(true));
    const lichter = el("span", "ei-haltelichter");
    lichter.append(el("i", "ist-f0"), el("i", "ist-f1"));
    platte.append(lichter);
    if (erst) O.wirt.append(platte);
    function halten(an) { if (haelt === an || !O.lokal.length) return; haelt = an; ctx.tippUhr(); if (an) B.klang("zauber"); platte.classList.toggle("ist-an", an); schicke(true); }
    O.c.addEventListener("pointerdown", (e) => { e.preventDefault(); halten(true); });
    const los = () => halten(false);
    const taste0 = (e) => { if (e.code === "Space" || e.code === "Enter") los(); };
    ["pointerup", "pointercancel", "blur"].forEach((n) => window.addEventListener(n, los));
    window.addEventListener("keyup", taste0);
    const schicke = (sofort) => { if (O.lokal.length === 1) O.sende(ich, [haelt ? 1 : 0, Math.round(weg * 1000), Math.floor(zeit) % 1000].join(","), sofort); };
    if (O.live) [0, 1].filter((f) => !O.lokal.includes(f)).forEach((f) => O.hoere(f, (text) => { const w = text.split(",").map(Number); if (w.length < 3 || w.some((x) => !Number.isFinite(x))) return; O.gehoert(); const vor = du; du = Boolean(w[0]); if (!O.lokal.length && w[0]) haelt = true; duWeg = w[1] / 1000; if (du && !vor) B.klang("licht"); }));

    const DAUER = erst ? 11 : 3.6;
    const kommtDie = () => du || allein() || O.fehlt();
    function rechne(dt) {
      zeit += dt;
      O.teilchenSchritt(dt, 0.05);
      const geht = !erst ? zeit > 0.5 : haelt && kommtDie();
      // Ist die andere da, hält aber nicht: Nach einer Weile trägt der Bogen auch so.
      wartet = erst && haelt && !geht ? wartet + dt : 0;
      const trotzdem = wartet > 14;
      if ((geht || trotzdem) && weg < 1) { weg = Math.min(1, weg + dt / DAUER); if (trotzdem) wartet = 14.1; }
      if (duWeg > weg + 0.02 && O.lokal.length === 1) weg = Math.min(duWeg, weg + dt * 0.5);
      if (!O.lokal.length) weg = naeher(weg, duWeg, dt * 4);
      laeuft = geht || trotzdem;
      const n = Math.floor(weg * (erst ? 22 : 9));
      if (n > klangNr) { klangNr = n; B.klang(n % 2 ? "tipp" : "nimm", { hoehe: 0.8 + weg * 1.1 }); }
      if (Math.random() < dt * (erst ? 0.7 + weg * 2.4 : 0.8)) schnuppen.push({ x: Math.random() * 0.9, y: Math.random() * 0.25, t: 0, d: 0.7 + Math.random() * 0.5 });
      for (let i = schnuppen.length - 1; i >= 0; i -= 1) { schnuppen[i].t += dt; if (schnuppen[i].t > schnuppen[i].d) schnuppen.splice(i, 1); }
      for (let i = spuren.length - 1; i >= 0; i -= 1) { spuren[i].t += dt; if (spuren[i].t > 1.1) spuren.splice(i, 1); }
      platte.classList.toggle("ist-weg", weg >= 1);
      platte.classList.toggle("ist-0", O.allein ? haelt : ich === 0 ? haelt : du);
      platte.classList.toggle("ist-1", O.allein ? haelt : ich === 1 ? haelt : du);
      platte.classList.toggle("ist-dran", !haelt && weg < 1);
      if (weg >= 1) { if (!da) { B.klang("doppelbogen"); if (erst) ctx.konfetti(O.wirt); } da += dt; if (da > (erst ? 1.6 : 0.35)) O.fertig(3, 0); }
      schicke(false);
    }
    let laeuft = false;
    function zeichne(z) {
      const { breit, hoch } = O;
      if (!bild) { g.fillStyle = "#2a2a66"; g.fillRect(0, 0, breit, hoch); return; }
      // Der Weg beginnt ein Stück im Bild, damit man beide von Anfang an sieht.
      const t = 0.1 + 0.9 * (heim ? 1 - weg : weg);
      // Hochkant wandert der Blick mit.
      const [bx, by] = aufBogen(t);
      const q = deckt(g, bild, breit, hoch, klemm((bx - 0.5) * 2.4, -1, 1), klemm((by - 0.5) * 2, -1, 1));
      const X = (x) => q.x + x * q.w;
      const Y = (y) => q.y + y * q.h;
      const T = q.h * 0.05;
      for (const s of schnuppen) { const a = s.t / s.d; const [x, y] = [X(s.x + a * 0.14), Y(s.y + a * 0.09)]; g.strokeStyle = `rgba(255,250,210,${Math.sin(a * Math.PI)})`; g.lineWidth = Math.max(2, T * 0.09); g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - q.w * 0.05, y - q.h * 0.048); g.stroke(); }
      // Beim ersten Mal steigen alle Sterne der Insel auf und legen sich auf den Weg.
      if (erst) for (let i = 0; i < 60; i += 1) {
        const ziel = aufBogen((i + 0.5) / 60 * 0.9);
        const a = klemm((zeit - 0.4 - i * 0.045) / 1.6, 0, 1);
        if (a <= 0) continue;
        const e = 1 - (1 - a) ** 3;
        const quer = (((Math.sin(i * 12.9898) * 43758.5) % 1) * 0.5) * 0.13;
        const x = X(ziel[0] + (1 - e) * Math.sin(i * 7.7) * 0.25);
        const y = Y(ziel[1] + quer * (1 - ziel[0] * 0.6) + (1 - e) * 0.6);
        const gr = T * (0.8 + (i % 3) * 0.3) * (1 - ziel[0] * 0.45) * (1 + Math.sin(z * 4 + i) * 0.18);
        const vorbei = (i + 0.5) / 60 * 0.9 < weg;
        O.setz("mine", 6, x, y + gr / 2 - (vorbei ? Math.min(1.5, (weg - (i / 60) * 0.9) * 12) * T * 3 : 0), gr, { alpha: vorbei ? Math.max(0, 1 - (weg - (i / 60) * 0.9) * 8) : 0.95 });
      }
      for (const s of spuren) { const a = s.t / 1.1; g.globalAlpha = 1 - a; g.fillStyle = s.f; g.beginPath(); g.arc(X(s.x), Y(s.y) - a * T * 0.8, T * 0.16 * (1 + a), 0, 7); g.fill(); }
      g.globalAlpha = 1;
      // Die beiden Einhörner: Sie werden kleiner, je weiter der Weg führt.
      [1, 0].forEach((f) => {
        const p = klemm(t + (heim ? 1 : -1) * (f ? 0.055 : 0), 0, 1);
        const [x, y] = aufBogen(p);
        const gr = q.h * (0.27 - p * 0.17);
        const geht = laeuft && weg < 1;
        const b = O.tier(f, weg >= 1 ? "jubel" : geht ? (Math.floor(z * 7 + f) % 2 ? "trab1" : "trab2") : "steh");
        if (!b) return;
        const py = Y(y + (f ? 0.02 : -0.012)) - (geht ? Math.abs(Math.sin(z * 11 + f)) * gr * 0.07 : 0) - (p > 0.86 ? Math.sin((p - 0.86) / 0.14 * Math.PI) * q.h * 0.05 : 0);
        const s = schein(gr * 0.6, "rgba(255,255,230,.5)");
        g.drawImage(s, X(x) - gr * 0.6, py - gr * 1.05);
        g.save();
        g.translate(X(x), py);
        const [x2] = aufBogen(p + 0.02);
        if (heim !== (x2 < x)) g.scale(-1, 1);
        g.drawImage(b, -gr / 2, -gr, gr, gr);
        g.restore();
        if (geht && Math.random() < 0.35 && !O.ruhig) spuren.push({ x: x + (Math.random() - 0.5) * 0.02, y: y + 0.01, t: 0, f: B.REGENBOGEN[Math.floor(Math.random() * 6)] });
      });
      // Zum Schluss hüllt Licht alles ein.
      if (weg > 0.9) { g.globalAlpha = (weg - 0.9) * 6 + da * 0.5 > 1 ? 1 : (weg - 0.9) * 6 * 0.6 + da * 0.25; g.fillStyle = "#fffbe8"; g.fillRect(0, 0, breit, hoch); g.globalAlpha = 1; }
    }
    O.los(rechne, zeichne);
    return {
      groesse: () => O.groesse((b, h) => Math.min(b, h) / 12),
      pause(an) { O.pause = an; }, weg() { ["pointerup", "pointercancel", "blur"].forEach((n) => window.removeEventListener(n, los)); window.removeEventListener("keyup", taste0); O.ende(); },
      fuerPruefung: { halten, weg: () => weg },
    };
  }

  window.EinhornFahrt = { mine, bucht, drachen, bruecke, regeln };
})();
