/*
 * pendler.js – Pendler in Tokio
 * ---------------------------------------------------------------------------
 * Stosszeit in Tokio: Du bist der Bahnbeamte mit den weissen Handschuhen, der
 * die Leute in den Zug drückt. Der Finger führt die Hände, die Menge ist weich
 * und gibt nach. Jede Tür führt in ihren eigenen Wagen, und der Erste darin
 * zählt einen Punkt, der Zweite zwei, der Zwölfte zwölf: Die Letzten sind am
 * meisten wert. Wer aussteigen will (rote Mäntel), muss zuerst heraus; schiebt
 * man ihn wieder hinein, kostet er zwei. Ein übervoller Wagen quillt an der Tür
 * heraus, solange keine Hand davor hält. Steckt etwas in der Tür, wenn sie
 * zugeht – auch die eigenen Hände –, geht sie wieder auf, und der Zug hat
 * Verspätung. Nach der dritten ist man entlassen; und wenn sich die Wartenden
 * bis die Treppe hinunter stauen, auch.
 *
 * Unterwegs kommen Schulkinder dazu, ein Ringer, der für drei zählt, Touristen
 * mit Rollkoffern, Verliebte mit einem gemeinsamen Schal und solche, die im
 * Stehen schlafen; aus einer Tür werden zwei und drei, aus dem Morgen wird
 * Regen, Abend und der letzte Zug im Schnee.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 */
(() => {
  "use strict";

  // KERN-ANFANG (die Prüfungen lesen den Kern von hier bis KERN-ENDE und
  // rechnen damit ohne Browser)
  const kern = (() => {
    // 16,5 ms: Zwei Schritte sind genau eine Probe der Aufzeichnung (33 ms).
    const TAKT_MS = 16.5, HZ = 1000 / TAKT_MS, DT = TAKT_MS / 1000, EIN = 2;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const betrag = (x) => (x < 0 ? -x : x);
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const S_ = (s) => Math.round(s * HZ);

    // Die Welt von oben: y = 0 ist die Türschwelle. Darüber (y < 0) liegt der
    // Wagen bis zur Bank (TIEF), darunter der Perron bis zur Treppe (UNTEN);
    // x = 0 ist die Mitte. Ein Erwachsener ist 0,92 breit.
    // Die Hand: a, b = Ort der Handschuhe in Hundertsteln, c = 1, wenn sie drücken.
    const K = {
      TAKT_MS, EIN, B: 4.95, TIEF: -2.55, UNTEN: 5, WAND: 0.06, HAND: 0.27, HANDBREIT: 0.84,
      MINUTEN: 3, PERRON: 27, TREPPE: 12, BAND: 0.4, DRUCK: 0.02, SENKEN: 8, ANLAUF: 0.3, VOLL: 1.5, HINAUS: 3.4, RUTSCHT: 0.4, DRANG: 1.2, QUELLT: 1.3, HALT: 12,
      EINFAHRT: S_(0.8), AUF: S_(0.3), RUF: S_(1.3), ZU: S_(1.3), KLEMMT: S_(0.45), NOCH: S_(1.25), DICHT: S_(0.2), ABFAHRT: S_(0.9), LUECKE: S_(0.12),
    };
    // r: halbe Breite, m: wie schwer, tempo: wie schnell er selbst geht, mut: wie voll es an der
    // Tür sein darf, bis er nicht mehr von selbst einsteigt, zahl: für wie viele er zählt.
    const ARTEN = {
      normal: { r: 0.46, m: 1, tempo: 1.5, mut: 1.2, zahl: 1 },
      kind: { r: 0.33, m: 0.5, tempo: 2, mut: 1.8, zahl: 1 },
      sumo: { r: 0.8, m: 4, tempo: 0.8, mut: 0.5, zahl: 3 },
      tourist: { r: 0.46, m: 1.1, tempo: 1.2, mut: 1, zahl: 1 },
      koffer: { r: 0.34, m: 1, tempo: 0, mut: 0, zahl: 0 },
      paar: { r: 0.44, m: 1, tempo: 1, mut: 1, zahl: 1 },
      schlaf: { r: 0.46, m: 1.1, tempo: 0, mut: 0, zahl: 1 },
    };
    // Was zusammen die Treppe herunterkommt
    const GRUPPE = { normal: 1, kinder: 3, sumo: 1, koffer: 1, paar: 2, schlaf: 1 };
    const KOMMT_ALS = { kinder: "kind", koffer: "tourist" };
    // Wie viele Punkte n Leute in einem Wagen zusammen geben: 1 + 2 + … + n
    const summe = (n) => n * (n + 1) / 2;

    // Die Züge. tueren: [Ort, halbe Breite]; a: halbe Länge des Abteils; s: so lange steht er offen;
    // drin: so viele sitzen und stehen schon darin; raus: so viele davon wollen aussteigen;
    // neu: wer in dieser Zeit zum Perron kommt. Neues kommt zuerst allein.
    const EINE = [[0, 1.06]], ZWEI = [[-2.5, 0.95], [2.5, 0.95]], DREI = [[-3.35, 0.85], [0, 0.85], [3.35, 0.85]];
    const ANFANG = [
      { tueren: EINE, a: 2.9, s: 5.6, drin: 7, raus: 0, neu: [] },
      { tueren: EINE, a: 2.9, s: 5.2, drin: 10, raus: 3, neu: ["normal", 9] },
      { tueren: EINE, a: 2.9, s: 5.2, drin: 12, raus: 5, neu: ["normal", 9, "kinder", 1] },
      { tueren: ZWEI, a: 4.7, s: 5.2, drin: 22, raus: 6, neu: ["normal", 13] },
      { tueren: [[-1.2, 1.06]], a: 3.1, s: 5, drin: 13, raus: 5, neu: ["normal", 11, "sumo", 1] },
      { tueren: ZWEI, a: 4.7, s: 4.8, drin: 23, raus: 7, neu: ["normal", 10, "koffer", 3] },
      { tueren: [[1.5, 1.04]], a: 3.1, s: 4.8, drin: 14, raus: 6, neu: ["normal", 8, "kinder", 1, "paar", 1] },
      { tueren: DREI, a: 4.85, s: 4.8, drin: 24, raus: 8, neu: ["normal", 12, "koffer", 1, "sumo", 1] },
      { tueren: [[-1.6, 1.04]], a: 3.1, s: 4.8, drin: 14, raus: 6, neu: ["normal", 9, "schlaf", 3, "paar", 1] },
    ];
    // So weit links und rechts einer Tür stehen ihre Leute
    const weit = (n) => (n === 1 ? 3.9 : n === 2 ? 2.2 : 1.6);
    function plan(S, nr) {
      const q = ANFANG[nr]; if (q) return abteile({ ...q, nr, tueren: q.tueren.map(([x, b]) => ({ x, b, w: 0, pw: 0, klemmt: 0, halt: -99, weit: weit(q.tueren.length) })), neu: mische(S, q.neu) });
      const n = nr - ANFANG.length, w = S.z(), art = w < 0.5 ? "schmal" : w < 0.85 ? "zwei" : "drei", o = (S.z() * 2 - 1);
      const tueren = (art === "schmal" ? [[o * 2.4, 1.02]] : art === "zwei" ? [[-2.5 + o * 0.7, 0.93], [2.5 + o * 0.7, 0.93]] : DREI).map(([x, b]) => ({ x, b: b - Math.min(0.1, n * 0.01), w: 0, pw: 0, klemmt: 0, halt: -99, weit: weit(art === "schmal" ? 1 : art === "zwei" ? 2 : 3) }));
      const l = ["normal", 10 + Math.floor(n * 0.16)]; for (const [was, ab] of [["kinder", 0.5], ["sumo", 0.45], ["koffer", 0.6], ["paar", 0.5], ["schlaf", 0.55]]) { const k = ab - 0.06 + n * 0.022; l.push(was, Math.floor(k + S.z())); }
      return abteile({ nr, tueren, a: art === "schmal" ? 3.1 : 4.75, s: Math.max(3, 4.6 - n * 0.05), drin: (art === "schmal" ? 14 : 25), raus: (art === "schmal" ? 6 : 9), neu: mische(S, l) });
    }
    // Jede Tür führt in ihren eigenen Wagen: von l bis r, dazwischen ist Wand. Gezählt wird je Wagen (drin).
    function abteile(q) { const T = q.tueren; for (let i = 0; i < T.length; i += 1) { T[i].l = i ? (T[i - 1].x + T[i].x) / 2 : -q.a; T[i].r = i < T.length - 1 ? (T[i].x + T[i + 1].x) / 2 : q.a; T[i].drin = 0; } return q; }
    // So viele warten mindestens, wenn der nächste Zug kommt: Wer schnell ist, steht nie vor einem leeren Perron.
    const mindestens = (nr) => Math.min(21, 14 + nr);
    // Aus [Art, Zahl, …] eine gemischte Reihe; die Besonderen nie ganz zuletzt.
    function mische(S, l) { const r = []; for (let i = 0; i < l.length; i += 2) for (let n = 0; n < l[i + 1]; n += 1) r.push(l[i]); for (let i = r.length - 1; i > 0; i -= 1) { const j = Math.floor(S.z() * (i + 1)), x = r[i]; r[i] = r[j]; r[j] = x; } const i = r.length - 1, j = r.indexOf("normal"); if (j >= 0) { const x = r[i]; r[i] = r[j]; r[j] = x; } return r; }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], id: 0, nr: 500,
        // Die Hände: hx, hy jetzt; zx, zy, wohin sie in diesem Takt gehen; hc gedrückt; hk, wie fest (0: über den Köpfen);
        // hnx, hny: wohin die Handflächen zeigen
        hx: 0, hy: 3.6, phx: 0, phy: 3.6, hc: 0, hk: 0, auf: -99, ax: 0, ay: 0, hnx: 0, hny: -1,
        leute: [], gast: [], weg: null, treppe: [], kommt: [],
        zug: null, ph: "ein", bis: 0, seit: 0, versuch: 0, sicher: 0, drin: 0, spaet: 0, zuege: 0, nach: 0, tor: 0, voll: 0, teile: [0, 0, 0, 0, 0, 0], ende: null, verspaetet: -1, naechster: null,
      };
      zugKommt(S, plan(S, 0)); S.seit = -Math.round(K.EINFAHRT * 0.45); S.bis = S.seit + K.EINFAHRT;
      // Die Ersten stehen schon da, in zwei lockeren Trauben links und rechts der Tür.
      const P = []; for (let i = 0; i < 13; i += 1) P.push([-3.9 + 7.8 * ((i * 5) % 13) / 12, 1.3 + (i % 3) * 1.05]);
      for (let i = 0; i < P.length; i += 1) { const p = mensch(S, "normal", P[i][0] + (S.z() - 0.5) * 0.3, P[i][1] + (S.z() - 0.5) * 0.3); p.da = true; p.ox = p.x / 3.9; p.oy = p.y; }
      for (let i = 0; i < 40; i += 1) trennen(S.leute);
      for (const p of S.leute) { p.px = p.x; p.py = p.y; }
      return S;
    }
    function mensch(S, art, x, y, o) {
      const A = ARTEN[art]; S.id += 1;
      const p = { id: S.id, art, x, y, px: x, py: y, vx: 0, vy: 0, wx: 0, wy: 0, gx: 0, gy: 0, r: A.r, w: 1 / A.m, k: 1, im: false, wg: 0, gw: 0, platt: -99, will: "rein", da: false, t: 0, seite: S.id % 2 ? 1 : -1, zahl: A.zahl, gez: false, gast: false, an: null, sx: 0, sy: 0, hand: 0, kam: S.tick, ox: 0, oy: 1, ...o };
      // Sein Platz auf dem Perron, von der Tür aus: nicht mitten in der Gasse, wenn er weit vorn steht
      if (!p.im) { p.oy = 1 + S.z() * 2.9; p.ox = (S.z() * 2 - 1); const g = p.oy < 2 ? 0.45 : 0.1; if (betrag(p.ox) < g) p.ox = p.ox < 0 ? -g : g; }
      S.leute.push(p); return p;
    }

    // --- Züge -------------------------------------------------------------
    function zugKommt(S, q) {
      const nr = q.nr; S.zug = q; S.ph = "ein"; S.seit = S.tick; S.bis = S.tick + K.EINFAHRT; S.versuch = 0;
      // Wer schon im Wagen ist: im Abteil verteilt, die Aussteigenden näher an den Türen.
      const halt = S.leute; S.leute = [];
      for (let i = 0; i < q.drin; i += 1) {
        const raus = i < q.raus, wg = i % q.tueren.length, t = q.tueren[wg], x = raus ? t.x + (S.z() * 2 - 1) * 1.2 : t.l + 0.5 + S.z() * (t.r - t.l - 1), y = raus ? -0.9 - S.z() * 1.1 : K.TIEF + 0.4 + S.z() * S.z() * 1.7;
        mensch(S, "normal", clamp(x, t.l + 0.5, t.r - 0.5), y, { im: true, wg, gast: true, will: raus ? "raus" : "steht", t: wg, da: true });
      }
      for (let i = 0; i < 60; i += 1) { trennen(S.leute); for (const p of S.leute) { const t = q.tueren[p.wg]; p.x = clamp(p.x, t.l + p.r, t.r - p.r); p.y = clamp(p.y, K.TIEF + p.r * 0.7, -0.62); } }
      for (const p of S.leute) { p.px = p.x; p.py = p.y; }
      S.gast = S.leute; S.leute = halt;
      for (const p of S.leute) if (p.will === "rein") p.t = tuerFuer(S, p);
      S.ereignis.push({ art: "einfahrt", nr });
    }
    // Die nächste Tür; wer genau dazwischen steht, geht dorthin, wo weniger warten.
    function tuerFuer(S, p) {
      const T = S.zug.tueren; let b = 0, best = 1e9;
      for (let i = 0; i < T.length; i += 1) { let n = 0; for (const q of S.leute) if (q !== p && q.will === "rein" && !q.im && q.t === i) n += 1; const d = betrag(p.x - T[i].x) + n * 0.14; if (d < best) { best = d; b = i; } }
      return b;
    }
    // Die Nächsten kommen die Treppe herunter: zwei Drittel gleich, wenn die Türen zugehen, die anderen gehetzt, solange der nächste Zug steht.
    function bestelle(S, q) {
      const n = q.neu.length, vor = Math.ceil(n * 0.66), warten = K.ZU + K.DICHT + K.LUECKE + K.EINFAHRT + K.AUF;
      for (let i = 0; i < n; i += 1) { const t = i < vor ? 6 + (i + S.z() * 0.6) * (warten * 0.72) / vor : warten + (i - vor + S.z() * 0.6) * S_(q.s * 0.62) / Math.max(1, n - vor); S.kommt.push({ was: q.neu[i], tick: S.tick + Math.round(t) }); }
    }
    function phase(S, ph, dauer) { S.ph = ph; S.seit = S.tick; S.bis = S.tick + dauer; }
    function zugTakt(S) {
      const q = S.zug, T = q.tueren; for (const t of T) t.pw = t.w;
      if (S.weg) { S.weg.t += 1; if (S.weg.t > K.ABFAHRT) S.weg = null; }
      const u = (S.tick - S.seit) / Math.max(1, S.bis - S.seit);
      if (S.ph === "auf") { for (const t of T) if (!t.dicht) t.w = Math.max(t.w, t.b * weich(u)); }
      else if (S.ph === "zu") for (const t of T) if (!t.klemmt) t.w = Math.min(t.w, t.b * (1 - u));
      if (S.ph === "offen" && S.tick === S.bis - K.RUF) S.ereignis.push({ art: "ruf" });
      if (S.tick < S.bis) return;
      if (S.ph === "ein") { for (const p of S.gast) { p.da = true; S.leute.push(p); } S.gast = []; phase(S, "auf", K.AUF); S.ereignis.push({ art: "auf", nr: q.nr }); }
      else if (S.ph === "auf") { for (const t of T) { if (!t.dicht) t.w = t.b; t.klemmt = 0; } phase(S, "offen", S.versuch ? K.NOCH : S_(q.s)); }
      else if (S.ph === "offen") { S.versuch += 1; if (S.versuch === 1) { S.naechster = plan(S, q.nr + 1); bestelle(S, S.naechster); } phase(S, "zu", K.ZU); S.ereignis.push({ art: "zu" }); }
      else if (S.ph === "zu") {
        const k = T.filter((t) => t.klemmt); for (const t of T) if (!t.klemmt) { t.w = 0; t.dicht = true; }
        if (k.length) phase(S, "klemmt", K.KLEMMT); else { phase(S, "dicht", K.DICHT); fertig(S); }
      } else if (S.ph === "klemmt") { phase(S, "auf", K.AUF); S.ereignis.push({ art: "wieder" }); }
      else if (S.ph === "dicht") {
        // Steht kaum noch jemand da, laufen welche nach.
        let n = S.kommt.length + S.treppe.length; for (const p of S.leute) if (!p.im && p.zahl && p.will === "rein") n += 1;
        for (let i = mindestens(q.nr + 1) - n; i > 0; i -= 1) stelleAn(S, "normal");
        // Abfahrt: Wer drin ist, fährt mit. Der nächste Zug folgt dichtauf.
        S.weg = { t: 0, zug: q, leute: S.leute.filter((p) => p.im), drin: S.fuhr }; S.leute = S.leute.filter((p) => !p.im); S.ereignis.push({ art: "ab" }); phase(S, "leer", K.LUECKE);
      } else if (S.ph === "leer") { const n = S.naechster; S.naechster = null; zugKommt(S, n); }
    }
    // Die Türen sind zu: Der Wagen ist abgerechnet.
    function fertig(S) {
      let gibt = 0, n = 0; for (const t of S.zug.tueren) { gibt += summe(t.drin); n = Math.max(n, t.drin); verbuche(S, t.drin); t.fuhr = t.drin; t.drin = 0; }
      S.sicher += gibt; S.zuege += 1; S.voll = Math.max(S.voll, n); S.fuhr = S.drin; S.drin = 0; for (const p of S.leute) p.gez = false;
      S.ereignis.push({ art: "dicht", n, gibt, nr: S.zug.nr, zug: S.zug });
    }
    // Für die Rechnung auf der Tafel: die ersten fünf je Wagen, der sechste bis zehnte, die danach
    function verbuche(S, n) { const a = Math.min(n, 5), b = Math.min(n, 10), T = S.teile; T[0] += a; T[1] += summe(a); T[2] += b - a; T[3] += summe(b) - summe(a); T[4] += n - b; T[5] += summe(n) - summe(b); }

    // --- Die Treppe ---------------------------------------------------------
    // nr: woran das Bild ihn wiedererkennt
    function stelleAn(S, was) { S.nr += 7; S.treppe.push({ was, nr: S.nr }); }
    function treppeTakt(S) {
      let n = 0; for (const p of S.leute) if (!p.im && p.will === "rein") n += 1;
      for (const g of S.gast) if (!g.im) n += 1;
      while (S.kommt.length && S.kommt[0].tick <= S.tick) { const k = S.kommt.shift(); stelleAn(S, k.was); if (S.treppe.length > K.TREPPE) { ende(S, "treppe"); return; } }
      // Ist der Perron fast leer, laufen welche nach: Wer schnell ist, hat immer jemanden zum Schieben.
      if (S.ph === "offen" && S.tick >= S.nach && n + S.treppe.length < 9) { stelleAn(S, "normal"); S.nach = S.tick + 15; }
      // Wer Platz hat, geht hinunter; sonst stauen sie sich auf den Stufen.
      if (S.treppe.length && n + GRUPPE[S.treppe[0].was] <= K.PERRON && S.tick >= S.tor) { const k = S.treppe.shift(); kommtAn(S, k); S.tor = S.tick + (S.treppe.length > 3 ? 4 : 7); }
    }
    function kommtAn(S, wer) {
      const was = wer.was;
      const art = KOMMT_ALS[was] || was, n = GRUPPE[was], x = (S.z() * 2 - 1) * 3.9, y = K.UNTEN + 0.9; let erst = null;
      for (let i = 0; i < n; i += 1) { const p = mensch(S, art, clamp(x + (i - (n - 1) / 2) * 0.75, -4.3, 4.3), y + (i % 2) * 0.35, { look: wer.nr + i }); p.t = tuerFuer(S, p); if (erst) p.t = erst.t; else erst = p; if (was === "paar" && i) { p.an = erst; erst.an = p; p.seite = erst.seite; } if (was === "koffer") { const k = mensch(S, "koffer", p.x + 0.3 * p.seite, y + 0.7, { will: "haengt" }); k.an = p; p.an = k; } }
      S.ereignis.push({ art: "kommt", was, p: erst, wer });
    }
    // Wie voll es gleich hinter einer Tür ist: So viele stehen dort.
    function dichte(S, t) { let n = 0; for (const p of S.leute) if (p.im && S.zug.tueren[p.wg] === t && betrag(p.x - t.x) < 1.25 && p.y > -1.45) n += p.r * p.r * 4.73; return n; }

    // --- Was die Leute selbst wollen ------------------------------------------
    function willenTakt(S) {
      const T = S.zug.tueren, offen = S.ph === "offen" || (S.ph === "auf" && S.tick - S.seit > K.AUF * 0.5), eilt = S.ph === "zu" || (S.ph === "offen" && S.bis - S.tick < K.RUF);
      for (const t of T) { t.n = offen ? dichte(S, t) : 9; t.raus = 0; if (S.hc && S.hk > 0.3 && betrag(S.hx - t.x) < t.b + 0.3 && S.hy < 1.5) t.halt = S.tick; } for (const p of S.leute) if (p.will === "raus" && p.im) T[p.t].raus += 1;
      for (let i = S.leute.length - 1; i >= 0; i -= 1) {
        const p = S.leute[i], A = ARTEN[p.art]; p.wx = p.wy = 0; p.folg = 0.24; const t = T[Math.min(p.t, T.length - 1)], dx = p.x - t.x;
        if (p.will === "weg") { const zx = (p.x < 0 ? -1 : 1) * 4.1 - p.x, zy = K.UNTEN + 1.4 - p.y, l = laenge(zx, zy) || 1; p.wx = zx / l * 4.5; p.wy = zy / l * 4.5; p.k = 1; if (p.y > K.UNTEN + 0.8) S.leute.splice(i, 1); continue; }
        if (p.will === "haengt") continue;
        if (p.im) {
          if (p.will === "raus") { if (offen && !(eilt && p.y < -0.5)) { const zx = t.x - p.x, zy = 0.9 - p.y, l = laenge(zx, zy) || 1; p.wx = zx / l * K.HINAUS; p.wy = zy / l * K.HINAUS; } continue; }
          // Wer drin ist, macht an der Tür Platz, so gut es geht.
          if (A.tempo) for (const o of T) { const d = p.x - o.x; if (T[p.wg] === o && betrag(d) < o.b + 0.2 && p.y > -K.QUELLT) { if (o.n < K.VOLL || S.tick - o.halt < K.HALT || S.ph !== "offen") { p.wy = -0.3 - (p.y > -0.5 ? 0.3 : 0); p.wx = (d < 0 ? -1 : 1) * 0.12; } else { p.wy = Math.min(K.DRANG, (o.n - K.VOLL) * K.DRANG + 0.3); p.wx = -d * 0.5; } } }
          continue;
        }
        if (p.will === "raus") { p.will = "weg"; p.w = 0.5; S.ereignis.push({ art: "heraus", p }); continue; }
        if (!p.da) { p.wy = -2.4; p.wx = 0; if (p.y < K.UNTEN - 0.4) p.da = true; continue; }
        if (!A.tempo) continue;
        const rahmen = betrag(dx) < t.w - 0.1;
        // Die Türen gehen zu: Wer schon auf der Schwelle steht, zieht den Bauch ein, wer davor steht, tritt zurück.
        if (eilt && rahmen && p.y < 1) { p.wy = p.y < 0.2 ? -0.7 : 0.6; continue; }
        if (offen && !eilt && t.n < A.mut && betrag(dx) < t.b && p.y < 1.5 && !(t.raus && S.tick - S.seit < HZ * 2.5)) { const zx = t.x + clamp(dx, -0.5, 0.5) - p.x, zy = -0.9 - p.y, l = laenge(zx, zy) || 1; p.wx = zx / l * A.tempo; p.wy = zy / l * A.tempo; continue; }
        // Sonst wartet jeder an seinem Platz, locker verteilt; vor der Tür bleibt eine Gasse frei.
        const zx = clamp(t.x + p.ox * t.weit, 0.6 - K.B, K.B - 0.6) - p.x, zy = p.oy - p.y, l = laenge(zx, zy); if (l > 0.2) { const v = A.tempo * clamp((l - 0.2) / 0.9, 0, 1) * (p.y > 4 ? 1.4 : 0.9); p.wx = zx / l * v; p.wy = zy / l * v; }
      }
    }

    // --- Körper -----------------------------------------------------------------
    // Die Leute sind weiche Scheiben: Sie weichen aus, geben nach und federn zurück. Gerechnet wird mit
    // Orten, nicht mit Kräften; die Hände sind eine feste, breite Front und verdrängen immer.
    const PAARE = []; let paarZahl = 0;
    function nachbarn(S) {
      const L = S.leute, n = L.length; paarZahl = 0;
      for (let i = 0; i < n; i += 1) { const p = L[i]; for (let j = i + 1; j < n; j += 1) { const q = L[j], R = p.r + q.r + 0.55, dy = p.y - q.y; if (dy > R || dy < -R) continue; const dx = p.x - q.x; if (dx > R || dx < -R) continue; if (p.im !== q.im ? !durchTuer(S, p, q) : p.im && p.wg !== q.wg) continue; if (paarZahl === PAARE.length) PAARE.push(null, null); PAARE[paarZahl] = p; PAARE[paarZahl + 1] = q; paarZahl += 2; } }
    }
    // Durch die Wand spürt man sich nicht, durch die offene Tür schon.
    function durchTuer(S, p, q) { for (const t of S.zug.tueren) if (t.w > 0.15 && betrag(p.x - t.x) < t.w + 0.1 && betrag(q.x - t.x) < t.w + 0.1) return true; return false; }
    function druecke(p, q, R, k) {
      let dx = p.x - q.x, dy = p.y - q.y; const d2 = dx * dx + dy * dy; if (d2 >= R * R) return; let d = Math.sqrt(d2); if (d < 1e-4) { dx = (p.id % 2 ? 1 : -1) * 1e-3; dy = 1e-3; d = laenge(dx, dy); }
      const weg = (R - d) * k, a = p.w / (p.w + q.w), nx = dx / d, ny = dy / d; p.x += nx * weg * a; p.y += ny * weg * a; q.x -= nx * weg * (1 - a); q.y -= ny * weg * (1 - a);
      const s = weg * 0.5, sx = s * betrag(nx), sy = s * betrag(ny); p.sx += sx; q.sx += sx; p.sy += sy; q.sy += sy;
    }
    // Ohne Nachbarliste: für wenige, die neu verteilt werden
    function trennen(L) { for (let i = 0; i < L.length; i += 1) for (let j = i + 1; j < L.length; j += 1) if (!L[i].im || !L[j].im || L[i].wg === L[j].wg) druecke(L[i], L[j], L[i].r + L[j].r, 0.5); }
    function seile(S) {
      for (const p of S.leute) { const q = p.an; if (!q || q.id < p.id) continue; const dx = p.x - q.x, dy = p.y - q.y, d = laenge(dx, dy), R = p.art === "paar" ? 0.95 : 0.92; if (d <= R) continue; const weg = (d - R) * 0.5, a = p.w / (p.w + q.w), nx = dx / d, ny = dy / d; p.x -= nx * weg * a; p.y -= ny * weg * a; q.x += nx * weg * (1 - a); q.y += ny * weg * (1 - a); }
    }
    // Die Front der Hände: in der Mitte flach, aussen etwas nach vorn gewölbt, damit niemand abrutscht.
    const wolbung = (d) => (d < 0.4 ? 0 : -0.24 * (d - 0.4) / (K.HANDBREIT - 0.4));
    function haende(S, L) {
      const k = S.hk, nx = S.hnx, ny = S.hny; if (k <= 0) return;
      for (const p of L) {
        // u: entlang der Front, v: dahinter (positiv) oder davor
        const dx = p.x - S.hx, dy = p.y - S.hy, u = dy * nx - dx * ny, v = -(dx * nx + dy * ny), R = p.r * 0.95 * p.k + K.HAND, au = betrag(u); if (au > K.HANDBREIT + R || v > R || v < -R - 0.3) continue;
        let fx = 0, fy = 0;
        if (au <= K.HANDBREIT) {
          if (v < 0.3) { const weg = v - wolbung(au) + R; if (weg <= 0) continue; fx = nx * weg; fy = ny * weg; } else { const weg = (R * 0.8 - v) * 0.5; if (weg <= 0) continue; fx = -nx * weg; fy = -ny * weg; }
        } else { const eu = u - (u < 0 ? -K.HANDBREIT : K.HANDBREIT), ev = v + 0.24, d = laenge(eu, ev) || 1e-3; if (d >= R) continue; const weg = (R - d) / d; fx = (-ny * eu - nx * ev) * weg; fy = (nx * eu - ny * ev) * weg; }
        p.x += fx * k; p.y += fy * k; p.sx += betrag(fx) * k * 0.5; p.sy += betrag(fy) * k * 0.5; p.hand = S.tick;
      }
    }
    function wand(S, p) {
      const r = p.r * 0.92 * p.k;
      if (p.im) { const t = S.zug.tueren[p.wg], a = t.l + r, b = t.r - r; if (p.x < a) { p.sx += (a - p.x) * 0.5; p.x = a; } else if (p.x > b) { p.sx += (p.x - b) * 0.5; p.x = b; } const h = K.TIEF + r * 0.7; if (p.y < h) { p.sy += (h - p.y) * 0.5; p.y = h; } }
      else if (p.will !== "weg") { const b = K.B - r * 0.7; if (p.x < -b) p.x = -b; else if (p.x > b) p.x = b; if (p.da && p.y > K.UNTEN) p.y = K.UNTEN; }
      const R = r * 0.94 + K.WAND; if (p.im ? p.y <= -R : p.y >= R) return;
      const T = S.zug.tueren; for (let i = 0; i < T.length; i += 1) { const t = T[i]; if (t.w <= 0.02 || betrag(p.x - t.x) >= t.w || (p.im && p.wg !== i)) continue; const fest = S.ph === "zu" ? K.DRUCK : 0.12; ecke(p, t.x - t.w, R, fest); ecke(p, t.x + t.w, R, fest); p.im = p.y < 0; if (p.im) p.wg = i; return; }
      const weg = (p.im ? -R : R) - p.y;
      // Wer knapp neben der offenen Tür an die Wand gedrückt wird, rutscht ihr entlang zur Tür; wer weiter weg ist, klebt platt am Wagen.
      if (!p.im && weg > 0) { let nah = false; for (const t of S.zug.tueren) { const d = t.x - p.x; if (betrag(d) < t.b + K.RUTSCHT) { nah = true; if (t.w > 0.5) p.x += (d < 0 ? -1 : 1) * Math.min(weg, 0.1) * 0.9; } } if (!nah && p.hand === S.tick && weg > 0.03 && S.ph !== "ein" && S.ph !== "leer") { if (p.platt < S.tick - 20) S.ereignis.push({ art: "platt", p }); p.platt = S.tick; } }
      // Durch die Wand drückt niemand jemanden, auch nicht mit Gewalt.
      p.y += !p.im && p.y < -0.1 ? weg : clamp(weg, -0.3, 0.3); p.sy += clamp(betrag(weg), 0, 0.3) * 0.3;
    }
    function ecke(p, x, R, fest) { const dx = p.x - x, d = laenge(dx, p.y); if (d >= R) return; const n = d < 1e-3 ? 1 : d, weg = Math.min(R - d, fest); p.x += dx / n * weg; p.y += p.y / n * weg; p.sx += weg * 0.5; }

    function koerper(S, H) {
      const L = S.leute;
      for (const p of L) { p.gx += (p.wx - p.gx) * p.folg; p.gy += (p.wy - p.gy) * p.folg; p.x += (p.vx + p.gx) * DT; p.y += (p.vy + p.gy) * DT; p.sx = p.sy = 0; if (p.will !== "weg") p.k = 1; }
      nachbarn(S);
      for (let i = 0; i < paarZahl; i += 2) { const p = PAARE[i], q = PAARE[i + 1]; if (p.will !== "weg" && q.will !== "weg") druecke(p, q, (p.r + q.r) * 1.1, 0.035); }
      // Die Hände gehen den Weg des Fingers in kleinen Stücken: Auch ein schneller Wisch schiebt und springt nicht über die Leute.
      const rest = EIN - (S.tick - 1) % EIN, zx = clamp(H.a / 100, -5.6, 5.6), zy = clamp(H.b / 100, K.TIEF + 0.3, 6.6), neu = H.c && !S.hc; S.phx = S.hx; S.phy = S.hy;
      if (neu) { S.hx = S.phx = zx; S.hy = S.phy = zy; S.hk = 0; S.auf = S.tick; S.ax = zx; S.ay = zy; } const gx = (zx - S.hx) / rest, gy = (zy - S.hy) / rest, weg = laenge(gx, gy), n = clamp(Math.ceil(weg / 0.2), 1, 9);
      // Zieht man zurück, heben sich die Hände über die Köpfe; nur in der Tür räumen sie auch rückwärts.
      const zurueck = gy > 0.012 && gy > betrag(gx) * 0.3 && S.hy > 0.55, soll = H.c ? (zurueck ? 0 : 1) : 0; S.hc = H.c ? 1 : 0; S.hk = soll > S.hk ? Math.min(soll, S.hk + (S.tick - S.auf < K.SENKEN && laenge(S.hx - S.ax, S.hy - S.ay) < K.ANLAUF ? 0.03 : 0.3)) : Math.max(soll, S.hk - 0.5);
      // Die Handflächen zeigen dorthin, wohin man schiebt; beim Zurückziehen und dicht an der Tür nach vorn.
      { let mx = S.hnx, my = S.hny; if (zurueck || !H.c) { mx = 0; my = -1; } else if (weg > 0.02) { mx = gx / weg; my = Math.min(-0.05, gy / weg); } if (S.hy < 0.9) { mx *= clamp(S.hy / 0.9, 0.25, 1); my -= 0.5; } mx = S.hnx + (mx - S.hnx) * 0.3; my = S.hny + (my - S.hny) * 0.3; const l = laenge(mx, my) || 1; S.hnx = mx / l; S.hny = my / l; }
      const mal = Math.max(1, Math.ceil(5 / n));
      for (let s = 0; s < n; s += 1) {
        S.hx += gx / n; S.hy += gy / n;
        for (let m = 0; m < mal; m += 1) { for (let i = 0; i < paarZahl; i += 2) { const p = PAARE[i], q = PAARE[i + 1]; druecke(p, q, (p.r * p.k + q.r * q.k) * 0.92, 0.42); } seile(S); haende(S, L); for (const p of L) wand(S, p); }
      }
      for (const p of L) { p.vx = clamp((p.x - p.px) / DT - p.gx, -7, 7) * 0.66; p.vy = clamp((p.y - p.py) / DT - p.gy, -7, 7) * 0.66; }
    }

    // --- Zählen und Klemmen ---------------------------------------------------------
    function zaehlen(S) {
      for (const p of S.leute) {
        if (p.gast) { if (!p.im && p.will === "steht") { p.gast = false; p.will = "rein"; p.da = true; p.t = tuerFuer(S, p); S.ereignis.push({ art: "plopp", p }); }
          // Wer schon ausgestiegen ist und wieder hineingeschoben wird, kostet den Wagen zwei – und will gleich nochmals hinaus.
          else if (p.will === "weg" && p.im && p.y < -0.34) { const t = S.zug.tueren[p.wg], vor = t.drin; p.will = "raus"; p.w = 1; p.t = p.wg; t.drin = Math.max(0, vor - 2); S.ereignis.push({ art: "zurueck", p, n: t.drin, gibt: summe(vor) - summe(t.drin) }); } continue; }
        if (!p.zahl || p.will !== "rein" || S.ph === "dicht") continue;
        if (!p.gez) { if (p.im && p.y < -0.34) { const t = S.zug.tueren[p.wg], vor = t.drin; p.gez = true; p.gw = p.wg; t.drin += p.zahl; S.ereignis.push({ art: "rein", p, n: t.drin, gibt: summe(t.drin) - summe(vor) }); } }
        else if (!p.im || p.y > -0.1) { const t = S.zug.tueren[p.gw], vor = t.drin; p.gez = false; t.drin = Math.max(0, vor - p.zahl); S.ereignis.push({ art: "raus", p, n: t.drin, gibt: summe(t.drin) - summe(vor) }); }
      }
      let n = S.sicher, d = 0; for (const t of S.zug.tueren) { n += summe(t.drin); d += t.drin; } S.punkte = n; S.drin = d;
    }
    // Was die Türflügel aufhält: wer mitten auf der Schwelle steht, ein Koffer am Griff, zwei, die sich halten, die eigenen Hände.
    function klemmen(S) {
      if (S.ph !== "zu") return;
      for (const t of S.zug.tueren) {
        if (t.klemmt || t.w <= 0) continue; let was = null, art = "";
        for (const p of S.leute) { const ay = betrag(p.y); if (p.will === "weg" || ay > K.BAND * p.r || betrag(p.x - t.x) > t.w + p.r * 0.5) continue; if (t.w < Math.sqrt(p.r * p.r - ay * ay) * 0.66) { was = p; art = p.gast ? "gast" : p.art; break; } }
        if (!was && t.w < 0.14) for (const p of S.leute) { const q = p.an; if (!q || q.im === p.im || q.id < p.id) continue; if (betrag((p.x + q.x) / 2 - t.x) < 0.9) { was = p; art = p.art === "paar" ? "paar" : "koffer"; break; } }
        if (!was && S.hc && S.hk > 0.3 && t.w < 0.34 && S.hy < 0.3 && betrag(S.hx - t.x) < K.HANDBREIT + 0.1) { art = "hand"; }
        if (!art) continue;
        t.klemmt = 1; t.was = was; t.art = art;
        if (S.verspaetet !== S.zug.nr * 100 + S.versuch) { S.verspaetet = S.zug.nr * 100 + S.versuch; S.spaet += 1; S.ereignis.push({ art: "klemmt", was: art, p: was, t, n: S.spaet }); if (S.spaet >= K.MINUTEN) { S.ende = { t, p: was }; ende(S, art); return; } }
      }
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; for (const t of S.zug.tueren) verbuche(S, t.drin); S.ereignis.push({ art: "ende", grund }); }

    function schritt(S, H) {
      if (S.aus) return; S.tick += 1;
      for (const p of S.leute) { p.px = p.x; p.py = p.y; }
      zugTakt(S); treppeTakt(S); if (S.aus) return;
      willenTakt(S); koerper(S, H); zaehlen(S); klemmen(S);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => { let a = 0, b = 0; S.leute.forEach((p, i) => { a += Math.round(p.x * 1e5) * (i % 7 + 1); b += Math.round(p.y * 1e5) * (i % 5 + 1); }); return [S.tick, S.punkte, S.spaet, S.zuege, S.drin, S.leute.length, S.treppe.length, Math.round(S.hx * 1e4), Math.round(S.hy * 1e4), a, b]; };

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch.
    //   verzug: Schritte, bis er etwas merkt · heben: Schritte zum Umgreifen · fehler: wie weit er danebengreift · tempo: wie schnell der Finger ist
    //   gier: wie oft er weiterdrückt, obwohl die Türen schon zugehen · klug: wie sehr er den vollsten Wagen vorzieht und vorausplant
    const GUETE = {
      neuling: { verzug: 32, hoeflich: 0.2, griff: 3, fehler: 0.5, tempo: 7.5, heben: 25, gier: 0.35, klug: 0.2, achtet: 0.7 },
      geuebt: { verzug: 21, hoeflich: 0.5, griff: 5, fehler: 0.34, tempo: 9.5, heben: 17, gier: 0.12, klug: 0.6, achtet: 2 },
      koenner: { verzug: 14, hoeflich: 0.8, griff: 7, fehler: 0.18, tempo: 12, heben: 10, gier: 0.03, klug: 1, achtet: 4 },
      perfekt: { verzug: 5, hoeflich: 1, griff: 9, fehler: 0.05, tempo: 15, heben: 5, gier: 0.02, klug: 1.6, achtet: 6 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), x: 0, y: 3.6, c: 1, ph: "ein", seh: "ein", sehAb: 0, plan: null, ab: 0, vx: 0, vy: 0, gierig: false, H: { a: 0, b: 360, c: 1 } }; }
    const streu = (P) => (P.z() * 2 - 1) * P.fehler;
    // Hinter wen stellt er sich, und wohin schiebt er?
    function stoss(S, P, spaet) {
      const T = S.zug.tueren; let best = null, wert = -1e9;
      for (const t of T) {
        if (spaet && t.dicht) continue;
        // Erst hinaus, dann hinein: Wer es weiss, wartet, bis die Aussteigenden draussen sind.
        if (!spaet && t.raus > 0 && P.wartet && S.tick - S.seit < (S.bis - S.seit) * 0.3) continue;
        if (spaet) { for (const p of S.leute) { if (p.will === "weg" || betrag(p.x - t.x) > t.w + 0.1 || p.y < -0.42 || p.y > 0.42) continue; const v = 5 - betrag(p.y); if (v > wert) { wert = v; best = { ax: p.x, ay: p.y + p.r + 0.4, bx: p.x * 0.7 + t.x * 0.3, by: 0.34, letzter: true }; } } continue; }
        // Hinter jeden könnte er sich stellen; wie viele liegen auf dem Weg zur Tür, und wie lange dauert es?
        const L = S.leute.filter((p) => !p.im && p.will === "rein" && p.da && betrag(p.x - t.x) < 4.5), v = P.tempo, ROT = S.leute.filter((p) => !p.im && p.will === "weg" && p.y < 2.4);
        for (const p of L) {
          const ex = t.x - p.x, ey = -0.35 - p.y, l = laenge(ex, ey), nx = ex / l, ny = ey / l; let n = 0; for (const q of L) { const dx = q.x - p.x, dy = q.y - p.y, la = dx * nx + dy * ny; if (la > -0.2 && la < l && betrag(dy * nx - dx * ny) < 0.95) n += q.art === "sumo" ? 2 : 1; }
          for (const q of ROT) { const dx = q.x - p.x, dy = q.y - p.y, la = dx * nx + dy * ny; if (la > -0.6 && la < l + 0.3 && betrag(dy * nx - dx * ny) < 1.15) n -= P.achtet; }
          const ax = p.x - nx * (p.r + 0.4), ay = p.y - ny * (p.r + 0.4), zeit = P.heben * DT + (l + 0.8) / v, w = Math.min(n, P.griff) / zeit * (1 + streu(P) * 0.8) - t.raus * P.achtet * 0.25 - dichte(S, t) * 0.2 + Math.min(t.drin, 9) * P.klug * 0.3;
          if (w > wert) { wert = w; best = { ax, ay, bx: t.x - nx * 0.25, by: -0.3 - Math.min(1, P.klug * 0.7) * clamp(dichte(S, t) / 3.4, 0, 1) }; }
        }
      }
      return best;
    }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const H = P.H; const ph = S.ph === "offen" && S.bis - S.tick < K.RUF ? "ruf" : S.ph; if (ph !== P.neu) { P.neu = ph; P.sehAb = S.tick + P.verzug; } if (S.tick >= P.sehAb && P.seh !== P.neu) { P.seh = P.neu; if (P.seh === "ein") P.wartet = P.z() < P.hoeflich; if (P.seh === "ruf") P.gierig = P.z() < P.gier; if (P.seh === "zu" && !P.gierig) P.plan = null; if (P.seh === "dicht" || P.seh === "leer") P.plan = null; }
      const q = P.seh, vmax = P.tempo * DT * EIN;
      if (!P.plan) {
        let n = null;
        if (q === "offen" || q === "auf" || (q === "ruf" && (P.gierig || S.bis - S.tick > K.RUF * 0.5)) || (q === "zu" && P.gierig)) n = stoss(S, P, false);
        if (!P.gierig && (q === "zu" || q === "ruf") && !n) n = stoss(S, P, true);
        // Zwischen zwei Zügen: wer weit weg steht, kommt vor die nächste Tür.
        if (!n && (q === "ein" || q === "leer" || q === "dicht") && P.z() < P.klug) { const T = (S.naechster || S.zug).tueren; let w = 2, b = null; for (const p of S.leute) { if (p.im || p.will !== "rein" || !p.da || p.y > 4.4) continue; for (const t of T) { const d = laenge(p.x - t.x, p.y - 0.9); if (d > w && d < 4) { w = d; b = { p, t }; } } } if (b) { const dx = b.p.x - b.t.x, dy = b.p.y - 0.9, l = laenge(dx, dy); n = { ax: b.p.x + dx / l * 0.7, ay: b.p.y + 0.4 + dy / l * 0.5, bx: b.t.x + dx / l * 1.5, by: 1.5 + dy / l * 0.9 }; } }
        if (n) { P.plan = { ...n, ax: n.ax + streu(P), ay: n.ay + Math.max(-0.15, streu(P)), bx: n.bx + streu(P) * 0.7, by: n.by + streu(P) * (n.letzter ? 0.35 : 0.6), an: false }; P.ab = S.tick + P.heben; P.vx = P.x; P.vy = P.y; }
      }
      // Umgreifen dauert gleich lang, wie weit es auch ist: Finger heben, neu aufsetzen. Dann wird geschoben.
      const p = P.plan; let c = 1;
      if (p && !p.an) { c = 0; const u = weich(1 - (P.ab - S.tick) / P.heben); P.x = lerp(P.vx, p.ax, u); P.y = lerp(P.vy, p.ay, u); if (S.tick >= P.ab) { P.x = p.ax; P.y = p.ay; p.an = true; } }
      else {
        let zx = P.x, zy = P.y; if (p) { zx = p.bx; zy = p.by; } else if (P.y < 1.1 && q !== "offen") zy = 1.3;
        const dx = zx - P.x, dy = zy - P.y, d = laenge(dx, dy); if (d > vmax) { P.x += dx / d * vmax; P.y += dy / d * vmax; } else { P.x = zx; P.y = zy; if (p && (!p.letzter || S.ph === "dicht" || S.ph === "klemmt")) P.plan = null; }
      }
      H.a = Math.round(P.x * 100); H.b = Math.round(P.y * 100); H.c = c; return H;
    }

    return { K, DT, HZ, GUETE, ARTEN, GRUPPE, ANFANG, clamp, lerp, weich, betrag, laenge, wuerfel, summe, neueWelt, neuerLauf, mensch, schritt, ende, dichte, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("pnd-stage");
  if (document.body.dataset.page !== "pendler" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("tokyoPush");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.pendler", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit in s; angesparte Schritte (0 bis 1: wie weit zum nächsten)
    ms: 0,                  // Spielzeit in ms (Uhr der Aufzeichnung)
    halt: 0, ruck: 0, blitz: 0, neuling: false,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let kulissen = [];
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Schleifen: das Gemurmel der Menge, die Räder des Zugs, Regen
  let kLeute = null, kZug = null, kRegen = null;
  function kulissenAn() { kulissenAus(); const k = klang(), her = (id) => k?.kulisse?.(id, { laut: 0 }) || null; kLeute = her("pendler.menge"); kZug = her("pendler.raeder"); kRegen = her("pendler.regen"); kulissen = [kLeute, kZug, kRegen].filter(Boolean); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  function kulissenTakt(S) {
    if (!S || !kulissen.length) return; const q = tagBei(S.tick * kern.DT), n = S.leute.length + S.treppe.length, u = (S.tick - S.seit) / Math.max(1, S.bis - S.seit), fahrt = S.aus ? 0 : S.ph === "ein" ? 1 - u : S.weg ? S.weg.t / K.ABFAHRT : 0;
    kLeute?.laut?.(S.aus ? 0.05 : 0.06 + 0.16 * clamp(n / 60, 0, 1)); kLeute?.setze?.(clamp(n / 70, 0, 1) * 0.5); kZug?.laut?.(0.5 * fahrt); kZug?.setze?.(0.2 + 0.6 * fahrt); kRegen?.laut?.(0.3 * wieViel(q, "regen"));
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt, vy: wie stark die Tiefe gestaucht
  // ist (man schaut schräg von oben); ox, oy: wo die Mitte der Türschwelle
  // liegt. oben: wie viel die Leiste verdeckt. b: halbe Breite des Bilds in Einheiten.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, vy: 1, ox: 0, oy: 0, oben: 56, quer: false, b: 5, himmel: 0 };
  // Was vom Bild immer zu sehen ist: vom Dach des Wagens bis zu den Stufen
  const DACH = -4.05, STUFEN = 6.75;
  function buildPlatz() {
    const platz = shell.el("div", "pnd-platz"); feld = shell.el("div", "pnd-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "pnd-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Der Ausschnitt der Welt: überall gleich viel vom Spiel, egal wie das Gerät steht.
  function planen() {
    const hoch = view.cssH - view.oben * 0.86, H = STUFEN - DACH; view.s = Math.min(view.cssW / 10.15, hoch / (H * 0.86)); view.vy = clamp(hoch / (H * view.s), 0.86, 1.04);
    const rest = hoch - H * view.s * view.vy; view.ox = view.cssW / 2; view.himmel = view.oben * 0.86 + rest * 0.72; view.oy = view.himmel - DACH * view.s * view.vy; view.b = view.cssW / 2 / view.s;
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s * view.vy];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / (view.s * view.vy)];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Werkzeug zum Malen
  // ---------------------------------------------------------------------------
  const rund = (q, x, y, w, h, r) => { const e = Math.min(r, w / 2, h / 2); q.beginPath(); q.moveTo(x + e, y); q.arcTo(x + w, y, x + w, y + h, e); q.arcTo(x + w, y + h, x, y + h, e); q.arcTo(x, y + h, x, y, e); q.arcTo(x, y, x + w, y, e); q.closePath(); };
  const kasten = (q, f, x, y, w, h, r = 0) => { q.fillStyle = f; if (r) { rund(q, x, y, w, h, r); q.fill(); } else q.fillRect(x, y, w, h); };
  const kreis = (q, f, x, y, r, ry = r) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, r, ry, 0, 0, TAU); q.fill(); };
  const strich = (q, f, b, ...p) => { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); };
  const vieleck = (q, f, ...p) => { q.fillStyle = f; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); q.fill(); };
  const verlauf = (q, x0, y0, x1, y1, ...f) => { const v = q.createLinearGradient(x0, y0, x1, y1); f.forEach((c, i) => v.addColorStop(i / (f.length - 1), c)); return v; };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const misch = (a, b, t) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
  const TUSCHE = "#1c1b2b", CREME = "#f4e7cd", ZINNOBER = "#d8452b", JADE = "#6fa890", INDIGO = "#26366b", GOLD = "#dca73a";
  const dunkler = (h, t) => misch(h, TUSCHE, t), heller = (h, t) => misch(h, "#fff4dc", t);
  const klar = (h, a) => { const [r, v, b] = rgb(h); return `rgba(${r},${v},${b},${a})`; };
  // Ein Würfel nur fürs Bild, für jedes Ding gleich
  const mwuerfel = (n) => kern.wuerfel(n * 2654435 + 17);
  // Die Maserung des Druckstocks: feine, waagrechte Fasern und etwas Korn
  let faser = null;
  function maserung(q, x, y, w, h, a = 1) {
    if (!faser) { faser = leinwand(256, 256); const c = faser.getContext("2d"), z = mwuerfel(91); for (let i = 0; i < 520; i += 1) { const l = 20 + z() * 120, X = z() * 256, Y = Math.floor(z() * 256); c.fillStyle = z() < 0.5 ? "rgba(255,246,222,.055)" : "rgba(24,20,40,.05)"; c.fillRect(X, Y, l, 1); c.fillRect(X - 256, Y, l, 1); } for (let i = 0; i < 2600; i += 1) { c.fillStyle = z() < 0.5 ? "rgba(255,246,222,.07)" : "rgba(24,20,40,.07)"; c.fillRect(Math.floor(z() * 256), Math.floor(z() * 256), 1, 1); } }
    q.save(); q.globalAlpha *= a; q.fillStyle = q.createPattern(faser, "repeat"); q.fillRect(x, y, w, h); q.restore();
  }

  // ---------------------------------------------------------------------------
  // Der Tag: vom ersten Licht bis zum letzten Zug im Schnee
  // ---------------------------------------------------------------------------
  // ab: Sekunde des Laufs, ab der es so aussieht (davor acht Sekunden Übergang). oben, mitte, unten: der Himmel;
  // fern, nah: die Stadt; boden: das Licht auf dem Perron; nacht: Lichter in den Fenstern; was: Regen oder Schnee.
  const TAG = [
    { ab: 0, oben: "#33477f", mitte: "#e2907c", unten: "#f8dcab", fern: "#a47f93", nah: "#4f4a72", boden: "#f3d9c2", sonne: [0.3, 0.86, ZINNOBER], nacht: 0.35 },
    { ab: 24, oben: "#4f8fa6", mitte: "#a8cdbf", unten: "#f6ebcf", fern: "#9db9b8", nah: "#4c6a86", boden: "#fbf0da", sonne: [0.66, 0.3, "#f3c95c"], nacht: 0 },
    { ab: 46, oben: "#465a72", mitte: "#7f939c", unten: "#c2c9bf", fern: "#8b9aa3", nah: "#4a5b70", boden: "#b9c3c8", nacht: 0.3, was: "regen" },
    { ab: 70, oben: "#2c2d66", mitte: "#c4523f", unten: "#f4b062", fern: "#8c4a5c", nah: "#33294f", boden: "#eab998", sonne: [0.2, 0.9, "#f0613a"], nacht: 0.65 },
    { ab: 94, oben: "#10163a", mitte: "#26356f", unten: "#5a5f9c", fern: "#2c3566", nah: "#151a3c", boden: "#8c96bd", sonne: [0.76, 0.3, "#f6edcf"], nacht: 1 },
    { ab: 122, oben: "#1b2547", mitte: "#42557c", unten: "#93a5b8", fern: "#56698a", nah: "#26345a", boden: "#a4b4d0", nacht: 0.85, was: "schnee" },
  ];
  const TAG_S = 168;
  // Welcher Abschnitt gerade gilt und wie weit der nächste schon da ist
  function tagBei(sek) {
    const t = sek - TAG_S * Math.floor(sek / TAG_S), n = TAG.length; let i = 0; while (i + 1 < n && t >= TAG[i + 1].ab) i += 1;
    const j = (i + 1) % n, bis = j ? TAG[j].ab : TAG_S, k = clamp((t - (bis - 8)) / 8, 0, 1); return { i, j, k: weich(k), bald: bis - t < 16 };
  }
  const nachtBei = (q) => lerp(TAG[q.i].nacht, TAG[q.j].nacht, q.k);
  const wieViel = (q, was) => (TAG[q.i].was === was ? 1 - q.k : 0) + (TAG[q.j].was === was ? q.k : 0);

  // Jeder Abschnitt ist ein ganzes, fertiges Bild (Himmel, Stadt, Geleise, Perron, Treppe). Gemalt wird es in
  // kleinen Schritten, bevor man es braucht; beim Übergang liegt das nächste durchsichtig darüber.
  const BUEHNE = new Map(); let bauen = null;
  function vormalen() { BUEHNE.clear(); bauen = null; SPRITE.clear(); ZUG.clear(); for (const schritt of bauBuehne(tagJetzt().i)) void schritt; }
  function buehne(i) { return BUEHNE.get(i); }
  function buehneTakt(q) {
    if (bauen) { if (bauen.next().done) bauen = null; return; }
    if ((q.bald || q.k > 0) && !BUEHNE.has(q.j)) { for (const k of BUEHNE.keys()) if (k !== q.i) BUEHNE.delete(k); bauen = bauBuehne(q.j); } else if (!BUEHNE.has(q.i)) bauen = bauBuehne(q.i);
  }
  const tagJetzt = () => { const S = lauf(); return tagBei(S ? S.tick * kern.DT : 0); };
  function* bauBuehne(i) {
    const T = TAG[i], { cssW: W, cssH: H, dpr } = view, c = leinwand(W * dpr, H * dpr), q = c.getContext("2d", { alpha: false }); q.scale(dpr, dpr); q.lineCap = q.lineJoin = "round";
    malHimmel(q, T); yield; malStadt(q, T); yield; malGeleise(q, T); yield; malPerron(q, T); yield; malTreppe(q, T); malRaender(q, T); yield; maserung(q, 0, 0, W, H); BUEHNE.set(i, c);
  }
  // Der Himmel mit weichen Druckverläufen, Sonne oder Mond, und Wolken als lange Bänder
  function malHimmel(q, T) {
    const { cssW: W } = view, y1 = zuBild(0, DACH + 0.5)[1], z = mwuerfel(5); kasten(q, verlauf(q, 0, 0, 0, y1, T.oben, T.mitte, T.unten), 0, 0, W, y1 + 2);
    if (T.sonne) { const [x, y, f] = T.sonne, r = Math.max(15, Math.min(W, view.cssH) * 0.075), X = W * x, Y = Math.max(view.oben * 0.5 + r * 0.4, lerp(view.oben * 0.9, y1 - r * 0.4, y)); kreis(q, klar(f, 0.16), X, Y, r * 1.5); kreis(q, f, X, Y, r); }
    for (let i = 0; i < 7; i += 1) { const y = y1 * (0.12 + 0.8 * z()), x = W * z(), w = W * (0.18 + 0.3 * z()), h = 3 + 7 * z(); q.fillStyle = klar(i % 2 ? heller(T.mitte, 0.55) : T.unten, 0.34); rund(q, x - w / 2, y, w, h, h / 2); q.fill(); rund(q, x - w * 0.2, y + h * 1.3, w * 0.6, h * 0.8, h / 2); q.fill(); }
  }
  // Die Stadt: Ferne mit Berg, Häuser in zwei Lagen, dazwischen ein Sendemast
  function malStadt(q, T) {
    const { cssW: W, s } = view, y1 = zuBild(0, DACH + 0.5)[1], hoch = Math.max(26, y1 - view.oben * 0.55), z = mwuerfel(11), e = clamp(s, 26, 62);
    { const X = W * (view.quer ? 0.24 : 0.7), h = hoch * 0.62, b = h * 2.5; q.fillStyle = verlauf(q, 0, y1 - h, 0, y1, misch(T.fern, T.mitte, 0.4), T.unten); q.beginPath(); q.moveTo(X - b, y1); q.quadraticCurveTo(X - b * 0.34, y1 - h * 0.42, X - b * 0.1, y1 - h); q.lineTo(X + b * 0.1, y1 - h); q.quadraticCurveTo(X + b * 0.34, y1 - h * 0.42, X + b, y1); q.fill(); q.fillStyle = klar("#fff4dc", 0.75); q.beginPath(); q.moveTo(X - b * 0.1, y1 - h); q.lineTo(X + b * 0.1, y1 - h); q.lineTo(X + b * 0.17, y1 - h * 0.78); q.lineTo(X + b * 0.08, y1 - h * 0.84); q.lineTo(X + b * 0.01, y1 - h * 0.74); q.lineTo(X - b * 0.08, y1 - h * 0.85); q.lineTo(X - b * 0.17, y1 - h * 0.77); q.fill(); }
    const reihe = (f, tief, breit, licht, n) => { let x = -10; while (x < W) { const w = e * (breit + z() * breit), h = hoch * tief * (0.45 + z() * 0.75), y = y1 - h, d = dunkler(f, 0.16); kasten(q, verlauf(q, 0, y, 0, y1, f, misch(f, T.unten, 0.35)), x, y, w, h + 2); kasten(q, d, x + w * 0.72, y, w * 0.28, h + 2); if (z() < 0.35) kasten(q, f, x + w * 0.3, y - h * 0.12, w * 0.2, h * 0.14); const m = Math.max(2, e * 0.075); for (let yy = y + m * 1.5; yy < y1 - m; yy += m * 2.2) for (let xx = x + m; xx < x + w * 0.66; xx += m * 1.9) if (z() < 0.3 + licht * 0.3) { q.fillStyle = licht > 0.2 && z() < licht ? (z() < 0.2 ? klar("#9fd8c8", 0.8) : klar("#ffd98a", 0.85)) : klar(heller(f, 0.4), 0.3); q.fillRect(xx, yy, m, m * 1.1); } x += w + (n ? z() * e * 0.4 : 0); } };
    reihe(T.fern, 0.6, 0.55, T.nacht * 0.7, 1);
    // Der Sendemast
    { const X = W * (view.quer ? 0.71 : 0.17), h = hoch * 0.92, f = misch(T.nah, ZINNOBER, 0.55); q.strokeStyle = f; for (const k of [-1, 1]) { q.lineWidth = Math.max(1.4, e * 0.05); q.beginPath(); q.moveTo(X + k * e * 0.46, y1); q.quadraticCurveTo(X + k * e * 0.1, y1 - h * 0.45, X + k * e * 0.03, y1 - h * 0.86); q.stroke(); } for (let i = 1; i < 8; i += 1) { const k = i / 8, b = e * (0.46 * (1 - k) * (1 - k) + 0.04); strich(q, f, 1, X - b, y1 - h * 0.86 * k, X + b, y1 - h * 0.86 * k); } kasten(q, f, X - e * 0.17, y1 - h * 0.6, e * 0.34, e * 0.1); strich(q, f, Math.max(1, e * 0.03), X, y1 - h * 0.84, X, y1 - h); }
    reihe(T.nah, 0.42, 0.7, T.nacht, 0);
    // Leuchtschriften ohne Schrift: nur Farben und Formen
    if (T.nacht > 0.5) for (let i = 0; i < 6; i += 1) { const X = W * (0.06 + i * 0.17 + z() * 0.05), y = y1 - hoch * (0.14 + z() * 0.2), f = [ZINNOBER, "#58c7b0", "#f2b33d", "#e06a9c"][i % 4]; kasten(q, klar(f, 0.25), X - 3, y - 3, e * 0.2 + 6, e * 0.56 + 6, 3); kasten(q, f, X, y, e * 0.2, e * 0.56, 2); for (let k = 0; k < 3; k += 1) kasten(q, klar("#fff4dc", 0.85), X + e * 0.05, y + e * (0.07 + k * 0.16), e * 0.1, e * 0.08, k % 2 ? e : 0); }
    // Fahrdraht
    strich(q, klar(TUSCHE, 0.7), 1, 0, y1 - hoch * 0.3, W, y1 - hoch * 0.27);
  }
  // Was man sieht, wenn kein Zug da steht: die Wand gegenüber mit Plakaten, Schotter und Schienen
  function malGeleise(q, T) {
    const { cssW: W, s } = view, y0 = zuBild(0, DACH + 0.5)[1], y1 = zuBild(0, 0)[1], wand = zuBild(0, -2.4)[1], z = mwuerfel(23), f = misch("#4a4f72", T.nah, 0.35);
    kasten(q, verlauf(q, 0, y0, 0, wand, misch(f, T.unten, 0.3), f), 0, y0, W, wand - y0); kasten(q, dunkler(f, 0.3), 0, y0 - s * 0.1, W, s * 0.14);
    for (let x = view.ox - s * 12.6, i = 0; x < W; x += s * 2.1, i += 1) { const h = (wand - y0) * 0.6, y = y0 + (wand - y0) * 0.2, P = [["#e9d9b6", ZINNOBER, INDIGO], ["#c9d8c9", INDIGO, "#f2b33d"], ["#e7b9a0", "#4c6a86", CREME]][((i % 3) + 3) % 3]; if (x < -s * 2) continue; kasten(q, dunkler(f, 0.4), x - 2, y - 2, s * 1.5 + 4, h + 4); kasten(q, P[0], x, y, s * 1.5, h); kreis(q, P[1], x + s * (0.5 + 0.4 * z()), y + h * 0.5, h * 0.3); kasten(q, P[2], x, y + h * 0.72, s * 1.5, h * 0.1); }
    kasten(q, verlauf(q, 0, wand, 0, y1, "#2a2840", "#3b3650"), 0, wand, W, y1 - wand); for (let i = 0; i < W / 3; i += 1) { kreis(q, z() < 0.5 ? "#4b465e" : "#23213a", z() * W, lerp(wand + 3, y1 - 3, z()), 1 + z() * s * 0.05, 1 + z() * s * 0.03); }
    for (const y of [-1.9, -0.85]) { const Y = zuBild(0, y)[1]; for (let x = view.ox % (s * 0.7); x < W; x += s * 0.7) kasten(q, "#241f30", x, Y - s * 0.05, s * 0.22, s * 0.2); kasten(q, "#8f8c9c", 0, Y, W, s * 0.07); kasten(q, "#d8d2c4", 0, Y, W, s * 0.025); }
  }
  // Der Perron: helle Platten, die Kante mit den gelben Noppen, Glanz vom Licht darüber
  function malPerron(q, T) {
    const { cssW: W, s } = view, y0 = zuBild(0, 0)[1], y1 = zuBild(0, K.UNTEN + 0.35)[1], ton1 = misch("#d9cdb8", T.boden, 0.55), B = misch(ton1, T.boden, 0.5), nacht = T.nacht > 0.8 ? 0.34 : T.nacht * 0.18;
    kasten(q, verlauf(q, 0, y0, 0, y1, heller(dunkler(B, nacht * 0.7), 0.14), dunkler(B, nacht), dunkler(B, nacht + 0.12)), 0, y0, W, y1 - y0);
    q.strokeStyle = klar(TUSCHE, 0.1); q.lineWidth = 1; q.beginPath(); for (let y = 1.6; y < K.UNTEN + 0.3; y += 0.95) { const Y = zuBild(0, y)[1]; q.moveTo(0, Y); q.lineTo(W, Y); } for (let i = -14; i <= 14; i += 1) { const x = i * 1.25; q.moveTo(view.ox + x * s * 0.985, zuBild(0, 0.95)[1]); q.lineTo(view.ox + x * s * 1.03, y1); } q.stroke();
    // Kante, weisse Linie, Noppenstreifen
    kasten(q, dunkler(B, 0.35 + nacht * 0.4), 0, y0, W, s * 0.13); kasten(q, heller(B, 0.5 - nacht * 0.6), 0, y0 + s * 0.13, W, s * 0.09);
    { const Y = zuBild(0, 0.62)[1], h = s * 0.3, f = misch("#e9b53b", T.boden, 0.22); kasten(q, dunkler(f, nacht * 0.7), 0, Y, W, h); q.fillStyle = klar(dunkler("#a97718", nacht * 0.5), 0.75); q.beginPath(); for (let x = view.ox % (s * 0.17); x < W; x += s * 0.17) for (const k of [0.28, 0.72]) { q.moveTo(x + s * 0.035, Y + h * k); q.arc(x, Y + h * k, s * 0.035, 0, TAU); } q.fill(); strich(q, klar(TUSCHE, 0.35), 1, 0, Y, W, Y); strich(q, klar(TUSCHE, 0.35), 1, 0, Y + h, W, Y + h); }
    if (T.was === "regen" || T.nacht > 0.8) { const z = mwuerfel(41); for (let i = 0; i < 9; i += 1) kreis(q, klar(T.was ? "#dfe8ea" : "#aebcf0", 0.1), W * z(), lerp(zuBild(0, 1.4)[1], y1, z()), s * (0.5 + z() * 1.2), s * (0.1 + z() * 0.16)); }
  }
  // Die Treppe unten: Von dort kommen alle, und dort stauen sie sich
  function malTreppe(q, T) {
    const { cssW: W, cssH: H, s } = view, y0 = zuBild(0, K.UNTEN + 0.35)[1], n = 6, h = Math.max(s * 0.34, (H - y0) / n), f = misch("#8d8aa0", T.boden, 0.3);
    for (let i = 0; i < n + 1; i += 1) { const y = y0 + i * h, d = 0.12 + i * 0.1 + T.nacht * 0.1; kasten(q, dunkler(f, Math.min(0.9, d)), 0, y, W, h + 1); kasten(q, dunkler("#e9b53b", Math.min(0.85, d)), 0, y, W, Math.max(1.5, s * 0.06)); kasten(q, klar(TUSCHE, 0.28), 0, y + h - s * 0.07, W, s * 0.07); }
    strich(q, klar(TUSCHE, 0.6), Math.max(1.2, s * 0.035), 0, y0, W, y0);
  }
  // Neben dem Spielfeld, nur wo Platz ist: Geländer, Säulen, Automat, Bank
  function malRaender(q, T) {
    const { s, b } = view; if (b < 5.3) return; const z = mwuerfel(77), P = (x, y) => zuBild(x, y), stahl = misch("#5b6a86", T.nah, 0.3), d = Math.max(1.3, s * 0.035);
    for (const k of [-1, 1]) {
      // Das Geländer, an dem das Feld endet
      for (let y = 0.95; y < K.UNTEN + 0.3; y += 0.82) { const [x, Y] = P(k * 5.25, y); kasten(q, stahl, x - s * 0.05, Y - s * 0.95, s * 0.1, s * 0.97, 2); strich(q, klar(TUSCHE, 0.7), d * 0.7, x - s * 0.05, Y - s * 0.95, x - s * 0.05, Y); } { const [x, y0] = P(k * 5.25, 0.95), y1 = P(0, K.UNTEN + 0.3)[1]; for (const h of [0.95, 0.5]) { strich(q, TUSCHE, s * 0.13, x, y0 - s * h, x, y1 - s * h); strich(q, heller(stahl, 0.25), s * 0.07, x, y0 - s * h, x, y1 - s * h); } }
      if (b < 6.6) continue;
      // Getränkeautomat und Bank, weiter aussen eine Säule
      { const [x, y] = P(k * (k < 0 ? 6.5 : 7), 1.6), w = s * 1.15, h = s * 1.9, f = k < 0 ? ZINNOBER : JADE; kreis(q, klar(TUSCHE, 0.25), x, y, w * 0.6, s * 0.12); kasten(q, TUSCHE, x - w / 2 - d, y - h - d, w + 2 * d, h + 2 * d, 4); kasten(q, misch(f, T.nah, T.nacht * 0.25), x - w / 2, y - h, w, h, 3); kasten(q, misch("#fff3cf", T.boden, 0.2), x - w * 0.4, y - h * 0.92, w * 0.8, h * 0.52, 2); for (let i = 0; i < 12; i += 1) kasten(q, [INDIGO, ZINNOBER, JADE, GOLD][Math.floor(z() * 4)], x - w * 0.35 + (i % 4) * w * 0.185, y - h * 0.87 + Math.floor(i / 4) * h * 0.16, w * 0.1, h * 0.115, 1.5); kasten(q, dunkler(f, 0.45), x - w * 0.3, y - h * 0.24, w * 0.6, h * 0.13, 2); }
      if (b > 7.6) { const [x, y] = P(k * 8.5, 2.9), w = s * 1.9; kreis(q, klar(TUSCHE, 0.2), x, y, w * 0.55, s * 0.14); kasten(q, dunkler("#9a6a42", 0.25), x - w / 2, y - s * 0.5, w, s * 0.2, 3); kasten(q, "#a9774b", x - w / 2, y - s * 0.56, w, s * 0.14, 3); kasten(q, "#a9774b", x - w / 2, y - s * 1, w, s * 0.16, 3); for (const e of [-0.4, 0.4]) kasten(q, TUSCHE, x + w * e - 2, y - s * 0.42, 4, s * 0.44); }
      for (let x = 9.8; x < b + 1; x += 4.6) { const [X, y] = P(k * x, 0.95), w = s * 0.55; kreis(q, klar(TUSCHE, 0.22), X, y, w * 0.9, s * 0.13); kasten(q, TUSCHE, X - w / 2 - d, -4, w + 2 * d, y + 4); kasten(q, verlauf(q, X - w / 2, 0, X + w / 2, 0, heller(stahl, 0.3), stahl, dunkler(stahl, 0.3)), X - w / 2, -4, w, y + 4 - d); kreis(q, CREME, X, y - s * 2.2, w * 0.38); kreis(q, ZINNOBER, X, y - s * 2.2, w * 0.25); }
    }
  }
  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  // Kommen viele auf einmal, steigen höchstens drei Zahlen übereinander auf; die älteren machen Platz.
  function zahl(text, x, y, farbe = "#fff", gr = 0.7, spaeter = 0) { if (!state.stumm && !state.demo) { for (let i = 0; i < 3; i += 1) for (const q of ZAHLEN) if (q.t < 0.3 && Math.abs(q.x - x) < 0.5 + gr * 0.7 && Math.abs(q.y - y) < 0.58) y = q.y - 0.6; let n = 0; for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { const q = ZAHLEN[i]; if (Math.abs(q.x - x) < 1.8 && q.t < 0.66 && (n += 1) > 2) q.t = Math.max(q.t, 0.66); } ZAHLEN.push({ text, x, y, farbe, gr, t: -spaeter }); if (ZAHLEN.length > 16) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function maleZahlen() {
    grund(); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { if (q.t < 0) continue; const [x, hoch] = zuBild(q.x, q.y - weich(q.t * 1.6) * 0.9), y = Math.max(hoch, view.oben + q.gr * view.s * 0.62), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Sprites: was oft vorkommt, liegt fertig in der richtigen Grösse bereit
  // ---------------------------------------------------------------------------
  // bx: halbe Breite, oben, unten: Platz um den Ankerpunkt, alles in Einheiten. male(q) malt in Einheiten.
  const SPRITE = new Map(), BASIS = { x: 0, y: 0, k: 1 };
  function sprite(key, bx, oben, unten, male) {
    let q = SPRITE.get(key); if (q) return q; const p = view.s * view.dpr, w = Math.ceil(2 * bx * p) + 2, h = Math.ceil((oben + unten) * p) + 2, x = bx * p + 1, y = oben * p + 1;
    // Gemalt wird auf einem Probeblatt und dann bis an die Farbe zugeschnitten: Leerer Rand kostet bei jedem Auflegen.
    if (!blatt) { blatt = leinwand(1, 1); blattQ = blatt.getContext("2d", { willReadFrequently: true }); } if (blatt.width < w || blatt.height < h) { blatt.width = Math.max(blatt.width, w); blatt.height = Math.max(blatt.height, h); }
    const m = blattQ; m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, blatt.width, blatt.height); m.save(); m.setTransform(p, 0, 0, p, x, y); m.lineCap = m.lineJoin = "round"; male(m); m.restore();
    const D = m.getImageData(0, 0, w, h).data; let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let i = 3, v = 0; v < h; v += 1) for (let u = 0; u < w; u += 1, i += 4) if (D[i]) { if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; y1 = v; } if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
    const c = leinwand(x1 - x0 + 1, y1 - y0 + 1); c.getContext("2d").drawImage(blatt, -x0, -y0); q = { c, x: x - x0, y: y - y0 }; SPRITE.set(key, q); return q;
  }
  let blatt = null, blattQ = null;
  const grund = () => { const d = view.dpr * BASIS.k; g.setTransform(d, 0, 0, d, BASIS.x, BASIS.y); };
  // Auflegen mit dem Ankerpunkt bei X, Y (CSS-Punkte), gestaucht und gedreht
  function lege(q, X, Y, sx = 1, sy = 1, rot = 0) { const k = BASIS.k, d = view.dpr * k, c = (rot ? Math.cos(rot) : 1) * k, n = rot ? Math.sin(rot) * k : 0;
    // Ungestaucht und gerade: Bildpunkt auf Bildpunkt, das ist viel schneller.
    if (k === 1 && Math.abs(sx - 1) < 0.024 && Math.abs(sy - 1) < 0.024 && Math.abs(rot) < 0.022) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(q.c, Math.round(X * d + BASIS.x - q.x), Math.round(Y * d + BASIS.y - q.y)); return; }
    g.setTransform(c * sx, n * sx, -n * sy, c * sy, X * d + BASIS.x, Y * d + BASIS.y); g.drawImage(q.c, -q.x, -q.y); }

  // ---------------------------------------------------------------------------
  // Der Zug
  // ---------------------------------------------------------------------------
  // Gemalt in zwei Lagen: hinten Rückwand, Bank und Boden, vorn die Seitenwand mit Fenstern; dazwischen
  // stehen die Leute. Die Türflügel kommen einzeln dazu. Jede Linie hat ihre Farbe.
  const WAND_H = 1.28, RAND = 2.6, LINIE = ["#4f9a80", "#dfa02f", "#4a7cc0", "#9a5fa8", "#3f8f9a", "#c98a3c"];
  const ZUG = new Map();
  const zugArt = (q) => `${q.nr}`;
  function zugBild(q) { const k = zugArt(q); let b = ZUG.get(k); if (b) return b; for (const a of ZUG.keys()) if (Number(a) < q.nr - 1) ZUG.delete(a); b = { hinten: malZugHinten(q), vorn: malZugVorn(q), tuer: malTuer(q) }; ZUG.set(k, b); return b; }
  const eil = (q) => q.nr > 3 && q.tueren.length === 1;
  function zugFlaeche(oben, unten) { const { s, vy, b, dpr } = view, w = (b + RAND) * 2 * s, h = (unten - oben) * s * vy, c = leinwand(w * dpr, h * dpr), q = c.getContext("2d"); q.setTransform(s * dpr, 0, 0, s * dpr, c.width / 2, -oben * s * vy * dpr); q.lineCap = q.lineJoin = "round"; c.ay = -oben * s * vy; return [c, q]; }
  function malZugHinten(Z) {
    const { vy, b } = view, [c, q] = zugFlaeche(DACH - 0.12, 0.05), L = b + RAND, F = LINIE[Z.nr % LINIE.length], yb = (K.TIEF - 0.42) * vy, yo = DACH * vy, z = mwuerfel(Z.nr + 3), T = TAG[tagJetzt().i], innen = "#efe3c8", d = 0.035;
    // Dachkante, Rückwand, Fenster mit dem Himmel draussen
    q.save(); rund(q, -L + 0.3, yo - 0.1, 2 * L - 0.6, 6, 0.5); q.clip();
    kasten(q, verlauf(q, 0, yo, 0, yb, "#fff6df", innen), -L, yo - 0.1, 2 * L, yb - yo + 0.1); kasten(q, heller(F, 0.15), -L, yo - 0.1, 2 * L, 0.16); kasten(q, TUSCHE, -L, yo + 0.06, 2 * L, d);
    for (let x = -Math.ceil(L / 1.9) * 1.9; x < L; x += 1.9) { const h = (yb - yo) * 0.5, y = yo + 0.24; kasten(q, TUSCHE, x + 0.12 - d, y - d, 1.66 + 2 * d, h + 2 * d, 0.14); q.save(); rund(q, x + 0.12, y, 1.66, h, 0.12); q.clip(); kasten(q, verlauf(q, 0, y, 0, y + h, T.mitte, T.unten), x, y, 2, h); let u = x; while (u < x + 2) { const w = 0.14 + z() * 0.3, hh = h * (0.2 + z() * 0.5); kasten(q, misch(T.nah, T.unten, 0.25), u, y + h - hh, w, hh); u += w; } q.restore(); }
    // Die Bank mit denen, die einen Platz ergattert haben
    kasten(q, dunkler(F, 0.34), -L, yb - 0.52, 2 * L, 0.3, 0.06); kasten(q, heller(dunkler(F, 0.1), 0.08), -L, yb - 0.26, 2 * L, 0.3, 0.05); kasten(q, TUSCHE, -L, yb + 0.03, 2 * L, 0.05);
    for (let x = -L + 0.6, i = 0; x < L; x += 0.66 + z() * 0.5, i += 1) if (z() < 0.72) malSitzend(q, x, yb - 0.16, Math.floor(z() * 97), z);
    // Boden, warm beschienen
    kasten(q, verlauf(q, 0, yb + 0.08, 0, 0.05, "#b9a68c", "#d9c6a3"), -L, yb + 0.08, 2 * L, -yb); for (let x = -L; x < L; x += 0.62) kasten(q, "rgba(60,40,50,.07)", x, yb + 0.08, 0.03, -yb);
    // Trennwände des Abteils; dahinter ist es ruhiger und dunkler
    for (const k of [-1, 1]) { const x = k * (Z.a + 0.04); q.fillStyle = "rgba(36,32,64,.46)"; q.fillRect(k < 0 ? -L : x, yo + 0.1, L - Z.a, 9); kasten(q, TUSCHE, x - 0.055, yo + 0.3, 0.11, -yo); kasten(q, "#d9dde0", x - 0.025, yo + 0.3, 0.05, -yo); }
    // Jede Tür hat ihren Wagen: dazwischen eine Wand mit Fenster
    for (const t of [...Z.tueren].sort((p, r) => p.x - r.x).slice(1)) { const x = t.l; kasten(q, TUSCHE, x - 0.12, yo + 0.1, 0.24, -yo + 0.2); kasten(q, verlauf(q, x - 0.085, 0, x + 0.085, 0, heller(F, 0.5), heller(F, 0.15)), x - 0.085, yo + 0.1, 0.17, -yo + 0.2); kasten(q, dunkler(F, 0.3), x - 0.085, -0.62, 0.17, 0.62); }
    q.restore(); q.strokeStyle = TUSCHE; q.lineWidth = 0.05; rund(q, -L + 0.3, yo - 0.1, 2 * L - 0.6, 6, 0.5); q.stroke(); return fest(c);
  }
  // Alles ausser der Dachkante und den runden Enden ist deckend: Dieser Teil liegt zusätzlich als Ebene ohne Durchsicht bereit.
  function fest(c) { const p = view.s * view.dpr, f = leinwand(c.width, c.height), q = f.getContext("2d", { alpha: false }); q.drawImage(c, 0, 0); c.fest = f; c.rx = Math.ceil(p * 1.1); c.ry = Math.ceil(p * 0.3); return c; }
  function malSitzend(q, x, y, n, z) {
    const f = MANTEL[n % MANTEL.length], r = 0.19; kasten(q, TUSCHE, x - 0.27, y - 0.42, 0.54, 0.5, 0.16); kasten(q, misch(f, "#efe3c8", 0.22), x - 0.24, y - 0.39, 0.48, 0.45, 0.14); kreis(q, TUSCHE, x, y - 0.56, r + 0.03, r + 0.05); kreis(q, HAUT[n % 3], x, y - 0.55, r, r + 0.02); q.fillStyle = HAAR[n % HAAR.length]; q.beginPath(); q.arc(x, y - 0.58, r + 0.015, Math.PI * 0.98, TAU + 0.05); q.fill();
    q.lineWidth = 0.025; q.strokeStyle = TUSCHE; q.beginPath(); q.moveTo(x - 0.11, y - 0.53); q.lineTo(x - 0.04, y - 0.53); q.moveTo(x + 0.04, y - 0.53); q.lineTo(x + 0.11, y - 0.53); q.stroke(); if (z() < 0.4) { kasten(q, TUSCHE, x - 0.2, y - 0.28, 0.4, 0.28); kasten(q, "#ece6d6", x - 0.18, y - 0.26, 0.36, 0.24); for (let i = 0; i < 3; i += 1) kasten(q, "#9a97a6", x - 0.15, y - 0.22 + i * 0.06, 0.28, 0.02); }
  }
  function malZugVorn(Z) {
    const { vy, b } = view, [c, q] = zugFlaeche(-WAND_H / vy - 0.25, 0.22), L = b + RAND, F = LINIE[Z.nr % LINIE.length], e = eil(Z), blech = e ? "#f7f1e2" : "#e6e1d6", h = WAND_H, d = 0.035, yf = 0.1;
    q.save(); rund(q, -L + 0.3, -h, 2 * L - 0.6, h + 1, e ? 0.55 : 0.28); q.clip();
    kasten(q, verlauf(q, 0, -h, 0, yf, heller(blech, 0.4), blech, dunkler(blech, 0.14)), -L, -h, 2 * L, h + yf + 0.2);
    // Streifen in der Farbe der Linie
    if (e) { kasten(q, INDIGO, -L, -0.5, 2 * L, 0.17); kasten(q, F, -L, -0.3, 2 * L, 0.07); } else { kasten(q, F, -L, -0.52, 2 * L, 0.3); kasten(q, heller(F, 0.35), -L, -0.18, 2 * L, 0.06); }
    kasten(q, klar(TUSCHE, 0.5), -L, yf - 0.03, 2 * L, 0.3);
    // Fenster: herausgeschnitten, damit man hineinsieht, mit einem Hauch Glas
    const loch = (x, w, y, hh, r) => { q.globalCompositeOperation = "destination-out"; rund(q, x, y, w, hh, r); q.fillStyle = "#000"; q.fill(); q.globalCompositeOperation = "source-over"; };
    const T = [...Z.tueren].sort((p, r) => p.x - r.x), kanten = [-L + 0.8, ...T.flatMap((t) => [t.x - t.b - 0.24, t.x + t.b + 0.24]), L - 0.8];
    for (let i = 0; i < kanten.length; i += 2) { const von = kanten[i], bis = kanten[i + 1], n = Math.max(1, Math.round((bis - von) / (e ? 1.15 : 2))), w = (bis - von) / n; if (bis - von < 0.5) continue; for (let k = 0; k < n; k += 1) { const x = von + k * w + 0.1, ww = w - 0.2, y = -h + 0.17, hh = e ? 0.42 : 0.5; kasten(q, TUSCHE, x - d, y - d, ww + 2 * d, hh + 2 * d, 0.16); loch(x, ww, y, hh, 0.13); q.save(); rund(q, x, y, ww, hh, 0.13); q.clip(); kasten(q, "rgba(190,226,222,.2)", x, y, ww, hh); q.fillStyle = "rgba(255,255,255,.3)"; for (const u of [0.12, 0.3]) { q.beginPath(); q.moveTo(x + ww * u + 0.2, y); q.lineTo(x + ww * u + 0.34, y); q.lineTo(x + ww * u + 0.08, y + hh); q.lineTo(x + ww * u - 0.06, y + hh); q.fill(); } q.restore(); } }
    q.restore(); q.strokeStyle = TUSCHE; q.lineWidth = 0.05; rund(q, -L + 0.3, -h, 2 * L - 0.6, h + 1, e ? 0.55 : 0.28); q.stroke();
    // Lichter: vorn weiss, hinten rot
    kreis(q, TUSCHE, L - 0.62, -0.36, 0.15); kreis(q, "#fff7dc", L - 0.62, -0.36, 0.11); kreis(q, TUSCHE, -L + 0.62, -0.36, 0.13); kreis(q, ZINNOBER, -L + 0.62, -0.36, 0.09);
    // Türöffnungen und Pfosten
    for (const t of T) { q.clearRect(t.x - t.b, -h - 0.2, 2 * t.b, h + 0.24); for (const k of [-1, 1]) { const x = t.x + k * (t.b + 0.09); kasten(q, TUSCHE, x - 0.09 - d, -h - 0.1, 0.18 + 2 * d, h + 0.18, 0.05); kasten(q, heller(blech, 0.5), x - 0.09, -h - 0.07, 0.18, h + 0.14, 0.04); } kasten(q, TUSCHE, t.x - t.b - 0.2, 0.02, 2 * t.b + 0.4, 0.09); kasten(q, "#c9c6c0", t.x - t.b - 0.18, 0.03, 2 * t.b + 0.36, 0.05); }
    return c;
  }
  // Ein Türflügel (links; rechts gespiegelt)
  function malTuer(Z) {
    const s = view.s * view.dpr, w = Z.tueren[0].b, c = leinwand(w * s, (WAND_H + 0.1) * s), q = c.getContext("2d"), F = LINIE[Z.nr % LINIE.length], e = eil(Z), h = WAND_H, f = e ? "#f2ead8" : heller(F, 0.42); q.setTransform(s, 0, 0, s, 0, h * s);
    kasten(q, TUSCHE, 0, -h, w, h + 0.1); kasten(q, verlauf(q, 0, -h, 0, 0, heller(f, 0.3), f, dunkler(f, 0.16)), 0, -h + 0.035, w - 0.045, h + 0.02); kasten(q, TUSCHE, w * 0.16, -h + 0.13, w * 0.66, 0.58, 0.12); q.globalCompositeOperation = "destination-out"; rund(q, w * 0.16 + 0.035, -h + 0.165, w * 0.66 - 0.07, 0.51, 0.09); q.fill(); q.globalCompositeOperation = "source-over"; kasten(q, "rgba(190,226,222,.24)", w * 0.16 + 0.03, -h + 0.16, w * 0.66 - 0.06, 0.52, 0.09);
    kasten(q, "#3a3448", w - 0.085, -h + 0.02, 0.085, h); return c;
  }
  // Wie weit der Zug noch weg ist (in Einheiten): er kommt von links, bremst und fährt nach rechts davon
  const zugWeg = () => 2 * view.b + RAND + 1;
  function versatz(S, f) {
    if (S.ph === "ein") { const u = clamp((S.tick + f - S.seit) / (S.bis - S.seit), 0, 1), r = 1 - u; return -zugWeg() * r * r * (1 + 0.25 * r) / 1.25; } return S.ph === "leer" ? null : 0;
  }
  const wegVersatz = (S, f) => { const u = clamp((S.weg.t + f) / K.ABFAHRT, 0, 1); return zugWeg() * 1.12 * u * u; };
  // Eine Lage des Zugs auflegen
  function legeZug(c, dx, dy = 0) {
    const d = view.dpr, k = BASIS.k, x = view.ox * d + dx * view.s * d - c.width / 2, y = (view.oy - c.ay + dy) * d; if (k !== 1) { const u = 1 / d; g.drawImage(c, x * u, y * u, c.width * u, c.height * u); return; }
    // Nur was zu sehen ist, Bildpunkt auf Bildpunkt
    const X = Math.round(x + BASIS.x), Y = Math.round(y + BASIS.y), a = Math.max(0, -X), b = Math.min(c.width, canvas.width - X), h = Math.min(c.height, canvas.height - Y); if (b <= a || h <= 0) return; g.setTransform(1, 0, 0, 1, 0, 0); const stueck = (q, u, v, w, z) => { if (w > 0 && z > 0) g.drawImage(q, u, v, w, z, X + u, Y + v, w, z); };
    if (c.fest) { const l = clamp(c.rx, a, b), r = clamp(c.width - c.rx, a, b); stueck(c, a, 0, b - a, c.ry); stueck(c, a, c.ry, l - a, h - c.ry); stueck(c.fest, l, c.ry, r - l, h - c.ry); stueck(c, r, c.ry, b - r, h - c.ry); } else stueck(c, a, 0, b - a, h); grund();
  }
  function maleTueren(Z, dx, dy) {
    const { s } = view, B = zugBild(Z), h = B.tuer.height / view.dpr;
    for (const t of Z.tueren) {
      const sicht = t.b - lerp(t.pw, t.w, lerpF), y = view.oy - WAND_H * s + dy, zitter = t.klemmt && !lauf().aus ? Math.sin(state.zeit * 90) * 0.02 : 0; if (sicht > 0.01) { const px = sicht * s * view.dpr, X = view.ox + (t.x - t.b + dx) * s, X2 = view.ox + (t.x + t.b + dx + zitter) * s; g.drawImage(B.tuer, B.tuer.width - px, 0, px, B.tuer.height, X + zitter * s, y, sicht * s, h); g.save(); g.translate(X2, y); g.scale(-1, 1); g.drawImage(B.tuer, B.tuer.width - px, 0, px, B.tuer.height, 0, 0, sicht * s, h); g.restore(); }
      malePfosten(t, dx, dy);
    }
  }
  // Die Lichtleiste in den Türpfosten: So lange steht die Tür noch offen. Schliesst sie, leuchtet der ganze Pfosten rot.
  let tuerRest = 1, tuerRot = false, lerpF = 0;
  function malePfosten(t, dx, dy) {
    const { s } = view, n = 7, h = WAND_H * 0.94; for (const k of [-1, 1]) { const x = view.ox + (t.x + dx + k * (t.b + 0.09)) * s; for (let i = 0; i < n; i += 1) { const an = tuerRot || i < tuerRest * n - 0.02; g.fillStyle = tuerRot ? ZINNOBER : an ? "#39b58c" : "#b9b3ab"; g.fillRect(x - s * 0.05, view.oy + dy - s * (0.06 + (i + 1) * h / n), s * 0.1, s * h / n * 0.72); } }
  }
  // Licht aus den offenen Türen auf dem Perron
  function maleTuerlicht(Z, nacht) { const { s, vy } = view; for (const t of Z.tueren) { const k = t.w / t.b; if (k < 0.05) continue; const [x, y] = zuBild(t.x, 0.04), w = t.w * s, l = s * vy * (2.1 + nacht), v = g.createLinearGradient(0, y, 0, y + l), a = (0.3 + 0.35 * nacht) * k; v.addColorStop(0, `rgba(255,236,176,${a})`); v.addColorStop(1, "rgba(255,226,160,0)"); g.fillStyle = v; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w * 1.7, y + l); g.lineTo(x - w * 1.7, y + l); g.fill(); } }
  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Eine Figur besteht aus Körper und Kopf (je ein Sprite) und zwei Füssen; gestaucht, geneigt und mit
  // nachwippendem Kopf. Alles in Einheiten, der Ankerpunkt liegt zwischen den Füssen.
  const MANTEL = ["#2f4276", "#4b4f63", "#5f7f8c", "#7a5b4a", "#35504f", "#6b5a86", "#8b8f86", "#3d3a56", "#a98d5f", "#49688f"];
  const HAUT = ["#f6dfbf", "#eccaa2", "#f9e6cc"], HAAR = ["#23202e", "#2c2530", "#3a2c2c", "#1d2030", "#6a6672", "#4a3630"];
  const FARBE = { raus: ZINNOBER, kind: "#3f6fae", tourist: "#d9e0d2", paar: "#7a4f78", schlaf: "#8a86a6", sumo: "#35508f" };
  const LINIE_D = 0.036;
  const tinte = (q, d = LINIE_D) => { q.strokeStyle = TUSCHE; q.lineWidth = d; q.stroke(); };
  // Rumpf: unten schmal, oben runde Schultern
  function rumpf(q, b, h, unten = 0.05) { q.beginPath(); q.moveTo(-b * 0.78, -unten); q.quadraticCurveTo(-b * 0.96, -h * 0.5, -b, -h * 0.76); q.quadraticCurveTo(-b * 0.96, -h * 0.98, -b * 0.42, -h); q.lineTo(b * 0.42, -h); q.quadraticCurveTo(b * 0.96, -h * 0.98, b, -h * 0.76); q.quadraticCurveTo(b * 0.96, -h * 0.5, b * 0.78, -unten); q.quadraticCurveTo(0, 0.02, -b * 0.78, -unten); q.closePath(); }
  function arm(q, f, k, b, h, hoch) {
    q.lineCap = "round"; const x0 = k * b * 0.86, y0 = -h * 0.8, x1 = hoch ? k * b * 1.02 : k * b * 0.98, y1 = hoch ? -h * 1.62 : -h * 0.3; q.strokeStyle = TUSCHE; q.lineWidth = 0.2; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.stroke(); q.strokeStyle = f; q.lineWidth = 0.135; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.stroke(); kreis(q, TUSCHE, x1, y1 + (hoch ? -0.05 : 0.05), 0.088); kreis(q, HAUT[0], x1, y1 + (hoch ? -0.05 : 0.05), 0.058);
  }
  // Der Körper: art, Farbe, von vorn oder hinten
  function malKoerper(q, art, f, vorn, n, platt) {
    const b = 0.41, h = 0.92, hell = heller(f, 0.2), dunkel = dunkler(f, 0.28);
    if (art === "sumo") { malSumo(q, f, vorn); return; }
    if (art === "raus") arm(q, f, -1, b, h, false);
    if (platt) for (const k of [-1, 1]) { q.lineCap = "round"; for (const [farbe, w] of [[TUSCHE, 0.2], [dunkel, 0.135]]) { q.strokeStyle = farbe; q.lineWidth = w; q.beginPath(); q.moveTo(k * b * 0.8, -h * 0.78); q.lineTo(k * 0.6, -h * 0.84); q.stroke(); } kreis(q, TUSCHE, k * 0.62, -h * 0.86, 0.088); kreis(q, HAUT[0], k * 0.62, -h * 0.86, 0.058); } else if (!vorn) { arm(q, dunkel, -1, b, h); arm(q, dunkel, 1, b, h); }
    rumpf(q, b, h); q.fillStyle = f; q.fill(); q.save(); q.clip(); kasten(q, dunkel, b * 0.4, -h, b, h + 0.1); kasten(q, hell, -b, -h * 0.98, b * 0.36, h); q.restore(); rumpf(q, b, h); tinte(q);
    q.lineWidth = 0.024; q.strokeStyle = TUSCHE;
    if (vorn) {
      // Hemd, Krawatte, Revers
      q.fillStyle = art === "kind" ? "#fbf3e0" : "#f7efdc"; q.beginPath(); q.moveTo(-0.16, -h); q.lineTo(0.16, -h); q.lineTo(0, -h * 0.5); q.closePath(); q.fill(); q.stroke(); q.fillStyle = [INDIGO, "#8c3f52", GOLD, "#3f7f70", "#5b5876"][n % 5]; if (art !== "tourist" && n % 3 !== 2) { q.beginPath(); q.moveTo(-0.045, -h * 0.93); q.lineTo(0.045, -h * 0.93); q.lineTo(0.05, -h * 0.58); q.lineTo(0, -h * 0.5); q.lineTo(-0.05, -h * 0.58); q.closePath(); q.fill(); }
      q.beginPath(); q.moveTo(0, -h * 0.5); q.lineTo(0, -0.05); q.stroke(); arm(q, hell, -1, b, h, false); if (art !== "raus") arm(q, dunkel, 1, b, h, false); else arm(q, f, 1, b, h, true);
      if (art !== "kind" && art !== "tourist" && n % 4 === 1) { kasten(q, TUSCHE, -0.25, -0.5, 0.5, 0.34, 0.06); kasten(q, "#7a4e33", -0.22, -0.47, 0.44, 0.28, 0.05); kasten(q, GOLD, -0.03, -0.42, 0.06, 0.06); }
    } else {
      q.beginPath(); q.moveTo(0, -h * 0.86); q.lineTo(0, -0.04); q.stroke(); q.beginPath(); q.moveTo(-0.17, -h * 0.97); q.quadraticCurveTo(0, -h * 0.8, 0.17, -h * 0.97); q.stroke();
      if (art !== "kind" && art !== "tourist" && n % 3 === 0) { kasten(q, TUSCHE, b * 0.52, -0.46, 0.4, 0.3, 0.05); kasten(q, "#7a4e33", b * 0.52 + 0.03, -0.43, 0.34, 0.24, 0.04); }
    }
    // Schulranzen und Rucksack
    if (art === "kind" && !vorn) { kasten(q, TUSCHE, -0.29, -0.84, 0.58, 0.56, 0.12); kasten(q, ["#b8493a", "#39588f", "#7b5334"][n % 3], -0.26, -0.81, 0.52, 0.5, 0.1); kasten(q, klar(TUSCHE, 0.35), -0.26, -0.56, 0.52, 0.03); kasten(q, GOLD, -0.04, -0.59, 0.08, 0.09); }
    if (art === "tourist" && !vorn) { kasten(q, TUSCHE, -0.3, -0.86, 0.6, 0.64, 0.16); kasten(q, "#4f8f7c", -0.27, -0.83, 0.54, 0.58, 0.14); kasten(q, "#3a6f60", -0.19, -0.52, 0.38, 0.22, 0.06); kasten(q, TUSCHE, -0.27, -0.9, 0.54, 0.13, 0.06); kasten(q, GOLD, -0.25, -0.885, 0.5, 0.1, 0.05); }
    if (art === "tourist" && vorn) { q.strokeStyle = "#3a6f60"; q.lineWidth = 0.07; q.beginPath(); q.moveTo(-0.24, -h * 0.97); q.lineTo(-0.27, -h * 0.42); q.moveTo(0.24, -h * 0.97); q.lineTo(0.27, -h * 0.42); q.stroke(); }
    if (art === "schlaf" && vorn) { q.fillStyle = "#8c3f52"; q.beginPath(); q.moveTo(-0.02, -h * 0.88); q.lineTo(0.08, -h * 0.86); q.lineTo(0.15, -h * 0.5); q.lineTo(0.07, -h * 0.46); q.closePath(); q.fill(); q.lineWidth = 0.022; q.strokeStyle = TUSCHE; q.stroke(); }
  }
  // Der Ringer: breit, gelassen, im Yukata mit Wellenmuster
  function malSumo(q, f, vorn) {
    const b = 0.78, h = 1.16; arm(q, heller(f, 0.1), -1, b * 1.04, h * 0.98); arm(q, dunkler(f, 0.2), 1, b * 1.04, h * 0.98); rumpf(q, b, h, 0.04); q.fillStyle = f; q.fill(); q.save(); q.clip(); q.strokeStyle = klar("#f4e7cd", 0.6); q.lineWidth = 0.028; for (let y = -h + 0.1, r = 0; y < 0.1; y += 0.15, r += 1) for (let x = -1 + (r % 2) * 0.15; x < 1; x += 0.3) for (const k of [0.15, 0.085]) { q.beginPath(); q.arc(x, y, k, Math.PI, TAU); q.stroke(); } kasten(q, klar(TUSCHE, 0.26), b * 0.42, -h, b, h + 0.1); kasten(q, TUSCHE, -b - 0.1, -0.62, 2 * b + 0.2, 0.2); kasten(q, GOLD, -b - 0.1, -0.6, 2 * b + 0.2, 0.16); if (!vorn) { kasten(q, TUSCHE, -0.2, -0.68, 0.4, 0.3, 0.05); kasten(q, GOLD, -0.17, -0.65, 0.34, 0.24, 0.04); } q.restore(); rumpf(q, b, h, 0.04); tinte(q, 0.042);
    if (vorn) { q.fillStyle = HAUT[1]; q.beginPath(); q.moveTo(-0.3, -h * 0.995); q.lineTo(0.3, -h * 0.995); q.lineTo(0.02, -h * 0.58); q.closePath(); q.fill(); tinte(q, 0.03); }
  }
  // Frisuren der Frauen: 0 offen bis auf die Schultern, 1 Bob, 2 Pferdeschwanz, 3 Dutt; −1: kurzes Haar. Unter einem Hut nur die ersten zwei.
  const HAAR_F = ["#2a2331", "#4b3029", "#232433", "#6b4630", "#33262c", "#77727e"];
  function frisur(art, n) { if (art === "sumo" || (art === "paar" ? n % 2 !== 1 : n % 5 > 1)) return -1; return art === "kind" || art === "tourist" ? (n % 5 + Math.floor(n / 5)) % 2 : (n % 5 + 2 * Math.floor(n / 5)) % 4; }
  const straehne = (q, b, ...p) => { q.strokeStyle = klar("#fff4dc", 0.24); q.lineWidth = b; q.lineCap = "round"; q.beginPath(); q.moveTo(p[0], p[1]); q.quadraticCurveTo(p[2], p[3], p[4], p[5]); q.stroke(); };
  // Was hinter Gesicht und Hals liegt: links und rechts eine Strähne, in der Mitte bleiben Kinn und Kragen frei
  function haarHinten(q, stil, r, ry, haar, X, n) {
    const d = 0.03, v = -X * 0.25; q.lineJoin = "round";
    if (stil < 2) for (const k of [-1, 1]) {
      q.beginPath(); q.moveTo(v + k * r * 0.4, -ry); q.quadraticCurveTo(v + k * r * 1.26, -ry * 0.9, v + k * r * 1.2, r * 0.25);
      if (stil === 0) { q.quadraticCurveTo(v + k * r * 1.16, r * 0.8, v + k * r * 1.3, r * 1.5); q.quadraticCurveTo(v + k * r * 1.02, r * 1.74, v + k * r * 0.8, r * 1.5); q.quadraticCurveTo(v + k * r * 0.94, r * 0.9, v + k * r * 0.6, r * 0.5); }
      else { q.quadraticCurveTo(v + k * r * 1.24, r * 0.6, v + k * r * 1.2, r * 0.84); q.quadraticCurveTo(v + k * r * 1, r * 0.98, v + k * r * 0.82, r * 0.86); q.quadraticCurveTo(v + k * r * 0.86, r * 0.6, v + k * r * 0.6, r * 0.3); }
      q.closePath(); q.fillStyle = k > 0 ? dunkler(haar, 0.2) : haar; q.fill(); tinte(q, d); if (!stil) straehne(q, 0.018, v + k * r * 1.1, r * 0.5, v + k * r * 1.04, r, v + k * r * 1.12, r * 1.42);
    }
    else if (stil === 2) { const k = n % 4 < 2 ? 1 : -1; q.beginPath(); q.moveTo(k * r * 0.5, -ry * 0.96); q.quadraticCurveTo(k * r * 1.5, -ry * 1.3, k * r * 1.56, -r * 0.1); q.quadraticCurveTo(k * r * 1.62, r * 0.7, k * r * 1.28, r * 1.16); q.quadraticCurveTo(k * r * 1.2, r * 0.4, k * r * 1.1, -r * 0.1); q.quadraticCurveTo(k * r * 1, -r * 0.5, k * r * 0.6, -ry * 0.5); q.closePath(); q.fillStyle = haar; q.fill(); tinte(q, d); straehne(q, 0.018, k * r * 1.16, -ry * 0.72, k * r * 1.42, -r * 0.2, k * r * 1.38, r * 0.6); }
    else { q.beginPath(); q.ellipse(-X * 0.5, -ry * 1.3, r * 0.5, r * 0.42, 0, 0, TAU); q.fillStyle = heller(haar, 0.06); q.fill(); tinte(q, d); q.strokeStyle = klar("#fff4dc", 0.24); q.lineWidth = 0.018; q.beginPath(); q.arc(-X * 0.5, -ry * 1.28, r * 0.26, Math.PI * 0.9, Math.PI * 1.75); q.stroke(); kasten(q, [ZINNOBER, GOLD, JADE][n % 3], -X * 0.5 - r * 0.32, -ry * 1.1, r * 0.64, 0.045, 0.02); }
  }
  // Stirnhaar: offen mit Mittelscheitel, Bob mit geradem Pony, zusammengebunden glatt nach hinten
  function haarVorn(q, stil, r, ry, haar, X) {
    const t = X * 1.1 + (stil === 2 ? r * 0.3 : stil === 3 ? -r * 0.34 : 0); q.fillStyle = haar; q.beginPath(); q.moveTo(-r * 1.04, r * (stil < 2 ? 0.34 : 0.02)); q.quadraticCurveTo(-r * 1.14, -ry * 1.16, 0, -ry * 1.12); q.quadraticCurveTo(r * 1.14, -ry * 1.16, r * 1.04, r * (stil < 2 ? 0.34 : 0.02));
    if (stil === 1) { q.quadraticCurveTo(r * 0.84, r * 0.1, r * 0.82, -ry * 0.26); q.quadraticCurveTo(0, -ry * 0.38, -r * 0.82, -ry * 0.26); q.quadraticCurveTo(-r * 0.84, r * 0.1, -r * 1.04, r * 0.34); }
    else { const u = stil ? 0.3 : 0.1; q.quadraticCurveTo(r * 0.94, -ry * u, t, -ry * 0.8); q.quadraticCurveTo(-r * 0.94, -ry * u, -r * 1.04, r * (stil ? 0.02 : 0.34)); }
    q.closePath(); q.fill(); tinte(q, 0.024);
    if (stil === 1) for (const x of [-0.42, 0.05, 0.5]) straehne(q, 0.016, r * x, -ry * 0.9, r * x * 1.15, -ry * 0.7, r * x * 1.2, -ry * 0.42); else for (const k of [-1, 1]) straehne(q, 0.018, t + k * r * 0.12, -ry * 0.96, t + k * r * 0.56, -ry * 0.84, k * r * 0.86, -ry * 0.4);
  }
  // Von hinten
  function haarRuecken(q, stil, r, ry, haar, n) {
    const d = 0.03; q.fillStyle = haar;
    if (stil === 0) { q.beginPath(); q.moveTo(0, -ry * 1.1); q.bezierCurveTo(r * 1.3, -ry * 1.1, r * 1.16, r * 0.3, r * 1.26, r * 1.4); q.quadraticCurveTo(r * 0.7, r * 1.66, r * 0.34, r * 1.5); q.quadraticCurveTo(0, r * 1.72, -r * 0.4, r * 1.5); q.quadraticCurveTo(-r * 0.8, r * 1.64, -r * 1.26, r * 1.4); q.bezierCurveTo(-r * 1.16, r * 0.3, -r * 1.3, -ry * 1.1, 0, -ry * 1.1); q.fill(); tinte(q, d); for (const k of [-0.7, -0.05, 0.6]) straehne(q, 0.02, r * k * 0.7, -r * 0.5, r * k, r * 0.3, r * k * 1.1, r * 1.25); return; }
    if (stil === 1) { q.beginPath(); q.moveTo(0, -ry * 1.1); q.bezierCurveTo(r * 1.34, -ry * 1.1, r * 1.1, r * 0.2, r * 1.22, r * 0.8); q.quadraticCurveTo(0, r * 1.06, -r * 1.22, r * 0.8); q.bezierCurveTo(-r * 1.1, r * 0.2, -r * 1.34, -ry * 1.1, 0, -ry * 1.1); q.fill(); tinte(q, d); for (const k of [-0.6, 0.1, 0.7]) straehne(q, 0.02, r * k * 0.7, -r * 0.6, r * k, r * 0.1, r * k * 1.12, r * 0.68); return; }
    q.beginPath(); q.ellipse(0, -r * 0.08, r * 1.03, ry * 1, 0, 0, TAU); q.fill(); tinte(q, d);
    if (stil === 2) { q.beginPath(); q.moveTo(-r * 0.2, -r * 0.5); q.quadraticCurveTo(-r * 0.66, r * 0.5, -r * 0.1, r * 1.62); q.quadraticCurveTo(r * 0.72, r * 0.9, r * 0.2, -r * 0.5); q.closePath(); q.fillStyle = heller(haar, 0.08); q.fill(); tinte(q, d); straehne(q, 0.02, -r * 0.02, -r * 0.2, -r * 0.24, r * 0.5, 0, r * 1.2); kasten(q, [ZINNOBER, GOLD, JADE][n % 3], -r * 0.26, -r * 0.62, r * 0.52, 0.055, 0.02); }
    else { kreis(q, TUSCHE, 0, -r * 0.62, r * 0.56, r * 0.5); kreis(q, heller(haar, 0.1), 0, -r * 0.64, r * 0.47, r * 0.41); q.strokeStyle = klar("#fff4dc", 0.26); q.lineWidth = 0.02; q.beginPath(); q.arc(0, -r * 0.62, r * 0.26, Math.PI * 0.8, Math.PI * 1.8); q.stroke(); }
  }
  // Der Kopf; der Ankerpunkt ist seine Mitte. blick: −1, 0, 1 nach links, geradeaus, rechts; 2 von hinten
  function malKopf(q, art, n, blick, miene) {
    const r = art === "sumo" ? 0.3 : 0.25, ry = r * 1.1, haut = HAUT[n % 3], haar = art === "sumo" ? "#1f1c28" : frisur(art, n) >= 0 ? HAAR_F[(n * 7 + (n >> 2)) % HAAR_F.length] : HAAR[(n * 3 + 1) % HAAR.length], stil = frisur(art, n), frau = stil >= 0, d = 0.033, X = blick === 2 ? 0 : blick * r * 0.26;
    if (frau && blick !== 2) haarHinten(q, stil, r, ry, haar, X, n);
    // Ohren
    if (!frau || stil > 1) for (const k of [-1, 1]) { kreis(q, TUSCHE, k * r * 0.98 - X * 0.5, r * 0.12, r * 0.24, r * 0.3); kreis(q, dunkler(haut, 0.1), k * r * 0.98 - X * 0.5, r * 0.12, r * 0.15, r * 0.2); }
    q.beginPath(); q.ellipse(0, 0, r, ry, 0, 0, TAU); q.fillStyle = haut; q.fill(); if (blick !== 2) { q.save(); q.clip(); kasten(q, dunkler(haut, 0.12), r * 0.56 - X, -ry, r, 2 * ry); q.restore(); } q.beginPath(); q.ellipse(0, 0, r, ry, 0, 0, TAU); tinte(q, d);
    q.fillStyle = haar;
    if (frau) { if (blick === 2) haarRuecken(q, stil, r, ry, haar, n); else { haarVorn(q, stil, r, ry, haar, X); malMiene(q, r, X, miene, n, art); } }
    else if (blick === 2) { q.beginPath(); q.ellipse(0, -r * 0.1, r * 1.02, ry * 0.98, 0, 0, TAU); q.fill(); { q.strokeStyle = klar("#fff4dc", 0.16); q.lineWidth = 0.02; q.beginPath(); q.arc(0, -r * 0.3, r * 0.6, Math.PI * 1.1, Math.PI * 1.7); q.stroke(); } }
    else {
      // Stirnhaar, je nach Kopf gescheitelt, gerade oder licht
      q.beginPath(); const w = n % 4; q.moveTo(-r * 1.03, r * 0.05); q.quadraticCurveTo(-r * 1.1, -ry * 1.12, 0, -ry * 1.1); q.quadraticCurveTo(r * 1.1, -ry * 1.12, r * 1.03, r * 0.05);
      if (w === 0) { q.quadraticCurveTo(r * 0.85, -ry * 0.4, X + r * 0.3, -ry * 0.52); q.quadraticCurveTo(X - r * 0.5, -ry * 0.44, -r * 0.84, -ry * 0.08); } else if (w === 1) { q.lineTo(r * 0.84, -ry * 0.34); q.lineTo(-r * 0.84, -ry * 0.34); } else if (w === 2) { q.quadraticCurveTo(r * 0.8, -ry * 0.3, X + r * 0.5, -ry * 0.6); q.quadraticCurveTo(X, -ry * 0.74, X - r * 0.5, -ry * 0.6); q.quadraticCurveTo(-r * 0.8, -ry * 0.3, -r * 0.9, -ry * 0.06); } else { q.quadraticCurveTo(r * 0.7, -ry * 0.2, X - r * 0.1, -ry * 0.6); q.quadraticCurveTo(X - r * 0.6, -ry * 0.3, -r * 0.9, -ry * 0.05); } q.closePath(); q.fill();
      malMiene(q, r, X, miene, n, art);
    }
    if (blick !== 2 && n % 7 === 3 && art !== "kind" && art !== "sumo") { q.strokeStyle = TUSCHE; q.lineWidth = 0.022; for (const k of [-1, 1]) { q.beginPath(); q.ellipse(X + k * r * 0.42, r * 0.02, r * 0.3, r * 0.24, 0, 0, TAU); q.stroke(); } q.beginPath(); q.moveTo(X - r * 0.12, 0); q.lineTo(X + r * 0.12, 0); q.stroke(); }
    if (art === "sumo") { q.fillStyle = haar; q.beginPath(); q.ellipse(0, -ry * 1.14, r * 0.3, r * 0.26, 0, 0, TAU); q.fill(); tinte(q, 0.02); kasten(q, "#f4e7cd", -r * 0.16, -ry * 1.02, r * 0.32, 0.03); }
    if (art === "kind") { // die gelbe Schulmütze
      const f = "#f2c230"; q.fillStyle = f; q.beginPath(); q.moveTo(-r * 1.08, -ry * 0.28); q.quadraticCurveTo(-r * 1.02, -ry * 1.42, 0, -ry * 1.4); q.quadraticCurveTo(r * 1.02, -ry * 1.42, r * 1.08, -ry * 0.28); q.closePath(); q.fill(); tinte(q, d); q.beginPath(); q.ellipse(blick === 2 ? 0 : X, -ry * 0.3, r * 1.36, r * 0.27, 0, 0, TAU); q.fillStyle = blick === 2 ? dunkler(f, 0.12) : heller(f, 0.15); q.fill(); tinte(q, d); }
    if (art === "tourist") { const f = "#e8dcc0"; q.fillStyle = f; q.beginPath(); q.ellipse(0, -ry * 0.42, r * 1.62, r * 0.42, 0, 0, TAU); q.fill(); tinte(q, d); q.beginPath(); q.moveTo(-r * 0.9, -ry * 0.48); q.quadraticCurveTo(-r * 0.8, -ry * 1.36, 0, -ry * 1.34); q.quadraticCurveTo(r * 0.8, -ry * 1.36, r * 0.9, -ry * 0.48); q.quadraticCurveTo(0, -ry * 0.24, -r * 0.9, -ry * 0.48); q.fillStyle = heller(f, 0.3); q.fill(); tinte(q, d); q.strokeStyle = "#b85c3c"; q.lineWidth = 0.055; q.beginPath(); q.moveTo(-r * 0.85, -ry * 0.6); q.quadraticCurveTo(0, -ry * 0.38, r * 0.85, -ry * 0.6); q.stroke(); }
  }
  // Mienen: wenige Striche. ruhig, eng (gedrückt), schreck, schlaf, platt (an der Scheibe)
  function malMiene(q, r, X, miene, n, art) {
    q.strokeStyle = q.fillStyle = TUSCHE; q.lineWidth = 0.03; q.lineCap = "round"; const ax = r * 0.42, ay = r * 0.04, auge = (k, f) => { q.save(); q.translate(X + k * ax, ay); f(k); q.restore(); };
    if (miene === "eng") { for (const k of [-1, 1]) auge(k, () => { q.beginPath(); q.moveTo(-k * 0.055, -0.045); q.lineTo(k * 0.035, 0); q.lineTo(-k * 0.055, 0.045); q.stroke(); }); q.beginPath(); q.moveTo(X - 0.08, r * 0.56); q.quadraticCurveTo(X - 0.04, r * 0.44, X, r * 0.56); q.quadraticCurveTo(X + 0.04, r * 0.68, X + 0.08, r * 0.54); q.stroke(); for (const k of [-1, 1]) kreis(q, "rgba(216,90,60,.4)", X + k * r * 0.62, r * 0.38, 0.055, 0.035); }
    else if (miene === "schreck") { for (const k of [-1, 1]) auge(k, () => { kreis(q, "#fffaf0", 0, 0, 0.062, 0.07); q.beginPath(); q.ellipse(0, 0, 0.062, 0.07, 0, 0, TAU); q.lineWidth = 0.022; q.stroke(); kreis(q, TUSCHE, 0, 0.005, 0.022); }); kreis(q, "#7a2f2a", X, r * 0.58, 0.05, 0.065); q.beginPath(); q.ellipse(X, r * 0.58, 0.05, 0.065, 0, 0, TAU); q.stroke(); }
    else if (miene === "schlaf") { for (const k of [-1, 1]) auge(k, () => { q.beginPath(); q.arc(0, -0.025, 0.055, 0.25, Math.PI - 0.25); q.stroke(); }); kreis(q, TUSCHE, X + 0.02, r * 0.56, 0.03, 0.035); }
    else {
      // Stoisch: schwere Lider, kleiner Mund, ein Strich für die Nase
      const zu = n % 3 === 0; for (const k of [-1, 1]) auge(k, () => { q.beginPath(); q.moveTo(-0.06, -0.015); q.quadraticCurveTo(0, -0.05, 0.06, -0.01); q.stroke(); if (!zu) kreis(q, TUSCHE, X * 0.12, 0.008, 0.024, 0.028); q.lineWidth = 0.022; q.beginPath(); q.moveTo(-0.055, -0.12 + k * 0.006 * (n % 4)); q.lineTo(0.055, -0.12 - k * 0.006 * (n % 4)); q.stroke(); q.lineWidth = 0.03; });
      q.lineWidth = 0.02; q.beginPath(); q.moveTo(X + 0.005, r * 0.16); q.lineTo(X + 0.03, r * 0.34); q.lineTo(X, r * 0.36); q.stroke(); q.lineWidth = 0.028; q.beginPath(); q.moveTo(X - 0.045, r * 0.6); q.lineTo(X + 0.045, r * 0.6 + (n % 2 ? 0.012 : -0.008)); q.stroke(); if (art !== "kind" && n % 9 === 4 && frisur(art, n) < 0) { q.lineWidth = 0.05; q.beginPath(); q.moveTo(X - 0.07, r * 0.48); q.lineTo(X + 0.07, r * 0.48); q.stroke(); }
    }
  }
  function malKoffer(q, n) { const f = ["#e08a3a", "#3f8f86", "#b9566b"][n % 3], b = 0.3, h = 0.78; kasten(q, TUSCHE, -0.17, -h - 0.2, 0.34, 0.24, 0.06); kasten(q, "#00000000", 0, 0, 0, 0); q.clearRect(-0.12, -h - 0.15, 0.24, 0.14); kreis(q, TUSCHE, -0.2, 0, 0.06); kreis(q, TUSCHE, 0.2, 0, 0.06); kasten(q, TUSCHE, -b - 0.035, -h - 0.035, 2 * b + 0.07, h + 0.02, 0.13); kasten(q, verlauf(q, -b, 0, b, 0, heller(f, 0.25), f, dunkler(f, 0.22)), -b, -h, 2 * b, h - 0.05, 0.1); for (const x of [-0.13, 0, 0.13]) kasten(q, klar(TUSCHE, 0.3), x - 0.014, -h + 0.08, 0.028, h - 0.2); kasten(q, "#f4e7cd", -0.16, -0.5, 0.2, 0.14, 0.02); kasten(q, ZINNOBER, -0.13, -0.47, 0.07, 0.07); }

  // Was vom Zustand ins Bild kommt: weich nachgeführt, je Person
  const BILD = new WeakMap(); const mensch = (p) => { let b = BILD.get(p); if (!b) { b = { qx: 0, qy: 0, druck: 0, lx: 0, kx: 0, ky: 0, platt: 0, gang: Math.random() * 6, vorn: p.im ? 1 : 0, blick: 0, wende: Math.random() * 3, schreck: 0, dx: 0, dy: 0, tx: 0, hand: 0, neu: true }; BILD.set(p, b); } return b; };
  const aussehen = (p) => p.look ?? p.id;
  function menschTakt(S, p, dt) {
    const b = mensch(p), k = 1 - Math.exp(-dt * 16), vx = (p.x - p.px) / kern.DT, vy = (p.y - p.py) / kern.DT, v = Math.hypot(vx, vy), geschoben = S.tick - p.hand < 14;
    b.qx += (clamp(p.sx * 5, 0, 1) - b.qx) * k; b.qy += (clamp(p.sy * 5, 0, 1) - b.qy) * k; b.druck += (clamp((p.sx + p.sy) * 4, 0, 1) - b.druck) * (1 - Math.exp(-dt * 9)); b.lx += (clamp(vx * 0.05, -0.3, 0.3) - b.lx) * k;
    b.kx += (clamp(-vx * 0.035, -0.14, 0.14) - b.kx) * (1 - Math.exp(-dt * 11)); b.gang += v * dt * 5.2; b.geht = v; b.schreck = Math.max(0, b.schreck - dt); b.dx *= Math.exp(-dt * 7); b.dy *= Math.exp(-dt * 7);
    // Wer geschoben wird, dreht sich um und geht rückwärts hinein – so macht man das.
    const vorn = p.im || geschoben || p.will === "raus" || p.will === "weg" ? 1 : (S.ph === "ein" || S.ph === "offen" || S.ph === "auf" || v > 0.5) ? 0 : aussehen(p) % 5 < 2 ? 1 : 0; if (geschoben) b.hand = 0.5; else b.hand = Math.max(0, b.hand - dt); if (vorn !== b.vorn && (vorn || b.hand <= 0)) b.vorn = vorn;
    b.wende -= dt; if (b.wende < 0) { b.wende = 0.8 + Math.random() * 2.6; b.blick = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1; } if (p.will === "weg") b.blick = vx < 0 ? -1 : 1; else if (b.hand > 0) b.blick = 0;
  }
  const kleid = (p) => (p.will === "raus" || p.will === "weg" ? "raus" : p.art);
  // x, y: Füsse in CSS-Punkten
  function maleMensch(S, p, x, y, tief) {
    const s = view.s, n = aussehen(p), b = mensch(p);
    if (p.art === "koffer") { const q = sprite(`koffer${n % 3}`, 0.45, 1.1, 0.15, (m) => malKoffer(m, n)), o = p.an; if (o) { const ox = view.ox + lerp(o.px, o.x, lerpF) * s + tief * s, oy = view.oy + lerp(o.py, o.y, lerpF) * s * view.vy; g.strokeStyle = TUSCHE; g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(x, y - s * 0.95); g.lineTo(ox + Math.sign(x - ox) * s * 0.34, oy - s * 0.34); g.stroke(); } lege(q, x, y, 1 - b.qx * 0.16, 1 - b.qy * 0.1, b.lx * 0.5); grund(); return; }
    const klebt = S.tick - p.platt < 34 && !p.im ? clamp((34 - S.tick + p.platt) / 16, 0, 1) : 0, art = kleid(p), kl = p.art === "kind" ? 0.76 : 1, f = FARBE[art] || MANTEL[n % MANTEL.length], vorn = klebt ? 0 : b.vorn || (b.hand > 0 ? 1 : 0), m = art === "normal" || art === "raus" ? n % 20 : n % 6;
    const q = sprite(`${art}-${klebt ? "p" : vorn ? "v" : "h"}-${m}-${kl}`, (art === "sumo" ? 0.98 : klebt ? 0.74 : 0.64) * kl, (art === "raus" ? 1.66 : art === "sumo" ? 1.2 : 0.97) * kl, 0.06, (c) => { c.scale(kl, kl); malKoerper(c, art, f, Boolean(vorn), m, Boolean(klebt)); });
    const miene = b.schreck > 0 ? "schreck" : p.art === "schlaf" ? "schlaf" : b.druck > 0.42 || (b.hand > 0.3 && b.druck > 0.12) ? "eng" : "ruhig", kn = n % 30, blick = vorn ? b.blick : 2;
    const kopf = sprite(`k-${p.art}-${kn}-${blick}-${vorn ? miene : ""}`, 0.48 * kl, 0.54 * kl, 0.52 * kl, (c) => { c.scale(kl, kl); malKopf(c, p.art, kn, blick, miene); });
    // gestaucht, wo es eng ist, und dafür höher
    if (klebt && b.platt > 0.02) b.platt *= 0.86; else b.platt = 0;
    // Ganz kleine Regungen sieht man nicht, sie kosten aber: Erst ab einer Schwelle wird gestaucht und geneigt.
    const eng = Math.max(0, b.qx - 0.07) * 1.075, flach = Math.max(0, b.qy - 0.07) * 1.075, neig = Math.sign(b.lx) * Math.max(0, Math.abs(b.lx) - 0.02) * 1.07;
    const sx = 1 - eng * 0.2 + flach * 0.05 + klebt * 0.1 + b.platt * 0.25, sy = 1 + eng * 0.07 - flach * 0.1 - klebt * 0.05 - b.platt * 0.16, hub = b.geht > 0.4 ? Math.abs(Math.sin(b.gang)) * 0.035 * s : 0, h = (p.art === "sumo" ? 1.36 : 1.13) * s * sy * kl, nick = p.art === "schlaf" ? 0.16 + 0.08 * Math.sin(state.zeit * 1.7 + n) : 0;
    // Füsse
    { const fuss = sprite(`fuss${kl}`, 0.12, 0.1, 0.1, (c) => kreis(c, TUSCHE, 0, 0, 0.1 * kl, 0.069 * kl)), br = s * (p.art === "sumo" ? 0.3 : 0.15) * kl, t = b.geht > 0.4 ? Math.sin(b.gang) * s * 0.07 : 0; lege(fuss, x - br, y + t); lege(fuss, x + br, y - t); }
    lege(q, x, y - hub, sx, sy, neig); const lx = Math.sin(neig) * h; lege(kopf, x + lx + b.kx * s + nick * s * 0.5, y - hub - h + nick * s * 0.3, 1 - eng * 0.1, 1 + eng * 0.05, neig * 0.6 + nick * 1.4); grund();
  }
  // Der gemeinsame Schal der Verliebten: straff, wenn sie auseinandergezogen werden
  function maleSchal(p, q, tief) {
    const s = view.s, P = (o) => { const b = mensch(o); return [view.ox + (lerp(o.px, o.x, lerpF) + b.dx + tief) * s + b.kx * s * 0.4, view.oy + (lerp(o.py, o.y, lerpF) + b.dy) * s * view.vy - s * 0.88]; }, [x0, y0] = P(p), [x1, y1] = P(q), d = Math.hypot(x1 - x0, y1 - y0), lose = Math.max(0, 1.05 * s - d) * 0.55, quer = Math.max(0, 1 - Math.abs(x1 - x0) / (0.6 * s)) * s * 0.3;
    for (const [f, w] of [[TUSCHE, 0.19], ["#e27a93", 0.125]]) { g.strokeStyle = f; g.lineWidth = s * w; g.lineCap = "round"; g.beginPath(); g.moveTo(x0 - s * 0.14, y0); g.lineTo(x0 + s * 0.14, y0); g.moveTo(x1 - s * 0.14, y1); g.lineTo(x1 + s * 0.14, y1); g.moveTo(x0, y0 + s * 0.03); g.quadraticCurveTo((x0 + x1) / 2 + quer, (y0 + y1) / 2 + lose, x1, y1 + s * 0.03); g.stroke(); } g.lineCap = "butt";
  }

  // ---------------------------------------------------------------------------
  // Der Beamte mit den weissen Handschuhen: von hinten, die Arme nach vorn
  // ---------------------------------------------------------------------------
  function malBeamter(q) {
    const b = 0.44, h = 0.98, f = "#2b3a6e"; rumpf(q, b, h); q.fillStyle = f; q.fill(); q.save(); q.clip(); kasten(q, dunkler(f, 0.3), b * 0.38, -h, b, h + 0.1); kasten(q, heller(f, 0.16), -b, -h, b * 0.34, h); kasten(q, TUSCHE, -b, -0.46, 2 * b, 0.1); kasten(q, "#e9e2d0", -b, -0.445, 2 * b, 0.06); q.restore(); rumpf(q, b, h); tinte(q, 0.042); q.lineWidth = 0.025; q.beginPath(); q.moveTo(0, -h * 0.9); q.lineTo(0, -0.5); q.stroke();
    for (const k of [-1, 1]) { kasten(q, TUSCHE, k * 0.3 - 0.13, -h + 0.02, 0.26, 0.12, 0.04); kasten(q, GOLD, k * 0.3 - 0.105, -h + 0.04, 0.21, 0.075, 0.03); }
  }
  function malMuetze(q) {
    const r = 0.27, f = "#2b3a6e"; for (const k of [-1, 1]) { kreis(q, TUSCHE, k * r * 0.96, 0.05, 0.07, 0.085); kreis(q, HAUT[0], k * r * 0.96, 0.05, 0.045, 0.06); } kreis(q, TUSCHE, 0, 0.06, r * 1.0, r * 0.98); kreis(q, HAUT[0], 0, 0.1, r * 0.9, r * 0.84); kreis(q, "#23202e", 0, 0.02, r * 0.92, r * 0.82);
    q.beginPath(); q.ellipse(0, -0.1, r * 1.34, r * 0.98, 0, 0, TAU); q.fillStyle = f; q.fill(); tinte(q, 0.042); q.beginPath(); q.ellipse(0, -0.15, r * 1.08, r * 0.68, 0, 0, TAU); q.fillStyle = heller(f, 0.14); q.fill(); q.beginPath(); q.ellipse(0, -0.1, r * 1.3, r * 0.94, 0, 0.3, Math.PI - 0.3); q.strokeStyle = ZINNOBER; q.lineWidth = 0.085; q.stroke(); q.beginPath(); q.ellipse(0, -0.07, r * 1.3, r * 0.94, 0, 0.36, Math.PI - 0.36); q.strokeStyle = GOLD; q.lineWidth = 0.022; q.stroke();
  }
  // Ein Handschuh von hinten, die Finger nach oben, der Daumen innen (links; rechts gespiegelt)
  function malHandschuh(q) {
    const weiss = "#fffdf6", finger = [[-0.2, -0.27, -0.2], [-0.075, -0.38, -0.06], [0.05, -0.4, 0.05], [0.17, -0.33, 0.16]], umriss = (d, f) => { q.strokeStyle = q.fillStyle = f; q.lineCap = "round"; for (const [x, y, w] of finger) { q.lineWidth = 0.13 + d; q.beginPath(); q.moveTo(x * 0.8, -0.02); q.lineTo(x + w * 0.18, y); q.stroke(); } q.lineWidth = 0.13 + d; q.beginPath(); q.moveTo(0.12, 0.12); q.lineTo(0.31, -0.06); q.stroke(); q.beginPath(); q.ellipse(0, 0.04, 0.24 + d / 2, 0.21 + d / 2, 0, 0, TAU); q.fill(); rund(q, -0.17 - d / 2, 0.14 - d / 2, 0.34 + d, 0.16 + d, 0.05); q.fill(); };
    umriss(0.085, TUSCHE); umriss(0, weiss); q.strokeStyle = "rgba(90,100,150,.55)"; q.lineWidth = 0.022; q.beginPath(); for (const x of [-0.1, 0.01, 0.11]) { q.moveTo(x, -0.06); q.lineTo(x * 0.9, 0.09); } q.stroke(); kasten(q, "rgba(90,100,150,.25)", -0.17, 0.2, 0.34, 0.03);
  }
  const hz = { x: 0, y: 3.6, nx: 0, ny: -1, hoch: 0, gang: 0, lx: 0, v: 0, sx: 0, sy: 4.6, sinkt: 0 };
  // Wo die Hände gerade zu sehen sind: im eigenen Spiel genau dort, wo der Finger ist, sonst zwischen zwei Schritten
  function handBild(S, f, dt) {
    let x = lerp(S.phx, S.hx, f), y = lerp(S.phy, S.hy, f); if (S === state.S && state.phase === "spiel" && !state.autopilot && !S.aus && finger.an) [x, y] = handZiel();
    // Entlassen: Die Hände sinken, ausser sie stecken noch in der Tür.
    if (S.aus && state.endet && S.grund !== "hand") { const u = weich((state.zeit - state.endet - 0.5) / 0.5); hz.hoch *= 1 - u; hz.sinkt = u; x = lerp(x, hz.sx, u); y = lerp(y, hz.sy - 0.02, u); hz.x = x; hz.y = y; hz.v = 0; hz.nx *= 1 - u * 0.3; return; }
    hz.sinkt = 0;
    const k = 1 - Math.exp(-dt * 20), v = Math.hypot(x - hz.x, y - hz.y) / Math.max(dt, 1e-3); hz.v += (Math.min(v, 12) - hz.v) * k; hz.gang += v * dt * 3.4; hz.x = x; hz.y = y; hz.nx += (S.hnx - hz.nx) * k; hz.ny += (S.hny - hz.ny) * k; hz.hoch += ((S.hc && S.hk > 0.4 ? 0 : 1) - hz.hoch) * (1 - Math.exp(-dt * 24));
    // Der Körper steht hinter den Händen und kommt mit
    const zx = x - hz.nx * 1.02, zy = y - hz.ny * 1.02 + 0.12, e = 1 - Math.exp(-dt * 30); hz.sx += (zx - hz.sx) * e; hz.sy += (zy - hz.sy) * e;
  }
  function maleBeamter() {
    const s = view.s, [x, y] = zuBild(hz.sx, hz.sy), lehn = clamp(hz.nx * 0.3, -0.3, 0.3), schritt = hz.v > 0.6 ? Math.sin(hz.gang) * s * 0.1 : 0; g.fillStyle = TUSCHE; g.beginPath(); g.ellipse(x - s * 0.17 - lehn * s * 0.5, y + schritt, s * 0.12, s * 0.085, 0, 0, TAU); g.ellipse(x + s * 0.17 - lehn * s * 0.5, y - schritt, s * 0.12, s * 0.085, 0, 0, TAU); g.fill();
    const rumpfS = sprite("beamter", 0.6, 1.15, 0.15, malBeamter), kopfS = sprite("muetze", 0.5, 0.5, 0.42, malMuetze), sy = 0.94 - Math.max(0, -hz.ny) * 0.08; lege(rumpfS, x, y, 1, sy, lehn); lege(kopfS, x + Math.sin(lehn) * s * 1.1 + hz.nx * s * 0.08, y - s * (1.1 * sy + 0.04), 1, 1, lehn * 0.8); grund();
  }
  // Arme und Handschuhe liegen über allem: das Hellste im Bild
  function maleHaende() {
    const s = view.s, d = view.dpr * BASIS.k, hoch = hz.hoch, [X, Y0] = zuBild(hz.x, hz.y), Y = Y0 - s * (0.3 + 0.42 * hoch), [bx, by0] = zuBild(hz.sx, hz.sy), lehn = clamp(hz.nx * 0.3, -0.3, 0.3), by = by0 - s * 0.8, ex = -hz.ny, ey = hz.nx, w = Math.atan2(hz.nx, -hz.ny), q = sprite("handschuh", 0.5, 0.56, 0.42, malHandschuh);
    for (const k of [-1, 1]) { const ax = bx + k * s * 0.34 + lehn * s * 0.8, hx = X + ex * k * s * 0.42 - hz.nx * s * 0.2, hy = Y + ey * k * s * 0.42 * view.vy - hz.ny * s * 0.2; for (const [f, b] of [[TUSCHE, 0.3], [k < 0 ? "#3c4d88" : "#24315f", 0.22]]) { g.strokeStyle = f; g.lineWidth = s * b; g.lineCap = "round"; g.beginPath(); g.moveTo(ax, by); g.quadraticCurveTo(lerp(ax, hx, 0.5) + k * s * 0.16, lerp(by, hy, 0.5), hx, hy); g.stroke(); } const t = 0.16, mx = lerp(hx, ax, t), my = lerp(hy, by, t); g.strokeStyle = GOLD; g.lineWidth = s * 0.05; { const l = Math.hypot(ax - hx, by - hy) || 1, nx = -(by - hy) / l, ny = (ax - hx) / l; g.beginPath(); g.moveTo(mx - nx * s * 0.1, my - ny * s * 0.1); g.lineTo(mx + nx * s * 0.1, my + ny * s * 0.1); g.stroke(); } }
    g.lineCap = "butt"; for (const k of [-1, 1]) { const ww = w + k * hz.sinkt * 2.75, c = Math.cos(ww) * BASIS.k, n = Math.sin(ww) * BASIS.k, hx = X + ex * k * s * 0.42, hy = Y + ey * k * s * 0.42 * view.vy, e = 1 - hoch * 0.06; g.setTransform(c * k * e, n * k * e, -n * e, c * e, hx * d + BASIS.x, hy * d + BASIS.y); g.drawImage(q.c, -q.x, -q.y); } grund();
  }
  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), d = view.dpr, wackel = state.ruck > 0 ? state.ruck * state.ruck * 8 : 0, w = weich(nahe.k), k = 1 + 0.22 * w;
    BASIS.k = k; BASIS.x = (clamp(view.cssW / 2 - nahe.x * k, view.cssW * (1 - k), 0) + Math.sin(state.zeit * 71) * wackel) * d; BASIS.y = (clamp(view.cssH * 0.5 - nahe.y * k, view.cssH * (1 - k), 0) + Math.cos(state.zeit * 57) * wackel) * d;
    lerpF = f; grund(); maleWelt(S, f); maleTeile(); maleZahlen(); maleAnzeige(S);
  }
  // Am Schluss geht die Kamera näher heran
  const nahe = { k: 0, x: 0, y: 0 };
  // Was weich nachgeführt wird: Personen, Hände, Licht
  const schlange = []; let federn = 0, fuelle = 0, letzteN = 0;
  function bildTakt(S, dt) {
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); lerpF = f; buehneTakt(tagBei(S.tick * kern.DT)); handBild(S, f, dt); for (const p of S.leute) menschTakt(S, p, S.aus ? dt * 0.35 : dt);
    // Die Leute auf den Stufen rücken nach
    for (let i = 0; i < S.treppe.length; i += 1) { const t = S.treppe[i], [x, y] = stufe(i); if (t.bx === undefined) { t.bx = x + (i % 2 ? 0.5 : -0.5); t.by = y + 1.3; } const k = 1 - Math.exp(-dt * 6); t.bx += (x - t.bx) * k; t.by += (y - t.by) * k; }
    const offen = S.ph === "offen", rest = offen ? (S.bis - S.tick) / (S.bis - S.seit) : S.ph === "auf" ? 1 : 0; tuerRot = S.ph === "zu" || S.ph === "klemmt" || (S.ph === "offen" && S.versuch > 0) || (offen && S.bis - S.tick < K.RUF * 0.55) || (S.aus && S.grund !== "treppe"); tuerRest = rest;
    federn *= Math.exp(-dt * 5); fuelle += (clamp(vollster(S) / 13, 0, 1) - fuelle) * (1 - Math.exp(-dt * 3)); if (S.drin > letzteN) federn = Math.min(1, federn + 0.25); letzteN = S.drin; nahe.k = clamp(nahe.k + (S.aus && state.endet && !ruhig() ? dt * 1.6 : 0), 0, 1);
  }
  const vollster = (S) => { let n = 0; for (const t of S.zug.tueren) n = Math.max(n, t.drin); return n; };
  const stufe = (i) => [-3.9 + (i % 6) * 1.56 + (i > 5 ? 0.5 : 0), K.UNTEN + 0.72 + Math.floor(i / 6) * 0.72];

  function maleWelt(S, f) {
    const { cssW: W, cssH: H } = view, q = tagBei(S.tick * kern.DT), A = buehne(q.i), B = q.k > 0 ? buehne(q.j) : null, nacht = nachtBei(q); regnet = wieViel(q, "regen");
// Hinter dem stehenden Zug sieht man den Bahnhof nicht: Dort wird er auch nicht gemalt.
    const steht = BASIS.k === 1 && versatz(S, f) === 0, y0 = steht ? Math.round((view.oy + DACH * view.s * view.vy + 8) * view.dpr) : 0, y1 = steht ? Math.round((view.oy - 8) * view.dpr) : 0, lege = (c) => { if (BASIS.k !== 1) { g.drawImage(c, 0, 0, W, H); return; } g.setTransform(1, 0, 0, 1, 0, 0); const w = c.width, h = c.height; if (steht) { g.drawImage(c, 0, 0, w, y0, 0, 0, w, y0); g.drawImage(c, 0, y1, w, h - y1, 0, y1, w, h - y1); } else g.drawImage(c, 0, 0); grund(); };
    if (A && B) lege(gemischt(A, B, q)); else if (A || B) lege(A || B); if (!B) GEMISCH = null;
    // Der abfahrende und der stehende Zug, je mit allen, die darin sind
    if (S.weg) maleZug(S, S.weg.zug, S.weg.leute, wegVersatz(S, f), 0); const dx = versatz(S, f);
    const wippe = Math.sin(state.zeit * 26) * federn * 0.035 * view.s + federn * 0.03 * view.s; if (dx !== null) { const drin = S.ph === "ein" ? S.gast : S.leute.filter((p) => p.im); maleTuerlicht(S.zug, nacht); maleZug(S, S.zug, drin, dx, wippe); }
    // Wer auf dem Perron steht, von hinten nach vorn; der Beamte mittendrin
    maleTuermarken(S, nacht); schatten(S, f); reihe.length = 0; for (const p of S.leute) if (!p.im) reihe.push(p); reihe.sort((a, b) => lerp(a.py, a.y, f) - lerp(b.py, b.y, f) || a.id - b.id); let er = false;
    for (const p of reihe) { const y = lerp(p.py, p.y, f); if (!er && hz.sy < y) { er = true; maleBeamter(); } eine(S, p, f, 0, 0); } if (!er) maleBeamter();
    maleStau(S); maleHaende(); if (S.aus && state.endet && S === state.S) maleVorstand(S); maleWetter(S, q);
  }
  // Der Übergang zur nächsten Tageszeit ist ein einziges deckendes Bild. Neu gemischt wird darin reihum ein Streifen je Bild; das merkt
  // niemand, denn der ganze Übergang dauert acht Sekunden.
  let GEMISCH = null;
  function gemischt(A, B, q) {
    const n = 16, w = A.width, h = A.height; let M = GEMISCH; if (!M || M.A !== A || M.B !== B) { const c = M && M.c.width === w && M.c.height === h ? M.c : leinwand(w, h); M = GEMISCH = { A, B, c, q: c.getContext("2d", { alpha: false }), k: new Array(n).fill(-1), z: 0 }; }
    M.z = (M.z + 1) % n; for (let i = 0; i < n; i += 1) { if (Math.abs(M.k[i] - q.k) < (i === M.z ? 0.002 : 0.12)) continue; const y = Math.round(h * i / n), z = Math.round(h * (i + 1) / n) - y; M.q.globalAlpha = 1; M.q.drawImage(A, 0, y, w, z, 0, y, w, z); M.q.globalAlpha = q.k; M.q.drawImage(B, 0, y, w, z, 0, y, w, z); M.k[i] = q.k; } return M.c;
  }
  const reihe = [], innen = [];
  // Im Boden an der Perronkante gehen Lampen an, wo der nächste Zug seine Türen hat: Wer hinschaut, stellt die Leute schon bereit.
  let markeK = 0, markeZug = null;
  function maleTuermarken(S, nacht) {
    const Z = S.naechster || (S.ph === "ein" ? S.zug : null), { s, vy } = view; if (Z && Z !== markeZug) { markeZug = Z; markeK = 0; } markeK = clamp(markeK + (Z ? 0.05 : -0.06), 0, 1); if (markeK <= 0 || !markeZug) return;
    for (const t of markeZug.tueren) { const [x, y] = zuBild(t.x, 0.3), w = t.b * s, l = s * vy * 1.5, v = g.createLinearGradient(0, y, 0, y + l); v.addColorStop(0, `rgba(255,250,226,${(0.5 + 0.1 * nacht) * markeK})`); v.addColorStop(1, "rgba(255,246,214,0)"); g.fillStyle = v; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w * 1.16, y + l); g.lineTo(x - w * 1.16, y + l); g.fill(); g.globalAlpha = markeK; for (let i = 0; i < 6; i += 1) { const u = x - w + (i + 0.5) * w / 3; kasten(g, TUSCHE, u - s * 0.125, y - s * 0.07, s * 0.25, s * 0.14, s * 0.05); kasten(g, "#fff6d8", u - s * 0.095, y - s * 0.042, s * 0.19, s * 0.084, s * 0.03); } g.globalAlpha = 1; }
  }
  // Wer an die Scheibe gedrückt wird, stützt sich mit der Hand ab
  function malHandfleck(q, n) { const f = HAUT[n]; kreis(q, "rgba(250,248,240,.55)", 0, 0, 0.2, 0.17); const teile = [[-0.06, -0.1], [-0.02, -0.13], [0.025, -0.125], [0.065, -0.095]]; for (const [farbe, d] of [[TUSCHE, 0.03], [f, 0]]) { q.strokeStyle = q.fillStyle = farbe; q.lineCap = "round"; q.lineWidth = 0.034 + d; for (const [x, y] of teile) { q.beginPath(); q.moveTo(x * 0.7, 0); q.lineTo(x, y); q.stroke(); } q.beginPath(); q.moveTo(0.03, 0.03); q.lineTo(0.1, -0.02); q.stroke(); q.beginPath(); q.ellipse(0, 0.02, 0.055 + d / 2, 0.058 + d / 2, 0, 0, TAU); q.fill(); } }
  function maleHandflecken(Z, leute, dx, dy) { const s = view.s; for (const p of leute) { if (!p.im || p.y < -0.95 || p.art === "kind" || p.art === "koffer" || Z.tueren.some((t) => Math.abs(p.x - t.x) < t.b + 0.4)) continue; const b = mensch(p), n = aussehen(p); if (b.druck < 0.3) continue; const x = view.ox + (lerp(p.px, p.x, lerpF) + (n % 2 ? 0.2 : -0.2) + dx) * s; lege(sprite(`fleck${n % 3}`, 0.22, 0.2, 0.19, (q) => malHandfleck(q, n % 3)), x, view.oy - s * (0.86 - (n % 4) * 0.02) + dy, 1, 1, 0); grund(); } }
  function eine(S, p, f, dx, dy) { const b = mensch(p), [x, y] = zuBild(lerp(p.px, p.x, f) + b.dx + dx, lerp(p.py, p.y, f) + b.dy); maleMensch(S, p, x, y + dy, dx); const o = p.an; if (o && p.art === "paar" && o.art === "paar" && (o.y < p.y || (o.y === p.y && o.id < p.id))) maleSchal(p, o, dx); }
  function maleZug(S, Z, leute, dx, dy) {
    const B = zugBild(Z), still = Math.abs(dx) < 1e-6, { s } = view; legeZug(B.hinten, dx, dy * 0.4); innen.length = 0; for (const p of leute) innen.push(p); innen.sort((a, b) => a.y - b.y || a.id - b.id); const grenze = view.b + 1; for (const p of innen) if (Math.abs(p.x + dx) < grenze) eine(S, p, still ? lerpF : 1, dx, dy * 0.5);
    // Beschlagene Scheiben, je voller, desto mehr
    legeZug(B.vorn, dx, dy); if (still) maleHandflecken(Z, leute, dx, dy); maleTueren(Z, dx, dy); if (Z === S.zug && fuelle > 0.3 && still) for (const t of Z.tueren) { const k = clamp(((t.drin || t.fuhr || 0) - 6) / 7, 0, 1); if (!k) continue; g.fillStyle = `rgba(246,244,236,${k * 0.34})`; for (const [a, b] of [[t.l, t.x - t.b], [t.x + t.b, t.r]]) { const w = (b - a) / 2 - 0.3; if (w < 0.2) continue; g.beginPath(); g.ellipse(view.ox + (a + b) / 2 * s, view.oy - s * 0.86 + dy, s * Math.min(0.8, w), s * 0.21, 0, 0, TAU); g.fill(); } }
  }
  function schatten(S, f) { const { s } = view; g.fillStyle = "rgba(28,24,44,.2)"; g.beginPath(); for (const p of S.leute) { if (p.im) continue; const b = mensch(p), [x, y] = zuBild(lerp(p.px, p.x, f) + b.dx, lerp(p.py, p.y, f) + b.dy), r = p.r * s * 0.98; g.moveTo(x + s * 0.1 + r, y + s * 0.02); g.ellipse(x + s * 0.1, y + s * 0.02, r, r * 0.42, 0, 0, TAU); } { const [x, y] = zuBild(hz.sx, hz.sy); g.moveTo(x + s * 0.56, y); g.ellipse(x + s * 0.1, y + s * 0.02, s * 0.46, s * 0.2, 0, 0, TAU); } g.fill(); }
  // Der Stau auf der Treppe
  function maleStau(S) { const { s } = view; for (const t of S.treppe) { if (t.bx === undefined) continue; const [x, y] = zuBild(t.bx, t.by); for (const [o, art] of STUFE_ALS[t.was]) { const p = (t.p ||= {})[o] ||= { id: t.nr, look: t.nr + o, art, x: 0, y: 0, px: 0, py: 0, will: "rein", sx: 0, sy: 0 }; mensch(p).vorn = 0; if (art === "koffer") continue; maleMensch(S, p, x + (o - (STUFE_ALS[t.was].length - 1) / 2) * s * 0.5, y, 0); } if (regnet > 0.4 && t.nr % 4 && t.was !== "sumo" && t.was !== "kinder") schirm(t.nr, x, y); } }
  // Im Regen stehen sie unter Papierschirmen auf den Stufen
  function malSchirm(q, n) { const f = [ZINNOBER, INDIGO, JADE, "#8c3f52", GOLD][n], r = 0.58; q.beginPath(); for (let i = 0; i <= 8; i += 1) { const w = Math.PI * (1 + i / 8), x = Math.cos(w) * r, y = Math.sin(w) * r * 0.62; if (i) { const m = Math.PI * (1 + (i - 0.5) / 8); q.quadraticCurveTo(Math.cos(m) * r * 1.02, Math.sin(m) * r * 0.66, x, y); } else q.moveTo(x, y); } for (let i = 4; i > 0; i -= 1) { const x1 = -r + (i - 1) * r / 2, xm = -r + (i - 0.5) * r / 2; q.quadraticCurveTo(xm, -0.075, x1, 0); } q.closePath(); q.fillStyle = f; q.fill(); q.save(); q.clip(); q.strokeStyle = "#f4e7cd"; q.lineWidth = 0.1; q.beginPath(); q.ellipse(0, 0.02, r * 0.74, r * 0.42, 0, Math.PI, TAU); q.stroke(); kasten(q, "rgba(28,27,43,.16)", r * 0.3, -1, 1, 2); q.strokeStyle = klar(TUSCHE, 0.55); q.lineWidth = 0.018; for (let i = 1; i < 8; i += 1) { const w = Math.PI * (1 + i / 8); q.beginPath(); q.moveTo(0, -r * 0.62); q.lineTo(Math.cos(w) * r * 1.1, Math.sin(w) * r * 0.1); q.stroke(); } q.restore(); q.strokeStyle = TUSCHE; q.lineWidth = 0.036; q.stroke(); kasten(q, TUSCHE, -0.03, -r * 0.62 - 0.07, 0.06, 0.09, 0.02); }
  const schirm = (n, x, y) => { lege(sprite(`schirm${n % 5}`, 0.63, 0.48, 0.05, (q) => malSchirm(q, n % 5)), x, y - view.s * 1.2, 1, 1, 0); grund(); };
  let regnet = 0;
  const STUFE_ALS = { normal: [[0, "normal"]], kinder: [[0, "kind"], [1, "kind"], [2, "kind"]], sumo: [[0, "sumo"]], koffer: [[0, "tourist"]], paar: [[0, "paar"], [1, "paar"]], schlaf: [[0, "schlaf"]] };
  // Regen als feine Striche, Schnee als Tupfen
  function maleWetter(S, q) {
    const r = wieViel(q, "regen"), n = wieViel(q, "schnee"), { cssW: W, cssH: H, s } = view, t = state.zeit, anz = Math.round(clamp(W * H / 4200, 60, 190));
    const steht = S.ph !== "ein" && S.ph !== "leer", wagen0 = steht ? zuBild(0, DACH)[1] - s * 0.6 : 1e9, wagen1 = steht ? zuBild(0, 0)[1] - s * 0.3 : -1e9;
    if (r > 0.01) { g.strokeStyle = `rgba(28,34,62,${0.42 * r})`; g.lineWidth = Math.max(0.8, s * 0.022); g.beginPath(); for (let i = 0; i < anz * 0.8; i += 1) { const v = 1.5 + (i % 5) * 0.16, y = ((i * 0.6180339 + t * v) % 1) * (H + 80) - 40, x = ((i * 0.7548776 + Math.floor(i * 0.6180339 + t * v) * 0.317) % 1) * (W + 60) - 20, l = s * (0.7 + (i % 4) * 0.25); if (y > wagen0 && y < wagen1) continue; g.moveTo(x, y); g.lineTo(x - l * 0.2, y + l); } g.stroke(); }
    if (n > 0.01) { g.fillStyle = `rgba(255,252,244,${0.92 * n})`; g.beginPath(); for (let i = 0; i < anz * 0.7; i += 1) { const v = 0.09 + (i % 5) * 0.022, y = ((i * 0.6180339 + t * v) % 1) * (H + 20) - 10, x = ((i * 0.7548776) % 1) * W + Math.sin(t * 0.9 + i) * s * 0.35, l = s * (0.035 + (i % 4) * 0.014); if (y > wagen0 && y < wagen1) continue; g.moveTo(x + l, y); g.arc(x, y, l, 0, TAU); } g.fill(); }
  }

  // --- Uhr und Anzeige: wie spät es ist und wie viel zu spät --------------------
  function maleAnzeige(S) {
    const { s, cssW: W, oben, himmel } = view; if (state.phase === "bereit") return; const quer = view.b > 7.4, h = quer ? clamp(s * 0.92, 38, 68) : clamp(himmel - oben - 52, 30, 46), w = h * 3.5, x = W - w - (quer ? 16 : 12), y = quer ? oben + 10 : Math.max(oben + 56, himmel - h - 7), d = Math.max(1.3, h * 0.045);
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.lineJoin = "round"; kasten(g, "#3b3a4c", x + w * 0.5, -2, d * 1.6, y + 4); kasten(g, TUSCHE, x - d, y - d, w + 2 * d, h + 2 * d, h * 0.2); kasten(g, INDIGO, x, y, w, h, h * 0.17); kasten(g, "#151b3a", x + h * 1.02, y + h * 0.15, w - h * 1.17, h * 0.7, h * 0.09);
    // Die Bahnhofsuhr: ein Spieltag von sechs Uhr früh bis Mitternacht
    const cx = x + h * 0.52, cy = y + h * 0.5, r = h * 0.39, min = 370 + S.tick * kern.DT * 6.4; kreis(g, TUSCHE, cx, cy, r + d); kreis(g, "#fdf6e6", cx, cy, r); g.strokeStyle = TUSCHE; g.lineWidth = d * 0.6; g.beginPath(); for (let i = 0; i < 12; i += 1) { const a = i / 12 * TAU, c = Math.sin(a), e = -Math.cos(a); g.moveTo(cx + c * r * 0.78, cy + e * r * 0.78); g.lineTo(cx + c * r * 0.92, cy + e * r * 0.92); } g.stroke(); g.lineCap = "round"; for (const [a, l, b] of [[min / 720 * TAU, 0.5, 1.9], [min / 60 * TAU, 0.76, 1.3]]) { g.lineWidth = d * b; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * r * l, cy - Math.cos(a) * r * l); g.stroke(); } g.lineCap = "butt"; kreis(g, ZINNOBER, cx, cy, d * 1.1);
    // Die Verspätung in Leuchtschrift, darunter drei Lampen
    const n = S.spaet, tx = x + h * 1.02 + (w - h * 1.17) / 2, text = S.aus && S.grund === "treppe" ? "gesperrt" : n ? `+${n} min` : "pünktlich", k = state.zeit - spaetSeit < 0.5 ? 1 + 0.25 * Math.sin((state.zeit - spaetSeit) * TAU * 2) * (1 - (state.zeit - spaetSeit) * 2) : 1; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = n || S.aus ? "#ff8a4f" : "#7fe0b4"; g.font = `700 ${Math.round(h * 0.34 * k)}px ${schriftArt()}`; g.fillText(text, tx, y + h * 0.4); for (let i = 0; i < K.MINUTEN; i += 1) kasten(g, i < n ? "#ff5a36" : "#36406e", tx + (i - 1) * h * 0.36 - h * 0.13, y + h * 0.66, h * 0.26, h * 0.09, h * 0.04);
  }
  let spaetSeit = -9;

  // --- Der Schluss: Der Vorstand kommt, verbeugt sich tief – und man ist entlassen ----------------
  function malVorstand(q) { const b = 0.47, h = 1.12, f = "#23263f"; rumpf(q, b, h); q.fillStyle = f; q.fill(); q.save(); q.clip(); kasten(q, dunkler(f, 0.4), b * 0.4, -h, b, h + 0.1); q.restore(); rumpf(q, b, h); tinte(q, 0.042); q.fillStyle = "#fbf3e0"; q.beginPath(); q.moveTo(-0.13, -h); q.lineTo(0.13, -h); q.lineTo(0, -h * 0.66); q.closePath(); q.fill(); tinte(q, 0.025); kasten(q, TUSCHE, -0.035, -h * 0.95, 0.07, 0.3); for (let i = 0; i < 3; i += 1) for (const k of [-0.16, 0.16]) kreis(q, GOLD, k, -0.62 + i * 0.17, 0.034); for (const k of [-1, 1]) { kasten(q, GOLD, k * 0.33 - 0.11, -h + 0.05, 0.22, 0.07, 0.03); arm(q, k < 0 ? heller(f, 0.1) : f, k, b, h); kreis(q, TUSCHE, k * b * 0.98, -h * 0.3 + 0.05, 0.1); kreis(q, "#fffdf6", k * b * 0.98, -h * 0.3 + 0.05, 0.072); } }
  function malVorstandKopf(q, tief) {
    const r = 0.27; for (const k of [-1, 1]) { kreis(q, TUSCHE, k * r, 0.04, 0.07, 0.085); kreis(q, HAUT[1], k * r, 0.04, 0.045, 0.06); } kreis(q, TUSCHE, 0, 0, r + 0.02, r * 1.1 + 0.02); kreis(q, HAUT[1], 0, 0, r - 0.01, r * 1.08); if (!tief) { q.strokeStyle = TUSCHE; q.lineWidth = 0.03; q.beginPath(); for (const k of [-1, 1]) { q.moveTo(k * 0.11 - 0.05, 0.02); q.quadraticCurveTo(k * 0.11, 0.05, k * 0.11 + 0.05, 0.02); } q.stroke(); q.lineWidth = 0.075; q.strokeStyle = "#8f8b93"; q.lineCap = "round"; q.beginPath(); q.moveTo(-0.11, 0.18); q.quadraticCurveTo(0, 0.1, 0.11, 0.18); q.stroke(); }
    const y = tief ? 0.06 : -0.12, h = tief ? 1.15 : 0.66; q.beginPath(); q.ellipse(0, y - 0.05, r * 1.34, r * h, 0, 0, TAU); q.fillStyle = "#23263f"; q.fill(); tinte(q, 0.04); q.beginPath(); q.ellipse(0, y + 0.02, r * 1.3, r * h * 0.86, 0, 0.25, Math.PI - 0.25); q.strokeStyle = ZINNOBER; q.lineWidth = 0.08; q.stroke(); q.beginPath(); q.ellipse(0, y + 0.1, r * 0.98, r * 0.3, 0, 0, Math.PI); q.fillStyle = TUSCHE; q.fill(); kreis(q, GOLD, 0, y - 0.03, 0.045);
  }
  // Tief verbeugt, von vorn: Mütze unten, dahinter der Rücken, die Arme gerade an der Seite
  function malVerbeugt(q) {
    const f = "#23263f"; for (const k of [-1, 1]) { kasten(q, TUSCHE, k * 0.17 - 0.145, -0.44, 0.29, 0.44, 0.06); kasten(q, k < 0 ? heller(f, 0.08) : f, k * 0.17 - 0.11, -0.42, 0.22, 0.4, 0.05); q.strokeStyle = TUSCHE; q.lineWidth = 0.2; q.lineCap = "round"; q.beginPath(); q.moveTo(k * 0.4, -0.76); q.lineTo(k * 0.46, -0.4); q.stroke(); q.strokeStyle = k < 0 ? heller(f, 0.1) : f; q.lineWidth = 0.13; q.stroke(); kreis(q, TUSCHE, k * 0.47, -0.33, 0.1); kreis(q, "#fffdf6", k * 0.47, -0.33, 0.072); }
    q.beginPath(); q.ellipse(0, -0.76, 0.5, 0.34, 0, 0, TAU); q.fillStyle = f; q.fill(); q.save(); q.clip(); kasten(q, dunkler(f, 0.35), 0.16, -1.2, 0.5, 1); q.restore(); q.beginPath(); q.ellipse(0, -0.76, 0.5, 0.34, 0, 0, TAU); tinte(q, 0.042); q.lineWidth = 0.025; q.beginPath(); q.moveTo(0, -1.09); q.lineTo(0, -0.8); q.stroke(); for (const k of [-1, 1]) kasten(q, GOLD, k * 0.31 - 0.1, -0.86, 0.2, 0.06, 0.03);
    // die Mütze von oben
    q.beginPath(); q.ellipse(0, -0.5, 0.33, 0.27, 0, 0, TAU); q.fillStyle = heller(f, 0.07); q.fill(); tinte(q, 0.042); q.beginPath(); q.ellipse(0, -0.5, 0.315, 0.255, 0, 0.16, Math.PI - 0.16); q.strokeStyle = ZINNOBER; q.lineWidth = 0.075; q.stroke(); q.beginPath(); q.ellipse(0, -0.29, 0.22, 0.075, 0, 0, TAU); q.fillStyle = TUSCHE; q.fill(); kreis(q, GOLD, 0, -0.33, 0.04); q.beginPath(); q.ellipse(0, -0.56, 0.2, 0.13, 0, Math.PI * 1.1, Math.PI * 1.7); q.strokeStyle = "rgba(244,231,205,.25)"; q.lineWidth = 0.025; q.stroke();
  }
  function maleVorstand(S) {
    const t = state.zeit - state.endet; if (t < 0.2) return;
    const k = 1.3, s = view.s * k, links = hz.sx > 0.6, zx = clamp(hz.sx + (links ? -1.75 : 1.75), -3.9, 3.9), von = (links ? -1 : 1) * Math.min(view.b + 1.2, 8), u = weich((t - 0.2) / 0.75), yb = clamp(hz.sy + 0.25, 1.4, 4.6), [X, Y] = zuBild(lerp(von, zx, u), yb), bogen = weich((t - 1.15) / 0.45), schritt = u > 0 && u < 1 ? Math.sin(t * 22) * s * 0.09 : 0;
    g.fillStyle = "rgba(28,24,44,.28)"; g.beginPath(); g.ellipse(X + s * 0.1, Y, s * 0.6, s * 0.22, 0, 0, TAU); g.fill(); g.fillStyle = TUSCHE; g.beginPath(); g.ellipse(X - s * 0.16, Y + schritt, s * 0.12, s * 0.08, 0, 0, TAU); g.ellipse(X + s * 0.16, Y - schritt, s * 0.12, s * 0.08, 0, 0, TAU); g.fill();
    if (bogen > 0.45) { const u = (bogen - 0.45) / 0.55; lege(sprite("verbeugt", 0.7, 1.25, 0.12, malVerbeugt), X, Y, k, k * (1.12 - 0.12 * u), 0); }
    else { const u = bogen / 0.45; lege(sprite("vorstand", 0.66, 1.3, 0.15, malVorstand), X, Y - Math.abs(schritt) * 0.4, k, k * (1 - u * 0.16), 0); lege(sprite("vk0", 0.5, 0.56, 0.5, (q) => malVorstandKopf(q, false)), X, Y - s * lerp(1.34, 1.02, u) - Math.abs(schritt) * 0.4, k, k, 0); }
    grund();
  }
  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const KOMMT_TON = { kinder: "pendler.kinder", sumo: "pendler.sumo", koffer: "pendler.koffer", schlaf: "pendler.schlaf" };
  const weissGeld = (n) => (n >= 9 ? "#ffd765" : n >= 6 ? "#ffe9ad" : "#fffaf0");
  function ereignisse(S) {
    if (!S.ereignis.length) return; let zugleich = 0; const echt = !state.demo && !state.stumm;
    for (const e of S.ereignis) {
      if (e.art === "rein") { zahl(`+${e.gibt}`, e.p.x, e.p.y - 1.5, weissGeld(e.n), 0.5 + Math.min(0.3, e.n * 0.022), zugleich * 0.07); zugleich += 1; if (echt) { ton("pendler.rein", { hoehe: 0.86 + Math.min(e.n, 16) * 0.036 }, 45); if (e.p.art === "sumo") { ruck(0.45); ton("pendler.wumm"); } zittern(e.n > 8 ? 14 : 7); } }
      else if (e.art === "raus") { const eben = ZAHLEN.find((q) => q.text === `+${Math.abs(e.gibt)}` && q.t < 0.66 && Math.abs(q.x - e.p.x) < 2); if (eben) eben.t = 0.7; else zahl(`−${Math.abs(e.gibt)}`, e.p.x, e.p.y - 0.9, "#c9c2d4", 0.46); mensch(e.p).schreck = 0.7; ton("pendler.plopp", { hoehe: 0.9 + Math.random() * 0.25 }, 120); }
      else if (e.art === "plopp") { mensch(e.p).schreck = 0.8; ton("pendler.plopp", { hoehe: 0.8 }, 120); }
      else if (e.art === "kommt") { const w = e.wer; if (e.p && w?.bx !== undefined) { let p = e.p; for (let i = 0; i < 3 && p; i += 1) { const b = mensch(p); b.dx = w.bx - p.x; b.dy = w.by - p.y; b.vorn = 0; p = p.an && p.an.id > p.id ? p.an : null; } } if (echt && KOMMT_TON[e.was]) ton(KOMMT_TON[e.was], {}, 400); }
      else if (e.art === "einfahrt") { if (S.tick > 2) ton("pendler.einfahrt"); }
      else if (e.art === "auf") { ton("pendler.auf"); }
      else if (e.art === "ruf") ton("pendler.ruf");
      else if (e.art === "zu") ton("pendler.zu");
      else if (e.art === "wieder") ton("pendler.auf", { hoehe: 0.9 });
      else if (e.art === "dicht") { const T = e.zug.tueren; for (const t of T) if (t.fuhr) zahl(`${t.fuhr} drin: ${kern.summe(t.fuhr)}`, t.x, -2.7, t.fuhr >= 10 ? "#ffd765" : "#fffaf0", T.length > 2 ? 0.5 : T.length > 1 ? 0.6 : 0.74, 0.05); federn = 1; if (echt) { ton("pendler.dicht", { hoehe: 1.1 - Math.min(e.n, 20) * 0.015 }); ruck(0.25 + Math.min(0.3, e.n * 0.02)); zittern(16); } }
      else if (e.art === "zurueck") { if (e.gibt) zahl(`−${e.gibt}`, e.p.x, e.p.y - 1.5, "#ff7a4d", 0.6); mensch(e.p).schreck = 1; if (echt) { ton("pendler.zurueck"); zittern(12); } }
      else if (e.art === "platt") { mensch(e.p).platt = 1; if (echt) ton("pendler.platt", { hoehe: 0.85 + Math.random() * 0.3 }, 90); }
      else if (e.art === "klemmt") { spaetSeit = state.zeit; zahl("+1 min", e.t.x, -1.9, "#ff7a4d", 0.8); if (e.p) { mensch(e.p).schreck = 1; if (e.p.an) mensch(e.p.an).schreck = 1; } if (echt) { ton("pendler.klemmt"); ruck(0.55); zittern([20, 30, 20]); } }
      else if (e.art === "ab") ton("pendler.abfahrt");
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Was man beim Schieben hört: Stoff an Stoff, und wenn es eng wird, ein dumpfes «Uff»
  let stoffT = 0, uffT = 0;
  function schubTon(S, dt) {
    stoffT -= dt; uffT -= dt; if (S.aus || state.phase === "bereit") return; let n = 0, d = 0; for (const p of S.leute) if (S.tick - p.hand < 3) { n += 1; d = Math.max(d, p.sx + p.sy); }
    if (n && hz.v > 1.5 && stoffT <= 0) { stoffT = 0.15; ton("pendler.stoff", { hoehe: 0.8 + Math.random() * 0.4, laut: clamp(0.25 + n * 0.1 + hz.v * 0.03, 0, 1) }); } if (n > 1 && d > 0.16 && uffT <= 0) { uffT = 0.42 + Math.random() * 0.3; ton("pendler.uff", { hoehe: 0.8 + Math.random() * 0.5, laut: clamp(d * 3, 0.4, 1) }); }
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  let stepTon = null;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    { const [x, y] = zuBild(S.ende ? S.ende.t.x * 0.6 + hz.sx * 0.4 : hz.sx, S.ende ? 0.4 : 3); nahe.x = x; nahe.y = y; } if (S.grund !== "zeit") { ruck(0.7); stepTon = window.setTimeout(() => ton("pendler.ende"), 1050); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }


  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Der Finger führt die Handschuhe: Sie liegen ein Stück über ihm, damit man sie sieht; die Maus führt sie
  // genau. an: gerade zu lesen. Mit der Maus genügt Zeigen, am Handy drückt, wer den Finger aufsetzt.
  const finger = { id: null, x: 0, y: 0, an: false, maus: false }, VOR = 1.3;
  const handZiel = () => { const [x, y] = zuWelt(finger.x, finger.y); return [clamp(x, -5.6, 5.6), clamp(finger.maus ? y : y - VOR / view.vy, K.TIEF + 0.3, 6.6)]; };
  const allesLos = () => { finger.id = null; finger.an = false; tasten.clear(); };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y, maus = false) { finger.id = id; finger.x = x; finger.y = y; finger.maus = maus; finger.an = true; tastenHand = null; }
  function fingerZug(id, x, y, maus = false) { if (maus && finger.id === null) { finger.maus = true; finger.an = true; tastenHand = null; } else if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id, maus = false) { if (finger.id !== id) return; finger.id = null; finger.an = maus; }
  // Pfeile und WASD bewegen die Hände gleichmässig
  const tasten = new Set(), TASTE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }; let tastenHand = null;
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const maus = event.pointerType === "mouse";
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event), maus); } return; }
    if (state.phase !== "spiel" || state.endet || (finger.id !== null && finger.id !== event.pointerId)) return; fingerAn(event.pointerId, ...ortIm(event), maus);
  });
  window.addEventListener("pointermove", (event) => { if (state.phase === "spiel" && !state.endet) fingerZug(event.pointerId, ...ortIm(event), event.pointerType === "mouse"); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId, event.pointerType === "mouse"));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (TASTE[event.code] && state.phase === "spiel") { event.preventDefault(); if (!tasten.has(event.code)) { tasten.add(event.code); tastenHand ||= [state.S.hx, state.S.hy]; finger.an = false; finger.id = null; } return; }
    if (event.repeat || (event.code !== "Space" && event.code !== "Enter")) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
  });
  document.addEventListener("keyup", (event) => tasten.delete(event.code));

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 360, c: 0 };
  function handLesen(H) {
    let ort = null; if (finger.an) ort = handZiel(); else if (tastenHand) { let x = 0, y = 0; for (const t of tasten) { x += TASTE[t][0]; y += TASTE[t][1]; } const l = Math.hypot(x, y) || 1, v = 9.5 * K.EIN * kern.DT; tastenHand[0] = clamp(tastenHand[0] + x / l * v, -5, 5); tastenHand[1] = clamp(tastenHand[1] + y / l * v, K.TIEF + 0.3, 5); ort = tastenHand; }
    if (ort) { H.a = Math.round(ort[0] * 100); H.b = Math.round(ort[1] * 100); H.c = 1; } else H.c = 0;
  }
  const probe = { a: 0, b: 0, c: 0 };
  // Aufgezeichnet wird am Ende der zwei Schritte: c mal 2, dazu 1, wenn hier Schluss war.
  function meldeHand(aus) { probe.a = hand.a; probe.b = hand.b; probe.c = hand.c * 2 + (aus ? 1 : 0); gegner?.takt(state.punkte, probe); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * 1000 / K.TAKT_MS, 14);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1;
      if (S.tick % K.EIN === 0) { if (state.autopilot) { const H = kern.pilot(S, state.autopilot); hand.a = H.a; hand.b = H.b; hand.c = H.c; } else handLesen(hand); }
      kern.schritt(S, hand); nachSchritt(S);
      if (S.aus || S.tick % K.EIN === 0) { state.ms = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(S.aus); }
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  const DEMO_SAATEN = [19, 29, 1], DEMO_S = 30, demoDa = (S) => S.tick * K.TAKT_MS > 74000 && S.ph === "offen";
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0, H: { a: 0, b: 360, c: 0 } };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; federn = 0; letzteN = S ? S.drin : 0; fuelle = S ? clamp(vollster(S) / 13, 0, 1) : 0; nahe.k = 0; spaetSeit = -9; if (S) { hz.x = S.hx; hz.y = S.hy; hz.sx = S.hx; hz.sy = S.hy + 1.1; } }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    const S = lauf(); if (S) bildTakt(S, dt); teileTakt(dt); if (!state.demo) { kulissenTakt(state.S); schubTon(state.S, dt); }
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Der Lauf entsteht Schritt für Schritt neu: aus der Saat und der Hand, die in der Aufzeichnung steht.
  function zuschauSchritt(auf) {
    const S = state.S, i = S.tick % K.EIN, P = K.EIN * K.TAKT_MS;
    if (i === 0) { const o = auf.ort(Math.min((S.tick / K.EIN + 1) * P, auf.dauer)); if (o) { hand.a = Math.round(Number(o.a) || 0); hand.b = Math.round(Number(o.b) || 0); const c = Math.round(Number(o.c) || 0); hand.c = Math.floor(c / 2); hand.aus = c % 2 === 1; } }
    kern.schritt(S, hand);
    // Damals war hier Schluss, auch wenn es hier noch weiterginge (eine sehr lange Aufzeichnung ist dünner, oder die Zeit war um).
    if (!S.aus && i === K.EIN - 1 && hand.aus) kern.ende(S, "zeit");
    nachSchritt(S);
  }
  function zuschauenTakt() {
    const auf = zuschauer?.lauf; if (!auf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), auf.dauer) / K.TAKT_MS, ziel = Math.floor(t + 1e-6);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(auf); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt(auf);
    state.rest = clamp(t - ziel, 0, 1); if (zuschauer.weiter() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    hand.a = hand.c = 0; hand.b = 360; hand.aus = false; tastenHand = null;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt pnd-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Schieb mit dem Finger möglichst viele in den Zug. In der Tür darf keiner stecken bleiben.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = {
    zeit: "", treppe: "Der Perron war überfüllt", hand: "Deine Hände steckten in der Tür", normal: "Einer steckte in der Tür", gast: "Einer steckte beim Aussteigen in der Tür", kind: "Ein Schulkind steckte in der Tür", sumo: "Der Ringer steckte in der Tür",
    tourist: "Ein Tourist steckte in der Tür", koffer: "Ein Koffer steckte in der Tür", paar: "Die Verliebten steckten in der Tür", schlaf: "Ein Schlafender steckte in der Tür",
  };
  const grundText = () => (GRUND[state.grund] ? GRUND[state.grund] + (state.grund === "treppe" ? "" : ": dritte Verspätung") : "");
  // Die Rechnung: wie viele je Wagen früh und wie viele spät kamen
  const rechnung = (S) => { const T = S.teile, z = [["Die ersten fünf je Wagen", 0], ["Der sechste bis zehnte", 2], ["Alle danach", 4]].filter(([, i]) => T[i]).map(([was, i]) => ({ was, mal: `${T[i]}×`, punkte: T[i + 1] })); return z.length > 1 ? z : null; };
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel") {
      if (!state.S.aus) { kern.ende(state.S, "zeit"); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; state.ms = Math.ceil(state.S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(true); }
      // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss stockte.
      state.ms = Math.max(state.ms, (state.dauer + endeDauer(state.grund)) * 1000); meldeHand(true);
    }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: rechnung(S),
      detail: [grundText(), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Pendler in Tokio", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "tokyoPush", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "tokyoPush", host, art: "tempo", fassung: "h1", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < 1400 && l.length < n; i += 1) { kern.schritt(S, { a: 0, b: 400, c: 0 }); for (const e of S.ereignis) if (e.art === "kommt") l.push(`${S.tick} ${e.was} ${e.p.x.toFixed(2)}`); S.ereignis.length = 0; } return [...S.leute.map((p) => `${p.art} ${p.x.toFixed(2)}`), ...l].slice(0, n).join(" · "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappPendler = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
