/*
 * vier-kern.js – Der Kern der Spiele zu viert: alles ohne Bild und ohne Netz.
 * ---------------------------------------------------------------------------
 * Vier Kinder, zwei Tablets, zwei an jedem: Platz 0 und 1 sitzen links und
 * rechts am Tablet a, Platz 2 und 3 links und rechts am Tablet b. Wo niemand
 * sitzt, spielt Robi (der Computer) – so geht es auch zu dritt, zu zweit und
 * an einem einzigen Tablet.
 *
 * Hier steht, was beide Tablets und die Prüfung in Node gleich rechnen:
 *   – der Ablauf (lageVon, darf): Plätze → Karte → Bereit → Runde →
 *     Ergebnis → Karte. Er steht als Züge in der Datenbank (zwei.js).
 *   – der Platztausch: nach jeder zweiten Runde tauschen zwei Kinder; nach
 *     sechs Runden sass jede einmal neben jeder.
 *   – der Zufall aus einer Saat, die Effekte, das Packen für die Leitung.
 *   – die Probe (probe): eine ganze Runde nur mit Robis, ohne Bild.
 *
 * Die Züge:
 *   P2:3,1    auf Platz 2 sitzt Tier 3, knifflig (0 leicht, 1 knifflig)
 *   P2:c      auf Platz 2 spielt Robi
 *   Fa        am Tablet a sind alle Plätze gewählt
 *   V         zurück zu den Plätzen
 *   Ka:3210   die Sterne, die Tablet a von früher kennt
 *   E4        Etappe 4 beginnt (von der Karte oder vom Ergebnis)
 *   B2        Platz 2 ist bereit
 *   Z         zurück zur Karte
 *   R7:2,140  Runde 7 ist aus: zwei Sterne, 140 Punkte
 */
(() => {
  "use strict";

  const TIERE = ["Fuchs", "Bär", "Hase", "Eule", "Katze", "Igel", "Waschbär", "Reh"];
  const ROBI = 8;
  const klemm = (x, von, bis) => Math.min(bis, Math.max(von, x));
  const misch = (a, b, f) => a + (b - a) * f;

  // Ein Zufall aus einer Saat: überall dieselbe Folge.
  function zufall(saat) {
    let s = (Number(saat) || 1) >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Derselbe Zufall, dessen Stand in der Welt mitreist (w.z).
  function wuerfel(w) {
    w.z = ((Number(w.z) || 1) + 0x6d2b79f5) >>> 0;
    let t = w.z;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function mischen(liste, rnd) {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }

  // Ein Effekt (Platsch, Glitzer, Klang), den beide Tablets genau einmal
  // zeigen: Er reist nummeriert in der Welt mit, die letzten zehn.
  function effekt(w, art, ...daten) {
    w.fn = (w.fn || 0) + 1;
    w.fx = [...(w.fx || []), [w.fn, art, ...daten]].slice(-10);
  }

  // ---------------------------------------------------------------------------
  // Für die Leitung: Die Datenbank nimmt dort nur Ziffern, Komma, | und ;
  // ---------------------------------------------------------------------------
  const KURZ = ["-", "[", "]", ".", "{", "}", "\"", ":", "true", "false"];
  const KURZ_NR = new Map(KURZ.map((z, i) => [z, i]));
  function packe(wert) {
    const text = JSON.stringify(wert, (_, v) => (typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v));
    let raus = "";
    for (let i = 0; i < text.length; i += 1) {
      const z = text[i];
      if ((z >= "0" && z <= "9") || z === ",") raus += z;
      else if (KURZ_NR.has(z)) raus += `|${KURZ_NR.get(z)}`;
      else {
        const nr = text.charCodeAt(i);
        raus += nr < 1000 ? `;${String(nr).padStart(3, "0")}` : `;;${String(nr).padStart(5, "0")}`;
      }
    }
    return raus;
  }
  function entpacke(text) {
    const t = String(text || "");
    if (!t) return null;
    let raus = "";
    for (let i = 0; i < t.length; i += 1) {
      const z = t[i];
      if (z === "|") { raus += KURZ[Number(t[i + 1])]; i += 1; } else if (z === ";" && t[i + 1] === ";") { raus += String.fromCharCode(Number(t.slice(i + 2, i + 7))); i += 6; } else if (z === ";") { raus += String.fromCharCode(Number(t.slice(i + 1, i + 4))); i += 3; } else raus += z;
    }
    try { return JSON.parse(raus); } catch { return null; }
  }

  // ---------------------------------------------------------------------------
  // Der Ablauf
  // ---------------------------------------------------------------------------
  const geraetVon = (platz) => (platz < 2 ? "a" : "b");
  const plaetzeVon = (sitz) => (sitz === "b" ? [2, 3] : [0, 1]);
  const FREI = () => ({ art: "frei", tier: -1, stufe: 0 });
  const COMPUTER = () => ({ art: "computer", tier: ROBI, stufe: 1 });

  // Wer mit wem tauscht: der Reihe nach, jedes Mal nur zwei Kinder. So
  // bleiben alle in Bewegung, und jede sitzt einmal neben jeder.
  const TAUSCHE = [[1, 2], [0, 2], [1, 3], [0, 3]];
  function tauschFuer(l, zwei) {
    const kind = (s) => l.leute[l.sitz[s]].art === "kind";
    if (zwei) {
      for (let i = 0; i < TAUSCHE.length; i += 1) {
        const [x, y] = TAUSCHE[(l.tausche + i) % TAUSCHE.length];
        if (!kind(x) && !kind(y)) continue;
        const nach = [0, 1, 2, 3].map((s) => kind(s === x ? y : s === y ? x : s));
        // An jedem Tablet bleibt immer mindestens ein Kind.
        if ((nach[0] || nach[1]) && (nach[2] || nach[3])) return [x, y];
      }
    }
    if (kind(0) && kind(1)) return [0, 1];
    if (zwei && kind(2) && kind(3)) return [2, 3];
    return null;
  }

  function anfang(etappen, allein) {
    return {
      dran: "beide", ende: null, phase: "platz", allein,
      // Vier Kinder (leute) auf vier Plätzen (sitz[platz] = welches Kind).
      leute: [FREI(), FREI(), allein ? COMPUTER() : FREI(), allein ? COMPUTER() : FREI()],
      sitz: [0, 1, 2, 3],
      fertig: { a: false, b: allein },
      sterne: Array(etappen).fill(0), punkte: Array(etappen).fill(0), kennt: { a: false, b: allein },
      etappe: 0, nr: 0, bereit: [false, false, false, false],
      ergebnis: null, runden: 0, tausche: 0, tausch: null, getauscht: null,
    };
  }

  const amPlatz = (l, platz) => l.leute[l.sitz[platz]];
  const offen = (l, i) => i === 0 || (i < l.sterne.length && (l.sterne[i] > 0 || l.sterne[i - 1] > 0));
  const alleBereit = (l) => [0, 1, 2, 3].every((s) => l.bereit[s] || amPlatz(l, s).art !== "kind");

  function darf(l, zug, sitz) {
    const z = String(zug);
    let m = /^P([0-3]):(c|f|([0-7]),([01]))$/.exec(z);
    if (m) {
      const platz = Number(m[1]);
      if (!["platz", "bereit"].includes(l.phase)) return false;
      if (geraetVon(platz) !== sitz) return false;
      if (l.phase === "bereit" && m[2] === "f") return false;
      if (m[3] !== undefined) {
        const tier = Number(m[3]);
        const ich = amPlatz(l, platz);
        if (l.leute.some((p) => p !== ich && p.art === "kind" && p.tier === tier)) return false;
        if (ich.art === "kind" && ich.tier === tier && ich.stufe === Number(m[4])) return false;
      } else if (m[2] === "c") {
        const andere = plaetzeVon(sitz).filter((s) => s !== platz);
        if (l.phase === "bereit" && !andere.some((s) => amPlatz(l, s).art === "kind")) return false;
        if (amPlatz(l, platz).art === "computer") return false;
      }
      return true;
    }
    if (z === "Fa" || z === "Fb") return l.phase === "platz" && z[1] === sitz && !l.fertig[sitz] && plaetzeVon(sitz).some((s) => amPlatz(l, s).art === "kind");
    if (z === "V") return l.phase === "karte" || l.phase === "ergebnis";
    m = /^K([ab]):([0-3]{1,30})$/.exec(z);
    if (m) return m[1] === sitz && !l.kennt[sitz];
    m = /^E(\d{1,2})$/.exec(z);
    if (m) return ["karte", "ergebnis"].includes(l.phase) && Number(m[1]) < l.sterne.length && offen(l, Number(m[1]));
    m = /^B([0-3])$/.exec(z);
    if (m) return l.phase === "bereit" && geraetVon(Number(m[1])) === sitz && amPlatz(l, Number(m[1])).art === "kind" && !l.bereit[Number(m[1])];
    if (z === "Z") return ["bereit", "runde", "ergebnis"].includes(l.phase);
    m = /^R(\d{1,4}):([0-3]),(\d{1,6})$/.exec(z);
    if (m) return l.phase === "runde" && Number(m[1]) === l.nr && sitz === "a";
    return false;
  }

  function ziehe(l, zug) {
    const z = String(zug);
    let m = /^P([0-3]):(c|f|([0-7]),([01]))$/.exec(z);
    if (m) {
      const platz = Number(m[1]);
      const wer = l.sitz[platz];
      if (m[3] !== undefined) l.leute[wer] = { art: "kind", tier: Number(m[3]), stufe: Number(m[4]) };
      else l.leute[wer] = m[2] === "c" ? COMPUTER() : FREI();
      if (l.phase === "platz") l.fertig[geraetVon(platz)] = false;
      else if (alleBereit(l)) l.phase = "runde";
      return;
    }
    if (z[0] === "F") {
      l.fertig[z[1]] = true;
      if (l.fertig.a && l.fertig.b) {
        l.leute = l.leute.map((p) => (p.art === "frei" ? COMPUTER() : p));
        l.phase = "karte";
      }
      return;
    }
    if (z === "V") {
      l.phase = "platz";
      l.fertig = { a: false, b: l.allein };
      // Robi steht nur dort auf, wo wieder ein Kind Platz nehmen kann.
      l.leute = l.leute.map((p, i) => (p.art === "computer" && !(l.allein && l.sitz.indexOf(i) > 1) ? FREI() : p));
      l.ergebnis = null;
      l.tausch = null;
      l.getauscht = null;
      return;
    }
    m = /^K([ab]):([0-3]{1,30})$/.exec(z);
    if (m) {
      l.kennt[m[1]] = true;
      [...m[2]].forEach((s, i) => { if (i < l.sterne.length) l.sterne[i] = Math.max(l.sterne[i], Number(s)); });
      return;
    }
    if (z[0] === "E") {
      l.etappe = Number(z.slice(1));
      l.nr += 1;
      l.bereit = [false, false, false, false];
      l.getauscht = null;
      if (l.tausch) {
        const [x, y] = l.tausch;
        [l.sitz[x], l.sitz[y]] = [l.sitz[y], l.sitz[x]];
        l.getauscht = l.tausch;
        l.tausche += 1;
        l.tausch = null;
      }
      l.ergebnis = null;
      l.phase = "bereit";
      return;
    }
    if (z[0] === "B") {
      l.bereit[Number(z[1])] = true;
      if (alleBereit(l)) l.phase = "runde";
      return;
    }
    if (z === "Z") { l.phase = "karte"; l.ergebnis = null; return; }
    m = /^R(\d{1,4}):([0-3]),(\d{1,6})$/.exec(z);
    if (m) {
      const sterne = Number(m[2]);
      const vorher = l.sterne[l.etappe];
      const neuOffen = l.etappe + 1 < l.sterne.length && !offen(l, l.etappe + 1) && sterne > 0;
      l.sterne[l.etappe] = Math.max(vorher, sterne);
      l.punkte[l.etappe] = Math.max(l.punkte[l.etappe], Number(m[3]));
      l.ergebnis = { sterne, punkte: Number(m[3]), vorher, neuOffen };
      l.runden += 1;
      l.phase = "ergebnis";
      if (l.runden % 2 === 0) l.tausch = tauschFuer(l, !l.allein);
    }
  }

  function lageVon(zuege, { etappen, allein = false }) {
    const l = anfang(etappen, allein);
    // Was nicht erlaubt ist (ein doppelter Tipp), zählt nicht.
    for (const z of zuege) {
      const wer = /^P([0-3])/.exec(z) || /^B([0-3])/.exec(z);
      const sitz = wer ? geraetVon(Number(wer[1])) : /^[FK]([ab])/.exec(z)?.[1] || "a";
      if (darf(l, z, sitz)) ziehe(l, z);
    }
    return l;
  }

  // ---------------------------------------------------------------------------
  // Die Probe: eine Runde ohne Bild, nur mit Robis (scripts/pruefen.mjs)
  // ---------------------------------------------------------------------------
  /*
   * logik      das Spiel ohne Bild: etappen, plan, neu, schritt, ereignis,
   *            computer (siehe vier.js, «Was ein Spiel mitbringt»)
   * untaetig   Plätze, an denen niemand etwas tut – damit sich zeigen lässt,
   *            dass es wirklich alle braucht
   * stufen     je Platz 0 leicht, 1 knifflig
   */
  function probe(logik, { etappe = 0, saat = 1, stufen = [1, 1, 1, 1], untaetig = [], hoechstens = 600, takt = logik.takt || 1 / 30, beiSchritt = null } = {}) {
    const leute = stufen.map((stufe, i) => ({ art: "kind", tier: i, stufe }));
    const plan = logik.plan({ etappe, saat, leute });
    const w = logik.neu(plan);
    w.t = 0;
    const ein = [null, null, null, null];
    const merk = [{}, {}, {}, {}];
    let groesse = 0;
    let n = 0;
    for (; w.t < hoechstens * 1000 && !w.ende; n += 1) {
      for (let p = 0; p < 4; p += 1) {
        if (untaetig.includes(p)) continue;
        const tat = logik.computer(plan, w, p, merk[p], takt);
        if (!tat) continue;
        if (tat.s !== undefined) ein[p] = tat.s;
        for (const [art, ...daten] of tat.e || []) logik.ereignis?.(plan, w, p, art, daten);
      }
      logik.schritt(plan, w, ein, takt);
      w.t += takt * 1000;
      if (n % 15 === 0) groesse = Math.max(groesse, packe(w).length);
      beiSchritt?.(w, ein);
    }
    return { sterne: w.ende ? w.ende.sterne : 0, punkte: w.ende?.punkte || 0, ende: Boolean(w.ende), sekunden: Math.round(w.t / 1000), groesse, w, plan };
  }

  // Was der Rahmen sagt (die Aufnahmen: bilder/vier/s-<id>.mp3,
  // scripts/vier-stimme.mjs). Immer ganze Sätze ab drei Wörtern.
  const SAETZE = {
    "platz": "Sucht euch ein Tier aus, links und rechts!",
    "platz-warten": "Gleich geht es los. Wir warten noch auf das andere Tablet.",
    "karte": "Wohin geht die Reise?",
    "bereit": "Drückt alle auf euren Knopf, wenn ihr bereit seid!",
    "tausch": "Platztausch! Schaut, wo euer Tier jetzt sitzt.",
    "gut-3": "Drei Sterne! Ihr seid ein super Team!",
    "gut-2": "Super gemacht, alle zusammen!",
    "gut-1": "Geschafft! Zusammen seid ihr stark.",
    "gut-0": "Oh, fast geschafft! Probiert es gleich nochmal.",
    "fehlt": "Wo ist das andere Tablet?",
  };

  window.LernappVierKern = {
    TIERE, ROBI, SAETZE, klemm, misch, zufall, wuerfel, mischen, effekt, packe, entpacke,
    geraetVon, plaetzeVon, amPlatz, offen, darf, lageVon, probe,
  };
})();
