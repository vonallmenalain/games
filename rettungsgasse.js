/*
 * rettungsgasse.js – Rettungsgasse
 * ---------------------------------------------------------------------------
 * Stau auf der Autobahn, und die Ambulanz bremst nie. Ein Tipp auf ein Auto,
 * und es weicht um einen Platz dorthin, wohin es schon zeigt – falls dort frei
 * ist. Steht dort einer, muss zuerst der weg. Ist kein Platz, verkeilen sich
 * die beiden eine Sekunde lang, und die Serie ist dahin.
 *
 * Punkte gibt jeder nötige Tipp: 1 bis 12, je weiter vorne, desto mehr
 * (K.WERT), mal die Serie, die auf dem Dach der Ambulanz steht (×1 bis ×4).
 * Freie Strecke macht die Ambulanz schneller. Beim ersten Zusammenstoss ist
 * Schluss.
 *
 * Unterwegs kommen dazu: Lastwagen, die nur geradeaus vorrollen können; das
 * Cabrio, dessen Fahrer schläft; die Hochzeit, drei Wagen an einem Band; der
 * Drängler, der selber in die freie Gasse zieht; das Gespann mit Wohnwagen und
 * die Baustelle ohne Pannenstreifen. Landschaft, Tageszeit und Wetter wechseln
 * ohne Unterbruch.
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
    const TAKT_MS = 1000 / 60, HZ = 60, DT = 1 / HZ;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    /*
     * Die Strasse ist ein Raster. Spuren (sp): −2 Pannenstreifen, −1 Spur,
     * 0 Gasse, 1 Spur, 2 Pannenstreifen. Reihen (r) zählen in Fahrtrichtung;
     * die Ambulanz (S.s, ihre Schnauze) misst in denselben Reihen.
     * Ein Fahrzeug steht in den Reihen r bis r + l und zeigt nach d: −1 links,
     * 1 rechts, 0 geradeaus. Dorthin – und nur dorthin – geht es mit dem Tipp.
     */
    const TU = { START: 0, TIPP: 1, SCHLUSS: 7 };
    const K = {
      TAKT_MS,
      // So viele Reihen sieht man voraus, und so weit reicht der Finger (das Heck lugt schon ins Bild)
      SICHT: 7, REICHT: 7.5,
      // Tempo in Reihen je Sekunde: am Anfang, je Reihe dazu (erst ganz sanft), und um wie viel
      // freie Strecke und jede Stufe der Serie es heben. Freie Strecke wirkt ab FREI_AB Reihen und erst, wenn man
      // selbst Platz geschafft hat; am Anfang am meisten: Wer vorausräumt, ist sofort schneller und hat zu tun.
      V0: 1.15, V_JE: 0.0055, SANFT: 24, SCHUB: 1.5, SCHUB_BIS: 0.95, FREI_AB: 4.4, STUFE: 0.04, ZULEGEN: 1.4, NACHLASSEN: 0.8,
      // War kein Platz, hupen alle im Umkreis (Reihen) so viele Schritte lang, und keiner rührt sich
      VERKEILT: 66, UMKREIS: 2.1,
      // Punkte nach freien Reihen zwischen Schnauze und Auto
      WERT: [1, 2, 4, 5, 6, 8, 12],
      // Alle so viele richtige Tipps eine Stufe mehr
      SERIE: 15, SERIE_MAX: 4,
      // So nah kommt die Ambulanz, bis der Drängler von selbst in die Gasse zieht
      DRAENGT: 4.6,
      // Freie Reihen zwischen zwei Hindernissen: am Anfang, und um wie viel je Reihe weniger
      LUFT: 2.8, LUFT_JE: 0.0165,
      SCHLAF: 2,
    };
    // Die Strecke: Ort für Ort, ab welcher Reihe; nach dem letzten wieder von vorn
    const ORTE = [["felder", 0], ["see", 48], ["bau", 96], ["tunnel", 132], ["berge", 172], ["regen", 222], ["stadt", 276]], RUNDE = 372;
    function ortBei(r) { const q = r < 0 ? 0 : r - RUNDE * Math.floor(r / RUNDE); let o = ORTE[0][0]; for (const [n, ab] of ORTE) if (q >= ab) o = n; return o; }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        s: 0, ps: 0, v: K.V0, frei: K.SICHT,
        f: [], nr: 0, bis: -4, gezeigt: {}, letzte: "", links: 0,
        serie: 0, hoechste: 1, tipps: 0, falsch: 0, geraeumt: 0, roh: 0, weit: 0, unfall: null,
      };
      // Hinter der Ambulanz und ein Stück davor steht niemand im Weg.
      block(S, () => 10); S.bis = 6; baue(S); return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // --- Wer steht wo -------------------------------------------------------
    const neu = (S, art, sp, r, d, o = {}) => { const v = { nr: S.nr += 1, art, sp, r, l: 1, d, wach: 0, fest: false, weg: false, sperre: 0, ab: -999, vsp: sp, vr: r, zug: 0, lack: Math.floor(S.z() * 4096), ...o }; S.f.push(v); return v; };
    // Wer steht auf diesem Platz (ohne den eigenen Zug)?
    function auf(S, sp, a, b, ich) { for (const u of S.f) if (u.sp === sp && u.r < b && u.r + u.l > a && u !== ich && !(ich.zug && u.zug === ich.zug)) return u; return null; }
    const zugVon = (S, v) => (v.zug ? S.f.filter((u) => u.zug === v.zug) : [v]);
    // Wer steht ihm im Weg? Leer heisst: Platz ist da.
    function davor(S, v, weiter = 1) {
      const l = []; for (const u of zugVon(S, v)) {
        if (u.d) { const sp = u.sp + u.d * weiter; if (sp < -2 || sp > 2) return [u]; for (let i = 0; i < u.l; i += 1) { const w = auf(S, sp, u.r + i, u.r + i + 1, u); if (w && !l.includes(w)) l.push(w); } }
        else for (let i = 0; i < u.l; i += 1) { const w = auf(S, u.sp, u.r + u.l + i, u.r + u.l + i + 1, u); if (w && !l.includes(w)) l.push(w); }
      } return l;
    }
    // Die Reihenfolge, in der sie weg müssen, damit v Platz hat (v zuletzt). null: geht nicht.
    function kette(S, v, l = [], tief = 0) {
      if (tief > 7 || v.fest || v.weg) return null;
      // Der Drängler geht durch die Gasse hindurch auf die andere Seite.
      const im = davor(S, v, v.art === "draengler" && v.sp ? 2 : 1); for (const u of im) { if (u === v) return null; if (!l.includes(u) && !kette(S, u, l, tief + 1)) return null; }
      if (!l.includes(v)) l.push(v); return l;
    }
    const imWeg = (v) => v.sp === 0 || (v.art === "draengler" && !v.weg);
    // Braucht es diesen Tipp? Nur was der Ambulanz Platz schafft, gibt Punkte.
    function noetig(S, v) {
      if (v.sp === 0) return true; if (v.art === "draengler") return false;
      for (const m of S.f) if (imWeg(m) && m.r + m.l > S.s && m.r - v.r < 6 && v.r - m.r < 6) { const l = kette(S, m); if (l && l.includes(v)) return true; }
      return false;
    }

    // --- Die Strecke entsteht, Knoten um Knoten -----------------------------
    /*
     * Jeder Knoten ist rückwärts gedacht: Was am Schluss Platz braucht, ist
     * vorher frei (x) – kein Auto der Füllung steht dort oder kann dorthin.
     * q: 1 oder −1, die Seite. B.setz(art, Spur, Reihe, Richtung), B.frei(Spur, Reihe).
     */
    const KNOTEN = {
      // Einer steht in der Gasse, daneben ist Platz.
      eins: (B, q) => { B.setz("auto", 0, 0, q); B.frei(q, 0); return 1; },
      // Zuerst der Äussere
      zwei: (B, q) => { B.setz("auto", 0, 0, q); B.setz("auto", q, 0, q); B.frei(2 * q, 0); return 1; },
      // Der Lastwagen kann nur geradeaus vor.
      laster: (B, q) => { B.setz("auto", 0, 0, q); if (B.z() < 0.5) B.setz("auto", 0, 1, q); B.setz("laster", q, 0, 0, { l: 2 }); B.frei(q, 2); B.frei(q, 3); return 2; },
      vor: (B, q) => { B.setz("auto", 0, 0, q); B.setz("liefer", q, 0, 0); B.frei(q, 1); return 1; },
      cabrio: (B, q) => { B.setz("cabrio", 0, 0, q, { wach: K.SCHLAF }); B.frei(q, 0); return 1; },
      cabrio2: (B, q) => { B.setz("cabrio", 0, 0, q, { wach: K.SCHLAF }); B.setz("auto", q, 0, q); B.frei(2 * q, 0); return 1; },
      doppelt: (B, q) => { const p = B.z() < 0.5 ? q : -q; B.setz("auto", 0, 0, q); B.frei(q, 0); B.setz("auto", 0, 1, p); if (B.z() < 0.5) { B.setz("auto", p, 1, p); B.frei(2 * p, 1); } else B.frei(p, 1); return 2; },
      // Drei: aussen rückt vor, der Innere weicht aus, dann der in der Gasse
      drei: (B, q) => { B.setz("auto", 0, 0, q); B.setz("auto", q, 0, q); B.setz("liefer", 2 * q, 0, 0); B.frei(2 * q, 1); return 1; },
      dreiVor: (B, q) => { B.setz("auto", 0, 0, q); B.setz("liefer", q, 0, 0); B.setz("auto", q, 1, q); B.frei(2 * q, 1); return 1; },
      dreiSaeule: (B, q) => { B.setz("auto", 0, 0, q); B.setz("liefer", q, 0, 0); B.setz("liefer", q, 1, 0); B.frei(q, 2); return 1; },
      // Drei Wagen an einem Band: alle zusammen, sie brauchen zusammen Platz.
      hochzeit: (B, q) => { const zug = B.zug(), wo = Math.floor(B.z() * 4); for (let i = 0; i < 3; i += 1) { B.setz(i === 1 ? "braut" : "gast", 0, i, q, { zug }); if (i === wo && B.voll > 0.3) { B.setz("auto", q, i, q); B.frei(2 * q, i); } else B.frei(q, i); } return 3; },
      // Er zeigt in die Gasse: Ist sie frei, zieht er hinein und muss auf die andere Seite.
      draengler: (B, q) => { B.setz("draengler", -q, 0, q); if (B.r > 190 && B.z() < 0.5) { B.setz("auto", q, 0, q); B.frei(2 * q, 0); } else B.frei(q, 0); B.frei(0, 0); return 1; },
      gespann: (B, q) => { B.setz("gespann", 0, 0, q, { l: 2 }); const k = Math.floor(B.z() * 3); for (let i = 0; i < 2; i += 1) { if (i === k) { B.setz("auto", q, i, q); B.frei(2 * q, i); } else B.frei(q, i); } return 2; },
      gespann2: (B, q) => { B.setz("gespann", 0, 0, q, { l: 2 }); for (let i = 0; i < 2; i += 1) { B.setz("auto", q, i, q); B.frei(2 * q, i); } return 2; },
      vier: (B, q) => { B.setz("auto", 0, 0, q); B.setz("auto", q, 0, q); B.setz("liefer", 2 * q, 0, 0); B.setz("liefer", 2 * q, 1, 0); B.frei(2 * q, 2); return 1; },
      vierVor: (B, q) => { B.setz("auto", 0, 0, q); B.setz("liefer", q, 0, 0); B.setz("auto", q, 1, q); B.setz("liefer", 2 * q, 1, 0); B.frei(2 * q, 2); return 1; },
    };
    // Ab welcher Reihe, und wie oft: Anteil gleich danach, Anteil 150 Reihen später. bau: geht auch ohne Pannenstreifen.
    const PLAN = {
      // Zuerst lauter einzelne Autos: Jedes braucht nur einen Tipp.
      eins: [0, 6, 1, true], zwei: [28, 5, 3], vor: [40, 2, 2.2, true], laster: [48, 3, 2.4, true], cabrio: [54, 1.6, 1.1, true], doppelt: [60, 2, 3], drei: [69, 2, 2.6],
      hochzeit: [80, 1.1, 1.1, true], dreiVor: [88, 1.6, 2], dreiSaeule: [96, 1.6, 2, true], draengler: [108, 1.6, 1.8, true], gespann: [126, 1.4, 1.3, true], cabrio2: [140, 0.7, 1.1], vier: [152, 1, 2.2], gespann2: [164, 0.8, 1.4], vierVor: [176, 1, 2],
    };
    function waehle(S, r) {
      const bau = ortBei(r) === "bau", gut = (n) => r >= PLAN[n][0] && (!bau || PLAN[n][3]);
      // Neues kommt gleich, wenn es dran ist, und beim ersten Mal allein.
      for (const n in PLAN) if (gut(n) && !S.gezeigt[n]) { S.gezeigt[n] = true; return [n, true]; }
      let sum = 0; const l = []; for (const n in PLAN) if (gut(n) && (n !== S.letzte || n === "eins")) { const p = PLAN[n], w = lerp(p[1], p[2], clamp((r - p[0]) / 150, 0, 1)); sum += w; l.push([n, w]); }
      let x = S.z() * sum; for (const [n, w] of l) { x -= w; if (x <= 0) return [n, false]; } return ["eins", false];
    }
    // Ein Stück Strasse: der Knoten, dann freie Gasse, und links und rechts der übrige Stau.
    function block(S, knoten, luft = 0) {
      const r0 = S.bis, z = S.z, plan = new Set(), voll = clamp(0.42 + r0 * 0.004, 0.42, 0.85), id = (sp, r) => sp + 2 + 5 * r;
      const B = {
        r: r0, z, voll, zug: () => S.nr + 1,
        setz: (art, sp, r, d, o) => { const v = neu(S, art, sp, r0 + r, d, o); for (let i = 0; i < v.l; i += 1) plan.add(id(sp, r + i)); return v; },
        frei: (sp, r) => plan.add(id(sp, r)),
      };
      const mitte = knoten(B, z() < 0.5 ? 1 : -1); let hoch = mitte + luft; for (const k of plan) hoch = Math.max(hoch, Math.floor(k / 5) + 1); S.bis = r0 + hoch;
      // Die Füllung: steht sie gerade, kann sie nur innerhalb dieses Stücks vorrücken, und nie auf einen Platz, den der Knoten braucht.
      for (const q of [-1, 1]) for (let r = hoch - 1; r >= 0; r -= 1) {
        const bau = ortBei(r0 + r) === "bau", ort = 2 * q;
        if (bau) { if (!plan.has(id(ort, r))) neu(S, "sperre", ort, r0 + r, 0, { fest: true }); }
        else if (!plan.has(id(ort, r)) && z() < voll * 0.5) { const w = z(); neu(S, w < 0.3 ? "szene" : "panne", ort, r0 + r, 0, { fest: true }); }
        if (plan.has(id(q, r)) || z() > voll) continue;
        const lang = r > 0 && !plan.has(id(q, r - 1)) && z() < 0.16, gerade = (k) => { for (let i = 1; i <= k; i += 1) if (r + i >= hoch || plan.has(id(q, r + i))) return false; return true; };
        if (lang && gerade(2)) { neu(S, "laster", q, r0 + r - 1, 0, { l: 2 }); r -= 1; }
        else if (gerade(1) && z() < 0.4) neu(S, z() < 0.5 ? "liefer" : "auto", q, r0 + r, 0);
        else if (!plan.has(id(ort, r))) neu(S, "auto", q, r0 + r, q);
      }
    }
    function baue(S) {
      while (S.bis < S.s + K.SICHT + 5) {
        const r = S.bis, [n, erst] = waehle(S, r), eng = clamp(K.LUFT - r * K.LUFT_JE, 0.8, 3); S.letzte = n;
        block(S, KNOTEN[n], Math.floor(eng + S.z() * 1.2) + (erst && r > 6 ? 1 : 0));
      }
    }

    // --- Was die Hand tut, und was von selbst geschieht ----------------------
    const abstand = (S, v) => clamp(Math.floor(v.r + 0.35 - S.s), 0, K.WERT.length - 1);
    const malStufe = (S) => Math.min(K.SERIE_MAX, 1 + Math.floor(S.serie / K.SERIE));
    function punkte(S, v, wie) {
      const wert = K.WERT[abstand(S, v)], mal = malStufe(S), p = wert * mal; S.punkte += p; S.roh += wert; if (wert >= 8) S.weit += 1;
      S.ereignis.push({ art: "punkte", nr: v.nr, wert, mal, p, wie });
    }
    function richtig(S) { S.serie += 1; S.tipps += 1; const m = malStufe(S); if (m > S.hoechste) S.hoechste = m; if (S.serie % K.SERIE === 0 && S.serie <= K.SERIE * (K.SERIE_MAX - 1)) S.ereignis.push({ art: "stufe", mal: m }); }
    function ruecke(S, v, wie) {
      for (const u of zugVon(S, v)) { u.vsp = u.sp; u.vr = u.r; u.ab = S.tick; if (u.d) u.sp += u.d; else u.r += u.l; u.weg = u.sp !== 0; }
      S.ereignis.push({ art: "weicht", nr: v.nr, was: v.art, wie, nah: v.vr - S.s });
    }

    // Eine Handlung. p ist die Nummer des Fahrzeugs. Falsch heisst: Hier war
    // nichts zu tun – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art !== TU.TIPP) return false;
      const v = S.f.find((u) => u.nr === p); if (!v || v.fest || v.weg || S.tick < v.sperre || v.r + v.l <= S.s || v.r - S.s > K.REICHT) return false;
      if (v.wach > 0) { v.wach -= 1; v.ab = S.tick; punkte(S, v, "wach"); richtig(S); S.ereignis.push({ art: "wach", nr: v.nr, noch: v.wach }); return true; }
      const im = davor(S, v);
      if (im.length) {
        // Kein Platz: Die beiden stehen ineinander verkeilt, und rundherum wird gehupt.
        const t = S.tick + K.VERKEILT; for (const u of S.f) if (!u.fest && u.r < v.r + v.l + K.UMKREIS && u.r + u.l > v.r - K.UMKREIS) for (const w of zugVon(S, u)) w.sperre = t;
        S.falsch += 1; S.ereignis.push({ art: "klemmt", nr: v.nr, an: im[0].nr, serie: S.serie }); S.serie = 0; return true;
      }
      if (noetig(S, v)) { for (const u of zugVon(S, v)) punkte(S, u, "weg"); if (v.sp === 0) S.geraeumt += zugVon(S, v).length; richtig(S); }
      ruecke(S, v, "tipp"); return true;
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1; S.ps = S.s;
      // Wie weit ist die Gasse frei?
      let frei = K.SICHT, vorne = null; for (const v of S.f) if (v.sp === 0 && v.r + v.l > S.s) { const d = v.r - S.s; if (d < frei) { frei = d; vorne = v; } } S.frei = frei;
      const ziel = (K.V0 + K.V_JE * S.s * S.s / (S.s + K.SANFT)) * (1 + lerp(K.SCHUB, K.SCHUB_BIS, clamp(S.s / 120, 0, 1)) * (S.tipps ? clamp((frei - K.FREI_AB) / (6.6 - K.FREI_AB), 0, 1) : 0) + K.STUFE * (malStufe(S) - 1));
      S.v = S.v < ziel ? Math.min(ziel, S.v + K.ZULEGEN * DT) : Math.max(ziel, S.v - K.NACHLASSEN * DT);
      S.s += S.v * DT;
      // Im Zweifel für den Spieler: Erst wenn die Schnauze sichtbar ansteht, ist Schluss.
      if (vorne && S.s > vorne.r + 0.1) { S.s = vorne.r + 0.1; S.unfall = { nr: vorne.nr, was: vorne.art, wach: vorne.wach }; ende(S, vorne.art); return; }
      for (const v of S.f) if (v.art === "draengler" && !v.weg && v.sp !== 0 && v.r - S.s < K.DRAENGT && v.r > S.s && S.tick >= v.sperre && !auf(S, 0, v.r, v.r + 1, v)) ruecke(S, v, "selbst");
      if (S.tick % 30 === 0) { S.f = S.f.filter((v) => v.r + v.l > S.s - 6); baue(S); }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) { let h = 7; for (const v of S.f) h = (Math.imul(h, 31) + v.nr * 64 + (v.sp + 2) * 8 + v.r * 3 + v.wach * 2 + (v.weg ? 1 : 0) + v.sperre) | 0; return [S.tick, S.punkte, Math.round(S.s * 1e6), Math.round(S.v * 1e6), S.serie, S.nr, S.falsch, h]; }

    /*
     * Der eingebaute Pilot: für Vorführung und Prüfung, und als nachgebildeter
     * Mensch. lesen: Schritte, bis er einen neuen Knoten erfasst hat, und je
     * Auto dazu; hand: von Tipp zu Tipp; weit: so viele Reihen schaut er voraus;
     * irrt: wie oft er die Reihenfolge verwechselt; mut: wie gern er den fernen
     * Knoten vor dem nahen löst.
     */
    const GUETE = {
      neuling: { lesen: 30, je: 17, hand: 21, weit: 4.6, irrt: 0.1, mut: 0 },
      geuebt: { lesen: 20, je: 10, hand: 15, weit: 5.8, irrt: 0.05, mut: 0.2 },
      koenner: { lesen: 13, je: 6, hand: 11, weit: 6.7, irrt: 0.02, mut: 0.5 },
      perfekt: { lesen: 5, je: 3, hand: 7, weit: 7, irrt: 0, mut: 0.7 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), ...(o.wie || {}), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 10, plan: [] }; }
    const streut = (P, n) => Math.max(1, Math.round(n * (0.7 + 0.75 * P.z())));
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      if (P.warte > 0) { P.warte -= 1; return []; }
      while (P.plan.length) {
        const v = S.f.find((u) => u.nr === P.plan[0]); if (!v || v.weg || v.r + v.l <= S.s) { P.plan.shift(); continue; }
        if (S.tick < v.sperre) return [];
        if (v.wach <= 0 && !(v.art === "draengler" && v.sp)) P.plan.shift();
        P.warte = streut(P, P.hand); return [{ art: TU.TIPP, p: v.nr }];
      }
      // Den nächsten Knoten suchen; wer Mut hat, nimmt den fernen, solange der nahe noch warten kann.
      let wahl = null; const l = []; for (const v of S.f) if (imWeg(v) && !(v.zug && v.art !== "braut") && v.r + v.l > S.s && v.r - S.s < P.weit - 0.3 && (v.sp === 0 || P.lesen < 15)) l.push(v);
      if (!l.length) return []; l.sort((a, b) => a.r - b.r || a.nr - b.nr); wahl = l[0];
      if (l.length > 1 && P.mut > 0) { const k = kette(S, l[0]) || [], zeit = (2 * P.lesen + (k.length + 2) * (P.je + P.hand)) * 1.1 * DT + 0.15; if ((l[0].r - S.s) / S.v > zeit && P.z() < P.mut) wahl = l[l.length - 1]; }
      const k = kette(S, wahl); if (!k || k.some((v) => v.r - S.s > K.SICHT - 0.2)) { P.warte = 3; return []; }
      P.plan = k.map((v) => v.nr); P.warte = streut(P, P.lesen + P.je * k.length);
      if (k.length > 1 && P.z() < P.irrt * (k.length - 1)) P.plan.unshift(wahl.nr);
      return [];
    }

    return { K, DT, HZ, TU, GUETE, PLAN, KNOTEN, ORTE, RUNDE, ortBei, clamp, lerp, weich, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, neu, auf, davor, kette, noetig, imWeg, malStufe, abstand, zugVon };
  })();
  // KERN-ENDE

  const host = document.getElementById("rtg-stage");
  if (document.body.dataset.page !== "rettungsgasse" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("rescueLane");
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
    ? cloudApi.register({ key: "lernapp.rettungsgasse", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  // Was nur das Bild weiss: Rad des Blaulichts, Zahl auf dem Dach, Hinweis, Unfall
  const bild = { mal: 1, malT: 9, dreh: 0, hinweis: null, gehinwiesen: false, unfall: null, storch: [1.6, 0], v: 1.4, unruhe: 0, zeitNah: -9 };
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
  // Schleifen: Fahrtwind und Regen – hier anstellen, in kulissenTakt nachführen. Das Martinshorn kommt leise dazwischen.
  const KULISSEN = ["rettungsgasse.fahrt", "rettungsgasse.regen"]; let hornT = 0.4;
  function kulissenAn() { kulissenAus(); hornT = 0.4; kulissen = KULISSEN.map((n) => klang()?.kulisse?.(n, { laut: 0 }) || null); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  function kulissenTakt(S, dt) {
    if (!kulissen.length || !S) return; const t = clamp((S.v - 1.2) / 3, 0, 1), u = bild.unfall;
    [S.aus ? 0 : 0.28 + 0.5 * t, S.aus ? 0.25 : 0.55 * stimmung(S.s).regen].forEach((l, i) => kulissen[i]?.laut?.(l, 0.25)); kulissen[0]?.setze?.(0.12 + 0.6 * t);
    // Nach dem Zusammenstoss jault es noch zweimal, jedes Mal tiefer.
    hornT -= dt; if (hornT <= 0) { ton("rettungsgasse.horn", { hoehe: u ? Math.max(0.6, 0.9 - u.t * 0.14) : 1, laut: u ? 0.8 : 1 }); hornT = u ? 1.3 : 2.5; }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  /*
   * Die Strasse hat ihre eigenen Einheiten: x quer (eine Spur = 1), y nach
   * hinten (eine Reihe = REIHE), vorne ist also −y. Hochkant zeigt vorne nach
   * oben, quer nach rechts: dieselbe Strasse, um einen Viertel gedreht.
   *   s: Bildpunkte (CSS) je Einheit · ox, oy: wo die Schnauze der Ambulanz steht
   *   oben: wie viel die Leiste verdeckt · x0, x1, y0, y1: was im Bild liegt, von der Schnauze aus
   */
  const REIHE = 1.12, HINTEN = 1.46, BODEN_R = 8; // BODEN_R: so viele Reihen hat ein Bodenstück, dann wiederholt es sich
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false, x0: -3, x1: 3, y0: -8, y1: 2, S: 60, E: 0, F: 0, cy: 0 };
  function buildPlatz() {
    const platz = shell.el("div", "rtg-platz"); feld = shell.el("div", "rtg-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "rtg-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  // Unter der Leiste und den Schaltern der Gegner: Dort oben käme kein Tipp an.
  function obenFrei() {
    const rand = feld.getBoundingClientRect().top; let frei = 0;
    for (const e of host.querySelectorAll(".cm-bar, .gs-leiste, .lv-leiste, .gz-leiste")) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top < rand + 190) frei = Math.max(frei, r.bottom - rand); }
    return Math.round(frei || 56);
  }
  let messNr = 0;
  function messen() {
    if (!canvas || !feld) return;
    // Kommen die Schalter erst nach dem Laden, rückt die Strasse noch vor dem Start darunter.
    messNr += 1; if (state.phase === "bereit" && messNr % 20 === 0 && Math.abs(obenFrei() - view.oben) > 2) view.cssW = 0;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    view.oben = obenFrei();
    planen(); vormalen();
  }
  // Überall gleich weit voraus: K.SICHT Reihen. Was übrig bleibt, liegt hinter der Ambulanz und neben der Strasse.
  function planen() {
    const W = view.cssW, H = view.cssH, o = view.oben, lang = K.SICHT * REIHE, stueck = BODEN_R * REIHE;
    // Ein Bodenstück misst ganze Bildpunkte: Sonst fehlt am Stoss je nach Stand eine Zeile, und man sieht eine Naht.
    view.S = Math.floor((view.quer ? Math.min((H - o) / 5.7, W / (lang + HINTEN)) : Math.min(W / 5.9, (H - o) / (lang + HINTEN))) * view.dpr * stueck) / stueck; view.s = view.S / view.dpr;
    if (view.quer) { view.ox = W - lang * view.s; view.oy = o + (H - o) / 2; view.x0 = -view.oy / view.s; view.x1 = (H - view.oy) / view.s; view.y0 = -lang; view.y1 = view.ox / view.s; }
    else { view.ox = W / 2; view.oy = o + lang * view.s; view.x0 = -view.ox / view.s; view.x1 = -view.x0; view.y0 = -view.oy / view.s; view.y1 = (H - view.oy) / view.s; }
    view.cy = (view.y0 + view.y1) / 2;
  }
  // Wo die Ambulanz im Augenblick ist (Reihen), zwischen zwei Schritten
  let jetztS = 0;
  const yVon = (r) => (jetztS - r) * REIHE;
  // Von der Strasse ins Bild und zurück (CSS-Bildpunkte)
  const zuBild = (x, y) => (view.quer ? [view.ox - y * view.s, view.oy + x * view.s] : [view.ox + x * view.s, view.oy + y * view.s]);
  const zuWelt = (X, Y) => (view.quer ? [(Y - view.oy) / view.s, (view.ox - X) / view.s] : [(X - view.ox) / view.s, (Y - view.oy) / view.s]);
  // Die Feder an einen Ort der Strasse setzen: danach gilt 1 = eine Spur, −y = vorne (gedreht um w, vergrössert um k)
  function stelle(x, y, w = 0, k = 1) {
    const c = Math.cos(w) * view.S * k, s = Math.sin(w) * view.S * k, S = view.S;
    if (view.quer) g.setTransform(-s, c, -c, -s, view.E - S * y, view.F + S * x); else g.setTransform(c, s, -s, c, view.E + S * x, view.F + S * y);
  }
  // Dasselbe für Stehendes: auf ganze Bildpunkte, dann bleibt es scharf
  function stelleGerade(x, y) { const S = view.S; if (view.quer) g.setTransform(0, S, -S, 0, Math.round(view.E - S * y), Math.round(view.F + S * x)); else g.setTransform(S, 0, 0, S, Math.round(view.E + S * x), Math.round(view.F + S * y)); }
  // Was höher ist, rückt von der Bildmitte weg: So wird aus der Aufsicht Tiefe.
  const hochX = (x, h) => x + x * h, hochY = (y, h) => y + (y - view.cy) * h;
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Ein Bild auf Vorrat: einmal gemalt (Mitte = 0,0, Einheiten der Strasse), dann nur noch aufgelegt. Leere Ränder
  // werden weggeschnitten, die Masse sind ganze Bildpunkte: So bleibt es schnell und scharf. grob: für Lichtflecken.
  const BILDER = new Map();
  function vorrat(name, w, h, malen, grob = 0, ab = 3) {
    let b = BILDER.get(name); if (b) return b; const p = grob || Math.min(view.S, 330), W = 2 * Math.ceil(w * p / 2), H = 2 * Math.ceil(h * p / 2); let c = leinwand(W, H); const q = c.getContext("2d", { willReadFrequently: !grob }); q.setTransform(p, 0, 0, p, W / 2, H / 2); q.lineJoin = "round"; q.lineCap = "round"; malen(q);
    let x0 = 0, y0 = 0, x1 = W, y1 = H;
    if (!grob) { const d = new Uint32Array(q.getImageData(0, 0, W, H).data.buffer), leer = (x, y, dx, dy, n) => { for (let i = 0; i < n; i += 1) if (d[(y + dy * i) * W + x + dx * i] >>> 24 > ab) return false; return true; }; while (y0 < y1 - 2 && leer(0, y0, 1, 0, W)) y0 += 1; while (y1 > y0 + 2 && leer(0, y1 - 1, 1, 0, W)) y1 -= 1; while (x0 < x1 - 2 && leer(x0, y0, 0, 1, y1 - y0)) x0 += 1; while (x1 > x0 + 2 && leer(x1 - 1, y0, 0, 1, y1 - y0)) x1 -= 1; const k = leinwand(x1 - x0, y1 - y0); k.getContext("2d").drawImage(c, -x0, -y0); c = k; }
    b = { c, x: (x0 - W / 2) / p, y: (y0 - H / 2) / p, w: (x1 - x0) / p, h: (y1 - y0) / p }; BILDER.set(name, b); return b;
  }
  // Wer ruhig steht, wird fertig gedreht aufgelegt, in ganzen Bildpunkten: Das kostet einen Bruchteil dessen, was das
  // Drehen in jedem Bild kostet. fertig() dreht einmal; wird der Vorrat zu gross, geht, was lange nicht zu sehen war.
  let FERTIG = [], fertigPx = 0, bildNr = 0; const FERTIG_MAX = 1.4e7;
  function fertig(b, w, gr = 1) {
    const j = Math.round(w * 1000), n = Math.round(gr * 50), i = n * 1e5 + j, m = b.gedreht ||= new Map(); let f = m.get(i); if (f) { f.nr = bildNr; return f; }
    const S = view.S * n / 50, a = j / 1000 + (view.quer ? Math.PI / 2 : 0), c = Math.cos(a) * S, s = Math.sin(a) * S; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const x of [b.x, b.x + b.w]) for (const y of [b.y, b.y + b.h]) { const X = c * x - s * y, Y = s * x + c * y; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    x0 = Math.floor(x0 + 0.01); y0 = Math.floor(y0 + 0.01); const k = leinwand(Math.ceil(x1 - 0.01) - x0, Math.ceil(y1 - 0.01) - y0), q = k.getContext("2d"); q.setTransform(c, s, -s, c, -x0, -y0); q.drawImage(b.c, b.x, b.y, b.w, b.h);
    f = { c: k, x: x0, y: y0, nr: bildNr, weg: () => m.delete(i) }; m.set(i, f); FERTIG.push(f); fertigPx += k.width * k.height;
    if (fertigPx > FERTIG_MAX) { FERTIG = FERTIG.filter((u) => { if (u.nr >= bildNr - 90) return true; u.weg(); fertigPx -= u.c.width * u.c.height; return false; }); }
    return f;
  }
  function legeFertig(b, x, y, w = 0, gr = 1) { const f = fertig(b, w, gr), S = view.S; g.setTransform(1, 0, 0, 1, 0, 0); if (view.quer) g.drawImage(f.c, Math.round(view.E - S * y) + f.x, Math.round(view.F + S * x) + f.y); else g.drawImage(f.c, Math.round(view.E + S * x) + f.x, Math.round(view.F + S * y) + f.y); }
  // Gerade Stehendes: hochkant liegt das Bild schon richtig, quer wird es einmal gedreht.
  function legeGerade(b, x, y) { if (view.quer && view.S <= 330) legeFertig(b, x, y); else { stelleGerade(x, y); lege(b); } }
  const lege = (b, k = 1) => g.drawImage(b.c, b.x * k, b.y * k, b.w * k, b.h * k);

  // ---------------------------------------------------------------------------
  // Malen: Werkzeug
  // ---------------------------------------------------------------------------
  // Ein Verkehrsplakat von oben: satte Flächen, harte Schatten nach rechts unten, wenige Farben.
  const SCHATTEN = "rgba(24,18,44,.40)", SX = 0.1, SY = 0.11, TINTE = "#1d1b2b", CREME = "#f4e8cd", ROT = "#d9402a";
  const streu = (i, j = 0) => { const a = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return a - Math.floor(a); };
  const ro = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect(x, y, w, h, r); };
  const recht = (q, f, x, y, w, h, r = 0) => { q.fillStyle = f; if (r) { ro(q, x, y, w, h, r); q.fill(); } else q.fillRect(x, y, w, h); };
  const rund = (q, f, x, y, r) => { q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); };
  const oval = (q, f, x, y, a, b, w = 0) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, a, b, w, 0, TAU); q.fill(); };
  const eck = (q, f, P) => { q.fillStyle = f; q.beginPath(); P.forEach((p, i) => (p.length > 2 ? q.quadraticCurveTo(p[0], p[1], p[2], p[3]) : i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.closePath(); q.fill(); };
  const strich = (q, f, b, P) => { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); P.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.stroke(); };
  // Heller (k > 1) oder dunkler
  const MISCH = new Map(); function ton2(hex, k) { const id = hex + k; let f = MISCH.get(id); if (!f) { const n = parseInt(hex.slice(1), 16), z = k > 1 ? 255 : 18, t = k > 1 ? k - 1 : 1 - k; f = `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (z - c) * t)).join(",")})`; MISCH.set(id, f); } return f; }
  const GLAS = "#22303f", GLANZ = "rgba(190,220,232,.55)", GUMMI = "#17151f", CHROM = "#d8d3c8", HAUT = ["#e9b58e", "#c98d63", "#8a5a3c", "#f0c9a4"];

  // ---------------------------------------------------------------------------
  // Karosserien. Jede hat zwei Lagen: unten (Schatten, Räder, Blech) und oben
  // (Dach, Fenster, Ladung) – die obere rückt beim Malen etwas nach aussen.
  // ---------------------------------------------------------------------------
  const FORM = {
    klein: { l: 0.84, b: 0.54, r: 0.16, vorn: 0.2, hinten: 0.34, dach: 0.42 },
    limo: { l: 0.98, b: 0.56, r: 0.12, vorn: 0.3, hinten: 0.24, dach: 0.44 },
    kombi: { l: 0.98, b: 0.56, r: 0.1, vorn: 0.27, hinten: 0.06, dach: 0.44 },
    rund: { l: 0.88, b: 0.55, r: 0.25, vorn: 0.28, hinten: 0.2, dach: 0.38 },
    flach: { l: 0.98, b: 0.57, r: 0.14, vorn: 0.38, hinten: 0.16, dach: 0.4 },
    pick: { l: 1.0, b: 0.58, r: 0.09, vorn: 0.24, hinten: 0.42, dach: 0.46 },
  };
  function blech(q, F, farbe) {
    const { l, b, r } = F, v = -l / 2, h = l / 2, k = b / 2;
    // Flanke (dunkel), darüber die Haube als etwas schmalere, hellere Fläche
    const um = (d) => { q.beginPath(); q.moveTo(-k + d + r * 0.9, v + d); q.quadraticCurveTo(0, v + d - 0.025, k - d - r * 0.9, v + d); q.quadraticCurveTo(k - d, v + d + 0.01, k - d, v + d + r * 1.1); q.lineTo(k - d, h - d - r * 0.8); q.quadraticCurveTo(k - d, h - d, k - d - r * 0.8, h - d); q.lineTo(-k + d + r * 0.8, h - d); q.quadraticCurveTo(-k + d, h - d, -k + d, h - d - r * 0.8); q.lineTo(-k + d, v + d + r * 1.1); q.quadraticCurveTo(-k + d, v + d + 0.01, -k + d + r * 0.9, v + d); q.closePath(); };
    return { um, flanke: () => { um(0); q.fillStyle = ton2(farbe, 0.66); q.fill(); um(0.03); q.fillStyle = farbe; q.fill(); } };
  }
  function raeder(q, F, lenk) { const { l, b } = F; for (const k of [-1, 1]) { recht(q, GUMMI, k * b * 0.5 - 0.05, l * 0.2, 0.1, 0.19, 0.03); q.save(); q.translate(k * b * 0.5, -l * 0.29); q.rotate(lenk * 0.5); recht(q, GUMMI, -0.05, -0.1, 0.1, 0.2, 0.03); q.restore(); } }
  function lampen(q, F) { const { l, b } = F; for (const k of [-1, 1]) { oval(q, "#fff3c4", k * b * 0.33, -l / 2 + 0.045, 0.062, 0.032, k * 0.3); recht(q, "#8e1d18", k * b * 0.34 - 0.07, l / 2 - 0.055, 0.14, 0.04, 0.012); } recht(q, CHROM, -b * 0.3, -l / 2 - 0.012, b * 0.6, 0.022, 0.01); recht(q, CHROM, -b * 0.3, l / 2 - 0.012, b * 0.6, 0.022, 0.01); }
  // Fenster und Dach eines Personenwagens
  function kabine(q, F, farbe, dach = farbe) {
    const v = -F.l / 2 + F.vorn, h = F.l / 2 - F.hinten, k = F.dach / 2, e = Math.min(0.1, F.hinten * 0.5);
    eck(q, GLAS, [[-k * 0.86, v], [0, v - 0.03, k * 0.86, v], [k + 0.005, v + 0.12], [k + 0.005, h - e], [k * 0.84, h], [-k * 0.84, h], [-k - 0.005, h - e], [-k - 0.005, v + 0.12]]);
    eck(q, GLANZ, [[-k * 0.66, v + 0.028], [-k * 0.1, v + 0.01], [-k * 0.32, v + 0.11], [-k * 0.78, v + 0.11]]);
    recht(q, dach, -k + 0.03, v + 0.125, 2 * k - 0.06, h - v - 0.125 - Math.max(0.055, e * 0.9), 0.05);
    recht(q, "rgba(255,255,255,.28)", -k + 0.05, v + 0.145, 0.05, h - v - 0.2 - e * 0.9, 0.02);
  }
  // Was auf dem Dach mitfährt
  const LAST = {
    koffer: (q) => { recht(q, "#7a4526", -0.15, -0.06, 0.17, 0.13, 0.02); recht(q, "#2f6f73", 0.03, -0.04, 0.13, 0.2, 0.02); recht(q, "#c98b2c", -0.14, 0.09, 0.15, 0.17, 0.02); strich(q, "#2a1c18", 0.014, [[-0.17, 0.01], [0.17, 0.03]]); strich(q, "#2a1c18", 0.014, [[-0.17, 0.17], [0.17, 0.16]]); },
    kanu: (q) => { q.save(); q.rotate(0.05); eck(q, "#b8431f", [[0, -0.6], [0.15, -0.15, 0.1, 0.3], [0.07, 0.5, 0, 0.62], [-0.07, 0.5, -0.1, 0.3], [-0.15, -0.15, 0, -0.6]]); eck(q, "#e9b15d", [[0, -0.46], [0.09, -0.1, 0.06, 0.28], [0, 0.48, -0.06, 0.28], [-0.09, -0.1, 0, -0.46]]); for (const y of [-0.16, 0.1]) strich(q, "#6b3b1e", 0.026, [[-0.08, y], [0.08, y]]); strich(q, CREME, 0.014, [[-0.2, -0.02], [0.2, -0.02]]); q.restore(); },
    velo: (q) => { for (const k of [-1, 1]) { const x = k * 0.1; q.lineWidth = 0.02; q.strokeStyle = TINTE; for (const y of [-0.12, 0.2]) { q.beginPath(); q.ellipse(x, y, 0.03, 0.13, 0, 0, TAU); q.stroke(); } strich(q, k > 0 ? "#f0b429" : "#3aa6a0", 0.032, [[x, -0.14], [x - 0.02, 0.05], [x, 0.2]]); strich(q, CREME, 0.02, [[x - 0.07, -0.16], [x + 0.07, -0.16]]); } },
    matratze: (q) => { q.save(); q.rotate(-0.06); recht(q, "#f3ead6", -0.22, -0.3, 0.44, 0.64, 0.05); for (let i = 0; i < 5; i += 1) recht(q, "#8fb3c4", -0.22, -0.25 + i * 0.13, 0.44, 0.03); strich(q, "#c0392b", 0.018, [[-0.25, -0.1], [0.25, -0.1]]); strich(q, "#c0392b", 0.018, [[-0.25, 0.16], [0.25, 0.16]]); q.restore(); },
    ski: (q) => { for (let i = 0; i < 4; i += 1) strich(q, ["#d9402a", "#f0b429", "#2f8f8a", CREME][i], 0.034, [[-0.1 + i * 0.065, -0.42], [-0.1 + i * 0.065, 0.36]]); for (const y of [-0.1, 0.16]) strich(q, TINTE, 0.03, [[-0.17, y], [0.17, y]]); },
    tanne: (q) => { eck(q, "#1f5b41", [[0, -0.56], [0.16, -0.1], [0.1, -0.12], [0.2, 0.28], [0, 0.22], [-0.2, 0.28], [-0.1, -0.12], [-0.16, -0.1]]); for (let i = 0; i < 9; i += 1) strich(q, "#3f8a5c", 0.016, [[0, -0.44 + i * 0.07], [(i % 2 ? 1 : -1) * (0.05 + i * 0.013), -0.38 + i * 0.07]]); recht(q, "#6b3b1e", -0.03, 0.22, 0.06, 0.16); strich(q, CREME, 0.016, [[-0.2, 0.05], [0.2, 0.05]]); },
    sofa: (q) => { recht(q, "#8c2f4a", -0.24, -0.18, 0.48, 0.34, 0.06); recht(q, "#b6455f", -0.17, -0.1, 0.16, 0.22, 0.03); recht(q, "#b6455f", 0.01, -0.1, 0.16, 0.22, 0.03); recht(q, "#6d2036", -0.24, -0.2, 0.48, 0.09, 0.04); },
    gitarre: (q) => { oval(q, "#a85a22", 0, 0.16, 0.13, 0.12); oval(q, "#a85a22", 0, 0, 0.1, 0.1); rund(q, TINTE, 0, 0.08, 0.04); recht(q, "#4a2a18", -0.02, -0.34, 0.04, 0.34); },
    brot: (q) => { oval(q, "#c9782f", 0, 0.02, 0.17, 0.42); for (let i = 0; i < 4; i += 1) strich(q, "#f0c27a", 0.03, [[-0.09, -0.16 + i * 0.13], [0.09, -0.24 + i * 0.13]]); },
    glace: (q) => { eck(q, "#d39a4a", [[-0.16, -0.05], [0.16, -0.05], [0, 0.42]]); for (let i = 0; i < 3; i += 1) { strich(q, "#a86f2a", 0.012, [[-0.13 + i * 0.07, -0.03], [-0.02 + i * 0.03, 0.3]]); strich(q, "#a86f2a", 0.012, [[0.13 - i * 0.07, -0.03], [0.02 - i * 0.03, 0.3]]); } rund(q, "#f3d9c4", -0.09, -0.12, 0.12); rund(q, "#e0708a", 0.09, -0.12, 0.12); rund(q, "#8fc9a8", 0, -0.25, 0.12); },
    leiter: (q) => { for (const x of [-0.11, 0.03]) strich(q, "#c8ccd0", 0.022, [[x, -0.44], [x, 0.44]]); for (let i = 0; i < 8; i += 1) strich(q, "#c8ccd0", 0.018, [[-0.11, -0.38 + i * 0.11], [0.03, -0.38 + i * 0.11]]); recht(q, "#e0a126", 0.09, -0.3, 0.09, 0.56, 0.02); },
    streifen: (q) => { for (const x of [-0.07, 0.04]) recht(q, CREME, x, -0.34, 0.035, 0.72); },
    blumen: (q) => { for (let i = 0; i < 9; i += 1) rund(q, ["#f6efe2", "#e88a9c", "#f2c4cc"][i % 3], -0.1 + 0.1 * (i % 3), -0.1 + 0.1 * Math.floor(i / 3), 0.055); for (let i = 0; i < 4; i += 1) rund(q, "#3f8a5c", -0.05 + 0.1 * (i % 2), -0.05 + 0.1 * (i >> 1), 0.02); },
    nichts: () => {},
  };
  // Der Fuhrpark: Form, Lack, Dach, was obendrauf liegt
  const AUTOS = [
    ["klein", "#d9402a", "#f4e8cd", "nichts"], ["kombi", "#e5832b", null, "kanu"], ["rund", "#efe0bd", null, "koffer"], ["limo", "#2f8f8a", "#24726e", "nichts"], ["klein", "#f0b429", null, "ski"],
    ["kombi", "#6f8a3a", null, "velo"], ["limo", "#7fb7c6", "#f4e8cd", "nichts"], ["rund", "#b8431f", null, "matratze"], ["klein", "#3f6fb0", "#f4e8cd", "nichts"], ["kombi", "#8a5a34", "#a8764a", "tanne"],
    ["limo", "#e9dcc0", "#c9b48a", "sofa"], ["rund", "#4f9a86", "#f4e8cd", "nichts"], ["klein", "#c9557a", null, "gitarre"], ["pick", "#c8632b", null, "nichts"], ["limo", "#8f2b3a", null, "koffer"], ["kombi", "#d8d2c4", null, "ski"],
  ];
  const LIEFER = [["#f2ead8", "brot", "#d9402a"], ["#9fd0c4", "glace", "#f4e8cd"], ["#f0b429", "leiter", "#1d1b2b"], ["#e0e4e2", "nichts", "#2f6fb0"], ["#b8431f", "matratze", "#f4e8cd"]];
  const LASTER = ["plane", "tank", "holz", "vieh", "kies"];
  // Mit Schatten in der Richtung der Sonne, egal wie das Auto steht (pose: −1, 0, 1 = Schräglage)
  const LAGE = 0.3;
  function mitSchatten(name, w, h, pose, um, malen, hoch = 1) {
    return vorrat(`${name}|${pose}`, w, h, (q) => { q.save(); q.translate(SX * hoch, SY * hoch); q.rotate(pose * LAGE); um(q); q.fillStyle = SCHATTEN; q.fill(); q.restore(); q.rotate(pose * LAGE); malen(q); });
  }
  const gedreht = (name, w, h, pose, malen) => vorrat(`${name}|${pose}`, w, h, (q) => { q.rotate(pose * LAGE); malen(q); });
  // Der Name einer Karosserie: Art und Lack
  const modell = (v) => (v.art === "liefer" ? `liefer${v.lack % LIEFER.length}` : v.art === "laster" ? `laster${v.lack % LASTER.length}` : v.art === "auto" || v.art === "panne" ? `auto${v.lack % AUTOS.length}` : v.art);
  const HOCH = { liefer: 0.085, laster: 0.075, gespann: 0.05, cabrio: 0.02 };
  function unten(v, pose) {
    const art = v.art, n = modell(v), auto = (F, farbe, weiter) => mitSchatten(`u-${n}`, 1.3, 1.4, pose, (q) => blech(q, F, farbe).um(0), (q) => { raeder(q, F, pose); blech(q, F, farbe).flanke(); lampen(q, F); strich(q, ton2(farbe, 0.8), 0.014, [[-F.b * 0.3, -F.l / 2 + F.vorn - 0.02], [-F.b * 0.22, -F.l / 2 + 0.07]]); strich(q, ton2(farbe, 0.8), 0.014, [[F.b * 0.3, -F.l / 2 + F.vorn - 0.02], [F.b * 0.22, -F.l / 2 + 0.07]]); eck(q, "rgba(255,255,255,.3)", [[-F.b * 0.36, -F.l / 2 + 0.12], [-F.b * 0.24, -F.l / 2 + 0.07], [-F.b * 0.22, -F.l / 2 + F.vorn - 0.04], [-F.b * 0.34, -F.l / 2 + F.vorn - 0.04]]); weiter?.(q, F); });
    if (art === "auto" || art === "panne") { const [f, farbe] = AUTOS[v.lack % AUTOS.length]; return auto(FORM[f], farbe, f === "pick" ? (q, F) => { recht(q, "#5a3a22", -0.22, F.l / 2 - 0.43, 0.44, 0.38, 0.02); for (let i = 0; i < 7; i += 1) oval(q, ["#e5832b", "#d9402a", "#c98b2c"][i % 3], -0.14 + 0.14 * (i % 3), F.l / 2 - 0.34 + 0.12 * Math.floor(i / 3), 0.075, 0.065); } : null); }
    if (art === "draengler") return auto(FORM.flach, "#2b2a38", (q, F) => { for (const x of [-0.09, 0.03]) recht(q, "#e0a126", x, -F.l / 2 + 0.01, 0.06, F.l - 0.02); recht(q, "#15141d", -0.27, F.l / 2 - 0.07, 0.54, 0.07, 0.02); });
    if (art === "braut") return auto(FORM.limo, "#f3ead9", (q, F) => { strich(q, "#e88a9c", 0.03, [[-F.b * 0.42, -0.2], [0, -F.l / 2 + 0.03], [F.b * 0.42, -0.2]]); LAST.blumen(Object.assign(q, {})); });
    if (art === "gast") return auto(FORM.limo, "#31425e", (q, F) => strich(q, "#f6efe2", 0.028, [[-F.b * 0.42, -0.2], [0, -F.l / 2 + 0.03], [F.b * 0.42, -0.2]]));
    if (art === "cabrio") return auto({ ...FORM.flach, vorn: 0.34 }, "#c8342c", (q, F) => { recht(q, "#3a2018", -0.21, -0.15, 0.42, 0.5, 0.06); recht(q, "#d8b07a", -0.18, -0.02, 0.17, 0.2, 0.04); recht(q, "#d8b07a", 0.02, -0.02, 0.17, 0.2, 0.04); recht(q, "#d8b07a", -0.18, 0.2, 0.37, 0.13, 0.04); recht(q, GLANZ, -0.22, -0.19, 0.44, 0.035, 0.015); });
    if (art === "liefer") { const [farbe, , band] = LIEFER[v.lack % LIEFER.length], F = { l: 1.02, b: 0.6, r: 0.07, vorn: 0.2, hinten: 0.03, dach: 0.52 }; return mitSchatten(`u-${n}`, 1.4, 1.5, pose, (q) => ro(q, -0.3, -0.51, 0.6, 1.02, 0.07), (q) => { raeder(q, F, pose); blech(q, F, farbe).flanke(); lampen(q, F); recht(q, band, -0.3, -0.1, 0.035, 0.56); recht(q, band, 0.265, -0.1, 0.035, 0.56); recht(q, GLAS, -0.25, -0.42, 0.5, 0.13, 0.03); eck(q, GLANZ, [[-0.2, -0.41], [-0.05, -0.41], [-0.1, -0.31], [-0.22, -0.31]]); }, 1.35); }
    if (art === "laster") return mitSchatten(`u-${n}`, 1.5, 2.7, pose, (q) => ro(q, -0.35, -1.05, 0.7, 2.1, 0.05), (q) => { for (const k of [-1, 1]) for (const y of [-0.78, 0.3, 0.56, 0.82]) recht(q, GUMMI, k * 0.34 - 0.055, y - 0.11, 0.11, 0.22, 0.03); const kf = ["#2f6fb0", "#d9402a", "#e0a126", "#6f8a3a", "#e5832b"][v.lack % LASTER.length]; recht(q, "#2a2833", -0.3, -0.6, 0.6, 1.64, 0.02); recht(q, ton2(kf, 0.66), -0.33, -1.05, 0.66, 0.5, 0.07); recht(q, kf, -0.3, -1.02, 0.6, 0.44, 0.06); recht(q, GLAS, -0.28, -0.99, 0.56, 0.13, 0.03); eck(q, GLANZ, [[-0.22, -0.98], [-0.04, -0.98], [-0.1, -0.88], [-0.25, -0.88]]); for (const k of [-1, 1]) { oval(q, "#fff3c4", k * 0.23, -1.03, 0.07, 0.03); recht(q, "#8e1d18", k * 0.24 - 0.07, 1.01, 0.14, 0.04); recht(q, GUMMI, k * 0.37 - 0.035, -0.95, 0.07, 0.1, 0.02); } recht(q, { plane: "#e9dcc0", tank: "#8d969c", holz: "#4a3526", vieh: "#7a5a3a", kies: "#5b5f66" }[LASTER[v.lack % LASTER.length]], -0.34, -0.5, 0.68, 1.53, 0.04); }, 1.7);
    return null;
  }
  function oben(v, pose) {
    const art = v.art, n = modell(v);
    if (art === "auto" || art === "panne") { const [f, farbe, dach, last] = AUTOS[v.lack % AUTOS.length]; return gedreht(`o-${n}`, 1.1, 1.4, pose, (q) => { kabine(q, FORM[f], farbe, dach ? dach : ton2(farbe, 1.12)); q.translate(0, f === "kombi" ? 0.1 : 0.05); if (last !== "nichts") { q.save(); q.globalAlpha = 0.35; q.translate(0.03, 0.035); q.restore(); } LAST[last](q); }); }
    if (art === "draengler") return gedreht(`o-${n}`, 1, 1.2, pose, (q) => { kabine(q, FORM.flach, "#2b2a38", "#3a394a"); for (const x of [-0.09, 0.03]) recht(q, "#e0a126", x, -0.02, 0.06, 0.28); });
    if (art === "braut") return gedreht(`o-${n}`, 1, 1.2, pose, (q) => { kabine(q, FORM.limo, "#f3ead9", "#fffaf0"); q.translate(0, 0.02); LAST.blumen(q); });
    if (art === "gast") return gedreht(`o-${n}`, 1, 1.2, pose, (q) => { kabine(q, FORM.limo, "#31425e", "#3f5478"); });
    if (art === "liefer") { const [farbe, last, band] = LIEFER[v.lack % LIEFER.length]; return gedreht(`o-${n}`, 1.1, 1.3, pose, (q) => { recht(q, ton2(farbe, 0.8), -0.27, -0.29, 0.54, 0.78, 0.05); recht(q, ton2(farbe, 1.25), -0.25, -0.27, 0.5, 0.74, 0.04); recht(q, band, -0.25, 0.36, 0.5, 0.05); for (let i = 0; i < 3; i += 1) recht(q, "rgba(0,0,0,.07)", -0.25, -0.14 + i * 0.18, 0.5, 0.015); q.translate(0, 0.08); LAST[last](q); }); }
    if (art === "laster") return gedreht(`o-${n}`, 1.1, 2.3, pose, (q) => {
      const was = LASTER[v.lack % LASTER.length], kf = ["#2f6fb0", "#d9402a", "#e0a126", "#6f8a3a", "#e5832b"][v.lack % LASTER.length]; recht(q, ton2(kf, 1.18), -0.25, -0.84, 0.5, 0.25, 0.04);
      if (was === "plane") { recht(q, "#f4ead2", -0.33, -0.49, 0.66, 1.51, 0.03); for (let i = 0; i < 6; i += 1) recht(q, "rgba(120,90,50,.18)", -0.33, -0.3 + i * 0.25, 0.66, 0.02); recht(q, "#2f6fb0", -0.33, 0.02, 0.66, 0.34); eck(q, "#f4ead2", [[-0.2, 0.19], [0, 0.06], [0.2, 0.19], [0, 0.32]]); }
      else if (was === "tank") { recht(q, "#aeb7bb", -0.32, -0.48, 0.64, 1.5, 0.26); recht(q, "#dfe5e6", -0.2, -0.42, 0.14, 1.38, 0.07); for (let i = 0; i < 4; i += 1) { recht(q, "rgba(40,50,60,.28)", -0.32, -0.16 + i * 0.3, 0.64, 0.02); } for (let i = 0; i < 3; i += 1) { rund(q, "#6d777d", 0.02, -0.02 + i * 0.32, 0.085); rund(q, "#c9d0d2", 0.01, -0.03 + i * 0.32, 0.06); } }
      else if (was === "holz") { for (let i = 0; i < 6; i += 1) { const x = -0.27 + i * 0.108; recht(q, ["#9a6232", "#b57a40", "#8a552b"][i % 3], x - 0.052, -0.46 - streu(i) * 0.05, 0.1, 1.46 + streu(i, 2) * 0.1, 0.04); recht(q, "rgba(255,230,180,.3)", x - 0.035, -0.4, 0.02, 1.34); } for (const y of [-0.2, 0.3, 0.8]) strich(q, "#2a2833", 0.03, [[-0.35, y], [0.35, y]]); }
      else if (was === "vieh") { recht(q, "#c9a66a", -0.31, -0.46, 0.62, 1.46, 0.02); for (let i = 0; i < 3; i += 1) { const y = -0.2 + i * 0.47, x = (i % 2 ? 1 : -1) * 0.05; oval(q, i === 1 ? "#3a2a22" : "#8f5a34", x, y, 0.19, 0.2); oval(q, CREME, x + 0.06, y + 0.06, 0.09, 0.07); oval(q, i === 1 ? "#3a2a22" : "#8f5a34", x - 0.08, y - 0.2, 0.08, 0.1); oval(q, "#e6b9a0", x - 0.1, y - 0.28, 0.05, 0.04); for (const k of [-1, 1]) strich(q, CREME, 0.02, [[x - 0.08 + k * 0.06, y - 0.16], [x - 0.08 + k * 0.13, y - 0.22]]); } for (let i = 0; i < 4; i += 1) strich(q, "#5a3f26", 0.035, [[-0.32, -0.46 + i * 0.487], [0.32, -0.46 + i * 0.487]]); }
      else { recht(q, "#3f434a", -0.31, -0.46, 0.62, 1.46, 0.02); for (let i = 0; i < 46; i += 1) rund(q, ["#9b948a", "#b9b2a4", "#7d776f"][i % 3], -0.25 + 0.5 * streu(i, 5), -0.38 + 1.3 * streu(i, 9), 0.05 + 0.03 * streu(i, 3)); oval(q, "rgba(255,250,235,.25)", -0.05, 0.1, 0.16, 0.4); }
    });
    return null;
  }
  // Das Gespann: Zugwagen vorn, Wohnwagen hinten, mit Gelenk
  const zugwagen = (pose) => mitSchatten("zugwagen", 1.3, 1.4, pose, (q) => blech(q, FORM.kombi, "#5f7f8c").um(0), (q) => { const F = { ...FORM.kombi, l: 0.92 }; raeder(q, F, pose); blech(q, F, "#5f7f8c").flanke(); lampen(q, F); });
  const zugwagenDach = (pose) => gedreht("zugwagen-o", 1, 1.2, pose, (q) => kabine(q, { ...FORM.kombi, l: 0.92 }, "#5f7f8c", "#86a5b0"));
  const wohnwagen = (pose) => mitSchatten("wohnwagen", 1.5, 1.6, pose, (q) => ro(q, -0.33, -0.48, 0.66, 1.02, 0.12), (q) => { strich(q, "#3a3844", 0.05, [[-0.16, -0.42], [0, -0.66], [0.16, -0.42]]); for (const k of [-1, 1]) recht(q, GUMMI, k * 0.32 - 0.05, 0.02, 0.1, 0.2, 0.03); recht(q, "#b9a47c", -0.33, -0.48, 0.66, 1.02, 0.12); recht(q, "#e5832b", -0.33, -0.1, 0.03, 0.5); recht(q, "#e5832b", 0.3, -0.1, 0.03, 0.5); for (const k of [-1, 1]) recht(q, "#8e1d18", k * 0.22 - 0.06, 0.5, 0.12, 0.04); }, 1.5);
  const wohnwagenDach = (pose) => gedreht("wohnwagen-o", 1, 1.3, pose, (q) => { recht(q, "#f4ead2", -0.3, -0.45, 0.6, 0.96, 0.1); recht(q, "#e5832b", -0.3, 0.1, 0.6, 0.06); recht(q, "#c8632b", -0.3, 0.18, 0.6, 0.03); recht(q, "#9fb9bd", -0.12, -0.26, 0.24, 0.2, 0.03); recht(q, GLANZ, -0.1, -0.24, 0.08, 0.16, 0.02); rund(q, "#d8d3c8", 0.17, 0.34, 0.09); rund(q, "#a8a296", 0.17, 0.34, 0.03); recht(q, "rgba(255,255,255,.5)", -0.27, -0.38, 0.04, 0.8, 0.02); });

  // Die Ambulanz: unten das Blech, oben der Koffer mit der Zahl
  const ambulanzUnten = () => mitSchatten("ambulanz", 1.5, 2, 0, (q) => ro(q, -0.33, -0.68, 0.66, 1.36, 0.09), (q) => { const F = { l: 1.36, b: 0.66, r: 0.1 }; raeder(q, F, 0); blech(q, F, "#f8f3e6").flanke(); recht(q, "#e3482c", -0.33, -0.2, 0.05, 0.8); recht(q, "#e3482c", 0.28, -0.2, 0.05, 0.8); recht(q, GLAS, -0.27, -0.46, 0.54, 0.17, 0.04); eck(q, GLANZ, [[-0.22, -0.45], [-0.04, -0.45], [-0.1, -0.31], [-0.25, -0.31]]); recht(q, "#e3482c", -0.27, -0.63, 0.54, 0.1, 0.03); for (const k of [-1, 1]) { oval(q, "#fff6d2", k * 0.23, -0.655, 0.075, 0.035, k * 0.2); recht(q, "#8e1d18", k * 0.24 - 0.07, 0.63, 0.14, 0.045); recht(q, GUMMI, k * 0.37 - 0.035, -0.42, 0.07, 0.1, 0.02); } }, 1.5);
  const ambulanzOben = () => vorrat("ambulanz-o", 0.9, 1.3, (q) => { recht(q, "#cfc6b2", -0.3, -0.28, 0.6, 0.88, 0.05); recht(q, "#fffaf0", -0.28, -0.26, 0.56, 0.84, 0.04); recht(q, "#e3482c", -0.28, 0.5, 0.56, 0.08, 0.02); recht(q, "#2a2f45", -0.27, -0.27, 0.54, 0.13, 0.05); });

  // ---------------------------------------------------------------------------
  // Leute von oben: Kopf, Schultern, Arme. Gemalt wird, wo die Feder gerade steht (Blick nach −y).
  // ---------------------------------------------------------------------------
  function mensch(q, { hemd = "#d9402a", haar = "#3a2418", haut = HAUT[0], arme = null, lang = 0.13, schritt = null, hut = null, r = 1 } = {}) {
    q.lineCap = "round";
    if (schritt !== null) for (const k of [-1, 1]) oval(q, TINTE, k * 0.05 * r, Math.sin(schritt + (k > 0 ? Math.PI : 0)) * 0.09 * r, 0.032 * r, 0.065 * r);
    if (arme) arme.forEach((w, i) => { const k = i ? 1 : -1, x = k * 0.1 * r, hx = x + Math.sin(w) * lang * r * k, hy = -Math.cos(w) * lang * r; strich(q, hemd, 0.055 * r, [[x, 0], [hx, hy]]); rund(q, haut, hx, hy, 0.032 * r); });
    oval(q, hemd, 0, 0, 0.125 * r, 0.072 * r); rund(q, haut, 0, -0.022 * r, 0.064 * r); rund(q, hut || haar, 0, hut ? -0.008 * r : 0.006 * r, (hut ? 0.085 : 0.062) * r); if (hut) rund(q, ton2(hut, 0.8), 0, -0.008 * r, 0.05 * r);
  }
  const personFarbe = (n) => ({ hemd: ["#d9402a", "#2f8f8a", "#f0b429", "#f4e8cd", "#3f6fb0", "#c9557a", "#6f8a3a"][n % 7], haar: ["#3a2418", "#8a5a2c", "#d8b25a", "#1d1b2b", "#b9b2a4"][(n >> 2) % 5], haut: HAUT[(n >> 4) % HAUT.length] });

  // ---------------------------------------------------------------------------
  // Die Orte: Boden (ein Stück von BODEN_R Reihen, das sich wiederholt), Licht, was am Rand steht
  // ---------------------------------------------------------------------------
  const RAND = 2.6;
  // licht: [r, g, b, a] über allem · lampen: wie sehr Scheinwerfer und Fenster leuchten · regen
  const ORT = {
    felder: { asphalt: "#5d5b68", gasse: "#67646f", streifen: "#716d76", linie: "#f6ebd0", licht: [255, 205, 120, 0.07], lampen: 0, regen: 0 },
    see: { asphalt: "#62636d", gasse: "#6c6c75", streifen: "#77757c", linie: "#fbf1d9", licht: [255, 236, 190, 0.05], lampen: 0, regen: 0 },
    bau: { asphalt: "#5a5660", gasse: "#64606a", streifen: "#8d7b62", linie: "#f0a92b", licht: [255, 176, 70, 0.1], lampen: 0, regen: 0 },
    tunnel: { asphalt: "#4b4a57", gasse: "#555361", streifen: "#5c5965", linie: "#efe0bd", licht: [16, 12, 40, 0.36], lampen: 0.75, regen: 0 },
    berge: { asphalt: "#605a66", gasse: "#6a6370", streifen: "#746b73", linie: "#fbe6c4", licht: [238, 92, 40, 0.19], lampen: 0.3, regen: 0 },
    regen: { asphalt: "#474b5b", gasse: "#515566", streifen: "#585b6a", linie: "#dfe0dc", licht: [28, 40, 72, 0.36], lampen: 0.75, regen: 1 },
    stadt: { asphalt: "#4a485c", gasse: "#545168", streifen: "#5a576c", linie: "#f0e4c8", licht: [12, 12, 52, 0.5], lampen: 1, regen: 0 },
  };
  const ORTNR = Object.keys(ORT);
  function stimmung(r) {
    const a = ORT[kern.ortBei(r)], b = ORT[kern.ortBei(r + 5)]; if (a === b) return a;
    let t = 1; for (let i = 0; i < 10; i += 1) if (ORT[kern.ortBei(r + i * 0.5)] === b) { t = i / 10; break; }
    for (let i = 0; i < 8; i += 1) if (ORT[kern.ortBei(r + i * 0.5 + 0.5)] === b) break; const k = weich(1 - t), m = (x, y) => lerp(x, y, k); return { licht: a.licht.map((x, i) => m(x, b.licht[i])), lampen: m(a.lampen, b.lampen), regen: m(a.regen, b.regen) };
  }
  // Ein Stück Boden malen: q steht auf der Strasse, y von −L bis 0, es geht oben und unten nahtlos weiter.
  function* bodenMalen(q, ort) {
    const L = BODEN_R * REIHE, O = ORT[ort], X0 = Math.min(view.x0, -3) - 0.2, X1 = Math.max(view.x1, 3) + 0.2, seed = ORTNR.indexOf(ort) * 17 + 3;
    const quer = (f) => { for (const d of [-L, 0, L]) { q.save(); q.translate(0, d); f(); q.restore(); } };
    // Land links und rechts
    const land = { felder: ["#8fae4a", "#9bb850"], see: ["#2f93a8", "#d9c48a"], bau: ["#c49a5a", "#b88c4e"], tunnel: ["#3a3440", "#3a3440"], berge: ["#7c9a4c", "#6f8f48"], regen: ["#3f6a52", "#3a634e"], stadt: ["#3e3b52", "#3a374d"] }[ort];
    recht(q, land[0], X0, -L, -X0, L); recht(q, land[1], 0, -L, X1, L); yield;
    if (ort === "felder") { quer(() => { for (let i = 0; i < 4; i += 1) { const y = -L + i * L / 4, f = ["#d9b64a", "#7fa23f", "#a8c25a", "#c9a23c"]; recht(q, f[i], X0, y, -RAND - X0, L / 4); recht(q, f[(i + 2) % 4], RAND, y, X1 - RAND, L / 4); } }); for (let i = 0; i < 60; i += 1) { const y = -L * streu(i, seed), k = i % 2 ? 1 : -1, x = k * (RAND + 0.3 + (X1 - RAND) * streu(i, 7)); recht(q, "rgba(60,70,20,.16)", x, y, 0.5, 0.03); } for (let k = X0; k < X1; k += 0.16) if (Math.abs(k) > RAND + 0.35) recht(q, "rgba(70,60,10,.10)", k, -L, 0.04, L); }
    else if (ort === "see") { for (let i = 0; i < 70; i += 1) { const x = X0 + (-3.15 - X0) * streu(i, 1), y = -L * streu(i, 2); recht(q, i % 3 ? "rgba(255,255,255,.22)" : "rgba(12,70,92,.22)", x - 0.2, y, 0.25 + 0.3 * streu(i, 4), 0.025, 0.012); } for (let x = -3.15; x > -3.4; x -= 0.12) recht(q, x < -3.2 ? "rgba(255,255,255,.35)" : "#cbb98c", x, -L, 0.08, L); recht(q, "#cdb98a", -3.12, -L, 0.55, L); for (let i = 0; i < 50; i += 1) rund(q, "rgba(120,90,40,.16)", RAND + (X1 - RAND) * streu(i, 5), -L * streu(i, 6), 0.03 + 0.03 * streu(i)); }
    else if (ort === "bau") { for (let i = 0; i < 90; i += 1) { const k = i % 2 ? 1 : -1; oval(q, ["rgba(90,60,25,.20)", "rgba(255,225,160,.22)"][i % 3 ? 0 : 1], k * (RAND + 0.2 + (X1 - RAND) * streu(i, 3)), -L * streu(i, 4), 0.12 * streu(i) + 0.05, 0.06); } for (const k of [-1, 1]) for (const d of [0.55, 0.85]) recht(q, "rgba(80,50,20,.22)", k * (RAND + d) - 0.06, -L, 0.12, L); }
    else if (ort === "tunnel") { for (let i = 0; i < 80; i += 1) { const k = i % 2 ? 1 : -1, x = k * (RAND + 0.5 + (X1 - RAND) * streu(i, 3)), y = -L * 0.94 * streu(i, 4) - L * 0.03, a = 0.14 + 0.3 * streu(i, 8); eck(q, ["#453e4c", "#312c38", "#4e4655"][i % 3], [[x - a, y], [x - a * 0.3, y - a * 0.7], [x + a, y - a * 0.2], [x + a * 0.5, y + a * 0.6]]); } for (const k of [-1, 1]) { recht(q, "#8f8878", k > 0 ? RAND : -RAND - 0.24, -L, 0.24, L); recht(q, "#c9bd9f", k > 0 ? RAND + 0.04 : -RAND - 0.1, -L, 0.06, L); for (let i = 0; i < 8; i += 1) recht(q, "#6d6759", k > 0 ? RAND : -RAND - 0.24, -L + i * REIHE, 0.24, 0.03); } }
    else if (ort === "berge") { for (let i = 0; i < 80; i += 1) { const k = i % 2 ? 1 : -1, x = k * (RAND + 0.3 + (X1 - RAND) * streu(i, 3)), y = -L * streu(i, 4); if (i % 4) recht(q, "rgba(40,70,20,.22)", x, y, 0.16, 0.05, 0.02); else rund(q, ["#f6efe2", "#f0b429", "#c9557a"][(i >> 2) % 3], x, y, 0.025); } }
    else if (ort === "regen") { for (let i = 0; i < 70; i += 1) { const k = i % 2 ? 1 : -1; oval(q, i % 3 ? "rgba(15,35,30,.3)" : "rgba(170,200,210,.16)", k * (RAND + 0.3 + (X1 - RAND) * streu(i, 3)), -L * streu(i, 4), 0.1 + 0.2 * streu(i), 0.05 + 0.06 * streu(i, 2)); } }
    else { for (const k of [-1, 1]) { recht(q, "#6a667c", k > 0 ? RAND : -RAND - 0.62, -L, 0.62, L); for (let i = 0; i < 16; i += 1) recht(q, "rgba(20,18,40,.25)", k > 0 ? RAND : -RAND - 0.62, -L + i * L / 16, 0.62, 0.018); recht(q, "#8a869a", k > 0 ? RAND + 0.6 : -RAND - 0.64, -L, 0.04, L); } }
    yield;
    // Fahrbahn: Pannenstreifen, zwei Spuren, dazwischen die Gasse
    recht(q, O.streifen, -RAND, -L, 2 * RAND, L); recht(q, O.asphalt, -1.5, -L, 3, L); recht(q, O.gasse, -0.5, -L, 1, L);
    for (let i = 0; i < 420; i += 1) { const x = -2.5 + 5 * streu(i, seed), y = -L * streu(i, seed + 1); recht(q, i % 2 ? "rgba(255,248,230,.10)" : "rgba(16,12,28,.13)", x, y, 0.03 + 0.03 * streu(i, 3), 0.02); } yield;
    // Flickstellen, Risse, Ölflecken, Bremsspuren
    quer(() => { for (let i = 0; i < 5; i += 1) { const x = -2.2 + 4.2 * streu(i, seed + 5), y = -L * streu(i, seed + 6); recht(q, "rgba(20,16,34,.13)", x - 0.3, y - 0.3, 0.5 + 0.3 * streu(i), 0.5 + 0.5 * streu(i, 2), 0.03); oval(q, "rgba(16,12,28,.18)", x + 0.6, y + 0.4, 0.1 + 0.07 * streu(i, 4), 0.14); } q.lineWidth = 0.014; for (let i = 0; i < 4; i += 1) { let x = -2.3 + 4.4 * streu(i, seed + 8), y = -L * streu(i, seed + 9); const P = [[x, y]]; for (let n = 0; n < 7; n += 1) { x += (streu(n, i) - 0.5) * 0.22; y -= 0.17; P.push([x, y]); } strich(q, "rgba(16,12,28,.34)", 0.016, P); } for (let i = 0; i < 2; i += 1) { const x = i ? 0.9 : -1.15, y = -L * (0.2 + 0.5 * streu(i, seed + 2)); for (const k of [-0.17, 0.17]) recht(q, "rgba(14,10,24,.22)", x + k, y, 0.07, 1.5, 0.03); } });
    if (ort === "regen" || ort === "stadt") { q.globalAlpha = ort === "regen" ? 1 : 0.6; quer(() => { for (let i = 0; i < 12; i += 1) oval(q, "rgba(190,210,228,.13)", -2.3 + 4.6 * streu(i, 31), -L * streu(i, 32), 0.14 + 0.3 * streu(i, 33), 0.2 + 0.5 * streu(i, 34)); }); q.globalAlpha = 1; } yield;
    // Linien
    for (const k of [-1, 1]) { recht(q, O.linie, k * 1.5 - 0.035, -L, 0.07, L); recht(q, O.linie, k * 2.5 - 0.03, -L, 0.06, L); for (let i = 0; i < 8; i += 1) recht(q, O.linie, k * 0.5 - 0.03, -L + (i + 0.27) * REIHE, 0.06, 0.52); }
    if (ort === "tunnel") for (let i = 0; i < 4; i += 1) { const y = -L + (i + 0.5) * L / 4; for (const k of [-1, 1]) { const v = q.createRadialGradient(k * 1.9, y, 0.05, k * 1.9, y, 1.5); v.addColorStop(0, "rgba(255,206,110,.62)"); v.addColorStop(1, "rgba(255,190,90,0)"); q.fillStyle = v; q.fillRect(k * 1.9 - 1.5, y - 1.5, 3, 3); } }
    if (ort === "stadt") for (let i = 0; i < 2; i += 1) { const y = -L + (i + 0.5) * L / 2, k = i ? 1 : -1, v = q.createRadialGradient(k * 2.5, y, 0.05, k * 2.5, y, 2.1); v.addColorStop(0, "rgba(255,214,140,.55)"); v.addColorStop(1, "rgba(255,200,120,0)"); q.fillStyle = v; q.fillRect(k * 2.5 - 2.1, y - 2.1, 4.2, 4.2); }
    yield;
    // Leitplanke (im Tunnel und in der Stadt nicht)
    if (ort !== "tunnel" && ort !== "stadt" && ort !== "bau") for (const k of [-1, 1]) { const x = k * (RAND + 0.09); recht(q, SCHATTEN, x - 0.02, -L, 0.14, L); for (let i = 0; i < 8; i += 1) recht(q, "#77727c", x - 0.05, -L + (i + 0.5) * REIHE - 0.05, 0.1, 0.1); recht(q, "#b9b6b4", x - 0.055, -L, 0.11, L); recht(q, "#ece7da", x - 0.03, -L, 0.03, L); }
  }
  // Fertiges Bodenstück in der Richtung des Bildschirms; malt sich in Häppchen vor.
  const BODEN = new Map();
  function bodenBild(ort, sofort) {
    let b = BODEN.get(ort); if (!b) { const L = Math.round(BODEN_R * REIHE * view.S), c = view.quer ? leinwand(L, canvas.height) : leinwand(canvas.width, L), q = c.getContext("2d", { alpha: false }); if (view.quer) q.setTransform(0, view.S, -view.S, 0, 0, view.oy * view.dpr); else q.setTransform(view.S, 0, 0, view.S, view.ox * view.dpr, L); q.lineCap = "round"; b = { c, L, bau: bodenMalen(q, ort), fertig: false }; BODEN.set(ort, b); }
    while (!b.fertig) { b.fertig = Boolean(b.bau.next().done); if (!sofort) break; } return b;
  }
  function vormalen() { BILDER.clear(); BODEN.clear(); FERTIG = []; fertigPx = 0; const S = lauf(); bodenBild(kern.ortBei(S ? S.s : 0), true); }
  // Den nächsten Ort rechtzeitig vormalen, den vorletzten vergessen
  function bodenTakt() { const a = kern.ortBei(jetztS - 3), b = kern.ortBei(jetztS + K.SICHT + 1), c = kern.ortBei(jetztS + 24); for (const o of [b, c]) { const q = BODEN.get(o); if (!q?.fertig) { bodenBild(o, false); break; } } if (BODEN.size > 3) for (const o of BODEN.keys()) if (o !== a && o !== b && o !== c) { BODEN.delete(o); break; } }
  function bodenLegen() {
    // Stück für Stück von hinten nach vorn: je ein Ort und ein Stück des Musters
    const von = jetztS - view.y1 / REIHE - 0.1, bis = jetztS - view.y0 / REIHE + 0.1, R = view.S * REIHE, C = jetztS * R, ox = view.E, oy = view.F; let w = Math.round(R * von - C);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    for (let r = von; r < bis;) {
      const o = kern.ortBei(r), b = bodenBild(o, true), m = r - BODEN_R * Math.floor(r / BODEN_R); let n = Math.min(bis, r + BODEN_R - m); for (let i = Math.floor(r) + 1; i < n; i += 1) if (kern.ortBei(i) !== o) { n = i; break; }
      const w2 = Math.round(R * n - C), z = w2 - w, a = clamp(Math.round(R * m), 0, Math.max(0, b.L - z));
      if (z > 0) { if (view.quer) g.drawImage(b.c, a, 0, z, canvas.height, Math.round(ox) + w, Math.round(oy - view.oy * view.dpr), z, canvas.height); else g.drawImage(b.c, 0, b.L - a - z, canvas.width, z, Math.round(ox - view.ox * view.dpr), Math.round(oy) - w2, canvas.width, z); } w = w2; r = n + 1e-6;
    }
    g.imageSmoothingEnabled = true;
  }

  // ---------------------------------------------------------------------------
  // Was am Rand steht: [Breite, Höhe, unten, oben, wie hoch]
  // ---------------------------------------------------------------------------
  const krone = (q, r, f, seed) => { for (let i = 0; i < 9; i += 1) { const w = i / 9 * TAU; rund(q, f, Math.cos(w) * r * 0.62, Math.sin(w) * r * 0.62, r * (0.42 + 0.12 * streu(i, seed))); } rund(q, f, 0, 0, r * 0.7); };
  const baum = (r, f, seed) => [r * 3, r * 3, (q) => { q.save(); q.translate(SX * 2, SY * 2); krone(q, r, SCHATTEN.replace(".40", ".30"), seed); q.restore(); krone(q, r * 0.96, ton2(f, 0.68), seed); }, (q) => { krone(q, r * 0.86, f, seed + 1); q.save(); q.translate(-r * 0.16, -r * 0.18); krone(q, r * 0.52, ton2(f, 1.2), seed + 2); q.restore(); }, 0.14];
  const tanne = (r, f) => { const stern = (q, k, farbe) => { q.fillStyle = farbe; q.beginPath(); for (let i = 0; i < 18; i += 1) { const w = i / 18 * TAU, a = (i % 2 ? 0.62 : 1) * r * k; q.lineTo(Math.cos(w) * a, Math.sin(w) * a); } q.fill(); }; return [r * 3, r * 3, (q) => { q.save(); q.translate(SX * 2.4, SY * 2.4); stern(q, 1, "rgba(24,18,44,.3)"); q.restore(); stern(q, 1, ton2(f, 0.62)); stern(q, 0.8, ton2(f, 0.8)); }, (q) => { stern(q, 0.62, f); stern(q, 0.34, ton2(f, 1.25)); }, 0.2]; };
  const haus = (b, l, dach, licht) => [b + 1, l + 1, (q) => { recht(q, "rgba(24,18,44,.38)", -b / 2 + 0.28, -l / 2 + 0.3, b, l); recht(q, licht ? "#2d2940" : "#d8c49c", -b / 2, -l / 2, b, l); if (licht) for (let i = 0; i < 5; i += 1) for (const k of [-1, 1]) if (streu(i, k + l) > 0.35) recht(q, "#ffd27a", k > 0 ? b / 2 - 0.09 : -b / 2 + 0.01, -l / 2 + 0.12 + i * l / 5, 0.08, l / 9); }, (q) => { recht(q, ton2(dach, 0.78), 0, -l / 2, b / 2, l); recht(q, dach, -b / 2, -l / 2, b / 2, l); recht(q, ton2(dach, 1.25), -0.03, -l / 2, 0.06, l); for (let i = 1; i < 7; i += 1) recht(q, "rgba(30,10,10,.10)", -b / 2, -l / 2 + i * l / 7, b, 0.02); recht(q, "#8a5548", b * 0.16, -l * 0.3, 0.16, 0.16); recht(q, "#3a2622", b * 0.16 + 0.03, -l * 0.3 + 0.03, 0.1, 0.1); }, 0.13];
  const kuhBild = (q, f) => { oval(q, f, 0, 0, 0.16, 0.28); oval(q, CREME, 0.06, 0.08, 0.08, 0.1); oval(q, CREME, -0.07, -0.08, 0.05, 0.07); oval(q, f, 0, -0.33, 0.075, 0.1); oval(q, "#e6b9a0", 0, -0.41, 0.05, 0.035); for (const k of [-1, 1]) { strich(q, CREME, 0.022, [[k * 0.05, -0.28], [k * 0.12, -0.33]]); oval(q, f, k * 0.11, -0.27, 0.05, 0.025, k * 0.5); } strich(q, f, 0.022, [[0, 0.26], [0.07, 0.38]]); };
  const DING = {
    baum1: baum(0.46, "#6f9a3a", 1), baum2: baum(0.36, "#8aa83e", 4), busch: baum(0.24, "#7c9f45", 9), platane: baum(0.5, "#5f9a58", 6), dunkel: baum(0.42, "#3f7358", 3), tanne1: tanne(0.44, "#3f7a4f"), tanne2: tanne(0.34, "#4c8a56"), tanne3: tanne(0.46, "#2c5a4a"),
    ballen: [1, 1, (q) => { oval(q, SCHATTEN, 0.1, 0.11, 0.25, 0.25); rund(q, "#b88a2c", 0, 0, 0.25); }, (q) => { rund(q, "#e0b64a", 0, 0, 0.22); q.lineWidth = 0.02; q.strokeStyle = "#a87c24"; for (const r of [0.06, 0.12, 0.18]) { q.beginPath(); q.arc(0, 0, r, 0, TAU); q.stroke(); } }, 0.05],
    kuh: [1, 1.2, (q) => { q.save(); q.translate(0.07, 0.08); oval(q, SCHATTEN, 0, 0, 0.17, 0.3); q.restore(); kuhBild(q, "#8f5a34"); }, null, 0], kuh2: [1.2, 1.2, (q) => { q.rotate(1.9); q.save(); q.translate(0.08, -0.04); oval(q, SCHATTEN, 0, 0, 0.17, 0.3); q.restore(); kuhBild(q, "#3f322c"); }, null, 0],
    hof: haus(1.1, 1.5, "#b5502f", false), chalet: haus(0.95, 1.1, "#7a4a2b", false), block1: haus(1.15, 1.7, "#4b5578", true), block2: haus(0.95, 1.3, "#6b4560", true), block3: haus(1.3, 1.25, "#3f5f6c", true),
    boot: [1, 1.5, (q) => { oval(q, "rgba(10,50,70,.3)", 0.12, 0.16, 0.14, 0.4); eck(q, "#f4ead2", [[0, -0.42], [0.2, -0.05, 0.13, 0.36], [-0.13, 0.36], [-0.2, -0.05, 0, -0.42]]); eck(q, "#b57a40", [[0, -0.28], [0.1, 0, 0.07, 0.28], [-0.07, 0.28], [-0.1, 0, 0, -0.28]]); }, (q) => { eck(q, "#fffaf0", [[0, -0.34], [0.32, 0.12], [0, 0.24]]); eck(q, "#e3482c", [[0, -0.34], [-0.17, -0.02], [0, 0.06]]); }, 0.1],
    pedalo: [1, 1, (q) => { oval(q, "rgba(10,50,70,.3)", 0.08, 0.1, 0.22, 0.26); for (const k of [-1, 1]) recht(q, "#f0b429", k * 0.13 - 0.06, -0.27, 0.12, 0.54, 0.06); recht(q, "#c98b2c", -0.13, -0.12, 0.26, 0.26, 0.03); q.save(); q.translate(-0.07, 0.02); mensch(q, { hemd: "#d9402a", r: 0.7 }); q.translate(0.15, 0); mensch(q, { hemd: "#3f6fb0", haar: "#d8b25a", r: 0.7 }); q.restore(); }, null, 0],
    schwimmer: [0.8, 0.8, (q) => { q.lineWidth = 0.016; q.strokeStyle = "rgba(255,255,255,.5)"; for (const r of [0.14, 0.22]) { q.beginPath(); q.ellipse(0, 0.05, r, r * 0.8, 0, 0, TAU); q.stroke(); } strich(q, HAUT[0], 0.04, [[-0.16, -0.06], [0, 0.04], [0.16, -0.06]]); rund(q, "#e3482c", 0, -0.02, 0.065); }, null, 0],
    schirm: [1.1, 1.1, (q) => { oval(q, SCHATTEN, 0.16, 0.18, 0.3, 0.3); recht(q, "#3aa6a0", -0.35, 0.02, 0.22, 0.44, 0.02); q.save(); q.translate(-0.24, 0.22); mensch(q, { hemd: HAUT[0], haar: "#3a2418", r: 0.8 }); recht(q, "#d9402a", -0.06, 0.06, 0.12, 0.06); q.restore(); }, (q) => { for (let i = 0; i < 8; i += 1) { q.fillStyle = i % 2 ? "#f4ead2" : "#e3482c"; q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 0.3, i / 8 * TAU, (i + 1) / 8 * TAU); q.fill(); } rund(q, "#b5502f", 0, 0, 0.03); }, 0.07],
    tuch: [1, 1, (q) => { recht(q, "#f0b429", -0.16, -0.26, 0.32, 0.56, 0.02); for (let i = 0; i < 4; i += 1) recht(q, "#f4ead2", -0.16, -0.2 + i * 0.14, 0.32, 0.05); oval(q, "#c98d63", 0, 0.02, 0.09, 0.16); recht(q, "#2f6f73", -0.08, 0.06, 0.16, 0.07); rund(q, "#8a5a2c", 0, -0.17, 0.06); }, null, 0],
    bagger: [2, 2, (q) => { q.save(); q.translate(0.16, 0.18); recht(q, SCHATTEN, -0.36, -0.32, 0.72, 0.8); q.restore(); for (const k of [-1, 1]) { recht(q, "#2a2833", k * 0.26 - 0.1, -0.36, 0.2, 0.84, 0.05); for (let i = 0; i < 7; i += 1) recht(q, "#4a4656", k * 0.26 - 0.1, -0.32 + i * 0.11, 0.2, 0.03); } recht(q, "#c98b2c", -0.22, -0.2, 0.44, 0.5, 0.04); }, (q) => { q.rotate(-0.5); recht(q, "#f0b429", -0.27, -0.14, 0.54, 0.56, 0.06); recht(q, GLAS, -0.24, -0.12, 0.2, 0.24, 0.03); strich(q, "#d99a1e", 0.12, [[0.1, -0.1], [0.12, -0.75]]); strich(q, "#a8741a", 0.05, [[0.1, -0.1], [0.12, -0.7]]); recht(q, "#4a4656", 0, -0.95, 0.26, 0.22, 0.04); }, 0.07],
    sand: [1.4, 1.2, (q) => { oval(q, SCHATTEN, 0.12, 0.12, 0.46, 0.34); oval(q, "#b98a48", 0, 0, 0.46, 0.34); }, (q) => { oval(q, "#dcb26a", -0.03, -0.03, 0.34, 0.23); oval(q, "#efcf92", -0.08, -0.07, 0.17, 0.1); }, 0.08],
    klo: [0.8, 0.8, (q) => { recht(q, SCHATTEN, -0.1, -0.08, 0.4, 0.42); recht(q, "#236a68", -0.19, -0.19, 0.38, 0.38, 0.03); }, (q) => { recht(q, "#3aa6a0", -0.19, -0.19, 0.38, 0.38, 0.05); recht(q, "#8fd0c8", -0.13, -0.13, 0.26, 0.26, 0.03); }, 0.1],
    fels: [1.3, 1.2, (q) => { eck(q, SCHATTEN, [[-0.3, 0.1], [0, -0.2], [0.5, 0], [0.44, 0.42], [0, 0.46]]); eck(q, "#7a7072", [[-0.4, 0.05], [-0.2, -0.34], [0.2, -0.3], [0.4, 0.05], [0.2, 0.32], [-0.24, 0.3]]); }, (q) => { eck(q, "#a89a94", [[-0.3, 0], [-0.16, -0.26], [0.14, -0.22], [0.1, 0.05], [-0.12, 0.14]]); eck(q, "#c9b8aa", [[-0.22, -0.05], [-0.12, -0.2], [0.06, -0.17], [-0.04, -0.02]]); }, 0.06],
    laterne: [0.9, 0.9, (q) => { strich(q, SCHATTEN, 0.05, [[0, 0], [0.3, 0.32]]); rund(q, "#2a2833", 0, 0, 0.06); }, (q) => { strich(q, "#3a3848", 0.05, [[0, 0], [0, 0]]); rund(q, "#57536a", 0, 0, 0.11); rund(q, "#ffe2a0", 0, 0, 0.075); }, 0.14],
  };
  const AMRAND = {
    felder: [["baum1", "ballen", "busch", "kuh", "baum2", "ballen", "kuh2", "hof", "busch", "baum1"], null, 0.5], see: [["platane", "schirm", "tuch", "platane", "schirm", "busch", "tuch"], ["boot", "schwimmer", "pedalo", "boot", "schwimmer"], 0.5], bau: [["sand", "bagger", "klo", "sand", "fels", "sand"], null, 0.55],
    tunnel: [[], null, 0], berge: [["tanne1", "tanne2", "fels", "tanne1", "kuh", "chalet", "tanne2", "kuh2"], null, 0.62], regen: [["tanne3", "dunkel", "tanne3", "fels", "tanne3", "chalet"], null, 0.7], stadt: [["block1", "block2", "block3"], null, 0.72],
  };
  // Was in dieser Reihe am Rand steht, steht immer dort.
  function ding(r, q, c) {
    const o = kern.ortBei(r), [rechts, links, dichte] = AMRAND[o], l = q < 0 && links ? links : rechts; if (!l.length || streu(r * 3 + c, q * 7 + 2) > dichte || kern.ortBei(r + 1) !== o || kern.ortBei(r - 1) !== o) return null;
    const nr = Math.floor(streu(r * 5 + c, q * 3 + 1) * l.length), name = l[nr], breit = DING[name][0] - 0.9, x = q * (RAND + (o === "stadt" ? 1.0 : 0.42) + (q < 0 && links ? 0.75 : 0) + Math.max(0, breit) * 0.45 + c * 1.35 + streu(r + c, 9) * 0.3); return [name, x, r + streu(r, c + 4) * 0.4];
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild; x quer, r in Reihen: sie bleiben auf der Strasse liegen)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 240; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, r, vx, vr, leben, gr, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.r = r; p.vx = vx; p.vr = vr; p.max = p.leben = leben; p.gr = gr; p.f = farbe; p.bremse = o.bremse ?? 2.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0; p.wachs = o.wachs || 0;
  }
  const ZAHLEN = [];
  function zahl(text, x, r, farbe = "#fff", gr = 0.5) { if (!state.stumm && !state.demo) { for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) if (Math.abs(ZAHLEN[i].r - r) < 0.6 && Math.abs(ZAHLEN[i].x - x) < 0.6) ZAHLEN.splice(i, 1); ZAHLEN.push({ text, x, r, farbe, gr, t: 0 }); if (ZAHLEN.length > 12) ZAHLEN.shift(); } }
  // Bremsspuren bleiben eine Weile liegen
  const SPUREN = []; function spur(v) { SPUREN.push({ x0: v.vsp, r0: v.vr + v.l / 2, x1: v.sp, r1: v.r + v.l / 2, d: v.d, l: v.l }); if (SPUREN.length > 26) SPUREN.shift(); }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vr *= b; p.x += p.vx * dt; p.r += p.vr * dt; p.w += p.wd * dt; p.gr += p.wachs * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.75) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, yVon(p.r)), r = Math.max(0.5, p.gr * view.s); g.globalAlpha = Math.min(1, p.leben / p.max * 1.6); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  // Zahlen stehen immer aufrecht, auch wenn die Strasse quer liegt.
  function maleZahlen() {
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [X, Y] = zuBild(q.x, yVon(q.r)), k = q.t < 0.1 ? 0.7 + q.t * 5 : q.t < 0.2 ? 1.2 - (q.t - 0.1) * 2 : 1, y = Math.max(view.oben + 12, Y - weich(q.t * 1.3) * view.s * 0.45), gr = Math.max(14, q.gr * view.s) * k; g.globalAlpha = clamp((0.75 - q.t) * 5, 0, 1); g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = Math.max(3, gr * 0.22); g.strokeStyle = "rgba(24,18,44,.82)"; const hb = g.measureText(q.text).width / 2 + 4, x = clamp(X, hb, view.cssW - hb); g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Wo ein Fahrzeug im Bild gerade steht
  // ---------------------------------------------------------------------------
  const WEICHT_S = 0.26, KLEMMT = new Map(), drittel = (nr) => Math.floor(3 * streu(nr, 3));
  const L0 = { x: 0, r: 0, w: 0, pose: 0, rollt: 1, ruht: true };
  function lage(S, v, f) {
    const t = (S.tick + f - v.ab) / HZ, u = clamp(t / WEICHT_S, 0, 1), k = 1 - (1 - u) * (1 - u) * (1 - u), zieht = v.d && !v.weg, ruhe = v.art === "gespann" ? 0.5 : 1;
    const versatz = (w) => (w ? v.d * 0.09 : -v.d * 0.03), war = v.ab > 0 && v.wach <= 0 && (v.vsp !== v.sp || v.vr !== v.r);
    let x = v.sp + (v.weg ? (v.d ? v.d * 0.09 : 0) : versatz(false)), r = v.r, w = v.weg && v.d ? v.d * (0.05 + 0.025 * drittel(v.nr)) : zieht ? v.d * LAGE * ruhe : 0.025 * (drittel(v.nr) - 1), ruht = true;
    if (war && u < 1) { ruht = false; const x0 = v.vsp + versatz(false); x = lerp(x0, x, k); r = lerp(v.vr, v.r, k); if (v.d) w = lerp(v.d * LAGE, w, k) + v.d * 0.32 * ruhe * Math.sin(u * Math.PI); }
    else if (war && t < 0.56) { ruht = false; const a = Math.sin((t - WEICHT_S) * 24) * Math.exp(-(t - WEICHT_S) * 8); if (v.d) { w += a * 0.05 * v.d; x += a * 0.02 * v.d; } else r += a * 0.02; }
    if (v.art === "cabrio" && v.wach < K.SCHLAF && v.sp === 0 && t < 0.4) r += Math.sin(t * 40) * 0.025 * (1 - t / 0.4);
    // Verkeilt: er steht schräg am anderen, beide ruckeln
    if (S.tick < v.sperre) { ruht = false; const q = KLEMMT.get(v.nr), a = (S.tick + f - (v.sperre - K.VERKEILT)) / HZ, z = Math.sin(a * 46 + v.nr) * 0.012 * (1.2 - a); w += z * 1.6; if (q && q.tick === v.sperre - K.VERKEILT) { const s = a < 0.07 ? a / 0.07 : a > 0.8 ? (1 - a) / 0.2 : 1 - 0.25 * Math.min(1, (a - 0.07) * 8); if (q.d) { x += q.d * 0.25 * s + z; w += q.d * 0.1 * s; } else r += 0.16 * s; } }
    // Der Luftstoss, wenn die Ambulanz vorbeizieht
    const nach = (jetztS - r - 0.4 * v.l) / Math.max(1, S.v); if (nach > 0 && nach < 0.8 && !v.fest && !ruhig()) { const a = Math.sin(nach * 27 + v.nr) * Math.exp(-nach * 5); if (nach < 0.4) { ruht = false; w += a * 0.05 * (1 - nach * nach * 6.25); } x += Math.abs(a) * 0.03 * Math.sign(v.sp || 1); }
    L0.x = x; L0.r = r; L0.w = w; L0.pose = w > LAGE * 0.5 ? 1 : w < -LAGE * 0.5 ? -1 : 0; L0.rollt = u; L0.ruht = ruht; return L0;
  }
  // Mitte eines Fahrzeugs: seine Reihen zählen vom Heck.
  const mitteR = (r, l) => r + l / 2;
  function legeWagen(b, x, r, w, pose, h = 0, ruht = false) { if (!b) return; let y = yVon(r); if (h) { const X = hochX(x, h); y = hochY(y, h); x = X; } const rest = w - pose * LAGE; if (rest < 0.006 && rest > -0.006) legeGerade(b, x, y); else if (ruht && view.S <= 330) legeFertig(b, x, y, rest); else {
      // Mitten in der Bewegung, auf grossen scharfen Bildschirmen: ohne Glättung gedreht, das ist fast halb so teuer, und bei diesem Tempo sieht man es nicht.
      const roh = view.S > 220 && view.dpr > 1.7; stelle(x, y, rest); if (roh) g.imageSmoothingEnabled = false; lege(b); if (roh) g.imageSmoothingEnabled = true;
    }
  }

  // Wer nur leise schwankt (die Ambulanz und wer ihr folgt): in feinen Stufen fertig gedreht
  function legeSacht(b, x, y, w) { if (w < 0.11 && w > -0.11 && view.S <= 330) legeFertig(b, x, y, Math.round(w * 200) / 200); else { stelle(x, y, w); lege(b); } }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0, R = view.S * REIHE;
    jetztS = Math.round(lerp(S.ps, S.s, f) * R) / R;
    view.E = Math.round((view.ox + Math.sin(state.zeit * 71) * wackel) * view.dpr); view.F = Math.round((view.oy + Math.cos(state.zeit * 57) * wackel) * view.dpr);
    bildNr += 1; bodenTakt(); maleWelt(S, f); maleZahlen(); maleHinweis();
  }
  const SICHTBAR = [];
  function maleWelt(S, f) {
    const M = stimmung(jetztS + 2), zeit = state.zeit, licht = M.lampen, r0 = jetztS - view.y1 / REIHE - 2.2, r1 = jetztS - view.y0 / REIHE + 1;
    bodenLegen();
    maleGrenzen(r0, r1);
    maleSpuren(S);
    // Am Rand: erst was am Boden liegt, die Kronen und Dächer kommen ganz am Schluss darüber
    const bahnen = clamp(Math.ceil((Math.max(-view.x0, view.x1) - 2.9) / 1.35), 1, 4);
    for (let r = Math.ceil(r1); r >= r0 - 1; r -= 1) for (const q of [-1, 1]) for (let c = 0; c < bahnen; c += 1) { const d = ding(r, q, c); if (d) { const D = DING[d[0]]; legeGerade(vorrat(`d-${d[0]}-u`, D[0], D[1], D[2]), d[1], yVon(d[2])); } }
    // Die Autos, von vorn nach hinten und von links nach rechts: So fällt der Schatten nie auf das nächste.
    SICHTBAR.length = 0; const hinten = jetztS - view.y1 / REIHE - 0.25, vorn = jetztS - view.y0 / REIHE + 0.2; for (const v of S.f) if (v.r + v.l > hinten && v.r < vorn) { const q = lage(S, v, f); SICHTBAR.push({ v, x: q.x, r: q.r, w: q.w, pose: q.pose, ruht: q.ruht, t: (S.tick + f - v.ab) / HZ }); }
    SICHTBAR.sort((a, b) => b.r - a.r || a.x - b.x);
    for (const q of SICHTBAR) { const { v } = q; if (v.art === "sperre") maleSperre(q); else if (v.art === "szene") maleSzene(q, zeit); else if (v.art === "gespann") gespannMalen(q, false); else { legeWagen(unten(v, q.pose), q.x, mitteR(q.r, v.l), q.w, q.pose, 0, q.ruht); maleBlinker(S, q, zeit); } }
    for (const q of SICHTBAR) if (q.v.art === "gast" || q.v.art === "braut") maleBand(S, q);
    maleStreifen(S, zeit); maleVerfolger(S, zeit);
    if (!S.aus || !bild.unfall) maleAmbulanz(S, 0, jetztS, 0, zeit);
    for (const q of SICHTBAR) { const { v } = q; if (v.fest && v.art !== "panne") continue; if (v.art === "gespann") gespannMalen(q, true); else if (v.art === "cabrio") maleSchlaefer(S, q, zeit); else legeWagen(oben(v, q.pose), q.x, mitteR(q.r, v.l), q.w, q.pose, HOCH[v.art] || 0.045, q.ruht); if (v.art === "panne") malePanne(q, zeit); if (!v.fest) maleFahrer(S, q, zeit); }
    if (S.aus && bild.unfall) maleUnfall(S, zeit);
    maleTeile();
    for (let r = Math.ceil(r1); r >= r0 - 1; r -= 1) { for (const q of [-1, 1]) for (let c = 0; c < bahnen; c += 1) { const d = ding(r, q, c); if (d && DING[d[0]][3]) { const D = DING[d[0]], x = hochX(d[1], D[4]), y = hochY(yVon(d[2]), D[4]); legeGerade(vorrat(`d-${d[0]}-o`, D[0], D[1], D[3]), x, y); } } maleSteg(r, zeit); }
    maleStorch(S, zeit);
    // Tageslicht, dann die Lampen hinein
    const [lr, lg, lb, la] = M.licht; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(${lr | 0},${lg | 0},${lb | 0},${la})`; g.fillRect(0, 0, canvas.width, canvas.height);
    // An einem Ort sind die Lampen schon in ihrer Stärke vorgemalt; nur wo zwei Orte ineinander übergehen, blendet das Bild sie ein.
    if (licht > 0.04) { const k = M.asphalt ? licht : 1, hinten = ruecklicht(k), vorn = scheinwerfer(k); g.globalAlpha = M.asphalt ? 1 : licht; for (const q of SICHTBAR) { const { v } = q; if (v.fest) continue; const h = v.l * REIHE / 2 - 0.09, sh = Math.sin(q.w) * h, ch = Math.cos(q.w) * h, y = yVon(mitteR(q.r, v.l)), w = Math.round(q.w * 40) / 40; legeFertig(hinten, q.x - sh, y + ch, w); legeFertig(vorn, q.x + sh, y - ch, w); } }
    g.globalCompositeOperation = "lighter";
    maleBlaulicht(S, licht); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    if (M.regen > 0.05) maleRegen(M.regen, zeit); maleDachzahl(S);
  }
  // Wo ein Ort in den nächsten übergeht, liegt eine Fuge quer über die Strasse; der Tunnel hat ein Portal.
  function maleGrenzen(r0, r1) {
    for (let r = Math.floor(r0); r <= r1; r += 1) { const a = kern.ortBei(r - 1), b = kern.ortBei(r); if (a === b || r <= 0) continue; stelle(0, yVon(r)); const X = Math.max(-view.x0, view.x1) + 0.3;
      if (a === "tunnel" || b === "tunnel") { recht(g, "rgba(24,18,44,.4)", -X, a === "tunnel" ? -0.5 : 0, 2 * X, 0.5); recht(g, "#8f8878", -X, -0.16, X - 2.5, 0.32); recht(g, "#8f8878", 2.5, -0.16, X - 2.5, 0.32); recht(g, "#d8ccae", -X, -0.12, X - 2.5, 0.12); recht(g, "#d8ccae", 2.5, -0.12, X - 2.5, 0.12); }
      recht(g, "#8f8a88", -X, -0.1, 2 * X, 0.2); recht(g, "#2a2634", -2.6, -0.035, 5.2, 0.07); for (let i = 0; i < 26; i += 1) recht(g, "#b9b3aa", -2.6 + i * 0.2, i % 2 ? -0.06 : 0, 0.1, 0.06); }
  }
  function maleSpuren(S) { const hinten = jetztS - view.y1 / REIHE - 0.6; for (const q of SPUREN) { if (Math.max(q.r0, q.r1) < hinten) continue; stelle(0, 0); g.lineCap = "round"; g.lineWidth = 0.055; g.strokeStyle = "rgba(18,12,30,.26)"; for (const k of [-0.18, 0.18]) { const a = yVon(q.r0), b = yVon(q.r1); g.beginPath(); if (q.d) { g.moveTo(q.x0 + k, a + 0.28); g.bezierCurveTo(q.x0 + k, a, q.x1 + k, b + 0.3, q.x1 + k + q.d * 0.09, b); } else { g.moveTo(q.x0 + k, a + q.l * 0.3); g.lineTo(q.x1 + k, b); } g.stroke(); } } }
  // Der Blinker zeigt, wohin er will; wer schon ausgewichen ist, hat beide an.
  function maleBlinker(S, q, zeit) {
    const { v } = q; if (v.fest || (!v.d && !v.weg)) return; const an = ((zeit * 1.5 + streu(v.nr, 1)) % 1) < 0.5; if (!an) return;
    const b = 0.25, l = v.art === "cabrio" || v.art === "draengler" ? 0.44 : 0.4; const c = Math.cos(q.w), s = Math.sin(q.w), my = yVon(mitteR(q.r, v.l)), lampe = vorrat("blinker", 0.2, 0.2, (k) => { rund(k, "rgba(255,170,40,.4)", 0, 0, 0.075); rund(k, "#ffc14a", 0, 0, 0.038); }); for (const k of v.weg ? [-1, 1] : [v.d]) for (const y of [-l, l]) legeGerade(lampe, q.x + c * k * b - s * y, my + s * k * b + c * y);
  }
  function maleBand(S, q) {
    const nach = SICHTBAR.find((o) => o.v.zug === q.v.zug && o.v.r === q.v.r - 1); if (!nach) { stelle(q.x, yVon(q.r + 0.05), q.w); for (let i = 0; i < 3; i += 1) { const a = Math.sin(state.zeit * 9 + i) * 0.04; strich(g, "#d8d3c8", 0.014, [[-0.1 + i * 0.1, 0], [-0.12 + i * 0.12 + a, 0.16]]); rund(g, "#c9c4b8", -0.12 + i * 0.12 + a, 0.18, 0.03); } return; }
    const a = [q.x, yVon(q.r + 0.08)], b = [nach.x, yVon(nach.r + 0.92)]; stelle(0, 0); g.strokeStyle = "#fffaf0"; g.lineWidth = 0.045; g.beginPath(); g.moveTo(a[0] - 0.16, a[1] - 0.05); g.quadraticCurveTo((a[0] + b[0]) / 2 - 0.2, (a[1] + b[1]) / 2, b[0] - 0.16, b[1] + 0.05); g.moveTo(a[0] + 0.16, a[1] - 0.05); g.quadraticCurveTo((a[0] + b[0]) / 2 + 0.2, (a[1] + b[1]) / 2, b[0] + 0.16, b[1] + 0.05); g.stroke(); rund(g, "#e88a9c", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.06);
  }
  function gespannMalen(q, dach) {
    // Der Wohnwagen folgt dem Zugwagen etwas später und etwas schräger.
    const { v, x, r, w, pose } = q, c = Math.cos(w), s = Math.sin(w), vorn = 0.5, hx = x + s * vorn * REIHE, hr = r + 1 + vorn * c, nachW = w + (v.weg ? 0 : v.d * 0.1), p2 = nachW > LAGE * 0.5 ? 1 : nachW < -LAGE * 0.5 ? -1 : 0, wx = x - Math.sin(nachW) * 0.42, wr = r + 1 - 0.5;
    if (!dach) { legeWagen(wohnwagen(p2), wx, wr, nachW, p2, 0, q.ruht); legeWagen(zugwagen(pose), hx, hr, w, pose, 0, q.ruht); maleBlinker({}, { v: { ...v, l: 0 }, x: hx, r: hr, w }, state.zeit); } else { legeWagen(wohnwagenDach(p2), wx, wr, nachW, p2, 0.1, q.ruht); legeWagen(zugwagenDach(pose), hx, hr, w, pose, 0.045, q.ruht); }
  }
  // Der Fahrer im Cabrio: schläft unterm Hut, ein Bein über der Tür; jeder Tipp weckt ihn ein Stück.
  function maleSchlaefer(S, q, zeit) {
    const { v, x, r, w } = q, n = v.wach, t = q.t; stelle(x, yVon(mitteR(r, 1)), w); g.lineCap = "round"; g.translate(-0.095, 0.08);
    if (n >= K.SCHLAF) { const a = Math.sin(zeit * 2.2 + v.nr) * 0.006; strich(g, "#31425e", 0.07, [[-0.02, -0.06], [-0.13, -0.13], [-0.24, -0.1]]); rund(g, "#7a4526", -0.26, -0.1, 0.04); strich(g, "#31425e", 0.07, [[0.03, -0.06], [0.04, -0.2]]); for (const k of [-1, 1]) strich(g, HAUT[0], 0.045, [[k * 0.1, 0.02], [k * 0.14, 0.12], [k * 0.04, 0.13]]); oval(g, CREME, 0, 0.01, 0.12 + a, 0.1 + a); rund(g, "#e0b64a", 0, 0.1, 0.1); rund(g, "#c9982e", 0, 0.1, 0.062); strich(g, "#d9402a", 0.02, [[-0.05, 0.07], [0.05, 0.07]]); }
    else if (n > 0) { const z = Math.sin(zeit * 20) * 0.1 * Math.max(0, 0.5 - t) * 2; mensch(g, { hemd: CREME, haar: "#8a5a2c", arme: [0.5 + z, 0.9 - z], lang: 0.17, r: 0.95 }); rund(g, "#e0b64a", 0.19, 0.12, 0.09); rund(g, "#c9982e", 0.19, 0.12, 0.055); }
    else mensch(g, { hemd: CREME, haar: "#8a5a2c", arme: [0.15, 0.1], lang: 0.12, r: 0.95 });
  }
  // Arme aus dem Fenster: Fäuste, wenn es klemmt; ein Gruss, wenn die Ambulanz vorbeigeht.
  function maleFahrer(S, q, zeit) {
    const { v } = q, klemmt = S.tick < v.sperre, nach = (jetztS - v.r - 0.3) / Math.max(1, S.v), gruss = v.weg && nach > -0.1 && nach < 0.9 && v.nr % 2 === 0; if ((!klemmt && !gruss) || v.art === "laster" || v.art === "gespann") return;
    const k = v.sp > 0 ? -1 : v.sp < 0 ? 1 : v.nr % 2 ? 1 : -1, a = Math.sin(zeit * (klemmt ? 26 : 13) + v.nr) * (klemmt ? 0.5 : 0.35), P = personFarbe(v.nr); stelle(q.x, yVon(mitteR(q.r, 1)), q.w); const x = k * 0.24, y = -0.06, hx = x + k * 0.16 * Math.cos(a), hy = y - 0.1 + 0.16 * Math.sin(a); g.lineCap = "round"; strich(g, P.hemd, 0.06, [[x, y], [(x + hx) / 2, (y + hy) / 2]]); strich(g, P.haut, 0.045, [[(x + hx) / 2, (y + hy) / 2], [hx, hy]]); rund(g, P.haut, hx, hy, klemmt ? 0.045 : 0.038);
  }
  function malePanne(q, zeit) {
    const { v } = q, x = q.x, y = yVon(q.r + 0.5); stelle(x, y, q.w); eck(g, "#17151f", [[-0.2, -0.44], [0.2, -0.44], [0.2, -0.24], [-0.2, -0.24]]); rund(g, "#6d6a78", -0.06, -0.34, 0.05); rund(g, "#8a5a34", 0.08, -0.33, 0.04); recht(g, ton2(AUTOS[v.lack % AUTOS.length][1], 0.8), -0.24, -0.25, 0.48, 0.05, 0.02);
    const s = Math.sin(zeit * 2 + v.nr); g.save(); g.translate(v.sp > 0 ? -0.05 : 0.05, -0.47 + s * 0.012); g.rotate(Math.PI); mensch(g, { ...personFarbe(v.nr), arme: [0.3 + s * 0.3, 0.2 - s * 0.3], lang: 0.14, r: 0.9 }); g.restore();
    for (let i = 0; i < 3; i += 1) { const t = (zeit * 0.6 + i / 3) % 1; g.globalAlpha = 0.35 * (1 - t); rund(g, "#f4f0e6", 0.03 + Math.sin(i * 2 + t * 3) * 0.06, -0.34 - t * 0.36, 0.05 + t * 0.1); } g.globalAlpha = 1;
  }
  function maleSperre(q) { legeGerade(vorrat(`sperre${q.v.lack % 3}`, 1.1, 1.2, (c) => { const n = q.v.lack % 3; recht(c, SCHATTEN, -0.3, -0.06, 0.8, 0.14); if (n) { recht(c, SCHATTEN, -0.02, 0.2, 0.3, 0.3); } recht(c, "#f4ead2", -0.42, -0.12, 0.84, 0.14, 0.03); for (let i = 0; i < 5; i += 1) eck(c, "#e3482c", [[-0.4 + i * 0.17, 0.02], [-0.32 + i * 0.17, -0.12], [-0.25 + i * 0.17, -0.12], [-0.33 + i * 0.17, 0.02]]); for (const k of [-1, 1]) recht(c, "#3a3844", k * 0.36 - 0.04, -0.16, 0.08, 0.22, 0.02); if (n) { const x = -0.1, y = 0.3; recht(c, "#3a3844", x - 0.11, y - 0.11, 0.22, 0.22, 0.03); rund(c, "#e5652a", x, y, 0.085); rund(c, "#fffaf0", x, y, 0.055); rund(c, "#e5652a", x, y, 0.03); } if (n === 2) { oval(c, "#b98a48", 0.24, 0.32, 0.17, 0.13); oval(c, "#dcb26a", 0.22, 0.3, 0.11, 0.08); } }), q.x, yVon(q.r + 0.5)); }
  // Auf dem Pannenstreifen richtet man sich ein.
  function maleSzene(q, zeit) {
    const { v } = q, n = v.lack % 6, k = Math.sign(v.sp), t = zeit + v.nr, P = (i) => personFarbe(v.lack + i * 5), fig = (x, y, w, o) => { g.save(); g.translate(x, y); g.rotate(w); oval(g, SCHATTEN, SX * 0.6, SY * 0.6, 0.13, 0.09); mensch(g, o); g.restore(); };
    stelleGerade(q.x, yVon(q.r + 0.5)); g.lineCap = "round";
    if (n === 0) { recht(g, SCHATTEN, -0.11, -0.1, 0.34, 0.34); for (let i = 0; i < 4; i += 1) { const w = i * Math.PI / 2, knall = i === 1 ? Math.max(0, Math.sin(t * 2.3)) * 1.2 : 0; g.save(); g.rotate(w); g.translate(0, 0.33); fig(0, 0, 0, { ...P(i), arme: [0.25, -0.1 + knall], lang: 0.15 }); g.restore(); } recht(g, "#2f7a55", -0.18, -0.18, 0.36, 0.36, 0.03); for (let i = 0; i < 5; i += 1) { g.save(); g.translate(-0.08 + 0.045 * i, -0.02 + 0.03 * ((i * 7) % 3)); g.rotate(i * 1.3); recht(g, "#fffaf0", -0.03, -0.045, 0.06, 0.09); recht(g, i % 2 ? "#d9402a" : "#1d1b2b", -0.012, -0.018, 0.024, 0.036); g.restore(); } }
    else if (n === 1) { recht(g, SCHATTEN, -0.02, -0.2, 0.34, 0.26); recht(g, "#2a2833", -0.16, -0.3, 0.34, 0.24, 0.05); for (let i = 0; i < 5; i += 1) recht(g, i % 2 ? "#8f4a24" : "#b8632b", -0.12 + i * 0.055, -0.26, 0.032, 0.15, 0.015); fig(0, 0.06, Math.sin(t) * 0.15, { hemd: "#fffaf0", haar: "#3a2418", hut: "#fffaf0", arme: [0.5, -0.1 + Math.sin(t * 3) * 0.3], lang: 0.16 }); fig(-0.28 * k, 0.32, 0.6 * k, { ...P(2), arme: [0.2, 0.2], lang: 0.1 }); rund(g, "#fffaf0", -0.28 * k + 0.08, 0.2, 0.06); for (let i = 0; i < 3; i += 1) { const u = (zeit * 0.5 + i / 3) % 1; g.globalAlpha = 0.3 * (1 - u); rund(g, "#e9e4da", 0.02 + u * 0.2, -0.2 - u * 0.4, 0.05 + u * 0.12); } g.globalAlpha = 1; }
    else if (n === 2) { recht(g, "#d9402a", -0.34, -0.4, 0.66, 0.78, 0.02); for (let i = 0; i < 4; i += 1) { recht(g, "rgba(255,250,235,.55)", -0.34, -0.33 + i * 0.2, 0.66, 0.07); recht(g, "rgba(255,250,235,.4)", -0.28 + i * 0.17, -0.4, 0.07, 0.78); } fig(-0.14, 0, 2.9, { ...P(0), arme: [2.6, 2.5], lang: 0.14 }); strich(g, "#31425e", 0.07, [[-0.16, -0.08], [-0.18, -0.28]]); strich(g, "#31425e", 0.07, [[-0.1, -0.08], [-0.08, -0.28]]); oval(g, "#c98b2c", 0.16, 0.16, 0.11, 0.08); recht(g, "#2f8f8a", 0.12, -0.16, 0.05, 0.16, 0.02); rund(g, "#fffaf0", 0.22, -0.02, 0.055); }
    else if (n === 3) { const a = Math.sin(t * 7), b = Math.sin(t * 5.3 + 2); fig(-0.18, 0.02 + a * 0.015, 1.5, { ...P(0), arme: [0.3 + a * 0.7, -0.2 - b * 0.5], lang: 0.17 }); fig(0.2, -0.02 + b * 0.015, -1.5, { ...P(3), arme: [0.1 - b * 0.7, 0.3 + a * 0.5], lang: 0.17 }); recht(g, "#8d969c", -0.12, 0.28, 0.3, 0.05, 0.02); recht(g, SCHATTEN, -0.08, 0.33, 0.3, 0.03); }
    else if (n === 4) { recht(g, SCHATTEN, -0.1, -0.16, 0.4, 0.5); recht(g, "#3aa6a0", -0.2, -0.24, 0.4, 0.46, 0.03); for (let i = 0; i < 4; i += 1) recht(g, "#fffaf0", -0.2, -0.19 + i * 0.12, 0.4, 0.04); strich(g, HAUT[1], 0.065, [[-0.05, 0.14], [-0.07, 0.36]]); strich(g, HAUT[1], 0.065, [[0.05, 0.14], [0.06, 0.36]]); oval(g, "#3f92b4", 0, 0.4, 0.17, 0.11); fig(0, 0, Math.PI, { hemd: "#f0b429", haar: "#b9b2a4", haut: HAUT[1] }); eck(g, "#f4f0e6", [[-0.17, 0.06], [0, 0.1], [0.17, 0.06], [0.17, 0.24], [0, 0.28], [-0.17, 0.24]]); for (let i = 0; i < 4; i += 1) recht(g, "rgba(40,36,60,.45)", -0.14 + (i % 2) * 0.17, 0.12 + (i >> 1) * 0.06, 0.11, 0.02); }
    else { g.save(); g.translate(0.08, 0.1); oval(g, SCHATTEN, 0, 0, 0.17, 0.3); g.restore(); g.save(); g.rotate(-0.25 * k + Math.sin(t * 0.8) * 0.06); kuhBild(g, v.lack % 2 ? "#8f5a34" : "#3f322c"); g.restore(); const a = Math.sin(t * 4) * 0.03; strich(g, "#b9a47c", 0.018, [[0.09 * k, -0.36], [0.26 * k, -0.42 - a]]); fig(0.3 * k, -0.42 - a, 1.4 * k, { hemd: "#3f6fb0", hut: "#e0b64a", arme: [2.9, 2.8], lang: 0.14 }); }
  }

  // --- Die Ambulanz und ihr Licht -------------------------------------------
  function maleStreifen(S, zeit) {
    // Je schneller, desto länger zieht das Blaulicht Streifen auf dem Asphalt.
    const t = clamp((S.v - 1.3) / 2.4, 0, 1), l = 0.5 + 2.6 * t; if (S.aus) return; stelle(0, 0); for (let i = 0; i < 6; i += 1) { const x = -0.38 + i * 0.152, a = (0.16 + 0.3 * t) * (0.5 + 0.5 * Math.sin(zeit * 17 + i * 2.1)), y = 1.2 + 0.25 * streu(i, Math.floor(zeit * 12)), v = l * (0.6 + 0.4 * streu(i, 5)); g.fillStyle = i % 2 ? `rgba(120,190,255,${a})` : `rgba(255,250,235,${a * 0.7})`; g.fillRect(x, y, 0.035, v); }
  }
  // Im Windschatten der Ambulanz fährt irgendwann einer mit, der es auch eilig hat.
  function maleVerfolger(S, zeit) {
    const u = bild.unfall, da = weich((jetztS - 128) / 14); if (da <= 0) return; const a = bild.verfolgt; if (u && u.t > 0.35 && !a) { bild.verfolgt = true; ruck(0.4); ton("rettungsgasse.stoss", { hoehe: 0.9 }); }
    const k = u ? weich(u.t / 0.38) : 0, r = (u ? u.ar : jetztS) - lerp(1.36 / REIHE + 0.95 + (1 - da) * 4 + Math.sin(zeit * 0.8) * 0.2, 1.36 / REIHE + 0.42, k), x = Math.sin(zeit * 1.3) * 0.1 * (1 - k) + 0.03 * k, w = Math.cos(zeit * 1.3) * 0.05 * (1 - k) - 0.09 * k, v = { art: "draengler", lack: 0 };
    legeSacht(unten(v, 0), x, yVon(r), w); legeSacht(oben(v, 0), hochX(x, 0.03), hochY(yVon(r), 0.045), w);
  }
  function maleAmbulanz(S, x, r, w, zeit) {
    const a = ruhig() ? 0 : Math.sin(zeit * 31) * 0.004 * S.v, n = bild.unruhe, rest = w + n * 0.05 + a; r -= 0.68 / REIHE; const X = hochX(x, 0.06), Y = hochY(yVon(r), 0.055); legeSacht(ambulanzUnten(), x + n * 0.03, yVon(r), rest); legeSacht(ambulanzOben(), X + n * 0.03, Y, rest); stelle(X + n * 0.03, Y, rest); maleBalken();
  }
  // Der Balken: zwei blaue Lampen, abwechselnd hell
  function maleBalken() { const a = Math.sin(bild.dreh), b = -a; for (const [q, h] of [[-1, a], [1, b]]) { recht(g, h > 0 ? "#bfe6ff" : "#2f62c8", q > 0 ? 0.03 : -0.25, -0.25, 0.22, 0.09, 0.035); if (h > 0) recht(g, "#ffffff", q > 0 ? 0.08 : -0.2, -0.225, 0.12, 0.04, 0.02); } recht(g, "#d8d3c8", -0.03, -0.25, 0.06, 0.09); }
  // Die Zahl auf dem Dach: So viel zählt jetzt jeder Tipp.
  function maleDachzahl(S) {
    if (bild.unfall?.t > 0.8) return; const mal = kern.malStufe(S), t = bild.malT; if (bild.mal !== mal) { bild.mal = mal; bild.malT = 0; } const u = bild.unfall, x = hochX(u ? u.ax : 0, 0.06), y = hochY(yVon((u ? u.ar : jetztS) - 0.68 / REIHE) + 0.16, 0.055), [X, Y] = zuBild(x, y), k = t < 0.3 ? 1 + 0.5 * Math.sin(Math.min(1, t / 0.3) * Math.PI) : 1, gr = Math.round(view.s * 0.36 * k);
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${gr}px ${schriftArt()}`; g.fillStyle = mal > 1 ? "#c8321c" : "#4a465c"; g.fillText(`×${mal}`, X, Y + gr * 0.04);
  }
  const ruecklicht = (st) => vorrat(`ruecklicht${st}`, 0.94, 0.52, (q) => { q.globalAlpha = st; for (const k of [-1, 1]) { const w = q.createRadialGradient(k * 0.19, 0, 0.01, k * 0.19, 0, 0.26); w.addColorStop(0, "rgba(255,80,46,1)"); w.addColorStop(0.25, "rgba(240,40,30,.5)"); w.addColorStop(1, "rgba(220,20,30,0)"); q.fillStyle = w; q.fillRect(k * 0.19 - 0.28, -0.26, 0.56, 0.52); } }, 0, 9);
  const scheinwerfer = (st) => vorrat(`scheinwerfer${st}`, 0.92, 1.9, (q) => { q.globalAlpha = st; for (const k of [-1, 1]) { const v = q.createLinearGradient(0, 0, 0, -0.94); v.addColorStop(0, "rgba(255,232,170,.58)"); v.addColorStop(1, "rgba(255,226,150,0)"); eck(q, v, [[k * 0.18 - 0.05, 0], [k * 0.18 + 0.05, 0], [k * 0.25 + 0.2, -0.94], [k * 0.25 - 0.2, -0.94]]); } }, 0, 9);
  // Der Lichtkegel, in drei Stücken: So liegt wenig Leeres mit darin. Er ist weich genug, um ihn ohne Glättung zu drehen.
  const KEGEL = [[0, 0.9, 0.68], [0.9, 1.75, 1.26], [1.75, 2.48, 1.72]], kegelBild = (i) => { const [a, e, h] = KEGEL[i]; return vorrat(`kegel${i}`, 2 * e, h, (q) => { const v = q.createRadialGradient(0, 0, 0.05, 0, 0, 2.48); v.addColorStop(0, "rgba(90,170,255,.95)"); v.addColorStop(0.3, "rgba(60,130,255,.45)"); v.addColorStop(1, "rgba(40,90,255,0)"); q.beginPath(); q.rect(a, -2, e - a, 4); q.clip(); q.fillStyle = v; q.globalAlpha = 0.25; q.globalCompositeOperation = "lighter"; for (let n = 0; n < 4; n += 1) { const w = 0.342 - n * 0.008; q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 2.48, -w, w); q.closePath(); q.fill(); } }); };
  const hofBild = () => vorrat("hof", 2.62, 2.62, (q) => { const v = q.createRadialGradient(0, 0, 0.1, 0, 0, 1.31); v.addColorStop(0, "rgba(90,165,255,.8)"); v.addColorStop(0.4, "rgba(60,120,255,.3)"); v.addColorStop(1, "rgba(40,90,255,0)"); q.fillStyle = v; q.fillRect(-1.31, -1.31, 2.62, 2.62); }, 30);
  // Je dunkler es ist, desto weiter reicht das Blaulicht.
  function maleBlaulicht(S, licht) {
    const u = bild.unfall, x = u ? u.ax : 0, y = yVon((u ? u.ar : jetztS) - 0.5 / REIHE), s = 0.36 + 0.5 * licht, k = 0.68 + 0.25 * licht; if (!ruhig()) { g.globalAlpha = s; g.imageSmoothingEnabled = false; for (const w of [0, Math.PI]) { stelle(x, y, bild.dreh + w); for (let i = 0; i < 3; i += 1) lege(kegelBild(i), k); } g.imageSmoothingEnabled = true; } g.globalAlpha = ruhig() ? s * 0.5 : s * (0.5 + 0.5 * Math.abs(Math.sin(bild.dreh))); legeFertig(hofBild(), x, y, 0, k);
  }
  function maleRegen(k, zeit) { const W = view.cssW, H = view.cssH, n = Math.round(70 * k); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.strokeStyle = `rgba(206,222,240,${0.34 * k})`; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < n; i += 1) { const t = (zeit * (1.5 + streu(i, 2)) + streu(i, 3)) % 1, x = streu(i, Math.floor(zeit * (1.5 + streu(i, 2)) + streu(i, 3))) * W * 1.1, y = t * (H + 60) - 30; g.moveTo(x, y); g.lineTo(x - 5, y + 24); } g.stroke(); }
  // Ein Steg über die Autobahn: Wer dort steht, winkt.
  const stegBei = (r) => { const o = kern.ortBei(r); return o !== "tunnel" && r > 12 && r % 37 === 20 && kern.ortBei(r + 2) === o && kern.ortBei(r - 2) === o; };
  function maleSteg(r, zeit) {
    if (!stegBei(r)) return; const h = 0.22, y = hochY(yVon(r + 0.5), h), X = Math.max(-view.x0, view.x1) + 1; stelle(0, yVon(r + 0.5) + 0.34); recht(g, "rgba(24,18,44,.30)", -X, -0.16, 2 * X, 0.34);
    stelle(0, y); recht(g, "#6f4a2c", -X, -0.18, 2 * X, 0.36); recht(g, "#b98a54", -X, -0.14, 2 * X, 0.28); for (let x = -Math.ceil(X); x < X; x += 0.2) recht(g, "rgba(70,40,20,.28)", x, -0.14, 0.018, 0.28); recht(g, "#e9d9b4", -X, -0.18, 2 * X, 0.035); recht(g, "#e9d9b4", -X, 0.145, 2 * X, 0.035);
    for (let i = 0; i < 3; i += 1) { const x = -1.9 + i * 1.75 + streu(r, i), w = Math.sin(zeit * 9 + i * 2) * 0.35; g.save(); g.translate(x, 0.02); g.rotate(Math.PI); mensch(g, { ...personFarbe(r + i * 3), arme: i === 1 ? [0.3, 0.3] : [0.2 + w, -0.2], lang: 0.17, r: 1.15 }); g.restore(); }
  }
  // Der Storch hat es auch eilig: Er fliegt neben der Ambulanz her, das Bündel im Schnabel.
  function maleStorch(S, zeit) {
    const u = bild.unfall, [sx, sr] = bild.storch, x = sx, y = yVon(jetztS + sr), auf = u ? weich((u.t - 0.5) / 0.9) : 0, h = 0.16 * (1 - auf) + 0.05; if (view.y1 < 1.9 && !u && !state.demo && S.tick < 1) return;
    const X = hochX(x, h), Y = hochY(y, h), schlag = auf >= 1 ? 0 : Math.sin(zeit * 7.5), sp = auf >= 1 ? 0.25 : 0.78 + 0.22 * schlag, w = u ? u.sw * auf : Math.sin(zeit * 0.9) * 0.1;
    stelle(x + 0.3 * (1 - auf) + 0.05, y + 0.34 * (1 - auf) + 0.05, w); g.globalAlpha = 0.3; oval(g, "#18122c", 0, 0, 0.72 * sp, 0.13); oval(g, "#18122c", 0, 0, 0.08, 0.36); g.globalAlpha = 1;
    stelle(X, Y, w, 1.05); g.lineCap = "round"; for (const k of [-1, 1]) { strich(g, "#d9402a", 0.025, [[k * 0.03, 0.2], [k * 0.05, 0.52]]); eck(g, TINTE, [[k * 0.1, 0.1], [k * 0.72 * sp, 0.02], [k * 0.8 * sp, 0.1 - 0.05 * schlag], [k * 0.55 * sp, 0.2], [k * 0.1, 0.22]]); eck(g, "#fffaf0", [[k * 0.03, -0.12], [k * 0.4 * sp, -0.17], [k * 0.74 * sp, -0.02], [k * 0.45 * sp, 0.1], [k * 0.05, 0.14]]); } oval(g, "#fffaf0", 0, 0.02, 0.09, 0.24); eck(g, TINTE, [[-0.06, 0.2], [0.06, 0.2], [0.03, 0.34], [-0.03, 0.34]]); strich(g, "#fffaf0", 0.07, [[0, -0.15], [0, -0.34]]); rund(g, "#fffaf0", 0, -0.37, 0.055); strich(g, "#d9402a", 0.032, [[0, -0.41], [0, -0.6]]);
    const b = Math.sin(zeit * 5) * 0.03; eck(g, "#9fd0e0", [[b - 0.09, -0.6], [b, -0.68], [b + 0.09, -0.6], [b + 0.05, -0.5], [b - 0.05, -0.5]]); rund(g, HAUT[0], b, -0.58, 0.04);
  }
  // Ein einziger Hinweis, dort, wo zum ersten Mal einer im Weg steht
  function maleHinweis() {
    const h = bild.hinweis; if (!h) return; const a = clamp(h.t * 5, 0, 1) * clamp((h.bis - h.t) * 4, 0, 1); if (a <= 0) return; const [X, Y] = zuBild(h.x, yVon(h.r + 1.05)), gr = Math.round(clamp(view.s * 0.27, 15, 24)), text = "Zuerst der Äussere";
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.globalAlpha = a; g.font = `800 ${gr}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; const b = g.measureText(text).width + gr * 1.3, x = clamp(X, b / 2 + 8, view.cssW - b / 2 - 8), y = Math.max(view.oben + gr, Y); g.fillStyle = "rgba(29,27,43,.86)"; g.beginPath(); g.roundRect(x - b / 2, y - gr * 0.85, b, gr * 1.7, gr * 0.5); g.fill(); g.fillStyle = CREME; g.fillText(text, x, y + 1); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Der Zusammenstoss: Blechschaden, mehr nicht
  // ---------------------------------------------------------------------------
  function unfallNeu(S) { const v = S.f.find((u) => u.nr === S.unfall?.nr); bild.unfall = { t: 0, nr: v?.nr ?? 0, ax: 0, ar: S.s, sw: 0, v }; }
  function maleUnfall(S, zeit) {
    const u = bild.unfall, t = u.t, v = u.v, k = 1 - Math.exp(-t * 9); u.ar = S.s + 0.16 * k; maleAmbulanz(S, 0, u.ar, 0.07 * k, zeit);
    // Die Schnauze steckt im Kofferraum: geknickte Haube, Airbags, Dampf
    stelle(0, yVon(u.ar), 0.07 * k); eck(g, "#cfc6b2", [[-0.3, 0.16], [-0.34, -0.02], [-0.14, 0.05], [-0.02, -0.06], [0.12, 0.05], [0.32, -0.03], [0.3, 0.17]]); eck(g, "#8d8574", [[-0.3, 0.16], [-0.2, 0.06], [-0.06, 0.13], [0.06, 0.04], [0.2, 0.12], [0.3, 0.17]]); const a = clamp((t - 0.05) * 9, 0, 1); for (const q of [-0.13, 0.13]) { rund(g, "#fffdf6", q, 0.3, 0.115 * a); rund(g, "rgba(120,110,130,.18)", q + 0.02, 0.32, 0.08 * a); }
    if (v && v.art !== "cabrio") { stelle(v.sp, yVon(v.r), v.d * 0.1); eck(g, TINTE, [[-0.24, 0.02], [-0.1, -0.05], [0.04, 0], [0.16, -0.06], [0.25, 0.02], [0.2, -0.14], [-0.2, -0.14]]); }
    for (let i = 0; i < 5; i += 1) { const d = (zeit * 0.7 + i / 5) % 1; stelle(0.1 * Math.sin(i * 2.3) + d * 0.18, yVon(u.ar + 0.1) - d * 0.5); g.globalAlpha = 0.36 * (1 - d) * clamp(t * 3, 0, 1); rund(g, "#f4f0e6", 0, 0, 0.07 + d * 0.2); } g.globalAlpha = 1;
    // Der andere steigt aus, im Morgenmantel und mit Kaffee, und schaut sich das an.
    if (v) { const geh = clamp((t - 0.55) / 0.9, 0, 1), s = v.d > 0 ? -1 : 1, x = s * (0.3 + 0.2 * weich(geh)), y = yVon(v.r + 0.55) + 0.55 * weich(geh), da = clamp((t - 0.4) * 6, 0, 1); if (da > 0) { stelle(x, y, geh < 1 ? Math.PI : Math.PI + s * 1.1, da); oval(g, SCHATTEN, -0.06, -0.06, 0.14, 0.1); mensch(g, { hemd: "#5f8fb4", haar: "#8a5a2c", arme: [1.9, 0.25], lang: 0.14, schritt: geh < 1 ? t * 13 : null, r: 1.15 }); rund(g, "#fffaf0", 0.13, -0.16, 0.05); rund(g, "#5a3520", 0.13, -0.16, 0.034); } }
  }
  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const vonNr = (S, nr) => S.f.find((u) => u.nr === nr);
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      const v = e.nr ? vonNr(S, e.nr) : null;
      if (e.art === "punkte" && v) {
        // Die Rechnung steht beim Auto: wie weit vorne × Serie
        zahl(e.mal > 1 ? `${e.wert} × ${e.mal}` : `${e.wert}`, v.sp * 0.9 + (v.d && !v.weg ? v.d * 0.4 : 0), v.r + v.l / 2, ["#fffaf0", "#fffaf0", "#ffe6a3", "#ffd25e", "#ffb84a"][Math.min(4, Math.floor(e.wert / 2.4))], 0.3 + e.wert * 0.014);
      }
      else if (e.art === "weicht" && v) weicht(S, v, e);
      else if (e.art === "klemmt" && v) {
        for (const u of kern.zugVon(S, v)) KLEMMT.set(u.nr, { tick: S.tick, d: u.d }); if (KLEMMT.size > 30) KLEMMT.delete(KLEMMT.keys().next().value);
        ton("rettungsgasse.stoss", { hoehe: v.l > 1 ? 0.75 : 1 }, 60); ton("rettungsgasse.hupen", { hoehe: 0.9 + 0.25 * streu(v.nr) }, 200); zittern([12, 40, 12]); ruck(0.28);
        const an = vonNr(S, e.an), x = an ? (v.sp + v.d * 0.45) : v.sp; for (let i = 0; i < 7; i += 1) teil(x, v.r + (v.d ? 0.3 + 0.4 * Math.random() : v.l), zufallig(-1, 1), zufallig(-1, 1), 0.35, 0.03, i % 2 ? "#ffd25e" : "#fff6de", { eckig: true, w: i, wd: 9 });
      }
      else if (e.art === "wach" && v) { ton("rettungsgasse.wach", { hoehe: e.noch ? 1 : 1.15 }, 60); zittern(8); if (e.noch === K.SCHLAF - 1) teil(v.sp - 0.1, v.r + 0.5, zufallig(-0.8, 0.8), 1.2, 0.5, 0.07, "#e0b64a", { bremse: 1 }); }
      else if (e.art === "stufe") ton("rettungsgasse.stufe", { hoehe: 0.9 + 0.1 * e.mal }, 100);
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Einer weicht aus: Reifen, Staub, ein kurzer Hupton – und im letzten Augenblick streift es
  function weicht(S, v, e) {
    const zug = kern.zugVon(S, v); for (const u of zug) { spur(u); for (let i = 0; i < 5; i += 1) teil(lerp(u.vsp, u.sp, 0.3 + 0.5 * Math.random()), lerp(u.vr, u.r, Math.random()) + 0.2 + 0.5 * Math.random(), -u.d * zufallig(0.2, 1), u.d ? zufallig(-0.5, 0.2) : -1, zufallig(0.25, 0.5), 0.05, Math.abs(u.sp) === 2 ? "rgba(214,190,146,.5)" : "rgba(226,220,214,.34)", { wachs: 0.16 }); }
    if (e.wie === "selbst") { ton("rettungsgasse.draengler", {}, 100); return; }
    const h = 0.86 + 0.3 * streu(v.lack, 2); ton(v.art === "laster" ? "rettungsgasse.laster" : v.zug ? "rettungsgasse.hochzeit" : v.art === "gespann" ? "rettungsgasse.gespann" : Math.abs(v.sp) === 2 ? "rettungsgasse.kies" : "rettungsgasse.weicht", { hoehe: h }, 30); zittern(7);
    if (v.vsp === 0 && e.nah < 0.55) { ton("rettungsgasse.streift", {}, 60); ruck(0.4); bild.unruhe = v.d; for (let i = 0; i < 12; i += 1) teil(v.d * 0.36, S.s + zufallig(-0.2, 0.5), zufallig(-0.6, 0.6) + v.d * 0.5, zufallig(-2.4, -0.4), zufallig(0.2, 0.4), 0.026, i % 3 ? "#ffd25e" : "#fffaf0", { eckig: true, w: i, wd: 12 }); }
    else if (v.vsp === 0) bild.unruhe = -v.d * 0.5;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (e.grund !== "zeit") unfallNeu(S); bild.hinweis = null; if (state.stumm) return;
    if (e.grund !== "zeit") {
      ruck(0.95); ton("rettungsgasse.ende"); for (let i = 0; i < 26; i += 1) teil(zufallig(-0.3, 0.3), S.s + zufallig(-0.1, 0.15), zufallig(-2.2, 2.2), zufallig(-1.6, 1.6), zufallig(0.5, 1.1), zufallig(0.025, 0.06), ["#ffd25e", "#fffaf0", "#b9e0ff", "#8d8574"][i % 4], { eckig: true, w: i, wd: zufallig(-14, 14) });
    }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Die Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Ein Zug ist
   *   a   der Schritt, in dem er wirkt; im Multiplayer dazu 131072 × (Art + 8 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   p, eine ganze Zahl; im Multiplayer dazu 2^24 × das p des vorigen
   *   c   laufende Nummer × 8 + Art (kern.TU)
   */
  const STELLE = 131072, P24 = 16777216; let liveMs = -9;
  function meldeZug(art, p = 0) {
    if (state.phase !== "spiel" || state.stumm) return; const T = state.S.tick, nr = state.zugNr, V = state.zugVor; state.zugNr += 1;
    const ort = { a: T, b: p, c: nr * 8 + art }; aufnahme?.zug(state.S.punkte, ort); state.zugVor = { a: T, art, p };
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = V && T - V.a <= 63, punkte = state.S.punkte, zug = { a: T + (mit ? STELLE * (V.art + 8 * (T - V.a)) : 0), b: p + (mit ? P24 * V.p : 0), c: ort.c };
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, zug), 3); else { liveMs = ms; live.zug(punkte, zug); }
  }
  // Was die Hand tut: hier hinein, nie direkt in den Kern.
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) meldeZug(art, p); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Gilt der Tipp? Das Auto unter dem Finger, sonst das nächste in Reichweite. Gezielt wurde auf das Bild von vorhin:
  // Die Autos sind unterdessen ein Stück weitergerutscht, darum zählt der Weg der letzten 80 ms mit.
  const finger = { id: null, x: 0, y: 0 }, VERZUG_S = 0.08, WEIT = 0.44;
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function treffer(X, Y) {
    const S = state.S; if (!S) return 0; const [x, y] = zuWelt(X, Y), r = jetztS - y / REIHE, zug = S.v * VERZUG_S; let best = null, bestD = 9;
    for (const v of S.f) {
      if (v.fest || v.r + v.l <= S.s || v.r - S.s > K.REICHT) continue; const q = lage(S, v, state.rest), dx = Math.max(0, Math.abs(x - q.x) - 0.28), oben = q.r + v.l - 0.06, unter = q.r + 0.06; let dr = r > oben ? r - oben : r < unter ? unter - r : 0; if (r > oben) dr = Math.max(0, dr - zug);
      const d = Math.sqrt(dx * dx + dr * dr * REIHE * REIHE), frei = !v.weg && S.tick >= v.sperre && (v.wach > 0 || !kern.davor(S, v).length);
      // Knapp daneben gilt, was Sinn hat; wer schon aus dem Weg ist, nur bei einem Treffer.
      const wert = d + (v.weg ? 0.3 : 0) - (d > 0 && frei && kern.noetig(S, v) ? 0.14 : 0); if (d <= WEIT && wert < bestD) { best = v; bestD = wert; }
    }
    return best ? best.nr : 0;
  }
  // Der Tipp, der die Runde beginnt, darf nichts falsch machen.
  function fingerAn(id, x, y, erster = false) { finger.id = id; finger.x = x; finger.y = y; const nr = treffer(x, y); if (!nr) return false; if (erster) { const v = vonNr(state.S, nr); if (!v || !kern.noetig(state.S, v) || kern.davor(state.S, v).length) return false; } return handle(TU.TIPP, nr); }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); zeichnen(); fingerAn(event.pointerId, ...ortIm(event), true); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => fingerZug(event.pointerId, ...ortIm(event)));
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); } else if (state.phase === "spiel") event.preventDefault();
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); }
      if (!S.aus) kern.schritt(S); nachSchritt(S); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  const DEMO_SAATEN = [5, 12, 21], DEMO_AB = [180, 232, 286], DEMO_S = 26, demoDa = (S) => S.s > DEMO_AB[demoNr];
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 12000 && !S.aus && !demoDa(S); n += 1) { demoSchritt(D); S.ereignis.length = 0; }
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; SPUREN.length = 0; KLEMMT.clear(); Object.assign(bild, { mal: S ? kern.malStufe(S) : 1, malT: 9, hinweis: null, unfall: null, verfolgt: false, passiert: S ? S.s : 0, storch: [1.15, -1.5], unruhe: 0 }); jetztS = S ? S.s : 0; }
  // Was nur das Bild angeht: Blaulicht, Storch, Hinweis, Unfall
  function bildTakt(S, dt) {
    if (!S) return; const u = bild.unfall; bild.malT += dt; bild.unruhe *= Math.max(0, 1 - 7 * dt); bild.dreh += dt * (u ? Math.max(2.1, 8.5 - u.t * 4) : 8.5);
    const t = state.zeit, ziel = u ? [0, -0.9 / REIHE + 0.16] : [1.35 + Math.sin(t * 0.5) * 0.3, -Math.min(1.55, view.y1 - 0.5) + Math.sin(t * 0.37) * 0.25 + clamp((S.v - bild.v) * 0.5, -0.5, 0.5)], k = Math.min(1, dt * (u ? 3.2 : 1.6)); if (!u || u.t > 0.35) { bild.storch[0] += (ziel[0] - bild.storch[0]) * k; bild.storch[1] += (ziel[1] - bild.storch[1]) * k; } bild.v += (S.v - bild.v) * Math.min(1, dt * 1.2);
    if (u) { const vor = u.t; u.t += dt; if (vor < 1.35 && u.t >= 1.35) ton("rettungsgasse.storch"); }
    // Wer eben noch in der Gasse stand, spürt den Luftstoss.
    else if (!state.demo && !state.stumm) { let p = bild.passiert; for (const v of S.f) if (v.weg && v.vsp === 0 && v.r + 0.4 < S.s && v.r > p) { p = v.r; ton("rettungsgasse.vorbei", { hoehe: 0.85 + 0.12 * S.v }, 120); } bild.passiert = p; }
    if (bild.hinweis) { bild.hinweis.t += dt; const v = vonNr(S, bild.hinweis.nr); if (bild.hinweis.t > bild.hinweis.bis) bild.hinweis = null; else if (!v || v.weg) bild.hinweis.bis = Math.min(bild.hinweis.bis, bild.hinweis.t + 0.25); }
    else if (state.neuling && !bild.gehinwiesen && state.phase === "spiel" && !S.aus && S.tick % 6 === 0) for (const v of S.f) if (v.sp === 0 && v.r - S.s > 2 && v.r - S.s < 5.6) { const im = kern.davor(S, v); if (im.length && im[0].d) { bild.gehinwiesen = true; bild.hinweis = { nr: v.nr, x: im[0].sp * 0.6, r: v.r, t: 0, bis: 3 }; break; } }
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    teileTakt(dt); bildTakt(lauf(), dt); if (!state.demo) kulissenTakt(state.S, dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Aus derselben Saat und denselben Handlungen entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8), art = z.c - nr * 8, a = z.a % STELLE, va = Math.floor(z.a / STELLE), l = [];
    if (nr > zugErwartet && va) l.push({ nr: nr - 1, art: va % 8, a: a - Math.floor(va / 8), p: Math.floor(z.b / P24), t: z.t }); if (nr >= zugErwartet) { l.push({ nr, art, a, p: z.b % P24, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art, e.p); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachSchritt(state.S); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Ging ein Zug verloren, bringt ihn erst der nächste mit.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false }); bild.gehinwiesen = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt rtg-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tipp die Autos an: Jedes weicht dorthin, wohin es zeigt – wenn dort frei ist. Je weiter vorne du Platz schaffst, desto mehr Punkte.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const WAGEN = { klein: "Der Kleinwagen", kombi: "Der Kombi", rund: "Der Oldtimer", limo: "Die Limousine", pick: "Der Kürbiswagen" }, MIT = { koffer: " mit den Koffern", kanu: " mit dem Kanu", velo: " mit den Velos", matratze: " mit der Matratze", ski: " mit den Ski", tanne: " mit der Tanne", sofa: " mit dem Sofa", gitarre: " mit der Gitarre", nichts: "" };
  function grundSatz(S) {
    const v = S.unfall ? vonNr(S, S.unfall.nr) : null; if (!v || state.grund === "zeit") return "";
    if (v.zug) return "Die Hochzeit stand noch in der Gasse"; if (v.art === "cabrio") return v.wach > 0 ? "Im Cabrio wurde noch geschlafen" : "Das Cabrio stand noch in der Gasse"; if (v.art === "draengler") return "Der Drängler hatte sich in die Gasse gestellt"; if (v.art === "gespann") return "Der Wohnwagen stand noch quer";
    const [form, , , last] = AUTOS[v.lack % AUTOS.length]; return `${WAGEN[form]}${MIT[last]} stand noch in der Gasse`;
  }
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: die Tipps nach ihrem Abstand, und was die Serie dazugab
      rechnung: S.punkte > S.roh ? [{ was: "Platz geschafft", mal: `${S.tipps}×`, punkte: S.roh }, { was: "Serie ohne Fehler", mal: `bis ×${S.hoechste}`, punkte: S.punkte - S.roh }] : null,
      detail: [grundSatz(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Rettungsgasse", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "rescueLane", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "rescueLane", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { return [...state.S.f].sort((a, b) => a.nr - b.nr).slice(0, n).map((v) => `${v.art}:${v.sp},${v.r},${v.d},${v.lack}`).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRettungsgasse = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, treffer, lage, yVon, grundSatz, ORT, DING, AUTOS, bild, stimmung,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
