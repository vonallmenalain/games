/*
 * himmelszauber-flug.js – Der Flug von «Himmelmagie».
 * ---------------------------------------------------------------------------
 * HimmelFlug.starten(leinwand, { spieler, ich, stufe, himmel, bei }) fliegt eine
 * Runde. spieler: ein oder zwei { tier, look, magien, name }. Gezeichnet wird auf
 * eine Leinwand; Punkte, Herzen und Knöpfe gehören der Seite (himmelszauber.js) und
 * kommen über «bei» zurück – was nur ein Tier betrifft, mit seiner Nummer.
 *
 * Gerechnet wird in Welt-Einheiten: Die kürzere Kante des Bildschirms ist
 * 1000 lang. So fliegt es sich auf dem Tablet wie auf dem Handy.
 *
 * Grundsätze:
 *   - Alles lässt sich umfliegen. Nur die Wolkenwand nicht – sie wird
 *     angekündigt, und vorher laden sich beide Magien auf.
 *   - Hinter jedem Hindernis bleibt eine Lücke, durch die das Tier passt.
 *   - Von oben fällt nichts herunter: Alles kommt von vorn und ist zu sehen.
 *   - Solange die Zauberbilder offen sind, läuft die Zeit ganz langsam.
 *   - Knallwolken sagen sich an: Sie blähen sich auf, und ein Kreis zeigt, wie
 *     weit es knallt. Wegfliegen, wegzaubern oder ein Schild – alles hilft.
 *   - Manche Felsen schiessen kleine Knallwolken (schiessen). Der Felsen bleibt
 *     dafür vorn stehen und holt sichtbar Luft; die Wolke fliegt dorthin, wo das
 *     Tier gerade ist, und knallt dort. An einem Schild prallt sie ab, fliegt
 *     zurück und zerlegt den Felsen, der sie geschossen hat.
 *   - Zu zweit fliegt man miteinander: Punkte zählen zusammen, und wer keine
 *     Herzen mehr hat, schwebt in einer Blase, bis das andere Tier sie berührt.
 *     Vorbei ist es erst, wenn beide darin sitzen. Die Schutz-Magie haben zu
 *     zweit beide immer: Sie lädt nie. Dafür prallen auch die Sterne an ihr ab.
 *
 * Zu zweit heisst: an zwei Tablets (himmelzweit.js). Beide rechnen denselben
 * Himmel, und jedes entscheidet über sein eigenes Tier sofort – was es trifft,
 * sammelt, zaubert. Über die Leitung geht nur, was geschieht (nachricht,
 * hoeren): wo das Tier fliegt, wie viele Punkte es geholt hat, und Ereignisse
 * mit einer Nummer, die so lange mitgehen, bis das andere sie bestätigt. Ein
 * langsames Netz ruckelt darum nie am eigenen Finger.
 *   - Neue Dinge setzt nur, wer eröffnet hat (LEITER); er gibt auch das Tempo
 *     des Himmels vor, das andere Tablet gleitet sanft auf seinen Weg.
 *   - Orte reisen in der Welt (x + weg), nicht am Bildschirm. So liegt ein
 *     Stein auf beiden Tablets am selben Ort, auch wenn das eine hinterherhinkt.
 *   - Beide sehen einen gleich hohen Himmel. Auf dem breiteren Bildschirm reicht
 *     er weiter nach rechts, auf dem hochkant gehaltenen kommt oben und unten
 *     noch Himmel dazu. Fliegen kann man nur, wo beide es sehen.
 *   - Wer neu lädt, bekommt vom anderen alles noch einmal.
 */
(() => {
  const B = window.HimmelBild;

  const MAGIEN = [
    { id: "wasser", name: "Wasser", farbe: "#2fa8f0", zauber: [
      { name: "Wasserstrahl", hilft: "wolke" }, { name: "Riesenwelle", hilft: "stein" }, { name: "Wasserblase", hilft: "alles" }] },
    { id: "sturm", name: "Sturm", farbe: "#8f86b8", zauber: [
      { name: "Windstoss", hilft: "wolke" }, { name: "Wirbelwind", hilft: "stein" }, { name: "Rückenwind", hilft: "alles" }] },
    { id: "feuer", name: "Feuer", farbe: "#ff6a2b", zauber: [
      { name: "Sonnenhitze", hilft: "wolke" }, { name: "Feuerball", hilft: "stein" }, { name: "Feuerflügel", hilft: "alles" }] },
    { id: "eis", name: "Eis", farbe: "#5cc6f2", zauber: [
      { name: "Schneezauber", hilft: "wolke" }, { name: "Einfrieren", hilft: "stein" }, { name: "Eisschild", hilft: "alles" }] },
    { id: "regenbogen", name: "Regenbogen", farbe: "#d264e0", zauber: [
      { name: "Zuckerwatte", hilft: "wolke" }, { name: "Regenbogen\u00adschild", hilft: "alles" }, { name: "Regenbogen\u00adbahn", hilft: "alles" }] },
  ];

  /*
   * Die Stufen. v: Tempo am Anfang und bei 100 Punkten (Einheiten je Sekunde).
   * luft: Abstand zwischen zwei Aufgaben. was: wie oft welche Aufgabe kommt.
   * pendel: welcher Teil der Wolken und Steine auf und ab schwebt.
   */
  const STUFEN = [
    { v: [385, 500], luft: [400, 280], was: { sterne: 3, wolke: 5, stein: 5, tor: 1, fels: 3, schuetze: 3, knall: 2 }, pendel: 0.2 },
    { v: [415, 535], luft: [370, 260], was: { sterne: 3, wolke: 5, stein: 5, tor: 2, fels: 3, schuetze: 3, knall: 3 }, pendel: 0.4 },
    { v: [440, 570], luft: [340, 230], was: { sterne: 2, wolke: 4, stein: 4, tor: 3, fels: 3, schuetze: 4, knall: 3 }, pendel: 0.5 },
    { v: [462, 600], luft: [325, 215], was: { sterne: 2, wolke: 4, stein: 5, tor: 3, fels: 4, schuetze: 4, knall: 4 }, pendel: 0.7 },
    { v: [510, 670], luft: [290, 190], was: { sterne: 2, wolke: 3, stein: 4, tor: 4, fels: 4, schuetze: 5, knall: 4 }, pendel: 0.8 },
  ];
  // Die Himmel. Jede Stufe hat ihren eigenen (1 … 5); wer Stufe 3 geschafft
  // hat, sucht sich im Stall einen aus. bank: Farbe der Wolken vorn.
  const HIMMEL = [
    { name: "Morgen\u00adhimmel", bank: "#ffd3c4", funke: "#fff3c8" },
    { name: "Sommer\u00adhimmel", bank: "#ffffff", funke: "#ffffff" },
    { name: "Gewitter\u00adhimmel", bank: "#8386ad", funke: "#cfd6ff" },
    { name: "Sternen\u00adnacht", bank: "#5b74b4", funke: "#c4f5ff" },
    { name: "Regenbogen\u00adreich", bank: "#efc6ff", funke: "#ffe3fb" },
    { name: "Mond\u00adhimmel", bank: "#6a62a8", funke: "#e4dcff" },
    { name: "Zucker\u00adhimmel", bank: "#ffc9df", funke: "#fff0a8" },
    { name: "Planeten\u00adhimmel", bank: "#8f74bd", funke: "#a8f3ff" },
  ];
  const ZIEL = 100;
  // Sekunden, bis eine Magie wieder voll ist. Ein Schild hält nur 5 davon: Wer
  // sich nur versteckte, käme sonst mit zwei Magien ohne Lücke durch.
  const LADEN = [6, 6, 18];
  const SCHILD = 5;
  const IMMER = 3; // so lange steht die Schutz-Magie – danach geht sie gleich wieder auf
  const FARBEN = ["#ff5fa8", "#12b8a4"]; // wer eröffnet hat, wer dazukam
  // Zu zweit sammeln zwei und helfen einander. Darum gibt es die nächste Stufe
  // erst bei 200 Punkten (hundert für jedes Kind), und es ist mehr los: etwas schneller, etwas
  // dichter, mehr Felsen. Aus der Blase kommt man mit herzen zurück.
  const PAAR = { ziel: 200, v: 1.1, luft: 0.62, fels: 1, herzen: 1, warten: 3, pause: 0.8 };
  // Eine Knallwolke: so weit reicht der Knall (gemalt und wirklich – auch hier
  // tut ein Streifen nicht weh), so lange vorher bläht sie sich auf.
  const KNALL = { rand: 335, trifft: 292, lunte: 1.9, vor: 205, sterne: 4 };
  // Die kleine, die ein Felsen schiesst.
  const KNALLKLEIN = { rand: 190, trifft: 160, sterne: 2 };
  const knallVon = (o) => (o.klein ? KNALLKLEIN : KNALL);
  // Der Felsen, der schiesst. Je Stufe: wie viele Schüsse, wie viele Sekunden
  // dazwischen, wie schnell. holt: so lange holt er vor jedem Schuss Luft.
  // mund: wo im Bild die Öffnung ist, von der Mitte aus.
  const SCHUSS = { viel: [2, 2, 3, 3, 4], pause: [1.75, 1.6, 1.5, 1.35, 1.2], tempo: [560, 610, 660, 710, 770], holt: 0.8, mund: [-0.39, 0.09], rand: 165, nah: 260 };
  const BUNT = ["#ff5a6e", "#ff9f2e", "#ffe04a", "#4fd67c", "#43a9ff", "#a566f5"];

  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const zwischen = (a, b, t) => a + (b - a) * t;
  const sanft = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };
  const zufall = (a, b) => a + Math.random() * (b - a);
  const eins = (liste) => liste[(Math.random() * liste.length) | 0];

  // --- Kleine vorgemalte Bilder für die Funken -------------------------------------
  const malVorrat = new Map();
  function punktBild(farbe, art = "licht") {
    const s = `${art}${farbe}`;
    if (malVorrat.has(s)) return malVorrat.get(s);
    const c = B.leinwand(64, 64); const x = c.getContext("2d");
    x.translate(32, 32);
    if (art === "licht") {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 31);
      g.addColorStop(0, "#fff"); g.addColorStop(0.22, farbe); g.addColorStop(1, `${farbe}00`);
      x.fillStyle = g; x.fillRect(-32, -32, 64, 64);
    } else if (art === "tropfen") {
      const g = x.createRadialGradient(-6, -8, 2, 0, 0, 24);
      g.addColorStop(0, "#fff"); g.addColorStop(0.35, farbe); g.addColorStop(1, farbe);
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, 20, 0, 7); x.fill();
    } else if (art === "flocke") {
      x.strokeStyle = farbe; x.lineWidth = 5; x.lineCap = "round";
      for (let i = 0; i < 6; i += 1) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -25); x.moveTo(-7, -21); x.lineTo(0, -14); x.lineTo(7, -21); x.stroke(); }
    } else if (art === "splitter") {
      x.fillStyle = farbe; x.beginPath(); x.moveTo(-6, -26); x.lineTo(12, -4); x.lineTo(2, 24); x.lineTo(-13, 4); x.fill();
      x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.moveTo(-6, -26); x.lineTo(2, 24); x.lineTo(-13, 4); x.fill();
    } else if (art === "brocken") {
      x.fillStyle = farbe; x.beginPath(); x.moveTo(-18, -8); x.lineTo(-2, -22); x.lineTo(18, -10); x.lineTo(14, 14); x.lineTo(-10, 18); x.fill();
      x.fillStyle = "rgba(255,255,255,0.22)"; x.beginPath(); x.moveTo(-18, -8); x.lineTo(-2, -22); x.lineTo(18, -10); x.lineTo(0, -2); x.fill();
    }
    malVorrat.set(s, c);
    return c;
  }

  // Masse der Hindernisse: Breite des Bildes, halbe Breite und Höhe der Fläche,
  // die zählt (kleiner als gemalt – ein Streifen tut nicht weh).
  const DING = {
    "wolke-1": { w: 330, rx: 0.36, ry: 0.36 }, "wolke-2": { w: 340, rx: 0.36, ry: 0.36 }, knallwolke: { w: 270, rx: 0.36, ry: 0.36 },
    "stein-1": { w: 230, rx: 0.38, ry: 0.4 }, "stein-2": { w: 165, rx: 0.34, ry: 0.42 }, "stein-3": { w: 270, rx: 0.4, ry: 0.36 },
    fels: { w: 170, rx: 0.42, ry: 0.42 }, schuetze: { w: 290, rx: 0.38, ry: 0.36 },
    stern: { w: 74 }, kristall: { w: 76 }, herz: { w: 118 },
  };
  const alleBilder = [...Object.keys(DING), "eis", "welle", "wolkenbank"];
  // Was über die Leitung geht, geht als Zahl: die Stelle in diesen Listen. Beide
  // Tablets haben dieselbe Fassung – neue Einträge trotzdem nur hinten anhängen.
  const BILDER = ["wolke-1", "wolke-2", "schuetze", "knallwolke", "stein-1", "stein-2", "stein-3", "fels", "stern", "kristall", "herz"];
  const ARTEN = ["stern", "kristall", "herz", "wolke", "stein", "fels", "schuetze", "knall", "watte"];
  const WIE = ["weg", "spuelt", "platzt", "schmilzt", "schnee", "klirrt", "glitzer", "wirbelt", "prallt", "faellt"];
  const SCHILDE = ["", "magie", "blase", "feuer", "eis", "bogen"];
  const EREIGNIS = { ding: 1, geloest: 2, watte: 3, eis: 4, weg: 5, knall: 6, warnung: 7, zauber: 8, bahn: 9, kristall: 10, herz: 11, wand: 12 };
  // Diese Zauber spielt das andere Tablet als Bild nach. Ein Schild sieht es am Tier.
  const NACHSPIELEN = ["wasser-1", "wasser-2", "sturm-1", "sturm-2", "sturm-3", "feuer-1", "feuer-2", "eis-1", "eis-2", "regenbogen-1"];

  function starten(leinwand, { spieler, ich = 0, stufe, himmel: himmelNr = stufe, gefeiert = false, bei }) {
    const ZWEI = spieler.length > 1;
    const ICH = ZWEI ? ich : 0;
    const LEITER = ICH === 0;
    const BREIT = ZWEI ? 305 : 345; // so breit ist das Bild eines Tiers in der Welt
    const KLEIN = BREIT / 345;
    const PAUSE = SCHUSS.pause[stufe - 1] * (ZWEI ? PAAR.pause : 1); // zwischen zwei Schüssen
    const ziel = ZWEI ? PAAR.ziel : ZIEL;
    const S = STUFEN[stufe - 1]; const LUFT = HIMMEL[himmelNr - 1];
    const x = leinwand.getContext("2d", { alpha: false });
    // W: so weit rechts kommt alles herein. V: so viel sieht dieses Tablet, K: so viel das
    // schmalere der beiden. O: Himmel über und unter der Welt. Allein ist W = V = K, O = 0.
    let W = 1400; let H = 1000; let V = 1400; let K = 1400; let O = 0; let breiteDort = 0; let px = 1; let guete = 1;
    let himmel = null; let bankFern = null; let bankNah = null;
    const vorrat = new Map();
    let lebt = true; let pause = false; let anim = 0;

    // Was zu einem Tier gehört, steht in P; was für den ganzen Himmel gilt, in R.
    const P = spieler.map((wer, nr) => ({
      nr, ...wer, fern: ZWEI && nr !== ICH, farbe: FARBEN[nr], x: 330, y: 480, tx: 330, ty: 480, vy: 0, phase: nr * 2, neig: 0, frames: null, feuerFrames: null,
      herzen: 3, heil: 0, schutz: null, blase: null, laden: [0, 0], voll: [5, 5], menue: false, spur: [], finger: null, gezogen: 0,
    }));
    const MEIN = P[ICH]; const DORT = P[1 - ICH]; // das eigene Tier, das vom anderen Tablet
    const R = {
      P, t: 0, weg: 0, wegZiel: null, punkte: 0, meine: 0, deine: 0, wunsch: 1, dort: 1, beide: 0, v: S.v[0], naechstes: 620, wandBei: 9500,
      turbo: 0, bahn: null, zeit: 1, menue: false, lehre: 0,
      dinge: [], effekte: [], funken: [], texte: [], warnungen: [],
      gefeiert, wand: 0, letztes: "", herzBei: 6000, kristallBei: 6000, tasten: new Set(), beben: 0, ende: false,
    };
    const frei = () => P.filter((p) => !p.blase);
    const eines = () => eins(frei()) || P[0]; // irgendein Tier, das noch fliegt

    // --- Die Leitung zum anderen Tablet --------------------------------------------
    // spiegel: Gerade spielt ein Zauber des anderen Tablets nach. Er ist nur Bild –
    // was er wirklich trifft, sagt das andere Tablet selbst.
    let spiegel = false;
    const N = { lauf: 1 + ((Math.random() * 89999) | 0), dort: 0, kontakt: false, nr: 0, gehoert: 0, offen: [], ding: ((Math.random() * 9000) | 0) * 1000 + ICH };
    function melde(art, o = null, ...zahlen) {
      if (!ZWEI || spiegel) return;
      N.nr += 1; N.offen.push({ nr: N.nr, art, o, zahlen });
    }

    // --- Grösse ------------------------------------------------------------------
    function skaliert(name, breite, quelle) {
      const schluessel = `${name}|${breite}`;
      let c = vorrat.get(schluessel);
      if (c) return c;
      const img = quelle || B.bild(name);
      if (!img) return null;
      const iw = img.naturalWidth || img.width; const ih = img.naturalHeight || img.height;
      c = B.leinwand(breite * px, (breite * px * ih) / iw);
      const y = c.getContext("2d"); y.imageSmoothingQuality = "high"; y.drawImage(img, 0, 0, c.width, c.height);
      vorrat.set(schluessel, c);
      return c;
    }
    function breiten() { W = Math.max(V, breiteDort); K = breiteDort ? Math.min(V, breiteDort) : V; }
    function masse() {
      const r = leinwand.getBoundingClientRect();
      const b = Math.max(1, r.width); const h = Math.max(1, r.height);
      const s = ZWEI ? Math.min(h / 1000, b / 1300) : Math.min(b, h) / 1000;
      const altH = H; const altW = W;
      V = ZWEI ? Math.round(b / s) : b / s; H = ZWEI ? 1000 : h / s; O = ZWEI ? (h / s - 1000) / 2 : 0;
      breiten();
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      dpr = Math.min(dpr, Math.sqrt(2600000 / (b * h))) * guete;
      leinwand.width = Math.round(b * dpr); leinwand.height = Math.round(h * dpr);
      px = leinwand.width / V;
      x.imageSmoothingQuality = "medium";
      P.forEach((p) => { p.x = klemm(ZWEI ? p.x : p.x * (W / altW), 170, K * 0.72); p.y *= H / altH; p.tx = p.x; p.ty = p.y; });
      R.dinge.forEach((o) => { o.y *= H / altH; });
      vorrat.clear();
      const img = B.bild(`himmel-${himmelNr}`);
      if (img) {
        const hh = leinwand.height; const bb = Math.round((hh * img.naturalWidth) / img.naturalHeight);
        himmel = B.leinwand(bb, hh); himmel.getContext("2d").drawImage(img, 0, 0, bb, hh);
      }
      const bank = B.getoent("wolkenbank", LUFT.bank, "multiply");
      if (bank) { bankFern = skaliert("bank-fern", 1300, bank); bankNah = skaliert("bank-nah", 2100, bank); }
      // Zu zweit genügen weniger Bilder je Flügelschlag: Der Speicher eines
      // Tablets ist kleiner, als man denkt.
      P.forEach((p) => {
        p.frames = B.flugBilder(p.tier, p.look, BREIT * px, ZWEI ? 12 : 18);
        p.feuerFrames = p.magien.includes("feuer") ? B.flugBilder(p.tier, p.look, BREIT * px, p.frames.length, { feuer: true }) : null;
      });
    }

    // --- Funken ------------------------------------------------------------------
    function funke(fx, fy, { farbe = "#ffffff", art = "licht", vx = 0, vy = 0, g = 0, gross = 26, dauer = 0.7, dreh = 0 } = {}) {
      if (R.funken.length > 190) R.funken.shift();
      R.funken.push({ x: fx, y: fy, bild: punktBild(farbe, art), vx, vy, g, gross, dauer, t: 0, dreh, w: Math.random() * 6 });
    }
    function spritz(fx, fy, n, was) {
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * 6.283; const v = zufall(0.3, 1) * (was.kraft || 320);
        funke(fx + Math.cos(a) * (was.rand || 20), fy + Math.sin(a) * (was.rand || 20), { ...was, farbe: Array.isArray(was.farbe) ? eins(was.farbe) : was.farbe, vx: Math.cos(a) * v + (was.vx || 0), vy: Math.sin(a) * v + (was.vy || 0), gross: (was.gross || 26) * zufall(0.6, 1.3), dauer: (was.dauer || 0.7) * zufall(0.7, 1.2), dreh: zufall(-6, 6) });
      }
    }
    // Der Text steigt noch 130 hoch; oben stehen Herzen und Punkte im Weg.
    const text = (tx, ty, wort, farbe = "#fff") => R.texte.push({ x: tx, y: Math.max(ty, 330), wort, farbe, t: 0 });
    function punkt(n, fx, fy) {
      if (R.ende || spiegel) return;
      R.meine += n;
      if (fx) text(fx, fy, `+${n}`, "#fff6c2");
      zaehlen();
    }
    // Jedes Tablet zählt, was sein Tier geholt hat; der Stand ist beides zusammen.
    function zaehlen() {
      const vorher = R.punkte;
      R.punkte = R.meine + R.deine;
      if (R.punkte === vorher) return;
      bei.punkte(R.punkte);
      if (vorher < ziel && R.punkte >= ziel && !R.gefeiert) { R.gefeiert = true; bei.hundert(); }
    }

    // --- Dinge in den Himmel setzen -------------------------------------------------
    function ding(bildName, dx, dy, mehr = {}) {
      const m = DING[bildName]; const img = B.bild(bildName);
      const w = (mehr.w || m.w); const h = img ? (w * img.naturalHeight) / img.naturalWidth : w;
      const o = { bild: bildName, x: dx, y: dy, w, h, rx: w * (m.rx || 0.4), ry: h * (m.ry || 0.4), vx: 0, vy: 0, dreh: 0, vd: 0, t: Math.random() * 6, ...mehr };
      o.w = w;
      if (spiegel) return o;
      if (ZWEI && !o.nr) { o.nr = N.ding; N.ding += 2; melde("ding", o); }
      R.dinge.push(o);
      return o;
    }
    const oben = () => H * 0.13; const unten = () => H * 0.83;
    const stern = (sx, sy) => ding("stern", sx, klemm(sy, H * 0.08, H * 0.86), { art: "stern" });
    const lohn = (sx, sy) => {
      if (P.some((p) => p.herzen < 3) && R.weg > R.herzBei) { R.herzBei = R.weg + 15000; ding("herz", sx, sy, { art: "herz" }); return true; }
      if (R.weg > R.kristallBei) { R.kristallBei = R.weg + zufall(9500, 13500); ding("kristall", sx, sy, { art: "kristall" }); return true; }
      return false;
    };

    const AUFGABEN = {
      sterne(x0) {
        const n = 4 + ((Math.random() * 3) | 0); const y0 = zufall(oben() + 120, unten() - 120);
        const art = eins(["welle", "bogen", "schraeg"]); const hub = Math.min(190, H * 0.17) * (Math.random() < 0.5 ? -1 : 1);
        for (let i = 0; i < n; i += 1) {
          const u = i / (n - 1);
          const y = y0 + (art === "welle" ? Math.sin(u * 6.283) * hub : art === "bogen" ? -Math.sin(u * 3.1416) * hub : (u - 0.5) * 2 * hub);
          if (i === n - 1 && lohn(x0 + i * 98, klemm(y, oben(), unten()))) continue;
          stern(x0 + i * 98, y);
        }
        return n * 98;
      },
      // Wolken oder Steine übereinander; in der grössten Lücke liegen Sterne.
      haufen(x0, arten, art) {
        const viel = klemm(Math.round((H / 1000) * (R.punkte > 30 || stufe > 1 ? zufall(1.9, 3.1) : zufall(1.2, 2.4))), 1, 6);
        const raum = unten() - oben(); const ys = [];
        for (let k = 0; k < 40 && ys.length < viel; k += 1) {
          const y = zufall(oben() - 40, unten() + 20);
          if (ys.every((q) => Math.abs(q - y) > 175)) ys.push(y);
        }
        ys.sort((a, b) => a - b);
        const kanten = [oben() - 150, ...ys, unten() + 150];
        let best = 0;
        for (let i = 1; i < kanten.length; i += 1) if (kanten[i] - kanten[i - 1] > kanten[best + 1] - kanten[best]) best = i - 1;
        // Die Lücke braucht Platz: Notfalls fällt das Hindernis daneben weg.
        if (kanten[best + 1] - kanten[best] < 400 && ys.length > 1) { ys.splice(best < ys.length ? best : ys.length - 1, 1); }
        // Manche schweben auf und ab – aber nur so weit, dass die Lücke bleibt.
        ys.forEach((y, i) => ding(eins(arten), x0 + (i % 2) * zufall(40, 170), y, { art, schwebt: zufall(6, 16), ...(Math.random() < S.pendel ? { y0: y, welle: zufall(40, 75) } : {}) }));
        const alle = [oben() - 150, ...ys, unten() + 150]; let von = 0;
        for (let i = 1; i < alle.length; i += 1) if (alle[i] - alle[i - 1] > alle[von + 1] - alle[von]) von = i - 1;
        const m = klemm((alle[von] + alle[von + 1]) / 2, oben(), unten());
        if (raum > 0) for (let i = 0; i < 2; i += 1) stern(x0 - 10 + i * 96, m);
        return 420;
      },
      wolke: (x0) => AUFGABEN.haufen(x0, ["wolke-1", "wolke-2"], "wolke"),
      stein: (x0) => AUFGABEN.haufen(x0, ["stein-1", "stein-2", "stein-3"], "stein"),
      tor(x0) {
        const luecke = zwischen(390, 300, klemm(R.punkte / ziel, 0, 1)) * (ZWEI ? 1.25 : 1); const m = zufall(oben() + luecke * 0.45, unten() - luecke * 0.45);
        for (let y = m - luecke / 2 - 60; y > -80; y -= 165) ding(eins(["stein-1", "stein-3"]), x0 + zufall(-30, 30), y, { art: "stein" });
        for (let y = m + luecke / 2 + 60; y < H * 0.95; y += 165) ding(eins(["stein-1", "stein-3"]), x0 + zufall(-30, 30), y, { art: "stein" });
        for (let i = 0; i < 3; i += 1) stern(x0 - 90 + i * 95, m);
        return 420;
      },
      // Fliegende Felsen kommen schneller als der Rest – darum zuerst ein Zeichen am Rand.
      fels() {
        const n = 1 + (Math.random() < klemm(0.15 * stufe + R.punkte / (3 * ziel), 0, 0.8) ? 1 : 0) + (ZWEI ? PAAR.fels : 0);
        for (let i = 0; i < n; i += 1) {
          const y = klemm(eines().y + (i ? eins([-1, 1]) * zufall(260, 380) : zufall(-90, 90)), oben(), unten());
          const w = { y, t: -i * 0.55, dauer: 1.25, los: () => ding("fels", W + 140, y, { art: "fels", vx: -zufall(0.75, 1.05) * S.v[1], vd: -zufall(2, 4), welle: stufe > 1 ? zufall(0, 90) : 0, y0: y }) };
          R.warnungen.push(w); melde("warnung", w);
        }
        bei.lernen("fels");
        return 520 + n * 120;
      },
      // Der Felsen, der schiesst. Solange er vorn stehen bleibt, kommt sonst nichts nach.
      schuetze(x0) {
        // Der erste kommt in der Mitte: Oben steht dann noch, was zu tun ist.
        const y = R.felsen ? zufall(oben() + 140, unten() - 140) : H * zufall(0.48, 0.6); R.felsen = true; const n = SCHUSS.viel[stufe - 1] + (ZWEI ? 1 : 0);
        ding("schuetze", x0, y, { art: "schuetze", y0: y, welle: zufall(30, 60), schuesse: n, takt: -0.3 });
        // Zwischen den Schüssen kommen Sterne vorbei: Wer sich traut, holt sie.
        for (let i = 0; i < n * (ZWEI ? 2 : 1); i += 1) stern(x0 + 260 + R.v * PAUSE * (ZWEI ? i / 2 : i) + zufall(0, 120), zufall(oben() + 40, unten() - 40));
        return 460 + R.v * (PAUSE * n + 0.3);
      },
      // Die Knallwolke steht oben oder unten: Auf der anderen Seite ist immer Platz.
      knall(x0) {
        const hoch = Math.random() < 0.5; const zwei = stufe >= 4 && Math.random() < 0.3;
        const y = (o) => (o ? zufall(0.2, 0.32) : zufall(0.62, 0.74)) * H;
        ding("knallwolke", x0 + 80, y(hoch), { art: "knall", schwebt: 10 });
        if (zwei) ding("knallwolke", x0 + 700, y(!hoch), { art: "knall", schwebt: 10 });
        else for (let i = 0; i < 2; i += 1) stern(x0 + 30 + i * 95, hoch ? H * 0.78 : H * 0.15);
        return zwei ? 1180 : 600;
      },
      // Die Wolkenwand: der einzige Ort, an dem es ohne Magie nicht ohne Kratzer geht.
      wand(x0) {
        R.wand += 1;
        const g = R.wand;
        for (let y = -20, i = 0; y < H * 1.02; y += 128, i += 1) ding(i % 2 ? "wolke-1" : "wolke-2", x0 + (i % 2) * 70, y, { art: "wolke", wand: g, w: 370, schwebt: 8 });
        const y = zufall(oben() + 100, unten() - 100);
        for (let i = 0; i < 5; i += 1) stern(x0 + 330 + i * 95, y + Math.sin(i * 0.9) * 70);
        melde("wand"); wandKommt();
        return 950;
      },
    };
    function wandKommt() { P.forEach((p) => { p.laden = [0, 0]; }); bei.wand(); B.klang("warnung"); }
    function setzen() {
      const x0 = W + 240;
      if (R.weg < 300) { R.naechstes = R.weg + 400; return; }
      if (R.bahn || R.turbo > 0) { R.naechstes = R.weg + AUFGABEN.sterne(x0) + 160; return; }
      const f = klemm(R.punkte / ziel, 0, 3);
      const luft = zwischen(S.luft[0], S.luft[1], Math.min(1.9, f)) * (ZWEI ? PAAR.luft : 1);
      let was;
      if (!R.letztes) was = "sterne";
      else if (R.erste === undefined) { was = "erste"; R.erste = true; }
      else if (!R.knallDa && R.punkte >= 12) { was = "knall"; R.knallDa = true; }
      else if (!R.schuetzeDa && R.punkte >= 22) { was = "schuetze"; R.schuetzeDa = true; }
      else if (R.weg > R.wandBei) { was = "wand"; R.wandBei = R.weg + zwischen(11000, 8000, Math.min(1, f)); }
      else {
        const g = Object.entries(S.was).filter(([n]) => n !== R.letztes && !(stufe === 1 && (n === "fels" || n === "tor" || n === "knall" || n === "schuetze") && R.punkte < 30));
        let w = Math.random() * g.reduce((s, [, a]) => s + a, 0);
        was = g.find(([, a]) => { w -= a; return w < 0; })?.[0] || "sterne";
      }
      R.letztes = was;
      let lang;
      // Das erste Hindernis ist eine einzelne Wolke genau auf der Höhe des Tiers.
      if (was === "erste") { ding("wolke-1", x0, klemm(eines().y, oben(), unten()), { art: "wolke", schwebt: 8, lehrt: true }); lang = 360; }
      else lang = AUFGABEN[was](x0);
      R.naechstes = R.weg + lang + luft;
    }

    // --- Hindernisse lösen ------------------------------------------------------------
    const istWolke = (o) => o.art === "wolke" || o.art === "knall";
    const istStein = (o) => o.art === "stein" || o.art === "fels" || o.art === "schuetze";
    const imWeg = (o) => (istWolke(o) || istStein(o)) && !o.geloest;
    function loesen(o, wie, n = 1, p = MEIN) {
      if (o.geloest || spiegel) return false;
      melde("geloest", o, WIE.indexOf(wie));
      if (n) punkt(o.wand ? 5 : n, o.x, o.wand ? p.y - 60 : o.y);
      aufloesen(o, wie, p.y);
      return true;
    }
    function aufloesen(o, wie, vonY) {
      o.vonY = vonY;
      const gruppe = o.wand ? R.dinge.filter((q) => q.wand === o.wand && !q.geloest) : [o];
      gruppe.forEach((q) => { q.geloest = wie; q.gt = 0; });
      gruppe.forEach((q) => {
        if (wie === "platzt") { spritz(q.x, q.y, istStein(q) ? 11 : 6, istStein(q) ? { art: "brocken", farbe: ["#8d8f99", "#74757f", "#a6a8b2"], g: 900, kraft: 420, gross: 34, dauer: 0.9 } : { farbe: "#dfe6f5", kraft: 260, gross: 70, dauer: 0.6 }); }
        if (wie === "schmilzt") spritz(q.x, q.y, 9, { art: "tropfen", farbe: "#8fd2ff", g: 1100, kraft: 200, gross: 16, dauer: 0.9 });
        if (wie === "schnee") spritz(q.x, q.y, 10, { art: "flocke", farbe: "#ffffff", g: 160, kraft: 170, gross: 34, dauer: 1.5 });
        if (wie === "klirrt") spritz(q.x, q.y, 12, { art: "splitter", farbe: "#a6e6ff", g: 800, kraft: 420, gross: 34, dauer: 0.8 });
        if (wie === "glitzer") spritz(q.x, q.y, 8, { farbe: BUNT, kraft: 260, gross: 34 });
      });
    }
    function autsch(p, o) {
      if (p.fern || p.heil > 0 || p.blase || R.ende) return;
      p.herzen -= 1; p.heil = 2; R.beben = 0.35;
      B.klang("autsch");
      window.LernappKids?.vibrate?.(60);
      spritz(p.x + 60, p.y, 8, { farbe: "#ffd7e6", kraft: 320, gross: 34 });
      if (o) loesen(o, o.wand ? "weg" : "faellt", 0);
      bei.herzen(p.herzen, p.nr);
      if (p.herzen > 0) return;
      if (ZWEI) { p.blase = { t: 0 }; p.schutz = null; B.klang("blase"); bei.blase(p.nr); return; }
      beenden();
    }
    function beenden() { if (R.ende) return; R.ende = true; R.schluss = 0; bei.vorbei(); }
    // Das andere Tier hat die Blase berührt: Es geht zusammen weiter.
    function befreien(p) {
      p.herzen = PAAR.herzen; p.heil = 2.6; p.tx = p.x; p.ty = p.y;
      bei.herzen(p.herzen, p.nr); befreit(p);
    }
    function befreit(p) {
      p.blase = null; bei.befreit(p.nr); B.klang("herz");
      spritz(p.x, p.y, 16, { farbe: ["#ffffff", "#bfeaff", p.farbe], kraft: 460, gross: 40, rand: 110 });
      text(p.x, p.y - 120, "Befreit!", "#c8efff");
    }

    // --- Knallwolken --------------------------------------------------------------------
    function knistern(o, dt) {
      if (R.ende) return;
      if (o.lunte === undefined) {
        const vorn = Math.max(...frei().map((p) => p.x));
        if (o.x - vorn > R.v * KNALL.lunte + KNALL.vor) return;
        o.lunte = o.ganz = Math.max(1, (o.x - vorn - KNALL.vor) / R.v);
        B.klang("zisch");
        if (bei.lernen("knall")) R.lehre = 4;
        return;
      }
      o.lunte -= dt;
      if (o.klein) { if (Math.random() < 0.6) funke(o.x + 40, o.y + zufall(-16, 16), { farbe: eins(["#ff9fb4", "#ffd257", "#ffffff"]), vx: 120, vy: zufall(-40, 40), gross: zufall(30, 56), dauer: 0.4 }); } else if (Math.random() < 0.5) funke(o.x + zufall(-70, 70), o.y + zufall(-60, 60), { farbe: eins(["#ffd23c", "#ff8a2b", "#ffffff"]), vx: R.v * -0.6, vy: zufall(-220, -40), gross: zufall(14, 30), dauer: 0.45 });
      if (o.lunte <= 0) explodieren(o);
    }
    function explodieren(o) {
      if (o.geloest) return;
      melde("knall", o);
      o.geloest = "platzt"; o.gt = 0;
      const { x: ex, y: ey } = o; const M = knallVon(o);
      knallBild(o);
      // Aus dem Knall fliegen Sterne – sie warten auf die, die gut aufgepasst haben.
      if (LEITER) for (let i = 0; i < M.sterne; i += 1) { const w = (o.klein ? -0.35 + i * 0.7 : -1 + i * 0.66) + zufall(-0.12, 0.12); const q = stern(ex, ey); q.vx = Math.cos(w) * 1150; q.vy = Math.sin(w) * 900; q.flug = true; }
      for (const p of frei()) {
        if (p.fern) continue;
        if (Math.hypot(p.x - ex, p.y - ey) > M.trifft) continue;
        if (p.schutz) { p.schutz.stoss = 0.5; punkt(o.klein ? 1 : 2); text(p.x, p.y - 130, "Geschützt!", "#c8ffdf"); B.klang("gutgemacht"); } else if (!(R.turbo > 0) && !R.bahn) autsch(p, null);
      }
    }
    function knallBild(o) {
      const ex = o.x; const ey = o.y; const { rand } = knallVon(o); const k = o.klein ? 0.6 : 1;
      B.klang(o.klein ? "paff" : "knall"); R.beben = Math.max(R.beben, o.klein ? 0.15 : 0.4);
      effekt({ dauer: o.klein ? 0.45 : 0.6, ex, ey, upd(dt) { this.ex -= R.v * dt; }, mal() {
        const u = this.t / this.dauer; const r = rand * (0.35 + 0.75 * Math.sqrt(u)); const g = x.createRadialGradient(this.ex, this.ey, r * 0.1, this.ex, this.ey, r);
        g.addColorStop(0, "#fffbe0"); g.addColorStop(0.35, "#ffd257"); g.addColorStop(0.7, "rgba(255,110,120,0.75)"); g.addColorStop(1, "rgba(255,110,190,0)");
        x.globalAlpha = 1 - u; x.fillStyle = g; x.beginPath(); x.arc(this.ex, this.ey, r, 0, 7); x.fill();
        x.strokeStyle = "#ffffff"; x.lineWidth = 16 * k * (1 - u); x.beginPath(); x.arc(this.ex, this.ey, r * 0.92, 0, 7); x.stroke(); x.globalAlpha = 1;
      } });
      spritz(ex, ey, o.klein ? 7 : 14, { farbe: ["#ff9fd2", "#ffc27a", "#ffffff", "#d99bff"], kraft: 760 * k, gross: 88 * k, dauer: 0.8 * k, rand: 50 * k });
      spritz(ex, ey, o.klein ? 5 : 10, { farbe: BUNT, kraft: 900 * k, gross: 24, dauer: k });
    }

    // --- Der Felsen, der schiesst ---------------------------------------------------------
    // Beide Tablets lassen ihn stehen und Luft holen; den Schuss setzt nur, wer eröffnet hat.
    function schiessen(o, dt) {
      if (o.eis || R.ende) return;
      if (!o.da) {
        if (o.x > K - SCHUSS.rand) return;
        o.da = true;
        if (bei.lernen("schuetze")) R.lehre = 4;
      }
      if (o.x - Math.max(0, ...frei().map((p) => p.x)) < SCHUSS.nah || R.turbo > 0 || R.bahn) o.schuesse = 0;
      // So schnell wie das Tier – hat er nichts mehr, zieht er vorbei wie jeder Stein.
      o.vx += ((o.schuesse > 0 ? R.v : 0) - o.vx) * Math.min(1, dt * 5);
      o.stoss = Math.max(0, (o.stoss || 0) - dt);
      if (o.schuesse <= 0) return;
      o.takt += dt;
      if (o.takt < PAUSE) return;
      o.takt = 0; o.schuesse -= 1; o.stoss = 0.3;
      const mx = o.x + SCHUSS.mund[0] * o.w; const my = o.y + SCHUSS.mund[1] * o.h;
      B.klang("puff"); spritz(mx, my, 7, { farbe: ["#ffffff", "#ffd1dc", "#ffb0c4"], kraft: 260, gross: 60, dauer: 0.45, vx: -160 });
      if (!LEITER) return;
      const ziele = frei(); const p = ziele[(o.schuesse + ((o.nr || 0) >> 1)) % ziele.length]; if (!p) return;
      const zeit = klemm((mx - p.x) / SCHUSS.tempo[stufe - 1], 1.25 - stufe * 0.03, 1.7);
      ding("knallwolke", mx, my, { art: "knall", klein: true, w: 120, vx: (p.x - mx) / zeit + R.v, vy: (p.y - my) / zeit, lunte: zeit, ganz: zeit });
    }
    // Am Schild prallt eine kleine Knallwolke ab. Sie fliegt zu ihrem Felsen zurück.
    function abwehren(o, p) {
      const gratis = p.schutz.art === "magie"; // die Schutz-Magie kostet nichts
      if (!loesen(o, "prallt", gratis ? 0 : 1, p)) return;
      o.meins = true; p.schutz.stoss = 0.5;
      text(p.x, p.y - 130, "Abgewehrt!", "#c8ffdf"); B.klang("abprall");
    }
    function zurueck(o, dt) {
      if (o.zurueck === undefined) {
        o.zurueck = R.dinge.find((q) => q.art === "schuetze" && !q.geloest && q.x > o.x) || null;
        if (!o.zurueck) { o.vx = R.v + 1100; o.vy = (o.y - (o.vonY ?? o.y)) * 3 + zufall(-160, 160); }
      }
      const z = o.zurueck; let da = o.gt > (z ? 1.4 : 0.45);
      if (z) { const dx = z.x - o.x; const dy = z.y - o.y; const d = Math.hypot(dx, dy) || 1; o.vx = (dx / d) * 1500 + R.v; o.vy = (dy / d) * 1500; if (d < 110 + 1500 * dt) da = true; }
      if (!da) return;
      knallBild(o); o.x = -9999;
      if (z && o.meins) loesen(z, "platzt", 1, MEIN);
    }

    // --- Zauber ---------------------------------------------------------------------
    const maul = (p) => [p.x + BREIT * 0.3, p.y - BREIT * 0.12];
    const vorne = (p, o) => o.x > p.x - 60 && o.x < W + 200;
    const effekt = (e) => { e.t = 0; e.spiegel = spiegel; R.effekte.push(e); return e; };
    const ZAUBER = {
      "wasser-1": (p) => effekt({ dauer: 1.7, upd(dt) {
        const [mx, my] = maul(p); this.lang = Math.min(W + 200, (this.lang || 0) + 2600 * dt);
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && o.x > mx - 60 && o.x - o.rx < mx + this.lang && Math.abs(o.y - my) < o.ry + 105) { if (loesen(o, "weg", 1, p)) spritz(o.x, o.y, 7, { art: "tropfen", farbe: "#7cc8ff", g: 900, kraft: 380, gross: 20 }); } });
        if (Math.random() < 0.8) funke(mx + Math.random() * this.lang, my + zufall(-40, 40), { art: "tropfen", farbe: "#a5dcff", vx: 500, vy: zufall(-160, 160), g: 700, gross: 15, dauer: 0.5 });
      }, mal() {
        const [mx, my] = maul(p); const l = this.lang || 0; const a = Math.min(1, (this.dauer - this.t) * 4);
        const welle = (breit, farbe, hub, tempo) => {
          x.strokeStyle = farbe; x.lineWidth = breit; x.lineCap = "round"; x.beginPath();
          for (let i = 0; i <= 26; i += 1) { const u = i / 26; const wx = mx + u * l; const wy = my + Math.sin(u * 16 - this.t * tempo) * hub * u; if (i) x.lineTo(wx, wy); else x.moveTo(wx, wy); }
          x.stroke();
        };
        x.globalAlpha = 0.5 * a; welle(96, "#2b8ff0", 16, 22); x.globalAlpha = 0.85 * a; welle(58, "#58b9ff", 14, 26); x.globalAlpha = 0.95 * a; welle(20, "#e6f7ff", 18, 30); x.globalAlpha = 1;
      } }),
      "wasser-2": (p) => effekt({ dauer: 2.4, wx: p.x - 60, upd(dt) {
        this.wx += 1050 * dt;
        R.dinge.forEach((o) => { if (istStein(o) && !o.geloest && Math.abs(o.x - this.wx) < 210) { if (loesen(o, "spuelt", 1, p)) spritz(o.x, o.y, 6, { art: "tropfen", farbe: "#7ee0e0", g: 900, kraft: 420, gross: 22 }); } });
        funke(this.wx + zufall(-160, 180), H * zufall(0.25, 0.8), { art: "tropfen", farbe: "#d2fbff", vx: 300, vy: -260, g: 900, gross: 20, dauer: 0.7 });
      }, mal() {
        const b = Math.max(900, H * 0.92); const img = skaliert("welle", Math.round(b)); if (!img) return;
        const h = (b * img.height) / img.width; const auf = Math.min(1, this.t * 3.4);
        x.globalAlpha = 0.93 * Math.min(1, (this.dauer - this.t) * 3);
        x.drawImage(img, this.wx - b * 0.62, H * 0.97 - h * auf + Math.sin(this.t * 6) * 10, b, h * 1.05 + O); x.globalAlpha = 1;
      } }),
      "wasser-3": (p) => { p.schutz = { art: "blase", t: 0, dauer: SCHILD }; },
      "sturm-1": (p) => effekt({ dauer: 1.3, fx: p.x, upd(dt) {
        this.fx += 1700 * dt;
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && o.x > p.x - 60 && o.x < this.fx) loesen(o, "weg", 1, p); });
      }, mal() {
        x.strokeStyle = "#ffffff"; x.lineCap = "round";
        for (let i = 0; i < 11; i += 1) {
          const yy = H * ((i + 0.5) / 11); const kopf = this.fx + Math.sin(i * 2.3) * 130; const l = 420 + (i % 3) * 120;
          x.globalAlpha = 0.62 * Math.min(1, (this.dauer - this.t) * 2.2); x.lineWidth = 7 + (i % 3) * 5; x.beginPath();
          x.moveTo(kopf - l, yy + 26); x.quadraticCurveTo(kopf - l * 0.4, yy - 34, kopf, yy);
          if (i % 2) x.arc(kopf, yy - 40, 40, 1.57, -2.6, true);
          x.stroke();
        }
        x.globalAlpha = 1;
      } }),
      "sturm-2": (p) => effekt({ wirbel: true, dauer: 2.6, wx: p.x + 160, wy: p.y, upd(dt) {
        this.wx += 520 * dt; this.wy += (p.y - this.wy) * Math.min(1, dt * 2.5);
        R.dinge.forEach((o) => {
          if (!istStein(o) || o.geloest) return;
          const dx = this.wx - o.x; const dy = this.wy - o.y; const d = Math.hypot(dx, dy);
          if (d < 200) { if (loesen(o, "wirbelt", 1, p)) einwirbeln(o, this); }
          else if (d < 520) { const sog = (dy / d) * 420 * dt; o.x += (dx / d) * 420 * dt; o.y += sog; if (o.welle) o.y0 += sog; }
        });
        funke(this.wx + zufall(-120, 120), this.wy + zufall(-200, 220), { farbe: "#efeaff", vy: -260, vx: zufall(-200, 200), gross: 24, dauer: 0.5 });
      }, mal() {
        const a = Math.min(1, this.t * 4, (this.dauer - this.t) * 3);
        for (let i = 0; i < 15; i += 1) {
          const u = i / 14; const r = 40 + 170 * u ** 1.25; const yy = this.wy + 230 - u * 440; const xx = this.wx + Math.sin(this.t * 9 - u * 5) * 26 * (1 - u * 0.4);
          x.globalAlpha = a * (0.5 + 0.3 * (i % 2)); x.strokeStyle = i % 3 ? "#f4f1ff" : "#b7add8"; x.lineWidth = 15;
          x.beginPath(); x.ellipse(xx, yy, r, r * 0.24, 0, this.t * 14 + i, this.t * 14 + i + 4.6); x.stroke();
        }
        x.globalAlpha = 1;
      } }),
      "sturm-3": (p) => { R.turbo = 3.4; },
      "feuer-1": (p) => effekt({ dauer: 1.6, r: 0, upd(dt) {
        this.r += 1500 * dt; const [sx, sy] = maul(p);
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && Math.hypot(o.x - sx, o.y - sy) < this.r) loesen(o, "schmilzt", 1, p); });
      }, mal() {
        const [sx, sy] = [p.x + BREIT * 0.42, p.y - BREIT * 0.3]; const a = Math.sin(Math.min(1, this.t / this.dauer) * 3.1416);
        x.save(); x.globalCompositeOperation = "lighter"; x.globalAlpha = a * 0.75;
        const g = x.createRadialGradient(sx, sy, 0, sx, sy, W * 0.75); g.addColorStop(0, "#fff2b0"); g.addColorStop(0.12, "#ffb53c"); g.addColorStop(0.5, "rgba(255,110,30,0.28)"); g.addColorStop(1, "rgba(255,90,30,0)");
        x.fillStyle = g; x.fillRect(0, -O, V, H + 2 * O);
        x.translate(sx, sy); x.rotate(this.t * 0.8); x.fillStyle = "rgba(255,220,130,0.5)";
        for (let i = 0; i < 12; i += 1) { x.rotate(0.5236); x.beginPath(); x.moveTo(60, -13); x.lineTo(60, 13); x.lineTo(230 + (i % 2) * 90, 0); x.fill(); }
        x.restore();
        x.globalAlpha = a; x.drawImage(punktBild("#ffd23c"), sx - 95, sy - 95, 190, 190); x.globalAlpha = 1;
      } }),
      "feuer-2": (p) => { for (let i = 0; i < 3; i += 1) effekt({ dauer: 1.9, warte: i * 0.2, upd(dt) {
        if (this.warte > 0) { this.warte -= dt; this.t = 0; return; }
        if (this.x === undefined) { [this.x, this.y] = maul(p); this.wx = 900; this.wy = (i - 1) * 160; B.klang("feuer"); }
        const ziele = R.dinge.filter((o) => istStein(o) && !o.geloest && o.x > this.x - 60 && o.x < W + 40).sort((a, b) => a.x - b.x);
        const z = ziele[0];
        if (z) { const d = Math.max(1, Math.hypot(z.x - this.x, z.y - this.y)); this.wx += ((z.x - this.x) / d * 1250 - this.wx) * Math.min(1, dt * 9); this.wy += ((z.y - this.y) / d * 1250 - this.wy) * Math.min(1, dt * 9);
          if (d < 90) { ziele.forEach((o) => { if (Math.hypot(o.x - this.x, o.y - this.y) < 250) loesen(o, "platzt", 1, p); }); spritz(this.x, this.y, 12, { farbe: ["#ffb52e", "#ff6a2b", "#ffe27a"], kraft: 460, gross: 60 }); this.t = 99; } }
        this.x += this.wx * dt; this.y += this.wy * dt;
        if (this.x > W + 120) this.t = 99;
        funke(this.x - 20, this.y + zufall(-14, 14), { farbe: eins(["#ff8a2b", "#ffcf4a", "#ff5a2b"]), vx: -200, vy: zufall(-60, 60), gross: 62, dauer: 0.42 });
      }, mal() { if (this.x === undefined) return; x.drawImage(punktBild("#ffb52e"), this.x - 62, this.y - 62, 124, 124); } }); },
      "feuer-3": (p) => { p.schutz = { art: "feuer", t: 0, dauer: SCHILD }; },
      "eis-1": (p) => effekt({ dauer: 1.6, upd() {
        R.dinge.forEach((o) => { if (istWolke(o) && !o.geloest && o.x > p.x - 60 && o.x < W + 40 && (this.t > 0.7 || Math.random() < 0.06)) { const { x: sx, y: sy, wand } = o; if (loesen(o, "schnee", 1, p) && !wand) { stern(sx - 46, sy); stern(sx + 46, sy); } } });
        for (let i = 0; i < 2; i += 1) funke(zufall(0, W * 1.1), -20, { art: "flocke", farbe: "#ffffff", vx: -160, vy: zufall(420, 700), gross: zufall(20, 44), dauer: 1.5, dreh: zufall(-2, 2) });
      }, mal() { x.globalAlpha = 0.2 * Math.sin((this.t / this.dauer) * 3.1416); x.fillStyle = "#e8f8ff"; x.fillRect(0, -O, V, H + 2 * O); x.globalAlpha = 1; } }),
      "eis-2": (p) => effekt({ dauer: 0.95, r: 40, sx: p.x + 60, sy: p.y, upd(dt) {
        this.r += 1750 * dt;
        R.dinge.forEach((o) => { if (istStein(o) && !o.geloest && !o.eis && Math.hypot(o.x - this.sx, o.y - this.sy) < this.r && o.x < W + 80) einfrieren(o); });
      }, mal() {
        const a = 1 - this.t / this.dauer; x.globalAlpha = a; x.strokeStyle = "#c9f2ff"; x.lineWidth = 34; x.beginPath(); x.arc(this.sx, this.sy, this.r, 0, 7); x.stroke();
        x.strokeStyle = "#ffffff"; x.lineWidth = 9; x.beginPath(); x.arc(this.sx, this.sy, this.r - 26, 0, 7); x.stroke(); x.globalAlpha = 1;
      } }),
      "eis-3": (p) => { p.schutz = { art: "eis", t: 0, dauer: SCHILD }; },
      "regenbogen-1": (p) => effekt({ dauer: 0.9, upd() {
        if (!this.ziele) this.ziele = R.dinge.filter((o) => istWolke(o) && !o.geloest && vorne(p, o));
        if (this.t > 0.4 && !this.los) { this.los = true; const w = new Set(); this.ziele.forEach((o) => { if (o.geloest) return; if (o.wand && !w.has(o.wand)) { w.add(o.wand); punkt(5, o.x, p.y - 60); } verwatten(o); }); }
      }, mal() {
        const [mx, my] = maul(p); const a = Math.min(1, (this.dauer - this.t) * 3); x.lineCap = "round";
        const ziele = this.ziele?.length ? this.ziele : [{ x: W + 100, y: my }]; const u = Math.min(1, this.t / 0.35);
        ziele.slice(0, 7).forEach((o) => BUNT.forEach((f, i) => { x.globalAlpha = a * 0.85; x.strokeStyle = f; x.lineWidth = 11; const v = (i - 2.5) * 10; x.beginPath(); x.moveTo(mx, my + v * 0.3); x.quadraticCurveTo((mx + o.x) / 2, Math.min(my, o.y) - 120 + v, zwischen(mx, o.x, u), zwischen(my, o.y, u) + v); x.stroke(); }));
        x.globalAlpha = 1;
      } }),
      "regenbogen-2": (p) => { p.schutz = { art: "bogen", t: 0, dauer: SCHILD }; },
      "regenbogen-3": (p) => {
        R.dinge.forEach((o) => { if (imWeg(o)) loesen(o, "glitzer", 0); });
        const m = klemm(p.y, oben() + 170, unten() - 170); const hub = Math.min(180, H * 0.17);
        bahnAuf(p.x + 200, m, hub, R.v * 4.8);
        melde("bahn", null, Math.round(p.x + 200 + R.weg), Math.round(m), Math.round(hub), Math.round(R.bahn.lang));
        for (let d = 260; d < R.bahn.lang - 120; d += 210) stern(p.x + 200 + d, bahnY(d));
      },
    };
    function einwirbeln(o, e) { o.um = e; o.uw = Math.atan2(o.y - e.wy, o.x - e.wx); o.ur = Math.hypot(o.x - e.wx, o.y - e.wy); }
    function bahnAuf(x0, m, hub, lang) { R.warnungen = []; R.bahn = { t: 0, dauer: 4.8, x0, weg0: R.weg, m, hub, lang }; }
    const bahnY = (d) => R.bahn.m + Math.sin(d / 330) * R.bahn.hub * sanft(d / 700);
    // Eine Wolke wird zu Zuckerwatte: Jetzt darf man sie essen.
    function verwatten(o) {
      if (spiegel) return;
      melde("watte", o); watte(o);
    }
    function watte(o) {
      o.art = "watte"; o.wand = 0; o.t = 0; spritz(o.x, o.y, 5, { farbe: ["#ff9fd2", "#ffd1ea", "#ffffff"], kraft: 260, gross: 40 });
    }
    function einfrieren(o) {
      if (spiegel) return;
      melde("eis", o);
      punkt(1, o.x, o.y);
      vereisen(o);
    }
    function vereisen(o) {
      o.eis = true; o.vx = 0; o.vy = 0; o.vd = 0; o.welle = 0;
      spritz(o.x, o.y, 7, { art: "flocke", farbe: "#ffffff", kraft: 230, gross: 30, dauer: 0.9 });
    }
    function zaubern(slot, nummer) {
      const p = MEIN;
      if (R.ende || p.blase || p.laden[slot] > 0) return false;
      const m = p.magien[slot];
      p.voll[slot] = LADEN[nummer - 1] + (m === "regenbogen" && nummer === 3 ? 3 : 0);
      p.laden[slot] = p.voll[slot];
      wirken(p, m, nummer);
      melde("zauber", null, MAGIEN.findIndex((q) => q.id === m), nummer);
      R.lehre = 0;
      return true;
    }
    function wirken(p, m, nummer) {
      if (!spiegel || NACHSPIELEN.includes(`${m}-${nummer}`)) ZAUBER[`${m}-${nummer}`](p);
      if (!(m === "feuer" && nummer === 2)) B.klang(m);
      spritz(...maul(p), 9, { farbe: m === "regenbogen" ? BUNT : MAGIEN.find((q) => q.id === m).farbe, kraft: 300, gross: 38 });
    }
    // Die Schutz-Magie: jederzeit, ohne zu laden. Noch ein Tipp hält sie offen.
    function schuetzen() {
      const p = MEIN;
      if (R.ende || p.blase) return false;
      if (p.schutz && p.schutz.art !== "magie") return true;
      if (!p.schutz) spritz(p.x, p.y, 12, { farbe: ["#ffe27a", "#ffb3d9", "#ffffff"], kraft: 330, gross: 36, rand: 120 });
      p.schutz = { art: "magie", t: p.schutz ? 0.25 : 0, dauer: IMMER };
      B.klang("schutz"); R.lehre = 0;
      return true;
    }
    // Was gerade hilft: Danach leuchten die passenden Zauberbilder.
    function hilft() {
      const o = R.dinge.filter((q) => imWeg(q) && !q.eis && q.x > MEIN.x - 40 && q.x < W + 420).sort((a, b) => a.x - b.x)[0];
      if (!o) return null;
      return istWolke(o) ? "wolke" : "stein";
    }

    // --- Ein Schritt -----------------------------------------------------------------
    function schritt(dtEcht) {
      // Zu zweit gilt die langsamere Zeit für beide: Sucht das andere Kind ein
      // Zauberbild aus, steht auch hier der Himmel fast still.
      R.wunsch = R.menue ? (ZWEI ? 0.25 : 0.1) : R.lehre > 0 ? 0.22 : 1;
      const wunsch = Math.min(R.wunsch, R.dort);
      R.zeit += (wunsch - R.zeit) * Math.min(1, dtEcht * 12);
      if (R.lehre > 0) R.lehre -= dtEcht;
      const dt = dtEcht * R.zeit;
      R.t += dt;
      const f = klemm(R.punkte / ziel, 0, 3);
      const breite = klemm(K / 1400, 0.74, 1.08);
      let v = zwischen(S.v[0], S.v[1], f) * breite * (ZWEI ? PAAR.v : 1);
      if (R.turbo > 0) { R.turbo -= dt; v *= R.turbo > 0.5 ? 2.2 : 1.6; P.forEach((p) => { if (Math.random() < 0.7) funke(p.x - 120, p.y + zufall(-70, 70), { farbe: "#ffffff", vx: -900, gross: 26, dauer: 0.4 }); }); }
      R.v += (v - R.v) * Math.min(1, dt * 4);
      if (R.ende) { R.schluss += dtEcht; R.v *= 1 - Math.min(1, dtEcht * 0.8); }
      // Das zweite Tablet gleitet sanft auf den Weg des ersten.
      let rutsch = 0;
      if (R.wegZiel !== null) { R.wegZiel += R.v * dt; rutsch = (R.wegZiel - R.weg) * Math.min(1, dt * 2.5); }
      R.weg += R.v * dt + rutsch;
      R.beben = Math.max(0, R.beben - dtEcht);
      P.forEach((p) => bewegen(p, dt, dtEcht));

      if (LEITER && !R.ende && R.weg > R.naechstes) setzen();
      for (const w of R.warnungen) {
        w.t += dt;
        if (w.t >= w.dauer) { w.aus = true; w.los(w); B.klang("tipp"); }
      }
      R.warnungen = R.warnungen.filter((w) => !w.aus);

      if (R.bahn) { R.bahn.t += dt; if (R.bahn.t > R.bahn.dauer) { R.bahn = null; P.forEach((p) => { p.heil = Math.max(p.heil, 0.8); }); } }

      // Die Dinge
      const fliegt = R.ende || MEIN.blase ? [] : [MEIN]; const sammelt = fliegt.filter((p) => p.schutz?.art !== "magie");
      for (const o of R.dinge) {
        o.t += dt;
        o.x += (o.vx - R.v) * dt - rutsch; o.y += o.vy * dt; o.dreh += o.vd * dt;
        if (o.welle && !o.geloest) o.y = o.y0 + Math.sin(o.t * 2.1) * o.welle;
        if (o.flug) { const b = Math.max(0, 1 - dt * 3); o.vx *= b; o.vy *= b; o.y = klemm(o.y, H * 0.08, H * 0.86); }
        if (o.geloest) { wegbringen(o, dt); continue; }
        if (o.art === "stern" || o.art === "kristall" || o.art === "herz") { sammeln(o, dt, o.art === "herz" ? fliegt : sammelt); continue; }
        if (o.art === "watte") {
          const p = fliegt.find((q) => Math.abs(o.x - q.x) < o.rx + 95 * KLEIN && Math.abs(o.y - q.y) < o.ry + 55 * KLEIN);
          if (p) { melde("weg", o); o.x = -999; punkt(1, p.x + 60, p.y - 90); B.klang("gutgemacht"); spritz(p.x + 60, p.y, 8, { farbe: ["#ff9fd2", "#ffd1ea"], kraft: 280, gross: 44 }); }
          continue;
        }
        if (o.art === "schuetze") schiessen(o, dt);
        if (o.art === "knall") knistern(o, dt);
        if (o.lehrt && o.x < K * 0.66 && !o.gesagt) { o.gesagt = true; if (bei.lernen("zauber")) R.lehre = 7; }
        for (const p of fliegt) { if (o.geloest) break; stossen(o, p); }
      }
      R.dinge = R.dinge.filter((o) => o.x > -420 && o.x < W + 2600 && o.y < H + 500 && o.y > -900 && !(o.geloest && o.gt > 1.6));

      R.effekte.forEach((e) => { e.t += dt; spiegel = Boolean(e.spiegel); e.upd(dt); }); spiegel = false;
      R.effekte = R.effekte.filter((e) => e.t < e.dauer);
      for (const p of R.funken) { p.t += dt; p.x += (p.vx - R.v * 0.3) * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - Math.min(1, dt * 1.4); }
      R.funken = R.funken.filter((p) => p.t < p.dauer);
      R.texte.forEach((q) => { q.t += dtEcht; }); R.texte = R.texte.filter((q) => q.t < 1);
      P.forEach((p) => { if (p.schutz?.art === "feuer" && Math.random() < 0.8) funke(p.x + zufall(-130, 20), p.y + zufall(-130, 40), { farbe: eins(["#ff8a2b", "#ffcf4a", "#ff5a2b"]), vx: -260, vy: zufall(-160, 60), gross: 60, dauer: 0.45 }); });
      if (Math.random() < 0.12) funke(W + 20, zufall(0, H), { farbe: LUFT.funke, vx: -R.v * 0.5, vy: zufall(-20, 20), gross: zufall(8, 18), dauer: 4 });
      bei.laden(MEIN.laden.map((l, i) => 1 - l / MEIN.voll[i]), ICH);
      if (ZWEI && !R.ende) beideInBlasen(dtEcht);
      if (R.ende && R.schluss > 1.5 && !R.fertig) { R.fertig = true; bei.ende(R.endstand ?? R.punkte); }
    }
    // Sitzen beide einen Augenblick lang in der Blase, ist der Flug vorbei. Das
    // sagt nur ein Tablet – und sagt es wieder, falls es nicht ankam.
    function beideInBlasen(dt) {
      R.beide = P.every((p) => p.blase) ? R.beide + dt : 0;
      if (!LEITER || R.beide < 0.7) return;
      R.beide = -2; bei.beide(R.punkte);
    }
    // Ein Tier folgt seinem Finger. In der Blase schwebt es ihm nur langsam nach.
    const TASTEN = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    function bewegen(p, dt, dtEcht) {
      p.heil = Math.max(0, p.heil - dt);
      p.laden = p.laden.map((l) => Math.max(0, l - dt));
      if (p.schutz) { p.schutz.t += dt; if (p.schutz.t > p.schutz.dauer) p.schutz = null; }
      if (!p.fern) {
        const kraft = 720 * dtEcht; const [auf, ab, links, rechts] = TASTEN.map((t) => R.tasten.has(t));
        if (auf) p.ty -= kraft; if (ab) p.ty += kraft;
        if (links) p.tx -= kraft; if (rechts) p.tx += kraft;
      }
      p.tx = klemm(p.tx, 150, K * 0.74); p.ty = klemm(p.ty, H * 0.1, H * 0.87);
      const altY = p.y; const zug = 1 - Math.exp(-dtEcht * (p.fern ? 12 : (p.blase ? 1.5 : 11) * Math.max(0.35, R.zeit)));
      if (!R.ende) { p.x += (p.tx - p.x) * zug; p.y += (p.ty - p.y) * zug; }
      else { p.y += (H * (ZWEI ? 0.34 + p.nr * 0.26 : 0.45) - p.y) * dtEcht * 0.6; p.x += dtEcht * 40; }
      p.vy = zwischen(p.vy, (p.y - altY) / Math.max(0.001, dtEcht), Math.min(1, dtEcht * 9));
      p.neig = zwischen(p.neig, klemm(p.vy / 2600, -0.3, 0.26), Math.min(1, dtEcht * 8));
      if (p.tier === "einhorn") spurLegen(p, dt);
      p.phase += dt * (p.blase ? 3 : R.turbo > 0 ? 17 : klemm(7.6 - p.vy / 130, 4.6, 14));
      if (p.blase) {
        p.blase.t += dt;
        if (!p.fern && !R.ende && p.blase.t > PAAR.warten && frei().some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 235)) befreien(p);
      }
    }
    // Sterne, Kristalle und Herzen gehen zum nächsten Tier. An der Schutz-Magie
    // rutschen sie aussen vorbei – sonst stünde sie einfach immer offen.
    function sammeln(o, dt, wer) {
      const zieh = R.turbo > 0 ? 340 : 125;
      if (o.art !== "herz") {
        for (const p of P) {
          if (p.schutz?.art !== "magie") continue;
          const dx = o.x - p.x; const dy = o.y - (p.y - 34); const d = Math.hypot(dx, dy) || 1; const r = 232 * KLEIN;
          if (d < r) { o.x = p.x + (dx / d) * r; o.y = p.y - 34 + (dy / d) * r; if (!o.ab) { o.ab = true; funke(o.x, o.y, { farbe: "#ffffff", gross: 60, dauer: 0.3 }); if (!p.fern) bei.lernen("abgeprallt"); } }
        }
      }
      const weit = (q) => Math.hypot((o.x - q.x) * 0.8, o.y - q.y);
      const p = wer[0];
      const ziehen = (q) => { const z = Math.min(1, dt * 11); o.x -= (o.x - q.x) * z; o.y -= (o.y - q.y) * z; };
      // Jeder Stern gehört nur einem: dem Tier, das näher ist, bei fast gleich weit
      // abwechselnd – sonst nähmen ihn beide Tablets. Zum anderen Tier fliegt er hier
      // nur: Dass er ankam, sagt das andere Tablet. Sagt es nichts, lässt er los.
      const meins = p ? weit(p) : 1e9;
      const dort = ZWEI && !DORT.blase && (DORT.schutz?.art !== "magie" || o.art === "herz") && (o.haengt || 0) < 1.2 ? weit(DORT) : 1e9;
      if (dort < zieh && dort + ((o.nr >> 1) % 2 === ICH ? 60 : -60) < meins) { o.haengt = (o.haengt || 0) + dt; ziehen(DORT); return; }
      if (meins >= zieh) return;
      const dx = o.x - p.x; const dy = o.y - p.y;
      ziehen(p);
      if (Math.abs(dx) >= 105 || Math.abs(dy) >= 78) return;
      melde("weg", o); gesammelt(o, p.x + dx, p.y + dy);
      if (o.art === "stern") { punkt(1, 0, 0); B.klang("stern"); }
      if (o.art === "kristall") { melde("kristall"); kristall(p); }
      // Wer schon drei Herzen hat, schenkt seines dem anderen.
      if (o.art === "herz") { const q = p.herzen < 3 ? p : fliegtMit(p) || p; if (q.fern) melde("herz"); else herz(q); B.klang("herz"); }
    }
    function gesammelt(o, sx, sy) { o.x = -999; spritz(sx, sy, 5, { farbe: o.art === "herz" ? "#ff8fbd" : o.art === "kristall" ? "#7fd0ff" : "#ffe27a", kraft: 230, gross: 26, dauer: 0.5 }); }
    function kristall(p) { P.forEach((q) => { q.laden = [0, 0]; }); B.klang("kristall"); text(p.x, p.y - 120, "Magie voll!", "#c8efff"); }
    function herz(p) { p.herzen = Math.min(3, p.herzen + 1); bei.herzen(p.herzen, p.nr); }
    const fliegtMit = (p) => P.find((q) => q !== p && !q.blase);
    function stossen(o, p) {
      const dx = o.x - p.x; const dy = o.y - p.y;
      const nahX = Math.abs(dx - 12) / (o.rx + 84 * KLEIN); const nahY = Math.abs(dy) / (o.ry + 40 * KLEIN); const nah = nahX * nahX + nahY * nahY;
      if (o.eis) { if (nah < 1.1) { loesen(o, "klirrt", 0); B.klang("klirr"); } return; }
      const art = p.schutz?.art; const wild = R.turbo > 0 || R.bahn;
      if (nah >= (art ? (art === "eis" ? 1.75 : 1.45) : wild ? 1.5 : 1)) return;
      if (o.art === "knall" && !wild) { if (o.klein && art) abwehren(o, p); else explodieren(o); return; }
      if (!art && !wild) { autsch(p, o); return; }
      if (art === "eis" && istStein(o)) { einfrieren(o); B.klang("klirr"); return; }
      // Mit der Schutz-Magie gibt es dafür keine Punkte: Sie kostet ja nichts.
      loesen(o, art === "feuer" ? (istWolke(o) ? "schmilzt" : "platzt") : art === "eis" ? "schnee" : R.bahn && !art ? "glitzer" : istWolke(o) ? "weg" : "prallt", art === "magie" ? 0 : 1, p);
      B.klang(art === "feuer" ? "feuer" : "abprall");
      if (p.schutz) p.schutz.stoss = 0.3;
    }
    function wegbringen(o, dt) {
      o.gt += dt;
      if (o.klein && o.geloest === "prallt") zurueck(o, dt);
      else if (o.geloest === "weg") { o.vx += 2600 * dt; o.y += Math.sin(o.t * 7) * 60 * dt; }
      else if (o.geloest === "faellt") { o.vy += 1500 * dt; o.vd = 2; }
      else if (o.geloest === "spuelt") { o.vx += 3000 * dt; o.vy += 700 * dt; o.vd = 4; }
      else if (o.geloest === "prallt") { if (!o.ab) { o.ab = true; o.vx = R.v + 900; o.vy = (o.y - (o.vonY ?? o.y)) * 3 + zufall(-160, 160); o.vd = 8; } }
      else if (o.geloest === "wirbelt" && o.um) { o.uw += 11 * dt; o.ur = Math.max(70, o.ur - 160 * dt) + (o.gt > 0.7 ? 1500 * dt * (o.gt - 0.5) : 0); o.x = o.um.wx + Math.cos(o.uw) * o.ur; o.y = o.um.wy + Math.sin(o.uw) * o.ur * 0.5 - o.gt * 180; o.dreh += 7 * dt; }
    }

    // --- Zeichnen ---------------------------------------------------------------------
    // Die Kacheln stossen genau auf Pixelgrenzen aneinander: Überlappten sie,
    // stünde bei halb durchsichtigen Wolken ein feiner Strich im Himmel.
    function kachel(img, versatz, yUnten, hoehe) {
      if (!img) return;
      const glatt = (v) => Math.round(v * px) / px;
      const b = (img.width / img.height) * hoehe; let k = Math.floor(versatz / b); let xx = -(versatz - k * b);
      while (xx < V) { const l = glatt(xx); const r = glatt(xx + b); if (k % 2) { x.save(); x.translate(r, 0); x.scale(-1, 1); x.drawImage(img, 0, yUnten - hoehe, r - l, hoehe); x.restore(); } else x.drawImage(img, l, yUnten - hoehe, r - l, hoehe); xx += b; k += 1; }
    }
    const bewegt = () => (B.ruhig() ? 0.3 : 1);
    function mal() {
      x.setTransform(px, 0, 0, px, 0, O * px);
      if (R.beben > 0 && !B.ruhig()) x.translate(Math.sin(R.beben * 80) * 14 * R.beben, Math.cos(R.beben * 66) * 12 * R.beben);
      kachel(himmel, R.weg * 0.1 * bewegt(), H + O, H + 2 * O);
      x.globalAlpha = 0.6; kachel(bankFern, R.weg * 0.34 * bewegt(), H + O + 20, 270); x.globalAlpha = 1;
      if (R.bahn) bahnMalen();
      for (const w of R.warnungen) warnungMalen(w);
      for (const o of R.dinge) if (o.art === "knall") kreisMalen(o);
      for (const o of R.dinge) if (o.x > -400 && o.x < V + 400) dingMalen(o);
      if (R.turbo > 0) tempoLinien();
      P.forEach(allesVon);
      R.effekte.forEach((e) => e.mal());
      for (const p of R.funken) {
        const u = p.t / p.dauer; const g = p.gross * (1 - u * 0.45); x.globalAlpha = Math.min(1, (1 - u) * 1.6);
        if (p.dreh) { x.save(); x.translate(p.x, p.y); x.rotate(p.w + p.dreh * p.t); x.drawImage(p.bild, -g / 2, -g / 2, g, g); x.restore(); } else x.drawImage(p.bild, p.x - g / 2, p.y - g / 2, g, g);
      }
      x.globalAlpha = 0.95; kachel(bankNah, R.weg * 1.15 * bewegt(), H + O + 320, 430); x.globalAlpha = 1;
      x.textAlign = "center"; x.font = "900 54px Inter, system-ui, sans-serif"; x.lineJoin = "round";
      for (const q of R.texte) { x.globalAlpha = Math.min(1, (1 - q.t) * 2.5); x.lineWidth = 11; x.strokeStyle = "rgba(40,24,84,0.75)"; const yy = q.y - 40 - q.t * 90; x.strokeText(q.wort, q.x, yy); x.fillStyle = q.farbe; x.fillText(q.wort, q.x, yy); }
      x.globalAlpha = 1;
    }
    // Ein Tier mit allem, was um es herum leuchtet.
    function allesVon(p) {
      const s = p.schutz; const schild = s && (s.dauer - s.t > 1.3 || Math.floor(s.t * 9) % 2 === 0);
      if (p.tier === "einhorn" && !p.blase) spurMalen(p);
      if (ZWEI) scheinMalen(p);
      if (schild && s.art === "feuer") { const q = (1 + Math.sin(R.t * 12) * 0.05) * KLEIN; x.globalAlpha = 0.65; x.drawImage(punktBild("#ff7a2b"), p.x - 250 * q, p.y - 240 * q, 470 * q, 430 * q); x.globalAlpha = 1; }
      // Nach einem Treffer blinkt es – aber ganz weg ist das eigene Tier nie.
      x.globalAlpha = p.heil > 0 && !R.ende && Math.floor(p.heil * 9) % 2 ? 0.4 : 1;
      tierHin(p); x.globalAlpha = 1;
      if (schild) schildMalen(p);
      if (p.blase) blaseMalen(p);
    }
    // Zu zweit hat jedes Kind seine Farbe: ein Schein hinter dem Tier und ein
    // Pfeil darüber, in der Farbe seiner Herzen.
    function scheinMalen(p) {
      const g = 430 * KLEIN; x.globalAlpha = p.blase ? 0.25 : 0.5; x.drawImage(punktBild(p.farbe), p.x - g / 2, p.y - g * 0.44, g, g * 0.8);
      const py = p.y - (p.schutz ? 262 : 184) * KLEIN - Math.abs(Math.sin(R.t * 3)) * 10;
      x.globalAlpha = 1; x.fillStyle = p.farbe; x.strokeStyle = "#ffffff"; x.lineWidth = 6; x.lineJoin = "round"; x.beginPath(); x.moveTo(p.x - 24, py - 30); x.lineTo(p.x + 24, py - 30); x.lineTo(p.x, py); x.closePath(); x.stroke(); x.fill();
      if (!p.fern || !p.name) return;
      // Über dem Tier des anderen steht, wer da fliegt – und warum die Zeit gerade steht.
      const wort = p.menue ? `${p.name} zaubert …` : p.name;
      x.textAlign = "center"; x.font = "900 34px Inter, system-ui, sans-serif"; x.lineWidth = 10; x.strokeStyle = p.farbe; x.strokeText(wort, p.x, py - 46); x.fillStyle = "#ffffff"; x.fillText(wort, p.x, py - 46);
    }
    function blaseMalen(p) {
      const r = 196 * KLEIN * Math.min(1, 0.4 + p.blase.t * 3) * (1 + Math.sin(R.t * 3) * 0.02); const cy = p.y - 14 + Math.sin(R.t * 1.8) * 12;
      const g = x.createRadialGradient(p.x - r * 0.3, cy - r * 0.35, r * 0.1, p.x, cy, r); g.addColorStop(0, "rgba(255,255,255,0.18)"); g.addColorStop(0.75, "rgba(210,235,255,0.24)"); g.addColorStop(1, "rgba(255,255,255,0.85)");
      x.fillStyle = g; x.beginPath(); x.arc(p.x, cy, r, 0, 7); x.fill(); x.strokeStyle = p.farbe; x.lineWidth = 9; x.setLineDash([26, 20]); x.lineDashOffset = -R.t * 60; x.stroke(); x.setLineDash([]); x.lineDashOffset = 0;
      x.strokeStyle = "rgba(255,255,255,0.95)"; x.lineWidth = 13; x.lineCap = "round"; x.beginPath(); x.arc(p.x, cy, r * 0.84, -2.7, -2.05); x.stroke();
    }
    // Wie weit es knallt – und innen, wie bald.
    function kreisMalen(o) {
      if (o.lunte === undefined || o.geloest || o.eis) return;
      const { rand } = knallVon(o); const u = klemm(1 - o.lunte / o.ganz, 0, 1); const p = 0.5 + 0.5 * Math.sin(o.t * (10 + u * 16));
      x.fillStyle = "#ff5a3c"; x.globalAlpha = 0.1 + 0.08 * p; x.beginPath(); x.arc(o.x, o.y, rand, 0, 7); x.fill();
      x.globalAlpha = 0.2; x.beginPath(); x.arc(o.x, o.y, rand * (0.3 + 0.7 * u), 0, 7); x.fill();
      x.globalAlpha = 0.75 + 0.25 * p; x.strokeStyle = "#ffe36b"; x.lineWidth = o.klein ? 7 : 9; x.setLineDash(o.klein ? [22, 18] : [34, 26]); x.lineDashOffset = -o.t * 90; x.beginPath(); x.arc(o.x, o.y, rand, 0, 7); x.stroke(); x.setLineDash([]); x.lineDashOffset = 0; x.globalAlpha = 1;
    }
    // Das Einhorn zieht eine Bahn aus Sternenlicht hinter sich her.
    function spurLegen(p, dt) {
      for (const q of p.spur) q.x -= R.v * dt;
      if (!p.spur.length || p.x - 120 - p.spur[p.spur.length - 1].x > 16) p.spur.push({ x: p.x - 104, y: p.y + 74 });
      while (p.spur.length && (p.spur[0].x < p.x - 760 || p.spur.length > 60)) p.spur.shift();
      if (Math.random() < 0.3) funke(p.x - 120, p.y + zufall(60, 110), { farbe: eins(B.BAND), vx: -120, vy: zufall(-30, 60), gross: zufall(18, 34), dauer: 0.9 });
    }
    function spurMalen(p) {
      const n = p.spur.length; if (n < 3) return;
      x.lineCap = "butt"; x.lineWidth = 15;
      B.BAND.forEach((farbe, i) => {
        const v = (i - 2) * 13; const y = (q) => q.y + v + Math.sin(q.x * 0.012 + R.t * 5) * 6;
        const g = x.createLinearGradient(p.spur[0].x, 0, p.spur[n - 1].x, 0); g.addColorStop(0, `${farbe}00`); g.addColorStop(1, `${farbe}c8`);
        x.strokeStyle = g; x.beginPath(); x.moveTo(p.spur[0].x, y(p.spur[0]));
        for (let k = 1; k < n; k += 1) x.lineTo(p.spur[k].x, y(p.spur[k]));
        x.stroke();
      });
    }
    function tierHin(p) {
      if (!p.frames) return;
      const n = p.frames.length; const i = ((Math.floor((p.phase / 6.2832) * n) % n) + n) % n; const F = B.RAHMEN;
      x.save(); x.translate(p.x, p.y + Math.sin(p.phase) * -7); x.rotate(p.neig + (R.ende ? Math.sin(R.schluss * 3) * 0.05 : 0));
      const satz = p.schutz?.art === "feuer" && p.feuerFrames ? p.feuerFrames : p.frames;
      x.drawImage(satz[i], (F.x - 0.5) * BREIT, (F.y - 0.47) * BREIT, F.w * BREIT, F.h * BREIT); x.restore();
    }
    function dingMalen(o) {
      const breite = Math.round(o.w); let img;
      if (o.art === "watte") img = vorrat.get(`watte${o.bild}|${breite}`) || skaliert(`watte${o.bild}`, breite, B.getoent(o.bild, "rgba(255, 188, 226, 0.84)"));
      else img = skaliert(o.bild, breite);
      if (!img) return;
      let yy = o.y; let g = 1; let a = 1;
      if (o.schwebt) yy += Math.sin(o.t * 1.7) * o.schwebt;
      if (o.art === "stern") { g = 1 + Math.sin(R.t * 5 + o.x * 0.01) * 0.07; }
      // Eine Knallwolke bläht sich auf und zittert, je näher der Knall kommt.
      if (o.art === "knall" && o.lunte !== undefined && !o.geloest) {
        const u = klemm(1 - o.lunte / o.ganz, 0, 1); g = 1 + 0.34 * u + 0.06 * Math.sin(o.t * (12 + u * 26));
        const s = o.w * (1.3 + u); x.globalAlpha = 0.45 + 0.4 * u; x.drawImage(punktBild("#ffb52e"), o.x - s / 2, yy - s / 2, s, s); x.globalAlpha = 1;
      }
      if (o.art === "kristall" || o.art === "herz") { yy += Math.sin(o.t * 3) * 12; x.globalAlpha = 0.55; x.drawImage(punktBild(o.art === "herz" ? "#ff8fbd" : "#7fd0ff"), o.x - 95, yy - 95, 190, 190); x.globalAlpha = 1; }
      if (o.geloest) {
        const u = o.gt;
        if (o.geloest === "platzt" || o.geloest === "klirrt" || o.geloest === "glitzer") { a = Math.max(0, 1 - u * 9); g = 1 + u * 1.5; }
        else if (o.geloest === "schmilzt") { a = Math.max(0, 1 - u * 1.8); g = 1 - u * 0.5; yy += u * 90; }
        else if (o.geloest === "schnee") { a = Math.max(0, 1 - u * 2.2); }
        else if (o.geloest === "weg") { a = Math.max(0, 1 - u * 1.3); g = 1 + u * 0.3; }
        else if (o.geloest === "wirbelt") { g = Math.max(0, 1 - u * 0.6); a = Math.max(0, 1 - Math.max(0, u - 0.9) * 2); }
        if (a <= 0) return;
      }
      const h = (o.w * img.height) / img.width;
      if (o.art === "schuetze" && o.da && !o.geloest && !o.eis) { schuetzeMalen(o, yy, h, img); return; }
      x.globalAlpha = a;
      if (o.dreh || g !== 1) { x.save(); x.translate(o.x, yy); if (o.dreh) x.rotate(o.dreh); x.scale(g, g); x.drawImage(img, -o.w / 2, -h / 2, o.w, h); x.restore(); }
      else x.drawImage(img, o.x - o.w / 2, yy - h / 2, o.w, h);
      if (o.eis && !o.geloest) { const e = skaliert("eis", 260); const b = Math.max(o.w, h) * 1.22; if (e) { x.globalAlpha = 0.72; x.drawImage(e, o.x - b / 2, yy - b * 0.48, b, b * 0.95); } }
      x.globalAlpha = 1;
    }
    // Er holt Luft: wird dick, zittert, und im Mund glüht es. Beim Schuss ruckt er zurück.
    function schuetzeMalen(o, yy, h, img) {
      const u = o.schuesse > 0 ? klemm((o.takt - PAUSE + SCHUSS.holt) / SCHUSS.holt, 0, 1) : 0; const ruck = (o.stoss || 0) / 0.3;
      x.save(); x.translate(o.x + ruck * 34 + u * Math.sin(o.t * 46) * 4, yy); x.rotate(0.05 * u - 0.1 * ruck); x.scale(1 + 0.1 * u - 0.14 * ruck, 1 + 0.14 * u + 0.06 * ruck);
      x.drawImage(img, -o.w / 2, -h / 2, o.w, h);
      const g = o.w * (0.22 + 0.34 * u + 0.3 * ruck);
      x.globalAlpha = 0.35 * (o.schuesse > 0 ? 1 : 0) + 0.6 * Math.max(u, ruck); x.drawImage(punktBild("#ff6f9a"), SCHUSS.mund[0] * o.w - g / 2, SCHUSS.mund[1] * h - g / 2, g, g);
      x.restore(); x.globalAlpha = 1;
    }
    function warnungMalen(w) {
      if (w.t < 0) return;
      const p = Math.abs(Math.sin(w.t * 8));
      const wx = V - 66; const g = 1 + p * 0.14;
      x.save(); x.translate(wx, w.y); x.scale(g, g); x.fillStyle = "#ff4f5e"; x.strokeStyle = "#fff"; x.lineWidth = 7; x.lineJoin = "round";
      x.beginPath(); x.moveTo(-52, 0); x.lineTo(24, -46); x.lineTo(24, 46); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = "#fff"; x.fillRect(-4, -20, 11, 24); x.beginPath(); x.arc(1.5, 17, 6.5, 0, 7); x.fill(); x.restore();
    }
    function tempoLinien() {
      x.strokeStyle = "#ffffff"; x.lineCap = "round";
      for (let i = 0; i < 16; i += 1) { const yy = ((i * 0.618) % 1) * H; const l = 180 + (i % 4) * 110; const xx = V + 200 - ((R.t * 2300 + i * 377) % (V + 700)); x.globalAlpha = 0.4; x.lineWidth = 5 + (i % 3) * 3; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + l, yy); x.stroke(); }
      x.globalAlpha = 1;
    }
    function bahnMalen() {
      const b = R.bahn; const hin = R.weg - b.weg0; const a = Math.min(1, b.t * 3, (b.dauer - b.t) * 2); x.lineCap = "round"; x.lineJoin = "round";
      BUNT.forEach((f, i) => { x.strokeStyle = f; x.globalAlpha = 0.8 * a; x.lineWidth = 19; x.beginPath(); let los = false; for (let d = 0; d <= Math.min(b.lang, b.t * 2600); d += 40) { const xx = b.x0 + d - hin; if (xx < -80 || xx > V + 80) continue; const yy = bahnY(d) + 62 + i * 17; if (los) x.lineTo(xx, yy); else { x.moveTo(xx, yy); los = true; } } x.stroke(); });
      x.globalAlpha = 1;
    }
    function schildMalen(p) {
      const s = p.schutz; if (s.stoss) s.stoss = Math.max(0, s.stoss - 0.016);
      const auf = Math.min(1, s.t * 5); const k0 = auf * KLEIN * (1 + Math.sin(R.t * 5) * 0.02 + (s.stoss || 0) * 0.4); const cx = p.x + 8; const cy = p.y - 34;
      if (s.art === "blase" || s.art === "eis") {
        const r = 208 * k0; const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
        const [i, m, k] = s.art === "blase" ? ["rgba(255,255,255,0.12)", "rgba(120,205,255,0.16)", "rgba(120,215,255,0.75)"] : ["rgba(255,255,255,0.2)", "rgba(200,242,255,0.18)", "rgba(225,250,255,0.85)"];
        g.addColorStop(0, i); g.addColorStop(0.78, m); g.addColorStop(1, k); x.fillStyle = g; x.beginPath();
        if (s.art === "blase") x.arc(cx, cy, r, 0, 7);
        else for (let e = 0; e < 8; e += 1) { const w = e * 0.7854 + 0.39; x.lineTo(cx + Math.cos(w) * r * 1.05, cy + Math.sin(w) * r * 1.05); }
        x.closePath(); x.fill(); x.strokeStyle = s.art === "blase" ? "rgba(235,250,255,0.95)" : "#ffffff"; x.lineWidth = 6; x.stroke();
        if (s.art === "blase") { x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 13; x.lineCap = "round"; x.beginPath(); x.arc(cx, cy, r * 0.84, -2.7, -2.05); x.stroke(); }
        else for (let e = 0; e < 6; e += 1) { const w = e * 1.047 + R.t * 1.3; x.drawImage(punktBild("#ffffff", "flocke"), cx + Math.cos(w) * r - 26, cy + Math.sin(w) * r - 26, 52, 52); }
      }
      // Die Schutz-Magie: goldene Blütenblätter, die sich ringsum schliessen.
      if (s.art === "magie") {
        const r = 212 * k0; const g = x.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
        g.addColorStop(0, "rgba(255,240,190,0.05)"); g.addColorStop(0.75, "rgba(255,205,120,0.22)"); g.addColorStop(1, "rgba(255,150,205,0.6)");
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
        for (let e = 0; e < 8; e += 1) {
          const w = e * 0.7854 + R.t * 0.5; x.save(); x.translate(cx, cy); x.rotate(w); x.strokeStyle = e % 2 ? "#ffd75e" : "#ff9ccd"; x.lineWidth = 8; x.globalAlpha = 0.95;
          x.beginPath(); x.moveTo(r * 0.72, -r * 0.4); x.quadraticCurveTo(r * 1.24, 0, r * 0.72, r * 0.4); x.stroke(); x.restore();
        }
        x.globalAlpha = 1; x.strokeStyle = "#fff6d8"; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
        for (let e = 0; e < 5; e += 1) { const w = e * 1.2566 - R.t * 1.5; x.drawImage(punktBild("#ffe27a"), cx + Math.cos(w) * r - 26, cy + Math.sin(w) * r - 26, 52, 52); }
      }
      if (s.art === "bogen") {
        x.lineCap = "round";
        BUNT.forEach((f, i) => { x.strokeStyle = f; x.globalAlpha = 0.9; x.lineWidth = 17; x.beginPath(); x.arc(cx - 10, cy, (238 - i * 16) * k0, -1.15, 1.15); x.stroke(); });
        x.globalAlpha = 0.2; x.fillStyle = "#ffffff"; x.beginPath(); x.arc(cx - 10, cy, 150 * k0, 0, 7); x.fill(); x.globalAlpha = 1;
      }
    }

    // --- Was über die Leitung geht --------------------------------------------------
    // Eine Nachricht sind Reihen aus ganzen Zahlen: zuerst der Himmel, dann das
    // Tier, dann jedes Ereignis, das noch nicht bestätigt ist. Die Dinge darin
    // stehen immer so da, wie sie beim Abschicken sind.
    const gz = Math.round;
    function zahlen({ art, o, zahlen: z }) {
      if (art === "ding") return [o.nr, ARTEN.indexOf(o.art), BILDER.indexOf(o.bild), gz(o.x + R.weg), gz(o.y), gz(o.vx), gz(o.vy), gz(o.vd * 100), gz(o.dreh * 100), gz(o.t * 100), gz(o.w), gz(o.y0 || 0), gz(o.welle || 0), o.wand || 0, gz(o.schwebt || 0), (o.lehrt ? 1 : 0) + (o.flug ? 2 : 0) + (o.eis ? 4 : 0) + (o.klein ? 8 : 0), gz((o.takt || 0) * 100), gz(o.schuesse || 0), o.lunte === undefined ? 0 : gz(Math.max(0.01, o.lunte) * 100), gz((o.ganz || 0) * 100)];
      if (art === "warnung") return [gz(o.y), gz(o.t * 100), gz(o.dauer * 100)];
      return o ? [o.nr, ...z] : z;
    }
    function nachricht() {
      const p = MEIN; const s = p.schutz;
      return [
        [N.lauf, N.dort, N.gehoert, gz(R.weg), gz(V), pause ? 0 : gz(R.wunsch * 100), R.meine, R.deine],
        [gz(p.x), gz(p.y), p.herzen, p.blase ? 1 : 0, s ? SCHILDE.indexOf(s.art) : 0, s ? gz(Math.max(0, s.dauer - s.t) * 100) : 0, gz(p.heil * 100), p.menue ? 1 : 0],
        ...N.offen.map((e) => [e.nr, EREIGNIS[e.art], ...zahlen(e)]),
      ];
    }
    // Der Himmel springt: beim ersten Hören nach dem Neuladen.
    function springen(weg) {
      const d = weg - R.weg; R.weg = weg; R.dinge.forEach((o) => { o.x -= d; });
      if (!LEITER) return;
      R.naechstes = weg + 500; R.wandBei = weg + 5000; R.herzBei = weg + 3000; R.kristallBei = weg + 4000; R.letztes = "sterne"; R.erste = true; R.knallDa = true; R.schuetzeDa = true;
    }
    function hoeren([kopf, tier, ...ereignisse]) {
      const [lauf, dort, gehoert, weg, breite, wunsch, meine, deine] = kopf;
      if (lauf !== N.dort) {
        // Zum ersten Mal – oder drüben wurde neu geladen: Es bekommt alles, was hier fliegt.
        N.dort = lauf; N.gehoert = 0; N.offen = [];
        R.dinge.forEach((o) => { if (!o.geloest) melde("ding", o); });
        if (LEITER) R.warnungen.forEach((w) => melde("warnung", w));
        if (deine > R.meine) R.meine = deine;
        if (LEITER && weg > R.weg + 800) springen(weg);
      }
      N.kontakt = dort === N.lauf;
      if (breite !== breiteDort) { breiteDort = breite; breiten(); }
      R.dort = wunsch / 100;
      if (meine > R.deine) R.deine = meine;
      zaehlen();
      tierHoeren(DORT, tier);
      if (!N.kontakt) return;
      N.offen = N.offen.filter((e) => e.nr > gehoert);
      if (!LEITER) { if (Math.abs(weg - R.weg) > 800) springen(weg); R.wegZiel = weg; }
      for (const [nr, art, ...z] of ereignisse) if (nr > N.gehoert) { N.gehoert = nr; geschehen(art, z); }
    }
    function tierHoeren(p, [tx, ty, herzen, blase, schild, rest, heil, menue]) {
      p.tx = tx; p.ty = ty; p.heil = heil / 100; p.menue = Boolean(menue);
      if (herzen !== p.herzen) { p.herzen = herzen; bei.herzen(herzen, p.nr); }
      if (blase && !p.blase) { p.blase = { t: 0 }; B.klang("blase"); if (!R.ende) bei.blase(p.nr); } else if (!blase && p.blase) befreit(p);
      const art = SCHILDE[schild];
      if (!art) p.schutz = null;
      else if (p.schutz?.art === art) p.schutz.dauer = p.schutz.t + rest / 100;
      else { p.schutz = { art, t: 0, dauer: rest / 100 }; if (art === "magie") B.klang("schutz"); }
    }
    function geschehen(art, z) {
      const E = EREIGNIS; const p = DORT;
      if (art === E.ding) { dingHoeren(z); return; }
      if (art === E.warnung) { R.warnungen.push({ y: z[0], t: z[1] / 100, dauer: z[2] / 100, los() {} }); bei.lernen("fels"); return; }
      if (art === E.bahn) { bahnAuf(z[0] - R.weg, z[1], z[2], z[3]); return; }
      if (art === E.kristall) { kristall(p); return; }
      if (art === E.herz) { if (!MEIN.blase) herz(MEIN); B.klang("herz"); return; }
      if (art === E.wand) { wandKommt(); return; }
      if (art === E.zauber) { spiegel = true; wirken(p, MAGIEN[z[0]].id, z[1]); spiegel = false; return; }
      const o = R.dinge.find((q) => q.nr === z[0]);
      if (!o || o.geloest) return;
      spiegel = true; // Was drüben geschah, geht nicht wieder zurück.
      if (art === E.geloest) { aufloesen(o, WIE[z[1]], p.y); if (WIE[z[1]] === "wirbelt") { const e = R.effekte.find((q) => q.wirbel); if (e) einwirbeln(o, e); } }
      if (art === E.weg) gesammelt(o, o.x, o.y);
      if (art === E.eis) vereisen(o);
      if (art === E.watte) watte(o);
      spiegel = false;
      if (art === E.knall) explodieren(o);
    }
    function dingHoeren([nr, art, bild, xw, y, vx, vy, vd, dreh, t, w, y0, welle, wand, schwebt, was, takt, schuesse, lunte, ganz]) {
      if (R.dinge.some((o) => o.nr === nr)) return;
      const o = ding(BILDER[bild], xw - R.weg, y, { nr, w, art: ARTEN[art], vx, vy, vd: vd / 100, dreh: dreh / 100, t: t / 100, wand, schwebt, takt: takt / 100, schuesse });
      if (welle) { o.y0 = y0; o.welle = welle; }
      if (lunte) { o.lunte = lunte / 100; o.ganz = ganz / 100; }
      o.lehrt = Boolean(was & 1); o.flug = Boolean(was & 2); o.eis = Boolean(was & 4); o.klein = Boolean(was & 8);
    }

    // --- Finger und Tasten ----------------------------------------------------------
    // Der Finger darf überall liegen: Es zählt, wohin er zieht.
    const runter = (e) => {
      const p = MEIN;
      if (p.finger && p.finger.id !== e.pointerId) return;
      e.preventDefault();
      try { leinwand.setPointerCapture(e.pointerId); } catch { /* egal */ }
      p.finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; p.tx = p.x; p.ty = p.y;
      bei.beruehrt(ICH);
    };
    const zug = (e) => {
      const p = MEIN; if (p.finger?.id !== e.pointerId) return;
      const s = (V / leinwand.clientWidth) * 1.25;
      p.tx = klemm(p.tx + (e.clientX - p.finger.x) * s, 150, K * 0.74); p.ty = klemm(p.ty + (e.clientY - p.finger.y) * s, H * 0.1, H * 0.87);
      p.finger.x = e.clientX; p.finger.y = e.clientY;
      p.gezogen += 1; if (p.gezogen === 6) bei.gezogen(ICH);
    };
    const hoch = (e) => { if (MEIN.finger?.id === e.pointerId) MEIN.finger = null; };
    const taste = (e) => { if (!TASTEN.includes(e.key)) return; e.preventDefault(); R.tasten.add(e.key); bei.gezogen(ICH); };
    const tasteAuf = (e) => R.tasten.delete(e.key);
    leinwand.addEventListener("pointerdown", runter); leinwand.addEventListener("pointermove", zug);
    leinwand.addEventListener("pointerup", hoch); leinwand.addEventListener("pointercancel", hoch); leinwand.addEventListener("lostpointercapture", hoch);
    window.addEventListener("keydown", taste); window.addEventListener("keyup", tasteAuf);

    // --- Der Lauf --------------------------------------------------------------------
    let zuletzt = 0; let mass = 0; let zaehler = 0; let neuMass = 0;
    function bildLauf(jetzt) {
      if (!lebt) return;
      anim = window.requestAnimationFrame(bildLauf);
      const dt = Math.min(0.05, (jetzt - (zuletzt || jetzt)) / 1000); zuletzt = jetzt;
      if (pause) return;
      schritt(dt); mal();
      // Zu langsam? Dann ein wenig gröber zeichnen – flüssig geht vor scharf.
      if (dt > 0 && dt < 0.05) { mass += dt; zaehler += 1; }
      if (zaehler === 120) { if (mass / 120 > 0.0225 && guete > 0.6) { guete *= 0.82; masse(); } mass = 0; zaehler = 0; }
    }
    const neu = () => { window.clearTimeout(neuMass); neuMass = window.setTimeout(() => { if (lebt) { masse(); if (pause) mal(); } }, 120); };
    window.addEventListener("resize", neu);
    masse(); P.forEach((p) => { p.y = H * (ZWEI ? 0.3 + p.nr * 0.32 : 0.46); p.ty = p.y; p.x = Math.min(330, K * 0.3); p.tx = p.x; });
    mal();
    anim = window.requestAnimationFrame(bildLauf);

    return {
      R, zaubern, schuetzen, hilft, nachricht, hoeren,
      kontakt: () => N.kontakt,
      beenden: (punkte) => { R.endstand = punkte; beenden(); },
      groesse: () => ({ W, H, V, K, O, px, guete }),
      schritt: (dt) => schritt(dt), malen: mal, // für die Prüfung
      menue: (an) => { MEIN.menue = an; R.menue = an; if (an) R.lehre = 0; },
      halt: () => { pause = true; }, weiter: () => { pause = false; zuletzt = 0; },
      schonen: () => { MEIN.heil = Math.max(MEIN.heil, 1.5); }, // nach einer Pause
      heilen: () => { MEIN.blase = null; MEIN.herzen = 3; MEIN.heil = 2; bei.herzen(3, ICH); },
      stop: () => {
        lebt = false; window.cancelAnimationFrame(anim); window.clearTimeout(neuMass);
        window.removeEventListener("resize", neu); window.removeEventListener("keydown", taste); window.removeEventListener("keyup", tasteAuf);
        leinwand.removeEventListener("pointerdown", runter); leinwand.removeEventListener("pointermove", zug);
      },
    };
  }

  window.HimmelFlug = { MAGIEN, STUFEN, HIMMEL, FARBEN, PAAR, ZIEL, alleBilder, starten };
})();
