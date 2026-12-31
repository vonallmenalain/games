/*
 * boxenstopp.js – Boxenstopp.
 * ---------------------------------------------------------------------------
 * Man ist die ganze Boxencrew eines Langstreckenrennens: Räder wechseln,
 * tanken, Scheibe putzen und raus damit. Schickt man einen los, dem noch etwas
 * fehlt, oder wartet ein Fahrer zu lange, ist das Rennen vorbei.
 *
 * Drei Bewegungen, überall dieselben, und zwei Finger dürfen zugleich
 * arbeiten:
 *
 *   halten    auf die Radmitte: Der Schrauber rattert, nach 0,45 s macht es
 *             «Klack» – die Mutter ist ab. Genauso kommt sie wieder drauf.
 *             Auf den Tankstutzen: Es läuft, solange man hält, bis zum Ring
 *   ziehen    das lose Rad weg, das neue vom Gestell auf die Nabe; genauso
 *             die verbeulte Schnauze
 *   wischen   Dreck von der Scheibe, Flammen von der Bremse, Pfützen weg
 *
 * Ein Tipp auf die Ampel schickt ihn los – fertig oder nicht. Ist die Mutter
 * lose, fällt das Rad ab; mit kaltem oder falschem Gummi dreht er sich; mit
 * leerem Tank bleibt er stehen; brennt die Bremse noch, brennt alles. Es
 * kommt keiner zurück: Jeder Wagen kommt neu und mit voller Geduld.
 *
 * Der Kern ist das Vorausdenken: Reifen brauchen in der Heizdecke fünf
 * Sekunden, es gibt vier Decken und zwei, später drei Sorten – und das Wetter
 * kommt angesagt. Es zählt das Wetter beim Losfahren.
 *
 * Aufbau dieser Datei:
 *
 *   kern      die Regeln, ohne ein einziges Bild: 60 Schritte je Sekunde,
 *             Handlungen hinein (tu), Ereignisse heraus. Wer kommt und was er
 *             braucht, hängt nur an der Saat und an der Nummer des Wagens.
 *             Dazu der eingebaute Pilot und was als Nächstes zu tun wäre (rat)
 */
(() => {
  "use strict";
  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 60, S_ = (s) => Math.round(s * HZ);
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    // Die Handlungen. Jede ist eine Zahl von 0 bis 255: Art × 16 + Wert.
    // Der Wert ist Platz × 8 + Stelle; bei DECKE Decke × 4 + Sorte. RAD_AN hat
    // je Nabe eine eigene Art (12, 13, 14), der Wert ist Platz × 8 + Quelle:
    // 0–3 die Decken, 4–6 die kalten Stapel.
    const TU = { START: 0, MUTTER_AN: 1, MUTTER_AUS: 2, RAD_WEG: 3, TANK_AN: 4, TANK_AUS: 5, WISCH: 6, LOS: 7, DECKE: 8, NASE_WEG: 9, NASE_AN: 10, SCHLUSS: 11, RAD_AN: 12 };
    const SLICK = 0, REGEN = 1, SPIKES = 2;
    // Stellen beim Wischen: 0–3 die Scheibe, 4 die Pfütze, 5–7 die Bremsen
    const PFUETZE = 4, BREMSE = 5;
    const K = {
      HZ, TU, PLAETZE: 2, DECKEN: 4,
      WARM: S_(5), KLACK: S_(0.45), EINFAHRT: S_(1.1), AUSFAHRT: S_(0.9),
      GLAS: 160, KNAPP: 5, ZUVIEL: 22,         // Tank in Schritten: Glas voll, so viel darf fehlen, so viel darf drüber
      FEUER: 3, LACHE: 3,
      WECHSEL: S_(1),                          // so lange vor und nach dem Umschlag gelten beide Sorten
      NACHSICHT: S_(5),                        // je Rad mehr, wenn das Wetter umschlägt, während er steht
      // Punkte je Handgriff; dazu bis zum Doppelten, je schneller er wieder draussen ist
      WERT: { rad: 10, tank: 8, scheibe: 6, nase: 8, feuer: 6 },
      // Sekunden, die eine geübte Hand dafür braucht
      HAND: { rad: 3.0, tank: 2.2, scheibe: 1.5, nase: 1.7, feuer: 1.2, los: 0.9 },
      // Wann was neu ist (Nummer des Wagens)
      NEU: { 1: "rad", 3: "tank", 5: "scheibe", 7: "zwei", 11: "nase", 13: "feuer" },
      // Ab welchem Wagen es blaue Stunde, Nacht und Morgenrot ist
      LICHT: [6, 10, 21],
      // Wetter: beim Eintreffen welches Wagens es angesagt wird, was kommt, in wie vielen Sekunden
      WETTER: [[8, 1, 20], [12, 0, 18], [15, 1, 16], [18, 2, 16], [23, 0, 14]],
      // Bis Wagen 6 kommt der Nächste, sobald die Box leer ist – spätestens aber nach so vielen Sekunden
      ERSTE: [0, 0, 60, 60, 40, 17, 14],
      // Danach: Abstand zum nächsten Wagen (s). Wer schnell ist, bekommt schneller zu tun:
      // Fährt einer los und steht niemand (noch einer) da, kommt der Nächste nach NACH Sekunden
      ABSTAND: [[7, 8.5], [9, 5.4], [11, 3], [18, 2.8], [60, 2]], NACH: [1.4, 1.5],
      // Geduld: Vielfaches der Arbeit. Seine eigene zählt nur zum Teil (EIGEN), dazu ein Stück
      // für den Nachbarn (FREMD, s) – sonst hätten die mit wenig Arbeit zu wenig Zeit
      GEDULD: [[1, 9], [2, 5.6], [4, 4.2], [7, 3.8], [10, 3.05], [13, 2.6], [18, 2.2], [26, 1.75], [36, 1.45], [50, 1.1], [70, 0.6]],
      EIGEN: 0.8, FREMD: 1.8,
      EINS: 0.3,                               // so oft braucht einer ab Wagen 10 nur ein Rad (davor 0,42)
    };
    const linie = (P, n) => {
      if (n <= P[0][0]) return P[0][1];
      for (let i = 1; i < P.length; i += 1) if (n <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]); }
      return P[P.length - 1][1];
    };
    // Die Tageszeit: 0 goldener Abend, 1 blaue Stunde, 2 Nacht, 3 Morgenrot.
    const zeitVon = (n) => K.LICHT.filter((ab) => n >= ab).length;

    // -----------------------------------------------------------------------
    // Wer kommt
    // -----------------------------------------------------------------------
    // naben: wie viele Räder man sieht; tank/nase: ob er so etwas hat; sauber:
    // nie Dreck (die Seifenkiste ist aus Holz und braucht nur Räder)
    const TYP = {
      rot: { naben: 2, tank: true, nase: true }, tuerkis: { naben: 2, tank: true, nase: true }, gelb: { naben: 2, tank: true, nase: true },
      taxi: { naben: 2, tank: true }, glace: { naben: 2, tank: true }, traktor: { naben: 2, tank: true }, post: { naben: 3, tank: true },
      seifenkiste: { naben: 2, tank: false, sauber: true }, leichen: { naben: 2, tank: true }, kaese: { naben: 2, tank: true }, kuh: { naben: 2, tank: true, nase: true },
    };
    const REIHE = ["", "rot", "tuerkis", "taxi", "gelb", "glace", "post", "seifenkiste", "rot", "leichen", "traktor", "kuh", "tuerkis", "kaese", "taxi", "gelb", "glace", "rot", "seifenkiste", "kuh", "tuerkis", "leichen", "post", "gelb", "kaese"];
    const RUNDE = ["rot", "traktor", "tuerkis", "kuh", "taxi", "gelb", "leichen", "glace", "rot", "seifenkiste", "tuerkis", "post", "gelb", "kaese"];
    const typVon = (n) => (n < REIHE.length ? REIHE[n] : RUNDE[(n - REIHE.length) % RUNDE.length]);

    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    // Eine Welt braucht vom Zufall nur ihre Saat; jeder Wagen hat daraus einen
    // eigenen Würfel. Wie jemand spielt, verändert also nie, wer kommt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0, wagen: [] }; }

    function wagen(W, n) {
      if (W.wagen[n]) return W.wagen[n];
      const z = wuerfel((W.saat ^ Math.imul(n, 0x9e3779b1)) >>> 0); z(); z();
      const typ = typVon(n), T = TYP[typ];
      const q = { nr: n, typ, naben: T.naben, alt: 0, platt: 0, soll: 0, anfang: 0, dreck: [0, 0, 0, 0], nase: 0, feuer: -1, neu: K.NEU[n] || "", zeit: zeitVon(n), abstand: 0, streu: 1 };
      const alle = (1 << T.naben) - 1, eins = () => 1 << Math.floor(z() * T.naben), tank = () => { q.soll = 92 + 4 * Math.floor(z() * 13); q.anfang = 6 + Math.floor(z() * 14); };
      const scheibe = (m) => { for (let i = 0; i < 4; i += 1) q.dreck[i] = 1 + (z() < m ? 1 : 0); };
      if (n === 1) q.alt = 1;
      else if (n === 2) q.alt = alle;
      else if (n === 3) { q.alt = 2; tank(); }
      else if (n === 4) { q.alt = alle; tank(); }
      else if (n === 5) { q.alt = 1; scheibe(0); }
      else {
        // Ab hier würfelt jeder für sich – mehr Arbeit, je später.
        const s = clamp((n - 6) / 34, 0, 1);
        q.alt = z() < (n < 10 ? 0.42 : K.EINS) - 0.2 * s ? eins() : alle; if (T.naben === 3 && q.alt === alle && z() < 0.6) q.alt &= ~eins();
        if (T.tank && z() < 0.62 + 0.18 * s) tank();
        if (!T.sauber && z() < 0.45 + 0.2 * s) scheibe(0.25 + 0.4 * s);
        if (T.nase && n >= 11 && (n === 11 || z() < 0.42 + 0.15 * s)) q.nase = 1;
        if (n >= 13 && (n === 13 || z() < 0.2 + 0.2 * s)) { q.feuer = Math.floor(z() * T.naben); q.alt |= 1 << q.feuer; }
      }
      for (let i = 0; i < T.naben; i += 1) if ((q.alt & (1 << i)) && n > 2 && z() < 0.3) q.platt |= 1 << i;
      q.streu = n <= 5 ? 1 : 0.94 + 0.12 * z();
      q.abstand = Math.round(linie(K.ABSTAND, n) * HZ * (n < 9 ? 1 : 0.8 + 0.4 * z()));
      return (W.wagen[n] = q);
    }

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        // Womit es endete: grund weg (zu lange gewartet), zeit (Live-Modus) oder was fehlte (mangel);
        // verlierer ist seine Box, schuld sein Wagen
        W, tick: 0, aus: false, grund: "", verlierer: -1, schuld: null,
        punkte: 0, grundpunkte: 0, tempo: 0, bedient: 0, raeder: 0, schnellster: 0,
        platz: [null, null], frei: [0, 0],
        kommt: { nr: 1, tick: S_(1.2), auch: 0 },
        decken: [0, 0, 0, 0].map(() => ({ art: SLICK, seit: -K.WARM })),
        wetter: { art: SLICK, seit: -1e6, vorher: SLICK }, naechst: null, wetterNr: 0,
        ereignis: [],
      };
    }
    const mel = (S, art, o) => { S.ereignis.push(o ? { art, ...o } : { art }); };
    const steht = (S, q) => Boolean(q) && S.tick >= q.da + K.EINFAHRT;
    const warm = (S, d) => Boolean(d) && S.tick - d.seit >= K.WARM;
    // Was an einem Rad nicht stimmt: "" gut, sonst nabe, mutter, alt, sorte, kalt
    function radFehlt(q, i, art) { const r = q.rad[i]; return !r.da ? "nabe" : !r.gut ? "alt" : r.art !== art ? "sorte" : !r.warm ? "kalt" : !r.mutter ? "mutter" : ""; }
    // Was er noch braucht, bei diesem Wetter
    function offen(S, q, art = S.wetter.art) {
      const o = { rad: 0, mutter: 0, tank: q.soll > 0 && q.stand < q.soll - K.KNAPP, scheibe: q.dreck.some(Boolean), nase: q.nase > 0, feuer: 0, lache: q.lache > 0, n: 0 };
      for (let i = 0; i < q.rad.length; i += 1) { const f = radFehlt(q, i, art); if (f === "mutter") o.mutter |= 1 << i; else if (f) o.rad |= 1 << i; if (q.brennt[i]) o.feuer |= 1 << i; if (f || q.brennt[i]) o.n += 1; }
      for (const k of ["tank", "scheibe", "nase", "lache"]) if (o[k]) o.n += 1;
      return o;
    }
    function handZeit(S, q) { const o = offen(S, q); let s = K.HAND.los; for (let i = 0; i < q.rad.length; i += 1) { if (o.rad & (1 << i)) s += K.HAND.rad; else if (o.mutter & (1 << i)) s += 0.8; if (o.feuer & (1 << i)) s += K.HAND.feuer; } if (o.tank) s += K.HAND.tank; if (o.scheibe) s += K.HAND.scheibe; if (o.nase) s += K.HAND.nase; if (o.lache) s += 0.8; return s; }

    // Eine Handlung. Wahr, wenn sie etwas bewirkt – nur dann wird sie
    // aufgezeichnet.
    function tu(S, art, p = 0) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.DECKE) {
        const d = p >> 2, s = p & 3; if (d >= K.DECKEN || s > 2 || !sorteDa(S, s)) return false;
        const alt = S.decken[d]; if (alt && alt.art === s) return false;
        S.decken[d] = { art: s, seit: S.tick }; mel(S, "decke", { i: d, sorte: s, alt: alt ? alt.art : -1 }); return true;
      }
      const platz = p >> 3, i = p & 7, q = S.platz[platz]; if (platz > 1 || !steht(S, q)) return false;
      if (art === TU.LOS) { losfahren(S, platz); return true; }
      if (art === TU.MUTTER_AN) {
        const r = q.rad[i]; if (!r || !r.da || r.dreht) return false;
        if (q.brennt[i]) { mel(S, "nein", { wo: "feuer", platz, i }); return false; }
        r.dreht = 1; mel(S, "schrauber", { platz, i, zu: !r.mutter }); return true;
      }
      if (art === TU.MUTTER_AUS) { const r = q.rad[i]; if (!r || !r.dreht) return false; r.dreht = 0; mel(S, "schrauberaus", { platz, i }); return true; }
      if (art === TU.RAD_WEG) {
        const r = q.rad[i]; if (!r || !r.da || r.mutter) return false;
        const e = { platz, i, sorte: r.art, gut: r.gut, platt: r.platt, warm: r.warm }; Object.assign(r, { da: false, dreht: 0 }); mel(S, "radweg", e); return true;
      }
      if (art >= TU.RAD_AN && art < TU.RAD_AN + 3) {
        const n = art - TU.RAD_AN, r = q.rad[n]; if (!r || r.da) return false; let sorte = 0, w = false;
        if (q.brennt[n]) { mel(S, "nein", { wo: "feuer", platz, i: n }); return false; }
        if (i < K.DECKEN) { const d = S.decken[i]; if (!d) return false; sorte = d.art; w = warm(S, d); S.decken[i] = null; } else { sorte = i - K.DECKEN; if (sorte > 2 || !sorteDa(S, sorte)) return false; }
        Object.assign(r, { da: true, art: sorte, gut: true, platt: false, warm: w, mutter: false, dreht: 0 }); mel(S, "radan", { platz, i: n, sorte, warm: w, quelle: i }); return true;
      }
      if (art === TU.TANK_AN) {
        if (!q.soll || q.tankt || q.lache) { if (q.lache) mel(S, "nein", { wo: "lache", platz }); return false; }
        if (q.stand >= q.soll + K.ZUVIEL) return false;
        q.tankt = true; mel(S, "tank", { platz }); return true;
      }
      if (art === TU.TANK_AUS) { if (!q.tankt) return false; q.tankt = false; mel(S, "tankaus", { platz, voll: q.stand >= q.soll - K.KNAPP }); return true; }
      if (art === TU.WISCH) {
        if (i < PFUETZE) { if (!q.dreck[i]) return false; q.dreck[i] -= 1; mel(S, "wisch", { platz, i, rein: !q.dreck.some(Boolean) }); return true; }
        if (i === PFUETZE) { if (!q.lache) return false; q.lache -= 1; mel(S, "lache", { platz, weg: !q.lache }); return true; }
        const n = i - BREMSE; if (!q.brennt[n]) return false; q.brennt[n] -= 1; mel(S, "loescht", { platz, i: n, aus: !q.brennt[n] }); return true;
      }
      if (art === TU.NASE_WEG) { if (q.nase !== 1) return false; q.nase = 2; mel(S, "naseweg", { platz }); return true; }
      if (art === TU.NASE_AN) { if (q.nase !== 2) return false; q.nase = 0; mel(S, "nasean", { platz }); return true; }
      return false;
    }
    // Regenreifen gibt es, sobald Regen angesagt ist, Spikes erst mit dem Schnee.
    const sorteDa = (S, s) => s === SLICK || S.sorten >= s || (S.naechst && S.naechst.art >= s) || S.wetter.art >= s || S.wetterNr > 0 && K.WETTER.slice(0, S.wetterNr).some((w) => w[1] >= s);
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; for (const q of S.platz) if (q) { q.tankt = false; for (const r of q.rad) r.dreht = 0; } mel(S, "ende", { grund, platz: S.verlierer }); }

    // Schlägt das Wetter gerade um, gelten einen Augenblick lang beide Sorten:
    // Wer im selben Moment auf die Ampel tippt, soll daran nicht scheitern.
    function gilt(S) { const l = [S.wetter.art]; if (S.tick - S.wetter.seit < K.WECHSEL) l.push(S.wetter.vorher); if (S.naechst && S.naechst.ab - S.tick < K.WECHSEL) l.push(S.naechst.art); return l; }
    // Was beim Losfahren nicht stimmt – der gröbste Fehler zählt.
    function mangel(S, q) {
      let m = "", wo = 0; const nimm = (was, i = 0) => { if (!m) { m = was; wo = i; } };
      if (q.lache) nimm("lache");
      for (let i = 0; i < q.rad.length; i += 1) if (q.brennt[i]) nimm("feuer", i);
      const arten = gilt(S), f = q.rad.map((_, i) => { const l = arten.map((art) => radFehlt(q, i, art)); return l.includes("") ? "" : l.find((x) => x !== "sorte") || "sorte"; });
      for (const [was, wie] of [["nabe", "nabe"], ["mutter", "rad"], ["alt", "platzt"], ["sorte", "rutscht"], ["kalt", "kalt"]]) { const i = f.indexOf(was); if (i >= 0) nimm(wie, i); }
      // Auch ein altes, kaltes oder falsches Rad kann lose sein – dann rollt es davon.
      if (m === "platzt" || m === "rutscht" || m === "kalt") { const i = q.rad.findIndex((r) => r.da && !r.mutter); if (i >= 0) { m = "rad"; wo = i; } }
      if (q.nase) nimm("nase"); if (q.soll && q.stand < q.soll - K.KNAPP) nimm("leer"); if (q.dreck.some(Boolean)) nimm("blind");
      return m ? { was: m, i: wo } : null;
    }
    // Ist alles getan, gibt es Punkte. Fehlt etwas, geht es draussen schief,
    // und das Rennen ist vorbei.
    function losfahren(S, platz) {
      const q = S.platz[platz], m = mangel(S, q), dauer = S.tick - q.steht; S.platz[platz] = null; S.frei[platz] = S.tick + K.AUSFAHRT;
      q.tankt = false; for (const r of q.rad) r.dreht = 0;
      if (m) { S.verlierer = platz; S.schuld = { nr: q.nr, typ: q.typ, q, i: m.i }; mel(S, "pech", { platz, nr: q.nr, q, was: m.was, i: m.i }); ende(S, m.was); return; }
      const g = q.wert, t = Math.round(g * clamp(1.6 - 1.2 * dauer / (q.hand * HZ), 0, 1)); S.punkte += g + t; S.grundpunkte += g; S.tempo += t; S.bedient += 1; if (!S.schnellster || dauer < S.schnellster) S.schnellster = dauer;
      mel(S, "fertig", { platz, nr: q.nr, q, dauer, wert: g, tempo: t });
      nachRuecken(S);
    }

    // Wer schnell ist, bekommt schneller zu tun: Steht niemand oder nur noch
    // einer da, rückt der Nächste vor.
    const jemand = (S) => S.platz.some(Boolean);
    const einzeln = (n) => n < 7;
    const allein = (S, n) => einzeln(n) && jemand(S) && S.tick < S.kommt.auch;
    function nachRuecken(S) {
      const N = S.kommt; if (einzeln(N.nr)) return;
      N.tick = Math.min(N.tick, S.tick + S_(K.NACH[jemand(S) ? 1 : 0]));
    }
    function hinstellen(S, platz, q) { q.da = S.tick; q.steht = S.tick + K.EINFAHRT; S.platz[platz] = q; }
    function ankunft(S) {
      for (let k = 0; k < K.PLAETZE; k += 1) {
        const platz = [0, 1].find((i) => !S.platz[i] && S.tick >= S.frei[i]); if (platz === undefined) return;
        const N = S.kommt; if (S.tick < N.tick || allein(S, N.nr)) return;
        const w = wagen(S.W, N.nr), spaet = S.tick - N.tick;
        // Schlug das Wetter eben erst um, kommt er noch mit den alten Reifen.
        const gummi = S.tick - S.wetter.seit < S_(9) ? S.wetter.vorher : S.wetter.art;
        const q = { nr: w.nr, w, typ: w.typ, da: 0, steht: 0, rest: 0, max: 0, wert: 0, hand: 0, stand: w.anfang, soll: w.soll, tankt: false, dreck: w.dreck.slice(), nase: w.nase, lache: 0, brennt: Array.from({ length: w.naben }, (_, i) => (w.feuer === i ? K.FEUER : 0)),
          rad: Array.from({ length: w.naben }, (_, i) => ({ da: true, art: gummi, gut: !(w.alt & (1 << i)), platt: Boolean(w.platt & (1 << i)), warm: true, mutter: true, dreht: 0 })) };
        const o = offen(S, q); for (let i = 0; i < w.naben; i += 1) { if (o.rad & (1 << i)) q.wert += K.WERT.rad; if (o.feuer & (1 << i)) q.wert += K.WERT.feuer; } for (const k2 of ["tank", "scheibe", "nase"]) if (o[k2]) q.wert += K.WERT[k2];
        q.hand = handZeit(S, q); q.max = q.rest = Math.round(((q.hand * K.EIGEN + K.FREMD) * linie(K.GEDULD, w.nr) + 2.5) * HZ * w.streu);
        hinstellen(S, platz, q); mel(S, "wagen", { platz, nr: q.nr, q });
        if (w.neu) mel(S, "neu", { was: w.neu });
        const A = K.WETTER[S.wetterNr]; const plan = A || spaeter(S.W, S.wetterNr);
        if (w.nr >= plan[0] && !S.naechst) { S.wetterNr += 1; S.naechst = { art: plan[1], ab: S.tick + S_(plan[2]) }; mel(S, "ansage", { sorte: plan[1], in: plan[2] }); }
        const nn = wagen(S.W, w.nr + 1);
        S.kommt = { nr: nn.nr, tick: einzeln(nn.nr) ? S.tick : S.tick + Math.max(S_(1.4), nn.abstand - Math.min(spaet, S_(3))), auch: S.tick + S_(K.ERSTE[nn.nr] || 0) };
      }
    }
    // Nach dem festen Teil schlägt das Wetter alle sechs, sieben Wagen um.
    function spaeter(W, nr) {
      const n = nr - K.WETTER.length, z = wuerfel((W.saat ^ Math.imul(n + 1, 0x51ed270b)) >>> 0); z(); z();
      const vor = n === 0 ? K.WETTER[K.WETTER.length - 1][1] : spaeter(W, nr - 1)[1], art = (vor + 1 + Math.floor(z() * 2)) % 3;
      return [K.WETTER[K.WETTER.length - 1][0] + 6 * (n + 1), art, 12];
    }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1;
      if (S.naechst && S.tick >= S.naechst.ab) {
        S.wetter = { art: S.naechst.art, seit: S.tick, vorher: S.wetter.art }; S.naechst = null;
        // Wer gerade dasteht, bekommt für die Mehrarbeit etwas mehr Geduld.
        for (const q of S.platz) if (q) { let n = 0; for (let i = 0; i < q.rad.length; i += 1) if (q.rad[i].da && q.rad[i].gut && q.rad[i].art !== S.wetter.art) n += 1; q.rest += n * K.NACHSICHT; q.max = Math.max(q.max, q.rest); }
        mel(S, "wetter", { sorte: S.wetter.art });
      }
      ankunft(S);
      for (let d = 0; d < K.DECKEN; d += 1) { const x = S.decken[d]; if (x && S.tick - x.seit === K.WARM) mel(S, "warm", { i: d }); }
      for (let p = 0; p < K.PLAETZE; p += 1) {
        const q = S.platz[p]; if (!steht(S, q)) continue;
        if (S.tick === q.steht) mel(S, "steht", { platz: p, nr: q.nr });
        for (let i = 0; i < q.rad.length; i += 1) { const r = q.rad[i]; if (!r.dreht) continue; r.dreht += 1; if (r.dreht > K.KLACK) { r.dreht = 0; r.mutter = !r.mutter; if (r.mutter) S.raeder += 1; mel(S, "klack", { platz: p, i, zu: r.mutter }); } }
        if (q.tankt) { q.stand += 1; if (q.stand === q.soll) mel(S, "strich", { platz: p }); if (q.stand >= q.soll + K.ZUVIEL) { q.tankt = false; q.lache = K.LACHE; mel(S, "schwappt", { platz: p }); } }
        q.rest -= 1; if (q.rest <= 0) { q.rest = 0; S.verlierer = p; S.schuld = { nr: q.nr, typ: q.typ, q, i: 0 }; ende(S, "weg"); return; }
      }
    }

    // -----------------------------------------------------------------------
    // Was wäre als Nächstes zu tun? – für die zeigende Hand und den Piloten
    // -----------------------------------------------------------------------
    // Welche Sorte er beim Losfahren braucht, wenn er in s Sekunden losfährt
    const sorteIn = (S, s) => (S.naechst && S.naechst.ab - S.tick < s * HZ ? S.naechst.art : S.wetter.art);
    // Die beste Decke für eine Sorte: die am längsten warme
    function besteDecke(S, art, nurWarm = true) { let b = -1, w = 1e9; S.decken.forEach((d, i) => { if (d && d.art === art && (!nurWarm || warm(S, d)) && d.seit < w) { w = d.seit; b = i; } }); return b; }
    function rat(S) {
      let p = -1; for (let i = 0; i < K.PLAETZE; i += 1) if (steht(S, S.platz[i]) && (p < 0 || S.platz[i].rest < S.platz[p].rest)) p = i;
      const leer = S.decken.findIndex((d) => !d), art = sorteIn(S, 5);
      if (p < 0) return leer >= 0 ? { was: "decke", platz: -1, i: leer, sorte: art } : null;
      const q = S.platz[p], o = offen(S, q);
      for (let i = 0; i < q.rad.length; i += 1) if (q.brennt[i]) return { was: "feuer", platz: p, i };
      for (let i = 0; i < q.rad.length; i += 1) {
        const f = radFehlt(q, i, S.wetter.art); if (!f) continue; const r = q.rad[i];
        if (f === "mutter") return { was: "fest", platz: p, i };
        if (f === "nabe") { const d = besteDecke(S, S.wetter.art); if (d >= 0) return { was: "radan", platz: p, i, d }; const k = S.decken.findIndex((x) => x && x.art === S.wetter.art); if (k < 0) return { was: "decke", platz: -1, i: leer >= 0 ? leer : 0, sorte: S.wetter.art }; continue; }
        return r.mutter ? { was: "los", platz: p, i } : { was: "radweg", platz: p, i };
      }
      if (o.lache) return { was: "lache", platz: p, i: 0 };
      if (o.tank) return { was: "tank", platz: p, i: 0 };
      if (o.scheibe) return { was: "scheibe", platz: p, i: q.dreck.findIndex(Boolean) };
      if (o.nase) return { was: q.nase === 1 ? "naseweg" : "nasean", platz: p, i: 0 };
      if (o.n) return null;
      return { was: "ampel", platz: p, i: 0 };
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: spielt mit Händen, die Zeit brauchen
    // -----------------------------------------------------------------------
    // tempo   wie lange jeder Handgriff dauert (1 = geübt)
    // denk    Sekunden, bis der nächste beginnt
    // fehler  wie oft einer danebengeht oder vergessen wird
    // vorrat  wie viele Decken er in ruhigen Momenten füllt (0 = erst, wenn eine fehlt)
    // haende  1 oder 2
    // schaut  wie viele Sekunden er das Wetter vorausdenkt
    // lern    Sekunden Ratlosigkeit beim ersten Mal je Arbeit
    const GUETE = {
      neuling: { tempo: 1.6, denk: 0.62, fehler: 0.075, vorrat: 1, haende: 1, schaut: 0, lern: 2, tank: 0.16 },
      geuebt: { tempo: 1.12, denk: 0.26, fehler: 0.03, vorrat: 3, haende: 1, schaut: 5, lern: 0.3, tank: 0.09 },
      koenner: { tempo: 0.88, denk: 0.12, fehler: 0.012, vorrat: 4, haende: 2, schaut: 9, lern: 0, tank: 0.06 },
      perfekt: { tempo: 0.72, denk: 0.03, fehler: 0.002, vorrat: 4, haende: 2, schaut: 11, lern: 0, tank: 0.03 },
    };
    function pilotNeu(o = {}) {
      const G = typeof o === "string" ? GUETE[o] : { ...GUETE[o.guete || "geuebt"], ...o };
      return { G, z: wuerfel(((o.saat || 1) * 2654435761) >>> 0), hand: Array.from({ length: G.haende }, () => ({ frei: 0, was: "" })), folge: [], kann: new Set(), vergisst: new Map() };
    }
    // Ein Schritt des Piloten: gibt die Handlungen zurück, die jetzt geschehen.
    function pilot(S, P) {
      const T = S.tick, raus = [];
      for (const H of P.hand) { if (T < H.frei) continue; H.was = ""; pilotGriff(S, P, H); }
      for (let i = 0; i < P.folge.length;) { const e = P.folge[i]; if (e.t <= T) { raus.push(e); P.folge.splice(i, 1); } else i += 1; }
      return raus;
    }
    function pilotGriff(S, P, H) {
      const G = P.G, z = P.z, T = S.tick, belegt = (w) => P.hand.some((Q) => Q !== H && Q.was === w);
      const greif = (was, dauer, schritte, name) => {
        const m = G.tempo * (0.88 + 0.3 * z()), denk = G.denk * (0.6 + 0.9 * z()) + (P.kann.has(name) ? 0 : G.lern); P.kann.add(name);
        H.was = was; H.frei = T + Math.max(2, S_(denk + dauer * m));
        for (const [s, art, p, fest] of schritte) P.folge.push({ t: T + Math.max(1, S_(denk + s * m) + (fest || 0)), art, p });
      };
      const plaetze = [0, 1].filter((p) => steht(S, S.platz[p])).sort((a, b) => S.platz[a].rest - S.platz[b].rest);
      const weg = [0, 0.1];     // der hintere Platz liegt weiter weg vom Gestell
      const leer = S.decken.findIndex((d) => !d), fuellen = (d, art) => greif(`decke${d}`, 0.5, [[0.42, TU.DECKE, d * 4 + art]], "decke");
      for (const p of plaetze) {
        const q = S.platz[p], art = G.immer ?? sorteIn(S, G.schaut ? 1.6 : 0), o = offen(S, q, art), mein = (w) => `${p}${w}`;
        if (G.nurAmpel) return greif(mein("ampel"), 0.5, [[0.4, TU.LOS, p * 8]], "ampel");
        // Beim Losfahren vergisst man etwas: einmal je Stopp gewürfelt.
        if (!P.vergisst.has(q.nr)) P.vergisst.set(q.nr, [z(), z(), z(), z()]); const V = P.vergisst.get(q.nr);
        for (let i = 0; i < q.rad.length; i += 1) if (q.brennt[i] && !belegt(mein(`r${i}`))) { const n = q.brennt[i]; return greif(mein(`r${i}`), 0.3 + n * 0.24, Array.from({ length: n }, (_, k) => [0.4 + k * 0.24, TU.WISCH, p * 8 + BREMSE + i]), "feuer"); }
        let wartet = false;
        const tankNow = o.tank && !o.lache && !belegt(mein("tank"));
        // Mit zwei Händen läuft der Tank, während die andere schraubt.
        const tanken = () => { const soll = q.soll - q.stand + 8, err = S_((z() + z() - 1) * 2.4 * G.tank + (z() < G.fehler ? 0.4 : 0)); const t0 = 0.3; const dauer = Math.max(4, soll + err); H.dummy = 0; const m = G.tempo, denk = G.denk * (0.6 + 0.9 * z()) + (P.kann.has("tank") ? 0 : G.lern); P.kann.add("tank"); H.was = mein("tank"); const an = T + Math.max(1, S_(denk + t0 * m)); P.folge.push({ t: an, art: TU.TANK_AN, p: p * 8 }, { t: an + dauer, art: TU.TANK_AUS, p: p * 8 }); H.frei = an + dauer + 3; };
        if (tankNow && P.hand.length > 1) return tanken();
        for (let i = 0; i < q.rad.length; i += 1) {
          if (belegt(mein(`r${i}`)) || q.brennt[i]) continue; const f = radFehlt(q, i, art), r = q.rad[i]; if (!f) continue; const w = mein(`r${i}`), c = p * 8 + i;
          if (r.dreht) { wartet = true; continue; }
          if (f === "mutter") { if (G.nieFest) continue; if (V[0] < G.fehler) continue; return greif(w, 0.24 + 0.47 / G.tempo, [[0.22, TU.MUTTER_AN, c]], "fest"); }
          if (f === "nabe") {
            let d = besteDecke(S, art); if (d < 0 && z() < G.fehler * 0.5) d = besteDecke(S, art, false);
            if (G.immer !== undefined && d < 0) d = besteDecke(S, art, false);
            if (d >= 0) return greif(w, 0.62 + weg[p], [[0.56 + weg[p], TU.RAD_AN + i, p * 8 + d]], "radan");
            // Keiner warm: aufsetzen lassen, sonst warten und etwas anderes tun
            if (!S.decken.some((x) => x && x.art === art)) { let k = leer; if (k < 0) k = S.decken.findIndex((x) => x && x.art !== art); if (k >= 0 && !belegt(`decke${k}`)) return fuellen(k, art); }
            wartet = true; continue;
          }
          if (!r.mutter) return greif(w, 0.24, [[0.2, TU.RAD_WEG, c]], "radweg");
          return greif(w, 0.24 + 0.47 / G.tempo, [[0.22, TU.MUTTER_AN, c]], "los");
        }
        if (o.lache && !belegt(mein("lache"))) return greif(mein("lache"), 0.3 + q.lache * 0.22, Array.from({ length: q.lache }, (_, k) => [0.35 + k * 0.22, TU.WISCH, p * 8 + PFUETZE]), "lache");
        if (tankNow && !(V[1] < G.fehler)) return tanken();
        if (o.scheibe && !belegt(mein("scheibe")) && !(V[2] < G.fehler)) { const l = []; let t = 0.3; for (let r = 0; r < 2; r += 1) q.dreck.forEach((d, i) => { if (d > r) { l.push([t, TU.WISCH, p * 8 + i]); t += 0.13; } }); return greif(mein("scheibe"), t, l, "scheibe"); }
        if (o.nase && !belegt(mein("nase"))) return q.nase === 1 ? greif(mein("nase"), 0.34, [[0.28, TU.NASE_WEG, p * 8]], "naseweg") : greif(mein("nase"), 0.62 + weg[p], [[0.55 + weg[p], TU.NASE_AN, p * 8]], "nasean");
        // Alles getan (oder vergessen): los, sobald auch die andere Hand fertig ist.
        const tut = P.hand.some((Q) => Q !== H && Q.was.startsWith(String(p))) || q.tankt || q.rad.some((r) => r.dreht);
        const uebrig = offen(S, q, art); let blieb = 0; for (let i = 0; i < q.rad.length; i += 1) if (uebrig.rad & (1 << i)) blieb += 1;
        const zuFrueh = S.naechst && art !== S.wetter.art && S.naechst.ab - T > S_(0.3);
        if (!wartet && !tut && !blieb && !zuFrueh) return greif(mein("ampel"), 0.4, [[0.34, TU.LOS, p * 8]], "ampel");
      }
      // Nichts zu tun: Decken füllen, für das Wetter, das kommt
      if (G.vorrat > 0) {
        const art = G.immer ?? sorteIn(S, 5 + G.schaut), voll = S.decken.filter((d) => d && d.art === art).length;
        if (voll < G.vorrat) { let k = leer; if (k < 0) k = S.decken.findIndex((d) => d && d.art !== art && !(d.art === S.wetter.art && S.naechst && S.naechst.ab - T > S_(7) && S.decken.filter((x) => x && x.art === d.art).length <= 2)); if (k >= 0 && !belegt(`decke${k}`)) return fuellen(k, art); }
      }
      H.frei = T + 4;
    }
    return { GUETE, pilotNeu, pilot, rat, K, TU, HZ, TYP, wagen, typVon, neueWelt, neuerLauf, tu, schritt, ende, wuerfel, offen, radFehlt, warm, steht, sorteDa, sorteIn, besteDecke, mangel, handZeit, zeitVon, linie, SLICK, REGEN, SPIKES, PFUETZE, BREMSE };
  })();
  // KERN-ENDE

  const host = document.getElementById("bxs-stage");
  if (document.body.dataset.page !== "boxenstopp" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("pitStop");
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const raus = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
  const naeher = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Wie lange die Schlussszene dauert (s): Mit losem Rad schaut man ihm noch nach.
  const schlussDauer = (grund) => (grund === "rad" ? 3.5 : 3);

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.boxenstopp", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Die Wagen: wo an jedem Bild was sitzt
  // ---------------------------------------------------------------------------
  /*
   * Alles in Wagenlängen, x von hinten nach vorn, y ab dem Boden. Wer ein Bild
   * austauscht, ändert die Datei und hier die Masse.
   *   b, x0, u  Breite des Bildes, sein linker Rand, seine Unterkante
   *   h         Höhe des Bildes durch seine Breite
   *   naben     [x, y, Halbmesser des Rades]
   *   tank      Mitte des Stutzens
   *   fahrer    [x, y unten, Höhe]
   *   gast      Mitfahrer: [welche Figur, x, y unten, Höhe] – «?» wechselt
   *   innen     dunkler Innenraum hinter den Fenstern [x0, y0, x1, y1]
   *   scheibe   wo der Dreck sitzt [Mitte x, y, Breite, Höhe]: am Fenster, im
   *             offenen Wagen auf dem Gesicht
   *   nase      [Ansatz x, Mitte y] nur wer eine hat
   */
  const RENN = { b: 0.86, x0: 0, u: 0.06, naben: [[0.2, 0.15, 0.15], [0.68, 0.15, 0.15]], tank: [0.44, 0.215], fahrer: [0.355, 0.19, 0.3], scheibe: [0.372, 0.356, 0.17, 0.15], nase: [0.838, 0.147] };
  const FIGUR = {
    rot: { ...RENN, h: 0.351, farbe: "#8d1f2d" },
    tuerkis: { ...RENN, h: 0.37, farbe: "#1b9a94", naben: [[0.21, 0.15, 0.15], [0.68, 0.15, 0.15]] },
    gelb: { ...RENN, h: 0.351, farbe: "#e0a41c" },
    kuh: { ...RENN, h: 0.337, farbe: "#e9e4da", naben: [[0.225, 0.15, 0.15], [0.68, 0.15, 0.15]], fahrer: [0.375, 0.185, 0.32], scheibe: [0.392, 0.356, 0.17, 0.15] },
    taxi: { b: 1, x0: 0, u: 0.075, h: 0.482, farbe: "#f0c21a", naben: [[0.225, 0.145, 0.145], [0.81, 0.145, 0.145]], tank: [0.515, 0.17], fahrer: [0.515, 0.245, 0.225], gast: [["?", 0.395, 0.25, 0.2]], innen: [0.3, 0.32, 0.6, 0.47], scheibe: [0.46, 0.4, 0.24, 0.12] },
    glace: { b: 1, x0: 0, u: 0.075, h: 0.67, farbe: "#a9dcc4", naben: [[0.225, 0.145, 0.145], [0.8, 0.145, 0.145]], tank: [0.51, 0.17], fahrer: [0.65, 0.24, 0.215], innen: [0.57, 0.32, 0.8, 0.46], scheibe: [0.655, 0.39, 0.19, 0.12] },
    traktor: { b: 1, x0: 0, u: 0.07, h: 0.576, farbe: "#b8402a", naben: [[0.23, 0.215, 0.215], [0.82, 0.115, 0.115]], tank: [0.565, 0.17], fahrer: [0.335, 0.33, 0.29], scheibe: [0.35, 0.5, 0.17, 0.14] },
    post: { b: 1, x0: 0, u: 0.075, h: 0.504, farbe: "#f2c81c", naben: [[0.16, 0.127, 0.127], [0.418, 0.127, 0.127], [0.82, 0.127, 0.127]], tank: [0.62, 0.17], fahrer: [0.672, 0.245, 0.215], gast: [["seifenkiste", 0.205, 0.255, 0.185], ["glace", 0.348, 0.255, 0.185], ["traktor", 0.492, 0.255, 0.19]], innen: [0.14, 0.32, 0.77, 0.47], scheibe: [0.672, 0.395, 0.17, 0.12] },
    seifenkiste: { b: 1, x0: 0, u: 0.065, h: 0.401, farbe: "#a8743c", naben: [[0.23, 0.14, 0.14], [0.82, 0.14, 0.14]], tank: [0.5, 0.15], fahrer: [0.44, 0.2, 0.3], scheibe: [0.45, 0.41, 0.24, 0.16] },
    leichen: { b: 1, x0: 0, u: 0.075, h: 0.444, farbe: "#26262c", naben: [[0.23, 0.145, 0.145], [0.815, 0.145, 0.145]], tank: [0.52, 0.17], fahrer: [0.525, 0.235, 0.225], innen: [0.45, 0.32, 0.6, 0.47], scheibe: [0.525, 0.4, 0.16, 0.12] },
    kaese: { b: 1, x0: 0, u: 0.075, h: 0.532, farbe: "#e9b63a", naben: [[0.23, 0.145, 0.145], [0.79, 0.145, 0.145]], tank: [0.51, 0.17], fahrer: [0.55, 0.28, 0.25], innen: [0.44, 0.37, 0.65, 0.55], scheibe: [0.55, 0.46, 0.19, 0.14] },
  };
  const NAME = { rot: "Rennwagen", tuerkis: "Rennwagen", gelb: "Rennwagen", kuh: "Die Kuh", taxi: "Taxi", glace: "Glacewagen", traktor: "Traktor", post: "Postauto, drei Räder", seifenkiste: "Seifenkiste", leichen: "Leichenwagen", kaese: "Käselaster" };
  const FLECK = [[-0.28, 0.2], [0.24, 0.26], [-0.2, -0.26], [0.28, -0.2]];      // die vier Dreckflecken auf der Scheibe

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0,
    neuling: false, gekonnt: new Set(), ratSeit: 0, ratWas: "", tatSeit: 0,
    licht: 0, lichtAlt: 0, lichtSeit: -9, nass: 0, schnee: 0, wolke: 0,
    ansage: null, autopilot: null, autopilotArt: null, zugNr: 0, zugVerlauf: [], stumm: false,
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, promptEl = null, ladeEl = null, bereit = false;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0 };
  let L = null;             // der Plan: wo was steht
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Was läuft, solange es geschieht: Schrauber, Zapfhahn, Regen, Ränge
  let laeufer = null;
  function kulissenAn() { kulissenAus(); const K1 = (id) => klang()?.kulisse?.(id, { laut: 0 }) || null; laeufer = { schrauber: K1("boxenstopp.schrauber"), tank: K1("boxenstopp.tank"), regen: K1("boxenstopp.regen"), raenge: K1("boxenstopp.raenge") }; }
  function kulissenAus() { if (laeufer) for (const k of Object.values(laeufer)) k?.stop?.(); laeufer = null; }
  function kulissenTakt(S) {
    if (!laeufer) return; let dreht = 0, wie = 0, tankt = 0, fuell = 0;
    if (!S.aus && !state.stumm) for (const q of S.platz) { if (!q) continue; for (const r of q.rad) if (r.dreht) { dreht += 1; wie = Math.max(wie, r.dreht / K.KLACK); } if (q.tankt) { tankt = 1; fuell = Math.max(fuell, q.stand / Math.max(1, q.soll)); } }
    laeufer.schrauber?.setze?.(0.25 + 0.75 * wie); laeufer.schrauber?.laut?.(dreht ? 1 : 0); laeufer.tank?.setze?.(0.15 + 0.7 * Math.min(1, fuell)); laeufer.tank?.laut?.(tankt ? 0.9 : 0);
    laeufer.regen?.laut?.(state.endet ? 0 : 0.7 * state.nass); laeufer.raenge?.setze?.(0.3); laeufer.raenge?.laut?.(state.endet ? 0 : 0.22);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Der Plan
  // ---------------------------------------------------------------------------
  /*
   * Hoch: oben die Strecke, darunter die zwei Boxen übereinander, unten die
   * Werkbank in zwei Reihen. Quer: die Boxen nebeneinander, die Bank in einer
   * Reihe. Rechts vor jedem Wagen hängt die Ampel, darunter steht das Glas der
   * Zapfsäule; links oben hängt die Stoppuhr.
   */
  const R = (x, y, w, h) => ({ x, y, w, h, mx: x + w / 2, my: y + h / 2, u: y + h });
  function planen(W, H, oben, unten) {
    const hoch = H > W * 1.02, o = { W, H, hoch, oben, box: [] }, frei = H - oben;
    if (hoch) {
      const am = clamp(W * 0.15, 50, 116), l0 = W - am - W * 0.045, bank = clamp(frei * 0.27, 112, W * 0.5) + unten, da = frei - bank;
      const l = Math.min(l0, da / 2 / 0.6), hb = Math.min(da / 2, l * 0.74), luft = da - hb * 2;
      o.bank = R(0, H - bank, W, bank); const x = (W - l - am) * 0.42;
      for (let p = 0; p < 2; p += 1) { const u = oben + luft + hb * (p + 1) - l * 0.045; o.box.push({ x, u, l, h: hb, oben: u - hb + l * 0.045 }); }
      o.horizont = o.box[0].u - l * 0.38; o.am = am;
      const rh = (bank - unten) / 2 - 3; o.decke = [0, 1, 2, 3].map((i) => R(W * i / 4, o.bank.y + 4, W / 4, rh)); const yy = o.bank.y + 4 + rh;
      o.stapel = [0, 1, 2].map((i) => R(W * i / 4, yy, W / 4, rh)); o.staender = R(W * 0.75, yy, W * 0.25, rh);
    } else {
      const am = clamp(W * 0.062, 50, 130), bank = clamp(frei * 0.27, 84, W * 0.125) + unten, da = frei - bank, l = Math.min(W / 2 - am - W * 0.022, da / 0.72);
      o.bank = R(0, H - bank, W, bank); o.am = am; const u = o.bank.y - Math.max(8, Math.min(da * 0.1, l * 0.09));
      for (let p = 0; p < 2; p += 1) o.box.push({ x: W / 2 * p + (W / 2 - l - am) * 0.42, u, l, h: Math.min(da, l * 0.8), oben: Math.max(oben, u - l * 0.8) });
      o.horizont = u - l * 0.4; const b = W / 8, h = bank - unten - 6;
      o.decke = [0, 1, 2, 3].map((i) => R(b * i, o.bank.y + 5, b, h)); o.stapel = [0, 1, 2].map((i) => R(b * (4 + i), o.bank.y + 5, b, h)); o.staender = R(b * 7, o.bank.y + 5, b, h);
    }
    o.box.forEach((B) => {
      const ax = B.x + B.l + o.am * 0.5 + W * 0.004, hh = B.u - B.oben; B.ampel = R(ax - o.am * 0.5, B.oben + 2, o.am, Math.max(72, hh * 0.46));
      const gh = Math.min(hh - B.ampel.h - 4, o.am * 0.78 * 2.844), gw = Math.min(o.am * 0.78, gh / 2.35); B.glas = R(ax - gw / 2, B.u - gh, gw, gh); const r = clamp(B.l * 0.062, 17, 44); B.uhr = { x: B.x + r + 2, y: B.oben + r * 1.75, r };
    });
    // Der Hintergrund: Im Bild liegt die Strecke bei 0,8 der Höhe, ab 0,88 beginnt unser Asphalt
    { const hb = o.horizont + o.box[0].l * 0.045, b = Math.max(hb / 0.88 * 2.333, W * 1.02), hoehe = Math.max(hb / 0.88, b / 2.333 * 0.72), x = hoch ? Math.min(b / 2, W / 2 + b * 0.24) : W / 2; o.fern = { x: Math.max(x, W - b / 2), y: hb, h: hoehe, b }; }
    o.spur = o.box[0].l * 0.13; o.posten = o.box[hoch ? 0 : 1].x + o.box[0].l * 0.2;
    o.rr = Math.min(o.decke[0].w, o.decke[0].h) * 0.47; return o;
  }
  const ort = (p, f) => [L.box[p].x + f[0] * L.box[p].l, L.box[p].u - f[1] * L.box[p].l];
  let sicher = null;
  function messen(zwingen = false) {
    if (!canvas || !feld) return;
    const cssW = Math.max(200, feld.clientWidth), cssH = Math.max(200, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2.5) * M.stufe;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (!zwingen && cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    if (sicher === null) sicher = parseFloat(getComputedStyle(host).getPropertyValue("--safe-bottom")) || 0;
    Object.assign(view, { cssW, cssH, dpr, frei }); const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    alleLos(); L = planen(cssW, cssH, frei, Math.max(4, sicher * 0.7)); schriften.clear();
    if (promptEl) promptEl.style.top = `${Math.round(L.box[0].oben - 2)}px`;
  }
  function buildPlatz() {
    const platz = shell.el("div", "bxs-platz"); feld = shell.el("div", "bxs-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "bxs-canvas"; canvas.setAttribute("aria-hidden", "true"); malerAn(); }
    feld.append(canvas); platz.append(feld); return platz;
  }

  // ---------------------------------------------------------------------------
  // Der Maler
  // ---------------------------------------------------------------------------
  /*
   * Alles, was man sieht, ist ein Bild auf einem Viereck: mit WebGL2 in einem
   * Zug je Textur, sonst mit drawImage. Farben sind Faktoren; plus: true legt
   * Licht auf statt Farbe. Was fehlt oder noch lädt, malt ersatz().
   */
  const M = { gl: null, zwei: null, tex: new Map(), stufe: 1, weg: false, n: 0, jetzt: null, plus: false, licht: [1, 1, 1] };
  const VS = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 f;layout(location=2) in float k;uniform vec2 G;out vec2 t;out vec4 c;out float w;out vec2 p;void main(){t=a.zw;c=f;w=k;p=a.xy;gl_Position=vec4(a.x*G.x-1.,1.-a.y*G.y,0.,1.);}`;
  const FS = `#version 300 es
precision mediump float;in vec2 t;in vec4 c;in float w;in vec2 p;uniform sampler2D b;uniform float Z;out vec4 o;void main(){vec2 u=t;if(w>0.){u.x+=(sin(p.y*.42+Z*3.1)+sin(p.y*.93-Z*4.3+p.x*.05))*w;}o=texture(b,u,-.55)*c;}`;
  const MAXQ = 700, puffer = new Float32Array(MAXQ * 36);
  function malerAn() {
    let gl = null; if (!/[?&]ohnegl\b/.test(window.location.search)) { try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }); } catch { gl = null; } }
    if (!gl) { M.zwei = canvas.getContext("2d", { alpha: false }); return; }
    M.gl = gl; malerBauen();
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); M.weg = true; });
    canvas.addEventListener("webglcontextrestored", () => { M.weg = false; M.tex.clear(); schriften.clear(); try { malerBauen(); for (const [n, b] of quelle) M.tex.set(n, textur(b)); } catch (fehler) { console.warn(fehler); } });
  }
  function malerBauen() {
    const gl = M.gl, teil = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader"); return s; };
    const p = gl.createProgram(); gl.attachShader(p, teil(gl.VERTEX_SHADER, VS)); gl.attachShader(p, teil(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p); M.uG = gl.getUniformLocation(p, "G"); M.uZ = gl.getUniformLocation(p, "Z"); gl.uniform1i(gl.getUniformLocation(p, "b"), 0);
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, puffer.byteLength, gl.DYNAMIC_DRAW);
    for (const [i, n, ab] of [[0, 4, 0], [1, 4, 16], [2, 1, 32]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, ab); }
    const ix = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i += 1) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function textur(b, fein = true) {
    if (!M.gl) return { bild: b, w: b.width, h: b.height };
    const gl = M.gl, t = gl.createTexture(); spuelen(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); M.jetzt = null; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); if (fein) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fein ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w: b.width, h: b.height };
  }
  /*
   * Jedes Teil ist ein Bild in bilder/boxenstopp/<name>.webp. Wer eines
   * austauscht, ändert die Datei, die Masse in FIGUR und den STAND.
   */
  const ORT = "bilder/boxenstopp/", STAND = "?v=2";
  const TYPEN = Object.keys(FIGUR);
  const ERST = ["fern-0", "boden", "bank", "w-rot", "f-rot", "w-tuerkis", "f-tuerkis", "r-slick", "r-alt", "r-platt", "mutter", "nabe", "schrauber", "stutzen", "deckelzu", "zapf", "saeule", "ampel", "uhr", "decke", "hand", "nase-rot", "nase-tuerkis"];
  const DANN = ["schwamm", "dreck-0", "dreck-1", "dreck-2", "dreck-3", "w-taxi", "f-taxi", "f-kuh", "f-leichen", "w-gelb", "f-gelb", "nase-gelb", "fern-1", "w-glace", "f-glace", "w-post", "f-post", "f-seifenkiste", "f-traktor", "w-seifenkiste", "r-regen", "g-rot", "g-tuerkis", "g-taxi", "g-gelb", "w-leichen", "w-traktor", "fern-2", "w-kuh", "nase-kuh", "nasekaputt-kuh", "nasekaputt-tuerkis", "nasekaputt-rot", "nasekaputt-gelb", "pfuetze", "loescher", "flamme", "w-kaese", "f-kaese", "gummi", "posten", "postenliegt", "postenschlaf", "huhn", "reporterin", "reporterdreh", "eismann", "hochzeit", "r-spikes", "fern-3", ...TYPEN.slice(4).map((t) => `g-${t}`), "g-kuh"].filter((n, i, l) => l.indexOf(n) === i);
  // Davon zuerst, was die Vorführung zeigt (demoNeu).
  const DEMO_BILDER = [
    "schwamm", "dreck-0", "dreck-1", "dreck-2", "dreck-3", "w-taxi", "f-taxi", "f-kuh", "f-leichen", "w-gelb", "f-gelb", "nase-gelb", "fern-1", "w-glace", "f-glace", "w-post", "f-post", "f-seifenkiste",
    "f-traktor", "w-seifenkiste", "r-regen", "g-rot", "g-tuerkis", "g-taxi", "g-gelb", "w-leichen", "w-traktor", "fern-2", "w-kuh", "nase-kuh", "nasekaputt-kuh", "pfuetze", "w-kaese", "posten"
  ];
  const quelle = new Map();          // die geladenen Bilder selbst
  function ladeListe(liste, zugleich, melde) {
    let i = 0, fertig = 0; melde?.(0);
    const einer = () => {
      if (i >= liste.length) return Promise.resolve();
      const name = liste[i]; i += 1;
      return new Promise((ja) => {
        const b = new Image(); let mal = 0; b.decoding = "async";
        b.onload = () => { quelle.set(name, b); M.tex.delete(name); ja(); };
        // Bei schlechtem Netz noch dreimal, mit längeren Pausen; dann geht es ohne.
        b.onerror = () => { mal += 1; if (mal < 4) window.setTimeout(() => { b.src = `${ORT}${name}.webp${STAND}`; }, 500 * mal * mal); else ja(); };
        b.src = `${ORT}${name}.webp${STAND}`;
      }).then(() => { fertig += 1; melde?.(fertig / liste.length); return einer(); });
    };
    return Promise.all(Array.from({ length: zugleich }, einer));
  }
  function bildVon(name) {
    let t = M.tex.get(name); if (t) return t;
    const b = quelle.get(name); t = textur(b ? verkleinert(name, b) : ersatz(name)); M.tex.set(name, t); return t;
  }
  // Auf kleinen Schirmen genügen kleinere Texturen – das spart dem Handy zwei Drittel des Speichers.
  function verkleinert(name, b) {
    if (!M.gl || !L || !/^(w|fern|boden|bank)/.test(name)) return b; const braucht = (name[0] === "w" ? L.box[0].l : name[0] === "f" ? L.fern.b : L.W) * view.dpr, k = braucht / b.naturalWidth; if (k > 0.72) return b;
    const f = Math.max(0.4, k * 1.12), c = leinwand(b.naturalWidth * f, b.naturalHeight * f), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(b, 0, 0, c.width, c.height); return c;
  }
  // Was geladen ist, kommt Bild um Bild auf die Grafikkarte, bevor es gebraucht wird.
  function vorladen() { if (!M.gl) return; for (const n of quelle.keys()) if (!M.tex.has(n)) { bildVon(n); return; } }
  function spuelen() {
    if (!M.gl || !M.n) return; const gl = M.gl; gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffer, 0, M.n * 36); gl.drawElements(gl.TRIANGLES, M.n * 6, gl.UNSIGNED_SHORT, 0); M.n = 0;
  }
  function bildAnfang() {
    if (M.gl) { const gl = M.gl; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(M.uG, 2 / view.cssW, 2 / view.cssH); gl.uniform1f(M.uZ, state.zeit % 1000); gl.clearColor(0.08, 0.07, 0.08, 1); gl.clear(gl.COLOR_BUFFER_BIT); M.jetzt = null; M.n = 0; }
    else { const g = M.zwei; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.fillStyle = "#141214"; g.fillRect(0, 0, canvas.width, canvas.height); }
  }
  /*
   * Ein Bild: (x, y) ist der Anker (ax, ay im Bild, 0–1), b die Breite. o:
   * h Höhe · dreh · sx, sy Streckung · a Deckkraft · f Farbe [r, g, b] ·
   * plus Licht · hell nimmt das Tageslicht nicht an · u [u0, v0, u1, v1]
   * Ausschnitt · nass Wellen · schief Scherung
   */
  const LEER = {};
  // Ohne WebGL: Farben sind auch hier Faktoren, je Bild und Farbe eine Kopie.
  const rgb = (f) => `rgb(${f.map((v) => Math.round(clamp(v, 0, 1) * 15) * 17).join()})`;
  function gefaerbt(T, f) {
    const farbe = rgb(f); if (farbe === "rgb(255,255,255)") return T; const schon = (T.farben ||= new Map()).get(farbe); if (schon) return schon;
    const k = Math.min(1, 512 / Math.max(T.w, T.h)), c = leinwand(T.w * k, T.h * k), q = c.getContext("2d"); q.drawImage(T.bild, 0, 0, c.width, c.height); q.globalCompositeOperation = "multiply"; q.fillStyle = farbe; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = "destination-in"; q.drawImage(T.bild, 0, 0, c.width, c.height);
    if (T.farben.size > 24) T.farben.delete(T.farben.keys().next().value); const neu = { bild: c, w: c.width, h: c.height }; T.farben.set(farbe, neu); return neu;
  }
  function bild(name, x, y, b, o = LEER) { maleBild(bildVon(name), x, y, b, o); }
  function maleBild(T, x, y, b, o) {
    const a = o.a ?? 1; if (a <= 0.004 || !T) return; const u = o.u, tw = u ? (u[2] - u[0]) * T.w : T.w, th = u ? (u[3] - u[1]) * T.h : T.h, h = o.h ?? b * Math.abs(th / tw), ax = o.ax ?? 0.5, ay = o.ay ?? 0.5, sx = o.sx ?? 1, sy = o.sy ?? 1;
    const c = o.dreh ? Math.cos(o.dreh) : 1, s = o.dreh ? Math.sin(o.dreh) : 0, l = -ax * b * sx, r = (1 - ax) * b * sx, t = -ay * h * sy, n = (1 - ay) * h * sy, k = o.schief || 0;
    if (M.gl) {
      if (M.jetzt !== T.t || M.n >= MAXQ) { spuelen(); if (M.jetzt !== T.t) { M.gl.bindTexture(M.gl.TEXTURE_2D, T.t); M.jetzt = T.t; } }
      const f = o.f, li = o.hell || o.plus ? null : M.licht, cr = a * (f ? f[0] : 1) * (li ? li[0] : 1), cg = a * (f ? f[1] : 1) * (li ? li[1] : 1), cb = a * (f ? f[2] : 1) * (li ? li[2] : 1), ca = o.plus ? 0 : a, w = o.nass || 0, u0 = u ? u[0] : 0, v0 = u ? u[1] : 0, u1 = u ? u[2] : 1, v1 = u ? u[3] : 1, P = puffer; let i = M.n * 36; M.n += 1;
      const e = (px, py, U, V) => { const qx = px + py * k; P[i] = x + qx * c - py * s; P[i + 1] = y + qx * s + py * c; P[i + 2] = U; P[i + 3] = V; P[i + 4] = cr; P[i + 5] = cg; P[i + 6] = cb; P[i + 7] = ca; P[i + 8] = w; i += 9; };
      e(l, t, u0, v0); e(r, t, u1, v0); e(r, n, u1, v1); e(l, n, u0, v1); return;
    }
    const g = M.zwei, d = view.dpr; g.globalAlpha = Math.min(1, a); g.globalCompositeOperation = o.plus ? "lighter" : "source-over"; g.setTransform(c * sx * d, s * sx * d, (-s + c * k) * sy * d, (c + s * k) * sy * d, x * d, y * d);
    if (o.f && T === M.tex.get("weiss")) { g.fillStyle = rgb(o.f); g.fillRect(-ax * b, -ay * h, b, h); return; }
    if (o.f) T = gefaerbt(T, o.f); const bw = T.bild.width, bh = T.bild.height;
    if (u) g.drawImage(T.bild, Math.min(u[0], u[2]) * bw, Math.min(u[1], u[3]) * bh, Math.abs(u[2] - u[0]) * bw, Math.abs(u[3] - u[1]) * bh, -ax * b, -ay * h, b, h); else g.drawImage(T.bild, -ax * b, -ay * h, b, h);
  }
  const flaeche = (x, y, w, h, f, a = 1, o = null) => bild("weiss", x, y, w, { h, ax: 0, ay: 0, f, a, hell: true, ...o });
  // Eine Linie von Punkt zu Punkt (Schläuche, Seile)
  function linie(x0, y0, x1, y1, d, f, a = 1) { const w = Math.hypot(x1 - x0, y1 - y0); bild("weiss", (x0 + x1) / 2, (y0 + y1) / 2, w + d * 0.5, { h: d, dreh: Math.atan2(y1 - y0, x1 - x0), f, a }); }
  // Schrift: je Wort und Grösse eine kleine Textur
  const schriften = new Map();
  function schrift(text, x, y, gr, farbe = "#fff", o = LEER) {
    const g1 = Math.max(6, Math.round(gr)), key = `${text}|${g1}|${farbe}|${o.rand || ""}${o.funk ? "f" : ""}`; let T = schriften.get(key);
    if (!T) {
      const d = Math.min(3, view.dpr), c = leinwand(4, 4), q = c.getContext("2d"), art = `${o.dick || 800} ${g1 * d}px "Avenir Next", "Futura", "Century Gothic", "Helvetica Neue", Arial, sans-serif`; q.font = art; const w = q.measureText(text).width, pad = g1 * d * (o.funk ? 0.75 : 0.32);
      c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(g1 * d * 1.5); q.font = art; q.textBaseline = "middle"; q.lineJoin = "round"; if (o.funk) { rund(q, 0, 0, c.width, c.height, c.height / 2); q.fillStyle = "rgba(20,16,18,0.84)"; q.fill(); } q.shadowColor = "rgba(0,0,0,0.55)"; q.shadowBlur = g1 * d * 0.18; q.strokeStyle = o.rand || "rgba(20,14,12,0.75)"; q.lineWidth = g1 * d * 0.13; q.strokeText(text, pad, c.height / 2); q.shadowBlur = 0; q.fillStyle = farbe; q.fillText(text, pad, c.height / 2);
      T = textur(c, false); T.b = c.width / d; T.hoch = c.height / d; if (schriften.size > 70) { const [k, alt] = schriften.entries().next().value; if (M.gl) { spuelen(); M.gl.deleteTexture(alt.t); M.jetzt = null; } schriften.delete(k); } schriften.set(key, T);
    }
    const s = gr / g1; maleBild(T, x, y, T.b * s, { h: T.hoch * s, hell: true, ax: o.ax, a: o.a, dreh: o.dreh, sx: o.sx, sy: o.sy }); return T.b * s;
  }

  // Der Ersatz: einfache Formen, bis das Bild da ist – oder falls es nie kommt.
  const rund = (q, x, y, w, h, r) => { q.beginPath(); if (q.roundRect) q.roundRect(x, y, w, h, r); else q.rect(x, y, w, h); };
  const kreis = (q, x, y, r, f) => { q.beginPath(); q.arc(x, y, r, 0, TAU); q.fillStyle = f; q.fill(); };
  const kugel = (q, x, y, r, ...f) => { const v = q.createRadialGradient(x, y, 0, x, y, r); f.forEach((c, i) => v.addColorStop(i / (f.length - 1), c)); return v; };
  function ersatz(name) {
    const art = name.split("-")[0], was = name.slice(art.length + 1); let c = leinwand(128, 128), q = c.getContext("2d");
    if (name === "weiss") { c = leinwand(4, 4); q = c.getContext("2d"); q.fillStyle = "#fff"; q.fillRect(0, 0, 4, 4); }
    else if (name === "weich") { q.fillStyle = kugel(q, 64, 64, 64, "rgba(255,255,255,1)", "rgba(255,255,255,0.5)", "rgba(255,255,255,0.14)", "rgba(255,255,255,0)"); q.fillRect(0, 0, 128, 128); }
    // Gerechnet statt geladen: Saft und Glas der Zapfsäule, der Schlauch, der Regen
    else if (name === "saft") { c = leinwand(128, 256); q = c.getContext("2d"); let v = q.createLinearGradient(0, 0, 128, 0); [[0, "#8a3206"], [0.1, "#c85a0c"], [0.3, "#f59a24"], [0.42, "#ffb640"], [0.62, "#ee8a1a"], [0.88, "#b44c0a"], [1, "#742804"]].forEach(([k, f]) => v.addColorStop(k, f)); q.fillStyle = v; q.fillRect(0, 0, 128, 256); v = q.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, "rgba(255,214,120,0.28)"); v.addColorStop(0.3, "rgba(255,190,90,0)"); v.addColorStop(1, "rgba(70,18,0,0.42)"); q.fillStyle = v; q.fillRect(0, 0, 128, 256); }
    else if (name === "saftspiegel") { c = leinwand(256, 72); q = c.getContext("2d"); q.beginPath(); q.ellipse(128, 36, 127, 35, 0, 0, TAU); let v = q.createLinearGradient(0, 0, 256, 0); [[0, "#c8640f"], [0.35, "#ffd078"], [0.7, "#f5a43a"], [1, "#b8560c"]].forEach(([k, f]) => v.addColorStop(k, f)); q.fillStyle = v; q.fill(); v = q.createLinearGradient(0, 0, 0, 72); v.addColorStop(0, "rgba(110,40,0,0.45)"); v.addColorStop(0.5, "rgba(255,240,190,0)"); q.fillStyle = v; q.fill(); q.beginPath(); q.ellipse(128, 34, 124, 32, 0, 0.12, Math.PI - 0.12); q.strokeStyle = "rgba(255,240,200,0.75)"; q.lineWidth = 3; q.stroke(); }
    else if (name === "glasglanz") { c = leinwand(128, 256); q = c.getContext("2d"); const v = q.createLinearGradient(0, 0, 128, 0); [[0, 0.3], [0.05, 0.05], [0.13, 0.02], [0.17, 0.5], [0.25, 0.42], [0.29, 0.05], [0.33, 0.12], [0.36, 0.02], [0.84, 0], [0.92, 0.2], [1, 0.05]].forEach(([k, a]) => v.addColorStop(k, `rgba(255,255,255,${a})`)); q.fillStyle = v; q.fillRect(0, 0, 128, 256); const u = q.createLinearGradient(0, 0, 0, 256); u.addColorStop(0, "rgba(0,0,0,0.15)"); u.addColorStop(0.12, "#000"); u.addColorStop(0.8, "#000"); u.addColorStop(1, "rgba(0,0,0,0.2)"); q.globalCompositeOperation = "destination-in"; q.fillStyle = u; q.fillRect(0, 0, 128, 256); }
    else if (name === "blase") { kreis(q, 64, 64, 56, "rgba(255,226,150,0.35)"); q.strokeStyle = "rgba(255,244,210,0.95)"; q.lineWidth = 9; q.beginPath(); q.arc(64, 64, 52, 0, TAU); q.stroke(); kreis(q, 44, 42, 13, "#fff"); }
    else if (name === "ringvorn" || name === "ringhinten") {
      c = leinwand(256, 104); q = c.getContext("2d"); const vorn = name === "ringvorn", w0 = vorn ? 0 : Math.PI, bogen = (d, f, dy) => { q.beginPath(); q.ellipse(128, 48 + dy, 114, 30, 0, w0, w0 + Math.PI); q.lineWidth = d; q.strokeStyle = f; q.stroke(); }; q.lineCap = "round";
      const v = q.createLinearGradient(12, 0, 244, 0); (vorn ? [[0, "#6d4410"], [0.14, "#c08a2c"], [0.32, "#ffe9a6"], [0.42, "#f3c65a"], [0.68, "#b67c22"], [0.86, "#d9a640"], [1, "#5f390c"]] : [[0, "#5f390c"], [0.5, "#8d6018"], [1, "#4f2f0a"]]).forEach(([k, f]) => v.addColorStop(k, f));
      if (vorn) bogen(34, "rgba(24,10,2,0.8)", 2); bogen(vorn ? 25 : 16, v, 0); if (vorn) { bogen(5, "rgba(255,250,220,0.8)", -7); bogen(5, "rgba(60,30,4,0.55)", 9); }
    }
    else if (name === "rohr") { c = leinwand(8, 64); q = c.getContext("2d"); const v = q.createLinearGradient(0, 0, 0, 64); [[0, "rgba(12,12,14,0)"], [0.07, "rgba(12,12,14,1)"], [0.18, "#2c2d32"], [0.3, "#8b8f98"], [0.37, "#6a6d76"], [0.5, "#2b2c31"], [0.75, "#121215"], [0.88, "#26272c"], [0.93, "rgba(16,16,18,1)"], [1, "rgba(16,16,18,0)"]].forEach(([k, f]) => v.addColorStop(k, f)); q.fillStyle = v; q.fillRect(0, 0, 8, 64); }
    else if (name === "strich") { c = leinwand(16, 128); q = c.getContext("2d"); const v = q.createLinearGradient(0, 0, 0, 128); [[0, 0], [0.55, 0.45], [0.9, 1], [1, 0]].forEach(([k, a]) => v.addColorStop(k, `rgba(255,255,255,${a})`)); q.fillStyle = v; q.fillRect(0, 0, 16, 128); const u = q.createLinearGradient(0, 0, 16, 0); u.addColorStop(0, "rgba(0,0,0,0)"); u.addColorStop(0.5, "#000"); u.addColorStop(1, "rgba(0,0,0,0)"); q.globalCompositeOperation = "destination-in"; q.fillStyle = u; q.fillRect(0, 0, 16, 128); }
    else if (name === "spritzer") { c = leinwand(128, 48); q = c.getContext("2d"); q.strokeStyle = "rgba(255,255,255,0.28)"; q.lineWidth = 9; q.beginPath(); q.ellipse(64, 24, 54, 17, 0, 0, TAU); q.stroke(); q.strokeStyle = "rgba(255,255,255,0.9)"; q.lineWidth = 3; q.stroke(); }
    else if (name === "schatten") { q.fillStyle = kugel(q, 64, 64, 64, "rgba(0,0,0,0.9)", "rgba(0,0,0,0.6)", "rgba(0,0,0,0)"); q.fillRect(0, 0, 128, 128); }
    else if (art === "w") {
      const F = FIGUR[was] || FIGUR.rot; c = leinwand(640, 640 * F.h); q = c.getContext("2d"); const l = 640, hoehe = c.height; q.fillStyle = F.farbe;
      if (F.h < 0.45) { q.beginPath(); q.moveTo(8, hoehe - l * 0.08); q.quadraticCurveTo(l * 0.1, hoehe * 0.25, l * 0.32, hoehe * 0.28); q.lineTo(l * 0.36, hoehe * 0.42); q.lineTo(l * 0.6, hoehe * 0.42); q.quadraticCurveTo(l * 0.95, hoehe * 0.45, l * 0.97, hoehe - l * 0.09); q.closePath(); q.fill(); }
      else { rund(q, 6, l * 0.02, l * 0.86, hoehe - l * 0.09, 40); q.fill(); rund(q, l * 0.5, hoehe * 0.5, l * 0.47, hoehe * 0.5 - l * 0.07, 40); q.fill(); const [sx, sy, sw, sh] = F.scheibe; q.globalCompositeOperation = "destination-out"; q.fillStyle = "#000"; rund(q, (sx - sw / 2) * l, hoehe - (sy + sh / 2) * l, sw * l, sh * l, 14); q.fill(); q.globalCompositeOperation = "source-over"; q.fillStyle = "rgba(20,30,40,0.3)"; q.fill(); }
      for (const [x, y, r] of F.naben) kreis(q, x * l, hoehe - y * l, r * l * 1.06, "#17161a");
    }
    else if (art === "f") { c = leinwand(384, 128); q = c.getContext("2d"); for (let i = 0; i < 3; i += 1) { const x = i * 128 + 64; kreis(q, x, 60, 44, ["#e8b48c", "#e06a4a", "#f2c89c"][i]); q.fillStyle = "#5a3520"; rund(q, x - 46, 12, 92, 34, 20); q.fill(); q.fillRect(x - 30, 104, 60, 24); kreis(q, x + 10, 58, 6, "#111"); kreis(q, x + 32, 58, 6, "#111"); q.strokeStyle = "#111"; q.lineWidth = 6; q.beginPath(); if (i === 0) { q.moveTo(x, 82); q.lineTo(x + 34, 82); } else if (i === 1) q.arc(x + 17, 96, 16, Math.PI * 1.15, Math.PI * 1.85); else q.arc(x + 17, 72, 18, 0.2, Math.PI - 0.2); q.stroke(); if (i === 1) { q.beginPath(); q.moveTo(x, 44); q.lineTo(x + 16, 50); q.moveTo(x + 42, 44); q.lineTo(x + 26, 50); q.stroke(); } } }
    else if (art === "r") {
      c = leinwand(256, 256); q = c.getContext("2d"); const m = 128;
      if (was === "regen") { q.fillStyle = "#1a1a1e"; for (let i = 0; i < 18; i += 1) { q.save(); q.translate(m, m); q.rotate(i * TAU / 18); q.fillRect(-13, -127, 26, 40); q.restore(); } kreis(q, m, m, 114, "#1f1f24"); q.strokeStyle = "#3d8fe0"; }
      else if (was === "spikes") { q.fillStyle = "#e8eef4"; for (let i = 0; i < 16; i += 1) { q.save(); q.translate(m, m); q.rotate(i * TAU / 16); q.beginPath(); q.moveTo(-8, -110); q.lineTo(0, -127); q.lineTo(8, -110); q.fill(); q.restore(); } kreis(q, m, m, 114, "#1f1f24"); q.strokeStyle = "#eef3f8"; }
      else if (was === "alt") { kreis(q, m, m, 122, "#6e675e"); q.strokeStyle = "#57504a"; for (let i = 0; i < 6; i += 1) kreis(q, m + 104 * Math.cos(i * 1.1), m + 104 * Math.sin(i * 1.1), 15, "#a59a8a"); }
      else if (was === "platt") { q.beginPath(); q.ellipse(m, m + 6, 120, 116, 0, 0, TAU); q.fillStyle = "#3a3633"; q.fill(); q.clearRect(0, 224, 256, 40); q.fillStyle = "#3a3633"; q.fillRect(20, 200, 216, 26); q.strokeStyle = "#2a2624"; }
      else { kreis(q, m, m, 126, "#222126"); q.strokeStyle = "#d8362a"; }
      q.lineWidth = 9; q.beginPath(); q.arc(m, m, 92, 0, TAU); q.stroke(); kreis(q, m, m, 72, "#8b8e96"); kreis(q, m, m, 60, "#5d6068"); for (let i = 0; i < 7; i += 1) kreis(q, m + 44 * Math.cos(i * TAU / 7), m + 44 * Math.sin(i * TAU / 7), 10, "#2d2f35");
    }
    else if (name === "mutter") { for (let i = 0; i < 3; i += 1) { q.save(); q.translate(64, 64); q.rotate(i * TAU / 3); q.fillStyle = "#f2f2f4"; rund(q, -13, -60, 26, 56, 10); q.fill(); q.restore(); } kreis(q, 64, 64, 32, "#ffffff"); kreis(q, 64, 64, 18, "#b9bcc4"); }
    else if (name === "gewinde") { kreis(q, 64, 64, 46, "#0b0a0c"); kreis(q, 64, 64, 30, kugel(q, 54, 52, 44, "#c9ccd2", "#7d8087", "#3a3b40")); q.strokeStyle = "rgba(20,20,24,0.55)"; q.lineWidth = 2.5; for (const r of [24, 17, 10]) { q.beginPath(); q.arc(64, 64, r, 0, TAU); q.stroke(); } }
    else if (name === "lampe") { q.fillStyle = kugel(q, 64, 64, 64, "rgba(255,255,255,1)", "rgba(255,255,255,1)", "rgba(255,255,255,0.75)", "rgba(255,255,255,0.12)", "rgba(255,255,255,0)"); q.fillRect(0, 0, 128, 128); }
    else if (name === "nabe") { kreis(q, 64, 64, 60, "#7d7a76"); kreis(q, 64, 64, 50, "#a5a19b"); kreis(q, 64, 64, 22, "#3a3734"); kreis(q, 64, 64, 11, "#d8d4cc"); }
    else if (name === "schrauber") { c = leinwand(256, 160); q = c.getContext("2d"); q.fillStyle = "#c33a2c"; rund(q, 90, 20, 130, 66, 20); q.fill(); q.fillStyle = "#2b2b30"; rund(q, 150, 70, 44, 84, 14); q.fill(); q.fillStyle = "#8b8e96"; rund(q, 10, 34, 90, 38, 8); q.fill(); }
    else if (name === "zapf") { c = leinwand(256, 160); q = c.getContext("2d"); q.fillStyle = "#b99a4a"; rund(q, 90, 30, 130, 50, 16); q.fill(); q.fillStyle = "#8b8e96"; rund(q, 4, 40, 100, 24, 8); q.fill(); q.fillStyle = "#8a6d2c"; rund(q, 130, 70, 80, 60, 20); q.fill(); }
    else if (name === "schwamm") { q.fillStyle = "#f0c650"; rund(q, 8, 28, 112, 72, 24); q.fill(); }
    else if (name === "loescher") { q.fillStyle = "#d2281e"; rund(q, 40, 26, 50, 98, 20); q.fill(); q.fillStyle = "#222"; q.fillRect(54, 4, 22, 24); q.fillRect(4, 10, 54, 12); }
    else if (name === "stutzen") { kreis(q, 64, 64, 60, "#3a3a40"); kreis(q, 64, 64, 48, "#c9ccd2"); kreis(q, 64, 64, 30, "#111013"); }
    else if (name === "deckelzu") { kreis(q, 64, 64, 46, "#8f939b"); kreis(q, 64, 64, 38, "#c4c7ce"); }
    else if (art === "dreck") { q.fillStyle = "#5b4022"; for (let i = 0; i < 9; i += 1) kreis(q, 64 + Math.cos(i * 2.4 + was * 1) * (i * 6), 64 + Math.sin(i * 2.4 + was * 1) * (i * 6), 26 - i * 1.8, "#5b4022"); }
    else if (name === "pfuetze") { c = leinwand(256, 80); q = c.getContext("2d"); q.beginPath(); q.ellipse(128, 40, 124, 36, 0, 0, TAU); q.fillStyle = "#c9862a"; q.fill(); q.beginPath(); q.ellipse(100, 30, 50, 10, 0, 0, TAU); q.fillStyle = "#f0c878"; q.fill(); }
    else if (name === "flamme") { q.fillStyle = kugel(q, 64, 84, 60, "#fff6c8", "#ffb52e", "rgba(240,70,10,0.8)", "rgba(200,30,0,0)"); q.beginPath(); q.moveTo(64, 2); q.quadraticCurveTo(120, 70, 100, 110); q.quadraticCurveTo(64, 134, 28, 110); q.quadraticCurveTo(8, 70, 64, 2); q.fill(); }
    else if (art === "ampel") { c = leinwand(128, 200); q = c.getContext("2d"); q.fillStyle = "#1b1b20"; rund(q, 14, 4, 100, 192, 26); q.fill(); kreis(q, 64, 56, 38, was === "rot" ? "#ff3a26" : "#3a1512"); kreis(q, 64, 144, 38, was === "gruen" ? "#4aff6a" : "#123a1c"); }
    else if (art === "nase" || art === "nasekaputt") { c = leinwand(256, 180); q = c.getContext("2d"); q.fillStyle = art === "nase" ? "#f3efe6" : "#a39c90"; if (art === "nase") { q.beginPath(); q.moveTo(10, 20); q.quadraticCurveTo(200, 24, 246, 84); q.lineTo(120, 92); q.lineTo(10, 110); q.fill(); q.fillStyle = "#c22a22"; q.fillRect(60, 88, 180, 18); } else { q.beginPath(); q.moveTo(10, 20); q.lineTo(90, 30); q.lineTo(110, 70); q.lineTo(180, 40); q.lineTo(190, 110); q.lineTo(80, 90); q.lineTo(10, 110); q.fill(); q.fillStyle = "#8a2a22"; q.save(); q.translate(140, 104); q.rotate(0.4); q.fillRect(-40, -8, 120, 18); q.restore(); } }
    else if (name === "saeule") { c = leinwand(100, 284); q = c.getContext("2d"); q.fillStyle = "#b3261c"; rund(q, 6, 206, 88, 76, 10); q.fill(); rund(q, 12, 2, 76, 24, 10); q.fill(); q.fillStyle = "#b9bcc4"; q.fillRect(12, 24, 8, 184); q.fillRect(80, 24, 8, 184); }
    else if (name === "decke") { c = leinwand(256, 256); q = c.getContext("2d"); kreis(q, 128, 128, 126, "#b8541c"); kreis(q, 128, 128, 104, "#3a1c10"); }
    else if (name === "uhr") { kreis(q, 64, 64, 63, "#2b2622"); kreis(q, 64, 64, 54, "#f4ecd8"); }
    else if (name === "posten") { q.fillStyle = "#f0801e"; rund(q, 40, 40, 48, 60, 12); q.fill(); kreis(q, 64, 24, 20, "#e8b48c"); q.fillStyle = "#333"; q.fillRect(44, 98, 14, 30); q.fillRect(70, 98, 14, 30); q.fillStyle = "#ffd21e"; q.fillRect(88, 10, 36, 26); q.fillRect(86, 10, 4, 60); }
    else if (name === "hand") { kreis(q, 40, 34, 24, "#fff"); q.fillStyle = "#fff"; rund(q, 22, 34, 40, 80, 18); q.fill(); rund(q, 22, 74, 84, 50, 22); q.fill(); }
    else if (art === "fern") { c = leinwand(512, 256); q = c.getContext("2d"); const v = q.createLinearGradient(0, 0, 0, 256), F = [["#f0b45a", "#f7dca0"], ["#2c4478", "#b58aa0"], ["#0c1226", "#26304e"], ["#c46a78", "#f8c8a0"]][Number(was) || 0]; v.addColorStop(0, F[0]); v.addColorStop(1, F[1]); q.fillStyle = v; q.fillRect(0, 0, 512, 256); q.fillStyle = "rgba(60,50,60,0.55)"; q.fillRect(0, 150, 200, 70); q.fillRect(330, 140, 182, 80); q.fillStyle = "rgba(90,90,96,0.9)"; q.fillRect(0, 214, 512, 42); }
    else if (name === "boden") { c = leinwand(256, 256); q = c.getContext("2d"); q.fillStyle = "#6c6663"; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 400; i += 1) { q.fillStyle = i % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)"; q.fillRect((i * 73) % 256, (i * 151) % 256, 3, 2); } }
    else if (name === "bank") { c = leinwand(256, 128); q = c.getContext("2d"); q.fillStyle = "#3d3a3c"; q.fillRect(0, 0, 256, 128); q.fillStyle = "#5c585a"; q.fillRect(0, 0, 256, 8); }
    else { q.fillStyle = "#a88"; rund(q, 10, 10, 108, 108, 20); q.fill(); }
    return c;
  }

  // ---------------------------------------------------------------------------
  // Was sich bewegt
  // ---------------------------------------------------------------------------
  // Teilchen: ein fester Vorrat, das älteste weicht.
  const FUNKE = 1, RAUCH = 2, DAMPF = 3, TROPFEN = 4, SCHAUM = 5, STAUB = 6;
  const TEILE = Array.from({ length: 260 }, () => ({ leben: 0 })); let teilNr = 0;
  function staub(art, x, y, vx, vy, leben, r, o = null) { if (state.stumm) return; const p = TEILE[teilNr]; teilNr = (teilNr + 1) % TEILE.length; p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = p.ganz = leben; p.r = r; p.boden = o?.boden ?? 1e9; p.f = o?.f || null; }
  function funken(x, y, n, l, boden, rueck = 0) { for (let i = 0; i < n; i += 1) { const w = Math.random() * TAU, v = l * (0.4 + 1.3 * Math.random()); staub(FUNKE, x, y, Math.cos(w) * v - rueck, Math.sin(w) * v - l * 0.4, 0.25 + 0.45 * Math.random(), l * (0.006 + 0.008 * Math.random()), { boden }); } }
  function wolke(art, x, y, n, l, r, v = 1) { for (let i = 0; i < n; i += 1) staub(art, x + (Math.random() - 0.5) * r * 1.4, y + (Math.random() - 0.5) * r * 0.5, (Math.random() - 0.5) * l * 0.3 * v, -l * (0.04 + 0.22 * Math.random()) * v, 0.6 + 0.8 * Math.random(), r * (0.6 + 0.7 * Math.random())); }
  function teileTakt(dt) {
    const gr = L.box[0].l * 3.2;
    for (const p of TEILE) { if (p.leben <= 0) continue; p.leben -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.art === FUNKE || p.art === TROPFEN || p.art === SCHAUM) { p.vy += gr * dt; if (p.y > p.boden) { p.y = p.boden; p.vy *= -0.4; p.vx *= 0.6; } } else { p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 0.8 * dt; p.r += p.r * dt * 0.9; } }
  }
  function maleTeile() {
    for (const p of TEILE) {
      if (p.leben <= 0) continue; const k = p.leben / p.ganz;
      if (p.art === FUNKE) { const v = Math.hypot(p.vx, p.vy); bild("weich", p.x, p.y, p.r * 2 + v * 0.035, { h: p.r * 2.4, dreh: Math.atan2(p.vy, p.vx), f: [1, 0.55 + 0.4 * k, 0.2 + 0.4 * k], a: Math.min(1, k * 2), plus: true }); }
      else if (p.art === TROPFEN || p.art === SCHAUM) bild("weich", p.x, p.y, p.r * 2.6, { f: p.f || [0.8, 0.9, 1], a: Math.min(1, k * 2.4), hell: true });
      else { const f = p.art === RAUCH ? [0.3, 0.29, 0.3] : p.art === STAUB ? [0.62, 0.55, 0.47] : [0.92, 0.93, 0.96]; bild("weich", p.x, p.y, p.r * 2.4, { f, a: (p.art === RAUCH ? 0.55 : 0.32) * k * Math.min(1, (1 - k) * 6 + 0.25) }); }
    }
  }
  // Was fliegt: weggezogene Räder, alte Schnauzen, das davongerollte Rad
  let fluege = [], zahlen = [], fort = [], ferne = [], gesehen = 0;
  const wackel = new Map(); const ruettle = (key) => wackel.set(key, state.zeit); const wack = (key, r) => { const t = state.zeit - (wackel.get(key) ?? -9); return t > 0.35 ? 0 : Math.sin(t * 50) * r * (1 - t / 0.35); };
  function wirf(name, x, y, vx, vy, b, o = {}) { if (!state.stumm) fluege.push({ name, x, y, vx, vy, b, dreh: o.dreh || 0, vd: o.vd ?? 8, t: 0, dauer: o.dauer || 1.6, g: o.g ?? 1, boden: o.boden ?? 1e9, prall: o.prall ?? 0.5, rollt: o.rollt || false, spaet: o.spaet || 0, nach: o.nach || null, vorne: o.vorne || 0, ende: o.ende || null }); }
  function fluegeTakt(dt) {
    const gr = L.box[0].l * 3.4; const l = fluege; fluege = [];
    for (const f of l) {
      if (f.spaet > 0) { f.spaet -= dt; fluege.push(f); continue; }
      f.t += dt; f.b *= 1 + f.vorne * dt; f.vy += gr * f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.dreh += f.vd * dt;
      if (f.y > f.boden) { f.y = f.boden; if (Math.abs(f.vy) > gr * 0.05) { f.nach?.(f); staub(STAUB, f.x, f.boden + f.b * 0.45, 0, -10, 0.5, f.b * 0.2); } f.vy *= -f.prall; if (f.rollt) { f.vx = Math.max(f.vx, L.box[0].l * 1.05); f.vd = f.vx / (f.b / 2); } else { f.vx *= 0.7; f.vd *= 0.7; } }
      if (f.t < f.dauer && f.x < L.W + f.b * 0.7 && f.x > -f.b * 2) fluege.push(f); else f.ende?.(f);
    }
  }
  function zahl(text, x, y, gr, farbe, dauer = 1.2, spaet = 0) { if (!state.stumm) zahlen.push({ text, x, y, gr, farbe, t0: state.zeit + spaet, dauer }); }
  function maleZahlen() {
    zahlen = zahlen.filter((z) => state.zeit - z.t0 < z.dauer);
    for (const z of zahlen) { const t = (state.zeit - z.t0) / z.dauer; if (t < 0) continue; const s = t < 0.12 ? 0.5 + 0.62 * raus(t / 0.12) : t < 0.2 ? 1.12 - 0.12 * (t - 0.12) / 0.08 : 1; schrift(z.text, z.x, z.y - z.gr * 0.9 * raus(t), z.gr * s, z.farbe, { a: t > 0.75 ? (1 - t) * 4 : 1, sx: 1 }); }
  }

  // Der Funk: ein Satz oben im Bild
  // leise: nur, wenn gerade nichts Wichtigeres gesagt wird
  function sagen(text, dauer = 2.8, leise = false, platz = null) { if (state.stumm || state.demo || (leise && state.ansage)) return; state.ansage = { text, t0: state.zeit, dauer, platz }; ton("boxenstopp.funk", { laut: 0.5 }, 300); }
  const SORTE = ["r-slick", "r-regen", "r-spikes"], WETTER_SATZ = ["Es trocknet ab in", "Regen in", "Schnee in"];
  const radName = (r) => (r.gut ? SORTE[r.art] : r.platt ? "r-platt" : "r-alt");

  // ---------------------------------------------------------------------------
  // Ein Wagen
  // ---------------------------------------------------------------------------
  // o: dreh (nicken), roll (Drehung der Räder), miene, platz (steht er in einer
  // Box?), ohneFahrer, sx (1 bis −1: Er dreht sich um seine Achse)
  const GAESTE = ["kuh", "leichen", "gelb", "glace", "tuerkis"];
  // Ein Rad: Das Bild lässt rundum ein Zehntel Rand für Stollen und Spikes.
  const maleRad = (name, x, y, r, o = LEER) => bild(name, x, y, r * 2.2, o);
  function maleKopf(typ, x, y, h, miene, dreh, sx = 1) { const T = bildVon(`f-${typ}`); maleBild(T, x, y, h * T.w / T.h / 3, { h, ay: 1, u: [miene / 3, 0, (miene + 1) / 3, 1], dreh, sx }); }
  // Ein kalter Reifen ist auch am Wagen so matt und blau wie in der kalten Decke,
  // und kalter Dunst sinkt von ihm herab (nebenbei).
  const KALT = [0.52, 0.59, 0.74], SCHLAMM = [1.16, 1.2, 1.2];
  function maleWagen(q, x, u, l, o = LEER) {
    const m = o.sx ?? 1, teil = m === 1 ? bild : (n, a, b, b1, o1 = LEER) => bild(n, a, b, b1, { ...o1, sx: (o1.sx ?? 1) * m });
    const F = FIGUR[q.typ], w = o.dreh || 0, c = Math.cos(w), s = Math.sin(w), hx = x + l / 2, hu = u + (o.dy || 0), p = o.platz ?? -1;
    const pt = (ux, uy) => { const dx = (ux - 0.5) * l * m, dy = -uy * l; return [hx + dx * c - dy * s, hu + dx * s + dy * c]; };
    bild("schatten", hx - l * 0.01, u + l * 0.006, l * 1.12 * Math.max(0.5, Math.abs(m)), { h: l * 0.13, a: 0.75 }); if (state.nass > 0.04) maleSpiegel(q, F, x, u, l, 0.34 * state.nass, m);
    // Hinter der Karosserie: der Innenraum, die Mitfahrer, der Fahrer
    if (F.innen) { const [x0, y0, x1, y1] = F.innen, [a, b] = pt((x0 + x1) / 2, (y0 + y1) / 2); teil("weiss", a, b, (x1 - x0) * l, { h: (y1 - y0) * l, dreh: w, f: [0.17, 0.15, 0.15] }); }
    if (F.gast) for (const [wer, gx, gy, gh] of F.gast) { const [a, b] = pt(gx, gy); maleKopf(wer === "?" ? GAESTE[(q.nr || 0) % GAESTE.length] : wer, a, b, gh * l, o.miene === 2 ? 2 : 0, w, m); }
    const [fx, fy, fh] = F.fahrer; if (!o.ohneFahrer) { const [a, b] = pt(fx, fy); maleKopf(q.typ, a, b + (o.wipp || 0) * l, fh * l, o.miene || 0, w + (o.kopf || 0), m); }
    { const [a, b] = pt(F.x0 + F.b / 2, F.u); teil(`w-${q.typ}`, a, b, F.b * l, { ay: 1, dreh: w }); }
    // Räder, jedes mit seinem Schatten am Boden
    for (let i = 0; i < F.naben.length; i += 1) if (q.rad[i].da) bild("schatten", hx + (F.naben[i][0] - 0.5) * l * m, u, F.naben[i][2] * l * 1.8, { h: F.naben[i][2] * l * 0.34, a: 0.95 });
    for (let i = 0; i < F.naben.length; i += 1) {
      const [nx, ny, nr] = F.naben[i], r = q.rad[i], [a, b] = pt(nx, ny), rr = nr * l;
      if (!r.da) { if (o.ohneNaben) continue; teil("nabe", a, b, rr * 1.3, { ax: 0.62, ay: 0.52 }); if (q.brennt[i]) maleFeuer(a, b, rr, q.brennt[i]); continue; }
      const lose = !r.mutter, st = lose ? wack(`rad${p}${i}`, 2) : 0, ry = b + (lose ? rr * 0.05 : 0), rx = a + (lose ? rr * 0.06 : 0) + st + (r.dreht ? (Math.random() - 0.5) * rr * 0.03 : 0), dr = (o.roll || 0) * (0.152 / nr) + (lose ? 0.12 : 0) + i * 1.3;
      maleRad(radName(r), rx, ry, rr, { dreh: r.platt ? 0.1 * Math.sin(i * 5) : dr, schief: lose ? 0.06 : 0, sx: m, f: r.gut && !r.warm ? KALT : undefined });
      teil("gewinde", rx, ry, rr * 0.42);
      if (r.dreht) { const t = r.dreht / K.KLACK, z = r.mutter ? t : 1 - t; bild("mutter", rx + z * rr * 0.12, ry - z * rr * 0.12, rr * (0.52 + 0.1 * z), { dreh: state.zeit * (r.mutter ? -34 : 34) }); }
      else if (!lose) teil("mutter", rx, ry, rr * 0.52, { dreh: dr });
      if (q.brennt[i]) maleFeuer(a, b, rr, q.brennt[i]);
    }
    // Tankstutzen: offen, solange er etwas braucht
    { const [a, b] = pt(F.tank[0], F.tank[1]), braucht = q.soll && q.stand < q.soll - K.KNAPP; if (TYPTANK(q)) { if (braucht || q.tankt) teil("stutzen", a, b, l * 0.105, { dreh: w, ay: 0.295 }); else teil("deckelzu", a, b, l * 0.075, { dreh: w }); } }
    // Dreck
    { const [sx, sy, sw, sh] = F.scheibe; for (let i = 0; i < 4; i += 1) { const d = q.dreck[i]; if (!d) continue; const [a, b] = pt(sx + FLECK[i][0] * sw, sy - FLECK[i][1] * sh); const br = l * (d > 1 ? 0.14 : 0.112); bild("weich", a, b + br * 0.05, br * 1.5, { f: [0.05, 0.03, 0.02], a: 0.55 }); teil(`dreck-${i}`, a, b, br, { dreh: w + i, f: SCHLAMM }); } }
    if (F.nase && q.nase !== 2) { const [a, b] = pt(F.nase[0], F.nase[1]); if (q.nase) teil(`nasekaputt-${q.typ}`, a, b, l * 0.2, { dreh: w + 0.16 + 0.03 * Math.sin(state.zeit * 9), ax: 0.02 }); else teil(`nase-${q.typ}`, a, b, l * 0.195, { dreh: w, ax: 0.06 }); }
    if (q.lache) bild("pfuetze", hx, u + l * 0.014, l * (0.24 + 0.12 * q.lache), { h: l * (0.05 + 0.018 * q.lache), a: 0.95 });
    return pt;
  }
  // Auf nassem Asphalt steht jeder Wagen auf seinem Spiegelbild.
  function maleSpiegel(q, F, x, u, l, a, m = 1) {
    const n = 0.0035, k = 0.8, hx = x + l / 2; bild(`w-${q.typ}`, hx + (F.x0 + F.b / 2 - 0.5) * l * m, u + F.u * l * k, F.b * l, { ay: 1, sx: m, sy: -k, a, nass: n });
    for (let i = 0; i < F.naben.length; i += 1) if (q.rad[i].da) { const [nx, ny, nr] = F.naben[i]; maleRad(radName(q.rad[i]), hx + (nx - 0.5) * l * m, u + ny * l * k, nr * l, { sx: m, sy: -k, a: a * 1.25, nass: n }); }
  }
  const TYPTANK = (q) => kern.TYP[q.typ].tank;
  function maleFeuer(x, y, r, n) { for (let k = 0; k < 3; k += 1) { const t = state.zeit * 9 + k * 2.1, h = r * (0.9 + 0.35 * n) * (0.85 + 0.2 * Math.sin(t * 1.7)); bild("flamme", x + (k - 1) * r * 0.42, y + r * 0.35, r * 0.9, { h, ay: 0.95, dreh: 0.12 * Math.sin(t), hell: true, a: 0.95 }); } bild("weich", x, y - r * 0.3, r * 3.4, { f: [1, 0.45, 0.1], a: 0.35 + 0.08 * Math.sin(state.zeit * 23), plus: true }); }

  // Wie gut gelaunt er ist: 0 ruhig, 1 ungeduldig, 2 jubelt
  const laune = (q) => q.rest / q.max;
  const einfahrt = (t) => { const k = clamp(t, 0, 1); return 1 - (1 - k) ** 2.6; };
  function maleBox(S, p) {
    const B = L.box[p], q = S.platz[p], jetzt = S.tick + state.rest, l = B.l;
    // Säule mit Glas, Ampel, Uhr
    const G = B.glas, da = q && kern.steht(S, q);
    const umgefahren = fort.find((f) => f.platz === p && f.was === "blind" && state.zeit - f.t0 > STOSS);
    if (umgefahren) { const t = state.zeit - umgefahren.t0 - STOSS; bild("pfuetze", G.mx, B.u + l * 0.012, G.w * (1 + 2.2 * raus(t / 0.8)), { h: G.w * 0.5, a: 0.95 }); bild("saeule", G.mx, G.u, G.w, { h: G.h, ay: 1, dreh: 0.46 * raus(t / 0.22) + 0.05 * Math.sin(t * 22) * Math.exp(-t * 5) }); }
    else { // Das Glas liegt im Bild der Säule bei 0,216–0,783 der Breite und 0,09–0,717 der Höhe
      const x = G.x + G.w * 0.216, w = G.w * 0.567, mx = x + w / 2, y1 = G.y + G.h * 0.09, y0 = G.y + G.h * 0.717, h = y0 - y1, satt = q && !q.soll, soll = satt ? K.GLAS * 0.84 : q ? q.soll : 0, stand = satt ? soll : q ? q.stand : 0, voll = q && Math.abs(stand - soll) <= K.KNAPP, zr = q ? y0 - h * soll / K.GLAS : 0, ring = { ay: 48 / 104 }, rb = w * 1.28;
      bild("schatten", G.mx, G.u, G.w * 1.5, { h: G.w * 0.4, a: 0.6 }); flaeche(x, y1, w, h, [0.2, 0.21, 0.23], 0.62); if (zr) bild("ringhinten", mx, zr, rb, ring);
      if (zr && stand > 0) {
        // Der Saft: rund schattiert, oben gewölbt; beim Tanken steigen Blasen, und er schwappt
        const k = Math.min(1, stand / K.GLAS), ys = y0 - h * k, bh = Math.min(w * 0.26, h * k * 2), kipp = (q.tankt ? 0.035 : 0) * Math.sin(state.zeit * 11 + p);
        bild("saft", x, ys, w, { h: y0 - ys, ax: 0, ay: 0, hell: true, a: 0.96, u: [0, 0, 1, Math.max(0.15, k)] }); bild("saftspiegel", mx, ys, w * 0.99, { h: bh, dreh: kipp, hell: true });
        if (q.tankt) for (let i = 0; i < 9; i += 1) { const t = (state.zeit * (0.75 + (i % 4) * 0.17) + i * 0.618) % 1, r = w * (0.045 + 0.02 * (i % 3)); bild("blase", mx + Math.sin(i * 4.1) * w * 0.34 + Math.sin(state.zeit * 6 + i * 2) * w * 0.03, lerp(y0 - r, ys + bh * 0.2, t), r * 2 * (0.7 + 0.5 * t), { hell: true, a: 0.85 * Math.min(1, t * 6, (1 - t) * 8) }); }
      }
      bild("glasglanz", x, y1, w, { h, ax: 0, ay: 0, hell: true, a: 0.8 }); bild("saeule", G.x, G.y, G.w, { h: G.h, ax: 0, ay: 0 });
      // So viel will er: der Messingring um das Glas. Stimmt es, glänzt er – auch
      // bei einem, der kein Benzin braucht: Neben ihm steht ein volles Glas.
      if (zr) { bild("ringvorn", mx, zr, rb, ring); if (voll) bild("ringvorn", mx, zr, rb, { ...ring, plus: true, a: 0.45, hell: true }); }
    }
    const A = B.ampel, los = fort.find((f) => f.platz === p && state.zeit - f.t0 < 0.9), an = los || q, ab = A.h * 0.559, ax = A.mx - ab * 0.5 + wack(`ampel${p}`, 3); bild("ampel", ax, A.y, ab, { h: A.h, ax: 0, ay: 0 });
    if (an) { const x = ax + ab * 0.335, y = A.y + A.h * (los ? 0.61 : 0.247), f = los ? [0.25, 1, 0.35] : [1, 0.2, 0.1]; bild("lampe", x, y, ab * 0.44, { f, hell: true, a: 0.92 }); bild("lampe", x - ab * 0.03, y - ab * 0.04, ab * 0.2, { f: [1, 0.9, 0.8], plus: true, a: 0.5 }); bild("weich", x, y, ab * 1.5, { plus: true, f, a: 0.32 }); }
    if (!q) return;
    const F = FIGUR[q.typ], t = (jetzt - q.da) / K.EINFAHRT, k = einfahrt(t), weit = L.hoch || !p ? 1.25 : (B.x + l * 1.1) / l, weg = -weit * (1 - k) * l, spur = L.hoch || !p ? 0 : -L.spur * weich(-weg / l / 0.9), x = B.x + weg, roll = weg / (0.152 * l);
    let dreh = 0, dy = 0; if (t < 1) dreh = 0.03 * Math.sin(Math.min(1, t) * Math.PI) * (t > 0.45 ? 1 : 0.4); else if (t < 1.7) dreh = -0.018 * Math.sin((t - 1) / 0.7 * Math.PI) * (1.7 - t);
    const r = laune(q), wild = da && r < 0.25, S0 = state.zeit * (wild ? 26 : 9); if (da && r < 0.5) dy += Math.abs(Math.sin(S0)) * l * (wild ? 0.006 : 0.002) * -1;
    const verliert = state.endet && S.verlierer === p, kaputt = verliert ? state.zeit - state.endet - TRITT : -1; let qq = q; if (kaputt > 0) { qq = { ...q, rad: q.rad.map((r1) => ({ ...r1, da: false })), nase: 2, lache: 0 }; const k = Math.min(1, kaputt / 0.16); dy = F.u * l * 0.92 * k * k - Math.max(0, Math.sin((kaputt - 0.16) / 0.2 * Math.PI)) * (kaputt < 0.36 ? l * 0.02 : 0); dreh = 0.035 * k; }
    maleWagen(qq, x, B.u + spur, l, { platz: p, dreh, dy, roll, miene: r < 0.5 ? 1 : 0, wipp: da ? Math.sin(state.zeit * 2.4 + p) * 0.002 : 0, ohneFahrer: verliert, ohneNaben: kaputt > 0, kopf: wild ? Math.sin(S0) * 0.09 : 0 });
    if (t < 0.75 && t > 0.3 && !state.stumm && Math.random() < 0.5) wolke(RAUCH, x + F.naben[0][0] * l, B.u, 1, l * 0.5, l * 0.03);
    // Die Uhr: So lange wartet er noch
    if (t > 0.8 && !verliert) maleUhr(B.uhr.x, B.uhr.y, B.uhr.r * (t < 1.1 ? weich((t - 0.8) / 0.3) : 1), clamp(r, 0, 1));
    if (!da) return;
    // Werkzeug, das gerade arbeitet
    q.rad.forEach((R1, i) => { if (!R1.dreht) return; const [a, b] = ort(p, F.naben[i]), rr = F.naben[i][2] * l, z = () => (Math.random() - 0.5) * rr * 0.05; bild("schrauber", a + z(), b + z(), rr * 1.9, { ax: 0.03, ay: 0.19, dreh: -0.5 }); if (Math.random() < 0.6) funken(a, b, 1, l * 0.35, B.u); });
    if (q.tankt) { const [a, b] = ort(p, F.tank); bild("zapf", a, b, l * 0.25, { ax: 0.03, ay: 0.05, dreh: -0.75 }); schlauch(a + l * 0.335, b + l * 0.02, G.x + G.w * 0.16, G.y + G.h * 0.87, Math.max(4.5, l * 0.024), B.u - l * 0.004); }
    const W = wischer[p]; if (W && state.zeit - W.t < 0.32) { const [a, b] = W.wo(); bild(W.feuer ? "loescher" : "schwamm", a + (W.feuer ? l * 0.07 : Math.sin(state.zeit * 40) * l * 0.01), b - (W.feuer ? l * 0.02 : 0), l * (W.feuer ? 0.16 : 0.13), { a: 1 }); }
  }
  let wischer = [null, null];
  // Der Schlauch: ein Bogen von der Pistole über den Boden zur Säule, rund mit Glanzlicht
  function schlauch(x0, y0, x1, y1, d, boden) {
    const w = Math.hypot(x1 - x0, y1 - y0), n = 22, z = Math.sin(state.zeit * 13) * d * 0.25, ax = x0 + w * 0.3, ay = y0 + w * 0.2, bx = x1 - w * 0.42, by = Math.min(boden + d * 3, Math.max(y0, y1) + w * 0.5) + z, P = [];
    for (let i = 0; i <= n; i += 1) { const t = i / n, s = 1 - t; P.push([s * s * s * x0 + 3 * s * s * t * ax + 3 * s * t * t * bx + t * t * t * x1, Math.min(boden, s * s * s * y0 + 3 * s * s * t * ay + 3 * s * t * t * by + t * t * t * y1)]); }
    const U = P.reduce((A, C) => (C[1] > A[1] ? C : A)); bild("schatten", U[0], boden + d * 0.35, w * 0.8, { h: d * 1.8, a: 0.7 });
    for (let i = 0; i < n; i += 1) { const A = P[i], C = P[i + 1], l = Math.hypot(C[0] - A[0], C[1] - A[1]); bild("rohr", (A[0] + C[0]) / 2, (A[1] + C[1]) / 2, l + d * 0.22, { h: d, dreh: Math.atan2(C[1] - A[1], C[0] - A[0]), u: [0.3, 0, 0.7, 1] }); }
    bild("mutter", x1, y1, d * 1.7);
  }
  function maleUhr(x, y, r, k) {
    bild("uhr", x, y, r * 2.3, { ay: 0.625 }); const n = Math.min(40, Math.max(1, Math.round(40 * k))); if (k <= 0) return;
    // Der Rest als Tortenstück: gemalt in eine kleine Textur je 1/40
    const key = `uhr${n}`; let T = schriften.get(key); if (!T) { const c = leinwand(96, 96), q = c.getContext("2d"); q.beginPath(); q.moveTo(48, 48); q.arc(48, 48, 46, -Math.PI / 2, -Math.PI / 2 + TAU * n / 40); q.closePath(); q.fillStyle = "#a5281f"; q.fill(); T = textur(c); schriften.set(key, T); }
    maleBild(T, x, y, r * 1.6, { a: 0.88 }); const w = -Math.PI / 2 + TAU * k; linie(x, y, x + Math.cos(w) * r * 0.72, y + Math.sin(w) * r * 0.72, r * 0.09, [0.12, 0.1, 0.1]);
  }

  // Wer hinausfährt. Quer fährt die linke Box auf der hinteren Spur an der
  // rechten vorbei. Fehlt etwas, kommt er nicht weit (malePech).
  function maleFort(p) {
    fort = fort.filter((f) => f.was || state.zeit - f.t0 < 2.4);
    for (const f of fort) {
      if (f.platz !== p) continue; if (f.was) { malePech(f); continue; }
      const t = state.zeit - f.t0, B = L.box[f.platz], l = B.l, an = Math.max(0, t - 0.1), weg = l * 2.4 * an * an, x = B.x + weg, spur = L.hoch || p ? 0 : -L.spur * weich(weg / l / 0.8), F = FIGUR[f.q.typ];
      if (x > L.W + l * 0.1) continue; const dreh = -0.035 * weich(t / 0.12) * (1 - weich((t - 0.3) / 0.4));
      if (t < 0.5 && Math.random() < 0.8) wolke(DAMPF, x + F.naben[0][0] * l - l * 0.05, B.u + spur - l * 0.02, 1, l, l * 0.05);
      maleWagen(f.q, x, B.u + spur, l, { dreh, roll: weg / (0.152 * l) + (t < 0.35 ? t * 40 : 14), miene: 2, wipp: -Math.abs(Math.sin(t * 16)) * 0.012 });
    }
  }
  /*
   * Schickt man einen los, dem etwas fehlt, ist das Rennen vorbei. Er fährt an
   * und kommt nicht weit – alles geschieht gleich vor der Box, damit man sieht,
   * woran es lag:
   *   rad, nabe      jedes lose Rad fällt ab, er schleift auf der Nabe
   *   platzt         jeder alte Reifen knallt
   *   rutscht, kalt  er dreht sich um sich selbst
   *   leer           er ruckelt und steht; der Fahrer steigt aus und schiebt
   *   nase           die Schnauze fällt ab, er pflügt den Asphalt
   *   blind          erst rückwärts, dann vorwärts in die Zapfsäule
   *   feuer, lache   er brennt lichterloh, der Fahrer rennt
   */
  const WEIT = { rad: 0.3, nabe: 0.26, platzt: 0.3, rutscht: 0.24, kalt: 0.24, leer: 0.2, nase: 0.24, feuer: 0.22, lache: 0.24 }, HALT = 1.1, STOSS = 0.98;
  function pechWagen(platz, q, was, i, t0) {
    const Q = kopie(q), l = Q.rad.map((_, k) => k); return { platz, q: Q, t0, was, i, tz: 0, kipp: 0, tief: 0, schon: new Set(), lose: l.filter((k) => Q.rad[k].da && !Q.rad[k].mutter), alt: was === "platzt" ? l.filter((k) => Q.rad[k].da && !Q.rad[k].gut) : [], lache: Q.lache };
  }
  // Ein Fahrer zu Fuss
  function maleFahrer(typ, x, u, y, h, o = LEER) { bild("schatten", x, u + h * 0.01, h * 0.6, { h: h * 0.09, a: 0.5 }); bild(`g-${typ}`, x, y, h * (typ === "seifenkiste" ? 0.85 : 0.68), { h, ay: 1, ...o }); }
  function malePech(f) {
    const t = state.zeit - f.t0, B = L.box[f.platz], l = B.l, u = B.u, q = f.q, F = FIGUR[q.typ], { was } = f, einmal = (k, ab) => t > ab && !f.schon.has(k) && Boolean(f.schon.add(k)), dt = clamp(t - f.tz, 0, 0.1); f.tz = t;
    const vorn = F.nase && q.nase !== 2 ? 1.02 : F.nase ? 0.85 : 0.985; let weg = 0;
    if (was === "blind") { const an = (B.glas.x + B.glas.w * 0.42 - B.x) / l - vorn, zu = clamp((t - 0.6) / (STOSS - 0.6), 0, 1); f.an ??= an; weg = t < 0.6 ? -0.24 * weich((t - 0.08) / 0.5) : lerp(-0.24, f.an, zu * zu); if (t > STOSS) weg -= 0.035 * raus((t - STOSS) / 0.2); }
    else weg = WEIT[was] * weich((t - 0.08) / (HALT - 0.08));
    if (was === "leer" && t > 1.55) weg += 0.07 * (t - 1.55);
    const faehrt = t < HALT && t > 0.1, spur = L.hoch || f.platz || was === "blind" ? 0 : -L.spur * weich(weg / 0.8), x = B.x + weg * l, r = (i) => q.rad[i], amRad = (i) => x + F.naben[i][0] * l;
    // Räder: Was lose ist, fällt ab; das erste überholt ihn und rollt auf die Strecke
    f.lose.forEach((i, k) => {
      if (!r(i).da || !einmal(`lose${i}`, 0.4 + 0.22 * k)) return; const N = F.naben[i]; r(i).da = false;
      wirf(radName(q.rad[i]), amRad(i), u - N[1] * l, l * (k ? 0.45 : 1.15), -l * (k ? 1.1 : 1.55), N[2] * 2 * l, { boden: L.bank.y - N[2] * l * 1.1, prall: 0.74, rollt: !k, dauer: 6, vd: 14, vorne: 0.2, nach: () => ton("boxenstopp.rad", { laut: 0.6 }, 60), ende: k ? null : ferneRad }); ton("boxenstopp.scheppern", { laut: 0.7 }, 0); zittern([20, 30, 40]);
    });
    f.alt.forEach((i, k) => { if (!einmal(`alt${i}`, 0.4 + 0.2 * k)) return; r(i).platt = true; ton("boxenstopp.platzt", { laut: 0.8 }, 0); zittern([30, 20, 30]); wolke(RAUCH, amRad(i), u, 8, l, l * 0.08); for (let n = 0; n < 6; n += 1) wirf("gummi", amRad(i), u - l * 0.1, (Math.random() - 0.3) * l * 2, -l * (0.6 + Math.random()), l * 0.07, { boden: u, vd: 12, dauer: 5 }); });
    if (was === "nabe" && einmal("fall", 0.16)) { ton("boxenstopp.scheppern", { laut: 0.7 }, 0); zittern([20, 30, 40]); }
    if (was === "nase") {
      if (einmal("nase", 0.38)) { if (q.nase === 1) wirf(`nasekaputt-${q.typ}`, x + F.nase[0] * l + l * 0.08, u - F.nase[1] * l, l * 0.7, -l * 1.1, l * 0.2, { boden: u - l * 0.03, vd: 9, dauer: 6, prall: 0.4 }); q.nase = 2; ton("boxenstopp.scheppern", { laut: 0.7 }, 0); zittern([20, 30, 40]); }
      if (t > 0.4 && faehrt) { funken(x + F.nase[0] * l, u + spur - 2, 3, l * 0.8, u + spur + 3, l * 0.6); if (Math.random() < 0.5) wolke(STAUB, x + F.nase[0] * l, u, 1, l, l * 0.06); }
    }
    // Schief, wo ein Rad fehlt; tiefer, wo eines platt ist
    let kipp = 0, tief = 0; const n = F.naben.length, ohne = q.rad.filter((R1) => !R1.da).length;
    if (ohne === n) { kipp = 0.015; tief = F.u * 0.92; } else if (ohne) { kipp = clamp(q.rad.reduce((a, R1, i) => a + (R1.da ? 0 : F.naben[i][0] - 0.5), 0) / ohne * 0.22, -0.07, 0.07); tief = 0.02; }
    if (was === "nase" && t > 0.38) { kipp += 0.045; tief += 0.01; } if (was === "platzt" && f.schon.size) { kipp += q.rad.reduce((a, R1, i) => a + (R1.platt ? F.naben[i][0] - 0.5 : 0), 0) * 0.06; tief += 0.012; }
    if (was !== "nabe" || t > 0.12) { const k = 1 - Math.exp(-dt * 22); f.kipp = lerp(f.kipp, kipp, k); f.tief = lerp(f.tief, tief, k); }
    if (faehrt && ohne) q.rad.forEach((R1, i) => { if (!R1.da && Math.random() < 0.85) funken(amRad(i), u + spur - 2, 2, l * 0.7, u + spur + 3, l * 0.5); });
    let dreh = f.kipp - (was === "blind" ? 0 : 0.035 * weich(t / 0.12) * (1 - weich((t - 0.3) / 0.4))) + (faehrt && ohne ? 0.012 * Math.sin(t * 31) : 0), sx = 1, dy = f.tief * l, zuFuss = false;
    if (t < 0.5 && Math.random() < 0.8) wolke(DAMPF, x + F.naben[0][0] * l - l * 0.05, u + spur - l * 0.02, 1, l, l * 0.05);
    if (was === "rutscht" || was === "kalt") { const k = raus((t - 0.25) / 1.25), c = Math.cos(k * TAU * 2); sx = Math.abs(c) < 0.12 ? (c < 0 ? -0.12 : 0.12) : c; dreh += 0.03 * Math.sin(t * 13) * (1 - k); if (t < 1.4 && t > 0.2) for (const N of F.naben) if (Math.random() < 0.55) { const rx = x + l / 2 + (N[0] - 0.5) * l * sx; wolke(state.schnee > 0.5 ? DAMPF : STAUB, rx, u + spur, 1, l, l * 0.06); if (state.nass > 0.5) for (let j = 0; j < 3; j += 1) staub(TROPFEN, rx, u + spur, (Math.random() - 0.5) * l * 2, -l * (0.3 + 0.7 * Math.random()), 0.5, l * 0.008, { boden: u + 4 }); } }
    if (was === "leer") { if (t > 0.3 && t < 1.05) { dreh += 0.022 * Math.sin(t * 42); dy -= Math.abs(Math.sin(t * 21)) * l * 0.008; } for (const [k, ab] of [0.32, 0.56, 0.82].entries()) if (einmal(`puff${k}`, ab)) { wolke(RAUCH, x + l * 0.02, u - l * 0.13, 4, l, l * 0.05); ton("boxenstopp.platzt", { laut: 0.25 - 0.05 * k, hoehe: 1.5 - 0.2 * k }, 0); } zuFuss = t > 1.05; }
    const brennt = was === "feuer" || was === "lache"; let glut = 0;
    if (brennt) { glut = weich((t - 0.3) / 0.6); q.brennt = q.brennt.map((v, i) => (r(i).da || v ? Math.max(v, Math.round(3 * weich((t - 0.25 - 0.12 * Math.abs(i - f.i)) / 0.35))) : 0)); zuFuss = t > 0.85; if (einmal("feuer", 0.25)) { ton("boxenstopp.wisch", { laut: 0.9, hoehe: 0.6, zisch: true }, 0); zittern([20, 20, 60]); } if (Math.random() < 0.5 * glut) staub(RAUCH, x + l * (0.2 + 0.6 * Math.random()), u - l * 0.3, (Math.random() - 0.5) * 30, -l * 0.5, 1.4, l * 0.09); }
    if (was === "blind" && einmal("stoss", STOSS)) {
      const G = B.glas; ton("boxenstopp.scheppern", { laut: 1 }, 0); ton("boxenstopp.ende", { laut: 0.5 }, 0); zittern([50, 30, 60]); ruettle(`ampel${f.platz}`); funken(x + vorn * l, u - l * 0.14, 16, l, u); wolke(STAUB, x + vorn * l, u, 8, l, l * 0.08);
      for (let k = 0; k < 26; k += 1) staub(TROPFEN, G.mx, G.y + G.h * (0.2 + 0.5 * Math.random()), (Math.random() - 0.5) * l * 1.6, -l * 0.9 * Math.random(), 0.8, l * 0.012, { boden: u + 2, f: [0.95, 0.65, 0.25] }); if (F.nase && q.nase !== 2) { wirf(`nase${q.nase ? "kaputt" : ""}-${q.typ}`, x + l * 0.93, u - F.nase[1] * l, -l * 0.5, -l * 1.4, l * 0.2, { boden: u - l * 0.03, vd: -9, dauer: 6, prall: 0.4 }); q.nase = 2; }
    }
    if (was === "blind" && t > STOSS) dreh += 0.05 * Math.exp(-(t - STOSS) * 6) * Math.cos((t - STOSS) * 24);
    // Die Pfütze bleibt liegen und brennt, er selbst fährt aus ihr heraus
    if (f.lache) { q.lache = 0; bild("pfuetze", B.x + l / 2, u + l * 0.014, l * (0.24 + 0.12 * f.lache), { h: l * (0.05 + 0.018 * f.lache), a: 0.95 }); }
    const roll = weg / 0.152 + (was === "blind" ? 0 : t < 0.35 ? t * 40 : 14), pt = maleWagen(q, x, u + spur, l, { dreh, dy, roll, sx, miene: 1, kopf: t > HALT ? 0.07 * Math.sin(t * 11) : 0, ohneFahrer: zuFuss });
    if (glut) for (const [a, b, k] of [[0.3, 0.2, 0], [0.5, 0.26, 1], [0.68, 0.2, 2]]) { const g = clamp(glut * 1.6 - k * 0.25, 0, 1); if (g > 0.05) { const [fx, fy] = pt(a, b); maleFeuer(fx, fy, l * 0.13 * g, 3 * g); } }
    if (was === "lache") for (let k = 0; k < 5; k += 1) { const g = weich((t - 0.2 - 0.06 * k) / 0.3); if (g > 0.05) maleFeuer(B.x + l * (0.5 + (k % 2 ? -1 : 1) * 0.07 * Math.ceil(k / 2)), u + l * 0.02, l * 0.055 * g, 2 * g); }
    // Zu Fuss: erst der Sprung vom Sitz, dann schieben oder rennen
    if (zuFuss) {
      const ab = t - (brennt ? 0.85 : 1.05), k = clamp(ab / 0.4, 0, 1), [sx0, sy0] = pt(F.fahrer[0], F.fahrer[1]), h = l * (brennt ? 0.44 : 0.62 - 0.1 * (1 - k)), ziel = brennt ? x + l * 0.62 : x - l * 0.075, lauft = Math.max(0, ab - 0.4), schritt = k < 1 ? 0 : Math.abs(Math.sin(t * (brennt ? 17 : 13))) * l * 0.02;
      maleFahrer(q.typ, lerp(sx0, ziel, k) + (brennt ? lauft * l * 0.75 : 0), u + spur, lerp(sy0, u + spur, k) - Math.sin(k * Math.PI) * l * 0.28 - schritt, h, { dreh: k < 1 ? (brennt ? 1 : -1) * k * TAU : brennt ? 0.12 + 0.08 * Math.sin(t * 17) : 0.16 });
      if (brennt && Math.random() < 0.5) staub(RAUCH, lerp(sx0, ziel, k) + lauft * l * 0.75, u + spur - h * 0.5, -l * 0.2, -l * 0.25, 0.7, l * 0.05);
    }
  }

  // --- Hinten auf der Strecke ------------------------------------------------
  /*
   * Die Gegengerade: Wer rechts hinausfährt, kommt dort von rechts nach links
   * wieder vorbei. Dort sieht man, wer als Nächstes kommt, dorthin rollt ein
   * verlorenes Rad, und dort steht der Streckenposten.
   *   SZENEN  die Randszenen: alle paar Wagen eine, ohne Wirkung aufs Spiel
   */
  const SZENEN = ["huhn", "reporterin", "eismann", "schlaf", "hochzeit"], SZENE_DAUER = { huhn: 11, reporterin: 7.5, eismann: 12, schlaf: 15, hochzeit: 6.5 };
  let posten = { art: "", t0: -99 };
  function ferneRad() { ferne.push({ was: "rad", t0: state.zeit, dauer: 1.6 }); }
  function szeneAn(was, spaet = 2) { ferne.push({ was, t0: state.zeit + spaet, dauer: SZENE_DAUER[was] || 3.4 }); if (was === "schlaf") posten = { art: "schlaf", t0: state.zeit + spaet }; }
  function szene(S, n) { if (n < 4 || n % 3 !== 1 || ferne.some((f) => SZENEN.includes(f.was))) return; szeneAn(SZENEN[(Math.floor(n / 3) + (S.W.saat || 0)) % SZENEN.length]); }
  function ferneWagen(typ, x, y, l, k, sx = -1) { const F = FIGUR[typ]; bild("schatten", x, y, l * 1.05, { h: l * 0.1, a: 0.5 }); bild(`w-${typ}`, x + sx * (F.x0 + F.b / 2 - 0.5) * l, y - F.u * l, F.b * l, { ay: 1, sx }); for (const N of F.naben) maleRad("r-slick", x + sx * (N[0] - 0.5) * l, y - N[1] * l, N[2] * l, { sx: Math.max(0.2, Math.abs(sx)), dreh: -k }); }
  function malePosten(y, h) {
    const t = state.zeit - posten.t0; let { art } = posten; if (t < 0) art = ""; if ((art === "liegt" && t > 9) || (art === "schlaf" && t > 13)) posten = { art: art = "", t0: state.zeit };
    const x = L.posten; if (art === "liegt") { const f = clamp(t / 0.5, 0, 1); bild("postenliegt", x - h * 0.9 * raus(f), y - Math.sin(f * Math.PI) * h * 0.9, h * 1.15, { ay: 0.96, dreh: -(1 - f) * 5 }); return; }
    if (art === "schlaf") { bild("postenschlaf", x, y + Math.sin(t * 1.6) * h * 0.012, h * 0.87, { h, ay: 1, dreh: 0.05 * Math.sin(t * 1.6) }); return; }
    bild("posten", x, y, h * 1.04, { h, ay: 1, dreh: 0.02 * Math.sin(state.zeit * 1.3) });
  }
  function maleFerne(S) {
    const y = L.horizont, l = L.box[0].l * 0.29, h = l * 0.54; ferne = ferne.filter((f) => state.zeit - f.t0 < f.dauer);
    const N = S.kommt, bis = N.tick - S.tick; if (N.nr > gesehen && bis < 150 && bis > 20 && !S.aus) { gesehen = N.nr; ferne.push({ was: "vorbei", typ: kern.wagen(S.W, N.nr).typ, t0: state.zeit, dauer: 2 }); if (N.nr > 5) sagen(`Gleich kommt: ${NAME[typVonNr(S, N.nr)]}`, 1.8, true); }
    malePosten(y - l * 0.1, h);
    for (const f of ferne) {
      const t = state.zeit - f.t0; if (t < 0) continue; const k = t / f.dauer, weite = L.W + l * 2, x = L.W + l - weite * k, schritt = Math.abs(Math.sin(t * 7));
      if (f.was === "rad") {
        const hoch = Math.abs(Math.sin(k * 15)) * l * 0.42 * (1 - k * 0.6); if (f.weg) continue;
        if (x < L.posten + l * 0.35) { f.weg = true; posten = { art: "liegt", t0: state.zeit }; ton("boxenstopp.scheppern", { laut: 0.35, hoehe: 1.2 }, 0); continue; }
        maleRad("r-slick", x, y - l * 0.15 - hoch, l * 0.15, { dreh: -k * 45 });
      }
      else if (f.was === "huhn") { const x0 = L.W + l * 0.5 - (L.W + l * 5) * k; ["taxi", "rot", "leichen"].forEach((typ, i) => ferneWagen(typ, x0 + l * (0.95 + i * 1.12) + Math.sin(t * 2 + i) * l * 0.03, y, l, t * 2)); bild("huhn", x0, y + l * 0.02 - schritt * l * 0.02, l * 0.24, { ay: 1, sx: -1, dreh: 0.05 * Math.sin(t * 7) }); }
      else if (f.was === "reporterin") { const rx = L.posten + (L.W - L.posten) * 0.42; if (t < 4.2) { bild("reporterin", rx, y - l * 0.1, h * 0.36, { h: h * 1.05, ay: 1 }); } else { const u = t - 4.2; bild("reporterdreh", rx - u * l * 0.25, y - l * 0.1 - Math.max(0, Math.sin(Math.min(1, u / 0.9) * Math.PI)) * h * 0.4, h * 0.85, { ay: 0.98, sx: Math.cos(Math.min(u, 1.6) * 11) }); } const rk = (t - 3.6) / 1.2; if (rk > 0 && rk < 1) { const wx = L.W + l - weite * rk; maleRad("r-slick", wx, y - l * 0.14, l * 0.14, { dreh: -rk * 40 }); } }
      else if (f.was === "eismann") bild("eismann", x, y - schritt * l * 0.008, h * 1.5, { ay: 1, sx: -1 });
      else if (f.was === "hochzeit") { const x0 = L.W + l * 0.6 - (L.W + l * 3.4) * k; bild("hochzeit", x0, y - schritt * h * 0.14, h * 1.35, { ay: 1, sx: -1 }); ferneWagen("post", x0 + l * 1.5, y, l * 1.05, t * 8); }
      else if (f.was === "vorbei") ferneWagen(f.typ, x, y, l, k * 60);
    }
  }
  const typVonNr = (S, n) => kern.wagen(S.W, n).typ;

  // ---------------------------------------------------------------------------
  // Die Werkbank
  // ---------------------------------------------------------------------------
  const inHand = (was, i) => { for (const G of griffe.values()) if (G.was === was && G.i === i && G.traegt) return true; return false; };
  // Die Ersatzschnauze hat die Farbe dessen, der sie braucht.
  const nasenTyp = (S) => (S.platz.find((q) => q && q.nase === 2) || S.platz.find((q) => q && q.nase) || { typ: "rot" }).typ;
  function maleBank(S) {
    const b = L.bank; bild("bank", b.x, b.y, b.w, { h: b.h, ax: 0, ay: 0 });
    for (let i = 0; i < K.DECKEN; i += 1) {
      const Z = L.decke[i], r = L.rr, x = Z.mx + wack(`decke${i}`, 4), y = Z.my, d = S.decken[i]; bild("decke", x, y, r * 2.24, { ax: 0.463 }); if (!d || inHand("reifen", i)) continue;
      // Je wärmer, desto stärker glüht die Decke um ihn; der Reifen selbst bleibt lesbar.
      const k = clamp((S.tick - d.seit) / K.WARM, 0, 1), neu = clamp((S.tick - d.seit) / 9, 0, 1), rr = r * 0.8 * (0.7 + 0.3 * neu), ganz = k >= 1;
      bild("weich", x, y, r * (ganz ? 3 : 2.3 * (0.6 + 0.4 * k)), { f: [1, 0.4, 0.08], a: ganz ? 0.8 + 0.08 * Math.sin(state.zeit * 3 + i) : 0.6 * k * k, plus: true }); maleRad(SORTE[d.art], x, y, rr, { dreh: i, f: ganz ? [1.12, 1, 0.94] : [0.62 + 0.4 * k, 0.62 + 0.34 * k, 0.68 + 0.26 * k] });
      if (ganz) { bild("lampe", x, y, rr * 1.2, { f: [1, 0.42, 0.12], a: 0.16, plus: true }); if (Math.random() < 0.02) staub(DAMPF, x + (Math.random() - 0.5) * r, y - r * 0.7, 0, -r * 0.6, 1, r * 0.2); }
    }
    for (let s = 0; s < 3; s += 1) { if (!kern.sorteDa(S, s)) continue; const Z = L.stapel[s], r = L.rr, x = Z.mx + wack(`stapel${s}`, 4); bild("schatten", x, Z.my + r * 0.7, r * 2.4, { h: r * 0.8, a: 0.5 }); maleRad(SORTE[s], x + r * 0.24, Z.my - r * 0.08, r * 0.8, { dreh: 2, f: [0.5, 0.5, 0.55] }); maleRad(SORTE[s], x - r * 0.12, Z.my + r * 0.06, r * 0.82, { dreh: 1 }); }
    if (S.kommt.nr > 10 || S.platz.some((q) => q && q.nase)) { const Z = L.staender, b2 = Math.min(Z.w * 0.8, Z.h * 1.15); bild("schatten", Z.mx, Z.my + b2 * 0.33, b2 * 1.1, { h: b2 * 0.24, a: 0.5 }); bild(`nase-${nasenTyp(S)}`, Z.mx + wack("nase", 4), Z.my, b2); }
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    const S = lauf(); if (!S || !L || M.weg) return; bildAnfang(); M.licht = LICHT[state.licht]; const W = L.W, l = L.box[0].l, Q = L.fern, h = Q.y, nacht = nachtWert();
    const kl = clamp((state.zeit - state.lichtSeit) / 3, 0, 1), fern = (z, a) => bild(`fern-${z}`, Q.x, h, Q.b, { h: Q.h, ay: 0.88, hell: true, a }); if (kl < 1) { const A = LICHT[state.lichtAlt], C = LICHT[state.licht]; M.licht = A.map((v, i) => lerp(v, C[i], kl)); fern(state.lichtAlt, 1); }
    fern(state.licht, kl); maleHimmel(W, h);
    // Der Asphalt; nass wird er dunkel und spiegelt, im Schnee weiss
    const g = 1 - 0.42 * nacht - 0.3 * state.nass * (1 - 0.4 * nacht); bild("boden", 0, h, W, { h: L.bank.y - h, ax: 0, ay: 0, f: [g * (1 - 0.05 * state.nass), g, g * (1 + 0.08 * state.nass)], u: L.hoch ? [0.1, 0, 0.62, 1] : [0, 0, 1, 0.62] });
    if (nacht > 0.01) bild("schatten", W / 2, h, W * 2.6, { h: l * 0.62, a: 0.75 * nacht * (1 - 0.6 * state.schnee) });
    if (state.schnee > 0.01) { flaeche(0, h - Q.h * 0.185, W, Q.h * 0.185, [0.86, 0.9, 0.98], 0.5 * state.schnee * (1 - 0.45 * nacht)); flaeche(0, h, W, L.bank.y - h, [0.86, 0.9, 0.98], 0.62 * state.schnee * (1 - 0.35 * nacht)); for (let i = 0; i < 14; i += 1) bild("weich", W * ((i * 0.618) % 1), lerp(h + 6, L.bank.y, (i * 0.755) % 1), W * 0.34, { h: l * 0.12, a: 0.5 * state.schnee }); }
    if (nacht > 0.01) for (const B of L.box) { bild("weich", B.x + B.l * 0.5, B.u - B.l * 0.02, B.l * 2, { h: B.l * 0.66, f: [1, 0.93, 0.78], a: 0.42 * nacht, plus: true }); bild("weich", B.x + B.l * 0.5, B.u, B.l * 1.3, { h: B.l * 0.34, f: [1, 0.95, 0.85], a: 0.2 * nacht, plus: true }); }
    if (state.nass > 0.01) for (let i = 0; i < 5; i += 1) bild("weich", W * (0.1 + 0.2 * i) + Math.sin(i * 7) * W * 0.05, h + (L.bank.y - h) * 0.45, W * 0.05, { h: (L.bank.y - h) * 1.25, f: nacht > 0.3 ? [1, 0.92, 0.75] : [1, 0.8, 0.7], a: 0.13 * state.nass, plus: true, nass: 0.05 });
    maleSpritzer(); maleFerne(S);
    const q1 = S.platz[1], zuerst = !L.hoch && q1 && !kern.steht(S, q1) ? 1 : 0; for (const p of [zuerst, 1 - zuerst]) { maleFort(p); maleBox(S, p); } if (state.endet) maleEnde(S, S.verlierer);
    for (const f of fluege) if (f.spaet <= 0) { if (f.rollt) bild("schatten", f.x, f.boden + f.b * 0.5, f.b, { h: f.b * 0.16, a: 0.5 * clamp(1 - (f.boden - f.y) / f.b / 3, 0, 1) }); bild(f.name, f.x, f.y, f.name[0] === "r" ? f.b * 1.1 : f.b, { dreh: f.dreh }); }
    maleTeile(); maleBank(S); maleGriffe(S); maleWetter(); maleZahlen(); maleHinweis(); maleAnsage(); spuelen();
    if (M.zwei) { const g2 = M.zwei, f = M.licht; if (f[0] + f[1] + f[2] < 2.9) { g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalAlpha = 1; g2.globalCompositeOperation = "multiply"; g2.fillStyle = `rgb(${f.map((v) => Math.round(Math.min(1, v) * 255)).join()})`; g2.fillRect(0, h * view.dpr, canvas.width, canvas.height); g2.globalCompositeOperation = "source-over"; } }
  }
  const LICHT = [[1, 0.96, 0.9], [0.8, 0.82, 0.96], [0.8, 0.83, 0.98], [1, 0.9, 0.87]], NACHT = [0, 0.55, 1, 0.1];
  const nachtWert = () => lerp(NACHT[state.lichtAlt], NACHT[state.licht], clamp((state.zeit - state.lichtSeit) / 3, 0, 1));
  // Das Wetter kommt sichtbar: Wolken ziehen von rechts herein, dann fallen
  // die ersten Tropfen auf den Asphalt.
  function maleHimmel(W, h) {
    const k = state.wolke; if (k < 0.01) return; const f = lerp(0.34, 0.12, nachtWert());
    for (let i = 0; i < 15; i += 1) { const z = (i % 5) / 4, x = W * (z * 1.3 - 0.15) + (1 - weich(k * 1.5 - z * 0.3)) * W * 1.35 + Math.sin(state.zeit * 0.12 + i) * W * 0.02; bild("weich", x, h * (0.02 + 0.2 * Math.floor(i / 5)) + Math.sin(i * 3.1) * h * 0.05, W * (0.56 + 0.1 * Math.sin(i * 1.7)), { h: h * 0.62, f: [f, f * 1.05, f * 1.2], a: 0.85 - 0.5 * nachtWert(), hell: true }); }
    flaeche(0, 0, W, h, [0.1, 0.11, 0.16], (0.22 - 0.12 * nachtWert()) * k);
  }
  // Wo der Regen aufschlägt: ein flacher Ring, der aufgeht, und zwei Tröpfchen – hinter und unter den Wagen
  function maleSpritzer() {
    const z = state.zeit, l = L.H * 0.05, oben = L.fern.y + 4, tief = L.bank.y - oben, m2 = Math.round(34 * state.nass * (ruhig() ? 0.35 : 1));
    for (let i = 0; i < m2; i += 1) {
      const t = z * (2.1 + (i % 5) * 0.16) + i * 0.618, k = t % 1, c = Math.floor(t) * 0.7548776 + i * 0.5698403, e = (c * 1.3247) % 1, x = ((c * 7.31) % 1) * L.W, y = oben + tief * e, b = l * (0.28 + 0.5 * e) * (0.35 + 0.65 * k);
      bild("spritzer", x, y, b, { h: b * 0.32, f: [0.82, 0.88, 1], a: 0.7 * (1 - k), hell: true }); if (k < 0.6) for (const j of [-1, 1]) bild("weich", x + j * b * 0.5 * k, y - Math.sin(k / 0.6 * Math.PI) * l * 0.16 * (0.6 + e), 2.6, { f: [0.86, 0.92, 1], a: 0.7, hell: true });
    }
  }
  function maleWetter() {
    const m = ruhig() ? 0.35 : 1, n = Math.round(110 * state.nass * m), s = Math.round(80 * state.schnee * m), l = L.H * 0.05, z = state.zeit;
    const N = lauf()?.naechst; if (N && N.art === kern.REGEN && state.wolke > 0.5 && state.nass < 0.2 && !state.stumm && Math.random() < (state.wolke - 0.45) * 0.4) { const x = Math.random() * L.W, y = lerp(L.fern.y, L.bank.y + L.bank.h * 0.3, Math.random()); staub(TROPFEN, x, y, 0, -L.H * 0.05, 0.3, 2.2, { boden: y + 2, f: [0.7, 0.8, 1] }); }
    // Jeder dritte Tropfen fällt weiter vorn: länger, schneller, etwas heller
    for (let i = 0; i < n; i += 1) { const a = i * 0.6180339 % 1, b = i * 0.7548776 % 1, nah = i % 3 === 0, v = (nah ? 2 : 1.35) + (i % 7) * 0.07, h = l * (nah ? 1.5 : 0.55) * (0.65 + 0.9 * ((i * 0.3819) % 1)), y = ((b + z * v) % 1) * (L.H + h * 2) - h, x = ((a + z * 0.13 * v) % 1) * L.W * 1.1 - y * 0.1; bild("strich", x, y, nah ? 3.2 : 2, { h, dreh: 0.1, f: [0.8, 0.87, 1], a: nah ? 0.46 : 0.3, hell: true }); }
    for (let i = 0; i < s; i += 1) { const a = i * 0.6180339 % 1, b = i * 0.7548776 % 1, v = 0.12 + (i % 5) * 0.03, y = ((b + z * v) % 1) * L.H * 1.05, x = ((a + Math.sin(z * 0.7 + i) * 0.02) % 1) * L.W; bild("weich", x, y, 5 + (i % 4) * 2, { f: [1, 1, 1], a: 0.9, hell: true }); }
  }
  function maleGriffe(S) {
    for (const G of griffe.values()) {
      if (!G.traegt) continue; const b = L.box[0].l, hoch = G.finger ? b * 0.075 : 0;
      if (G.traegt === "nase") bild(`nase-${nasenTyp(S)}`, G.x, G.y - hoch, b * 0.2); else { let x = G.x, y = G.y - hoch, r = b * 0.15; const Z = G.nah; if (Z) { const k = 0.55; x = lerp(x, Z.x, k); y = lerp(y, Z.y, k); r = lerp(r, Z.r, k); } bild("schatten", x, y + r * 0.95, r * 1.9, { h: r * 0.4, a: 0.35 }); const d = G.i < K.DECKEN ? S.decken[G.i] : null; maleRad(G.traegt, x, y, r, { dreh: G.x * 0.01, f: kern.warm(S, d) ? undefined : KALT }); }
    }
  }
  function maleAnsage() {
    const A = state.ansage; if (!A) return; const t = state.zeit - A.t0; if (t > A.dauer) { state.ansage = null; return; }
    // Oben in der Mitte, wenn dort Luft ist. Sonst zwischen Stoppuhr und Ampel
    // eines Wagens – beide müssen lesbar bleiben. Gilt der Satz einem Wagen,
    // steht er immer über diesem.
    const k = Math.min(raus(t / 0.18), (A.dauer - t) / 0.25); let gr = clamp(Math.min(L.W * 0.05, L.H * 0.046), 16, 34), x = L.W / 2, y = L.oben + gr * 1.05;
    if (A.platz !== null || L.box.some((B) => y + gr * 0.8 > Math.min(B.ampel.y, B.uhr.y - B.uhr.r * 1.5))) { const B = L.box[A.platz ?? 0], x0 = B.uhr.x + B.uhr.r * 1.3, x1 = B.ampel.x - 2; gr = Math.max(11, Math.min(gr, (x1 - x0) / (A.text.length * 0.56 + 1.6))); x = (x0 + x1) / 2; y = Math.max(L.oben + gr * 0.8, B.uhr.y - B.uhr.r * 0.9); }
    schrift(A.text, x, y - (1 - k) * gr, gr, "#fff6dc", { a: clamp(k, 0, 1), funk: true });
  }

  // Das Ende: Er steigt aus, tritt gegen den Reifen, der Wagen fällt
  // auseinander, und er geht – mit dem Lenkrad unter dem Arm.
  const TRITT = 0.85;
  function maleEnde(S, p) {
    const q = S.platz[p]; if (!q) return; const t = state.zeit - state.endet, B = L.box[p], F = FIGUR[q.typ], l = B.l, h = l * 0.44, vorn = B.x + l * (F.nase ? 1.02 : 1.0);
    let x, y = B.u, dreh = 0, sx = -1;
    if (t < 0.42) { const k = t / 0.42; x = lerp(B.x + F.fahrer[0] * l, vorn, k); y = lerp(B.u - F.fahrer[1] * l, B.u, k) - Math.sin(k * Math.PI) * l * 0.3; dreh = -k * TAU; sx = 1; }
    else if (t < 1.35) { const k = t < TRITT - 0.12 ? weich((t - 0.45) / 0.3) : 1 - raus((t - TRITT + 0.12) / 0.12); x = vorn - (1 - k) * (t > TRITT - 0.12 ? l * 0.05 : 0); dreh = t < TRITT - 0.12 ? 0.32 * k : -0.3 * weich((t - TRITT + 0.12) / 0.1) * (1 - weich((t - 1.05) / 0.25)); }
    else { sx = 1; x = vorn + (t - 1.35) * l * 0.5; y -= Math.abs(Math.sin(t * 9)) * l * 0.018; dreh = 0.05 * Math.sin(t * 9); }
    if (t > TRITT && !state.zerfall) { state.zerfall = true; zerfallen(q, B, F, l); }
    maleFahrer(q.typ, x, B.u, y, h, { dreh, sx });
  }
  function zerfallen(q, B, F, l) {
    if (state.stumm) return; F.naben.forEach((N, i) => { if (!q.rad[i].da) return; const r = N[2] * l, links = i < F.naben.length / 2; wirf(radName(q.rad[i]), B.x + N[0] * l, B.u - N[1] * l, (links ? -1 : 1) * l * (0.35 + 0.25 * i), -l * (0.7 + 0.3 * Math.random()), r * 2, { boden: B.u - r, prall: 0.55, vd: links ? -7 : 7, dauer: 6 }); });
    for (let k = 0; k < 4; k += 1) wirf(["mutter", "deckelzu", "gummi", "mutter"][k], B.x + l * (0.3 + 0.15 * k), B.u - l * 0.3, (Math.random() - 0.5) * l * 1.6, -l * (1 + 0.8 * Math.random()), l * 0.075, { boden: B.u, vd: 14, dauer: 6, prall: 0.45 });
    wolke(STAUB, B.x + l * 0.3, B.u, 9, l, l * 0.1); wolke(STAUB, B.x + l * 0.75, B.u, 9, l, l * 0.1); funken(B.x + l * 0.5, B.u - l * 0.08, 14, l, B.u); ton("boxenstopp.ende", { laut: 0.8 }, 0); kids()?.vibrate?.([40, 30, 80]);
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet
  // ---------------------------------------------------------------------------
  const kopie = (q) => ({ ...q, rad: q.rad.map((r) => ({ ...r })), dreck: q.dreck.slice(), brennt: q.brennt.slice() });
// Woran es lag: gleich über Funk und nachher auf der Tafel
  const FEHLER = {
    rad: ["Das Rad war lose!", "Rad nicht festgeschraubt"], nabe: ["Da fehlt ein Rad!", "ein Rad fehlte"], platzt: ["Der alte Reifen!", "alter Reifen drauf"], rutscht: ["Falsche Reifen!", "falsche Reifen"], kalt: ["Kalte Reifen!", "kalte Reifen"],
    leer: ["Tank leer!", "Tank nicht voll"], nase: ["Die Schnauze!", "Schnauze kaputt"], blind: ["Er sieht nichts!", "Dreck nicht weggewischt"], feuer: ["Er brennt ja noch!", "Bremse brannte noch"], lache: ["Der Boden brennt!", "Benzin am Boden"], weg: ["Zu lange gewartet!", "zu lange gewartet"],
  };
  const warum = (S) => (S.schuld && FEHLER[S.grund] ? `${NAME[S.schuld.typ].split(",")[0]}: ${FEHLER[S.grund][1]}` : "");
  // Jeder klingt anders – der Leichenwagen gar nicht.
  const MOTOR = { glace: "boxenstopp.glocke", traktor: "boxenstopp.traktor", leichen: "" };
  function motorAn(typ) { const m = MOTOR[typ] ?? "boxenstopp.motor"; if (m) ton(m, { laut: 0.5, hoehe: typ === "kaese" || typ === "post" ? 0.84 : typ === "seifenkiste" ? 1.25 : 1 }, 0); }
  function ereignisse(S) {
    if (!S.ereignis.length) return; const l = S.ereignis; S.ereignis = [];
    if (state.stumm) { for (const e of l) if (e.art === "ende") schluss(S, e, true); return; }
    for (const e of l) {
      const B = e.platz >= 0 ? L.box[e.platz] : null, q = B ? S.platz[e.platz] : null, F = q ? FIGUR[q.typ] : null, N = F && e.i < F.naben.length ? ort(e.platz, F.naben[e.i]) : null, bl = L.box[0].l;
      if (e.art === "wagen") { lichtAuf(S.platz[e.platz].w.zeit); motorAn(S.platz[e.platz].typ); if (!state.demo) szene(S, e.nr); }
      else if (e.art === "klack") { funken(N[0], N[1], e.zu ? 10 : 5, bl * 0.6, B.u); ton("boxenstopp.klack", { laut: 0.8, hoehe: (e.zu ? 1.06 : 0.94) + 0.04 * Math.random() }, 0); zittern(e.zu ? [8, 20, 14] : 12); state.gekonnt.add(e.zu ? "fest" : "los"); ruettle(`rad${e.platz}${e.i}`); }
      else if (e.art === "radweg") { const G = letzterZug, vx = G ? clamp(G.vx, -bl * 3, bl * 3) : -bl * 1.4, vy = G ? clamp(G.vy, -bl * 3, bl) : -bl * 1.2, w = Math.hypot(vx, vy) || 1, v = Math.max(w, bl * 1.5) / w; wirf(e.gut ? SORTE[e.sorte] : e.platt ? "r-platt" : "r-alt", G ? G.x : N[0], G ? G.y : N[1], vx * v, Math.min(vy * v, -bl * 0.6), F.naben[e.i][2] * 2 * bl, { vd: vx / bl * 8, dauer: 1.4 }); letzterZug = null; ton("boxenstopp.gummi", { laut: 0.6 }, 0); state.gekonnt.add("radweg"); }
      else if (e.art === "radan") { ton("boxenstopp.gummi", { laut: 0.7, hoehe: 0.8 }, 0); zittern(10); if (e.warm) wolke(DAMPF, N[0], N[1], 5, bl * 0.6, bl * 0.06); state.gekonnt.add("radan"); }
      else if (e.art === "wisch" || e.art === "lache" || e.art === "loescht") {
        const wo = e.art === "wisch" ? () => ort(e.platz, [F.scheibe[0] + FLECK[e.i][0] * F.scheibe[2], F.scheibe[1] - FLECK[e.i][1] * F.scheibe[3]]) : e.art === "lache" ? () => [B.x + B.l / 2 + (Math.random() - 0.5) * 6, B.u] : () => N; wischer[e.platz] = { t: state.zeit, wo, feuer: e.art === "loescht" }; const [x, y] = wo();
        for (let k = 0; k < (e.art === "loescht" ? 12 : 5); k += 1) staub(e.art === "loescht" ? DAMPF : TROPFEN, x + (Math.random() - 0.5) * bl * 0.08, y, (Math.random() - 0.5) * bl * 0.8, -bl * (0.2 + 0.5 * Math.random()), 0.4 + 0.4 * Math.random(), bl * (e.art === "loescht" ? 0.05 : 0.008), { boden: B.u, f: e.art === "wisch" ? [0.55, 0.45, 0.33] : null }); ton("boxenstopp.wisch", { laut: 0.6, zisch: e.art === "loescht" }, 0); state.gekonnt.add(e.art === "wisch" ? "scheibe" : e.art === "lache" ? "lache" : "feuer"); zittern(6);
      }
      else if (e.art === "strich") { ton("boxenstopp.klack", { laut: 0.45, hoehe: 1.5 }, 0); zittern(16); state.gekonnt.add("tank"); }
      else if (e.art === "schwappt") { const [x, y] = ort(e.platz, F.tank); for (let k = 0; k < 16; k += 1) staub(TROPFEN, x, y, (Math.random() - 0.5) * bl, -bl * Math.random(), 0.7, bl * 0.012, { boden: B.u, f: [0.95, 0.65, 0.25] }); ton("boxenstopp.wisch", { laut: 0.8, hoehe: 0.55 }, 0); zittern([20, 20, 20]); }
      else if (e.art === "naseweg") { const [x, y] = ort(e.platz, F.nase), G = letzterZug; wirf(`nasekaputt-${q.typ}`, x, y, G ? clamp(G.vx, -bl * 2, bl * 3) + bl * 0.4 : bl, -bl * 1.1, bl * 0.2, { vd: 7 }); letzterZug = null; ton("boxenstopp.scheppern", { laut: 0.5 }, 0); state.gekonnt.add("naseweg"); }
      else if (e.art === "nasean") { const [x, y] = ort(e.platz, F.nase); funken(x, y, 6, bl * 0.4, B.u); ton("boxenstopp.klack", { laut: 0.7, hoehe: 0.8 }, 0); state.gekonnt.add("nasean"); zittern(12); }
      else if (e.art === "decke") { ton("boxenstopp.gummi", { laut: 0.4, hoehe: 1.15 }, 0); ruettle(`decke${e.i}`); state.gekonnt.add("decke"); }
      else if (e.art === "fertig") {
        fort.push({ platz: e.platz, q: kopie(e.q), t0: state.zeit, was: "" }); const x = B.x + B.l * 0.5, gr = clamp(B.l * 0.11, 26, 68), y = B.u - B.l * 0.34; zahl(`${(e.dauer / HZ).toFixed(1).replace(".", ",")} s`, x, y, gr * 0.62, "#dfe9f2", 1.5, 0.15); zahl(`+${e.wert + e.tempo}`, x, y - gr * 0.95, gr, "#ffe08a", 1.5, 0.15);
        if (e.q.typ !== "leichen") ton(e.q.typ === "traktor" ? "boxenstopp.traktor" : "boxenstopp.los", { laut: 0.7, hoehe: 0.96 + 0.08 * Math.random() }, 0); zittern(18); state.gekonnt.add("ampel");
      }
      else if (e.art === "pech") { fort.push(pechWagen(e.platz, e.q, e.was, e.i, state.zeit)); ton("boxenstopp.los", { laut: 0.6, hoehe: 0.86 }, 0); }
      else if (e.art === "ansage") sagen(`${WETTER_SATZ[e.sorte]} ${e.in} Sekunden!`, 3.4);
      else if (e.art === "wetter") { sagen(["Trocken: Slicks!", "Es regnet: Regenreifen!", "Schnee: Spikes!"][e.sorte], 2.4); }
      else if (e.art === "nein") { if (e.wo === "feuer") ruettle(`rad${e.platz}${e.i}`); ton("boxenstopp.gummi", { laut: 0.35, hoehe: 0.62 }, 90); }
      else if (e.art === "ende") schluss(S, e, false);
    }
  }
  function lichtAuf(z) { if (z === state.licht) return; state.lichtAlt = state.licht; state.licht = z; state.lichtSeit = state.zeit; }
  function abgleichen(S) {
    fort = []; ferne = []; fluege = []; zahlen = []; wischer = [null, null]; gesehen = S.kommt.nr; for (const t of TEILE) t.leben = 0;
    const n = Math.max(1, S.kommt.nr - 1); state.licht = state.lichtAlt = kern.zeitVon(n); state.lichtSeit = -9; state.nass = S.wetter.art === kern.REGEN ? 1 : 0; state.schnee = S.wetter.art === kern.SPIKES ? 1 : 0; state.wolke = Math.max(state.nass, state.schnee);
    // Beim Zuschauen kann das Ende schon vorbei sein: Dann läuft seine Szene jetzt.
    if (S.aus && S.schuld && S.grund !== "weg") { fort.push(pechWagen(S.verlierer, S.schuld.q, S.grund, S.schuld.i, state.zeit)); sagen(FEHLER[S.grund][0], 4, false, S.verlierer); }
  }
  function schluss(S, e, stumm) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick / HZ; state.grund = e.grund; state.ansage = null; griffe.clear(); if (FEHLER[e.grund]) sagen(FEHLER[e.grund][0], 4, false, S.verlierer);
    if (stumm) return; if (state.phase === "zuschauen") return;
    // War der letzte Handgriff das Ende, folgt ihm noch ein Zug, der ihn mitträgt: Geht er unterwegs verloren, endet es drüben trotzdem.
    if (e.grund !== "weg" && e.grund !== "zeit") meldeZug(TU.SCHLUSS, 0);
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, e.grund === "zeit" ? 60 : schlussDauer(e.grund) * 1000);
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet werden die Handlungen, nicht die Finger. Ein Zug ist
   *   a   der Schritt, in dem er wirkt
   *   c   laufende Nummer × 256 + Code; Code = Art × 16 + Wert (kern.TU)
   *   b   im Multiplayer die bis zu drei Züge davor, wenn sie höchstens 255
   *       Schritte zurückliegen: je 1 + 2 × (Code + 256 × Schritte davor), in
   *       Stellen zu 131072 – dort werden Züge, die innert 40 ms kommen, zu
   *       einem (live-spiel.js, zug). In der Hall of Fame ist b null.
   *   p   die Punkte bis dahin
   */
  const ZUG_VORHER = 3, STELLE = 131072; let liveMs = -9;
  function meldeZug(art, p) {
    if (state.phase !== "spiel" || state.stumm) return;
    const T = state.S.tick, code = art * 16 + p; let b = 0, stelle = 1;
    for (let i = 1; i <= ZUG_VORHER; i += 1) { const e = state.zugVerlauf[state.zugVerlauf.length - i]; if (!e || T - e.tick > 255) break; b += (1 + 2 * (e.code + 256 * (T - e.tick))) * stelle; stelle *= STELLE; }
    const wo = { a: T, b, c: state.zugNr * 256 + code }; state.zugVerlauf.push({ tick: T, code }); if (state.zugVerlauf.length > ZUG_VORHER) state.zugVerlauf.shift(); state.zugNr += 1;
    aufnahme?.zug(state.S.punkte, { ...wo, b: 0 });
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(), pt = state.S.punkte; if (ms - liveMs < 2) window.setTimeout(() => live.zug(pt, wo), 3); else { liveMs = ms; live.zug(pt, wo); }
  }
  function nachTat(S) { ereignisse(S); if (S.punkte !== state.punkte && !state.demo) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) { meldeZug(art, p); state.tatSeit = state.zeit; } nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger und Maus
  // ---------------------------------------------------------------------------
  /*
   * Jeder Finger hat eine Aufgabe, bis er loslässt:
   *   rad      hält den Schrauber; zieht er bei loser Mutter weg, kommt das Rad mit
   *   reifen   trägt ein neues Rad aus einer Decke (i 0–3) oder vom Stapel (4–6);
   *            nah an einer freien Nabe rastet es ein, und derselbe Finger
   *            schraubt gleich weiter
   *   tank · scheibe · lache · feuer · nase · nasneu
   */
  const griffe = new Map(); let letzterZug = null;
  const ZUG_AB = 15;
  function zieleBei(x, y) {
    const S = state.S, l = []; const rein = (was, platz, i, d, r, fang = 14) => { if (d - r < fang) l.push({ was, platz, i, wert: d - r }); };
    for (let p = 0; p < 2; p += 1) {
      const q = S.platz[p], B = L.box[p]; if (!q || !kern.steht(S, q)) continue; const F = FIGUR[q.typ], a = (f) => { const [ox, oy] = ort(p, f); return Math.hypot(x - ox, y - oy); };
      F.naben.forEach((N, i) => rein(q.brennt[i] ? "feuer" : "rad", p, i, a(N), N[2] * B.l * 1.04));
      if (q.soll) rein("tank", p, 0, a(F.tank), Math.max(25, B.l * 0.085)); if (q.lache) rein("lache", p, 0, Math.hypot((x - B.x - B.l / 2) * 0.35, y - B.u), Math.max(18, B.l * 0.06));
      if (q.dreck.some(Boolean)) { const [sx, sy, sw, sh] = F.scheibe, [mx, my] = ort(p, [sx, sy]), dx = Math.max(0, Math.abs(x - mx) - sw * B.l / 2), dy = Math.max(0, Math.abs(y - my) - sh * B.l / 2); rein("scheibe", p, 0, Math.hypot(dx, dy), 4); }
      if (q.nase === 1) rein("nase", p, 0, a([F.nase[0] + 0.03, F.nase[1]]), Math.max(26, B.l * 0.09));
      const A = B.ampel, dx = Math.max(A.x - x, 0, x - A.x - A.w), dy = Math.max(A.y - y, 0, y - A.u); rein("ampel", p, 0, Math.hypot(dx, dy), 0, 5);
    }
    const kasten = (Z) => Math.hypot(Math.max(Z.x - x, 0, x - Z.x - Z.w), Math.max(Z.y - y, 0, y - Z.u));
    L.decke.forEach((Z, i) => { if (S.decken[i]) rein("reifen", -1, i, kasten(Z), 0, 6); }); L.stapel.forEach((Z, s) => { if (kern.sorteDa(S, s)) rein("reifen", -1, K.DECKEN + s, kasten(Z), 0, 6); });
    if (S.platz.some((q) => q && q.nase)) rein("nasneu", -1, 0, kasten(L.staender), 0, 6);
    let b = null; for (const z of l) if (!b || z.wert < b.wert) b = z; return b;
  }
  const code = (G) => G.platz * 8 + G.i;
  function griffAn(id, x, y, t, finger) {
    const S = state.S; if (!S) return; state.tatSeit = state.zeit; const z = zieleBei(x, y); if (!z) return;
    const G = { id, was: z.was, platz: z.platz, i: z.i, x0: x, y0: y, x, y, t, vx: 0, vy: 0, weg: 0, fleck: -1, finger, traegt: "", nah: null }; griffe.set(id, G);
    if (z.was === "ampel") { handle(TU.LOS, z.platz * 8); griffe.delete(id); }
    else if (z.was === "rad") { if (S.platz[z.platz].rad[z.i].da) handle(TU.MUTTER_AN, code(G)); }
    else if (z.was === "tank") handle(TU.TANK_AN, z.platz * 8);
    else if (z.was === "reifen") G.traegt = SORTE[z.i < K.DECKEN ? S.decken[z.i].art : z.i - K.DECKEN];
    else if (z.was === "nasneu") G.traegt = "nase";
    else wischen(G, 1e9);
  }
  // Wischen: beim Aufsetzen gleich einmal, dann alle paar Millimeter
  function wischen(G, weg) {
    const S = state.S, q = S.platz[G.platz], B = L.box[G.platz]; if (!q) return; G.weg += weg; const schritt = B.l * 0.075;
    if (G.was === "scheibe") {
      const F = FIGUR[q.typ].scheibe; let b = -1, w = Math.max(24, B.l * 0.078); for (let i = 0; i < 4; i += 1) { if (!q.dreck[i]) continue; const [a, c] = ort(G.platz, [F[0] + FLECK[i][0] * F[2], F[1] - FLECK[i][1] * F[3]]), d = Math.hypot(a - G.x, c - G.y); if (d < w) { w = d; b = i; } }
      if (b >= 0 && (b !== G.fleck || G.weg >= schritt)) { G.fleck = b; G.weg = 0; handle(TU.WISCH, G.platz * 8 + b); }
    } else if (G.weg >= schritt * 1.2) {
      if (G.was === "feuer" && q.brennt[G.i]) { const [a, c] = ort(G.platz, FIGUR[q.typ].naben[G.i]); if (Math.hypot(a - G.x, c - G.y) < FIGUR[q.typ].naben[G.i][2] * B.l * 1.7) { G.weg = 0; handle(TU.WISCH, G.platz * 8 + kern.BREMSE + G.i); } }
      else if (G.was === "lache" && q.lache) { G.weg = 0; handle(TU.WISCH, G.platz * 8 + kern.PFUETZE); }
    }
  }
  function griffZug(id, x, y, t) {
    const G = griffe.get(id), S = state.S; if (!G || !S) return; const dt = Math.max(4, t - G.t) / 1000, dx = x - G.x, dy = y - G.y, d = Math.hypot(dx, dy); if (d) { G.vx = lerp(G.vx, dx / dt, 0.5); G.vy = lerp(G.vy, dy / dt, 0.5); } G.x = x; G.y = y; G.t = t; state.tatSeit = state.zeit;
    const q = G.platz >= 0 ? S.platz[G.platz] : null, fern = Math.hypot(x - G.x0, y - G.y0);
    if (G.was === "rad") {
      const r = q?.rad[G.i]; if (!r) return; if (!r.da) return; const [a, c] = ort(G.platz, FIGUR[q.typ].naben[G.i]), rr = FIGUR[q.typ].naben[G.i][2] * L.box[G.platz].l;
      // Ein Rad, das eben eingerastet ist, bleibt; eines, das passt, geht erst mit einem deutlichen Zug weg.
      const passt = r.gut && r.warm && r.art === S.wetter.art;
      if (!r.mutter && !G.neu && fern > Math.max(ZUG_AB, rr * (passt ? 0.8 : 0.28))) { letzterZug = G; if (handle(TU.RAD_WEG, code(G))) G.was = "leer"; letzterZug = null; }
      else if (r.dreht && Math.hypot(x - a, y - c) > rr * 1.25) handle(TU.MUTTER_AUS, code(G));
    } else if (G.was === "tank") { const [a, c] = ort(G.platz, FIGUR[q?.typ || "rot"].tank); if (q?.tankt && Math.hypot(x - a, y - c) > Math.max(56, L.box[G.platz].l * 0.2)) handle(TU.TANK_AUS, G.platz * 8); }
    else if (G.was === "nase") { if (q?.nase === 1 && fern > ZUG_AB) { letzterZug = G; if (handle(TU.NASE_WEG, G.platz * 8)) G.was = "leer"; letzterZug = null; } }
    else if (G.was === "reifen") reifenZug(G);
    else if (G.was === "nasneu") { for (let p = 0; p < 2; p += 1) { const Q = S.platz[p]; if (Q?.nase === 2) { const [a, c] = ort(p, FIGUR[Q.typ].nase); if (Math.hypot(a - x, c - y) < L.box[p].l * 0.13 && handle(TU.NASE_AN, p * 8)) { G.was = "leer"; G.traegt = ""; return; } } } }
    else if (G.was === "scheibe" || G.was === "feuer" || G.was === "lache") wischen(G, d);
  }
  // Die nächste freie Nabe, an der das getragene Rad einrastet
  function reifenZug(G) {
    const S = state.S; G.nah = null; const hoch = G.finger ? L.box[0].l * 0.075 : 0; let best = null, wert = 1e9;
    for (let p = 0; p < 2; p += 1) { const Q = S.platz[p]; if (!Q || !kern.steht(S, Q)) continue; FIGUR[Q.typ].naben.forEach((N, i) => { if (Q.rad[i].da || Q.brennt[i]) return; const [a, c] = ort(p, N), r = N[2] * L.box[p].l, d = Math.min(Math.hypot(a - G.x, c - G.y), Math.hypot(a - G.x, c - G.y + hoch)) / Math.max(r, L.box[p].l * 0.13); if (d < wert) { wert = d; best = { p, i, x: a, y: c, r }; } }); }
    if (!best || wert > 1.5) return; G.nah = best; if (wert > 0.85) return;
    if (handle(TU.RAD_AN + best.i, best.p * 8 + G.i)) { Object.assign(G, { was: "rad", platz: best.p, i: best.i, x0: G.x, y0: G.y, traegt: "", nah: null, neu: true }); handle(TU.MUTTER_AN, code(G)); }
  }
  function griffAus(id, abbruch = false) {
    const G = griffe.get(id), S = state.S; if (!G) return; griffe.delete(id); if (!S) return; state.tatSeit = state.zeit; const q = G.platz >= 0 ? S.platz[G.platz] : null;
    if (G.was === "rad") { if (q?.rad[G.i]?.dreht) handle(TU.MUTTER_AUS, code(G)); }
    else if (G.was === "tank") { if (q?.tankt) handle(TU.TANK_AUS, G.platz * 8); }
    else if (G.was === "reifen" && !abbruch) {
      if (G.nah && handle(TU.RAD_AN + G.nah.i, G.nah.p * 8 + G.i)) return;
      if (G.i < K.DECKEN) return; const s = G.i - K.DECKEN; let d = L.decke.findIndex((Z) => G.x > Z.x && G.x < Z.x + Z.w && G.y > Z.y && G.y < Z.u);
      // Angetippt: in die nächste freie Decke – sonst weicht eine andere Sorte.
      if (d < 0 && Math.hypot(G.x - G.x0, G.y - G.y0) < 18) d = freieDecke(s); if (d >= 0) { if (!handle(TU.DECKE, d * 4 + s)) ruettle(`decke${d}`); } else ruettle(`stapel${s}`);
    }
  }
  function freieDecke(s) { const D = state.S.decken; let d = D.findIndex((x) => !x); if (d >= 0) return d; const jetzt = state.S.wetter.art; let w = 1e9; D.forEach((x, i) => { if (x.art === s) return; const v = (x.art === jetzt ? 1e6 : 0) - x.seit; if (v < w) { w = v; d = i; } }); return d; }
  const alleLos = () => { for (const id of [...griffe.keys()]) griffAus(id, true); for (const t of [...tasten.keys()]) tasteAus(t); };

  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const zeitVonE = (event) => (event.timeStamp > 0 ? event.timeStamp : performance.now());
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || !canvas || !L) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    griffAn(event.pointerId, ...ortIm(event), zeitVonE(event), event.pointerType !== "mouse");
  });
  window.addEventListener("pointermove", (event) => {
    if (!griffe.has(event.pointerId) || state.endet) return;
    const l = event.getCoalescedEvents?.() || []; if (l.length > 1) for (const e of l) griffZug(event.pointerId, ...ortIm(e), zeitVonE(e)); else griffZug(event.pointerId, ...ortIm(event), zeitVonE(event));
  });
  window.addEventListener("pointerup", (event) => griffAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => griffAus(event.pointerId, true));
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // ---------------------------------------------------------------------------
  // Tasten
  // ---------------------------------------------------------------------------
  // Linke oder obere Box: A S D die Räder, F tanken, G wischen und Schnauze, H los.
  // Rechte oder untere: Q W E, R, T, Z (auf englischen Tastaturen Y). Eine
  // Taste macht am Rad, was gerade dran ist: halten schraubt, ein Druck zieht
  // das lose alte weg, der nächste setzt ein neues auf und schraubt, solange
  // man hält. 1 2 3 legen einen Reifen in eine Decke.
  const tasten = new Map();
  const TASTEN = { KeyA: [0, "rad", 0], KeyS: [0, "rad", 1], KeyD: [0, "rad", 2], KeyF: [0, "tank"], KeyG: [0, "wisch"], KeyH: [0, "los"], KeyQ: [1, "rad", 0], KeyW: [1, "rad", 1], KeyE: [1, "rad", 2], KeyR: [1, "tank"], KeyT: [1, "wisch"], KeyZ: [1, "los"], KeyY: [1, "los"], Digit1: [-1, "decke", 0], Digit2: [-1, "decke", 1], Digit3: [-1, "decke", 2] };
  function tasteAn(p, was, i) {
    const S = state.S; if (was === "decke") { if (kern.sorteDa(S, i)) { const d = freieDecke(i); if (d >= 0) handle(TU.DECKE, d * 4 + i); } return; }
    const q = S.platz[p]; if (!q || !kern.steht(S, q)) return; const c = p * 8 + (i || 0);
    if (was === "los") handle(TU.LOS, p * 8); else if (was === "tank") handle(TU.TANK_AN, p * 8);
    else if (was === "wisch") { const f = q.brennt.findIndex(Boolean), d = q.dreck.findIndex(Boolean); if (f >= 0) handle(TU.WISCH, p * 8 + kern.BREMSE + f); else if (q.lache) handle(TU.WISCH, p * 8 + kern.PFUETZE); else if (d >= 0) handle(TU.WISCH, p * 8 + d); else if (q.nase === 1) handle(TU.NASE_WEG, p * 8); else if (q.nase === 2) handle(TU.NASE_AN, p * 8); }
    else if (q.rad[i]) {
      const r = q.rad[i], art = kern.sorteIn(S, 2); if (q.brennt[i]) { handle(TU.WISCH, p * 8 + kern.BREMSE + i); return; }
      if (!r.da) { let d = kern.besteDecke(S, art); if (d < 0) d = kern.besteDecke(S, art, false); if (d < 0) { ruettle("stapel" + art); return; } if (handle(TU.RAD_AN + i, p * 8 + d)) handle(TU.MUTTER_AN, c); }
      else if (!r.mutter && (!r.gut || r.art !== art || !r.warm)) handle(TU.RAD_WEG, c); else handle(TU.MUTTER_AN, c);
    }
  }
  function tasteAus(t) { const w = TASTEN[t]; if (!tasten.delete(t) || !w || !state.S) return; const q = w[0] >= 0 ? state.S.platz[w[0]] : null; if (!q) return; if (w[1] === "tank" && q.tankt) handle(TU.TANK_AUS, w[0] * 8); else if (w[1] === "rad" && q.rad[w[2]]?.dreht) handle(TU.MUTTER_AUS, w[0] * 8 + w[2]); }
  document.addEventListener("keydown", (event) => {
    const w = TASTEN[event.code]; if (!w && event.code !== "Space") return; if (event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return; event.preventDefault(); if (event.repeat) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    if (!w) return; tasten.set(event.code, true); tasteAn(...w);
  });
  document.addEventListener("keyup", (event) => tasteAus(event.code));
  window.addEventListener("blur", () => alleLos());

  // ---------------------------------------------------------------------------
  // Die zeigende Hand – in den ersten Runden
  // ---------------------------------------------------------------------------
  let hinweis = null;
  const SATZ = { los: "Halten, bis es klackt", radweg: "Rad wegziehen", radan: "Neues Rad auf die Nabe ziehen", fest: "Halten, bis es klackt", tank: "Halten bis zum Messingring", scheibe: "Sauber wischen", ampel: "Fertig: Schick ihn los", decke: "Antippen: wärmt einen neuen Reifen", feuer: "Flammen auswischen", lache: "Pfütze wegwischen", naseweg: "Kaputte Schnauze abziehen", nasean: "Neue Schnauze ansetzen" };
  function hinweisTakt(S) {
    hinweis = null; if (!state.neuling || state.phase !== "spiel" || state.endet || state.autopilot || griffe.size) { if (griffe.size && state.ratWas) state.ratSeit = state.zeit; return; }
    const r = kern.rat(S); if (!r) { state.ratWas = ""; return; } const key = `${r.was}${r.platz}${r.i}`; if (key !== state.ratWas) { state.ratWas = key; state.ratSeit = state.zeit; }
    const wart = state.gekonnt.has(r.was) ? 2.6 : 0.35; if (state.zeit - Math.max(state.ratSeit, state.tatSeit) < wart) return; const q = r.platz >= 0 ? S.platz[r.platz] : null, F = q ? FIGUR[q.typ] : null, l = L.box[0].l;
    let a = null, b = null; if (["los", "fest", "radweg", "feuer"].includes(r.was)) a = ort(r.platz, F.naben[r.i]); else if (r.was === "radan") { a = [L.decke[r.d].mx, L.decke[r.d].my]; b = ort(r.platz, F.naben[r.i]); } else if (r.was === "tank") a = ort(r.platz, F.tank); else if (r.was === "scheibe") a = ort(r.platz, F.scheibe); else if (r.was === "ampel") a = [L.box[r.platz].ampel.mx, L.box[r.platz].ampel.my]; else if (r.was === "decke") a = [L.stapel[r.sorte].mx, L.stapel[r.sorte].my]; else if (r.was === "lache") a = [L.box[r.platz].x + l / 2, L.box[r.platz].u]; else if (r.was === "naseweg") a = ort(r.platz, F.nase); else if (r.was === "nasean") { a = [L.staender.mx, L.staender.my]; b = ort(r.platz, F.nase); }
    if (r.was === "radweg") b = [a[0] - l * 0.32, a[1] + l * 0.2]; if (r.was === "naseweg") b = [a[0] + l * 0.05, a[1] + l * 0.28]; if (a) hinweis = { was: r.was, a, b, t: state.zeit - Math.max(state.ratSeit, state.tatSeit) - wart };
  }
  function maleHinweis() {
    const H = hinweis; if (!H || state.stumm) return; const l = L.box[0].l, gr = l * 0.2, um = 1.7, t = H.t % um, ein = Math.min(1, H.t / 0.2); let [x, y] = H.a, druck = 0, a = ein;
    if (H.b) { const k = weich((t - 0.3) / 0.8); x = lerp(H.a[0], H.b[0], k); y = lerp(H.a[1], H.b[1], k); druck = t > 0.15 && t < 1.35 ? 1 : 0; a *= t > 1.4 ? 1 - (t - 1.4) / 0.3 : Math.min(1, t / 0.15); }
    else if (["scheibe", "feuer", "lache"].includes(H.was)) { x += Math.sin(H.t * 9) * l * 0.07; druck = 1; } else druck = H.was === "ampel" || H.was === "decke" ? (t % 0.85 < 0.35 ? 1 : 0) : t > 0.25 && t < 1.35 ? 1 : 0;
    if (druck) bild("weich", x, y, gr * 1.3, { f: [1, 0.95, 0.7], a: 0.5 * a, plus: true }); const s = druck ? 0.92 : 1.06; bild("hand", x, y, gr * 0.62 * s, { ax: 0.7, ay: 0.03, a: a * 0.97, hell: true, dreh: -0.3 });
    const g1 = clamp(l * 0.055, 16, 30), halb = Math.min(L.W * 0.48, SATZ[H.was].length * g1 * 0.31 + g1), tx = clamp(H.a[0], halb, L.W - halb); schrift(SATZ[H.was], tx, Math.max(L.oben + 60, (H.b ? Math.min(H.a[1], H.b[1]) : H.a[1]) - l * 0.23), g1, "#ffffff", { a: ein, funk: true });
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) { if (kern.tu(S, e.art, e.p)) meldeZug(e.art, e.p); nachTat(S); }
      kern.schritt(S); if (S.ereignis.length) nachTat(S);
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich die Box selbst vor – nie mit den ersten Wagen, sonst meint man, die eigene
  // Runde laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist der Betrieb im Regen.
  const DEMO_SAATEN = [12, 7, 2, 10], DEMO_S = 32; let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length), demoDa = false;
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), P = kern.pilotNeu({ guete: "geuebt", saat, lern: 0, denk: 0.4, fehler: 0, tank: 0 });
    for (let n = 0; n < 9000 && !S.aus && S.wetter.art !== kern.REGEN; n += 1) { for (const e of kern.pilot(S, P)) kern.tu(S, e.art, e.p); kern.schritt(S); }
    S.ereignis.length = 0; state.demo = { S, P, rest: 0, bis: S.tick + DEMO_S * HZ }; abgleichen(S);
  }
  function demoTakt(dt) {
    if (!demoDa || !L) return; if (!state.demo || state.demo.S.aus || state.demo.S.tick > state.demo.bis) demoNeu();
    const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 8); while (D.rest >= 1) { D.rest -= 1; for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); if (D.S.ereignis.length) ereignisse(D.S); if (!state.demo) return; }
  }
  function nebenbei(dt) {
    const S = lauf(); if (!S || !L) return; const w = S.wetter.art; state.nass = naeher(state.nass, w === kern.REGEN ? 1 : 0, dt * 0.9); state.schnee = naeher(state.schnee, w === kern.SPIKES ? 1 : 0, dt * 0.9);
    const N = S.naechst, k = N && N.art ? weich(1 - (N.ab - S.tick) / (18 * HZ)) : 0; state.wolke = naeher(state.wolke, Math.max(w ? (N && !N.art ? 1 - weich(1 - (N.ab - S.tick) / (18 * HZ)) * 0.6 : 1) : 0, k), dt * 1.5);
    teileTakt(dt); fluegeTakt(dt); hinweisTakt(state.S); kulissenTakt(S);
    for (let p = 0; p < 2; p += 1) { const q = S.platz[p]; if (!q || S.aus) continue;
      if (kern.steht(S, q)) q.dreck.forEach((d, i) => { if (!d || Math.random() > dt * 1.1) return; const F = FIGUR[q.typ].scheibe, l = L.box[p].l, [x, y] = ort(p, [F[0] + FLECK[i][0] * F[2], F[1] - FLECK[i][1] * F[3]]); staub(TROPFEN, x + (Math.random() - 0.5) * l * 0.04, y + l * 0.035, 0, 0, 0.7, l * 0.011, { boden: L.box[p].u, f: [0.42, 0.33, 0.25] }); });
      q.rad.forEach((v, i) => { if (!v.da || !v.gut || v.warm || Math.random() > dt * 9) return; const N = FIGUR[q.typ].naben[i], R = N[2] * L.box[p].l, [x, y] = ort(p, N); staub(DAMPF, x + (Math.random() - 0.5) * R * 1.7, y - R * (0.2 + 0.6 * Math.random()), (Math.random() - 0.5) * R * 0.2, R * 0.9, 1.3, R * 0.26); });
      if (q.brennt.some(Boolean) && Math.random() < dt * 14) { const i = q.brennt.findIndex(Boolean), [x, y] = ort(p, FIGUR[q.typ].naben[i]); if (kern.steht(S, q)) staub(RAUCH, x, y - L.box[p].l * 0.12, (Math.random() - 0.5) * 20, -L.box[p].l * 0.3, 1, L.box[p].l * 0.05); } if (kern.steht(S, q) && laune(q) < 0.25 && Math.random() < dt * 5) { const [x, y] = ort(p, FIGUR[q.typ].fahrer); staub(DAMPF, x, y - L.box[p].l * 0.24, (Math.random() - 0.5) * 30, -L.box[p].l * 0.2, 0.7, L.box[p].l * 0.03); } }
  }
  function takt(dt) {
    state.zeit += dt; if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt); else if (state.phase === "spiel" && !state.endet) spielTakt(dt); nebenbei(dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); if (state.endet && state.zeit - state.endet > schlussDauer(state.grund) - 0.2) { if (state.phase === "zuschauen") zuschauenTakt(); return; } vorladen(); takt(dt); zeichnen(); gueteTakt(dt); }
  // Zu langsam? Dann lieber etwas weniger scharf als ruckelig.
  let langsam = 0, geprueft = 0;
  function gueteTakt(dt) { if (!alles || document.hidden) return; geprueft += 1; if (geprueft < 40) return; langsam = Math.max(0, langsam + (dt > 1 / 42 ? 1 : -0.6)); if (langsam > 50 && M.stufe > 0.5) { M.stufe *= 0.8; langsam = 0; geprueft = 0; messen(true); } }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und aus denselben Handlungen entsteht derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 256), c = z.c - nr * 256, l = [];
    if (nr > zugErwartet) { const vorher = []; let rest = Math.max(0, Math.round(z.b || 0)); for (let i = 1; i <= ZUG_VORHER && rest > 0; i += 1) { const w = rest % STELLE; rest = Math.floor(rest / STELLE); if (!w) break; const v = (w - 1) / 2; vorher.push({ code: v % 256, a: z.a - Math.floor(v / 256) }); } for (let i = Math.min(nr - zugErwartet, vorher.length); i >= 1; i -= 1) l.push({ nr: nr - i, code: vorher[i - 1].code, a: vorher[i - 1].a, t: z.t }); }
    if (nr >= zugErwartet) { l.push({ nr, code: c, a: z.a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; const art = Math.floor(e.code / 16); if (art) { kern.tu(S, art, e.code % 16); nachTat(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); kern.schritt(state.S); if (state.S.ereignis.length) nachTat(state.S); }
  function neuAufbauen() { const bis = state.S.tick; state.stumm = true; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); state.stumm = false; abgleichen(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug;
    // Vorgespult: Bis kurz davor wird ohne Bild und Ton gerechnet.
    if (ziel - state.S.tick > 200) { state.stumm = true; for (let n = 0; n < 9000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); state.stumm = false; abgleichen(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden();
    if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; abgleichen(state.S); gesehen = 0; shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel"; state.demo = null; state.rest = 0; ladeEl?.remove(); ladeEl = null; state.ansage = null; abgleichen(state.S); gesehen = 0; state.tatSeit = state.zeit;
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START, 0); kulissenAn(); zittern(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, gekonnt: new Set(), ratSeit: 0, ratWas: "", tatSeit: 0, licht: 0, lichtAlt: 0, lichtSeit: -9, nass: 0, schnee: 0, wolke: 0, ansage: null, zugNr: 0, zugVerlauf: [], stumm: false, zerfall: false }); posten = { art: "", t0: -99 };
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    griffe.clear(); tasten.clear(); hinweis = null; wackel.clear(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt bxs-prompt", "Räder wechseln, tanken, putzen und raus damit. Fährt einer unfertig los oder wartet zu lange, ist Schluss.");
    shell.play.append(promptEl, buildPlatz()); view.cssW = 0; view.cssH = 0;
    if (!demoDa) { ladeEl = shell.el("div", "bxs-laden"); ladeEl.append(shell.el("div", "bxs-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = !bereit; }
    messen(true); if (demoDa) demoNeu();
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0, ersteBilder = null, alles = false;
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  // Ab dem ersten Schwung startet ein Tipp die Runde; die Vorführung wartet noch auf ihre Bilder.
  function geladen() {
    bereit = true; if (promptEl) promptEl.hidden = false;
    ladeListe(DEMO_BILDER, 6).then(() => { demoDa = true; ladeEl?.remove(); ladeEl = null; if (state.phase === "bereit") demoNeu(); return ladeListe(DANN.filter((n) => !DEMO_BILDER.includes(n)), 3); }).then(() => { alles = true; });
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); };
    window.requestAnimationFrame(weiter);
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS, 0)) meldeZug(TU.SCHLUSS, 0); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    kulissenAus(); state.phase = "ende"; const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      rechnung: S.bedient ? [{ was: S.bedient === 1 ? "1 Wagen" : `${S.bedient} Wagen`, punkte: S.grundpunkte }, S.tempo ? { was: "Tempo", punkte: S.tempo } : null].filter(Boolean) : null,
      detail: [warum(S), S.schnellster ? `schnellster Stopp ${(S.schnellster / HZ).toFixed(1).replace(".", ",")} s` : ""].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Boxenstopp", area: "geschwindigkeit", accent: "#D8362A", accentDark: "#7a1a14", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "pitStop", fassung: "z2", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "pitStop", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null; }
  startRun();
  ersteBilder = ladeListe(ERST, 6, ladeStand).then(geladen);
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  window.addEventListener("resize", () => { sicher = null; messen(); });
  window.addEventListener("orientationchange", () => { sicher = null; messen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Welt als Text: die ersten n Wagen – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = state.S.W, l = []; for (let i = 1; i <= n; i += 1) { const q = kern.wagen(W, i); l.push(`${i} ${q.typ} ${q.alt}/${q.platt} ${q.soll} ${q.dreck.join("")} ${q.nase} ${q.feuer} ${q.abstand}`); } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappBoxenstopp = {
    K, kern, state, view, M, FIGUR, takt, zeichnen, losGehts, kursText, warum: () => warum(state.S), messen, plan: () => L, bereit: () => bereit, alles: () => alles, abgleichen: () => abgleichen(state.S),
    probe: (was) => szeneAn(was, 0), ort, ziel: (x, y) => zieleBei(x, y), flecken: FLECK,
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
