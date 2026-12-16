/*
 * leuchtturm.js – Leuchtturm.
 * ---------------------------------------------------------------------------
 * Ein alter Leuchtturm in einer Sturmnacht, vorn aufgeschnitten: Stockwerk um
 * Stockwerk runde Böden um die Mittelsäule, aus Holz, aus Eisenrost, und auf
 * dem obersten hüpft eine Flamme aus dem Leuchtfeuer – ein kleines Feuermonster
 * mit Augen, Mund und Flammenschopf. Waagrecht ziehen dreht
 * den Turm (am Rechner Pfeil links/rechts oder A/D). Die Flamme hüpft im
 * gleichmässigen Takt auf der Stelle; liegt unter ihr eine Luke, wenn sie
 * aufsetzt, fällt sie ins nächste Stockwerk. Jedes Stockwerk zählt.
 *
 * Wo es durchs Dach regnet, stehen Pfützen auf den Brettern: Setzt die Flamme
 * dort auf, zischt sie aus. Und sie braucht Zug: Bleibt sie zu lange auf einem
 * Stockwerk, wird sie kleiner und erlischt – jedes neue facht sie wieder an.
 * Erst lässt der Zug sich Zeit, dann immer weniger – und tief unten noch
 * weniger, damit auch ein sehr genauer Lauf ein Ende hat.
 *
 * Fällt die Flamme durch drei Stockwerke am Stück, glüht sie weiss und schlägt
 * durch den nächsten Boden – auch durch eine Pfütze, die dabei verdampft – und
 * gibt fünf Punkte dazu. Weissglühend bleibt sie, bis sie wieder aufsetzt:
 * Liegt dort eine Pfütze, verdampft auch die. Wo sie nach einem Durchschlag
 * landet, entscheidet also kein Zufall (das wäre es sonst: Der Boden darunter
 * ist nur unter der eigenen Luke trocken, nicht unter der zwei höher, durch
 * die sie fiel). Dafür liegen in jedem Umgang (acht Stockwerke) drei
 * Eisenroste mit fast übereinander liegenden Luken: der Schacht.
 *
 * Der Turm kommt aus dem Zufall (zufall.js – im Turnier für alle derselbe),
 * in einem festen Takt: Bis zum sechsten Stockwerk keine Pfütze, ab dem
 * neunten der Schacht, ab dem 16. dreht sich der erste Boden jedes Umgangs
 * von selbst (abwechselnd mit dem Turm und gegen ihn), ab dem 20. schwappt
 * im fünften eine Pfütze hin und her. Tiefer werden die Luken schmaler, die
 * Pfützen mehr, der Hüpfer kürzer und der Zug knapper. Wo die Flamme landet,
 * wenn sie durch eine Luke fällt und niemand dreht, ist es immer trocken.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in Stockwerken und Umdrehungen;
 * die Hand stellt den Turm alle drei Schritte (33 ms) – in ganzen Teilen
 * (TEIL je Umdrehung). Genau das hält die Aufzeichnung fest (geist.js: a der
 * Turm, b wo die Flamme ist, c das Ende). Beim Zuschauen (?zuschauen=) baut
 * dieselbe Saat denselben Turm, und die Flamme fällt Schritt für Schritt neu,
 * mit denselben Drehungen. Die Gegner hüpfen als Lichter mit, wenn sie
 * denselben Turm hatten.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "leuchtturm") return;

  const host = document.querySelector("#lht-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Turm. Funken, Regen und Blitze nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("lighthouse") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Böden, Flamme, Zug und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); der Turm folgt der Hand alle EIN
      // Schritte (33 ms) – so oft liegt auch eine Probe in der Aufzeichnung.
      TAKT_MS: 11, EIN: 3,
      // So fein wird der Turm gedreht: Teile je Umdrehung.
      TEIL: 2048,
      // Der Hüpfer: so lang (s) – erst HUPF_T, bis zum Stockwerk HUPF_N
      // immer kürzer bis HUPF_T_MIN (und weniger hoch), bei der Schwere G
      // (Stockwerke je s²). Schneller als V_MAX fällt die Flamme nicht.
      HUPF_T: 0.62, HUPF_T_MIN: 0.44, HUPF_N: 100, G: 7.5, V_MAX: 5.4,
      // So viele Stockwerke am Stück, dann schlägt sie durch den nächsten
      // Boden – auch durch eine Pfütze. Das gibt BONUS Punkte dazu.
      DURCH: 3, BONUS: 5,
      // So viel (Umdrehungen) am Rand einer Pfütze ist noch trocken.
      GNADE: 0.012,
      // Der Zug: So lange (s) brennt die Flamme ohne neues Stockwerk – erst
      // ZUG0, dann gegen ZUG_MIN; ab ZUG_TIEF Stockwerken je Stockwerk noch
      // ZUG_SCHWUND weniger, bis ZUG_BODEN. So hat auch ein sehr genauer Lauf
      // ein Ende, und es ist nie Zufall, wann.
      ZUG0: 6.5, ZUG_MIN: 1.4, ZUG_N: 22, ZUG_TIEF: 150, ZUG_SCHWUND: 0.004, ZUG_BODEN: 0.75,
      // Der Takt des Turms: Bis SANFT keine Pfützen. Ab SCHACHT_AB liegen
      // je Umgang (UMGANG Stockwerke) drei Roste mit fast übereinander
      // liegenden Luken – der Schacht –, ab DREH_AB dreht sich der erste
      // Boden jedes Umgangs von selbst, ab SCHWAPP_AB schwappt im fünften
      // eine Pfütze hin und her.
      SANFT: 6, UMGANG: 8, SCHACHT_AB: 9, DREH_AB: 16, SCHWAPP_AB: 20,
      ...Z,
    };
    // Wie lang ein Hüpfer nach n Stockwerken dauert (s), und mit welchem
    // Schwung (Stockwerke je s) die Flamme dafür abspringt.
    const hupfT = (n) => Math.max(K.HUPF_T_MIN, K.HUPF_T - ((K.HUPF_T - K.HUPF_T_MIN) * n) / K.HUPF_N);
    const hupfV = (n) => (K.G * hupfT(n)) / 2;
    const DT = K.TAKT_MS / 1000;
    const mod1 = (v) => v - Math.floor(v);
    // Der kürzeste Weg von a nach b auf dem Kreis (Umdrehungen, -0.5 … 0.5).
    const wrap = (v) => v - Math.round(v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));

    // Ein eigener Würfel je Boden: Wie viele Zahlen der eine braucht, ändert
    // nichts am nächsten.
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const saatFuer = (saat, nr) => (Math.imul((saat >>> 0) ^ 0x85ebca6b, 2654435761) + Math.imul(nr, 40503) + nr * 7919) >>> 0;

    // Was der Boden nr ist: «dreh» (dreht sich selbst), «schwapp» (eine
    // Pfütze schwappt), «schacht» (ein Rost im Schacht) oder «» (Holz).
    function art(nr) {
      if (nr >= K.SCHACHT_AB) {
        const r = (nr - K.SCHACHT_AB) % K.UMGANG;
        if (r <= 2) return "schacht";
      }
      if (nr >= K.DREH_AB && (nr - K.DREH_AB) % K.UMGANG === 0) return "dreh";
      if (nr >= K.SCHWAPP_AB && (nr - K.SCHWAPP_AB) % K.UMGANG === 0) return "schwapp";
      return "";
    }

    // Was in Boden nr verlangt wird: wie breit die Luke, wie viele Pfützen
    // wie breit, wie viel Abstand sie zur Luke halten, wie schnell ein
    // Drehboden dreht und wie weit eine Pfütze schwappt.
    function plan(nr) {
      const lw = nr < 5 ? 0.3 : nr < 15 ? lerp(0.27, 0.22, (nr - 5) / 10) : nr < 40 ? lerp(0.22, 0.17, (nr - 15) / 25) : nr < 100 ? lerp(0.17, 0.13, (nr - 40) / 60) : Math.max(0.1, lerp(0.13, 0.1, (nr - 100) / 60));
      let n = 0, w = [0.08, 0.1], frei = 0.06;
      if (nr >= K.SANFT && nr < 15) { n = 1; w = [0.08, 0.1]; frei = 0.06; }
      else if (nr >= 15 && nr < 30) { n = 1.4; w = [0.08, 0.12]; frei = 0.04; }
      else if (nr >= 30 && nr < 60) { n = 2; w = [0.09, 0.13]; frei = 0.025; }
      else if (nr >= 60) { n = 2 + Math.min(1.6, (nr - 60) / 40); w = [0.1, 0.15]; frei = 0.01; }
      const dreh = Math.min(0.34, 0.11 + Math.max(0, nr - K.DREH_AB) * 0.0032);
      const schwapp = { A: Math.min(0.2, 0.1 + Math.max(0, nr - K.SCHWAPP_AB) * 0.0016), P: Math.max(1.45, 2.4 - Math.max(0, nr - K.SCHWAPP_AB) * 0.014) };
      return { lw, n, w, frei, dreh, schwapp, art: art(nr) };
    }

    // Liegt u (Umdrehungen) im Bogen ab a, w breit?
    const imBogen = (u, a, w) => mod1(u - a) < w;
    // Berührt der Bogen (a, w) den Bogen (b, v), mit rand Abstand?
    const ueberlapp = (a, w, b, v, rand = 0) => imBogen(b - rand, a, w + rand) || imBogen(a, b - rand, v + 2 * rand) || imBogen(a + w, b - rand, v + 2 * rand);

    // Ein Boden: luecken [{ a, w }], naesse [{ a, w }] (alles in
    // Umdrehungen des Bodens, a der Anfang), dazu, ob er sich dreht
    // (dreh Umdrehungen je s, phase) und ob eine Pfütze schwappt.
    function bodenBauen(nr, saat, vor) {
      const z = wuerfel(saatFuer(saat, nr));
      const P = plan(nr);
      const b = { nr, art: P.art, luecken: [], naesse: [], dreh: 0, phase: 0, schwapp: null, weg: false };
      // Die Luke: weit weg von der vorigen – im Schacht fast darunter.
      let c;
      if (nr === 0) c = 0.5 + (z() - 0.5) * 0.16;
      else if (P.art === "schacht" && vor && vor.art === "schacht") c = vor.luecken[0].a + vor.luecken[0].w / 2 + (z() < 0.5 ? -1 : 1) * (0.015 + z() * 0.045);
      else {
        const min = nr <= 5 ? 0.26 : nr <= 30 ? 0.18 : 0.12;
        const alt = vor ? vor.luecken[0].a + vor.luecken[0].w / 2 : 0;
        c = alt + (z() < 0.5 ? -1 : 1) * (min + z() * (0.5 - min));
      }
      const lw = P.art === "schacht" ? Math.max(P.lw, 0.17) : P.lw;
      b.luecken.push({ a: mod1(c - lw / 2), w: lw });
      // Ab dem 40. Stockwerk hat ein Holzboden manchmal zwei schmalere Luken.
      if (!P.art && nr >= 40 && z() < Math.min(0.45, (nr - 40) / 60)) {
        b.luecken[0].w = lw * 0.8;
        b.luecken[0].a = mod1(c - lw * 0.4);
        const c2 = c + 0.38 + z() * 0.24;
        b.luecken.push({ a: mod1(c2 - lw * 0.4), w: lw * 0.8 });
      }
      if (P.art === "dreh") {
        // Die Drehböden drehen abwechselnd mit dem Turm und gegen ihn.
        const welcher = Math.floor((nr - K.DREH_AB) / K.UMGANG);
        b.dreh = P.dreh * (welcher % 2 ? -1 : 1);
        b.phase = z();
        return b;
      }
      // Wo die Flamme landet, wenn sie durch die Luke darüber fällt und
      // niemand dreht: Dort ist es trocken. Unter einem Drehboden weiss das
      // niemand vorher – dort gibt es keine Pfütze.
      if (!vor || vor.dreh) return b;
      const landen = vor.luecken.map((l) => ({ a: l.a - 0.03, w: l.w + 0.06 }));
      const frei = (a, w, rand) => b.luecken.every((l) => !ueberlapp(a, w, l.a, l.w, rand))
        && landen.every((l) => !ueberlapp(a, w, l.a, l.w, 0))
        && b.naesse.every((p) => !ueberlapp(a, w, p.a, p.w, 0.05));
      if (P.art === "schwapp") {
        const w = 0.1 + z() * 0.04;
        const A = P.schwapp.A;
        for (let v = 0; v < 60; v += 1) {
          const a = z();
          // Der ganze Weg der Pfütze bleibt neben Luke und Landeplatz.
          if (frei(a - A, w + 2 * A, 0.02)) {
            b.naesse.push({ a, w });
            b.schwapp = { A, P: P.schwapp.P, phase: z() };
            break;
          }
        }
        return b;
      }
      let n = Math.floor(P.n);
      if (z() < P.n - n) n += 1;
      for (let i = 0; i < n; i += 1) {
        const w = P.w[0] + z() * (P.w[1] - P.w[0]);
        for (let v = 0; v < 40; v += 1) {
          const a = z();
          if (frei(a, w, P.frei)) { b.naesse.push({ a, w }); break; }
        }
      }
      return b;
    }

    function boden(S, nr) {
      while (S.boeden.length <= nr) {
        const i = S.boeden.length;
        S.boeden.push(bodenBauen(i, S.saat, i ? S.boeden[i - 1] : null));
      }
      return S.boeden[nr];
    }

    // Wie weit sich Boden b zur Zeit t (s) gegen den Turm gedreht hat, und
    // wie weit seine Pfütze geschwappt ist (Umdrehungen).
    const drehBei = (b, t) => (b.dreh ? b.dreh * t + b.phase : 0);
    const schwappBei = (b, t) => (b.schwapp ? b.schwapp.A * Math.sin(2 * Math.PI * (t / b.schwapp.P + b.schwapp.phase)) : 0);

    // Was unter der Flamme liegt, wenn der Turm um alpha gedreht ist:
    // «luecke», «nass» oder «fest». Die Flamme steht vorn (bei 0).
    function unter(b, alpha, t) {
      if (b.weg) return "luecke";
      const u = mod1(-alpha - drehBei(b, t));
      for (const l of b.luecken) if (imBogen(u, l.a, l.w)) return "luecke";
      if (pfuetzeBei(b, alpha, t)) return "nass";
      return "fest";
    }

    // Die Pfütze unter der Flamme (oder null) – eine verdampfte zählt nicht.
    function pfuetzeBei(b, alpha, t) {
      const u = mod1(-alpha - drehBei(b, t));
      const s = schwappBei(b, t);
      return b.naesse.find((p) => !p.weg && imBogen(u - s, p.a + K.GNADE, p.w - 2 * K.GNADE)) || null;
    }

    // Wie lange die Flamme nach n Stockwerken ohne neues brennt (s).
    const zugVoll = (n) => Math.max(K.ZUG_BODEN, K.ZUG_MIN + (K.ZUG0 - K.ZUG_MIN) * Math.exp(-n / K.ZUG_N) - Math.max(0, n - K.ZUG_TIEF) * K.ZUG_SCHWUND);

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    // y: wo die Flamme unten ist (Stockwerke; Boden f liegt bei y = f),
    // vy nach unten positiv; f der Boden unter ihr. ein / einVor: wohin die
    // Hand den Turm zuletzt stellte (Teile) und davor, n: Schritte seither.
    function neuerLauf(saat) {
      const S = {
        saat: saat >>> 0, boeden: [], tick: 0, ms: 0, alpha: 0, ein: 0, einVor: 0, n: K.EIN,
        y: 0, vy: -hupfV(0), f: 0, kette: 0, glut: false, zug: zugVoll(0), stock: 0, schlaege: 0, punkte: 0, hupfer: 0,
        aus: false, grund: "", ereignis: [],
      };
      boden(S, 4);
      return S;
    }

    function ende(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.ereignis.push({ art: "aus", grund });
    }

    // Die Hand: Der Turm steht in EIN Schritten dort (Teile, ganze Zahl).
    function eingabe(S, teile) {
      S.einVor = S.ein;
      S.ein = Math.round(teile);
      S.n = 0;
    }

    // Durch den Boden: durch die Luke – oder mit Wucht durch die Bretter.
    function durch(S, schlag) {
      const b = boden(S, S.f);
      S.stock += 1;
      S.punkte += 1;
      if (schlag) {
        b.weg = true;
        S.schlaege += 1;
        S.punkte += K.BONUS;
        S.kette = 0;
        S.glut = true;
        S.vy *= 0.72;
      } else S.kette += 1;
      S.zug = zugVoll(S.stock);
      S.ereignis.push({ art: schlag ? "schlag" : "durch", nr: S.f, kette: S.kette, nass: schlag && b.naesse.length > 0 });
      S.f += 1;
      boden(S, S.f + 5);
    }

    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      S.n = Math.min(K.EIN, S.n + 1);
      S.alpha = (S.einVor + ((S.ein - S.einVor) * S.n) / K.EIN) / K.TEIL;
      S.zug -= DT;
      if (S.zug <= 0) { S.zug = 0; ende(S, "zug"); return; }
      S.vy = Math.min(K.V_MAX, S.vy + K.G * DT);
      S.y += S.vy * DT;
      if (S.vy > 0 && S.y >= S.f) {
        const t = S.ms / 1000;
        const b = boden(S, S.f);
        const was = unter(b, S.alpha, t);
        if (was === "luecke") durch(S, false);
        else if (S.kette >= K.DURCH) durch(S, true);
        else if (was === "nass" && !S.glut) { S.y = S.f; ende(S, "nass"); }
        else {
          // Nach einem Durchschlag glüht sie noch: Eine Pfütze verdampft.
          const dampf = was === "nass";
          if (dampf) pfuetzeBei(b, S.alpha, t).weg = true;
          S.y = S.f;
          const v = S.vy;
          S.vy = -hupfV(S.stock);
          S.kette = 0;
          S.glut = false;
          S.hupfer += 1;
          S.ereignis.push({ art: "hupf", nr: S.f, v, rost: b.art === "schacht" || b.art === "dreh", dampf });
        }
      }
    }

    // Wann (s ab jetzt) die Flamme den nächsten Boden berührt.
    function bisBoden(S) {
      let y = S.y, vy = S.vy, t = 0;
      for (let i = 0; i < 400; i += 1) {
        vy = Math.min(K.V_MAX, vy + K.G * DT);
        y += vy * DT;
        t += DT;
        if (vy > 0 && y >= S.f) return t;
      }
      return t;
    }

    // -----------------------------------------------------------------------
    // Der Pilot: Er kennt die Böden und weiss, wann die Flamme aufsetzt.
    // Er dreht höchstens tempo Umdrehungen je Sekunde und stellt den Turm
    // so, dass sie dann über der Luke ist – oder wenigstens im Trockenen.
    // Mit streu zielt er ungenau, mit reakt wartet er nach jedem Aufsetzen,
    // mit vorsicht < 1 achtet er nicht immer darauf, wo sie aufsetzt.
    // Für die Vorführung, die Prüfskripte und die nachgebildeten Spieler.
    // -----------------------------------------------------------------------
    const pilotNeu = (o = {}) => ({ tempo: 1.6, streu: 0, reakt: 0, vorsicht: 1, kette: true, z: wuerfel(o.saat || 1), hupfer: -1, stock: -1, warte: 0, fehler: 0, achtet: true, ...o });

    // Die Stellung des Turms, bei der u (Umdrehungen des Bodens b) zur Zeit t
    // vorn liegt – die nächste zu alpha.
    const stellung = (b, u, t, alpha) => alpha + wrap(-u - drehBei(b, t) - alpha);

    // Wie gut es ist, beim Aufsetzen bei a zu stehen: in der Luke (je näher
    // an ihrer Mitte, desto besser), im Trockenen (je näher an einer Luke,
    // desto besser) – in der Pfütze gar nicht. Am Rand zählt der Nachbar.
    function guete(b, a, t, mitte) {
      const hier = unter(b, a, t);
      if (hier === "nass") return -1;
      const rand = 0.018;
      const l = unter(b, a - rand, t), r = unter(b, a + rand, t);
      if (hier === "luecke" && l === "luecke" && r === "luecke") return 3 - Math.abs(a - mitte);
      if (l === "nass" || r === "nass") return 0.5 - Math.abs(a - mitte) * 0.1;
      return 1 - Math.abs(a - mitte) * 0.5;
    }

    function pilotZiel(S, P) {
      const t0 = S.ms / 1000;
      const alpha = S.ein / K.TEIL;
      // Nach jedem Aufsetzen und jedem Stockwerk: kurz schauen, neu zielen.
      if (S.hupfer !== P.hupfer || S.stock !== P.stock) {
        P.hupfer = S.hupfer;
        P.stock = S.stock;
        P.warte = P.reakt;
        P.fehler = P.streu ? (P.z() + P.z() + P.z() - 1.5) * P.streu : 0;
        P.achtet = P.z() < P.vorsicht;
      }
      if (P.warte > 0) { P.warte -= K.EIN * DT; return S.ein; }
      if (S.aus) return S.ein;
      const b = boden(S, S.f);
      const tc = bisBoden(S);
      const tz = t0 + tc;
      // So weit kommt die Hand bis zum Aufsetzen (der Turm folgt ihr einen
      // Augenblick später).
      const reicht = P.tempo * Math.max(0, tc - 0.06);
      // Die Luke, die am nächsten liegt.
      let mitte = null;
      for (const l of b.luecken) {
        const s = stellung(b, l.a + l.w / 2, tz, alpha);
        if (mitte === null || Math.abs(s - alpha) < Math.abs(mitte - alpha)) mitte = s;
      }
      if (b.weg || mitte === null) mitte = alpha;
      let ziel;
      if (!P.achtet) {
        // Unachtsam: geradewegs zur Luke, egal, wo sie unterwegs aufsetzt.
        ziel = mitte;
      } else {
        // Von allem, was bis zum Aufsetzen erreichbar ist, das Beste.
        let gut = -2;
        ziel = alpha;
        const n = Math.ceil(reicht / 0.004);
        for (let i = -n; i <= n; i += 1) {
          const a = alpha + (i / Math.max(1, n)) * reicht;
          const g = guete(b, a, tz, mitte) - Math.abs(i / Math.max(1, n)) * 1e-3;
          if (g > gut) { gut = g; ziel = a; }
        }
        // Wer die Luke treffen will, trifft sie nicht ganz genau.
        if (gut > 2) ziel += P.fehler;
      }
      const schritt = P.tempo * K.EIN * DT;
      const neu = alpha + klemm(ziel - alpha, -schritt, schritt);
      return Math.round(neu * K.TEIL);
    }

    // Der Boden als Text: für die Prüfung «dieselbe Welt».
    const r3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3);
    function bodenText(b) {
      const l = b.luecken.map((x) => `${r3(x.a)}+${r3(x.w)}`).join(",");
      const n = b.naesse.map((x) => `${r3(x.a)}+${r3(x.w)}`).join(",");
      const extra = b.dreh ? ` d${r3(b.dreh)}/${r3(b.phase)}` : b.schwapp ? ` s${r3(b.schwapp.A)}/${r3(b.schwapp.P)}/${r3(b.schwapp.phase)}` : "";
      return `${b.nr}${b.art ? ":" + b.art : ""} L${l} N${n}${extra}`;
    }

    // Was die Aufzeichnung trägt: a der Turm (Teile), b die Flamme (Hundertstel
    // Stockwerke), c das Ende (1 Pfütze, 2 kein Zug).
    const FLAGGE = { nass: 1, zug: 2 };
    const GRUND = { 1: "nass", 2: "zug" };

    return {
      K, hupfT, hupfV, mod1, wrap, wuerfel, saatFuer, art, plan, bodenBauen, boden, drehBei, schwappBei, unter, zugVoll, imBogen,
      neuerLauf, eingabe, schritt, ende, bisBoden, pilotNeu, pilotZiel, stellung, bodenText, FLAGGE, GRUND,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1300;          // so lange sieht man, wie die Flamme erlischt
  const TASTEN_TEMPO = 0.85;      // Umdrehungen je Sekunde mit gehaltener Taste
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.leuchtturm", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Form des Turms, in Radien eines Bodens: die Mittelsäule (R_I), wo die
  // Flamme hüpft (R_B), der Boden (R_O), die Mauer innen (R_W) und aussen
  // (R_M). Wie dick ein Boden ist und wie schräg wir von oben schauen (TILT).
  const R_I = 0.24, R_B = 0.62, R_O = 1, R_W = 1.07, R_M = 1.2, DICKE = 0.075, TILT = 0.36;
  const KUGEL = 0.12;             // der Radius des Feuermonsters (Radien des Bodens)

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Flamme erlosch
    dauer: 0,               // die Spielzeit, zu der sie erlosch
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    hand: 0,                // wohin die Hand den Turm stellt (Umdrehungen)
    ziel: { a: 0, b: 0, c: 0 },
    kamY: -0.6, kamV: 0,    // wohin das Bild schaut (Stockwerke) und wie schnell es folgt
    flamme: 1,              // wie gross die Flamme im Bild ist (folgt dem Zug)
    auf: 0,                 // wie hell sie gerade aufflackert (ein neues Stockwerk)
    erloschen: 0,           // 0 brennt, 1 aus
    funken: [], splitter: [], dampf: [], regen: [], gischt: [], zahlen: [],
    blitz: { naechst: 3, hell: 0, seit: -9, x: 0.2, pfad: null, donner: 0 },
    gischtNaechst: 1,
    stoss: 0,
    quetsch: 0,             // wie platt das Monster gerade aufgesetzt hat
    blinzeln: 0,            // 0 offen, 1 zu
    blinzelnAb: 2,          // wann es das nächste Mal blinzelt (Bildzeit)
    blick: 0,               // wohin es schaut (-1 links, 1 rechts)
    winkelVor: 0,
    bereitVy: 0,            // wie schnell es vor dem Start hüpft (fürs Strecken)
    neuling: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    tasten: { links: false, rechts: false },
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let tippEl = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klSturm = null;
  let klRegen = null;
  const zeiger = { id: null, x0: 0, a0: 0 };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulisseAn() {
    if (!klSturm) klSturm = klang()?.kulisse?.("leuchtturm.sturm", { laut: 0.32 }) || null;
    if (!klRegen) klRegen = klang()?.kulisse?.("leuchtturm.regen", { laut: 0.22 }) || null;
  }

  function kulisseAus() {
    klSturm?.stop();
    klRegen?.stop();
    klSturm = null;
    klRegen = null;
  }

  // ---------------------------------------------------------------------------
  // Was im Turm geschieht
  // ---------------------------------------------------------------------------
  const zugAnteil = (S) => clamp(S.zug / kern.zugVoll(S.stock), 0, 1);

  function nachSchritt(S) {
    for (const e of S.ereignis) {
      if (e.art === "hupf") {
        ton(e.rost ? "leuchtturm.rost" : "leuchtturm.hupf", { laut: clamp(0.25 + e.v / 9, 0.25, 0.75), hoehe: 0.92 + Math.random() * 0.16 }, 40);
        funkenStoss(0, R_B, S.f, 4, 0.6);
        state.quetsch = clamp(0.45 + e.v / 7, 0.45, 1);
        if (e.dampf) {
          ton("leuchtturm.zisch", { laut: 0.55, hoehe: 1.2 }, 0);
          dampfStoss(0, R_B, S.f, 16);
        }
      } else if (e.art === "durch") {
        ton("leuchtturm.durch", { laut: 0.42, hoehe: 0.9 + Math.min(4, e.kette) * 0.08 }, 30);
        state.auf = 1;
        kids()?.vibrate?.(6);
      } else if (e.art === "schlag") {
        durchschlag(e);
      } else if (e.art === "aus") {
        sturz(e.grund, state.phase !== "spiel");
      }
    }
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Mit Wucht durch die Bretter: Sie fliegen davon, eine Pfütze verdampft.
  function durchschlag(e) {
    state.auf = 1;
    state.stoss = Math.max(state.stoss, 0.55);
    ton("leuchtturm.schlag", { laut: 0.85 }, 0);
    if (e.nass) ton("leuchtturm.zisch", { laut: 0.4, hoehe: 1.3 }, 0);
    kids()?.vibrate?.([10, 20, 30]);
    const b = state.S.boeden[e.nr];
    splitterStoss(b, e.nr);
    if (e.nass) dampfStoss(0, R_B, e.nr, 14);
    state.zahlen.push({ text: `+${K.BONUS}`, y: e.nr, leben: 1.1 });
  }

  // Das Ende: In der Pfütze zischt sie aus, ohne Zug geht sie aus.
  function sturz(grund, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: kern.FLAGGE[grund] || 1 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = grund;
    if (grund === "nass") {
      ton("leuchtturm.zisch", { laut: 1 }, 0);
      dampfStoss(0, R_B, S.y, 26);
      state.stoss = 0.5;
      kids()?.vibrate?.([30, 40, 60]);
    } else {
      ton("leuchtturm.aus", { laut: 0.9 }, 0);
      dampfStoss(0, R_B, S.y - 0.15, 10, true);
      kids()?.vibrate?.([20, 30, 80]);
    }
    if (nurBild || state.phase !== "spiel") return;
    zeiger.id = null;
    state.tasten.links = false;
    state.tasten.rechts = false;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Hand – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // a: wo die Hand den Turm hinstellt (Teile), b: wo die Flamme ist
  // (Hundertstel Stockwerke), c: das Ende (kern.FLAGGE).
  function handLesen() {
    const S = state.S;
    let ein;
    if (state.autopilot) {
      ein = kern.pilotZiel(S, state.autopilot);
      state.hand = ein / K.TEIL;
    } else ein = Math.round(state.hand * K.TEIL);
    kern.eingabe(S, ein);
    state.ziel = { a: ein, b: Math.round(S.y * 100), c: 0 };
    gegner?.takt(state.punkte, state.ziel);
  }

  function handTakt(dt) {
    const r = (state.tasten.rechts ? 1 : 0) - (state.tasten.links ? 1 : 0);
    if (r && !state.autopilot) state.hand += r * TASTEN_TEMPO * dt;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) handLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) { handTakt(dt); spielTakt(dt); }
    // Ist die Flamme aus, läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: kern.FLAGGE[state.grund] || 1 });
    } else if (state.phase === "bereit") handTakt(dt);
    nebenbei(dt);
    kameraTakt(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // Die Flamme im Bild: ihre Grösse folgt dem Zug, ein neues Stockwerk facht
  // sie kurz an. Funken, Splitter, Dampf, Regen, Gischt und die Blitze.
  function nebenbei(dt) {
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const ziel = state.phase === "bereit" ? 1 : 0.42 + 0.58 * Math.min(1, zugAnteil(S) * 1.7);
    state.flamme += (ziel - state.flamme) * Math.min(1, dt * 8);
    state.auf = Math.max(0, state.auf - dt * 2.2);
    state.stoss = Math.max(0, state.stoss - dt * 2.5);
    monsterTakt(dt);
    state.erloschen = state.endet ? Math.min(1, state.erloschen + dt * 2.2) : 0;
    // Wer zu lange bleibt, hört die Flamme knistern.
    if (laeuft && zugAnteil(S) < 0.3) ton("leuchtturm.flackern", { laut: 0.25 + (0.3 - zugAnteil(S)) * 1.4 }, 260);
    // Ein Funke, ab und zu – im Durchschlag viele.
    const feuer = laeuft && (S.kette >= K.DURCH || S.glut);
    const faellt = laeuft && S.vy > 2.7;
    if ((laeuft || state.phase === "bereit") && !ruhig() && Math.random() < dt * (feuer ? 60 : faellt ? 34 : 9)) {
      const f = flammenOrt();
      funkenStoss(0, R_B, f.y - 0.34, 1, feuer ? 1.2 : 0.5);
    }
    teile(state.funken, dt, (p) => { p.vy += 1.2 * dt; });
    teile(state.splitter, dt, (p) => { p.vy += 3.2 * dt; p.w += p.dw * dt; });
    teile(state.dampf, dt, (p) => { p.vy -= 0.2 * dt; p.r += dt * 0.12; });
    teile(state.zahlen, dt, () => {});
    // Blitz und Donner: alle paar Sekunden.
    const B = state.blitz;
    B.hell = Math.max(0, B.hell - dt * 3.2);
    B.naechst -= dt;
    if (B.naechst <= 0) {
      B.naechst = 4 + Math.random() * 6;
      B.hell = 1;
      B.seit = state.zeit;
      B.x = Math.random() < 0.5 ? 0.06 + Math.random() * 0.2 : 0.74 + Math.random() * 0.2;
      B.pfad = blitzPfad();
      B.donner = 0.25 + Math.random() * 0.9;
    }
    if (B.donner > 0) {
      B.donner -= dt;
      if (B.donner <= 0 && (state.phase !== "ende")) ton("leuchtturm.donner", { laut: 0.35 + Math.random() * 0.3 }, 0);
    }
    regenTakt(dt);
    gischtTakt(dt);
  }

  // Das Monster lebt: Es blinzelt ab und zu, schaut dorthin, wohin der Turm
  // dreht, und federt nach dem Aufsetzen wieder auf.
  function monsterTakt(dt) {
    state.quetsch = Math.max(0, state.quetsch - dt * 5.5);
    if (state.zeit >= state.blinzelnAb) {
      const seit = state.zeit - state.blinzelnAb;
      state.blinzeln = seit < 0.07 ? seit / 0.07 : seit < 0.14 ? 1 - (seit - 0.07) / 0.07 : 0;
      if (seit >= 0.14) {
        state.blinzeln = 0;
        state.blinzelnAb = state.zeit + 1.8 + Math.random() * 3.2;
      }
    }
    const w = turmWinkel();
    const dw = dt > 0 ? (w - state.winkelVor) / dt : 0;
    state.winkelVor = w;
    state.blick += (clamp(-dw * 1.6, -1, 1) - state.blick) * Math.min(1, dt * 6);
    if (state.phase === "bereit") {
      const T = kern.hupfT(0);
      const p = (state.zeit % T) / T;
      state.bereitVy = -(K.G * T / 2) * (1 - 2 * p);
      if (p < dt / T + 1e-6) state.quetsch = 0.6;
    }
  }

  function teile(liste, dt, extra) {
    for (let i = liste.length - 1; i >= 0; i -= 1) {
      const p = liste[i];
      p.leben -= dt;
      if (p.leben <= 0) { liste.splice(i, 1); continue; }
      if (p.vx !== undefined) {
        extra(p);
        p.x += p.vx * dt;
        p.z += (p.vz || 0) * dt;
        p.y += p.vy * dt;
      } else extra(p);
    }
  }

  // Funken an einem Ort im Turm (Winkel w, Radius r, Tiefe y).
  function funkenStoss(w, r, y, n, tempo) {
    if (ruhig()) return;
    const x0 = r * Math.sin(TAU * w), z0 = r * Math.cos(TAU * w);
    for (let i = 0; i < n; i += 1) {
      if (state.funken.length > 90) break;
      const a = Math.random() * TAU;
      state.funken.push({ x: x0 + (Math.random() - 0.5) * 0.08, z: z0, y: y - Math.random() * 0.05, vx: Math.cos(a) * 0.25 * tempo, vz: 0, vy: -0.35 * tempo - Math.random() * 0.5 * tempo, leben: 0.4 + Math.random() * 0.5, max: 0.9 });
    }
  }

  function dampfStoss(w, r, y, n, rauch = false) {
    const x0 = r * Math.sin(TAU * w), z0 = r * Math.cos(TAU * w);
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      if (state.dampf.length > 60) break;
      state.dampf.push({ x: x0 + (Math.random() - 0.5) * 0.2, z: z0, y: y - Math.random() * 0.1, vx: (Math.random() - 0.5) * 0.3, vz: 0, vy: -0.25 - Math.random() * 0.4, r: 0.05 + Math.random() * 0.06, leben: 0.8 + Math.random() * 0.8, max: 1.6, rauch });
    }
  }

  // Die Bretter eines Bodens fliegen davon – rund um die Flamme.
  function splitterStoss(b, nr) {
    const zahl = ruhig() ? 8 : 22;
    for (let i = 0; i < zahl; i += 1) {
      const w = (Math.random() - 0.5) * 0.5;
      const r = R_I + 0.1 + Math.random() * (R_O - R_I - 0.1);
      const x = r * Math.sin(TAU * w), z = r * Math.cos(TAU * w);
      state.splitter.push({ x, z, y: nr, vx: x * (1.2 + Math.random()), vz: 0, vy: -0.6 - Math.random() * 0.9, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 18, l: 0.08 + Math.random() * 0.1, leben: 0.7 + Math.random() * 0.5, max: 1.2, eisen: b.art === "schacht" || b.art === "dreh" });
    }
  }

  function blitzPfad() {
    const p = [[0, 0]];
    let x = 0;
    for (let i = 1; i <= 9; i += 1) {
      x += (Math.random() - 0.5) * 0.09;
      p.push([x, i / 9]);
    }
    return p;
  }

  function regenTakt(dt) {
    const soll = ruhig() ? 0 : Math.round(clamp(view.cssW * view.cssH / 5200, 30, 140));
    while (state.regen.length < soll) state.regen.push({ x: Math.random(), y: Math.random(), v: 0.9 + Math.random() * 0.6, l: 0.02 + Math.random() * 0.025 });
    if (state.regen.length > soll) state.regen.length = soll;
    for (const r of state.regen) {
      r.y += r.v * dt;
      r.x += r.v * dt * 0.18;
      if (r.y > 1.05) { r.y = -0.05; r.x = Math.random() * 1.1 - 0.1; }
    }
  }

  // Gischt an der Mauer, wo die Brandung anschlägt.
  function gischtTakt(dt) {
    state.gischtNaechst -= dt;
    if (state.gischtNaechst <= 0 && !ruhig()) {
      state.gischtNaechst = 0.9 + Math.random() * 1.6;
      const seite = Math.random() < 0.5 ? -1 : 1;
      for (let i = 0; i < 16; i += 1) {
        state.gischt.push({ seite, dx: Math.random() * 0.35, vx: seite * (0.05 + Math.random() * 0.25), vy: -(0.25 + Math.random() * 0.35), y: 0, leben: 0.9 + Math.random() * 0.7, max: 1.6, r: 0.006 + Math.random() * 0.012 });
      }
    }
    for (let i = state.gischt.length - 1; i >= 0; i -= 1) {
      const p = state.gischt[i];
      p.leben -= dt;
      if (p.leben <= 0) { state.gischt.splice(i, 1); continue; }
      p.vy += 0.45 * dt;
      p.dx += p.vx * dt * p.seite;
      p.y += p.vy * dt;
    }
  }

  // Das Bild folgt der Flamme: Es schaut auf den Boden unter ihr, beim Fall
  // gleitet es mit. Vor dem Start zeigt es das Leuchtfeuer oben.
  function kameraTakt(dt, sofort = false) {
    const S = state.S;
    let ziel = state.phase === "bereit" ? -0.62 : S.f - 0.12;
    // Die Flamme bleibt im Bild, auch wenn sie schnell fällt.
    if (view.SF > 0 && state.phase !== "bereit") ziel = Math.max(ziel, S.y - (view.ph * 0.66 - view.cy0) / view.SF);
    if (sofort) { state.kamY = ziel; state.kamV = 0; return; }
    const w = state.phase === "bereit" ? 6 : 11;
    const a = w * w * (ziel - state.kamY) - 2 * w * state.kamV;
    state.kamV += a * dt;
    state.kamY += state.kamV * dt;
  }

  function klangTakt() {
    const laut = state.phase === "ende" ? 0 : 1;
    klSturm?.laut(0.3 * laut);
    klRegen?.laut(0.2 * laut);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // S: ein Radius des Bodens in Bildpunkten, SF: ein Stockwerk, cy0: wo das
  // Stockwerk steht, auf das das Bild schaut.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, S: 0, SF: 0, cx: 0, cy0: 0, horizont: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "lht-platz");
    feld = shell.el("div", "lht-feld");
    canvas = document.createElement("canvas");
    canvas.className = "lht-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    // Der Hinweis vor dem Start: ein Finger, der hin und her zieht.
    tippEl = shell.el("div", "lht-tipp");
    tippEl.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 96 40");
    const pfeil = document.createElementNS(ns, "path");
    pfeil.setAttribute("d", "M10 20h76M10 20l9-8M10 20l9 8M86 20l-9-8M86 20l-9 8");
    pfeil.setAttribute("class", "lht-tipp-pfeil");
    const punkt = document.createElementNS(ns, "circle");
    punkt.setAttribute("cx", "48");
    punkt.setAttribute("cy", "20");
    punkt.setAttribute("r", "8");
    punkt.setAttribute("class", "lht-tipp-punkt");
    svg.append(pfeil, punkt);
    tippEl.append(svg);
    feld.append(tippEl);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    canvas.width = view.pw;
    canvas.height = view.ph;
    const oben = frei * dpr;
    view.S = Math.max(20, Math.min((view.pw * 0.985) / (2 * R_M), (view.ph - oben) / 3.45));
    view.SF = view.S * 1.0;
    view.cx = Math.round(view.pw / 2);
    view.cy0 = Math.round(oben + (view.ph - oben) * 0.3);
    view.horizont = Math.round(view.ph * 0.74);
    bilder = null;
    if (tippEl) {
      tippEl.style.left = `${(view.cx / dpr).toFixed(1)}px`;
      tippEl.style.top = `${((view.cy0 + (0.62 - state.kamY) * view.SF + R_B * view.S * TILT + view.S * 0.32) / dpr).toFixed(1)}px`;
    }
  }

  // Wo ein Punkt des Turms im Bild steht: Winkel w (Umdrehungen, 0 vorn),
  // Radius r, Tiefe y (Stockwerke).
  const Yb = (y) => view.cy0 + (y - state.kamY) * view.SF;
  const bx = (w, r) => view.cx + r * Math.sin(TAU * w) * view.S;
  const by = (w, r, y) => Yb(y) + r * Math.cos(TAU * w) * view.S * TILT;

  // ---------------------------------------------------------------------------
  // Vorgemalt: Himmel und Meer, die Mauer, die Säule, das Leuchtfeuer, Licht
  // ---------------------------------------------------------------------------
  let bilder = null;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Ein fester Würfel für alles, was nur gut aussehen soll.
  const bildWuerfel = (saat) => kern.wuerfel(saat);

  function alleBilder() {
    if (bilder) return bilder;
    bilder = {
      himmel: himmelBild(false),
      himmelHell: null,
      wand: wandBild(false),
      wandHell: null,
      kante: kanteBild(),
      saeule: saeuleBild(),
      laterne: laterneBild(),
      glut: glutBild(),
      pool: poolBild(),
      funke: funkeBild(),
      monster: { warm: koerperBild("warm"), heiss: koerperBild("heiss"), blau: koerperBild("blau"), kohle: koerperBild("kohle") },
    };
    return bilder;
  }

  // Der Himmel in der Sturmnacht, das Meer und am Horizont ein heller Streif.
  function himmelBild(hell) {
    const w = view.pw, h = view.ph;
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const hz = view.horizont;
    const v = x.createLinearGradient(0, 0, 0, hz);
    v.addColorStop(0, hell ? "#5d6f9c" : "#070b1a");
    v.addColorStop(0.55, hell ? "#8193bd" : "#121c36");
    v.addColorStop(1, hell ? "#a6b3d4" : "#26324f");
    x.fillStyle = v;
    x.fillRect(0, 0, w, hz);
    const z = bildWuerfel(hell ? 919 : 917);
    // Wolken: dunkle Bänke mit hellerem Rand, wo der Mond durchkommt.
    for (let i = 0; i < 46; i += 1) {
      const cx = z() * w, cy = Math.pow(z(), 1.4) * hz * 0.85;
      const rx = (0.08 + z() * 0.22) * w, ry = rx * (0.18 + z() * 0.16);
      const a = 0.18 + z() * 0.3;
      x.fillStyle = hell ? `rgba(220,228,255,${a * 0.5})` : `rgba(${18 + Math.floor(z() * 16)},${24 + Math.floor(z() * 16)},${44 + Math.floor(z() * 20)},${a})`;
      x.beginPath();
      x.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      x.fill();
      x.fillStyle = hell ? `rgba(255,255,255,${a * 0.35})` : `rgba(120,140,190,${a * 0.18})`;
      x.beginPath();
      x.ellipse(cx, cy - ry * 0.35, rx * 0.8, ry * 0.45, 0, 0, TAU);
      x.fill();
    }
    // Der Mond hinter den Wolken.
    const mx = w * 0.82, my = hz * 0.18, mr = Math.max(8, view.S * 0.16);
    const mg = x.createRadialGradient(mx, my, 0, mx, my, mr * 5);
    mg.addColorStop(0, hell ? "rgba(255,255,255,0.6)" : "rgba(200,214,255,0.35)");
    mg.addColorStop(1, "rgba(200,214,255,0)");
    x.fillStyle = mg;
    x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    x.fillStyle = hell ? "#ffffff" : "#d8e0f4";
    x.beginPath();
    x.arc(mx, my, mr, 0, TAU);
    x.fill();
    x.fillStyle = hell ? "rgba(120,140,190,0.35)" : "rgba(28,36,64,0.8)";
    x.beginPath();
    x.ellipse(mx - mr * 0.2, my + mr * 0.3, mr * 2.6, mr * 0.55, -0.1, 0, TAU);
    x.fill();
    // Das Meer: dunkel, mit Wellenkämmen und Schaum.
    const m = x.createLinearGradient(0, hz, 0, h);
    m.addColorStop(0, hell ? "#4d6a86" : "#16283a");
    m.addColorStop(1, hell ? "#22384c" : "#060c14");
    x.fillStyle = m;
    x.fillRect(0, hz, w, h - hz);
    x.fillStyle = hell ? "rgba(255,255,255,0.5)" : "rgba(180,206,230,0.28)";
    x.fillRect(0, hz - 1, w, Math.max(1, view.dpr));
    for (let i = 0; i < 120; i += 1) {
      const yy = hz + Math.pow(z(), 1.6) * (h - hz);
      const tiefe = (yy - hz) / Math.max(1, h - hz);
      const lw = (0.01 + z() * 0.05) * w * (0.4 + tiefe * 1.6);
      const xx = z() * w;
      x.strokeStyle = hell ? `rgba(240,248,255,${0.25 + z() * 0.3})` : `rgba(160,196,220,${0.08 + z() * 0.16 + tiefe * 0.1})`;
      x.lineWidth = Math.max(1, view.dpr * (0.6 + tiefe * 1.6));
      x.beginPath();
      x.moveTo(xx, yy);
      x.quadraticCurveTo(xx + lw / 2, yy - lw * 0.12, xx + lw, yy);
      x.stroke();
    }
    // Die Ecken dunkler – hier eingebacken statt jedes Bild darübergelegt.
    const vg = x.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.45, Math.max(w, h) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(2,4,12,0.55)");
    x.fillStyle = vg;
    x.fillRect(0, 0, w, h);
    return c;
  }

  // Die Mauer innen: die hintere Hälfte des Turms, geweisselt, mit einem
  // Bogenfenster je Stockwerk. Eine Kachel ist zwei Stockwerke hoch und
  // beginnt bei der Mitte eines Bodens.
  function wandBild(hell) {
    const S = view.S, SF = view.SF;
    const w = Math.round(2 * R_W * S), h = Math.round(2 * SF);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const quer = x.createLinearGradient(0, 0, w, 0);
    quer.addColorStop(0, "#151a28");
    quer.addColorStop(0.18, "#2c3349");
    quer.addColorStop(0.5, "#3c4560");
    quer.addColorStop(0.82, "#2c3349");
    quer.addColorStop(1, "#151a28");
    x.fillStyle = quer;
    x.fillRect(0, 0, w, h);
    // Die Steine: Reihen, die zur Seite hin schmaler werden (die Rundung).
    const z = bildWuerfel(4421);
    const reihe = Math.max(5, SF / 7);
    x.lineWidth = Math.max(1, view.dpr * 0.8);
    for (let r = 0, yy = 0; yy < h; r += 1, yy += reihe) {
      x.strokeStyle = "rgba(8,10,20,0.35)";
      x.beginPath();
      x.moveTo(0, yy);
      x.lineTo(w, yy);
      x.stroke();
      const n = 14;
      for (let i = 0; i <= n; i += 1) {
        const u = (i + (r % 2) * 0.5) / n;
        const xx = w / 2 + Math.sin((u - 0.5) * Math.PI) * w / 2;
        x.beginPath();
        x.moveTo(xx, yy);
        x.lineTo(xx, yy + reihe);
        x.stroke();
        if (z() < 0.35) {
          x.fillStyle = `rgba(${z() < 0.5 ? "255,255,255" : "0,0,0"},${0.02 + z() * 0.04})`;
          const nx = w / 2 + Math.sin((u + 1 / n - 0.5) * Math.PI) * w / 2;
          x.fillRect(xx, yy, nx - xx, reihe);
        }
      }
    }
    // Die Fenster: je Stockwerk eines, abwechselnd links und rechts.
    for (let k = 0; k < 2; k += 1) {
      const fx = w / 2 + (k ? 1 : -1) * 0.56 * R_W * S;
      const fy = (k + 1) * SF - 0.5 * SF;
      const fw = 0.24 * S, fh = 0.44 * SF;
      fensterMalen(x, fx, fy, fw, fh, hell, k);
    }
    return c;
  }

  function fensterMalen(x, fx, fy, fw, fh, hell, k) {
    const z = bildWuerfel(700 + k);
    const pfad = () => {
      x.beginPath();
      x.moveTo(fx - fw / 2, fy + fh / 2);
      x.lineTo(fx - fw / 2, fy - fh / 2 + fw / 2);
      x.arc(fx, fy - fh / 2 + fw / 2, fw / 2, Math.PI, 0);
      x.lineTo(fx + fw / 2, fy + fh / 2);
      x.closePath();
    };
    // Die Laibung.
    x.fillStyle = "#11141f";
    x.save();
    x.translate(fx, fy);
    x.scale(1.22, 1.1);
    x.translate(-fx, -fy);
    pfad();
    x.fill();
    x.restore();
    // Draussen: Nacht, Regen – beim Blitz hell.
    const v = x.createLinearGradient(0, fy - fh / 2, 0, fy + fh / 2);
    v.addColorStop(0, hell ? "#d8e4ff" : "#0d1630");
    v.addColorStop(1, hell ? "#8ea4d6" : "#1d2c4e");
    x.fillStyle = v;
    pfad();
    x.fill();
    x.save();
    pfad();
    x.clip();
    x.strokeStyle = hell ? "rgba(255,255,255,0.7)" : "rgba(150,180,230,0.35)";
    x.lineWidth = Math.max(1, view.dpr * 0.7);
    for (let i = 0; i < 14; i += 1) {
      const rx = fx - fw / 2 + z() * fw, ry = fy - fh / 2 + z() * fh;
      x.beginPath();
      x.moveTo(rx, ry);
      x.lineTo(rx + fh * 0.04, ry + fh * 0.16);
      x.stroke();
    }
    x.restore();
    // Sprossen.
    x.strokeStyle = "#0b0d16";
    x.lineWidth = Math.max(1.5, fw * 0.07);
    x.beginPath();
    x.moveTo(fx, fy - fh / 2);
    x.lineTo(fx, fy + fh / 2);
    x.moveTo(fx - fw / 2, fy + fh * 0.05);
    x.lineTo(fx + fw / 2, fy + fh * 0.05);
    x.stroke();
    // Das Sims.
    x.fillStyle = "#4a536d";
    x.fillRect(fx - fw * 0.66, fy + fh / 2, fw * 1.32, Math.max(2, fh * 0.07));
  }

  // Die aufgeschnittene Mauer: Quader im Schnitt, links und rechts.
  function kanteBild() {
    const S = view.S, SF = view.SF;
    const w = Math.max(2, Math.round((R_M - R_W) * S)), h = Math.round(2 * SF);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const v = x.createLinearGradient(0, 0, w, 0);
    v.addColorStop(0, "#5c6580");
    v.addColorStop(0.5, "#8790aa");
    v.addColorStop(1, "#4b536b");
    x.fillStyle = v;
    x.fillRect(0, 0, w, h);
    const z = bildWuerfel(31);
    const q = Math.max(6, SF / 4.5);
    x.strokeStyle = "rgba(14,16,28,0.7)";
    x.lineWidth = Math.max(1, view.dpr);
    for (let yy = 0; yy < h; yy += q) {
      x.beginPath();
      x.moveTo(0, yy);
      x.lineTo(w, yy);
      x.stroke();
      x.fillStyle = `rgba(255,255,255,${0.03 + z() * 0.06})`;
      x.fillRect(0, yy + 1, w, Math.max(1, q * 0.18));
    }
    return c;
  }

  // Die Mittelsäule zwischen zwei Böden – unten mit dem Rand, wo sie auf dem
  // Boden steht.
  function saeuleBild() {
    const S = view.S, SF = view.SF;
    const rw = R_I * S, ry = R_I * S * TILT;
    const w = Math.round(2 * rw), h = Math.round(SF + ry + 2);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const v = x.createLinearGradient(0, 0, w, 0);
    v.addColorStop(0, "#1d2130");
    v.addColorStop(0.35, "#5a6077");
    v.addColorStop(0.55, "#6c7189");
    v.addColorStop(1, "#191c29");
    x.fillStyle = v;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(w, 0);
    x.lineTo(w, SF);
    x.ellipse(rw, SF, rw, ry, 0, 0, Math.PI);
    x.closePath();
    x.fill();
    // Fugen.
    x.strokeStyle = "rgba(10,12,22,0.45)";
    x.lineWidth = Math.max(1, view.dpr * 0.8);
    const q = Math.max(5, SF / 6);
    for (let yy = q; yy < SF; yy += q) {
      x.beginPath();
      x.ellipse(rw, yy, rw, ry, 0, 0, Math.PI);
      x.stroke();
    }
    return c;
  }

  // Das Leuchtfeuer oben: Galerie, Laterne mit der Linse, die rote Kuppel.
  function laterneBild() {
    const S = view.S, SF = view.SF;
    const w = Math.round(2.5 * S), h = Math.round(1.75 * SF);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const mx = w / 2;
    const unten = h - 0.02 * SF;
    // Die Galerie mit dem Geländer.
    const gw = 1.3 * S;
    x.fillStyle = "#2b3044";
    x.beginPath();
    x.ellipse(mx, unten - 0.12 * SF, gw, gw * TILT * 0.55, 0, 0, TAU);
    x.fill();
    x.fillStyle = "#3d4460";
    x.fillRect(mx - gw, unten - 0.14 * SF, gw * 2, 0.08 * SF);
    // Das Glashaus.
    const lw = 0.62 * S, lo = unten - 0.95 * SF, lu = unten - 0.18 * SF;
    const glas = x.createLinearGradient(mx - lw, 0, mx + lw, 0);
    glas.addColorStop(0, "rgba(40,50,80,0.9)");
    glas.addColorStop(0.5, "rgba(90,110,150,0.6)");
    glas.addColorStop(1, "rgba(40,50,80,0.9)");
    x.fillStyle = glas;
    x.fillRect(mx - lw, lo, 2 * lw, lu - lo);
    // Die Linse: Ringe aus Licht.
    const lc = (lo + lu) / 2;
    const licht = x.createRadialGradient(mx, lc, 0, mx, lc, lw * 1.4);
    licht.addColorStop(0, "rgba(255,250,220,1)");
    licht.addColorStop(0.25, "rgba(255,226,140,0.95)");
    licht.addColorStop(0.6, "rgba(255,170,60,0.35)");
    licht.addColorStop(1, "rgba(255,150,40,0)");
    x.fillStyle = licht;
    x.fillRect(mx - lw * 1.4, lc - lw * 1.4, lw * 2.8, lw * 2.8);
    x.strokeStyle = "rgba(255,240,200,0.55)";
    x.lineWidth = Math.max(1, view.dpr);
    for (let i = 1; i <= 4; i += 1) {
      x.beginPath();
      x.ellipse(mx, lc, lw * 0.18 * i, (lu - lo) * 0.11 * i, 0, 0, TAU);
      x.stroke();
    }
    // Die Streben.
    x.strokeStyle = "#141826";
    x.lineWidth = Math.max(2, S * 0.025);
    for (const f of [-1, -0.45, 0.45, 1]) {
      x.beginPath();
      x.moveTo(mx + f * lw, lo);
      x.lineTo(mx + f * lw, lu);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(mx - lw, (lo + lu) / 2 + (lu - lo) * 0.18);
    x.lineTo(mx + lw, (lo + lu) / 2 + (lu - lo) * 0.18);
    x.stroke();
    // Die Kuppel.
    const kv = x.createLinearGradient(mx - lw, 0, mx + lw, 0);
    kv.addColorStop(0, "#4a1014");
    kv.addColorStop(0.45, "#b02a2a");
    kv.addColorStop(1, "#3a0c10");
    x.fillStyle = kv;
    x.beginPath();
    x.moveTo(mx - lw * 1.1, lo);
    x.quadraticCurveTo(mx - lw * 0.9, lo - 0.42 * SF, mx, lo - 0.5 * SF);
    x.quadraticCurveTo(mx + lw * 0.9, lo - 0.42 * SF, mx + lw * 1.1, lo);
    x.closePath();
    x.fill();
    x.fillStyle = "#2a2f42";
    x.beginPath();
    x.arc(mx, lo - 0.53 * SF, S * 0.05, 0, TAU);
    x.fill();
    // Das Geländer.
    x.strokeStyle = "#151926";
    x.lineWidth = Math.max(1.5, S * 0.014);
    x.beginPath();
    x.moveTo(mx - gw, unten - 0.32 * SF);
    x.lineTo(mx + gw, unten - 0.32 * SF);
    for (let i = 0; i <= 12; i += 1) {
      const xx = mx - gw + (i / 12) * 2 * gw;
      x.moveTo(xx, unten - 0.32 * SF);
      x.lineTo(xx, unten - 0.1 * SF);
    }
    x.stroke();
    return c;
  }

  // Das Licht der Flamme: ein warmer Schein, im Bild aufaddiert.
  function glutBild() {
    const r = Math.max(8, Math.round(view.S * 0.75));
    const c = leinwand(2 * r, 2 * r);
    const x = c.getContext("2d");
    const v = x.createRadialGradient(r, r, 0, r, r, r);
    v.addColorStop(0, "rgba(255,214,140,0.55)");
    v.addColorStop(0.25, "rgba(255,150,60,0.25)");
    v.addColorStop(0.6, "rgba(220,90,30,0.08)");
    v.addColorStop(1, "rgba(200,60,20,0)");
    x.fillStyle = v;
    x.fillRect(0, 0, 2 * r, 2 * r);
    return c;
  }

  // Ein Funke: ein weicher, heller Punkt.
  function funkeBild() {
    const r = Math.max(3, Math.round(view.S * 0.03));
    const c = leinwand(2 * r, 2 * r);
    const x = c.getContext("2d");
    const v = x.createRadialGradient(r, r, 0, r, r, r);
    v.addColorStop(0, "rgba(255,250,220,1)");
    v.addColorStop(0.35, "rgba(255,190,90,0.9)");
    v.addColorStop(1, "rgba(255,120,40,0)");
    x.fillStyle = v;
    x.fillRect(0, 0, 2 * r, 2 * r);
    return c;
  }

  // Der Lichtkreis auf dem Boden unter der Flamme (schon schräg gesehen).
  function poolBild() {
    const rx = Math.max(8, Math.round(view.S * 0.62)), ry = Math.max(4, Math.round(rx * TILT));
    const c = leinwand(2 * rx, 2 * ry);
    const x = c.getContext("2d");
    x.save();
    x.translate(rx, ry);
    x.scale(1, ry / rx);
    const v = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    v.addColorStop(0, "rgba(255,190,100,0.6)");
    v.addColorStop(0.4, "rgba(255,140,50,0.22)");
    v.addColorStop(1, "rgba(255,120,40,0)");
    x.fillStyle = v;
    x.beginPath();
    x.arc(0, 0, rx, 0, TAU);
    x.fill();
    x.restore();
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  // Wo die Flamme ist (Tiefe ihres Fusses) und wo sie im Bild steht.
  function flammenOrt() {
    const S = state.S;
    if (state.phase === "bereit") {
      // Vor dem Start hüpft sie im Takt – nur im Bild.
      const T = kern.hupfT(0);
      const p = (state.zeit % T) / T;
      return { y: -4 * K.G * T * T / 8 * p * (1 - p) };
    }
    return { y: S.y };
  }

  // Die Stellung des Turms im Bild (Umdrehungen).
  const turmWinkel = () => (state.phase === "bereit" ? state.hand : state.S.alpha);

  // Ein Bogen des Bodens als Fläche: von w0 nach w1 (Umdrehungen der Welt),
  // zwischen den Radien r0 und r1, in der Höhe yy (Bildpunkte).
  function bogenPfad(cx, yy, w0, w1, r0, r1) {
    const S = view.S;
    const p0 = Math.PI / 2 - TAU * w0, p1 = Math.PI / 2 - TAU * w1;
    g.moveTo(cx + r1 * S * Math.cos(p0), yy + r1 * S * TILT * Math.sin(p0));
    g.ellipse(cx, yy, r1 * S, r1 * S * TILT, 0, p0, p1, true);
    g.lineTo(cx + r0 * S * Math.cos(p1), yy + r0 * S * TILT * Math.sin(p1));
    g.ellipse(cx, yy, r0 * S, r0 * S * TILT, 0, p1, p0, false);
    g.closePath();
  }

  // Die Stirnseite vorn: wo der Boden zum Betrachter schaut (cos > 0).
  function stirnPfad(cx, yy, w0, w1, r, dicke) {
    const S = view.S;
    // Nur der vordere Teil (-0.25 … 0.25 um 0).
    const a = Math.max(w0, -0.25), b = Math.min(w1, 0.25);
    if (b <= a) return false;
    const p0 = Math.PI / 2 - TAU * a, p1 = Math.PI / 2 - TAU * b;
    g.moveTo(cx + r * S * Math.cos(p0), yy + r * S * TILT * Math.sin(p0));
    g.ellipse(cx, yy, r * S, r * S * TILT, 0, p0, p1, true);
    g.lineTo(cx + r * S * Math.cos(p1), yy + dicke + r * S * TILT * Math.sin(p1));
    g.ellipse(cx, yy + dicke, r * S, r * S * TILT, 0, p1, p0, false);
    g.closePath();
    return true;
  }

  // Die Bögen eines Bodens, auf -0.5 … 1.5 gelegt, damit die Stirn vorn
  // (um 0) in einem Stück liegt.
  function feste(b, dreh) {
    // Die Luken in Weltwinkeln, sortiert; dazwischen ist Boden.
    const l = b.luecken.map((x) => ({ a: kern.mod1(x.a + dreh), w: x.w })).sort((p, q) => p.a - q.a);
    const out = [];
    for (let i = 0; i < l.length; i += 1) {
      const von = l[i].a + l[i].w;
      const bis = i + 1 < l.length ? l[i + 1].a : l[0].a + 1;
      if (bis > von) out.push([von, bis]);
    }
    return out;
  }

  // Liegt u (Umdrehungen des Bodens) in einer Luke?
  const luckeBei = (b, u) => b.luecken.some((l) => kern.imBogen(u, l.a, l.w));
  const rgb = (c, k) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
  const HOLZ = [[128, 86, 52], [118, 80, 50], [136, 94, 58], [112, 76, 46]];
  const EISEN = [74, 78, 92];
  const MESSING = [150, 116, 62];

  // Ein Boden: Bretter, Rost oder Drehteller, die Pfützen darauf.
  function zeichneBoden(b, alpha, t, fokus) {
    if (b.weg) return;
    const S = view.S;
    const cx = view.cx, yy = Yb(b.nr);
    const dreh = alpha + kern.drehBei(b, t);
    // Je weiter unter der Flamme, desto dunkler (der Turm ist ein Schacht).
    const tief = b.nr - fokus;
    const k = tief <= 0 ? 0.95 : clamp(0.95 - tief * 0.17, 0.32, 0.95);
    const eisen = b.art === "schacht";
    const teller = b.art === "dreh";
    const farbe = teller ? MESSING : eisen ? EISEN : HOLZ[b.nr % 4];
    const bogen = feste(b, dreh);
    const dicke = DICKE * S;
    // Die Stirn vorn, dann die Fläche.
    g.fillStyle = rgb(farbe, k * 0.5);
    g.beginPath();
    for (const [w0, w1] of bogen) {
      for (const o of [-1, 0, 1]) stirnPfad(cx, yy, w0 + o, w1 + o, R_O, dicke);
    }
    g.fill();
    // Die Schnittkanten an den Luken.
    g.fillStyle = rgb(farbe, k * 0.38);
    g.beginPath();
    for (const [w0, w1] of bogen) {
      for (const w of [w0, w1]) {
        const c = Math.cos(TAU * w);
        if (c < -0.2) continue;
        const x0 = bx(w, R_I), x1 = bx(w, R_O);
        const y0 = yy + R_I * S * TILT * c, y1 = yy + R_O * S * TILT * c;
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.lineTo(x1, y1 + dicke);
        g.lineTo(x0, y0 + dicke);
        g.closePath();
      }
    }
    g.fill();
    g.fillStyle = rgb(farbe, k);
    g.beginPath();
    for (const [w0, w1] of bogen) bogenPfad(cx, yy, w0, w1, R_I, R_O);
    g.fill();
    // Fugen, Rost oder Zähne – sie drehen mit, so sieht man die Drehung.
    g.lineWidth = Math.max(1, S * (eisen ? 0.012 : 0.009));
    g.strokeStyle = eisen ? `rgba(12,12,18,${0.75 * k})` : `rgba(30,16,8,${0.55 * k})`;
    g.beginPath();
    const n = eisen ? 40 : teller ? 24 : 28;
    for (let i = 0; i < n; i += 1) {
      const u = i / n;
      const w = u + dreh;
      if (luckeBei(b, u)) continue;
      g.moveTo(bx(w, R_I + 0.02), by(w, R_I + 0.02, b.nr));
      g.lineTo(bx(w, R_O - 0.01), by(w, R_O - 0.01, b.nr));
    }
    g.stroke();
    if (eisen || teller) {
      // Ringe im Rost, beim Drehteller ein Messingrand.
      g.strokeStyle = teller ? `rgba(255,220,140,${0.45 * k})` : `rgba(12,12,18,${0.7 * k})`;
      g.lineWidth = Math.max(1, S * (teller ? 0.016 : 0.012));
      g.beginPath();
      for (const [w0, w1] of bogen) {
        for (const r of teller ? [R_O - 0.03, 0.55] : [0.45, 0.66, 0.86]) {
          const p0 = Math.PI / 2 - TAU * w0, p1 = Math.PI / 2 - TAU * w1;
          g.moveTo(cx + r * S * Math.cos(p0), yy + r * S * TILT * Math.sin(p0));
          g.ellipse(cx, yy, r * S, r * S * TILT, 0, p0, p1, true);
        }
      }
      g.stroke();
      if (teller) {
        // Die Zähne an der Stirn.
        g.strokeStyle = `rgba(20,14,6,${0.8 * k})`;
        g.lineWidth = Math.max(1.5, S * 0.018);
        g.beginPath();
        for (let i = 0; i < 48; i += 1) {
          const u = i / 48, w = u + dreh;
          const c = Math.cos(TAU * w);
          if (c < 0.05) continue;
          if (luckeBei(b, u)) continue;
          const x = bx(w, R_O), y = by(w, R_O, b.nr);
          g.moveTo(x, y + dicke * 0.15);
          g.lineTo(x, y + dicke * 0.9);
        }
        g.stroke();
      }
    } else {
      // Ein heller Rand vorn an den Brettern.
      g.strokeStyle = `rgba(255,214,160,${0.16 * k})`;
      g.lineWidth = Math.max(1, S * 0.008);
      g.beginPath();
      for (const [w0, w1] of bogen) {
        for (const o of [-1, 0, 1]) {
          const a = Math.max(w0 + o, -0.25), e = Math.min(w1 + o, 0.25);
          if (e <= a) continue;
          const p0 = Math.PI / 2 - TAU * a, p1 = Math.PI / 2 - TAU * e;
          g.moveTo(cx + R_O * S * Math.cos(p0), yy + R_O * S * TILT * Math.sin(p0));
          g.ellipse(cx, yy, R_O * S, R_O * S * TILT, 0, p0, p1, true);
        }
      }
      g.stroke();
    }
    // Die Pfützen: dunkles Wasser mit hellem Rand und Ringen von den Tropfen.
    const naesse = b.naesse.filter((p) => !p.weg);
    if (naesse.length) {
      const s = kern.schwappBei(b, t);
      const welle = 0.5 + 0.5 * Math.sin(state.zeit * 3 + b.nr);
      g.fillStyle = `rgba(${Math.round(30 * k + 10)},${Math.round(92 * k + 14)},${Math.round(150 * k + 20)},0.96)`;
      g.beginPath();
      for (const p of naesse) bogenPfad(cx, yy, p.a + dreh + s, p.a + p.w + dreh + s, R_I + 0.04, R_O - 0.04);
      g.fill();
      g.strokeStyle = `rgba(150,215,255,${(0.55 + 0.25 * welle) * k})`;
      g.lineWidth = Math.max(1.5, S * 0.014);
      g.stroke();
      // Der Glanz.
      g.strokeStyle = `rgba(220,240,255,${0.3 * k})`;
      g.lineWidth = Math.max(1, S * 0.01);
      g.beginPath();
      for (const p of naesse) {
        const m = p.a + p.w / 2 + dreh + s;
        const p0 = Math.PI / 2 - TAU * (m - p.w * 0.3), p1 = Math.PI / 2 - TAU * (m + p.w * 0.3);
        const r = (R_I + R_O) / 2 + 0.12;
        g.moveTo(cx + r * S * Math.cos(p0), yy + r * S * TILT * Math.sin(p0));
        g.ellipse(cx, yy, r * S, r * S * TILT, 0, p0, p1, true);
      }
      g.stroke();
    }
  }

  // Die Säule zwischen Boden nr-1 und nr, mit dem Handlauf der Wendeltreppe,
  // der mit dem Turm dreht.
  // Die Wendeltreppe: Stufen schrauben sich zwischen zwei Böden um die
  // Säule, mit einem Handlauf aus Messing. Die hinteren liegen hinter der
  // Säule (nur ihr Rand schaut seitlich hervor), die vorderen davor.
  const STUFEN = 14, STUFE_AUS = R_I + 0.14;
  function stufe(w0, w1, y, dy) {
    const S = view.S, ri = R_I - 0.01, ro = STUFE_AUS;
    const wm = (w0 + w1) / 2;
    const c = Math.cos(TAU * wm);
    // Die Trittfläche.
    g.fillStyle = c > 0 ? "#80583a" : "#4e3929";
    g.beginPath();
    g.moveTo(bx(w0, ri), by(w0, ri, y));
    g.lineTo(bx(w0, ro), by(w0, ro, y));
    g.lineTo(bx(w1, ro), by(w1, ro, y));
    g.lineTo(bx(w1, ri), by(w1, ri, y));
    g.closePath();
    g.fill();
    // Die Stirn aussen.
    const d = dy * view.SF;
    g.fillStyle = c > 0 ? "#4a3121" : "#30241c";
    g.beginPath();
    g.moveTo(bx(w0, ro), by(w0, ro, y));
    g.lineTo(bx(w1, ro), by(w1, ro, y));
    g.lineTo(bx(w1, ro), by(w1, ro, y) + d);
    g.lineTo(bx(w0, ro), by(w0, ro, y) + d);
    g.closePath();
    g.fill();
    // Die Setzstufe an der Seite, die zur Kamera schaut.
    const ws = Math.sin(TAU * wm) > 0 ? w0 : w1;
    g.fillStyle = c > 0 ? "#62432b" : "#3c2c20";
    g.beginPath();
    g.moveTo(bx(ws, ri), by(ws, ri, y));
    g.lineTo(bx(ws, ro), by(ws, ro, y));
    g.lineTo(bx(ws, ro), by(ws, ro, y) + d);
    g.lineTo(bx(ws, ri), by(ws, ri, y) + d);
    g.closePath();
    g.fill();
  }

  function zeichneSaeule(nr, alpha) {
    const B = alleBilder();
    const S = view.S;
    const oben = Yb(nr - 1), x0 = view.cx - R_I * S;
    if (oben > view.ph || Yb(nr) + R_I * S * TILT < 0) return;
    // Über dem obersten Boden beginnt sie erst unter dem Gesims.
    const ab = nr === 0 ? Math.max(0, Math.round(Yb(-0.55) - oben)) : 0;
    const h = B.saeule.height - ab;
    // Die Stufen: je Stockwerk eine Umdrehung, oben beginnend.
    const vorn = [], hinten = [];
    const dw = 1 / STUFEN;
    for (let i = 0; i < STUFEN; i += 1) {
      const hh = (i + 1) / STUFEN;
      if (nr === 0 && hh < 0.6) continue;
      const w0 = alpha + nr * 0.37 + i * dw, w1 = w0 + dw * 0.98;
      const c = Math.cos(TAU * (w0 + w1) / 2);
      (c > 0.05 ? vorn : hinten).push({ i, w0, w1, y: nr - 1 + hh, c });
    }
    const tief = 1 / STUFEN + 0.012;
    hinten.sort((p, q) => p.c - q.c).forEach((t) => stufe(t.w0, t.w1, t.y, tief));
    if (h > 0) g.drawImage(B.saeule, 0, ab, B.saeule.width, h, Math.round(x0), Math.round(oben) + ab, B.saeule.width, h);
    vorn.sort((p, q) => p.y - q.y).forEach((t) => stufe(t.w0, t.w1, t.y, tief));
    // Der Handlauf auf Pfosten am äusseren Rand der vorderen Stufen.
    if (!vorn.length) return;
    vorn.sort((p, q) => p.i - q.i);
    const ro = STUFE_AUS - 0.015, hoch = 0.2 * view.SF;
    g.strokeStyle = "rgba(110,84,58,0.75)";
    g.lineWidth = Math.max(1, S * 0.008);
    g.beginPath();
    for (const t of vorn) {
      const x = bx(t.w0 + 0.01, ro), y = by(t.w0 + 0.01, ro, t.y);
      g.moveTo(x, y);
      g.lineTo(x, y - hoch);
    }
    g.stroke();
    g.strokeStyle = "rgba(200,156,92,0.8)";
    g.lineWidth = Math.max(1.2, S * 0.012);
    g.beginPath();
    // Nur zwischen Nachbarn: Liegen Anfang und Ende der Windung beide vorn,
    // sind es zwei Stücke.
    vorn.forEach((t, k) => {
      const x = bx(t.w0 + 0.01, ro), y = by(t.w0 + 0.01, ro, t.y) - hoch;
      if (k === 0 || vorn[k - 1].i !== t.i - 1) g.moveTo(x, y); else g.lineTo(x, y);
      if (k === vorn.length - 1 || vorn[k + 1].i !== t.i + 1) g.lineTo(bx(t.w1, ro), by(t.w1, ro, t.y + 1 / STUFEN) - hoch);
    });
    g.stroke();
  }

  function zeichneWand() {
    const B = alleBilder();
    const S = view.S, SF = view.SF;
    const x0 = Math.round(view.cx - R_W * S);
    const kopf = Yb(-0.55);
    const per = B.wand.height;
    const start = Math.max(0, Math.round(kopf));
    if (start >= view.ph) return;
    // Die Kachel beginnt bei der Mitte von Boden 0.
    const versatz = ((start - Yb(0)) % per + per) % per;
    let y = start, sy = versatz;
    const hell = state.blitz.hell;
    if (hell > 0.05 && !B.wandHell) B.wandHell = wandBild(true);
    while (y < view.ph) {
      const h = Math.min(per - sy, view.ph - y);
      g.drawImage(B.wand, 0, sy, B.wand.width, h, x0, y, B.wand.width, h);
      if (hell > 0.05) {
        g.globalAlpha = hell * 0.85;
        g.drawImage(B.wandHell, 0, sy, B.wand.width, h, x0, y, B.wand.width, h);
        g.globalAlpha = 1;
      }
      y += h;
      sy = 0;
    }
    // Das Gesims oben, wo die Mauer endet.
    if (kopf > -SF && kopf < view.ph) {
      g.fillStyle = "#59617c";
      g.beginPath();
      g.ellipse(view.cx, kopf, R_M * S, R_M * S * TILT, 0, Math.PI, 0);
      g.lineTo(view.cx + R_M * S, kopf + 0.06 * SF);
      g.ellipse(view.cx, kopf + 0.06 * SF, R_M * S, R_M * S * TILT, 0, 0, Math.PI, true);
      g.closePath();
      g.fill();
    }
  }

  function zeichneKanten() {
    const B = alleBilder();
    const S = view.S;
    const kopf = Math.max(0, Math.round(Yb(-0.55)));
    if (kopf >= view.ph) return;
    const per = B.kante.height;
    const versatz = ((kopf - Yb(0)) % per + per) % per;
    for (const seite of [-1, 1]) {
      const x0 = seite < 0 ? Math.round(view.cx - R_M * S) : Math.round(view.cx + R_W * S);
      let y = kopf, sy = versatz;
      while (y < view.ph) {
        const h = Math.min(per - sy, view.ph - y);
        g.drawImage(B.kante, 0, sy, B.kante.width, h, x0, y, B.kante.width, h);
        y += h;
        sy = 0;
      }
    }
  }

  // Das Leuchtfeuer über dem obersten Boden – und seine zwei Strahlen, die
  // über den Himmel streichen.
  function zeichneStrahlen() {
    const S = view.S;
    const lampe = Math.max(Yb(-1.05), -view.ph * 0.2);
    const w = state.zeit * 0.75;
    for (const o of [0, Math.PI]) {
      const c = Math.cos(w + o), s = Math.sin(w + o);
      // Zum Betrachter hin wird er kurz und hell, zur Seite lang.
      const lang = view.pw * (0.25 + 0.75 * Math.abs(c));
      const ex = view.cx + c * lang;
      const breit = S * (0.25 + 0.5 * (1 - Math.abs(c))) + lang * 0.12;
      const a = s > 0 ? 0.16 : 0.08;
      const v = g.createLinearGradient(view.cx, lampe, ex, lampe);
      v.addColorStop(0, `rgba(255,240,190,${a})`);
      v.addColorStop(1, "rgba(255,240,190,0)");
      g.fillStyle = v;
      g.beginPath();
      g.moveTo(view.cx, lampe - S * 0.08);
      g.lineTo(ex, lampe - breit);
      g.lineTo(ex, lampe + breit);
      g.lineTo(view.cx, lampe + S * 0.08);
      g.closePath();
      g.fill();
    }
  }

  function zeichneLaterne() {
    const B = alleBilder();
    const unten = Yb(-0.55);
    if (unten < 0) return;
    g.drawImage(B.laterne, Math.round(view.cx - B.laterne.width / 2), Math.round(unten - B.laterne.height));
  }

  function zeichneBlitz() {
    const B = state.blitz;
    if (B.hell <= 0.02 || !B.pfad) return;
    const S = view.S;
    const x0 = B.x * view.pw;
    // Nur, wo der Himmel neben dem Turm zu sehen ist.
    if (Math.abs(x0 - view.cx) < R_M * S + 10) return;
    const flacker = state.zeit - B.seit < 0.08 || (state.zeit - B.seit > 0.14 && state.zeit - B.seit < 0.2) ? 1 : 0.55;
    g.strokeStyle = `rgba(235,240,255,${B.hell * flacker})`;
    g.lineWidth = Math.max(1.5, view.dpr * 2);
    g.beginPath();
    B.pfad.forEach(([px, py], i) => {
      const x = x0 + px * view.pw, y = py * view.horizont * 0.9;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.stroke();
  }

  function zeichneRegen() {
    if (!state.regen.length) return;
    g.strokeStyle = "rgba(170,192,235,0.32)";
    g.lineWidth = Math.max(1, view.dpr * 0.8);
    g.beginPath();
    for (const r of state.regen) {
      const x = r.x * view.pw, y = r.y * view.ph, l = r.l * view.ph;
      g.moveTo(x, y);
      g.lineTo(x + l * 0.18, y + l);
    }
    g.stroke();
  }

  function zeichneGischt() {
    if (!state.gischt.length) return;
    const S = view.S;
    g.fillStyle = "rgba(225,238,255,0.55)";
    g.beginPath();
    for (const p of state.gischt) {
      const x = view.cx + p.seite * (R_M * S + p.dx * S);
      const y = view.horizont + p.y * S;
      const r = Math.max(1, p.r * S * 3 * (p.leben / p.max + 0.3));
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  }

  // Die Flamme: ein Tropfen aus Licht, der Kern weiss, oben eine Zunge, die
  // flackert. Im Durchschlag weissglühend mit Schweif.
  // ---------------------------------------------------------------------------
  // Das Feuermonster: ein kleiner, glühender Tropfen mit Flammenschopf,
  // grossen Augen und einem Mund, der zeigt, wie es ihm geht. Der Körper ist
  // vorgemalt (je Farbe einmal: warm, weissglühend, blau ohne Zug, Kohle);
  // im Bild kommen nur Schopf, Ärmchen, Füsschen und das Gesicht dazu –
  // ein paar kleine Pfade.
  // ---------------------------------------------------------------------------
  // Die Farben: Körper (innen → aussen), Schopf (aussen, innen), Ärmchen.
  const GLUT_FARBEN = {
    warm: { koerper: ["#fff8d6", "#ffd65c", "#ff9a33", "#e9561f"], schopf: [[241, 92, 34], [255, 196, 70]], arm: [236, 104, 38] },
    heiss: { koerper: ["#ffffff", "#fff4b8", "#ffd65a", "#ff9a26"], schopf: [[255, 186, 60], [255, 248, 214]], arm: [255, 170, 60] },
    blau: { koerper: ["#f2fbff", "#bfe2ff", "#6fa9ff", "#3a63d6"], schopf: [[70, 116, 232], [170, 214, 255]], arm: [86, 126, 224] },
    kohle: { koerper: ["#806156", "#5e4840", "#45352f", "#2c221e"], schopf: [[60, 46, 40], [92, 70, 60]], arm: [58, 44, 38] },
  };
  const AUGE = "#33140a";

  // Der Umriss des Körpers um seine Mitte (Radius r): unten rund, oben spitz
  // in den Schopf hinein.
  function koerperPfad(c, r) {
    c.beginPath();
    c.moveTo(0, -1.22 * r);
    c.bezierCurveTo(0.42 * r, -1.02 * r, 1.04 * r, -0.52 * r, 1.02 * r, 0.08 * r);
    c.bezierCurveTo(1.0 * r, 0.66 * r, 0.56 * r, 1.0 * r, 0, 1.0 * r);
    c.bezierCurveTo(-0.56 * r, 1.0 * r, -1.0 * r, 0.66 * r, -1.02 * r, 0.08 * r);
    c.bezierCurveTo(-1.04 * r, -0.52 * r, -0.42 * r, -1.02 * r, 0, -1.22 * r);
    c.closePath();
  }

  // Der vorgemalte Körper einer Farbe – gross genug für ein angefachtes
  // Monster (K_GROSS), damit er nie unscharf wird.
  const K_GROSS = 1.35;
  function koerperBild(farbe) {
    const r = Math.max(4, KUGEL * view.S * K_GROSS);
    const w = Math.ceil(r * 2.3), h = Math.ceil(r * 2.6);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    x.translate(w / 2, r * 1.4);
    const f = GLUT_FARBEN[farbe].koerper;
    const v = x.createRadialGradient(0, r * 0.32, r * 0.05, 0, r * 0.1, r * 1.28);
    v.addColorStop(0, f[0]);
    v.addColorStop(0.32, f[1]);
    v.addColorStop(0.72, f[2]);
    v.addColorStop(1, f[3]);
    koerperPfad(x, r);
    x.fillStyle = v;
    x.fill();
    // Ein dunklerer Saum unten – so steht es auf dem Boden – und der Glanz
    // oben links, der es rund macht.
    x.save();
    x.clip();
    const s = x.createLinearGradient(0, r * 0.35, 0, r);
    s.addColorStop(0, "rgba(120,30,0,0)");
    s.addColorStop(1, farbe === "kohle" ? "rgba(0,0,0,0.35)" : "rgba(150,40,0,0.28)");
    x.fillStyle = s;
    x.fillRect(-r * 1.2, r * 0.3, r * 2.4, r);
    x.restore();
    if (farbe !== "kohle") {
      const gl = x.createRadialGradient(-r * 0.42, -r * 0.42, 0, -r * 0.42, -r * 0.42, r * 0.36);
      gl.addColorStop(0, "rgba(255,255,255,0.75)");
      gl.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gl;
      x.beginPath();
      x.ellipse(-r * 0.42, -r * 0.42, r * 0.3, r * 0.22, -0.6, 0, TAU);
      x.fill();
    } else {
      // Ein paar Glutpunkte in der Kohle.
      x.fillStyle = "rgba(255,110,40,0.7)";
      for (const [gx, gy, gr] of [[0.45, 0.5, 0.07], [-0.55, 0.3, 0.05], [0.1, 0.78, 0.05]]) {
        x.beginPath();
        x.arc(gx * r, gy * r, gr * r, 0, TAU);
        x.fill();
      }
    }
    return { bild: c, r, ox: w / 2, oy: r * 1.4 };
  }

  const mischRgb = (a, b, k) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k));
  const rgbText = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  // Die Farbe des Schopfs: warm, zum Weissen hin (glühend), zum Blauen hin
  // (ohne Zug), zur Kohle hin (erloschen).
  function schopfFarbe(i, feuer, blau, aus) {
    let c = mischRgb(GLUT_FARBEN.warm.schopf[i], GLUT_FARBEN.heiss.schopf[i], feuer);
    c = mischRgb(c, GLUT_FARBEN.blau.schopf[i], blau * (1 - feuer));
    return mischRgb(c, GLUT_FARBEN.kohle.schopf[i], aus);
  }

  // Eine Flammenzunge des Schopfs: Fuss bei (fx, fy), b breit, h hoch, die
  // Spitze um neig zur Seite.
  function zunge(fx, fy, b, h, neig) {
    g.moveTo(fx - b / 2, fy);
    g.bezierCurveTo(fx - b * 0.55, fy - h * 0.45, fx + neig - b * 0.18, fy - h * 0.7, fx + neig, fy - h);
    g.bezierCurveTo(fx + neig * 0.5 + b * 0.3, fy - h * 0.62, fx + b * 0.58, fy - h * 0.4, fx + b / 2, fy);
    g.closePath();
  }

  // Wie es dem Monster geht: «aus», «feuer» (weissglühend), «fall» (im
  // freien Fall), «angst» (unter ihm eine Pfütze), «muede» (kaum noch Zug),
  // «juhu» (eben ein Stockwerk tiefer), «muede» (der Zug geht aus) oder «froh».
  function stimmung(feuer, aus) {
    if (aus > 0.02) return "aus";
    if (feuer > 0.5) return "feuer";
    if (state.phase === "bereit") return "froh";
    const S = state.S;
    if (S.vy > 2.7 && S.y < S.f - 0.02) return "fall";
    if (!S.aus && S.y < S.f - 0.02 && kern.unter(kern.boden(S, S.f), S.alpha, S.ms / 1000) === "nass") return "angst";
    if (state.auf > 0.35) return "juhu";
    if (zugAnteil(S) < 0.28) return "muede";
    return "froh";
  }

  function zeichneFlamme(x, y, groesse, feuer, aus, alpha = 1) {
    const B = alleBilder();
    // Ohne Zug wird es kleiner – aber nur so weit, dass man es noch gut sieht.
    const r = KUGEL * view.S * (0.62 + 0.38 * groesse);
    const z = state.zeit;
    const still = ruhig();
    const blau = clamp(1 - state.flamme * 1.6, 0, 1) * (state.phase === "bereit" ? 0 : 1);
    // Der Schein ringsum.
    if (aus < 1) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (0.65 + 0.35 * feuer) * (1 - aus) * alpha * (0.6 + 0.4 * groesse);
      const gr = B.glut.width * (0.55 + 0.45 * groesse + 0.3 * feuer);
      g.drawImage(B.glut, x - gr / 2, y - r - gr / 2, gr, gr);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    const art = stimmung(feuer, aus);
    // Quetschen beim Aufsetzen, Strecken im Flug – die Füsse bleiben unten.
    const vy = state.phase === "bereit" ? state.bereitVy : state.S.vy;
    const flug = clamp(Math.abs(vy) / K.V_MAX, 0, 1) * (aus > 0 ? 0 : 1);
    const q = still ? 0 : state.quetsch;
    const sx = (1 + 0.22 * q) * (1 - 0.08 * flug);
    const sy = (1 - 0.2 * q) * (1 + 0.14 * flug);
    // Im Fall flattert alles nach oben, sonst flackert es.
    const fl = still ? 0 : 1;
    const wehen = art === "fall" ? 1 : art === "feuer" && vy > 2.7 ? 0.7 : 0;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.scale(sx, sy);
    g.translate(0, -r);
    // Hinten: der Schopf (drei Zungen, aussen und innen), Ärmchen, Füsschen.
    const schopfHoch = (1 - aus * 0.8) * (1 + 0.35 * feuer + 0.25 * wehen) * (1 - 0.25 * blau);
    if (schopfHoch > 0.05) {
      const zungen = [
        [0, -0.92, 0.92, 1.05, 0.12 * Math.sin(z * 6.1) * fl, 1 + 0.1 * Math.sin(z * 17) * fl],
        [-0.42, -0.72, 0.62, 0.66, -0.28 + 0.1 * Math.sin(z * 7.3 + 1) * fl, 1 + 0.14 * Math.sin(z * 21 + 2) * fl],
        [0.42, -0.72, 0.62, 0.66, 0.28 + 0.1 * Math.sin(z * 6.7 + 2) * fl, 1 + 0.14 * Math.sin(z * 19 + 4) * fl],
      ];
      for (let i = 0; i < 2; i += 1) {
        const k = i ? 0.58 : 1;
        g.fillStyle = rgbText(schopfFarbe(i, feuer, blau, aus), i ? 0.95 : 1);
        g.beginPath();
        for (const [fx, fy, b, h, neig, flack] of zungen) {
          zunge(fx * r, (fy + (i ? 0.12 : 0)) * r, b * r * k, h * r * k * flack * schopfHoch + (i ? 0 : 0.15 * r), neig * r * (1 - 0.6 * wehen));
        }
        g.fill();
      }
    }
    const armFarbe = rgbText(mischRgb(mischRgb(GLUT_FARBEN.warm.arm, GLUT_FARBEN.heiss.arm, feuer), GLUT_FARBEN.kohle.arm, aus));
    g.fillStyle = armFarbe;
    g.beginPath();
    // Die Ärmchen: oben im Fall und vor Freude, sonst unten, ein wenig wippend.
    const arme = art === "fall" || art === "feuer" || art === "juhu" ? -1 : art === "angst" ? -0.35 : art === "aus" ? 0.5 : 0.25;
    for (const s of [-1, 1]) {
      const wink = art === "juhu" || art === "feuer" ? 0.25 * Math.sin(z * 18 + s) * fl : 0.08 * Math.sin(z * 4 + s) * fl;
      g.save();
      g.translate(s * 0.86 * r, 0.22 * r);
      g.rotate(s * (0.9 * arme + wink) + (s < 0 ? Math.PI : 0));
      g.ellipse(0.22 * r, 0, 0.26 * r, 0.13 * r, 0, 0, TAU);
      g.restore();
    }
    // Die Füsschen, halb unter dem Bauch.
    const spreiz = 1 + 0.4 * q;
    g.ellipse(-0.36 * r * spreiz, 0.93 * r, 0.22 * r, 0.12 * r, 0, 0, TAU);
    g.ellipse(0.36 * r * spreiz, 0.93 * r, 0.22 * r, 0.12 * r, 0, 0, TAU);
    g.fill();
    // Der Körper: vorgemalt, je nach Lage überblendet.
    const kb = (name, a) => {
      if (a <= 0.01) return;
      const K = B.monster[name];
      const m = r / K.r;
      g.globalAlpha = alpha * Math.min(1, a);
      g.drawImage(K.bild, -K.ox * m, -K.oy * m, K.bild.width * m, K.bild.height * m);
    };
    kb("warm", 1);
    kb("blau", blau * (1 - feuer));
    kb("heiss", feuer);
    kb("kohle", aus);
    g.globalAlpha = alpha;
    gesicht(r, art, aus, z);
    g.restore();
  }

  // Das Gesicht: Augen mit Lichtpunkten (sie blinzeln und schauen mit),
  // Bäckchen und ein Mund.
  function gesicht(r, art, aus, z) {
    const bx0 = state.blick * 0.07 * r;
    const by0 = (art === "fall" || art === "angst" ? 0.07 : 0) * r;
    const zu = state.blinzeln;
    const lw = Math.max(1, 0.075 * r);
    g.lineCap = "round";
    g.lineJoin = "round";
    // Bäckchen.
    if (art !== "aus") {
      g.fillStyle = art === "feuer" ? "rgba(255,120,90,0.4)" : "rgba(255,84,70,0.42)";
      g.beginPath();
      g.ellipse(-0.6 * r, 0.25 * r, 0.15 * r, 0.085 * r, 0, 0, TAU);
      g.ellipse(0.6 * r, 0.25 * r, 0.15 * r, 0.085 * r, 0, 0, TAU);
      g.fill();
    }
    const ax = 0.34 * r, ay = -0.04 * r;
    g.strokeStyle = art === "aus" ? "rgba(255,176,120,0.95)" : AUGE;
    g.fillStyle = AUGE;
    g.lineWidth = art === "aus" ? lw * 1.2 : lw;
    if (art === "aus") {
      // Erloschen: die Augen zu, ein trauriger kleiner Mund.
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(s * ax - 0.13 * r, ay + 0.02 * r);
        g.quadraticCurveTo(s * ax, ay + 0.12 * r, s * ax + 0.13 * r, ay + 0.02 * r);
      }
      g.moveTo(-0.1 * r, 0.42 * r);
      g.quadraticCurveTo(0, 0.33 * r, 0.1 * r, 0.42 * r);
      g.stroke();
      return;
    }
    if (art === "feuer" || (art === "juhu" && zu < 0.5)) {
      // Glücklich zugekniffen: ^ ^
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(s * ax - 0.14 * r, ay + 0.06 * r);
        g.quadraticCurveTo(s * ax, ay - 0.16 * r, s * ax + 0.14 * r, ay + 0.06 * r);
      }
      g.stroke();
    } else {
      // Grosse runde Augen; im Fall und in der Angst noch grösser.
      const gross = art === "fall" ? 1.18 : art === "angst" ? 1.1 : 1;
      const ex = 0.165 * r * gross, ey = 0.235 * r * gross;
      const offen = art === "muede" ? 0.55 : 1;
      const h = ey * Math.max(0.08, 1 - zu) * offen;
      for (const s of [-1, 1]) {
        const cx = s * ax + bx0 * 0.5, cy = ay + (ey - h) * (art === "muede" ? 1 : 0.4);
        g.fillStyle = AUGE;
        g.beginPath();
        g.ellipse(cx, cy, ex, h, 0, 0, TAU);
        g.fill();
        if (h > ey * 0.35) {
          // Die Lichtpunkte – sie verraten, wohin es schaut.
          g.fillStyle = "#ffffff";
          g.beginPath();
          g.arc(cx - ex * 0.28 + bx0, cy - h * 0.38 + by0, ex * 0.42, 0, TAU);
          g.fill();
          g.beginPath();
          g.arc(cx + ex * 0.36 + bx0 * 0.6, cy + h * 0.36 + by0 * 0.6, ex * 0.18, 0, TAU);
          g.fill();
        }
        if (art === "muede") {
          // Schwere Lider.
          g.beginPath();
          g.moveTo(cx - ex * 1.15, cy - h * 0.2);
          g.quadraticCurveTo(cx, cy - h * 1.35, cx + ex * 1.15, cy - h * 0.2);
          g.stroke();
        }
      }
      if (art === "angst") {
        // Hochgezogene Brauen und ein Schweisstropfen.
        g.beginPath();
        for (const s of [-1, 1]) {
          g.moveTo(s * (ax + 0.16 * r), ay - 0.36 * r);
          g.lineTo(s * (ax - 0.1 * r), ay - 0.44 * r);
        }
        g.stroke();
        const tx = 0.78 * r, ty = -0.5 * r + ((z * 1.6) % 1) * 0.18 * r;
        g.fillStyle = "rgba(170,220,255,0.95)";
        g.beginPath();
        g.moveTo(tx, ty - 0.16 * r);
        g.quadraticCurveTo(tx + 0.11 * r, ty, tx, ty + 0.07 * r);
        g.quadraticCurveTo(tx - 0.11 * r, ty, tx, ty - 0.16 * r);
        g.fill();
      }
    }
    // Der Mund.
    const my = 0.34 * r;
    g.fillStyle = AUGE;
    g.beginPath();
    if (art === "fall") {
      g.ellipse(0, my + 0.04 * r, 0.09 * r, 0.12 * r, 0, 0, TAU);
      g.fill();
    } else if (art === "feuer" || art === "juhu") {
      // Weit offen vor Freude, mit Zunge.
      g.moveTo(-0.17 * r, my - 0.03 * r);
      g.quadraticCurveTo(0, my - 0.07 * r, 0.17 * r, my - 0.03 * r);
      g.quadraticCurveTo(0.15 * r, my + 0.24 * r, 0, my + 0.24 * r);
      g.quadraticCurveTo(-0.15 * r, my + 0.24 * r, -0.17 * r, my - 0.03 * r);
      g.fill();
      g.fillStyle = "#ff6f6a";
      g.beginPath();
      g.ellipse(0, my + 0.17 * r, 0.085 * r, 0.06 * r, 0, 0, TAU);
      g.fill();
    } else if (art === "angst") {
      // Ein zittriger Mund.
      const w = ruhig() ? 0 : Math.sin(z * 30) * 0.015 * r;
      g.moveTo(-0.15 * r, my + 0.06 * r + w);
      g.quadraticCurveTo(-0.075 * r, my - 0.01 * r, 0, my + 0.06 * r - w);
      g.quadraticCurveTo(0.075 * r, my + 0.13 * r, 0.15 * r, my + 0.06 * r + w);
      g.stroke();
    } else if (art === "muede") {
      g.moveTo(-0.08 * r, my + 0.06 * r);
      g.lineTo(0.08 * r, my + 0.06 * r);
      g.stroke();
    } else {
      // Ein kleines Lächeln.
      g.moveTo(-0.13 * r, my);
      g.quadraticCurveTo(0, my + 0.14 * r, 0.13 * r, my);
      g.stroke();
    }
  }

  // Der Lichtkreis unter der Flamme, auf dem Boden, auf dem sie hüpft.
  function zeichnePool(nr, hoch, groesse) {
    const B = alleBilder();
    const x = view.cx, y = by(0, R_B, nr);
    const k = clamp(1 - hoch * 1.6, 0.25, 1) * (0.5 + 0.5 * groesse) * (1 - state.erloschen);
    if (k <= 0.02) return;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = k;
    g.drawImage(B.pool, Math.round(x - B.pool.width / 2), Math.round(y - B.pool.height / 2));
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function teilOrt(p) {
    return { x: view.cx + p.x * view.S, y: Yb(p.y) + p.z * view.S * TILT };
  }

  function zeichneTeile() {
    const S = view.S;
    // Splitter: kleine Bretter, die sich drehen.
    for (const p of state.splitter) {
      const o = teilOrt(p);
      const a = clamp(p.leben / p.max * 1.4, 0, 1);
      g.save();
      g.translate(o.x, o.y);
      g.rotate(p.w);
      g.fillStyle = p.eisen ? `rgba(90,94,108,${a})` : `rgba(150,102,60,${a})`;
      g.fillRect(-p.l * S / 2, -S * 0.012, p.l * S, S * 0.024);
      g.restore();
    }
    // Dampf und Rauch.
    for (const p of state.dampf) {
      const o = teilOrt(p);
      const a = clamp(p.leben / p.max, 0, 1);
      g.fillStyle = p.rauch ? `rgba(60,60,70,${0.45 * a})` : `rgba(220,232,245,${0.4 * a})`;
      g.beginPath();
      g.arc(o.x, o.y, p.r * S, 0, TAU);
      g.fill();
    }
    // Funken.
    if (state.funken.length) {
      const F = alleBilder().funke;
      g.globalCompositeOperation = "lighter";
      for (const p of state.funken) {
        const o = teilOrt(p);
        const a = clamp(p.leben / p.max, 0, 1);
        const r = Math.max(1.5, S * 0.022 * (0.4 + a));
        g.globalAlpha = a;
        g.drawImage(F, o.x - r, o.y - r, r * 2, r * 2);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
  }

  function zeichneZahlen() {
    if (!state.zahlen.length) return;
    const S = view.S;
    g.save();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${Math.round(S * 0.17)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    for (const p of state.zahlen) {
      const a = clamp(p.leben / 1.1 * 1.6, 0, 1);
      const x = view.cx + S * 0.42, y = Yb(p.y) - (1.1 - p.leben) * S * 0.6;
      g.lineWidth = Math.max(2, S * 0.03);
      g.strokeStyle = `rgba(40,16,4,${a * 0.8})`;
      g.strokeText(p.text, x, y);
      g.fillStyle = `rgba(255,214,120,${a})`;
      g.fillText(p.text, x, y);
    }
    g.restore();
  }

  // Die Gegner: Lichter, wo ihre Flamme damals war – nur, wer denselben Turm
  // hatte (dieselbe Saat, so im Turnier).
  function zeichneGeister(alpha) {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (!Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      const w = alpha - (o.a || 0) / K.TEIL;
      const y = (o.b || 0) / 100;
      const x = bx(w, R_B), yy = by(w, R_B, y);
      if (yy < -view.S || yy > view.ph + view.S) return;
      const vorn = Math.cos(TAU * w) > -0.3;
      // Ein kleines Monster in ihrer Farbe, mit zwei hellen Augen.
      const r = KUGEL * view.S * 0.72;
      g.globalAlpha = (vorn ? 0.55 : 0.25) * o.blass;
      g.save();
      g.translate(x, yy - r);
      g.fillStyle = o.farbe;
      koerperPfad(g, r);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.beginPath();
      g.ellipse(-0.34 * r, -0.04 * r, 0.13 * r, 0.19 * r, 0, 0, TAU);
      g.ellipse(0.34 * r, -0.04 * r, 0.13 * r, 0.19 * r, 0, 0, TAU);
      g.fill();
      g.restore();
      g.globalAlpha = 1;
      zeigen.push({ ...o, sx: x / view.dpr, sy: (yy - KUGEL * view.S * 2) / view.dpr });
    });
    if (!zeigen.length) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Für Neulinge: ein Bogen auf dem obersten Boden zeigt zur Luke.
  function zeichneHinweis(alpha) {
    if (!state.neuling || state.endet || (state.phase !== "bereit" && state.phase !== "spiel")) return;
    const S = state.S;
    if (S.stock > 0) return;
    const b = S.boeden[0];
    const m = b.luecken[0].a + b.luecken[0].w / 2 + alpha;
    const d = kern.wrap(m);
    if (Math.abs(d) < b.luecken[0].w / 2) return;
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 5);
    const r = (R_B + R_O) / 2 + 0.06;
    const von = d > 0 ? 0.04 : -0.04, bis = d - Math.sign(d) * b.luecken[0].w * 0.35;
    g.save();
    g.strokeStyle = `rgba(255,226,150,${0.45 + 0.4 * puls})`;
    g.lineWidth = Math.max(2, view.S * 0.025);
    g.lineCap = "round";
    g.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i += 1) {
      const w = von + (bis - von) * (i / n);
      const x = bx(w, r), y = by(w, r, 0) - view.S * 0.02;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
    // Die Spitze.
    const w = bis, w0 = bis - Math.sign(d) * 0.02;
    const x = bx(w, r), y = by(w, r, 0) - view.S * 0.02;
    const x0 = bx(w0, r), y0 = by(w0, r, 0) - view.S * 0.02;
    const ang = Math.atan2(y - y0, x - x0), l = view.S * 0.07;
    g.beginPath();
    g.moveTo(x + Math.cos(ang) * l * 0.4, y + Math.sin(ang) * l * 0.4);
    g.lineTo(x + Math.cos(ang + 2.5) * l, y + Math.sin(ang + 2.5) * l);
    g.moveTo(x + Math.cos(ang) * l * 0.4, y + Math.sin(ang) * l * 0.4);
    g.lineTo(x + Math.cos(ang - 2.5) * l, y + Math.sin(ang - 2.5) * l);
    g.stroke();
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const B = alleBilder();
    const S = state.S;
    const t = S.ms / 1000;
    const alpha = turmWinkel();
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Ein Ruck bei Durchschlag und Pfütze.
    const ruck = state.stoss > 0 && !ruhig() ? state.stoss * view.S * 0.03 : 0;
    if (ruck) g.setTransform(1, 0, 0, 1, (Math.random() - 0.5) * ruck, (Math.random() - 0.5) * ruck);
    g.drawImage(B.himmel, 0, 0);
    const hell = state.blitz.hell;
    if (hell > 0.05) {
      if (!B.himmelHell) B.himmelHell = himmelBild(true);
      // Der Blitz erhellt den Himmel – nur neben dem Turm.
      const rand = Math.max(0, Math.round(view.cx - R_M * view.S));
      if (rand > 0) {
        g.globalAlpha = hell * 0.7;
        g.drawImage(B.himmelHell, 0, 0, rand, view.ph, 0, 0, rand, view.ph);
        g.drawImage(B.himmelHell, view.pw - rand, 0, rand, view.ph, view.pw - rand, 0, rand, view.ph);
        g.globalAlpha = 1;
      }
    }
    zeichneBlitz();
    zeichneStrahlen();
    zeichneGischt();
    zeichneWand();
    zeichneLaterne();
    // Die Böden von unten nach oben, dazwischen die Säule; die Flamme dort,
    // wo sie gerade ist.
    const f = flammenOrt();
    const fokus = state.phase === "bereit" ? 0 : Math.min(S.f, Math.ceil(S.y - 1e-6));
    const oben = Math.max(0, Math.floor(state.kamY - view.cy0 / view.SF) - 1);
    const unten = Math.ceil(state.kamY + (view.ph - view.cy0) / view.SF + 0.6);
    for (let nr = unten + 1; nr >= oben; nr -= 1) {
      const b = kern.boden(S, nr);
      if (nr <= unten) zeichneBoden(b, alpha, t, fokus);
      zeichneSaeule(nr, alpha);
      if (nr === (state.phase === "bereit" ? 0 : S.f)) {
        const hoch = nr - f.y;
        if (hoch < 1.05) zeichnePool(nr, hoch, state.flamme);
        if (nr === 0) zeichneHinweis(alpha);
        const x = view.cx, y = by(0, R_B, f.y);
        const feuer = state.phase !== "bereit" && (S.kette >= K.DURCH || S.glut) ? 1 : 0;
        zeichneFlamme(x, y, state.flamme * (1 + 0.25 * state.auf), feuer, state.erloschen);
      }
    }
    zeichneKanten();
    zeichneGeister(alpha);
    zeichneTeile();
    zeichneZahlen();
    zeichneRegen();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Dieselbe Saat baut denselben Turm, und die
  // Flamme fällt Schritt für Schritt neu – der Turm steht, wo ihn die Hand
  // damals hinstellte.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      if (S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        const c = Math.round(o?.c) || 0;
        // Damals war hier Schluss – auch wenn die Flamme hier noch brennt
        // (eine sehr lange Aufzeichnung ist dünner).
        if (c && kern.GRUND[c]) { kern.ende(S, kern.GRUND[c]); sturz(kern.GRUND[c], true); break; }
        const a = Math.round(o?.a) || 0;
        kern.eingabe(S, a);
        state.hand = a / K.TEIL;
      }
      kern.schritt(S);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Zug am Turm – oder im Live-Modus zum
  // gemeinsamen Start. Die erste Probe ist die Stellung zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    handLesen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.hand = 0;
    state.ziel = { a: 0, b: 0, c: 0 };
    state.flamme = 1;
    state.auf = 0;
    state.erloschen = 0;
    state.funken = [];
    state.splitter = [];
    state.dampf = [];
    state.zahlen = [];
    state.stoss = 0;
    state.quetsch = 0;
    state.blinzeln = 0;
    state.blinzelnAb = 1.5 + Math.random() * 2;
    state.blick = 0;
    state.winkelVor = 0;
    state.blitz.naechst = 2.5 + Math.random() * 2;
    state.blitz.hell = 0;
    state.tasten.links = false;
    state.tasten.rechts = false;
    zeiger.id = null;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt lht-prompt", "Ziehe waagrecht, um den Turm zu drehen. Die Flamme fällt durch jede Luke ein Stockwerk tiefer – eine Pfütze löscht sie, und bleibt sie zu lange oben, geht ihr der Zug aus.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    kameraTakt(0, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 8);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const GRUND_TEXT = {
    nass: "In einer Pfütze erloschen",
    zug: "Ohne Zug erloschen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    zeiger.id = null;
    state.tasten.links = false;
    state.tasten.rechts = false;
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Stockwerke und die Durchschläge.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.stock} ${S.stock === 1 ? "Stockwerk" : "Stockwerke"}`, punkte: S.stock },
        { was: `${S.schlaege} ${S.schlaege === 1 ? "Durchschlag" : "Durchschläge"}`, mal: `× ${K.BONUS}`, punkte: S.schlaege * K.BONUS },
      ],
      detail: [GRUND_TEXT[state.grund] || "", `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Leuchtturm",
    area: "geschwindigkeit",
    accent: "#F0B54A",
    accentDark: "#a8741f",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "lighthouse", fassung: "l2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "lighthouse", host, art: "tempo", fassung: "l2", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ziehen dreht den Turm: so weit, wie der Finger zieht.
  const umJePunkt = () => 1 / (2.7 * Math.max(40, view.S / view.dpr));
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    zeiger.id = event.pointerId;
    zeiger.x0 = event.clientX;
    zeiger.a0 = state.hand;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerId !== zeiger.id || state.autopilot) return;
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    state.hand = zeiger.a0 + (event.clientX - zeiger.x0) * umJePunkt();
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) zeiger.id = null;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.id = null; state.tasten.links = false; state.tasten.rechts = false; });

  const TASTE = { ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts" };
  document.addEventListener("keydown", (event) => {
    const t = TASTE[event.key];
    if (!t) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    state.tasten[t] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTE[event.key];
    if (t) state.tasten[t] = false;
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Turm als Text: die ersten n Böden – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const S = state.S;
    const zeilen = [];
    for (let i = 0; i < n; i += 1) zeilen.push(kern.bodenText(kern.boden(S, i)));
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLeuchtturm = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, zugAnteil,
    // Wo ein Punkt des Turms gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (w, r, y) => ({ x: bx(w, r) / view.dpr, y: by(w, r, y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { tempo, streu, reakt, vorsicht }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
