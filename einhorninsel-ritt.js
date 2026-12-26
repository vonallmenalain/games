/*
 * Einhorninsel – der Reitplatz: ein Parcours zum Springen, von der Seite.
 *
 * Beide Einhörner laufen nebeneinander, jedes auf seiner Bahn, über dieselben
 * Hindernisse. Tippen heisst springen. Dazwischen stehen Zaubertore: Sie
 * versperren beide Bahnen und gehen nur mit einer Magie auf – die hat nur
 * eines der beiden. So hängen auch zwei schnelle Reiterinnen aneinander.
 *
 * Jedes Gerät rechnet nur das eigene Pferd; das andere kommt über den
 * Live-Kanal (einhorninsel-buehne.js macht es genauso). Im Ziel legt jedes
 * Gerät sein Ergebnis auf den Tisch (S<etappe>-<fehler>-<hufeisen>).
 *
 * Der Bau des Parcours und die Bewegung sind ohne Bild (parcours, schritt),
 * damit scripts/pruefen.mjs nachreiten kann, dass jeder zu schaffen ist.
 */
(() => {
  const L = window.EinhornLogik;
  const [LICHT, PFLANZEN, EIS, WASSER, FEUER, STURM] = [0, 1, 2, 3, 4, 5];
  // Tempo (Felder je Sekunde), Hindernisse und Tore je Etappe.
  const STUFE = [{ tempo: 6.2, zahl: 11, tore: 2, doppelt: 0 }, { tempo: 7.3, zahl: 15, tore: 3, doppelt: 0.25 }, { tempo: 8.3, zahl: 19, tore: 4, doppelt: 0.4 }];
  // Ein Sprung: so lange in der Luft, so hoch.
  const LUFT = 0.86;
  const HOCH = 2.1;
  // Die Hindernisse: Bild, Breite (Felder), wie hoch man sein muss.
  const HINDERNIS = [
    { art: "cavaletti", bild: 0, breit: 0.5, hoch: 0.55, gross: 2.3 },
    { art: "steil", bild: 1, breit: 0.7, hoch: 0.95, gross: 2.6 },
    { art: "oxer", bild: 2, breit: 1.5, hoch: 0.85, gross: 2.8 },
    { art: "graben", bild: 3, breit: 2.1, hoch: 0.4, gross: 3 },
  ];
  const TORMAGIE = [LICHT, PFLANZEN, EIS, WASSER, FEUER, STURM];

  function parcours({ e, saat, schwer, magien }) {
    const rnd = L.zufall((saat ^ 0x7a11) >>> 0);
    const s = STUFE[e] || STUFE[0];
    const tempo = s.tempo * (schwer ? 1.12 : 1);
    // Zwischen zwei Sprüngen: Landen, schauen, wieder abspringen.
    const abstand = tempo * (LUFT + (schwer ? 0.95 : 1.2) - e * 0.1);
    const teile = [];
    // Höchstens 30 Hufeisen: Was geholt ist, steht in den Bits einer Zahl,
    // und über die Leitung dürfen nur Ziffern (kein Minus).
    let eisen = 0;
    const legeEisen = (ex, ey) => { if (eisen < 30) { eisen += 1; teile.push({ art: "eisen", x: ex, y: ey }); } };
    // Die Tore wechseln zwischen den beiden Einhörnern ab.
    const erste = rnd() < 0.5 ? 0 : 1;
    const torMagien = Array.from({ length: s.tore }, (_, i) => { const f = (i + erste) % 2; const eigene = magien[f].length ? magien[f] : TORMAGIE; return { f, m: eigene[Math.floor(rnd() * eigene.length)] }; });
    const jeTor = Math.floor(s.zahl / (s.tore + 1));
    let x = 16;
    let tor = 0;
    for (let i = 0; i < s.zahl; i += 1) {
      const wahl = e === 0 ? (rnd() < 0.6 ? 0 : 1) : Math.floor(rnd() * (e === 1 ? 3.4 : 4));
      const h = HINDERNIS[i < 2 ? 0 : Math.min(3, wahl)];
      teile.push({ art: "sprung", h, x, nr: i });
      // Hufeisen im Bogen über dem Hindernis: Wer springt, holt sie.
      if (rnd() < 0.62) legeEisen(x + h.breit / 2, 2.35);
      const kurz = rnd() < s.doppelt;
      x += h.breit + abstand * (kurz ? 0.86 : 1 + rnd() * 0.45);
      if (!kurz && rnd() < 0.5) legeEisen(x - abstand * 0.42, 0.5);
      if (tor < s.tore && (i + 1) % jeTor === 0 && i < s.zahl - 1) { x += tempo * 0.5; teile.push({ art: "tor", x, nr: tor, magie: torMagien[tor].m, fuer: torMagien[tor].f }); tor += 1; x += abstand * 1.05; }
    }
    return { tempo, teile, ziel: x + 4, spruenge: teile.filter((t) => t.art === "sprung"), tore: teile.filter((t) => t.art === "tor"), eisen: teile.filter((t) => t.art === "eisen") };
  }
  const pferd = () => ({ x: 0, y: 0, luft: -1, tempo: 0, stolpert: 0, fehler: 0, hufeisen: 0, naechster: 0, gerissen: 0, sauber: 0, geholt: 0, wartet: false, fertig: false, wunsch: 0 });

  // Ein Pferd für die Leitung: nur Ziffern und Kommas.
  const packePferd = (p, offen) => [Math.round(p.x * 20), Math.round(p.y * 20), p.fehler, p.hufeisen, p.gerissen, p.sauber, p.geholt, offen, p.wartet ? 1 : 0, p.fertig ? 1 : 0, p.naechster, Math.round(p.tempo * 10)].join(",");

  // Ein kleiner Schritt eines Pferds. offen(nr): Ist das Tor offen?
  // vorne: um wie viel das andere voraus ist (holt sanft auf).
  function schritt(p, P, dt, offen, vorne = 0) {
    const ereignisse = [];
    if (p.fertig) { p.x += P.tempo * 0.5 * dt * Math.max(0, 1 - (p.x - P.ziel) / 5); p.y = 0; return ereignisse; }
    p.stolpert = Math.max(0, p.stolpert - dt);
    p.wunsch = Math.max(0, p.wunsch - dt);
    const soll = P.tempo * (p.stolpert > 0 ? 0.45 : 1) * (vorne > 1 && p.stolpert <= 0 ? 1.08 : 1);
    p.tempo += (soll - p.tempo) * Math.min(1, dt * 7);
    let nx = p.x + p.tempo * dt;
    p.wartet = false;
    const tor = P.tore.find((t) => t.x > p.x - 0.01 && !offen(t.nr));
    if (tor && nx > tor.x - 1.7) { nx = Math.max(p.x, tor.x - 1.7); p.wartet = p.x >= tor.x - 1.8; if (p.wartet) p.tempo = 0; }
    p.x = nx;
    // Springen: Wer ein wenig zu früh tippt, springt gleich nach der Landung.
    if (p.luft < 0 && p.wunsch > 0 && !p.wartet) { p.luft = 0; p.wunsch = 0; ereignisse.push({ art: "ab" }); }
    if (p.luft >= 0) {
      p.luft += dt;
      const t = p.luft / LUFT;
      if (t >= 1) { p.luft = -1; p.y = 0; ereignisse.push({ art: "auf" }); } else p.y = 4 * HOCH * t * (1 - t);
    }
    const s = P.spruenge[p.naechster];
    if (s) {
      const drin = p.x > s.x - 0.1 && p.x < s.x + s.h.breit + 0.1;
      if (drin && p.y < s.h.hoch) {
        p.fehler += 1;
        p.gerissen |= 1 << s.nr;
        p.stolpert = 0.75;
        p.naechster += 1;
        ereignisse.push({ art: "riss", nr: s.nr, h: s.h });
      } else if (p.x > s.x + s.h.breit + 0.1) { p.naechster += 1; p.sauber |= 1 << s.nr; ereignisse.push({ art: "sauber", nr: s.nr }); }
    }
    P.eisen.forEach((t, i) => { if (p.geholt & (1 << i)) return; if (Math.abs(t.x - p.x) < 0.75 && Math.abs(t.y - (p.y + 0.6)) < 1.25) { p.geholt |= 1 << i; p.hufeisen += 1; ereignisse.push({ art: "eisen", i }); } });
    if (p.x >= P.ziel) { p.fertig = true; p.luft = -1; p.y = 0; ereignisse.push({ art: "ziel" }); }
    return ereignisse;
  }

  // ==========================================================================
  // Die Bühne
  // ==========================================================================
  function ritt(ctx, k0) {
    const { B, el } = ctx;
    const SZ = window.EinhornSzenen;
    const BU = window.EinhornBuehne;
    const magien = k0.magien;
    const P = parcours(k0);
    const allein = ctx.allein();
    const ich = ctx.zuschauer() ? null : ctx.figur();
    const lokal = allein ? [0, 1] : ich === null ? [] : [ich];
    const pferde = [pferd(), pferd()];
    const ziel = [0, 0];           // wo das andere Pferd gerade sein müsste
    let offenIch = 0;              // Tore, die dieses Gerät geöffnet hat
    let offenDu = 0;
    const offen = (nr) => Boolean((offenIch | offenDu) & (1 << nr));
    const gemeldet = [Boolean(k0.ritt[0]), Boolean(k0.ritt[1])];
    let pause = false;
    let zeit = 0;
    let los = B.ruhig() ? 1.2 : 2.2;   // kurz stehen und schauen
    let gemeinsam = 0;             // zusammen sauber gesprungen

    const wirt = el("div", `ei-ritt${allein ? " ist-allein" : ""}`);
    const c = el("canvas", "ei-ritt-bild");
    wirt.append(c);
    const g = c.getContext("2d");
    let [breit, hoch, T] = [1, 1, 30];
    // Die Magieknöpfe: Sie leuchten, wenn ein Tor sie braucht.
    const leisten = lokal.map((f) => {
      const l = el("div", `ei-ritt-magien ist-${f}`);
      const tasten = magien[f].map((m) => {
        const b = SZ.knopf(`ei-magietaste ist-m${m}`, `Magie ${m + 1}`, null);
        b.style.setProperty("--farbe", SZ.FARBEM[m]);
        b.append(B.ding("magien", m));
        b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); zaubere(f, m, b); });
        l.append(b);
        return { b, m };
      });
      wirt.append(l);
      return { f, tasten };
    });
    const anzeige = el("div", "ei-ritt-stand");
    const zeigen = [0, 1].map((f) => { const s = el("span", `ei-ritt-fehler ist-f${f}`); s.append(ctx.einhorn(f, { pose: "steh", gross: 160 }).knoten, el("b", "", "0")); anzeige.append(s); return s.lastChild; });
    wirt.append(anzeige);
    ctx.feld.append(wirt);

    // --- Bilder ------------------------------------------------------------------
    const bilder = [{}, {}];
    [0, 1].forEach((f) => { const a = ctx.aussehen(f); ["trab1", "trab2", "sprung", "steh", "jubel", "zauber"].forEach((pose) => B.einhornBild(pose, a.maehne, a.schmuck).then((b) => { bilder[f][pose] = b; })); });
    let hinten = null;
    let sand = null;
    B.bild("b-reitplatz").then((b) => { hinten = b; });
    B.bild("t-reitsand").then((b) => { sand = b; });
    B.laden(["reiten", "sachen", "magien"]);
    const teilchen = [];
    const ruhig = B.ruhig();
    function funken(x, y, farben, zahl, bahn) {
      if (ruhig) return;
      for (let i = 0; i < zahl; i += 1) teilchen.push({ x, y, bahn, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 4, t: 0, d: 0.5 + Math.random() * 0.5, f: farben[i % farben.length], r: 0.06 + Math.random() * 0.09 });
    }

    // --- Springen und Zaubern ------------------------------------------------------
    const kommt = () => P.tore.find((t) => !offen(t.nr));
    function springe(f) { if (pause || !lokal.includes(f) || pferde[f].fertig) return; pferde[f].wunsch = 0.2; ctx.tippUhr(); }
    function zaubere(f, m, b) {
      if (pause) return;
      ctx.tippUhr();
      const t = kommt();
      const p = pferde[f];
      SZ.kurz(b, "ist-froh", 350);
      if (t && t.magie === m && t.x - p.x < 13) {
        offenIch |= 1 << t.nr;
        B.klang(SZ.MAGIEKLANG[m]);
        B.klang("richtig");
        p.zauber = 0.5;
        funken(t.x, 1.6, [SZ.FARBEM[m], "#ffffff", "#ffe07a"], 26, 0);
        funken(t.x, 1.6, [SZ.FARBEM[m], "#ffffff", "#ffe07a"], 26, 1);
        sende(true);
      } else B.klang("tipp");
    }
    const bahnBei = (e) => { if (!allein) return ich; const r = c.getBoundingClientRect(); return ctx.masse().hochkant ? (e.clientY - r.top < r.height / 2 ? 0 : 1) : (e.clientX - r.left < r.width / 2 ? 0 : 1); };
    c.addEventListener("pointerdown", (e) => { e.preventDefault(); const f = bahnBei(e); if (f !== null) springe(f); });
    const taste = (e) => {
      if (e.repeat) return;
      if (allein && (e.code === "KeyA" || e.code === "ShiftLeft")) { springe(0); e.preventDefault(); return; }
      if (allein && (e.code === "KeyL" || e.code === "ShiftRight")) { springe(1); e.preventDefault(); return; }
      if (e.code === "Space" || e.code === "ArrowUp") { if (e.target.closest?.("button") && e.code === "Space") return; lokal.forEach(springe); e.preventDefault(); return; }
      const n = "123456".indexOf(e.key);
      if (n < 0 || e.key === "") return;
      const l = leisten[Math.floor(n / 3)];
      if (l?.tasten[n % 3]) zaubere(l.f, l.tasten[n % 3].m, l.tasten[n % 3].b);
    };
    window.addEventListener("keydown", taste);

    // --- Das andere Gerät -------------------------------------------------------------
    const live = lokal.length < 2 ? ctx.live() : null;
    const abmelden = [];
    let gelesen = !live || !lokal.length;
    let gesendet = 0;
    let textAlt = "";
    const packe = (f) => packePferd(pferde[f], offenIch);
    function lies(f, text, ganz) {
      const w = text.split(",").map(Number);
      if (w.length < 12 || w.some((x) => !Number.isFinite(x))) return;
      const p = pferde[f];
      if (ganz) { p.x = w[0] / 20; p.naechster = w[10]; offenIch = w[7]; p.geholt = w[6]; } else { ziel[f] = w[0] / 20; if (Math.abs(p.x - ziel[f]) > 5) p.x = ziel[f]; offenDu |= w[7]; p.zy = w[1] / 20; if (w[1] > 0 && p.luft < 0) p.luft = 0.05; }
      if (!ganz && (w[4] & ~p.gerissen)) { B.klang("poch"); }
      p.fehler = w[2];
      p.hufeisen = w[3];
      p.gerissen = w[4];
      p.sauber = w[5];
      p.wartet = Boolean(w[8]);
      p.fertig = Boolean(w[9]);
      p.tempo = w[11] / 10;
      p.da = true;
    }
    if (live) {
      // Das eigene Stück einmal lesen, falls die Seite neu geladen wurde.
      if (lokal.length) { let erst = true; abmelden.push(live.hoere(`${ctx.runde()}-${ich}`, (text) => { if (!erst) return; erst = false; if (text) { lies(ich, text, true); los = Math.min(los, 1); } gelesen = true; })); }
      [0, 1].filter((f) => !lokal.includes(f)).forEach((f) => abmelden.push(live.hoere(`${ctx.runde()}-${f}`, (text) => { if (text) lies(f, text, false); })));
    }
    function sende(sofort) {
      if (!live || !lokal.length || !gelesen) return;
      const jetzt = performance.now();
      if (!sofort && jetzt - gesendet < 120) return;
      gesendet = jetzt;
      const t = packe(ich);
      if (t !== textAlt) { textAlt = t; live.schreibe(`${ctx.runde()}-${ich}`, t); }
    }

    // --- Rechnen ------------------------------------------------------------------------
    function rechne(dt) {
      if (pause || !gelesen) return;
      if (los > 0) { los -= dt; return; }
      zeit += dt;
      for (const f of [0, 1]) {
        const p = pferde[f];
        const q = pferde[1 - f];
        p.zauber = Math.max(0, (p.zauber || 0) - dt);
        if (!lokal.includes(f)) {
          // Das andere: dorthin, wo es gemeldet wurde, sanft nachgeführt.
          if (!p.da) continue;
          if (!p.wartet && !p.fertig) ziel[f] += p.tempo * dt;
          p.x += (ziel[f] - p.x) * Math.min(1, dt * 6);
          if (p.luft >= 0) { p.luft += dt; const t = p.luft / LUFT; if (t >= 1) { p.luft = -1; p.y = 0; } else p.y = 4 * HOCH * t * (1 - t); }
          continue;
        }
        for (const x of schritt(p, P, dt, offen, q.x - p.x)) {
          if (x.art === "ab") B.klang("wusch");
          else if (x.art === "auf") { B.klang("huf"); funken(p.x, 0.1, ["#e8d3a0", "#d9bf86"], 5, f); } else if (x.art === "riss") { B.klang(x.h.art === "graben" ? "platsch" : "poch"); funken(p.x + 0.4, 0.8, x.h.art === "graben" ? ["#9fd4ff", "#e2f5ff"] : ["#ffffff", "#e5574f"], 14, f); } else if (x.art === "eisen") { B.klang("nimm"); funken(p.x + 0.4, p.y + 1, ["#ffe07a", "#ffffff"], 6, f); } else if (x.art === "ziel") { B.klang("fertig"); funken(p.x, 1.4, ["#ffe07a", "#ff8fb8", "#8fd0ff", "#ffffff"], 40, f); if (!allein && !pferde[1 - f].fertig) ctx.sagen("ritwarte", { eigen: true }); }
          sende(true);
        }
      }
      // Beide sauber über dasselbe Hindernis: ein Regenbogen dazu.
      const beide = pferde[0].sauber & pferde[1].sauber;
      if (beide & ~gemeinsam) {
        const nr = Math.round(Math.log2(beide & ~gemeinsam));
        gemeinsam = beide;
        const s = P.spruenge[nr];
        if (s && Math.abs(pferde[0].x - pferde[1].x) < 4) { B.klang("glitzer"); [0, 1].forEach((f) => funken(pferde[f].x, 1.6, B.REGENBOGEN, 14, f)); }
      }
      zeigen.forEach((z, f) => { const t = String(pferde[f].fehler); if (z.textContent !== t) { z.textContent = t; SZ.kurz(z.parentNode, "ist-nein", 400); } });
      const t = kommt();
      leisten.forEach(({ f, tasten }) => tasten.forEach(({ b, m }) => b.classList.toggle("ist-dran", Boolean(t && t.magie === m && t.x - pferde[f].x < 13))));
      sende(false);
      for (const f of lokal) if (pferde[f].fertig && !gemeldet[f]) { gemeldet[f] = true; sende(true); const p = pferde[f]; ctx.zug(`S${k0.e}-${Math.min(99, p.fehler)}-${Math.min(150, p.hufeisen + 4)}`, f); }
    }

    // --- Zeichnen --------------------------------------------------------------------------
    let kam = 0;
    const boden = (f) => hoch * (f ? 0.855 : 0.635);
    const X = (x) => (x - kam) * T;
    const mass = (f) => (f ? 1 : 0.9);
    function setz(blatt, nr, x, y, gr, dreh = 0) {
      const b = BU.ding(blatt, nr, Math.ceil(gr));
      if (!b) return;
      if (!dreh) { g.drawImage(b, Math.round(x - gr / 2), Math.round(y - gr), Math.round(gr), Math.round(gr)); return; }
      g.save();
      g.translate(x, y - gr / 2);
      g.rotate(dreh);
      g.drawImage(b, -gr / 2, -gr / 2, gr, gr);
      g.restore();
    }
    function malePferd(f, z) {
      const p = pferde[f];
      const y = boden(f);
      const gr = T * 3.1 * mass(f);
      let pose = "steh";
      if (p.zauber > 0) pose = "zauber";
      else if (p.fertig) pose = Math.floor(z * 2) % 2 ? "jubel" : "steh";
      else if (p.luft >= 0) pose = "sprung";
      else if (los <= 0 && !p.wartet && (p.tempo > 0.8)) pose = Math.floor(z * (5 + p.tempo * 0.35)) % 2 ? "trab2" : "trab1";
      const b = bilder[f][pose] || bilder[f].steh;
      const px = X(p.x);
      if (px < -gr || px > breit + gr) {
        // Aus dem Bild: ein Pfeil am Rand zeigt, wo das andere ist.
        return;
      }
      g.fillStyle = "rgba(70,45,20,.22)";
      g.beginPath();
      g.ellipse(px, y, gr * 0.3 * (1 - p.y * 0.12), gr * 0.05, 0, 0, 7);
      g.fill();
      if (!b) return;
      const wippt = p.luft < 0 && p.tempo > 1 && !p.wartet && los <= 0 ? Math.abs(Math.sin(z * 14 + f)) * gr * 0.03 : 0;
      g.save();
      g.translate(px, y - p.y * T * mass(f) - wippt + gr * 0.02);
      if (p.luft >= 0) g.rotate((p.luft / LUFT - 0.5) * 0.4);
      if (p.stolpert > 0) g.rotate(Math.sin(p.stolpert * 22) * 0.09);
      g.drawImage(b, -gr / 2, -gr, gr, gr);
      g.restore();
    }
    function maleTeil(t, f, z) {
      const y = boden(f);
      const m = mass(f);
      if (t.art === "sprung") {
        const x = X(t.x + t.h.breit / 2);
        if (x < -T * 3 || x > breit + T * 3) return;
        const weg = pferde[f].gerissen & (1 << t.nr);
        const gr = T * t.h.gross * m;
        if (weg && t.h.art !== "graben") { g.globalAlpha = 0.9; setz("reiten", t.h.bild, x + T * 0.3, y + gr * 0.34, gr, 0.5); g.globalAlpha = 1; } else setz("reiten", t.h.bild, x, y + gr * 0.17, gr);
      } else if (t.art === "eisen") {
        const i = P.eisen.indexOf(t);
        const x = X(t.x);
        if (pferde[f].geholt & (1 << i) || x < -T || x > breit + T) return;
        setz("sachen", 13, x, y - (t.y - 0.15 + Math.sin(z * 3 + i) * 0.08) * T * m, T * 0.95 * m);
      }
    }
    // Ein Zaubertor geht über beide Bahnen: zwei Säulen, dazwischen ein
    // schimmernder Vorhang mit dem Zeichen der Magie.
    function maleTor(t, z) {
      const x = X(t.x);
      if (x < -T * 4 || x > breit + T * 4) return;
      const auf = offen(t.nr);
      t.auf = (t.auf || 0) + ((auf ? 1 : 0) - (t.auf || 0)) * 0.12;
      const [y0, y1] = [boden(0) - T * 0.4, boden(1) + T * 0.1];
      const h = T * 3.4;
      const farbeT = SZ.FARBEM[t.magie];
      const a = 1 - t.auf;
      if (a > 0.02) {
        g.globalAlpha = a * 0.62;
        const v = g.createLinearGradient(0, y0 - h, 0, y1);
        v.addColorStop(0, farbeT);
        v.addColorStop(1, "#ffffff");
        g.fillStyle = v;
        g.beginPath();
        g.moveTo(x - T * 0.7, y0 - h);
        g.lineTo(x + T * 0.5, y1 - h);
        g.lineTo(x + T * 0.5, y1);
        g.lineTo(x - T * 0.7, y0);
        g.closePath();
        g.fill();
        g.globalAlpha = a;
        g.strokeStyle = "rgba(255,255,255,.85)";
        g.lineWidth = Math.max(2, T * 0.06);
        for (let i = 0; i < 4; i += 1) { const q = ((z * 0.35 + i / 4) % 1); g.beginPath(); g.moveTo(x - T * 0.7 + q * T * 1.2, y0 - h + q * (y1 - y0) + T * 0.2); g.lineTo(x - T * 0.7 + q * T * 1.2, y0 + q * (y1 - y0) - T * 0.1); g.stroke(); }
        g.globalAlpha = 1;
      }
      for (const [sx, sy, m] of [[-0.7, y0, 0.9], [0.5, y1, 1]]) {
        const px = x + sx * T;
        const sh = h * m;
        const v = g.createLinearGradient(px - T * 0.2, 0, px + T * 0.2, 0);
        v.addColorStop(0, "#fff7ff");
        v.addColorStop(1, "#c9b6ea");
        g.fillStyle = v;
        g.strokeStyle = "rgba(80,50,120,.45)";
        g.lineWidth = Math.max(1.5, T * 0.04);
        g.beginPath();
        if (g.roundRect) g.roundRect(px - T * 0.2, sy - sh, T * 0.4, sh, T * 0.12); else g.rect(px - T * 0.2, sy - sh, T * 0.4, sh);
        g.fill();
        g.stroke();
        g.fillStyle = farbeT;
        g.beginPath();
        g.arc(px, sy - sh - T * 0.12, T * 0.26, 0, 7);
        g.fill();
        g.stroke();
      }
      if (a > 0.05) {
        const r = T * (0.95 + Math.sin(z * 4) * 0.06);
        const my = (y0 + y1) / 2 - h * 0.62;
        g.globalAlpha = a;
        g.fillStyle = "rgba(255,255,255,.96)";
        g.strokeStyle = farbeT;
        g.lineWidth = T * 0.12;
        g.beginPath();
        g.arc(x - T * 0.1, my, r, 0, 7);
        g.fill();
        g.stroke();
        setz("magien", t.magie, x - T * 0.1, my + r * 0.82, r * 1.64);
        g.globalAlpha = 1;
      }
    }
    function maleZiel(z) {
      const x = X(P.ziel);
      if (x < -T * 3 || x > breit + T * 3) return;
      const [y0, y1] = [boden(0) - T * 0.3, boden(1) + T * 0.2];
      const n = 10;
      for (let i = 0; i < n; i += 1) for (let j = 0; j < 2; j += 1) { g.fillStyle = (i + j) % 2 ? "#ffffff" : "#4a3f63"; const y = y0 + ((y1 - y0) * i) / n; g.fillRect(x + (j - 1) * T * 0.4 + (i / n) * T * 0.6, y, T * 0.42, (y1 - y0) / n + 1); }
      setz("klein", 10, x - T * 0.5, y0 + T * 0.1, T * 2.6);
      setz("klein", 10, x + T * 0.9, y1 + T * 0.1, T * 2.8);
      void z;
    }
    function zeichne(z) {
      // Der Himmel, die Bäume und Zelte ziehen langsam vorbei, abwechselnd
      // gespiegelt; der Sand läuft mit den Hufen.
      const obenBis = hoch * 0.49;
      g.fillStyle = "#bfe3ee";
      g.fillRect(0, 0, breit, hoch);
      if (hinten) {
        const teil = 0.735;
        const bh = obenBis / 0.98;
        const bw = Math.max(bh / teil * 1.5, 1);
        const ab = (((kam * T * 0.22) % (bw * 2)) + bw * 2) % (bw * 2);
        for (let i = 0, x = -ab; x < breit; x += bw, i += 1) {
          if (x + bw < 0) continue;
          g.save();
          if (i % 2) { g.translate(x + bw, 0); g.scale(-1, 1); } else g.translate(x, 0);
          g.drawImage(hinten, 0, 0, hinten.naturalWidth, hinten.naturalHeight * teil, 0, 0, bw + 1, bh);
          g.restore();
        }
      }
      if (sand) {
        const p = Math.max(160, T * 7);
        const ab = (((kam * T) % p) + p) % p;
        g.save();
        g.beginPath();
        g.rect(0, obenBis, breit, hoch - obenBis);
        g.clip();
        for (let y = obenBis; y < hoch; y += p * 0.62) for (let x = -ab; x < breit; x += p) g.drawImage(sand, x, y, p + 1, p * 0.62 + 1);
        g.restore();
      } else { g.fillStyle = "#e2c48c"; g.fillRect(0, obenBis, breit, hoch - obenBis); }
      const v = g.createLinearGradient(0, obenBis, 0, obenBis + T * 0.7);
      v.addColorStop(0, "rgba(90,110,50,.55)");
      v.addColorStop(1, "rgba(90,110,50,0)");
      g.fillStyle = v;
      g.fillRect(0, obenBis, breit, T * 0.7);
      // Die weisse Linie zwischen den Bahnen.
      const my = (boden(0) + boden(1)) / 2 - T * 0.05;
      g.fillStyle = "rgba(255,255,255,.7)";
      const strich = T * 1.6;
      for (let x = -((((kam * T) % (strich * 2)) + strich * 2) % (strich * 2)); x < breit; x += strich * 2) g.fillRect(x, my, strich, Math.max(3, T * 0.1));
      maleZiel(z);
      const tore = P.teile.filter((t) => t.art === "tor");
      tore.forEach((t) => maleTor(t, z));
      for (const f of [0, 1]) {
        P.teile.forEach((t) => maleTeil(t, f, z));
        malePferd(f, z);
        teilchen.filter((t) => t.bahn === f).forEach((t) => { g.globalAlpha = 1 - t.t / t.d; g.fillStyle = t.f; g.beginPath(); g.arc(X(t.x), boden(f) - t.y * T, t.r * T * (1 + t.t), 0, 7); g.fill(); });
        g.globalAlpha = 1;
      }
      // Das andere ist aus dem Bild: ein Pfeil am Rand.
      if (!allein && ich !== null) {
        const p = pferde[1 - ich];
        const px = X(p.x);
        if (p.da && (px < -T || px > breit + T)) {
          const x = px < 0 ? T * 0.8 : breit - T * 0.8;
          const y = boden(1 - ich) - T * 1.2;
          g.fillStyle = "rgba(255,255,255,.92)";
          g.beginPath();
          g.arc(x, y, T * 0.62, 0, 7);
          g.fill();
          g.fillStyle = "#8d5bea";
          const r = px < 0 ? -1 : 1;
          g.beginPath();
          g.moveTo(x + r * T * 0.3, y);
          g.lineTo(x - r * T * 0.2, y - T * 0.3);
          g.lineTo(x - r * T * 0.2, y + T * 0.3);
          g.fill();
        }
      }
      // Wie weit es noch ist: ein Balken mit beiden Köpfen.
      const bx = breit * 0.3;
      const bb = breit * 0.4;
      const by = hoch - Math.max(9, hoch * 0.022);
      g.fillStyle = "rgba(60,40,90,.28)";
      g.beginPath();
      if (g.roundRect) g.roundRect(bx, by - 4, bb, 8, 4); else g.rect(bx, by - 4, bb, 8);
      g.fill();
      [0, 1].forEach((f) => { g.fillStyle = f ? "#f58233" : "#f2639f"; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(bx + bb * Math.min(1, Math.max(0, pferde[f].x / P.ziel)), by, 9, 0, 7); g.fill(); g.stroke(); });
    }
    // Wohin die Kamera schaut: Das eigene Pferd steht links, davor ist Platz.
    function kamera(dt) {
      const p = allein || ich === null ? (pferde[0].x + pferde[1].x) / 2 : pferde[ich].x;
      // Auf einem flachen Schirm liegen links die Zauberknöpfe: dann weiter rechts.
      const links = allein && breit > hoch * 1.7 ? (breit / T) * 0.36 : Math.min(5.2, (breit / T) * 0.27);
      const soll = p - links;
      kam = dt ? kam + (soll - kam) * Math.min(1, dt * 9) : soll;
    }
    let vorher = 0;
    let rahmen = 0;
    let da = true;
    function bild(jetzt) {
      if (!da) return;
      rahmen = window.requestAnimationFrame(bild);
      const dt = Math.min(0.1, (jetzt - vorher) / 1000 || 0);
      vorher = jetzt;
      if (!wirt.isConnected || document.hidden) return;
      const n = Math.max(1, Math.ceil(dt / 0.02));
      for (let i = 0; i < n; i += 1) rechne(dt / n);
      for (let i = teilchen.length - 1; i >= 0; i -= 1) { const t = teilchen[i]; t.t += dt; t.x += t.vx * dt; t.y += t.vy * dt; t.vy -= 9 * dt; if (t.t > t.d) teilchen.splice(i, 1); }
      kamera(dt);
      zeichne(jetzt / 1000);
    }
    rahmen = window.requestAnimationFrame((t) => { vorher = t; kamera(0); bild(t); });

    return {
      zeichne(k) { k0 = { ...k0, ritt: k.ritt }; [0, 1].forEach((f) => { if (k.ritt[f]) { gemeldet[f] = true; if (!lokal.includes(f)) pferde[f].fertig = true; } }); },
      groesse() {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = wirt.clientWidth;
        const h = wirt.clientHeight;
        if (!w || !h) return;
        breit = c.width = Math.round(w * dpr);
        hoch = c.height = Math.round(h * dpr);
        T = Math.max(breit / 23, Math.min(breit / 12.5, hoch / 11.5));
        kamera(0);
      },
      pause(an) { pause = an; },
      weg() { da = false; window.cancelAnimationFrame(rahmen); window.removeEventListener("keydown", taste); abmelden.forEach((f) => f?.()); },
      fuerPruefung: { P, pferde, springe, zaubere: (f, m) => { const l = leisten.find((x) => x.f === f); const t = l?.tasten.find((x) => x.m === m); if (t) zaubere(f, m, t.b); }, kommt, zeit: () => zeit },
    };
  }

  window.EinhornRitt = Object.assign(ritt, { parcours, schritt, pferd, packePferd, LUFT, HOCH, HINDERNIS });
})();
