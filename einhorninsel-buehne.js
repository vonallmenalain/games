/*
 * Einhorninsel – die Bühne der freien Spielwelt: zeichnet, was
 * einhorninsel-welt.js rechnet, nimmt Finger, Tasten und Zauberknöpfe
 * entgegen und hält zwei Geräte auf demselben Stand.
 *
 * Jedes Gerät lenkt sein eigenes Einhorn und meldet es zehnmal in der
 * Sekunde (live-Zweig, siehe LernappZwei.live). Stücke je Runde:
 *   <runde>-0/1   wo Einhorn 0 oder 1 steht, seine letzten Zauber
 *   <runde>-2/3   was es geöffnet, gesammelt, besänftigt hat (bleibt)
 *   <runde>-4/5   die Murrlinge, von dem, der sie rechnet (sonst Einhorn 0)
 * Wer die Seite neu lädt, liest die eigenen Stücke und ist wieder dort.
 */
(() => {
  "use strict";
  const E = window.EinhornWelt;
  const B = window.EinhornBild;
  if (!E || !B) return;
  const { el } = B;
  const MAGIEFARBE = ["#ffcf3f", "#4fc46a", "#6fd0ff", "#3f8cff", "#ff7a2f", "#a878ff"];
  const MAGIEKLANG = ["licht", "blumen", "eis", "wasser", "feuer", "sturm"];
  const KREISFARBE = { dorn: "90,150,60", wolke: "150,110,255", gross: "90,60,120", yeti: "110,180,230", krake: "240,110,110", drache: "255,120,40", vogel: "120,130,255", koenig: "110,60,150" };
  const KLEIN = { murr: 0, glut: 1, frost: 2, dorn: 3, wolke: 8, dieb: 9, qualle: 10, gross: 11 };
  const FROH = { murr: 4, glut: 5, frost: 6, dorn: 7, wolke: 6, dieb: 4, qualle: 5, gross: 4 };
  const TAU = Math.PI * 2;

  // Was in welcher Landschaft als Wand dasteht: [Blatt, Nummer, Grösse, wie oft].
  const WAND = {
    wald: [["wald", 0, 1.75, 5], ["wald", 1, 1.8, 4], ["wald", 3, 1.25, 3], ["wald", 4, 1.2, 1], ["wald", 2, 1.2, 1]],
    frost: [["land", 0, 1.8, 6], ["land", 2, 1.7, 2], ["land", 1, 1.25, 2], ["land", 3, 1.2, 0.3]],
    meer: [["land", 5, 1.45, 5], ["land", 6, 1.45, 4], ["land", 12, 1.4, 1.5], ["land", 7, 1.1, 0.4]],
    feuer: [["land", 8, 1.45, 5], ["land", 9, 1.65, 3], ["land", 10, 1.25, 1.6], ["land", 11, 1.35, 0.6]],
    sturm: [["land", 12, 1.6, 4], ["land", 13, 1.65, 4], ["land", 15, 1.2, 1], ["wald", 3, 1.2, 1.5]],
    strand: [["land", 4, 1.9, 5], ["wald", 3, 1.2, 2], ["wald", 4, 1.2, 1]],
    schloss: [["land", 12, 1.5, 3], ["land", 9, 1.6, 3], ["wald", 1, 1.8, 2]],
  };
  WAND.labyrinth = [["wald", 3, 1.3, 7], ["wald", 2, 1.3, 1.6]];
  // Was man in welcher Landschaft sammelt.
  const STERNBILD = { wald: ["klein", 0], labyrinth: ["wald", 7], frost: ["klein", 1], meer: ["klein", 2], feuer: ["klein", 3], sturm: ["klein", 4], turm: ["sachen", 15] };
  const GRUND = {
    labyrinth: { boden: "weg", wand: "waldboden", rand: "#4c6b34", kante: "#7ea650" },
    wald: { boden: "wiese", wand: "waldboden", rand: "#4c6b34", kante: "#8db65b" },
    frost: { boden: "schnee", wand: "schnee", rand: "#9fbfd8", kante: "#ffffff" },
    meer: { boden: "sand", wand: "meer", rand: "#2f7f93", kante: "#f4e2b0" },
    feuer: { boden: "lavafels", wand: "lavafels", rand: "#3a2320", kante: "#8d5a48", dunkel: 0.4 },
    sturm: { boden: "klippe", wand: "klippe", rand: "#5d7350", kante: "#a9c08a" },
    turm: { boden: "stein", wand: "", rand: "#1d1630", kante: "#6d5a92" },
  };
  // Die Gegenden der Insel: Mitte, Ausdehnung, Landschaft.
  const GEGEND = [[30, 11, 11, 8, "frost"], [13, 13, 10, 8, "sturm"], [69, 15, 12, 9, "feuer"], [73, 28, 8, 6, "schloss"], [56, 8, 8, 5, "schloss"], [75, 42, 10, 8, "strand"]];

  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

  // --- Bilder in der richtigen Grösse vormalen ----------------------------------
  // Ein Ding vom Sammelblatt, einmal auf die Zielgrösse gerechnet: So legt das
  // Canvas nur noch fertige Bilder auf, das ist auf dem Tablet viel schneller.
  const fertig = new Map();
  const blaetter = new Map();
  function blattBild(name) {
    if (!blaetter.has(name)) { blaetter.set(name, null); B.bild(name).then((b) => blaetter.set(name, b)); }
    return blaetter.get(name);
  }
  function ding(blatt, nr, px) {
    const p = Math.max(8, Math.round(px));
    const k = `${blatt}|${nr}|${p}`;
    if (fertig.has(k)) return fertig.get(k);
    const b = blattBild(blatt);
    if (!b) return null;
    const c = document.createElement("canvas");
    c.width = p;
    c.height = p;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    if (B.BLATT[blatt]) B.dingMalen(g, b, blatt, nr, 0, 0, p); else g.drawImage(b, 0, 0, p, p);
    fertig.set(k, c);
    if (fertig.size > 420) fertig.delete(fertig.keys().next().value);
    return c;
  }

  /*
   * baue(ctx, o) – o:
   *   karte, name, magien, saat, schwer, runde (Nummer für die live-Stücke),
   *   ich (0, 1 oder null zum Zuschauen), allein (beide auf einem Gerät),
   *   startOrt (Insel: vor welchem Haus), herzen ([mehr, mehr]), betreten(ort)
   *   (auf ein Haus getippt und angekommen), wohin() → ort (Funkels Spur),
   *   live (LernappZwei.live(raum) oder null), geholt (offene Truhen),
   *   ort(name) → { auf, sterne, alle, braucht }   (nur Insel)
   *   beimOrt(name | null, figur)   welches Haus gerade nah ist
   *   geschafft(ergebnis), ereignis(e), pause()
   */
  function baue(ctx, o) {
    const { karte } = o;
    const insel = karte.art === "insel";
    const lokal = o.allein ? [0, 1] : o.ich === null ? [] : [o.ich];
    const W = E.laden(karte, { magien: o.magien, saat: o.saat, schwer: o.schwer, lokal, host: o.allein || o.ich === 0, geholt: o.geholt });
    W.stumm = true;
    // Auf der Insel liegen jedes Mal andere Hufeisen – nur ein paar.
    if (insel) { const w = E.zufall((o.saat || 1) ^ 0x51f3); W.dinge = W.dinge.filter((d) => d.art !== "hufeisen" || w() < 0.26); }
    // Wer aus einem Abenteuer kommt, steht vor dessen Haus.
    const daheim = insel && W.orte.find((q) => q.ort === o.startOrt);
    if (daheim) W.spieler.forEach((p) => { p.x = daheim.x + (p.f ? 1.1 : -1.1); p.y = daheim.y + 2.3; if (E.zu(W, E.feldBei(W, p.x, p.y), p)) p.x = daheim.x; p.sicher = { x: p.x, y: p.y }; });
    // Geputzt und gefüttert: ein Herz mehr.
    (o.herzen || []).forEach((mehr, f) => { const P = W.spieler[f]; if (mehr && lokal.includes(f)) { P.max += mehr; P.herz = P.max; } });
    if (!o.allein) W.spieler.forEach((p) => { p.da = lokal.includes(p.f); });
    const wirt = el("div", `ei-welt ist-${karte.art}${o.allein ? " ist-allein" : ""}`);
    const leinwand = el("canvas", "ei-welt-bild");
    const g = leinwand.getContext("2d");
    const hud = el("div", "ei-hud");
    wirt.append(leinwand, hud);

    let T = 64;                 // ein Feld in Punkten des Canvas
    let dpr = 1;
    let breit = 0;
    let hoch = 0;
    let kamera = { x: W.spieler[o.ich === 1 ? 1 : 0].x, y: W.spieler[o.ich === 1 ? 1 : 0].y, zoom: 1, wackel: 0 };
    let aktiv = o.ich === 1 ? 1 : 0;
    let angehalten = false;
    let weg = false;
    const ruhig = B.ruhig();
    const teile = [];           // Funken, Herzen, Schneeflocken
    const strahlen = [];
    const schrift = [];
    const falter = [];
    const spuren = [];          // Hufspuren mit Glitzer
    let wegweiser = null;       // Funkels Leuchtspur
    let fertigGemeldet = false;

    // ==========================================================================
    // Der Boden: in Stücken von acht mal acht Feldern vorgemalt
    // ==========================================================================
    const STUECK = 8;
    const BP = 64;              // Bodenpunkte je Feld
    const boeden = new Map();
    const c0 = (x, y) => (x < 0 || y < 0 || x >= W.breit || y >= W.hoch ? (insel ? " " : "#") : W.fest[y * W.breit + x]);
    const landschaft = (x, y) => {
      if (!insel) return karte.art;
      for (const [gx, gy, rx, ry, art] of GEGEND) { const d = Math.hypot((x - gx) / rx, (y - gy) / ry) + (hash(x, y) - 0.5) * 0.16; if (d < 1) return art; }
      // Am Meer ist Strand.
      for (let r = 1; r <= 2; r += 1) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (c0(x + dx, y + dy) === " ") return "strand";
      return "wald";
    };
    const istWand = (x, y) => c0(x, y) === "#" && !(insel && W.orte.some((q) => Math.abs(q.x - 0.5 - x) <= 1 && q.y - 0.5 === y));
    const grundVon = (l) => GRUND[l === "strand" ? "meer" : l === "schloss" ? "feuer" : l] || GRUND.wald;
    const muster = new Map();
    const kacheln = new Map();
    function kachel(name) {
      if (!kacheln.has(name)) { kacheln.set(name, null); B.bild(`t-${name}`).then((b) => { kacheln.set(name, b); }); }
      return kacheln.get(name);
    }
    // Der Umriss aller Felder, für die ist(x, y) gilt, mit runden Ecken.
    function umriss(q, ist, x0, y0, n, r) {
      q.beginPath();
      const s = BP;
      for (let y = y0 - 1; y <= y0 + n; y += 1) for (let x = x0 - 1; x <= x0 + n; x += 1) {
        const px = (x - x0) * s;
        const py = (y - y0) * s;
        const [o1, u1, l1, r1] = [ist(x, y - 1), ist(x, y + 1), ist(x - 1, y), ist(x + 1, y)];
        if (ist(x, y)) {
          const e = [o1 || l1 ? 0 : r, o1 || r1 ? 0 : r, u1 || r1 ? 0 : r, u1 || l1 ? 0 : r].map((v) => v * s);
          q.moveTo(px + e[0], py);
          q.lineTo(px + s - e[1], py);
          if (e[1]) q.quadraticCurveTo(px + s, py, px + s, py + e[1]);
          q.lineTo(px + s, py + s - e[2]);
          if (e[2]) q.quadraticCurveTo(px + s, py + s, px + s - e[2], py + s);
          q.lineTo(px + e[3], py + s);
          if (e[3]) q.quadraticCurveTo(px, py + s, px, py + s - e[3]);
          q.lineTo(px, py + e[0]);
          if (e[0]) q.quadraticCurveTo(px, py, px + e[0], py);
          q.closePath();
        } else {
          // Innenecken ausrunden.
          const k = r * s * 0.8;
          const ecke = (ex, ey, dx, dy) => { q.moveTo(ex, ey); q.lineTo(ex + dx * k, ey); q.quadraticCurveTo(ex, ey, ex, ey + dy * k); q.closePath(); };
          if (o1 && l1) ecke(px, py, 1, 1);
          if (o1 && r1) ecke(px + s, py, -1, 1);
          if (u1 && l1) ecke(px, py + s, 1, -1);
          if (u1 && r1) ecke(px + s, py + s, -1, -1);
        }
      }
    }
    // Nur der Saum: Kanten, an denen die Fläche aufhört.
    function saum(q, ist, x0, y0, r) {
      q.beginPath();
      const s = BP;
      const e = r * s;
      for (let y = y0 - 1; y <= y0 + STUECK; y += 1) for (let x = x0 - 1; x <= x0 + STUECK; x += 1) {
        if (!ist(x, y)) continue;
        const px = (x - x0) * s;
        const py = (y - y0) * s;
        const [o1, u1, l1, r1] = [ist(x, y - 1), ist(x, y + 1), ist(x - 1, y), ist(x + 1, y)];
        if (!o1) { q.moveTo(px + (l1 ? 0 : e), py); q.lineTo(px + s - (r1 ? 0 : e), py); if (!r1) q.quadraticCurveTo(px + s, py, px + s, py + e); }
        if (!r1) { q.moveTo(px + s, py + (o1 ? 0 : e)); q.lineTo(px + s, py + s - (u1 ? 0 : e)); if (!u1) q.quadraticCurveTo(px + s, py + s, px + s - e, py + s); }
        if (!u1) { q.moveTo(px + s - (r1 ? 0 : e), py + s); q.lineTo(px + (l1 ? 0 : e), py + s); if (!l1) q.quadraticCurveTo(px, py + s, px, py + s - e); }
        if (!l1) { q.moveTo(px, py + s - (u1 ? 0 : e)); q.lineTo(px, py + (o1 ? 0 : e)); if (!o1) q.quadraticCurveTo(px, py, px + e, py); }
      }
      q.lineCap = "round";
      q.lineJoin = "round";
      q.stroke();
    }
    const MUSTERPX = { wiese: 400, sand: 320, schnee: 320, meer: 320, lava: 256, stein: 256, weg: 256, abgrund: 512, waldboden: 320, lavafels: 320, klippe: 320, wasser: 256, eis: 256 };
    function fuelle(q, name, x0, y0, ersatz) {
      const b = kachel(name);
      if (!b) { q.fillStyle = ersatz; q.fill(); return false; }
      if (!muster.has(name)) {
        const c = document.createElement("canvas");
        const p = MUSTERPX[name] || 256;
        c.width = p;
        c.height = p;
        c.getContext("2d").drawImage(b, 0, 0, p, p);
        muster.set(name, { c, p });
      }
      const m = muster.get(name);
      q.save();
      q.clip();
      const ox = -(((x0 * BP) % m.p) + m.p) % m.p;
      const oy = -(((y0 * BP) % m.p) + m.p) % m.p;
      for (let y = oy; y < STUECK * BP; y += m.p) for (let x = ox; x < STUECK * BP; x += m.p) q.drawImage(m.c, x, y);
      q.restore();
      return true;
    }
    const ERSATZ = { wiese: "#8fc062", waldboden: "#4a4a2c", schnee: "#e8f1fa", sand: "#ecd9a6", meer: "#2b8aa0", lavafels: "#4a3a3a", lava: "#f0701e", stein: "#6f6480", klippe: "#8ba277", weg: "#d8b781", abgrund: "#141a38", wasser: "#4aa9dc", eis: "#bfe6f7" };
    function wandWahl(x, y) {
      const l = WAND[landschaft(x, y)] || WAND.wald;
      let h = hash(x * 3 + 1, y * 5 + 2) * l.reduce((s, w) => s + w[3], 0);
      for (const w of l) { h -= w[3]; if (h <= 0) return w; }
      return l[0];
    }
    const wandLage = (x, y) => ({ dx: (hash(x + 7, y) - 0.5) * 0.3, dy: (hash(x, y + 9) - 0.5) * 0.16, s: 0.88 + hash(x + 3, y + 3) * 0.28 });
    // Wo ein Einhorn dahinter stehen kann, wird die Wand jedes Mal neu
    // einsortiert; alle anderen Bäume stehen fest im vorgemalten Boden.
    const offenBei = (x, y) => { const c = c0(x, y); return c !== "#" && c !== " "; };
    const vorne = (x, y) => offenBei(x, y - 1) || offenBei(x - 1, y - 1) || offenBei(x + 1, y - 1) || offenBei(x, y - 2);
    function bodenStueck(sx, sy) {
      const k = `${sx}|${sy}`;
      const alt = boeden.get(k);
      if (alt?.ganz) return alt.c;
      if (alt && alt.wann > performance.now() - 400) return alt.c;
      const c = alt?.c || document.createElement("canvas");
      c.width = STUECK * BP;
      c.height = STUECK * BP;
      const q = c.getContext("2d");
      const x0 = sx * STUECK;
      const y0 = sy * STUECK;
      let ganz = true;
      const fl = (ist, name, r = 0.4) => { umriss(q, ist, x0, y0, STUECK, r); ganz = fuelle(q, name, x0, y0, ERSATZ[name]) && ganz; };
      const strich = (ist, farbe, dicke, r = 0.4) => { umriss(q, ist, x0, y0, STUECK, r); q.strokeStyle = farbe; q.lineWidth = dicke; q.lineJoin = "round"; q.stroke(); };
      const alles = () => true;
      if (insel) {
        const land = (x, y) => c0(x, y) !== " ";
        fl(alles, "wasser");
        q.fillStyle = "rgba(20,90,160,.28)";
        q.fillRect(0, 0, c.width, c.height);
        strich(land, "rgba(255,255,255,.5)", 26, 0.48);
        strich(land, "#f3e3b3", 13, 0.48);
        fl(land, "sand", 0.48);
        const arten = { wald: "wiese", frost: "schnee", sturm: "klippe", feuer: "lavafels", schloss: "klippe" };
        for (const [l, t] of Object.entries(arten)) {
          const ist = (x, y) => land(x, y) && landschaft(x, y) === l;
          let da = false;
          for (let y = y0 - 1; y <= y0 + STUECK && !da; y += 1) for (let x = x0 - 1; x <= x0 + STUECK; x += 1) if (ist(x, y)) { da = true; break; }
          if (da) { strich(ist, GRUND[l === "schloss" ? "wald" : l].kante, 7, 0.48); fl(ist, t, 0.48); if (l === "schloss") { umriss(q, ist, x0, y0, STUECK, 0.48); q.fillStyle = "rgba(74,40,120,.34)"; q.fill(); } }
        }
      } else {
        const G = GRUND[karte.art] || GRUND.wald;
        fl(alles, G.boden);
        if (G.dunkel) { q.fillStyle = `rgba(30,12,10,${G.dunkel * 0.5})`; q.fillRect(0, 0, c.width, c.height); }
      }
      const wandig = (x, y) => istWand(x, y);
      if (karte.art !== "turm") {
        const G = GRUND[karte.art] || GRUND.wald;
        if (!insel && karte.art === "frost") { strich(wandig, "#a9c4dd", 11, 0.45); fl(wandig, "schnee", 0.45); }
        if (!insel && G.wand !== G.boden) { strich(wandig, G.kante, 9, 0.45); fl(wandig, G.wand, 0.45); }
        umriss(q, wandig, x0, y0, STUECK, 0.45);
        q.fillStyle = karte.art === "frost" ? "rgba(90,130,170,.16)" : "rgba(20,30,10,.24)";
        q.fill();
      }
      fl((x, y) => c0(x, y) === ":", "weg", 0.48);
      fl((x, y) => c0(x, y) === "*", "eis", 0.45);
      q.strokeStyle = "rgba(255,255,255,.85)";
      q.lineWidth = 5;
      saum(q, (x, y) => c0(x, y) === "*", x0, y0, 0.45);
      // Wasser, Lava, Tiefe
      for (const [z, t, rand, dick] of [["~", "wasser", karte.art === "frost" ? "#ffffff" : "#efe0b0", 12], ["!", "lava", "#2a1512", 15], ["w", "meer", "#f7ecc6", 8]]) {
        const ist = (x, y) => c0(x, y) === z;
        strich(ist, rand, dick, 0.46);
        fl(ist, t, 0.46);
        if (z === "w") { umriss(q, ist, x0, y0, STUECK, 0.46); q.fillStyle = "rgba(6,30,80,.55)"; q.fill(); }
        if (z === "!") { q.strokeStyle = "rgba(255,214,100,.8)"; q.lineWidth = 5; saum(q, ist, x0, y0, 0.46); }
      }
      // Der Abgrund mit seiner Felskante
      const tief = (x, y) => c0(x, y) === "_" || c0(x, y) === "=";
      let hatTief = false;
      for (let y = y0 - 1; y <= y0 + STUECK && !hatTief; y += 1) for (let x = x0 - 1; x <= x0 + STUECK; x += 1) if (tief(x, y)) { hatTief = true; break; }
      if (hatTief) {
        strich(tief, karte.art === "frost" ? "#ffffff" : karte.art === "turm" ? "#8f7cb8" : "#b9a778", 10, 0.3);
        fl(tief, "abgrund", 0.3);
        if (karte.art === "sturm") { umriss(q, tief, x0, y0, STUECK, 0.3); q.fillStyle = "rgba(70,95,150,.42)"; q.fill(); }
        umriss(q, tief, x0, y0, STUECK, 0.3);
        q.save();
        q.clip();
        const fels = { frost: ["#a9c6dd", "#5c7f9f"], feuer: ["#7a4a3a", "#2d1816"], sturm: ["#a58f6d", "#4f4a4a"], turm: ["#75648f", "#2a2140"], wald: ["#a88a5c", "#4d3a28"] }[karte.art] || ["#9a835f", "#46382a"];
        for (let y = y0 - 1; y <= y0 + STUECK; y += 1) for (let x = x0 - 1; x <= x0 + STUECK; x += 1) if (tief(x, y) && !tief(x, y - 1)) {
          const px = (x - x0) * BP;
          const py = (y - y0) * BP;
          // Eine Felswand mit zackigem Fuss, die sich in der Tiefe verliert.
          const wie = (k) => 0.62 + hash(k, y * 3 + 1) * 0.5;
          const links = tief(x - 1, y) && !tief(x - 1, y - 1);
          const rechts = tief(x + 1, y) && !tief(x + 1, y - 1);
          for (const [stufe, farbe] of [[1, fels[1]], [0.62, fels[0]]]) {
            q.fillStyle = farbe;
            q.beginPath();
            q.moveTo(px - 1, py - 2);
            q.lineTo(px + BP + 1, py - 2);
            q.lineTo(px + BP + 1, py + (rechts ? wie(x * 3 + 3) : 0.3) * BP * stufe);
            q.lineTo(px + BP * 0.68, py + wie(x * 3 + 2) * BP * stufe);
            q.lineTo(px + BP * 0.34, py + wie(x * 3 + 1) * BP * stufe * 0.86);
            q.lineTo(px - 1, py + (links ? wie(x * 3) : 0.3) * BP * stufe);
            q.fill();
          }
          q.fillStyle = "rgba(255,255,255,.14)";
          q.fillRect(px - 1, py, BP + 2, 7);
          q.strokeStyle = "rgba(0,0,0,.2)";
          q.lineWidth = 3;
          for (let i = 0; i < 2; i += 1) { const fx = px + (0.25 + i * 0.42 + hash(x + i, y) * 0.12) * BP; q.beginPath(); q.moveTo(fx, py + 8); q.lineTo(fx + (hash(x, y + i) - 0.5) * 16, py + BP * (0.26 + hash(x + i, y + 3) * 0.2)); q.stroke(); }
        }
        q.restore();
      }
      // Kleine Tupfer auf dem Boden: Blumen, Steinchen, Muscheln.
      for (let y = y0; y < y0 + STUECK; y += 1) for (let x = x0; x < x0 + STUECK; x += 1) {
        if (c0(x, y) !== ".") continue;
        const h = hash(x * 7 + 5, y * 11 + 1);
        if (h > 0.2) continue;
        const l = landschaft(x, y);
        const px = (x - x0 + 0.25 + hash(x, y + 4) * 0.5) * BP;
        const py = (y - y0 + 0.25 + hash(x + 4, y) * 0.5) * BP;
        if (l === "wald") continue;
        if (l === "sturm") { const f = ["#ffffff", "#ffd84a", "#ff9ccb", "#b99cff"][Math.floor(h * 20) % 4]; for (let i = 0; i < 3; i += 1) { const bx = px + (hash(x + i, y) - 0.5) * 26; const by = py + (hash(x, y + i) - 0.5) * 20; q.fillStyle = f; for (let j = 0; j < 5; j += 1) { q.beginPath(); q.arc(bx + Math.cos(j * 1.257) * 3.4, by + Math.sin(j * 1.257) * 3.4, 2.5, 0, 7); q.fill(); } q.fillStyle = "#f2a93b"; q.beginPath(); q.arc(bx, by, 2, 0, 7); q.fill(); } } else {
          q.fillStyle = l === "frost" ? "rgba(140,180,215,.55)" : l === "feuer" ? "rgba(20,10,10,.4)" : l === "turm" ? "rgba(30,20,50,.3)" : "rgba(150,110,60,.4)";
          for (let i = 0; i < 3; i += 1) { q.beginPath(); q.ellipse(px + (hash(x + i, y) - 0.5) * 30, py + (hash(x, y + i) - 0.5) * 20, 3 + hash(x + i, y + i) * 4, 2 + hash(x, y + i * 2) * 2, 0, 0, 7); q.fill(); }
        }
      }
      if (karte.art === "turm") mauern(q, x0, y0);
      else for (let y = y0 - 1; y <= y0 + STUECK + 2; y += 1) for (let x = x0 - 1; x <= x0 + STUECK; x += 1) {
        if (!istWand(x, y) || vorne(x, y)) continue;
        // Tief im Dickicht reicht jeder zweite Baum.
        const [blatt, nr, gr] = wandWahl(x, y);
        const { dx, dy, s } = wandLage(x, y);
        const p = gr * s * BP;
        const b = ding(blatt, nr, p);
        if (b) q.drawImage(b, (x - x0 + 0.5 + dx) * BP - p / 2, (y - y0 + 1.02 + dy) * BP - p); else ganz = false;
      }
      boeden.set(k, { c, ganz, wann: performance.now() });
      if (boeden.size > 42) boeden.delete(boeden.keys().next().value);
      return c;
    }
    // Die Mauern im Turm: oben die Krone, vorn die Steine.
    function mauern(q, x0, y0) {
      const wand = (x, y) => c0(x, y) === "#";
      for (let y = y0 - 1; y <= y0 + STUECK; y += 1) for (let x = x0 - 1; x <= x0 + STUECK; x += 1) {
        if (!wand(x, y)) continue;
        const px = (x - x0) * BP;
        const py = (y - y0) * BP;
        q.fillStyle = "#2c2342";
        q.fillRect(px, py, BP + 1, BP + 1);
        if (hash(x, y) > 0.5) { q.fillStyle = "rgba(120,100,170,.12)"; q.fillRect(px + 6, py + 8, BP * 0.55, BP * 0.4); }
        if (!wand(x, y + 1)) {
          const h = BP * 0.74;
          const oben = py + BP - h;
          const v = q.createLinearGradient(0, oben, 0, py + BP);
          v.addColorStop(0, "#8a78b3");
          v.addColorStop(1, "#544673");
          q.fillStyle = v;
          q.fillRect(px, oben, BP + 1, h);
          q.strokeStyle = "rgba(40,28,64,.55)";
          q.lineWidth = 2.4;
          for (let r = 0; r < 3; r += 1) { const ry = oben + (h / 3) * r; q.strokeRect(px - (r % 2 ? BP * 0.25 : 0), ry, BP * 0.5, h / 3); q.strokeRect(px + BP * 0.5 - (r % 2 ? BP * 0.25 : 0), ry, BP * 0.5, h / 3); }
          q.fillStyle = "#b3a1d8";
          q.fillRect(px, oben - 5, BP + 1, 6);
          q.fillStyle = "rgba(10,5,25,.3)";
          q.fillRect(px, py + BP, BP + 1, 9);
          // Hier und da eine Fackel.
          if (hash(x + 11, y + 5) > 0.86) { q.fillStyle = "#5a3a22"; q.fillRect(px + BP * 0.46, oben + 14, 6, 22); const f = q.createRadialGradient(px + BP * 0.5, oben + 12, 1, px + BP * 0.5, oben + 12, 26); f.addColorStop(0, "rgba(255,230,140,.95)"); f.addColorStop(0.3, "rgba(255,160,60,.6)"); f.addColorStop(1, "rgba(255,140,40,0)"); q.fillStyle = f; q.fillRect(px + BP * 0.5 - 28, oben - 16, 56, 56); }
        } else if (!wand(x, y - 1)) { q.fillStyle = "#7a69a3"; q.fillRect(px, py, BP + 1, 5); }
      }
    }

    // ==========================================================================
    // Das Einhorn
    // ==========================================================================
    const POSEN = ["steh", "trab1", "trab2", "zauber", "krank", "jubel", "sprung"];
    let tiere = [{}, {}];
    let tierSchluessel = "";
    function tiereLaden() {
      const neu = JSON.stringify([ctx.aussehen(0), ctx.aussehen(1), Math.round(T)]);
      if (neu === tierSchluessel) return;
      tierSchluessel = neu;
      const p = Math.round(T * 1.95);
      [0, 1].forEach((f) => {
        const a = ctx.aussehen(f);
        const satz = tiere[f];
        POSEN.forEach((pose) => B.einhornBild(pose, a.maehne, a.schmuck).then((b) => {
          if (!b || tierSchluessel !== neu) return;
          const c = document.createElement("canvas");
          c.width = p;
          c.height = p;
          const q = c.getContext("2d");
          q.imageSmoothingQuality = "high";
          q.drawImage(b, 0, 0, p, p);
          satz[pose] = c;
        }));
      });
    }

    // ==========================================================================
    // Teilchen und Glanz
    // ==========================================================================
    const viel = ruhig ? 0.35 : 1;
    function funken(x, y, farbe, zahl = 10, mehr = {}) {
      for (let i = 0; i < zahl * viel; i += 1) {
        const w = Math.random() * TAU;
        const v = (0.6 + Math.random() * 1.8) * (mehr.kraft || 1);
        teile.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - (mehr.hoch || 0.5), t: 0, d: 0.5 + Math.random() * 0.6, r: (0.05 + Math.random() * 0.07) * (mehr.gross || 1), farbe: Array.isArray(farbe) ? farbe[i % farbe.length] : farbe, form: mehr.form || "stern", fall: mehr.fall ?? 1.4 });
      }
      if (teile.length > 340) teile.splice(0, teile.length - 340);
    }
    function sternPfad(x, y, r) { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); }
    function herzPfad(x, y, r) { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.8, y - r * 1.4, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.8, y - r * 0.2, x, y + r); g.fill(); }
    // Weiche Lichtkreise einmal malen, dann nur noch auflegen.
    const licht = new Map();
    function schein(farbe) {
      if (!licht.has(farbe)) {
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 128;
        const q = c.getContext("2d");
        const v = q.createRadialGradient(64, 64, 2, 64, 64, 64);
        v.addColorStop(0, `rgba(${farbe},.95)`);
        v.addColorStop(0.35, `rgba(${farbe},.42)`);
        v.addColorStop(1, `rgba(${farbe},0)`);
        q.fillStyle = v;
        q.fillRect(0, 0, 128, 128);
        licht.set(farbe, c);
      }
      return licht.get(farbe);
    }

    // ==========================================================================
    // Ereignisse der Welt: Ton, Funken, Worte
    // ==========================================================================
    const beimIch = (f) => lokal.includes(f);
    function erlebe(e) {
      const nah = e.x === undefined || Math.hypot(e.x - kamera.x, e.y - kamera.y) < Math.max(breit, hoch) / T * 0.75;
      const klang = (n, w) => { if (nah) B.klang(n, w); };
      if (e.art === "zauber") {
        klang(MAGIEKLANG[e.magie]);
        const f = MAGIEFARBE[e.magie];
        if (e.magie === 0) strahlen.push({ x: e.x, y: e.y - 0.7, dx: e.dx, dy: e.dy, t: 0, d: 0.5 });
        if (e.magie === 1) { for (let i = 0; i < 4; i += 1) falter.push({ x: e.x, y: e.y - 1, w: (i / 4) * TAU, t: 0, d: 1.6 }); funken(e.x, e.y - 0.6, ["#7bd87f", "#ff9ccb", "#ffe07a"], 16, { form: "blatt", kraft: 1.6 }); }
        if (e.magie === 2) { funken(e.x, e.y - 0.6, ["#ffffff", "#aee6ff"], 26, { form: "flocke", kraft: 3, fall: 0.3 }); schrift.push({ art: "ring", x: e.x, y: e.y, farbe: "150,225,255", r: 6.3, t: 0, d: 0.7 }); }
        if (e.magie === 3) { funken(e.x, e.y - 0.4, ["#9fd4ff", "#e2f5ff"], 18, { form: "blase", kraft: 1.5, fall: -0.6 }); schrift.push({ art: "ring", x: e.x, y: e.y, farbe: "110,180,255", r: 2.8, t: 0, d: 0.5 }); }
        if (e.magie === 4) funken(e.x, e.y - 0.5, ["#ffb03a", "#ff6a2a", "#ffe07a"], 18, { form: "blase", kraft: 1.8, fall: -1 });
        if (e.magie === 5) schrift.push({ art: "ring", x: e.x, y: e.y, farbe: "180,140,255", r: 2.6, t: 0, d: 0.5 });
        funken(e.x + e.dx * 0.5, e.y - 1.1, f, 8);
      } else if (e.art === "auf") { klang(e.sperre === "=" ? "licht" : "fertig"); funken(e.x, e.y - 0.4, ["#ffe07a", "#ffffff", "#ff9ccb"], 24, { kraft: 1.8 }); } else if (e.art === "schalter") { klang("richtig"); funken(e.x, e.y - 0.5, ["#ffe07a", "#ffffff"], 14); } else if (e.art === "hufeisen") { klang("nimm"); funken(e.x, e.y - 0.3, "#ffd23f", 6); } else if (e.art === "apfel" || e.art === "herz") { klang("nimm", { hoehe: 1.2 }); funken(e.x, e.y - 0.8, "#ff6f91", 6, { form: "herz", fall: -0.4 }); } else if (e.art === "stern" || e.art === "schluessel") { klang("glitzer"); funken(e.x, e.y - 0.5, ["#ffe07a", "#ffffff"], 18, { kraft: 1.5 }); } else if (e.art === "truhe") { klang("fertig"); funken(e.x, e.y - 0.5, ["#ffd23f", "#fff3b0", "#ff9ccb"], 30, { kraft: 2 }); } else if (e.art === "fohlen") { klang("richtig"); funken(e.x, e.y - 0.6, "#ff8fb8", 8, { form: "herz", fall: -0.4 }); } else if (e.art === "daheim") { klang("fertig"); funken(e.x, e.y - 0.6, "#ff8fb8", 18, { form: "herz", fall: -0.4 }); } else if (e.art === "erschrickt") { klang("boing"); } else if (e.art === "hieb") { klang("plopp"); funken(e.x, e.y - 0.5, "#ffffff", 7, { kraft: 1.4 }); } else if (e.art === "abgeprallt") { klang("poch"); schrift.push({ art: "nein", x: e.x, y: e.y - 1.2, t: 0, d: 0.8 }); } else if (e.art === "gross") { klang("zauber"); kamera.wackel = 0.25; funken(e.x, e.y - 1, ["#ffe07a", "#ff9ccb", "#9fe0ff"], 26, { kraft: 2.2 }); } else if (e.art === "froh") { klang(e.gross ? "fertig" : "glitzer"); funken(e.x, e.y - 0.6, ["#ff8fb8", "#ffd23f"], e.gross ? 40 : 12, { form: "herz", fall: -0.5, kraft: e.gross ? 2.4 : 1.2 }); if (e.gross) ctx.konfetti(); } else if (e.art === "aua") { if (beimIch(e.f)) { klang("aua"); kamera.wackel = 0.3; hudHerz(e.f); } funken(e.x, e.y - 0.8, "#ff6f91", 6); } else if (e.art === "muede") { klang("boing"); } else if (e.art === "wach") { klang("richtig"); funken(e.x, e.y - 0.8, "#ff8fb8", 12, { form: "herz", fall: -0.5 }); } else if (e.art === "platsch") { klang("platsch"); funken(e.x, e.y, e.lava ? "#ff8a3a" : "#9fdcff", 14, { form: "blase", kraft: 1.4 }); } else if (e.art === "rast") { klang("feuer"); funken(e.x, e.y - 0.3, ["#ffb03a", "#ffe07a"], 16, { form: "blase", fall: -1 }); } else if (e.art === "rune") { klang("glitzer"); } else if (e.art === "ploppt") { klang("plopp"); funken(e.x, e.y - 0.4, ["#6b5a86", "#3e3454"], 12, { form: "blase" }); } else if (e.art === "stampf") { klang("stampf"); if (nah) kamera.wackel = 0.4; funken(e.x, e.y, "#d9c9a8", 14, { form: "blase", kraft: 2 }); } else if (e.art === "baum") { klang("aua"); funken(e.x, e.y - 1.4, ["#ff9ccb", "#9fd06a"], 12, { form: "blatt" }); } else if (e.art === "geklaut") { klang("boing"); schrift.push({ art: "hufeisen", x: e.x, y: e.y - 1.3, n: -e.n, t: 0, d: 1.4 }); } else if (e.art === "gesehen") { schrift.push({ art: "ruf", x: e.x, y: e.y - 1.25, t: 0, d: 0.8 }); klang("poch"); } else if (e.art === "welle" || e.art === "frontlos") { klang("donner"); kamera.wackel = 0.5; } else if (e.art === "zieloffen") { klang("fertig"); } else if (e.art === "falter") { falterFliegt(e); }
      o.ereignis?.(e, W);
    }
    // Der Schmetterling: fliegt los und zeigt eine versteckte Truhe.
    let spaeher = null;
    function falterFliegt(e) {
      if (!beimIch(e.f)) return;
      const P = W.spieler[e.f];
      const ziele = W.dinge.filter((d) => (d.art === "truhe" || d.art === "stern" || d.art === "fohlen") && !E.wert(W, d.id)).sort((a, b) => E.weit(a, P) - E.weit(b, P));
      if (ziele[0]) spaeher = { x: e.x, y: e.y - 1, zx: ziele[0].x, zy: ziele[0].y, t: 0, vonX: e.x, vonY: e.y - 1 };
    }

    // ==========================================================================
    // Zeichnen
    // ==========================================================================
    const X = (x) => (x - kamera.x) * T + breit / 2 + kamera.sx;
    const Y = (y) => (y - kamera.y) * T + hoch / 2 + kamera.sy;
    function setz(blatt, nr, x, y, gr, { mitte = false, alpha = 1, dreh = 0, sx = 1, sy = 1, links = false } = {}) {
      const p = gr * T;
      const b = ding(blatt, nr, Math.ceil(p));
      if (!b) return;
      if (alpha !== 1) g.globalAlpha = alpha;
      const px = X(x);
      const py = Y(y);
      if (dreh || sx !== 1 || sy !== 1 || links) {
        g.save();
        g.translate(px, mitte ? py : py);
        if (dreh) g.rotate(dreh);
        g.scale(links ? -sx : sx, sy);
        g.drawImage(b, -p / 2, mitte ? -p / 2 : -p, p, p);
        g.restore();
      } else g.drawImage(b, Math.round(px - p / 2), Math.round(mitte ? py - p / 2 : py - p));
      if (alpha !== 1) g.globalAlpha = 1;
    }
    function schatten(x, y, r, alpha = 0.22) { g.fillStyle = `rgba(20,16,40,${alpha})`; g.beginPath(); g.ellipse(X(x), Y(y), r * T, r * 0.42 * T, 0, 0, TAU); g.fill(); }
    // Eine runde Blase mit dem Zeichen einer Magie.
    function magieBlase(magie, x, y, gr, { an = true, puls = 0, voll = false } = {}) {
      const px = X(x);
      const py = Y(y);
      const r = gr * T * (1 + puls * 0.08);
      g.globalAlpha = an ? 1 : 0.62;
      g.fillStyle = voll ? MAGIEFARBE[magie] : "rgba(255,255,255,.94)";
      g.beginPath();
      g.arc(px, py, r, 0, TAU);
      g.fill();
      g.lineWidth = Math.max(2, T * 0.05);
      g.strokeStyle = MAGIEFARBE[magie];
      g.stroke();
      const p = r * 1.7;
      const b = ding("magien", magie, Math.ceil(p));
      if (b) g.drawImage(b, px - p / 2, py - p / 2, p, p);
      g.globalAlpha = 1;
    }

    function zeichneBoden(x0, y0, x1, y1) {
      const z = W.zeit;
      for (let sy = Math.floor(y0 / STUECK); sy <= Math.floor(y1 / STUECK); sy += 1) for (let sx = Math.floor(x0 / STUECK); sx <= Math.floor(x1 / STUECK); sx += 1) {
        const px = Math.round(X(sx * STUECK));
        const py = Math.round(Y(sy * STUECK));
        g.drawImage(bodenStueck(sx, sy), px, py, Math.round(X((sx + 1) * STUECK)) - px, Math.round(Y((sy + 1) * STUECK)) - py);
      }
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(W.hoch - 1, Math.ceil(y1)); y += 1) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W.breit - 1, Math.ceil(x1)); x += 1) {
        const i = y * W.breit + x;
        const c = W.fest[i];
        const px = X(x);
        const py = Y(y);
        if ((c === "~" || c === "!")) {
          const rest = W.eisBis[i] - z;
          if (rest > 0) {
            // Zugefroren: eine Scholle, die am Ende knackt und blinkt.
            g.globalAlpha = Math.min(1, (E.EIS_DAUER - rest) * 4, rest < 2.5 ? 0.55 + 0.4 * Math.abs(Math.sin(z * 9)) : 1);
            g.fillStyle = c === "!" ? "#6b5a5a" : "#d6f1fd";
            g.beginPath();
            const e = T * 0.06;
            g.roundRect ? g.roundRect(px + e, py + e, T - e * 2, T - e * 2, T * 0.2) : g.rect(px + e, py + e, T - e * 2, T - e * 2);
            g.fill();
            g.strokeStyle = c === "!" ? "#9d8b85" : "#ffffff";
            g.lineWidth = T * 0.05;
            g.stroke();
            g.strokeStyle = c === "!" ? "rgba(40,20,20,.35)" : "rgba(120,190,225,.7)";
            g.lineWidth = T * 0.025;
            g.beginPath();
            g.moveTo(px + T * (0.2 + hash(x, y) * 0.2), py + T * 0.2);
            g.lineTo(px + T * 0.5, py + T * (0.4 + hash(y, x) * 0.2));
            g.lineTo(px + T * 0.75, py + T * 0.8);
            g.stroke();
            g.globalAlpha = 1;
          } else {
            const h = hash(x, y);
            g.strokeStyle = c === "!" ? "rgba(255,225,120,.5)" : "rgba(255,255,255,.42)";
            g.lineWidth = Math.max(1.5, T * 0.035);
            const w = (z * 0.35 + h) % 1;
            g.globalAlpha = Math.sin(w * Math.PI);
            g.beginPath();
            g.arc(px + T * (0.2 + h * 0.6), py + T * (0.35 + hash(y, x) * 0.4), T * 0.16, Math.PI * 1.15, Math.PI * 1.85);
            g.stroke();
            g.globalAlpha = 1;
          }
        } else if (c === "w") {
          const h = hash(x, y);
          const w = (z * 0.3 + h) % 1;
          g.strokeStyle = `rgba(190,230,255,${0.4 * Math.sin(w * Math.PI)})`;
          g.lineWidth = T * 0.03;
          g.beginPath();
          g.arc(px + T * (0.2 + h * 0.6), py + T * (1 - w), T * (0.05 + h * 0.06), 0, TAU);
          g.stroke();
        } else if (E.WIND[c]) {
          const [wx, wy] = E.WIND[c];
          const stark = Math.abs(wx) + Math.abs(wy) > 5;
          const steht = W.stoppBis > z;
          g.strokeStyle = steht ? "rgba(170,225,255,.6)" : karte.art === "meer" ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.72)";
          g.lineWidth = T * (stark ? 0.055 : 0.035);
          g.lineCap = "round";
          for (let k = 0; k < (stark ? 3 : 2); k += 1) {
            const t = steht ? hash(x + k, y) : ((z * (stark ? 1.7 : 0.7) + hash(x + k, y + k * 3)) % 1);
            const q = 0.18 + ((k * 0.31 + hash(x, y + k)) % 0.7);
            const l = stark ? 0.5 : 0.3;
            g.globalAlpha = 0.25 + 0.6 * Math.sin(t * Math.PI);
            const [ax, ay] = wx ? [wx > 0 ? t : 1 - t, q] : [q, wy > 0 ? t : 1 - t];
            const [dx, dy] = [Math.sign(wx) * l, Math.sign(wy) * l];
            g.beginPath();
            g.moveTo(px + ax * T, py + ay * T);
            g.lineTo(px + (ax + dx) * T, py + (ay + dy) * T);
            if (stark) { const s = 0.13; g.moveTo(px + (ax + dx - (wx ? Math.sign(wx) : 1) * s) * T, py + (ay + dy - s * (wy ? Math.sign(wy) : 1)) * T); g.lineTo(px + (ax + dx) * T, py + (ay + dy) * T); g.lineTo(px + (ax + dx + (wx ? -Math.sign(wx) : -1) * (wx ? s : -s)) * T, py + (ay + dy + (wx ? s : -Math.sign(wy) * s)) * T); }
            g.stroke();
          }
          g.globalAlpha = 1;
        }
      }
      // Regenbogenbrücken
      for (const q of W.gruppen) {
        if (q.art !== "=") continue;
        const xs = q.felder.map((j) => j % W.breit);
        const ys = q.felder.map((j) => Math.floor(j / W.breit));
        const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...ys), Math.max(...ys) + 1];
        if (bx < x0 || ax > x1 || by < y0 || ay > y1) continue;
        const quer = !E.zu(W, E.feldBei(W, ax - 0.5, ay + 0.5), { blaseBis: Infinity }) || !E.zu(W, E.feldBei(W, bx + 0.5, ay + 0.5), { blaseBis: Infinity });
        const auf = E.offen(W, q);
        const n = B.REGENBOGEN.length;
        if (auf) { q.seit ??= z; }
        const wie = auf ? Math.min(1, (z - q.seit) * 1.6) : 0;
        if (auf) for (let k = 0; k < n; k += 1) {
          g.fillStyle = B.REGENBOGEN[k];
          g.globalAlpha = 0.93;
          if (quer) { const h = (by - ay) / n; g.fillRect(X(ax - 0.12), Y(ay + h * k), (bx - ax + 0.24) * T * wie, h * T + 1); } else { const w = (bx - ax) / n; g.fillRect(X(ax + w * k), Y(ay - 0.12), w * T + 1, (by - ay + 0.24) * T * wie); }
        }
        g.globalAlpha = 1;
        if (auf) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = T * 0.06; g.strokeRect(X(ax - (quer ? 0.12 : 0)), Y(ay - (quer ? 0 : 0.12)), (bx - ax + (quer ? 0.24 : 0)) * T * (quer ? wie : 1), (by - ay + (quer ? 0 : 0.24)) * T * (quer ? 1 : wie)); } else {
          g.setLineDash([T * 0.16, T * 0.14]);
          g.lineDashOffset = -z * T * 0.3;
          g.strokeStyle = "rgba(255,255,255,.75)";
          g.lineWidth = T * 0.05;
          g.strokeRect(X(ax + 0.08), Y(ay + 0.08), (bx - ax - 0.16) * T, (by - ay - 0.16) * T);
          g.setLineDash([]);
        }
      }
    }
    // Schatten und Kreise, die sagen: Hier passiert gleich etwas.
    function zeichneWarnungen() {
      const z = W.zeit;
      for (const k of W.kreise) {
        const rest = k.t - z;
        const f = KREISFARBE[k.art] || "120,80,160";
        if (rest > 0) {
          const a = Math.max(0, 1 - rest / k.dauer);
          g.fillStyle = `rgba(${f},${0.16 + a * 0.24})`;
          g.beginPath();
          g.ellipse(X(k.x), Y(k.y), k.r * T, k.r * 0.8 * T, 0, 0, TAU);
          g.fill();
          g.lineWidth = T * 0.07;
          g.strokeStyle = `rgba(${f},.9)`;
          g.stroke();
          g.beginPath();
          g.ellipse(X(k.x), Y(k.y), k.r * a * T, k.r * a * 0.8 * T, 0, 0, TAU);
          g.stroke();
        }
      }
      for (const q of W.geysire) {
        const p = E.geysirPhase(W, q);
        const an = E.geysirAn(W, q);
        const px = X(q.x);
        const py = Y(q.y);
        g.fillStyle = q.art === "geysir" ? "rgba(50,20,12,.75)" : "rgba(60,40,110,.45)";
        g.beginPath();
        g.ellipse(px, py, T * 0.4, T * 0.26, 0, 0, TAU);
        g.fill();
        if (p > 0.38) { g.lineWidth = T * 0.06; g.strokeStyle = q.art === "geysir" ? `rgba(255,140,50,${Math.min(1, (p - 0.38) * 3.4)})` : `rgba(190,150,255,${Math.min(1, (p - 0.38) * 3.4)})`; g.beginPath(); g.ellipse(px, py, T * 0.66, T * 0.46, 0, 0, TAU); g.stroke(); }
        void an;
      }
    }

    // Alles, was hintereinander stehen kann, nach seinem Fuss sortiert.
    function zeichneDinge(x0, y0, x1, y1) {
      const z = W.zeit;
      const liste = [];
      const rein = (y, f) => liste.push([y, f]);
      const sicht = (d, r = 1.5) => d.x > x0 - r && d.x < x1 + r && d.y > y0 - r && d.y < y1 + r + 1;
      const nah = (x, y, r) => W.spieler.some((s) => s.da && Math.hypot(s.x - x, s.y - y) < r);
      if (karte.art !== "turm") for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(W.hoch - 1, Math.ceil(y1) + 1); y += 1) for (let x = Math.max(0, Math.floor(x0) - 1); x <= Math.min(W.breit - 1, Math.ceil(x1) + 1); x += 1) {
        if (!istWand(x, y) || !vorne(x, y)) continue;
        const [blatt, nr, gr] = wandWahl(x, y);
        const { dx, dy, s } = wandLage(x, y);
        // Steht jemand dahinter, wird der Baum durchsichtig.
        rein(y + 0.98 + dy, () => { const dahinter = W.spieler.some((q) => q.da && q.y < y + 0.9 && q.y > y - 1 && Math.abs(q.x - x - 0.5) < 0.85); setz(blatt, nr, x + 0.5 + dx, y + 1.02 + dy, gr * s, { alpha: dahinter ? 0.62 : 1 }); });
      }
      for (const q of W.gruppen) {
        if (q.art === "=" || !sicht(q, 5)) continue;
        const auf = E.offen(W, q);
        if (auf) q.aufSeit ??= z; else q.aufSeit = undefined;
        const seit = auf ? z - q.aufSeit : 0;
        if (auf && seit > 0.7 && !E.TORE.includes(q.art) && q.art !== "P") continue;
        for (const j of q.felder) {
          const x = (j % W.breit) + 0.5;
          const y = Math.floor(j / W.breit) + 0.5;
          const h = hash(x, y);
          const alpha = auf ? Math.max(0, 1 - seit * 1.5) : 1;
          rein(auf && (E.TORE.includes(q.art) || q.art === "P") ? y - 0.45 : y + 0.4, () => {
            if (q.art === "D") setz("sachen", 0, x, y + 0.52, 1.25 + h * 0.15, { alpha, links: h > 0.5 });
            else if (q.art === "E") setz("sachen", 1, x, y + 0.55, 1.22 * (auf ? 1 - seit * 0.6 : 1), { alpha });
            else if (q.art === "F") setz("sachen", 2, x, y + 0.5, 1.2 * (0.94 + 0.08 * Math.sin(z * 9 + h * 9)), { alpha, links: Math.sin(z * 6 + h * 20) > 0 });
            else if (q.art === "N") setz("sachen", 3, x + Math.sin(z * 0.8 + h * 9) * 0.12 + (auf ? seit * 2 : 0), y + 0.45, 1.5, { alpha: alpha * 0.94 });
            else if (q.art === "P") { if (auf) setz("sachen", 5, x, y + 0.5, 1.25 * Math.min(1, seit * 2.2), { alpha: 0.95 }); else { setz("land", 12, x, y + 0.55, 1.3); setz("sachen", 4, x, y + 0.62, 0.62); } } else if (q.art === "K") setz("sachen", 15, x, y + 0.52, 1.3, { alpha });
            else if (q.art === "T") setz("sachen", 10, x, y + 0.5, 1.25, { alpha });
            else setz("sachen", auf ? 11 : 10, x, y + 0.5, 1.3, { alpha: auf ? 0.85 : 1 });
          });
        }
      }
      for (const p of W.platten) if (sicht(p)) { const an = E.gedrueckt(W, p.nr); if (an) g.drawImage(schein("255,220,110"), X(p.x) - T, Y(p.y) - T, T * 2, T * 2); setz("sachen", 12, p.x, p.y + (an ? 0.05 : 0), an ? 1.05 : 1.15, { mitte: true }); }
      for (const d of W.dinge) {
        if (!sicht(d)) continue;
        const da = E.wert(W, d.id);
        const schweb = Math.sin(z * 2.4 + d.id) * 0.07;
        if (d.art === "hufeisen") { if (!da) rein(d.y, () => { schatten(d.x, d.y + 0.2, 0.2, 0.18); setz("sachen", 13, d.x, d.y + 0.12 - schweb, 0.55); }); } else if (d.art === "apfel") { if (!da) rein(d.y, () => { schatten(d.x, d.y + 0.2, 0.22); setz("sachen", 14, d.x, d.y + 0.16 - schweb, 0.72); }); } else if (d.art === "truhe") rein(d.y + 0.3, () => { schatten(d.x, d.y + 0.34, 0.45); if (!da) g.drawImage(schein("255,215,110"), X(d.x) - T, Y(d.y) - T, T * 2, T * 2); setz("schloss", da ? 2 : 1, d.x, d.y + 0.44, 1.05); });
        else if (d.art === "stern") { if (!da) rein(d.y, () => { const [blatt, nr] = STERNBILD[karte.art] || ["klein", 1]; g.drawImage(schein("255,240,170"), X(d.x) - T * 1.1, Y(d.y - 0.2) - T * 1.1, T * 2.2, T * 2.2); schatten(d.x, d.y + 0.3, 0.3); setz(blatt, nr, d.x, d.y + 0.25 - schweb * 1.5, 1.0); }); } else if (d.art === "schluessel") { if (!da) rein(d.y, () => { g.drawImage(schein("255,225,120"), X(d.x) - T, Y(d.y) - T, T * 2, T * 2); setz("schloss", 3, d.x, d.y + 0.2 - schweb, 0.85, { dreh: Math.sin(z * 2) * 0.12 }); }); } else if (d.art === "rast") rein(d.y + 0.2, () => { if (da) g.drawImage(schein("255,170,80"), X(d.x) - T * 1.6, Y(d.y) - T * 1.6, T * 3.2, T * 3.2); setz("wald", 11, d.x, d.y + 0.46, 1.15 * (da ? 1 + 0.03 * Math.sin(z * 8) : 1), { alpha: da ? 1 : 0.55 }); });
        else if (d.art === "schalter") rein(d.y + 0.4, () => { if (da) g.drawImage(schein(d.zeichen === "l" ? "255,170,80" : d.zeichen === "v" ? "190,130,255" : "150,230,130"), X(d.x) - T * 1.3, Y(d.y - 0.3) - T * 1.3, T * 2.6, T * 2.6); schatten(d.x, d.y + 0.4, 0.42); setz("sachen", d.zeichen === "l" ? (da ? 7 : 6) : d.zeichen === "v" ? (da ? 9 : 8) : (da ? 5 : 4), d.x, d.y + 0.52, 1.2); if (!da && nah(d.x, d.y, 6)) magieBlase(d.magie, d.x, d.y - 0.95 + schweb, 0.3); });
        else if (d.art === "fohlen") rein(d.y + 0.3, () => { const heim = E.wert(W, E.HEIM + d.id); const hopp = d.laeuft ? Math.abs(Math.sin(z * 12 + d.id)) * 0.12 : heim ? Math.abs(Math.sin(z * 5 + d.id)) * 0.18 : 0; schatten(d.x, d.y + 0.28, 0.36); const p = T * 1.05; const b = ding("fohlen", 0, Math.ceil(p)); if (b) { g.save(); g.translate(X(d.x), Y(d.y + 0.36 - hopp)); if (d.links) g.scale(-1, 1); g.drawImage(b, -p / 2, -p, p, p); g.restore(); } if (!da && !heim && nah(d.x, d.y, 7)) schriftRuf(d.x, d.y - 1.0 + schweb, "!"); });
      }
      if (W.ziel) rein(W.ziel.y - 0.3, () => zeichneZiel(z));
      if (W.baum) rein(W.baum.y + 0.45, () => { schatten(W.baum.x, W.baum.y + 0.4, 1.2); g.drawImage(schein("255,190,220"), X(W.baum.x) - T * 2.4, Y(W.baum.y - 1) - T * 2.4, T * 4.8, T * 4.8); const b = ding("wunschbaum", 0, Math.ceil(T * 3.4)); if (b) g.drawImage(b, X(W.baum.x) - T * 1.7, Y(W.baum.y + 0.6) - T * 3.4); });
      for (const q of W.orte) if (sicht(q, 3)) rein(q.y + 0.45, () => zeichneOrt(q, z));
      for (const m of W.monster) if ((m.da || m.tot) && sicht(m, 2.5)) rein(m.y + 0.25, () => zeichneMonster(m, z));
      for (const P of W.spieler) if (P.da && !(P.wo && !beimIch(P.f))) rein(P.y + 0.2, () => zeichneTier(P, z));
      for (const q of W.geysire) if (sicht(q) && E.geysirAn(W, q)) rein(q.y + 0.1, () => {
        const p = (E.geysirPhase(W, q) - 0.68) / 0.32;
        const h = Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.62) * 1.7;
        const px = X(q.x);
        const py = Y(q.y);
        if (q.art === "geysir") { const v = g.createLinearGradient(0, py - h * T, 0, py); v.addColorStop(0, "rgba(255,240,190,.2)"); v.addColorStop(0.4, "rgba(255,170,70,.85)"); v.addColorStop(1, "rgba(255,90,30,.95)"); g.fillStyle = v; g.beginPath(); g.moveTo(px - T * 0.24, py); g.quadraticCurveTo(px - T * 0.4, py - h * T * 0.6, px - T * 0.3, py - h * T); g.quadraticCurveTo(px, py - h * T * 1.2, px + T * 0.3, py - h * T); g.quadraticCurveTo(px + T * 0.4, py - h * T * 0.6, px + T * 0.24, py); g.fill(); } else { g.drawImage(schein("200,160,255"), px - T, py - T * 1.2, T * 2, T * 2); g.strokeStyle = "#f2e6ff"; g.lineWidth = T * 0.07; g.beginPath(); let bx = px; g.moveTo(bx, py - T * 2.6); for (let k = 1; k <= 5; k += 1) { bx = px + (Math.random() - 0.5) * T * 0.5 * (1 - k / 5); g.lineTo(bx, py - T * 2.6 * (1 - k / 5)); } g.stroke(); }
      });
      liste.sort((a, b) => a[0] - b[0]);
      for (const [, f] of liste) f();
    }
    function schriftRuf(x, y, zeichen, farbe = "#ff6b8a") {
      g.font = `900 ${Math.round(T * 0.62)}px Nunito, system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = T * 0.14;
      g.lineJoin = "round";
      g.strokeStyle = "#fff";
      g.strokeText(zeichen, X(x), Y(y));
      g.fillStyle = farbe;
      g.fillText(zeichen, X(x), Y(y));
    }
    function zeichneZiel(z) {
      const { x, y } = W.ziel;
      const auf = E.zielOffen(W);
      const px = X(x);
      const py = Y(y);
      if (auf) g.drawImage(schein("255,225,130"), px - T * 2.6, py - T * 2.6, T * 5.2, T * 5.2);
      // Ein Regenbogentor, blass, solange noch etwas fehlt.
      g.globalAlpha = auf ? 1 : 0.34;
      B.REGENBOGEN.forEach((f, k) => { g.strokeStyle = f; g.lineWidth = T * 0.1; g.beginPath(); g.arc(px, py + T * 0.35, T * (1.45 - k * 0.095), Math.PI, TAU); g.stroke(); });
      g.globalAlpha = 1;
      g.fillStyle = auf ? "rgba(255,240,180,.55)" : "rgba(255,255,255,.2)";
      g.beginPath();
      g.ellipse(px, py + T * 0.35, T * 1.4, T * 0.5, 0, 0, TAU);
      g.fill();
      if (auf && Math.random() < 0.25 * viel) funken(x + (Math.random() - 0.5) * 2.6, y - Math.random(), "#ffe07a", 1, { fall: -0.4 });
      if (!auf && W.spieler.some((s) => s.da && Math.hypot(s.x - x, s.y - y) < 4)) setz("schloss", 7, x, y + 0.2 + Math.sin(z * 2) * 0.05, 0.01);
    }
    const HAEUSER = { stall: [0, 3.5], laden: [1, 3.3], reitplatz: [2, 3.6], wald: [3, 3.7], labyrinth: [4, 3.4], klinik: [5, 3.3], frost: [6, 3.4], tal: [7, 3.3], meer: [8, 3.4], flug: [9, 3.6], feuer: [10, 3.5], sturm: [-1, 3.4], schloss: [11, 3.8], turm: [11, 4.4] };
    function zeichneOrt(q, z) {
      const [nr, gr] = HAEUSER[q.ort] || [0, 3];
      const info = o.ort?.(q.ort) || { auf: true };
      schatten(q.x, q.y + 0.3, gr * 0.36, 0.2);
      if (q.ort === "turm") g.drawImage(schein("150,80,220"), X(q.x) - T * 3.4, Y(q.y - 1.6) - T * 3.4, T * 6.8, T * 6.8);
      if (nr < 0) { setz("land", 14, q.x, q.y + 0.62, gr); const p = T * 1.9; const b = ding("reiten", 11, Math.ceil(p)); if (b) { g.save(); g.translate(X(q.x + 0.02), Y(q.y + 0.62 - gr * 0.66)); g.rotate(z * 0.9); g.drawImage(b, -p / 2, -p / 2, p, p); g.restore(); } } else setz("haeuser", nr, q.x, q.y + 0.62, gr, { alpha: info.auf === false ? 0.88 : 1 });
      if (q.ort === "turm") { g.globalCompositeOperation = "source-atop"; g.globalCompositeOperation = "source-over"; }
      // Das Schild: Schloss mit der Zahl der Sterne, die noch fehlen – oder
      // die Sterne, die man dort schon hat.
      if (info.alle || info.auf === false) {
        const py = Y(q.y + 0.86);
        const px = X(q.x);
        const text = info.auf === false ? String(info.braucht) : `${info.sterne}/${info.alle}`;
        g.font = `900 ${Math.round(T * 0.36)}px Nunito, system-ui, sans-serif`;
        const w = g.measureText(text).width + T * 0.72;
        g.fillStyle = info.auf === false ? "rgba(52,44,72,.92)" : info.neu ? "#ff7fb0" : "rgba(255,255,255,.95)";
        g.beginPath();
        if (g.roundRect) g.roundRect(px - w / 2, py - T * 0.26, w, T * 0.52, T * 0.26); else g.rect(px - w / 2, py - T * 0.26, w, T * 0.52);
        g.fill();
        g.fillStyle = "#ffc933";
        const sp = px - w / 2 + T * 0.32;
        g.save();
        g.translate(sp, py);
        g.scale(T * 0.0042, T * 0.0042);
        g.translate(-50, -50);
        g.fill(sternForm);
        g.restore();
        g.fillStyle = info.auf === false || info.neu ? "#fff" : "#4a3f63";
        g.textAlign = "left";
        g.textBaseline = "middle";
        g.fillText(text, sp + T * 0.26, py + 1);
        if (info.auf === false) setz("schloss", 10, q.x, q.y - 0.1, 0.01);
      }
      if (info.neu && !ruhig && Math.random() < 0.12) funken(q.x + (Math.random() - 0.5) * 2.4, q.y - Math.random() * 2, "#ffe07a", 1, { fall: -0.5 });
    }
    const sternForm = new Path2D(B.FORMPFAD.stern);

    function zeichneMonster(m, z) {
      const M = E.MONSTER[m.art];
      const seit = m.tot ? z - m.totSeit : 0;
      const bleibt = M.gross && !["gross"].includes(m.art);
      if (m.tot && !bleibt && seit > 5) return;
      const alpha = m.tot && !bleibt ? Math.min(1, 5 - seit) : 1;
      const gefroren = !m.tot && (m.eisBis > z || (W.stoppBis > z && !M.gross && m.art !== "frost"));
      const r = M.r;
      const huepf = gefroren ? 0 : m.tot ? Math.abs(Math.sin(z * 6 + m.nr)) * 0.3 : m.zustand === "springt" ? (m.hoehe || 0) * 2 : m.zustand === "wirr" ? 0 : M.fliegt || m.art === "qualle" ? 0.45 + Math.sin(z * 2.6 + m.nr) * 0.1 : Math.abs(Math.sin(z * (m.zustand === "jagt" ? 9 : 5) + m.nr)) * 0.1;
      const y = m.y + 0.35 + (M.gross ? 0.25 : 0);
      schatten(m.x, y - 0.05, r * (1.1 - Math.min(0.5, huepf * 0.2)), 0.24 * alpha);
      const zittert = m.zustand === "zielt" ? Math.sin(z * 50) * 0.05 : 0;
      const gr = m.art === "gross" ? 2.3 : r * 3.1;
      const drueck = m.zustand === "wirr" ? 0.92 : 1;
      if (M.gross && m.art !== "gross") {
        const p = Math.ceil(gr * T * 1.02);
        const b = ding(m.art === "gross" ? "murrlinge" : m.tot ? `${m.art}froh` : m.art, 0, p);
        if (b) { g.save(); g.globalAlpha = alpha; g.translate(X(m.x + zittert), Y(y - huepf)); g.scale(m.links ? 1 : -1, drueck); g.drawImage(b, -p / 2, -p); g.restore(); }
      } else setz("murrlinge", (m.tot ? FROH : KLEIN)[m.art], m.x + zittert, y - huepf, gr * (M.fliegt ? 1.15 : 1), { alpha, sy: drueck, sx: 2 - drueck, links: m.art === "dieb" ? !m.links : m.links });
      if (gefroren) { g.globalAlpha = 0.6; const p = gr * T * 0.95; const b = ding("sachen", 1, Math.ceil(p)); if (b) g.drawImage(b, X(m.x) - p / 2, Y(y) - p); g.globalAlpha = 1; }
      if (m.wurzelBis > z && !m.tot) setz("sachen", 5, m.x, y + 0.1, 0.95);
      if (m.zustand === "wirr" && !m.tot) for (let k = 0; k < 3; k += 1) { const w = z * 4 + k * 2.1; g.fillStyle = "#ffe07a"; sternPfad(X(m.x + Math.cos(w) * r * 0.9), Y(y - gr * 0.92 + Math.sin(w) * 0.12), T * 0.13); }
      if (m.tot) { g.fillStyle = "#ff7fa8"; for (let k = 0; k < 2; k += 1) { const t = (z * 0.7 + k * 0.5 + m.nr * 0.3) % 1; g.globalAlpha = alpha * Math.sin(t * Math.PI); herzPfad(X(m.x + (k ? 0.4 : -0.4)), Y(y - gr * 0.7 - t * 0.7), T * 0.11); } g.globalAlpha = 1; }
      if (!m.tot && M.gross) {
        // Was er gerade braucht, gross über dem Kopf – und wie weit es noch ist.
        const b = E.braucht(W, m);
        const st = E.stufe(W, m);
        const ky = y - huepf - gr * 1.02 - 0.42;
        if (b >= 0) magieBlase(b, m.x, ky, 0.48, { puls: Math.sin(z * 5), an: !(m.sperreBis > z) });
        const n = m.folge.length;
        for (let k = 0; k < n; k += 1) { g.fillStyle = k < st ? "#ffd23f" : "rgba(255,255,255,.75)"; g.strokeStyle = "rgba(60,40,90,.7)"; g.lineWidth = 1.5; g.beginPath(); g.arc(X(m.x + (k - (n - 1) / 2) * 0.19), Y(ky - 0.66), T * 0.075, 0, TAU); g.fill(); g.stroke(); }
      } else if (!m.tot && m.hp > 1) {
        const rest = m.hp - Math.min(m.hp, E.wert(W, 1000 + m.nr * 2) + E.wert(W, 1001 + m.nr * 2));
        if (rest < m.hp) { g.fillStyle = "#ff7fa8"; for (let k = 0; k < rest; k += 1) herzPfad(X(m.x + (k - (rest - 1) / 2) * 0.24), Y(y - gr * 1.05), T * 0.09); }
      }
    }

    const SPURFARBE = [null, ["#ffe07a", "#fff6c8"], ["#ff8fb8", "#ffc1d8"], ["#ff9ccb", "#ffe07a", "#9fd06a"], ["#ffffff", "#bfeaff"], ["#ffb03a", "#ff6a2a"], ["#9fd4ff", "#e2f5ff"], B.REGENBOGEN];
    const SPURFORM = [null, "stern", "herz", "blume", "flocke", "blase", "blase", "stern"];
    function zeichneTier(P, z) {
      const satz = tiere[P.f];
      P.strecke = (P.strecke || 0) + Math.hypot(P.x - (P.altX ?? P.x), P.y - (P.altY ?? P.y));
      const bewegt = Math.hypot(P.x - (P.altX ?? P.x), P.y - (P.altY ?? P.y));
      P.altX = P.x;
      P.altY = P.y;
      const dash = P.dash || P.dashFern;
      let pose = "steh";
      if (P.muede) pose = "krank";
      else if (dash) pose = "sprung";
      else if (P.zauberBis > z) pose = "zauber";
      else if (P.freude > z || W.fertig) pose = "jubel";
      else if (P.laeuft > 0.1) pose = Math.floor(P.strecke / 0.62) % 2 ? "trab2" : "trab1";
      const b = satz[pose] || satz.steh;
      const hopp = pose === "trab1" || pose === "trab2" ? Math.abs(Math.sin((P.strecke / 0.62) * Math.PI)) * 0.08 : pose === "jubel" ? Math.abs(Math.sin(z * 6)) * 0.22 : 0;
      schatten(P.x, P.y + 0.16, 0.52, 0.25);
      if (P.sturmBis > z) { const px = X(P.x); const py = Y(P.y - 0.4); g.drawImage(schein("170,130,255"), px - T * 2.7, py - T * 2.7, T * 5.4, T * 5.4); g.strokeStyle = "#efe2ff"; g.lineWidth = T * 0.05; for (let k = 0; k < 5; k += 1) { const w = z * 3 + (k / 5) * TAU + Math.random() * 0.4; g.beginPath(); let r = 0.5; g.moveTo(px + Math.cos(w) * r * T, py + Math.sin(w) * r * T); for (let i = 0; i < 4; i += 1) { r += 0.45; const v = w + (Math.random() - 0.5) * 0.5; g.lineTo(px + Math.cos(v) * r * T, py + Math.sin(v) * r * T * 0.8); } g.stroke(); } }
      if (P.licht > z && karte.dunkel) g.drawImage(schein("255,240,170"), X(P.x) - T * 1.6, Y(P.y - 0.7) - T * 1.6, T * 3.2, T * 3.2);
      const glanz = ctx.aussehen(P.f).schmuck.glanz || 0;
      if (glanz >= 5) g.drawImage(schein("255,225,150"), X(P.x) - T * 1.5, Y(P.y - 0.7) - T * 1.5, T * 3, T * 3);
      if (b) {
        const p = T * 1.95;
        const flimmert = P.schutzBis > z && P.blaseBis < z && !P.muede && beimIch(P.f) && Math.sin(z * 26) > 0.2;
        g.save();
        g.globalAlpha = flimmert ? 0.5 : 1;
        g.translate(X(P.x), Y(P.y + 0.3 - hopp));
        if (P.links) g.scale(-1, 1);
        g.drawImage(b, -p * 0.5, -p, p, p);
        g.restore();
      }
      // Die Luftblase
      if (P.blaseBis > z) {
        const rest = P.blaseBis - z;
        const px = X(P.x);
        const py = Y(P.y - 0.55);
        const r = T * (1.12 + Math.sin(z * 3) * 0.03);
        g.globalAlpha = rest < 2 ? 0.45 + 0.4 * Math.abs(Math.sin(z * 8)) : 0.9;
        g.fillStyle = "rgba(150,215,255,.24)";
        g.strokeStyle = "rgba(235,250,255,.95)";
        g.lineWidth = T * 0.05;
        g.beginPath();
        g.arc(px, py, r, 0, TAU);
        g.fill();
        g.stroke();
        g.lineWidth = T * 0.09;
        g.beginPath();
        g.arc(px, py, r * 0.8, Math.PI * 1.12, Math.PI * 1.38);
        g.stroke();
        g.globalAlpha = 1;
      }
      // Die Spur
      if (bewegt > 0.01 && !P.muede) {
        const spur = dash ? 5 : ctx.aussehen(P.f).spur || 0;
        if (spur && Math.random() < (dash ? 0.95 : 0.3) * viel) funken(P.x - P.dx * 0.5, P.y - 0.1 - Math.random() * 0.4, SPURFARBE[spur], 1, { form: SPURFORM[spur], fall: spur >= 5 && spur < 7 ? -0.6 : 0.4, kraft: 0.35, gross: 1.25 });
        P.hufZaehler = (P.hufZaehler || 0) + bewegt;
        if (P.hufZaehler > 1.25 && beimIch(P.f)) { P.hufZaehler = 0; B.klang("huf"); }
      }
      if (P.muede) {
        // Müde: Zzz und der Ring, der sich füllt, wenn die andere hilft.
        schriftRuf(P.x + 0.5, P.y - 1.1 + Math.sin(z * 2) * 0.08, "z", "#7f8fd0");
        const px = X(P.x);
        const py = Y(P.y - 1.75);
        g.lineWidth = T * 0.12;
        g.strokeStyle = "rgba(255,255,255,.7)";
        g.beginPath();
        g.arc(px, py, T * 0.3, 0, TAU);
        g.stroke();
        g.strokeStyle = "#ff6f91";
        g.beginPath();
        g.arc(px, py, T * 0.3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, P.hilfe));
        g.stroke();
        g.fillStyle = "#ff6f91";
        herzPfad(px, py, T * 0.15);
      }
      if (P.rufBis > z) { const px = X(P.x); const py = Y(P.y - 1.95); g.fillStyle = "#fff"; g.beginPath(); g.arc(px, py, T * 0.34, 0, TAU); g.fill(); const q = ding("schloss", 11, Math.ceil(T * 0.55)); if (q) { g.save(); g.translate(px, py); g.rotate(Math.sin(z * 22) * 0.35); g.drawImage(q, -T * 0.275, -T * 0.275); g.restore(); } }
    }

    // Was über allem schwebt: Zeichen an den Sperren, Strahlen, Funken.
    function zeichneOben(x0, y0, x1, y1, dt) {
      const z = W.zeit;
      for (const q of W.gruppen) {
        if (E.offen(W, q) || q.x < x0 - 2 || q.x > x1 + 2 || q.y < y0 - 2 || q.y > y1 + 2) continue;
        const nah = W.spieler.filter((s) => s.da).reduce((d, s) => Math.min(d, ...q.felder.map((j) => Math.hypot((j % W.breit) + 0.5 - s.x, Math.floor(j / W.breit) + 0.5 - s.y))), 99);
        if (nah > 6) continue;
        const an = nah < 3.8;
        const schweb = Math.sin(z * 2.6 + q.nr) * 0.08;
        if (q.magie >= 0) magieBlase(q.magie, q.x, q.y - 0.75 + schweb, an ? 0.44 : 0.32, { an, puls: an ? Math.sin(z * 6) : 0 });
        else if (q.art === "K") q.runen.forEach((m, i) => magieBlase(m, q.x + (i - (q.runen.length - 1) / 2) * 1.0, q.y - 0.85 + schweb, an ? 0.42 : 0.32, { an, voll: q.runeBis[i] > z, puls: an ? Math.sin(z * 6) : 0 }));
        else if (q.art === "T") { const p = T * 0.9; g.fillStyle = "rgba(255,255,255,.94)"; g.beginPath(); g.arc(X(q.x), Y(q.y - 0.7 + schweb), T * 0.42, 0, TAU); g.fill(); const b = ding("schloss", 3, Math.ceil(p * 0.75)); if (b) g.drawImage(b, X(q.x) - p * 0.375, Y(q.y - 0.7 + schweb) - p * 0.375); } else {
          const t = karte.tore?.[q.art];
          const zeichen = t?.platten ? ["sachen", 12] : t?.schalter ? ["sachen", { l: 7, v: 9, p: 5 }[t.schalter]] : null;
          if (zeichen) { g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.arc(X(q.x), Y(q.y - 0.75 + schweb), T * 0.42, 0, TAU); g.fill(); const p = T * 0.62; const b = ding(zeichen[0], zeichen[1], Math.ceil(p)); if (b) g.drawImage(b, X(q.x) - p / 2, Y(q.y - 0.75 + schweb) - p / 2); }
        }
      }
      for (const w of W.kreise) {
        // Was angeflogen kommt.
        const rest = w.t - z;
        if (rest < 0 || ["gross", "yeti", "koenig"].includes(w.art) && w.r > 1.2) continue;
        const a = 1 - rest / w.dauer;
        const fx = w.vx + (w.x - w.vx) * a;
        const fy = w.vy + (w.y - w.vy) * a - Math.sin(a * Math.PI) * 2.2 - 0.3 * (1 - a);
        const bild = { dorn: ["wald", 2], wolke: ["sachen", 9], krake: ["sachen", 3], drache: ["sachen", 2], vogel: ["land", 15], koenig: ["wald", 9] }[w.art] || ["wald", 4];
        if (w.art === "krake") { g.strokeStyle = "#e8706a"; g.lineWidth = T * 0.34 * Math.sin(a * Math.PI * 0.9 + 0.2); g.lineCap = "round"; g.beginPath(); g.moveTo(X(w.x), Y(w.y) - 2); g.quadraticCurveTo(X(w.x + 0.8), Y(w.y - 1.4 * a - 0.2), X(w.x + 0.2), Y(w.y - 2.4 * Math.sin(a * Math.PI))); g.stroke(); } else setz(bild[0], bild[1], fx, fy, 0.75, { mitte: true, dreh: w.art === "dorn" || w.art === "koenig" ? z * 8 : 0 });
      }
      for (const s of strahlen) {
        s.t += dt;
        const a = Math.min(1, s.t / 0.16);
        const aus = Math.max(0, 1 - s.t / s.d);
        g.save();
        g.translate(X(s.x), Y(s.y));
        g.rotate(Math.atan2(s.dy, s.dx));
        g.globalAlpha = aus;
        B.REGENBOGEN.forEach((f, i) => { g.fillStyle = f; g.fillRect(T * 0.4, (i - 3.5) * T * 0.09, T * 6 * a, T * 0.09 + 1); });
        g.fillStyle = "rgba(255,255,255,.65)";
        g.fillRect(T * 0.4, -T * 0.07, T * 6 * a, T * 0.12);
        g.restore();
      }
      for (let i = strahlen.length - 1; i >= 0; i -= 1) if (strahlen[i].t > strahlen[i].d) strahlen.splice(i, 1);
      for (let i = falter.length - 1; i >= 0; i -= 1) { const f = falter[i]; f.t += dt; if (f.t > f.d) { falter.splice(i, 1); continue; } f.w += dt * 3; setz("klein", 5, f.x + Math.cos(f.w) * f.t * 1.3, f.y + Math.sin(f.w) * f.t * 0.8 - f.t * 0.5, 0.5, { mitte: true, alpha: Math.min(1, (f.d - f.t) * 2), sx: 0.55 + 0.45 * Math.abs(Math.sin(z * 14 + i)) }); }
      for (let i = teile.length - 1; i >= 0; i -= 1) {
        const t = teile[i];
        t.t += dt;
        if (t.t > t.d) { teile.splice(i, 1); continue; }
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.vy += t.fall * dt;
        t.vx *= 1 - dt * 1.4;
        const a = 1 - t.t / t.d;
        g.globalAlpha = Math.min(1, a * 1.7);
        g.fillStyle = t.farbe;
        const px = X(t.x);
        const py = Y(t.y);
        const r = t.r * T * (t.form === "stern" ? 1.5 : 1);
        if (t.form === "herz") herzPfad(px, py, r * 1.2); else if (t.form === "blase") { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); } else if (t.form === "flocke") { g.strokeStyle = t.farbe; g.lineWidth = Math.max(1.4, r * 0.32); g.beginPath(); for (let k = 0; k < 3; k += 1) { const w = k * 1.047 + t.t; g.moveTo(px - Math.cos(w) * r, py - Math.sin(w) * r); g.lineTo(px + Math.cos(w) * r, py + Math.sin(w) * r); } g.stroke(); } else if (t.form === "blatt") { g.beginPath(); g.ellipse(px, py, r * 1.2, r * 0.6, t.t * 5 + t.r * 60, 0, TAU); g.fill(); } else if (t.form === "blume") { for (let k = 0; k < 5; k += 1) { g.beginPath(); g.arc(px + Math.cos(k * 1.257) * r * 0.7, py + Math.sin(k * 1.257) * r * 0.7, r * 0.55, 0, TAU); g.fill(); } } else sternPfad(px, py, r);
      }
      g.globalAlpha = 1;
      for (let i = schrift.length - 1; i >= 0; i -= 1) {
        const s = schrift[i];
        s.t += dt;
        if (s.t > s.d) { schrift.splice(i, 1); continue; }
        const a = s.t / s.d;
        if (s.art === "ring") { g.strokeStyle = `rgba(${s.farbe},${1 - a})`; g.lineWidth = T * 0.18 * (1 - a) + 1; g.beginPath(); g.ellipse(X(s.x), Y(s.y), s.r * T * Math.sqrt(a), s.r * T * 0.85 * Math.sqrt(a), 0, 0, TAU); g.stroke(); } else if (s.art === "ruf") schriftRuf(s.x, s.y - a * 0.2, "!"); else if (s.art === "nein") { g.globalAlpha = 1 - a; schriftRuf(s.x, s.y - a * 0.4, "×", "#8a7fa8"); g.globalAlpha = 1; } else if (s.art === "hufeisen") { g.globalAlpha = 1 - a * 0.7; schriftRuf(s.x, s.y - a * 0.8, String(s.n), "#d08a1f"); g.globalAlpha = 1; }
      }
    }

    // Funkels Leuchtspur: Punkte, die den Weg zum Rat entlanglaufen.
    function zeichneWegweiser(dt) {
      if (spaeher) {
        spaeher.t += dt;
        const s = spaeher;
        const a = s.t < 1.4 ? s.t / 1.4 : s.t < 3 ? 1 : Math.max(0, 1 - (s.t - 3) / 0.8);
        const k = a * a * (3 - 2 * a);
        s.x = s.vonX + (s.zx - s.vonX) * k;
        s.y = s.vonY + (s.zy - 0.6 - s.vonY) * k;
        setz("klein", 5, s.x, s.y + Math.sin(W.zeit * 6) * 0.15, 0.95, { mitte: true, sx: 0.5 + 0.5 * Math.abs(Math.sin(W.zeit * 13)) });
        if (Math.random() < 0.5 * viel) funken(s.x, s.y, ["#ffd23f", "#9fd4ff"], 1, { kraft: 0.4 });
        if (s.t > 3.8) spaeher = null;
      }
      if (!wegweiser) return;
      wegweiser.t += dt;
      if (wegweiser.t > 5) { wegweiser = null; return; }
      const p = wegweiser.punkte;
      g.fillStyle = "#fff3a8";
      const alpha = Math.min(1, wegweiser.t * 3, 5 - wegweiser.t);
      for (let i = 0; i < p.length; i += 1) {
        const w = (i * 0.16 - wegweiser.t * 1.6) % 1;
        g.globalAlpha = alpha * (0.35 + 0.65 * Math.max(0, Math.sin(w * TAU)));
        sternPfad(X(p[i].x), Y(p[i].y), T * 0.2);
      }
      g.globalAlpha = 1;
      const e = p[p.length - 1];
      if (e) { g.strokeStyle = `rgba(255,243,168,${alpha})`; g.lineWidth = T * 0.08; g.beginPath(); g.ellipse(X(e.x), Y(e.y), T * (0.55 + 0.12 * Math.sin(W.zeit * 6)), T * 0.4, 0, 0, TAU); g.stroke(); }
    }

    // Dunkelheit im Riff und im Turm: Licht gibt es nur bei den Einhörnern.
    const nacht = document.createElement("canvas");
    function zeichneNacht() {
      if (!karte.dunkel) return;
      const k = 6;
      nacht.width = Math.ceil(breit / k);
      nacht.height = Math.ceil(hoch / k);
      const q = nacht.getContext("2d");
      q.fillStyle = karte.art === "meer" ? "rgba(4,20,48,.86)" : "rgba(18,10,40,.8)";
      q.fillRect(0, 0, nacht.width, nacht.height);
      q.globalCompositeOperation = "destination-out";
      const loch = (x, y, r) => { const px = X(x) / k; const py = Y(y) / k; const rr = (r * T) / k; const v = q.createRadialGradient(px, py, rr * 0.25, px, py, rr); v.addColorStop(0, "rgba(0,0,0,1)"); v.addColorStop(0.45, "rgba(0,0,0,.7)"); v.addColorStop(0.75, "rgba(0,0,0,.25)"); v.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = v; q.fillRect(px - rr, py - rr, rr * 2, rr * 2); };
      for (const P of W.spieler) if (P.da) loch(P.x, P.y - 0.4, P.licht > W.zeit ? 7.5 : 3.7);
      for (const d of W.dinge) if ((d.art === "rast" || d.art === "schalter") && E.wert(W, d.id)) loch(d.x, d.y, 3.4);
      if (W.ziel) loch(W.ziel.x, W.ziel.y, 2.6);
      for (const s of strahlen) loch(s.x + s.dx * 3, s.y + s.dy * 3, 3.6);
      g.imageSmoothingEnabled = true;
      g.drawImage(nacht, 0, 0, breit, hoch);
    }
    // Wetter: Schnee, Regen, Glut, Blasen.
    const wetter = Array.from({ length: ruhig ? 0 : 46 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), v: 0.5 + hash(i, 3), g: hash(i, 4) }));
    function zeichneWetter(dt) {
      const art = karte.art;
      const halt = W.stoppBis > W.zeit ? 0.05 : 1;
      if (art === "frost" || art === "feuer" || art === "meer") for (const w of wetter) {
        const hinauf = art !== "frost";
        w.y += (hinauf ? -1 : 1) * w.v * dt * (art === "frost" ? 0.12 : 0.09) * halt;
        w.x += Math.sin(W.zeit * w.v + w.g * 9) * dt * 0.02 * halt;
        if (w.y > 1.02) w.y = -0.02;
        if (w.y < -0.02) w.y = 1.02;
        const px = ((w.x * breit * 1.2 - kamera.x * T * 0.6 * w.v) % (breit + 40) + breit + 40) % (breit + 40) - 20;
        const py = ((w.y * hoch - kamera.y * T * 0.6 * w.v) % (hoch + 40) + hoch + 40) % (hoch + 40) - 20;
        g.globalAlpha = 0.35 + w.g * 0.5;
        const r = (0.03 + w.g * 0.05) * T;
        g.beginPath();
        g.arc(px, py, r, 0, TAU);
        if (art === "meer") { g.strokeStyle = "#dff6ff"; g.lineWidth = 1.5; g.stroke(); } else { g.fillStyle = art === "frost" ? "#ffffff" : "#ffa24a"; g.fill(); }
      } else if (art === "sturm") {
        g.strokeStyle = "rgba(210,225,255,.4)";
        g.lineWidth = 1.6;
        g.beginPath();
        for (const w of wetter) { w.y = (w.y + dt * (1.1 + w.v) * halt) % 1.05; const px = ((w.x + w.y * 0.16) % 1) * breit; const py = w.y * hoch; g.moveTo(px, py); g.lineTo(px + T * 0.07, py + T * 0.32); }
        g.stroke();
      }
      g.globalAlpha = 1;
      if (art === "meer") { g.fillStyle = "rgba(20,120,165,.16)"; g.fillRect(0, 0, breit, hoch); }
      if (W.stoppBis > W.zeit) { g.fillStyle = "rgba(150,215,255,.16)"; g.fillRect(0, 0, breit, hoch); g.strokeStyle = "rgba(225,247,255,.8)"; g.lineWidth = T * 0.16; g.strokeRect(0, 0, breit, hoch); }
    }
    function zeichneFront() {
      if (!W.front?.los) return;
      const px = X(W.front.x);
      if (px < -T * 4) return;
      const lava = karte.art === "feuer";
      const v = g.createLinearGradient(px - T * 2.5, 0, px + T * 0.4, 0);
      v.addColorStop(0, lava ? "#c93a12" : "#f3f9ff");
      v.addColorStop(0.75, lava ? "#ff8a2e" : "#ffffff");
      v.addColorStop(1, lava ? "rgba(255,200,90,.2)" : "rgba(255,255,255,.3)");
      g.fillStyle = v;
      g.beginPath();
      g.moveTo(-10, -10);
      const n = Math.ceil(hoch / (T * 0.8)) + 1;
      g.lineTo(px, -10);
      for (let i = 0; i <= n; i += 1) { const y = i * T * 0.8; const a = Math.sin(W.zeit * 5 + i * 1.7) * T * 0.28; g.quadraticCurveTo(px + T * 0.55 + a, y + T * 0.4, px + a * 0.5, y + T * 0.8); }
      g.lineTo(-10, hoch + 10);
      g.fill();
      if (!ruhig) for (let k = 0; k < 2; k += 1) funken(W.front.x + Math.random() * 0.5, kamera.y + (Math.random() - 0.5) * (hoch / T), lava ? ["#ffb03a", "#ff6a2a"] : ["#ffffff", "#dcefff"], 1, { form: "blase", kraft: 1.4, gross: 1.8 });
    }

    // ==========================================================================
    // Die Anzeigen: Herzen, Hufeisen, was noch fehlt, die Zauberknöpfe
    // ==========================================================================
    const oben = el("div", "ei-hud-oben");
    const ziel = el("div", "ei-hud-ziel");
    const herzen = [0, 1].map((f) => { const h = el("div", `ei-hud-herzen ist-${f}${beimIch(f) ? " ist-meins" : ""}`); return h; });
    const geld = el("div", "ei-hud-geld");
    geld.append(B.ding("sachen", 13), el("b", "", "0"));
    oben.append(...(o.allein ? [herzen[0], ziel, geld, herzen[1]] : [herzen[lokal[0] ?? 0], ziel, geld]));
    if (insel) { ziel.hidden = true; }
    hud.append(oben);
    const pfeil = el("button", "ei-hud-pfeil");
    pfeil.type = "button";
    pfeil.setAttribute("aria-label", "Zum anderen Einhorn");
    const pfeilTier = ctx.einhorn(lokal[0] === 1 ? 0 : 1, { pose: "steh", gross: 120 });
    pfeil.append(el("span", "ei-hud-spitze"), pfeilTier.knoten);
    pfeil.hidden = true;
    pfeil.addEventListener("click", () => { const a = W.spieler[1 - lokal[0]]; if (a?.da) E.geheZu(W, W.spieler[lokal[0]], a.x, a.y); });
    hud.append(pfeil);
    const knoepfe = [[], []];
    lokal.forEach((f) => {
      const leiste = el("div", `ei-magieleiste ist-${o.allein ? (f ? "rechts" : "links") : "rechts"}`);
      o.magien[f].forEach((m, i) => {
        const k = el("button", `ei-magieknopf ist-m${m}`);
        k.type = "button";
        k.dataset.magie = String(m);
        k.setAttribute("aria-label", ["Licht", "Pflanzen", "Eis", "Wasser", "Feuer", "Sturm"][m]);
        k.style.setProperty("--farbe", MAGIEFARBE[m]);
        k.append(B.ding("magien", m), el("i", "ei-magie-atem"));
        const los = (e) => { e?.preventDefault(); if (angehalten) return; if (!E.zaubere(W, f, m)) k.classList.add("ist-nein"); else { k.classList.remove("ist-ruf"); ctx.tippUhr(); } window.setTimeout(() => k.classList.remove("ist-nein"), 260); };
        k.addEventListener("pointerdown", los);
        k.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") los(e); });
        k.addEventListener("contextmenu", (e) => e.preventDefault());
        leiste.append(k);
        knoepfe[f][i] = { k, m, alt: -1 };
      });
      hud.append(leiste);
    });
    // Der Knüppel unten links (nur wenn ein Kind das Gerät hat).
    const knueppel = el("div", "ei-knueppel");
    const knauf = el("i", "ei-knauf");
    knueppel.append(knauf);
    if (!o.allein && lokal.length) hud.append(knueppel);
    // Rufen: ein Glöckchen, das auf dem anderen Gerät klingelt.
    const ruf = el("button", "ei-rufknopf");
    ruf.type = "button";
    ruf.setAttribute("aria-label", "Das andere Einhorn rufen");
    ruf.append(B.ding("schloss", 11));
    ruf.addEventListener("click", () => { const P = W.spieler[lokal[0]]; P.ruf = (P.ruf % 90) + 1; P.rufBis = W.zeit + 2; B.klang("glitzer"); });
    if (!o.allein && lokal.length) hud.append(ruf);

    const hudHerz = (f) => { herzen[f].classList.remove("ist-aua"); void herzen[f].offsetWidth; herzen[f].classList.add("ist-aua"); };
    let hudAlt = "";
    function hudZeigen() {
      const s = E.sterne(W);
      const fo = E.fohlen(W);
      const h = E.hufeisen(W);
      const welle = karte.wellen ? `${W.welle}/${karte.wellen.length}/${W.baum?.hp}` : "";
      const schluesselZahl = W.dinge.filter((d) => d.art === "schluessel" && E.wert(W, d.id)).length - W.gruppen.filter((q) => q.art === "T" && E.offen(W, q)).length;
      const neu = `${W.spieler.map((p) => `${p.herz}${p.da}`)}|${s.da}/${s.alle}|${fo.da}/${fo.alle}|${h}|${welle}|${schluesselZahl}`;
      if (neu !== hudAlt) {
        hudAlt = neu;
        for (const f of [0, 1]) {
          const P = W.spieler[f];
          herzen[f].innerHTML = "";
          for (let i = 0; i < P.max; i += 1) herzen[f].append(el("i", i < P.herz ? "ist-voll" : ""));
        }
        geld.lastChild.textContent = String(insel ? o.geld?.() ?? h : h);
        ziel.innerHTML = "";
        const [blatt, nr] = STERNBILD[karte.art] || ["klein", 1];
        if (s.alle) { for (let i = 0; i < s.alle; i += 1) { const d = B.ding(blatt, nr); if (i >= s.da) d.classList.add("ist-fehlt"); ziel.append(d); } }
        if (fo.alle) for (let i = 0; i < fo.alle; i += 1) { const b = B.figur("fohlen"); if (i >= fo.da) b.classList.add("ist-fehlt"); ziel.append(b); }
        if (karte.wellen) { for (let i = 1; i <= karte.wellen.length; i += 1) { const d = B.ding("murrlinge", i < W.welle || E.wert(W, E.WELLEN) ? 4 : 0); if (i > W.welle) d.classList.add("ist-fehlt"); ziel.append(d); } const balken = el("div", "ei-hud-baum"); const fuell = el("i"); fuell.style.width = `${(100 * (W.baum?.hp || 0)) / (W.baum?.max || 1)}%`; balken.append(fuell); ziel.append(balken); }
        for (let i = 0; i < schluesselZahl; i += 1) ziel.append(B.ding("schloss", 3));
        ziel.hidden = !ziel.children.length;
      }
      for (const f of lokal) for (const q of knoepfe[f]) {
        const rest = Math.max(0, W.spieler[f].cd[q.m] - W.zeit) / E.ATEM[q.m];
        const v = Math.round(rest * 40);
        if (v !== q.alt) { q.alt = v; q.k.style.setProperty("--atem", String(v / 40)); q.k.classList.toggle("ist-leer", v > 0); }
      }
      // Welche Magie hier gerade gebraucht wird, leuchtet auf dem Knopf.
      if (W.tick % 12 === 0) for (const f of lokal) {
        const P = W.spieler[f];
        const soll = new Set();
        for (const q of W.gruppen) if (!E.offen(W, q) && (q.magie >= 0 || q.runen) && q.felder.some((j) => Math.hypot((j % W.breit) + 0.5 - P.x, Math.floor(j / W.breit) + 0.5 - P.y) < 3.6)) (q.runen || [q.magie]).forEach((m) => soll.add(m));
        for (const d of W.dinge) if (d.art === "schalter" && !E.wert(W, d.id) && E.weit(d, P) < 3.6) soll.add(d.magie);
        for (const m of W.monster) if (E.MONSTER[m.art].gross && m.da && !m.tot && E.weit(m, P) < 5) soll.add(E.braucht(W, m));
        knoepfe[f].forEach((q) => q.k.classList.toggle("ist-ruf", soll.has(q.m)));
      }
    }
    function pfeilZeigen() {
      if (o.allein || !lokal.length) return;
      const a = W.spieler[1 - lokal[0]];
      const px = X(a.x);
      const py = Y(a.y - 0.6);
      const rand = 46 * dpr;
      const drin = px > 0 && px < breit && py > 0 && py < hoch;
      const zeige = a.da && !drin && !(insel && a.wo);
      if (pfeil.hidden === zeige) pfeil.hidden = !zeige;
      if (!zeige) return;
      const mx = breit / 2;
      const my = hoch / 2;
      const dx = px - mx;
      const dy = py - my;
      const k = Math.min((mx - rand) / Math.max(1, Math.abs(dx)), (my - rand * 1.5) / Math.max(1, Math.abs(dy)));
      pfeil.style.transform = `translate(${(mx + dx * k) / dpr}px, ${(my + dy * k) / dpr}px)`;
      pfeil.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      pfeil.classList.toggle("ist-muede", a.muede);
    }

    // ==========================================================================
    // Finger, Maus und Tasten
    // ==========================================================================
    const finger = new Map();
    const tasten = new Set();
    let willHaus = "";
    const punkt = (e) => { const r = leinwand.getBoundingClientRect(); return { x: ((e.clientX - r.left) / Math.max(1, r.width)) * breit, y: ((e.clientY - r.top) / Math.max(1, r.height)) * hoch }; };
    const weltPunkt = (p) => ({ x: (p.x - breit / 2 - kamera.sx) / T + kamera.x, y: (p.y - hoch / 2 - kamera.sy) / T + kamera.y });
    const figurFuer = (p) => (o.allein ? (p.x < breit / 2 ? 0 : 1) : lokal[0]);
    leinwand.addEventListener("pointerdown", (e) => {
      if (!lokal.length || angehalten) return;
      e.preventDefault();
      try { leinwand.setPointerCapture(e.pointerId); } catch { /* egal */ }
      const p = punkt(e);
      const f = figurFuer(p);
      finger.set(e.pointerId, { f, von: p, jetzt: p, wann: performance.now(), zieht: false });
      aktiv = f;
      ctx.tippUhr();
    });
    leinwand.addEventListener("pointermove", (e) => {
      const q = finger.get(e.pointerId);
      if (!q) return;
      q.jetzt = punkt(e);
      if (Math.hypot(q.jetzt.x - q.von.x, q.jetzt.y - q.von.y) > 14 * dpr) q.zieht = true;
    });
    const loslassen = (e) => {
      const q = finger.get(e.pointerId);
      if (!q) return;
      finger.delete(e.pointerId);
      const P = W.spieler[q.f];
      P.will = null;
      if (e.type !== "pointercancel" && !q.zieht && performance.now() - q.wann < 260) {
        const w = weltPunkt(q.jetzt);
        const haus = W.orte.find((h) => Math.abs(h.x - w.x) < 1.5 && w.y < h.y + 1 && w.y > h.y - 2.6);
        willHaus = haus ? haus.ort : "";
        if (haus) E.geheZu(W, P, haus.x, haus.y + 1.2); else E.geheZu(W, P, w.x, w.y);
        schrift.push({ art: "ring", x: w.x, y: w.y, farbe: "255,255,255", r: 0.5, t: 0, d: 0.4 });
      }
    };
    leinwand.addEventListener("pointerup", loslassen);
    leinwand.addEventListener("pointercancel", loslassen);
    leinwand.addEventListener("contextmenu", (e) => e.preventDefault());
    let knueppelFinger = null;
    const knueppelZieh = (e) => {
      const r = knueppel.getBoundingClientRect();
      const m = r.width / 2;
      let dx = (e.clientX - r.left - m) / (m * 0.8);
      let dy = (e.clientY - r.top - m) / (m * 0.8);
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      knauf.style.transform = `translate(${dx * m * 0.62}px, ${dy * m * 0.62}px)`;
      const P = W.spieler[lokal[0]];
      P.pfad = null;
      P.will = l < 0.18 ? null : { x: dx, y: dy };
    };
    knueppel.addEventListener("pointerdown", (e) => { if (angehalten) return; e.preventDefault(); knueppelFinger = e.pointerId; try { knueppel.setPointerCapture(e.pointerId); } catch { /* egal */ } knueppel.classList.add("ist-an"); knueppelZieh(e); ctx.tippUhr(); });
    knueppel.addEventListener("pointermove", (e) => { if (e.pointerId === knueppelFinger) knueppelZieh(e); });
    const knueppelWeg = (e) => { if (e.pointerId !== knueppelFinger) return; knueppelFinger = null; knauf.style.transform = ""; knueppel.classList.remove("ist-an"); W.spieler[lokal[0]].will = null; };
    knueppel.addEventListener("pointerup", knueppelWeg);
    knueppel.addEventListener("pointercancel", knueppelWeg);
    const PFEILE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const WASD = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    const taste = (e) => {
      if (weg || angehalten || !wirt.isConnected || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
      if (!(e.code in PFEILE) && !(e.code in WASD)) {
        if (e.type !== "keydown" || e.repeat) return;
        const n = /^(Digit|Numpad)([0-9])$/.exec(e.code)?.[2];
        if (!n || !lokal.length) return;
        const z = Number(n);
        const [f, i] = o.allein ? (z >= 1 && z <= 3 ? [0, z - 1] : z >= 8 || z === 0 ? [1, z === 0 ? 2 : z - 8] : [null, 0]) : [lokal[0], z - 1];
        const q = f === null ? null : knoepfe[f][i];
        if (q) { q.k.dispatchEvent(new PointerEvent("pointerdown", { bubbles: false, cancelable: true })); e.preventDefault(); }
        return;
      }
      e.preventDefault();
      if (e.type === "keydown") tasten.add(e.code); else tasten.delete(e.code);
      if (e.type === "keydown") ctx.tippUhr();
    };
    window.addEventListener("keydown", taste);
    window.addEventListener("keyup", taste);
    const tastenLos = () => { tasten.clear(); finger.clear(); W.spieler.forEach((p) => { if (beimIch(p.f)) p.will = null; }); };
    window.addEventListener("blur", tastenLos);
    let tastenVorher = [false, false];
    function lenken() {
      // Ein gehaltener Finger: Das Einhorn läuft ihm entgegen. Zu zweit auf
      // einem Gerät zieht man den Finger in die Richtung.
      for (const q of finger.values()) {
        const P = W.spieler[q.f];
        if (performance.now() - q.wann < 170 && !q.zieht) continue;
        P.pfad = null;
        if (o.allein) { const dx = (q.jetzt.x - q.von.x) / (T * 0.9); const dy = (q.jetzt.y - q.von.y) / (T * 0.9); P.will = Math.hypot(dx, dy) < 0.2 ? null : { x: dx, y: dy }; } else { const w = weltPunkt(q.jetzt); const dx = w.x - P.x; const dy = w.y - (P.y - 0.3); const l = Math.hypot(dx, dy); P.will = l < 0.4 ? null : { x: dx / l, y: dy / l }; }
      }
      const satz = o.allein ? [[WASD, 0], [PFEILE, 1]] : lokal.length ? [[{ ...WASD, ...PFEILE }, lokal[0]]] : [];
      for (const [belegung, f] of satz) {
        let dx = 0;
        let dy = 0;
        for (const t of tasten) if (belegung[t]) { dx += belegung[t][0]; dy += belegung[t][1]; }
        const an = Boolean(dx || dy);
        if (an) { const l = Math.hypot(dx, dy); W.spieler[f].will = { x: dx / l, y: dy / l }; W.spieler[f].pfad = null; aktiv = f; } else if (tastenVorher[f]) W.spieler[f].will = null;
        tastenVorher[f] = an;
      }
      // Auf einem Gerät: Bleibt ein Einhorn weit zurück, kommt es nach.
      if (o.allein) for (const f of [0, 1]) {
        const P = W.spieler[f];
        const A = W.spieler[1 - f];
        if (P.will || P.pfad || P.muede) { P.stillSeit = W.zeit; continue; }
        if (W.zeit - (P.stillSeit || 0) > 3.5 && E.weit(P, A) > 7 && (A.will || A.pfad || W.front) && W.tick % 20 === 0 && !W.platten.some((p) => Math.abs(p.x - P.x) < 0.7 && Math.abs(p.y - P.y) < 0.7)) { const w = E.weg(W, P, E.feldBei(W, A.x, A.y)); if (w && w.length < 26) P.pfad = w.slice(0, -2).map((j) => ({ x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 })); }
      }
    }

    // ==========================================================================
    // Der Abgleich
    // ==========================================================================
    const live = o.live;
    const abmelden = [];
    const stueck = (n) => `${o.runde}-${n}`;
    let zuletztIch = 0;
    let zuletztHost = 0;
    let ichAlt = "";
    let hostAlt = "";
    let anderesSeit = -99;       // wann zuletzt etwas vom anderen Gerät kam
    let eigenesDa = !live || !lokal.length;
    let hostGelesen = false;
    function verbinden() {
      if (!live) { W.stumm = false; return; }
      const ich = lokal[0];
      const lies = (n, f) => abmelden.push(live.hoere(stueck(n), f));
      if (lokal.length) {
        // Eigene Stücke: einmal lesen, falls die Seite neu geladen wurde.
        let warte = 2;
        const fertigGelesen = () => { warte -= 1; if (warte > 0) return; eigenesDa = true; window.setTimeout(() => { W.stumm = false; }, 900); };
        let erst = true;
        lies(ich, (text) => {
          if (!erst) return;
          erst = false;
          const k = text.split(";")[0].split(",").map(Number);
          if (k.length >= 12) { const P = W.spieler[ich]; P.x = k[1] / 50; P.y = k[2] / 50; P.herz = Math.max(1, k[4]); P.sicher = { x: P.x, y: P.y }; P.ruf = k[9]; P.gewirkt = Math.max(0, ...text.split(";").slice(1).map((s) => Number(s.split(",")[0]) || 0)); if (E.zu(W, E.feldBei(W, P.x, P.y), P)) { P.x = W.start[ich]?.x || P.x; P.y = W.start[ich]?.y || P.y; } if (k[0] / 100 > W.zeit) W.zeit = k[0] / 100; kamera.x = P.x; kamera.y = P.y; }
          fertigGelesen();
        });
        let erstM = true;
        lies(2 + ich, (text) => { if (!erstM) return; erstM = false; if (text) { E.leseMerker(W, ich, text); W.geaendert = false; } fertigGelesen(); });
      } else W.stumm = false;
      for (const f of [0, 1]) {
        if (lokal.includes(f)) continue;
        lies(f, (text) => { if (!text) return; const neu = !W.spieler[f].da; if (E.leseIch(W, f, text)) { W.spieler[f].da = true; anderesSeit = performance.now(); if (neu && W.spieler[f].rufGesehen !== undefined) W.spieler[f].rufGesehen = W.spieler[f].ruf; } });
        lies(2 + f, (text) => { E.leseMerker(W, f, text); });
      }
      for (const f of [0, 1]) lies(4 + f, (text) => {
        if (!text) return;
        // Beim (Wieder-)Einstieg zählt auch der eigene letzte Stand.
        if (W.host && hostGelesen) return;
        if (E.leseHost(W, text)) for (const m of W.monster) if (!hostGelesen) { m.x = m.zx; m.y = m.zy; }
        window.setTimeout(() => { hostGelesen = true; }, 300);
      });
      window.setTimeout(() => { hostGelesen = true; }, 1500);
    }
    function abgleichen() {
      if (!live || !lokal.length || !eigenesDa || weg) return;
      const jetzt = performance.now();
      const ich = lokal[0];
      const stumm = jetzt - anderesSeit;
      const A = W.spieler[1 - ich];
      if (A.da && stumm > 7000) A.da = false;
      const soll = ich === 0 || stumm > 3000;
      if (soll !== W.host) { W.host = soll; W.monster.forEach((m) => { m.zx = m.x; m.zy = m.y; }); if (soll && karte.wellen) W.welleSeit = Math.min(W.welleSeit || W.zeit, W.zeit); }
      const P = W.spieler[ich];
      const still = !P.will && !P.pfad && !P.dash && P.zauberBis < W.zeit;
      if (jetzt - zuletztIch > (still ? 450 : 95)) {
        zuletztIch = jetzt;
        const t = E.packeIch(W, ich);
        if (t !== ichAlt) { ichAlt = t; live.schreibe(stueck(ich), t); }
      }
      if (W.geaendert) { W.geaendert = false; live.schreibe(stueck(2 + ich), E.packeMerker(W, ich)); }
      if (W.host && hostGelesen && jetzt - zuletztHost > 140) {
        zuletztHost = jetzt;
        const t = E.packeHost(W);
        const ohneZeit = t.slice(t.indexOf(","));
        if (ohneZeit !== hostAlt || Math.random() < 0.05) { hostAlt = ohneZeit; live.schreibe(stueck(4 + ich), t); }
      }
      // Die andere hat geläutet.
      if (A.da && A.rufGesehen !== undefined && A.ruf !== A.rufGesehen) { A.rufGesehen = A.ruf; A.rufBis = W.zeit + 2; B.klang("glitzer"); window.setTimeout(() => B.klang("glitzer"), 260); pfeil.classList.add("ist-ruf"); window.setTimeout(() => pfeil.classList.remove("ist-ruf"), 2200); o.ereignis?.({ art: "gerufen" }, W); }
    }

    // ==========================================================================
    // Die Schleife
    // ==========================================================================
    let vorher = 0;
    let rahmen = 0;
    let hausAlt = "";
    function kameraFolgt(dt) {
      let zx;
      let zy;
      let zoom = 1;
      if (o.allein) {
        const [a, b] = W.spieler;
        const dx = Math.abs(a.x - b.x) + 3.4;
        const dy = Math.abs(a.y - b.y) + 4;
        zoom = Math.min(1, breit / (dx * T0()), hoch / (dy * T0()));
        if (zoom < 0.62) { const P = W.spieler[aktiv]; zx = P.x; zy = P.y - 0.5; zoom = 0.8; } else { zx = (a.x + b.x) / 2; zy = (a.y + b.y) / 2 - 0.5; }
      } else { const P = W.spieler[lokal[0] ?? 0]; zx = P.x + (P.laeuft ? P.dx * 0.8 : 0); zy = P.y - 0.55 + (P.laeuft ? P.dy * 0.5 : 0); }
      if (spaeher && spaeher.t < 3) { zx = spaeher.x; zy = spaeher.y; }
      const a = 1 - Math.exp(-dt * 5);
      kamera.x += (zx - kamera.x) * a;
      kamera.y += (zy - kamera.y) * a;
      kamera.zoom += (zoom - kamera.zoom) * (1 - Math.exp(-dt * 2.5));
      const neuT = T0() * kamera.zoom;
      if (Math.abs(neuT - T) > 0.4) T = neuT;
      // Nicht über den Rand hinaus schauen.
      if (!insel) {
        const hb = breit / T / 2;
        const hh = hoch / T / 2;
        const unten = 1.2;
        kamera.x = W.breit > hb * 2 ? Math.max(hb, Math.min(W.breit - hb, kamera.x)) : W.breit / 2;
        kamera.y = W.hoch + unten > hh * 2 ? Math.max(hh - 0.6, Math.min(W.hoch + unten - hh, kamera.y)) : (W.hoch + unten) / 2;
      }
      kamera.wackel = Math.max(0, kamera.wackel - dt);
      const w = ruhig ? 0 : kamera.wackel * T * 0.22;
      kamera.sx = Math.sin(W.zeit * 70) * w;
      kamera.sy = Math.cos(W.zeit * 57) * w;
    }
    const T0 = () => Math.max(40, Math.min(92, Math.sqrt((breit / dpr) * (hoch / dpr)) / (o.allein ? 12.5 : 11.4))) * dpr;
    function bild(jetzt) {
      if (weg) return;
      rahmen = window.requestAnimationFrame(bild);
      if (!breit || !wirt.isConnected) { vorher = jetzt; return; }
      const dt = Math.min(0.1, (jetzt - vorher) / 1000 || 0.016);
      vorher = jetzt;
      schrittUndBild(dt);
    }
    function schrittUndBild(dt, malen = true) {
      if (!angehalten) lenken();
      for (let rest = dt; rest > 0.0001; rest -= 0.04) E.schritt(W, Math.min(rest, 0.04));
      for (const P of W.spieler) if (!lokal.includes(P.f)) E.fernSchritt(W, P, dt);
      for (const e of W.ereignisse.splice(0)) if (!W.stumm || e.art === "fertig") erlebe(e);
      abgleichen();
      if (W.fertig && !fertigGemeldet) { fertigGemeldet = true; W.spieler.forEach((p) => { p.freude = W.zeit + 99; }); window.setTimeout(() => { if (!weg) o.geschafft?.(E.ergebnis(W)); }, 1400); }
      if (insel && lokal.length) {
        const f = o.allein ? aktiv : lokal[0];
        const P = W.spieler[f];
        const h = W.orte.find((q) => Math.abs(q.x - P.x) < 1.7 && P.y > q.y - 0.4 && P.y < q.y + 2.1);
        const n = h ? h.ort : "";
        if (n !== hausAlt) { hausAlt = n; o.beimOrt?.(n || null, f); }
        if (willHaus && P.will) willHaus = "";
        // Von einem Murrling geschubst: Der Weg zum Haus geht weiter.
        if (willHaus && n !== willHaus && !P.pfad && !P.stoss && W.tick % 12 === 0) { const ziel = W.orte.find((q) => q.ort === willHaus); if (!ziel || !E.geheZu(W, P, ziel.x, ziel.y + 1.2)) willHaus = ""; }
        if (willHaus && n === willHaus && !P.pfad?.length) { willHaus = ""; o.betreten?.(n, f); }
      }
      if (!malen) return;
      kameraFolgt(dt);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const x0 = kamera.x - breit / T / 2 - 0.5;
      const x1 = kamera.x + breit / T / 2 + 0.5;
      const y0 = kamera.y - hoch / T / 2 - 0.5;
      const y1 = kamera.y + hoch / T / 2 + 0.5;
      zeichneBoden(x0, y0, x1, y1);
      zeichneWarnungen();
      zeichneWegweiser(dt);
      zeichneDinge(x0, y0, x1, y1);
      zeichneFront();
      zeichneNacht();
      zeichneOben(x0, y0, x1, y1, dt);
      zeichneWetter(dt);
      hudZeigen();
      pfeilZeigen();
    }

    ["murrlinge", "magien", "land", "sachen", "wald", "klein", "schloss", ...(insel ? ["haeuser", "reiten"] : []), ...(karte.gross ? [karte.gross, `${karte.gross}froh`].filter((n) => n !== "gross" && n !== "grossfroh") : []), ...(W.baum ? ["wunschbaum"] : []), ...(W.dinge.some((d) => d.art === "fohlen") ? ["fohlen"] : [])].forEach(blattBild);
    verbinden();
    rahmen = window.requestAnimationFrame((t) => { vorher = t; bild(t); });

    // Funkels Rat in Worten und mit einer Leuchtspur.
    function rat() {
      const f = o.allein ? aktiv : lokal[0] ?? 0;
      const P = W.spieler[f];
      const haus = insel ? W.orte.find((q) => q.ort === o.wohin?.()) : null;
      const r = insel ? (haus ? { art: "geh", x: haus.x, y: haus.y + 1.2 } : null) : E.rat(W, f);
      if (r && r.x !== undefined) {
        const w = E.weg(W, P, [E.feldBei(W, r.x, r.y)]) || [];
        wegweiser = { t: 0, punkte: [...w.slice(0, insel ? 26 : 40).map((j) => ({ x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 })), ...(insel && w.length > 26 ? [] : [{ x: r.x, y: r.y }])] };
      }
      return r;
    }

    return {
      knoten: wirt, W, E,
      groesse() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = wirt.clientWidth;
        const h = wirt.clientHeight;
        if (!w || !h) return;
        // Auf sehr grossen Schirmen lieber flüssig als haarscharf.
        if (w * h * dpr * dpr > 3.4e6) dpr = Math.max(1, Math.sqrt(3.4e6 / (w * h)));
        breit = Math.round(w * dpr);
        hoch = Math.round(h * dpr);
        leinwand.width = breit;
        leinwand.height = hoch;
        T = T0() * kamera.zoom;
        kamera.sx = 0;
        kamera.sy = 0;
        tiereLaden();
      },
      aussehenNeu() { tiereLaden(); pfeilTier.aussehen(ctx.aussehen(lokal[0] === 1 ? 0 : 1)); hudAlt = ""; },
      geldNeu() { hudAlt = ""; },
      pause(an, wo = "") { angehalten = an; tastenLos(); lokal.forEach((f) => { W.spieler[f].pfad = null; W.spieler[f].wo = an && insel ? wo || "haus" : ""; if (an) W.spieler[f].schutzBis = W.zeit + 9999; else W.spieler[f].schutzBis = W.zeit + 1.5; }); wirt.classList.toggle("ist-pause", an); },
      rat, landschaft, aktiv: () => aktiv,
      gehe(ort) { const h = W.orte.find((q) => q.ort === ort); const P = W.spieler[o.allein ? aktiv : lokal[0]]; if (!h || !P) return false; willHaus = ort; return E.geheZu(W, P, h.x, h.y + 1.2); }, vorspulen: (sek) => { for (let i = 0; i < sek * 20; i += 1) schrittUndBild(0.05, false); },
      kamera: () => kamera, feld: () => T / dpr,
      weg() {
        weg = true;
        window.cancelAnimationFrame(rahmen);
        window.removeEventListener("keydown", taste);
        window.removeEventListener("keyup", taste);
        window.removeEventListener("blur", tastenLos);
        abmelden.forEach((f) => { try { f(); } catch { /* egal */ } });
        boeden.clear();
      },
    };
  }

  window.EinhornBuehne = { baue, MAGIEFARBE, ding };
})();
