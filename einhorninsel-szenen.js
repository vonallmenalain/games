/*
 * Einhorninsel – die Szenen der fünf Kapitel: was man sieht und antippt.
 *
 * Jede Szene bekommt ctx (die Bühne, siehe einhorninsel.js) und den Stand k
 * ihres Kapitels (einhorninsel-logik.js) und gibt zurück:
 *   anfang()    einmal, wenn die Etappe beginnt (die Ansage)
 *   zeichne(k)  nach jedem Zug; k.nr sagt, ob etwas Neues geschah
 *   groesse(w, h), tipp(k) → was Funkel rät, weg(), warten() → Versprechen
 * einSicht: Beide sehen dasselbe – die Szene wird beim Wechsel der Seite
 * (auf einem einzigen Gerät) nicht neu gebaut.
 */
(() => {
  const B = window.EinhornBild;
  const L = window.EinhornLogik;
  const T = window.EinhornTexte;
  if (!B || !L || !T) return;
  const { el } = B;
  const pause = (ms) => new Promise((ok) => window.setTimeout(ok, B.ruhig() ? Math.min(ms, 60) : ms));

  function knopf(klasse, name, beim) {
    const k = el("button", klasse);
    k.type = "button";
    if (name) k.setAttribute("aria-label", name);
    if (beim) k.addEventListener("click", beim);
    return k;
  }
  // Einmal wackeln, hüpfen, aufleuchten: die Klasse kurz setzen.
  function kurz(e, klasse, ms = 700) {
    if (!e) return;
    e.classList.remove(klasse);
    void e.offsetWidth;
    e.classList.add(klasse);
    window.setTimeout(() => e.classList.remove(klasse), ms);
  }
  // Ein paar Funken, die von einem Element wegfliegen.
  function funken(ziel, farbe = "", zahl = 8) {
    if (B.ruhig() || !ziel) return;
    const f = el("span", "ei-funken");
    for (let i = 0; i < zahl; i += 1) {
      const p = el("i");
      const w = (i / zahl) * Math.PI * 2 + Math.random() * 0.5;
      p.style.setProperty("--x", `${Math.cos(w) * (30 + Math.random() * 30)}px`);
      p.style.setProperty("--y", `${Math.sin(w) * (30 + Math.random() * 30)}px`);
      if (farbe) p.style.background = farbe;
      f.append(p);
    }
    ziel.append(f);
    window.setTimeout(() => f.remove(), 900);
  }

  // ==========================================================================
  // Kapitel 1: Das verirrte Fohlen
  // ==========================================================================
  function labyrinth(ctx, k0) {
    const { BREIT, HOCH, lab } = L;
    ctx.hintergrund("b-lichtung", { klasse: "ist-weich", grau: false });
    const tafel = el("div", "ei-lab");
    const boden = el("canvas", "ei-lab-boden");
    const eis = el("canvas", "ei-lab-eis");
    const flaeche = el("div", "ei-lab-flaeche");
    tafel.append(boden, eis, flaeche);
    ctx.feld.append(tafel);
    const zaehler = el("div", "ei-blumenzahl");
    for (let i = 0; i < k0.sterneAlle; i += 1) zaehler.append(B.ding("wald", 7));
    ctx.feld.append(zaehler);

    const felder = k0.felder;
    const xy = (i) => [i % BREIT, Math.floor(i / BREIT)];
    let c = 60;

    // Etwas auf ein Feld stellen; breite in Feldern, unten bündig.
    function stelle(knoten, i, breite, hinauf = 0, dz = 0) {
      const [x, y] = xy(i);
      knoten.style.width = `calc(var(--c) * ${breite})`;
      knoten.style.transform = `translate3d(calc(var(--c) * ${x + 0.5} - 50%), calc(var(--c) * ${y + 1 - hinauf} - 100%), 0)`;
      knoten.style.zIndex = String(10 + y * 10 + dz);
    }
    const dazu = (knoten, i, breite, hinauf, dz) => { knoten.classList.add("ei-lab-ding"); stelle(knoten, i, breite, hinauf, dz); flaeche.append(knoten); return knoten; };

    const streu = (i) => { const w = Math.sin((i + 3) * 12.9898) * 43758.5453; return w - Math.floor(w); };
    const rosen = [];
    const steine = { e: [], b: [] };
    [...felder].forEach((f, i) => {
      const z = streu(i);
      if (f === "#") {
        const art = z < 0.4 ? [0, 1.3] : z < 0.72 ? [1, 1.28] : [3, 1.12];
        const b = B.ding("wald", art[0]);
        const huelle = el("span", "ei-baum");
        huelle.append(b);
        dazu(huelle, i, art[1], 0.02, 1);
      } else if (f === "^") {
        const r = el("span", "ei-rose");
        r.append(B.ding("wald", 2));
        dazu(r, i, 1.22, -0.04, 1);
        rosen.push(r);
      } else if (f === "e" || f === "b") {
        const s = el("span", `ei-stein ist-${f === "e" ? "eis" : "blumen"}`);
        s.append(B.ding("wald", f === "e" ? 5 : 6));
        dazu(s, i, 1.04, 0.02, -4);
        steine[f].push({ s, i });
      }
    });
    // Das Ziel: Lagerfeuer, am Schluss der Stall.
    const daheim = k0.e === 5;
    const ziel = el("span", `ei-ziel${daheim ? " ist-stall" : ""}`);
    ziel.append(el("i", "ei-schein"), B.ding("wald", daheim ? 8 : 11));
    dazu(ziel, k0.ziel, daheim ? 1.7 : 1.15, daheim ? 0.05 : 0.04, -3);

    // Die Felder zum Antippen; wohin das eigene Einhorn jetzt kann,
    // schimmert.
    const punkte = [...felder].map((f, i) => {
      if (f === "#") return null;
      const p = el("span", "ei-lab-punkt");
      const [x, y] = xy(i);
      p.style.left = `calc(var(--c) * ${x})`;
      p.style.top = `calc(var(--c) * ${y})`;
      flaeche.append(p);
      return p;
    });
    const wolken = new Map(k0.wolken.map((i) => { const w = el("span", "ei-wolke"); w.append(B.ding("wald", 9)); return [i, dazu(w, i, 1.45, -0.16, 3)]; }));
    const sterne = new Map(k0.sterne.map((i) => { const s = el("span", "ei-sternblume"); s.append(B.ding("wald", 7)); return [i, dazu(s, i, 0.74, 0.2, 2)]; }));

    const tiere = [0, 1].map((figur) => {
      const huelle = el("span", `ei-lab-tier ist-${figur ? "blumen" : "eis"}`);
      const tier = ctx.einhorn(figur, { pose: "steh", gross: 300 });
      huelle.append(el("i", "ei-ring"), tier.knoten);
      dazu(huelle, k0.ort[figur], 1.5, 0.12, 5 + figur);
      return { huelle, tier, ort: k0.ort[figur], kette: Promise.resolve(), laeuft: 0 };
    });
    let fohlen = null;
    if (k0.fohlen) {
      const huelle = el("span", "ei-lab-tier ist-fohlen");
      huelle.append(B.figur("fohlen"));
      dazu(huelle, k0.fohlen.ort, 1, 0.1, 4);
      fohlen = { huelle, folgt: k0.fohlen.folgt };
    }

    let gesehen = -1;
    let stand = k0;
    let zuletztNein = 0;

    function ordnen() {
      // Stehen beide auf demselben Feld, rückt jede ein wenig zur Seite.
      const eng = tiere[0].ort === tiere[1].ort && !tiere[0].laeuft && !tiere[1].laeuft;
      tiere.forEach((t, f) => { t.huelle.style.setProperty("--seit", eng ? (f ? "22%" : "-22%") : "0%"); });
    }
    function drehen(t, von, nach) {
      const dx = (nach % BREIT) - (von % BREIT);
      if (dx) t.huelle.classList.toggle("ist-links", dx < 0);
    }
    // Eis, Rosen, Steine – so, wie die Einhörner gerade stehen.
    function zauber() {
      const e = lab.eis(stand);
      const b = lab.blumen(stand);
      const war = [eis.classList.contains("ist-da"), tafel.classList.contains("ist-offen")];
      const eisDa = (e && !tiere[0].laeuft) || (war[0] && tiere[1].laeuft > 0);
      const rosenDa = (b && !tiere[1].laeuft) || (war[1] && tiere[0].laeuft > 0);
      if (eisDa && !war[0]) B.klang("eis");
      if (rosenDa && !war[1]) B.klang("blumen");
      eis.classList.toggle("ist-da", eisDa);
      tafel.classList.toggle("ist-offen", rosenDa);
      rosen.forEach((r) => r.classList.toggle("ist-offen", rosenDa));
      steine.e.forEach(({ s, i }) => s.classList.toggle("ist-an", eisDa && stand.ort[0] === i));
      steine.b.forEach(({ s, i }) => s.classList.toggle("ist-an", rosenDa && stand.ort[1] === i));
      tiere.forEach((t, f) => t.huelle.classList.toggle("ist-nass", felder[t.ort] === "~" && !eisDa && !t.laeuft));
      ordnen();
    }
    function sterneZeigen() {
      [...zaehler.children].forEach((s, i) => s.classList.toggle("ist-da", i < stand.gesammelt));
    }
    function pfluecken(i) {
      const s = sterne.get(i);
      if (!s) return;
      sterne.delete(i);
      s.classList.add("ist-weg");
      B.klang("nimm", { hoehe: 1 + (3 - sterne.size) * 0.12 });
      funken(s, "#ffd84d");
      window.setTimeout(() => s.remove(), 600);
      sterneZeigen();
    }
    function wolkenZeigen() {
      for (const [i, w] of [...wolken]) {
        if (stand.wolken.includes(i)) continue;
        wolken.delete(i);
        w.classList.add("ist-weg");
        B.klang("wusch");
        ctx.sagen("k1wolke");
        window.setTimeout(() => w.remove(), 1200);
      }
    }
    function fohlenZeigen() {
      if (!fohlen || !stand.fohlen) return;
      stelle(fohlen.huelle, stand.fohlen.ort, 1, 0.1, 4);
      if (stand.fohlen.folgt !== null && fohlen.folgt === null) {
        kurz(fohlen.huelle, "ist-froh", 1200);
        funken(fohlen.huelle, "#ff8fc4", 10);
        B.klang("richtig");
        ctx.sagen("k1fohlen");
      }
      fohlen.folgt = stand.fohlen.folgt;
    }
    function schimmer() {
      const f = ctx.figur();
      const wege = stand.geschafft || ctx.zuschauer() ? new Map() : lab.wege(stand, f);
      punkte.forEach((p, i) => { if (p) { p.className = `ei-lab-punkt${wege.has(i) && i !== stand.ort[f] ? ` ist-da ist-${f ? "blumen" : "eis"}` : ""}`; } });
      tiere.forEach((t, i) => t.huelle.classList.toggle("ist-meins", !ctx.zuschauer() && i === f));
    }

    async function laufen(w) {
      const t = tiere[w.figur];
      t.laeuft += 1;
      zauber();
      t.tier.trab();
      const takt = Math.min(210, 1700 / w.weg.length);
      t.huelle.style.setProperty("--takt", `${takt}ms`);
      if (fohlen) fohlen.huelle.style.setProperty("--takt", `${takt}ms`);
      for (let i = 0; i < w.weg.length; i += 1) {
        const n = w.weg[i];
        const von = t.ort;
        drehen(t, von, n);
        t.ort = n;
        stelle(t.huelle, n, 1.5, 0.12, 5 + w.figur);
        if (w.fohlen && fohlen) { stelle(fohlen.huelle, von, 1, 0.1, 4); drehen(fohlen, von, n); }
        if (i % 2 === 0) B.klang("huf");
        await pause(takt);
        pfluecken(n);
      }
      t.laeuft -= 1;
      if (!t.laeuft) t.tier.pose("steh");
      zauber();
      wolkenZeigen();
      fohlenZeigen();
      if (stand.geschafft && !tiere[0].laeuft && !tiere[1].laeuft) tiere.forEach((x) => x.tier.pose("jubel"));
    }

    function tippen(i) {
      const f = ctx.figur();
      const andere = 1 - f;
      if (ctx.allein() && stand.ort[andere] === i && !((i === stand.ziel || stand.wolken.some((w) => lab.nahe(i, w) && !lab.nahe(stand.ort[f], w))) && lab.weg(stand, f, i))) { ctx.wechseln(andere); return; }
      if (stand.ort[f] === i) { kurz(tiere[f].huelle, "ist-froh"); B.klang("tipp"); return; }
      if (lab.weg(stand, f, i)) { B.klang("tipp"); kurz(punkte[i], "ist-ziel", 600); ctx.zug(`G${i}`, f); return; }
      B.klang("boing");
      kurz(wolken.get(i) || (punkte[i] ? null : tafel.querySelector(".ei-baum")), "ist-nein", 500);
      if (felder[i] === "~") kurz(eis, "ist-nein", 600);
      if (felder[i] === "^") rosen.forEach((r) => kurz(r, "ist-nein", 500));
      if (Date.now() - zuletztNein > 9000) { zuletztNein = Date.now(); ctx.sage("k1keinweg", { eigen: true }); }
    }
    tafel.addEventListener("click", (e) => {
      if (ctx.zuschauer() || stand.geschafft) return;
      const r = tafel.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / c);
      const y = Math.floor((e.clientY - r.top) / c);
      if (x < 0 || y < 0 || x >= BREIT || y >= HOCH) return;
      tippen(y * BREIT + x);
    });
    // Mit den Pfeiltasten Feld um Feld.
    const taste = (e) => {
      const d = { ArrowUp: -BREIT, ArrowDown: BREIT, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d || ctx.zuschauer() || stand.geschafft) return;
      const von = stand.ort[ctx.figur()];
      if (!lab.nachbarn(von).includes(von + d)) return;
      e.preventDefault();
      if (!e.repeat) tippen(von + d);
    };
    window.addEventListener("keydown", taste);

    // Der Boden wird einmal gemalt: Wiese, Fluss mit Ufer, Weg unter den Rosen.
    let gemalt = "";
    async function malen() {
      const schluessel = `${c}`;
      if (gemalt === schluessel) return;
      gemalt = schluessel;
      const [wiese, wasser, eisBild] = await B.laden(["t-wiese", "t-wasser", "t-eis"]);
      if (gemalt !== schluessel || !wiese || !wasser || !eisBild) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(BREIT * c * dpr);
      const H = Math.round(HOCH * c * dpr);
      const f = c * dpr;
      // Gespiegelt gekachelt: So passen die Ränder aneinander.
      const muster = (g, b, kachel) => {
        const n = Math.max(8, Math.round(f * kachel));
        const q = document.createElement("canvas");
        q.width = n * 2;
        q.height = n * 2;
        const h = q.getContext("2d");
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { h.setTransform(sx, 0, 0, sy, sx < 0 ? n * 2 : 0, sy < 0 ? n * 2 : 0); h.drawImage(b, 0, 0, n, n); }
        return g.createPattern(q, "repeat");
      };
      // Die Form aus einer Art Feld, mit weichen Ecken; am Rand läuft der
      // Fluss über das Bild hinaus.
      const form = (g, zeichen, einzug) => {
        const ist = (x, y) => x >= 0 && y >= 0 && x < BREIT && y < HOCH && zeichen.includes(felder[y * BREIT + x]);
        g.beginPath();
        for (let y = 0; y < HOCH; y += 1) for (let x = 0; x < BREIT; x += 1) {
          if (!ist(x, y)) continue;
          const e = f * einzug;
          const r = Math.max(1, f * 0.3 - e * 0.4);
          const X = x * f;
          const Y = y * f;
          if (g.roundRect) g.roundRect(X + e, Y + e, f - 2 * e, f - 2 * e, r); else g.rect(X + e, Y + e, f - 2 * e, f - 2 * e);
          if (ist(x + 1, y)) g.rect(X + f / 2, Y + e, f, f - 2 * e);
          if (ist(x, y + 1)) g.rect(X + e, Y + f / 2, f - 2 * e, f);
          if (ist(x + 1, y) && ist(x, y + 1) && ist(x + 1, y + 1)) g.rect(X + f / 2, Y + f / 2, f, f);
          if (x === 0) g.rect(X - 4, Y + e, f / 2, f - 2 * e);
          if (x === BREIT - 1) g.rect(X + f / 2, Y + e, f, f - 2 * e);
          if (y === 0) g.rect(X + e, Y - 4, f - 2 * e, f / 2);
          if (y === HOCH - 1) g.rect(X + e, Y + f / 2, f - 2 * e, f);
        }
      };
      const lage = (zeichen, einzug, fuellung) => {
        const o = document.createElement("canvas");
        o.width = W;
        o.height = H;
        const g = o.getContext("2d");
        form(g, zeichen, einzug);
        g.fillStyle = typeof fuellung === "string" ? fuellung : muster(g, ...fuellung);
        g.fill();
        return o;
      };
      boden.width = W;
      boden.height = H;
      const g = boden.getContext("2d");
      g.fillStyle = muster(g, wiese, 4);
      g.fillRect(0, 0, W, H);
      // Ein Hauch Schachbrett, damit man die Felder sieht.
      for (let y = 0; y < HOCH; y += 1) for (let x = 0; x < BREIT; x += 1) { if ((x + y) % 2) { g.fillStyle = "rgba(255,255,220,0.09)"; g.fillRect(x * f, y * f, f, f); } }
      g.save();
      g.shadowColor = "rgba(60,40,20,0.35)";
      g.shadowBlur = f * 0.14;
      g.drawImage(lage("~", -0.03, "#d8bd8a"), 0, 0);
      g.restore();
      g.drawImage(lage("~", 0.05, [wasser, 3]), 0, 0);
      g.globalAlpha = 0.85;
      g.drawImage(lage("^", 0.08, "#cfae77"), 0, 0);
      g.globalAlpha = 1;
      eis.width = W;
      eis.height = H;
      const h = eis.getContext("2d");
      h.drawImage(lage("~", 0.01, "#f4fbff"), 0, 0);
      h.drawImage(lage("~", 0.05, [eisBild, 3]), 0, 0);
    }

    return {
      anfang() { ctx.sagen(`k1s${k0.e}`); },
      zeichne(k) {
        stand = k;
        const neu = k.nr !== gesehen;
        if (neu && gesehen >= 0 && k.nr === gesehen + 1 && k.weg) {
          const t = tiere[k.weg.figur];
          const w = k.weg;
          t.kette = t.kette.then(() => laufen(w));
        } else if (neu) {
          tiere.forEach((t, f) => { t.ort = k.ort[f]; stelle(t.huelle, t.ort, 1.5, 0.12, 5 + f); });
          for (const i of [...sterne.keys()]) if (!k.sterne.includes(i)) { sterne.get(i).remove(); sterne.delete(i); }
          for (const i of [...wolken.keys()]) if (!k.wolken.includes(i)) { wolken.get(i).remove(); wolken.delete(i); }
          if (fohlen) { fohlen.folgt = k.fohlen.folgt; stelle(fohlen.huelle, k.fohlen.ort, 1, 0.1, 4); }
          zauber();
        }
        gesehen = k.nr;
        sterneZeigen();
        schimmer();
      },
      groesse(w, h) {
        c = Math.max(26, Math.floor(Math.min((w - 20) / BREIT, (h - 26) / (HOCH + 0.35))));
        tafel.style.setProperty("--c", `${c}px`);
        malen();
      },
      rolle: () => { schimmer(); return true; },
      warten: () => Promise.all(tiere.map((t) => t.kette)),
      jubelNach: 900,
      tipp(k) {
        const f = ctx.figur();
        if (k.fohlen && k.fohlen.folgt === null && lab.wege(k, f).has(k.fohlen.ort)) return "t1fohlen";
        const nahe = k.wolken.some((w) => lab.nachbarn(w).some((n) => lab.wege(k, f).has(n)));
        if (nahe) return "t1wolke";
        return f ? "t1blumen" : "t1eis";
      },
      weg() { window.removeEventListener("keydown", taste); },
    };
  }

  // ==========================================================================
  // Kapitel 2: Die Klinik im Wald
  // ==========================================================================
  const FORMNAME = ["Punkte", "Sterne", "Herzen", "Streifen", "Blitze", "Ringe"];
  const FARBNAME = ["rot", "blau", "grün", "gelb"];
  // Wo die Flecken auf dem liegenden Einhorn sitzen (Mitte, in Prozent).
  const FLECKEN = [[31, 72], [22, 82], [40, 80], [30, 88], [42, 69], [17, 72], [50, 88], [24, 64], [53, 77]];

  function patient(k) {
    const p = el("div", "ei-patient");
    const tier = B.einhorn({ maehne: k.maehne, pose: "krank", gross: 560 });
    const haut = el("div", "ei-flecken");
    const viele = k.zeichen.length === 1 ? 5 : k.zeichen.length === 2 ? 6 : 9;
    for (let i = 0; i < viele; i += 1) {
      const z = k.zeichen[i % k.zeichen.length];
      const f = B.form(L.FORMEN[z.form], L.FARBEN[z.farbe], "ei-fleck", "rgba(255,255,255,0.9)");
      f.style.left = `${FLECKEN[i][0]}%`;
      f.style.top = `${FLECKEN[i][1]}%`;
      f.style.setProperty("--dreh", `${(i * 37) % 40 - 20}deg`);
      haut.append(f);
    }
    p.append(tier.knoten, haut, el("div", "ei-blasen"));
    let uhr = 0;
    return {
      knoten: p, tier, haut,
      // Die lustigen Folgen: bunt, Schluckauf, schweben, klein, tanzen.
      effekt(nr) {
        window.clearTimeout(uhr);
        p.classList.remove("ist-fx0", "ist-fx1", "ist-fx2", "ist-fx3", "ist-fx4");
        void p.offsetWidth;
        p.classList.add(`ist-fx${nr}`);
        if (nr === 0) tier.aussehen({ maehne: 8 });
        if (nr === 4) tier.pose("trab2");
        const blasen = p.querySelector(".ei-blasen");
        blasen.innerHTML = "";
        if (nr === 1) for (let i = 0; i < 9; i += 1) { const b = el("i"); b.style.setProperty("--x", `${60 + Math.random() * 40}%`); b.style.setProperty("--d", `${i * 220}ms`); b.style.setProperty("--g", `${14 + Math.random() * 26}px`); blasen.append(b); }
        uhr = window.setTimeout(() => {
          p.classList.remove(`ist-fx${nr}`);
          if (nr === 0) tier.aussehen({ maehne: k.maehne });
          if (nr === 4) tier.pose("krank");
        }, 3600);
      },
      gesund() { p.classList.add("ist-gesund"); tier.pose("jubel"); },
    };
  }

  function klinik(ctx, k0) {
    const arzt = ctx.figur() === k0.arzt;
    let gesehen = k0.nr;
    let warBereit = false;
    const wirt = el("div", `ei-klinik ${arzt ? "ist-arzt" : "ist-buch"}`);
    ctx.hintergrund("b-klinik", arzt ? { px: 0.3, py: 0.8 } : { px: 0.9, py: 0.6, klasse: "ist-weich" });
    ctx.feld.append(wirt);
    const krank = patient(k0);
    let halten = null;
    let zeigen = () => {};

    if (arzt) {
      const bett = el("div", "ei-bett");
      bett.append(krank.knoten);
      const kueche = el("div", "ei-kueche");
      const kessel = knopf("ei-kessel", "Im Kessel rühren", () => { if (stand.kessel.length) { B.klang("plopp"); kurz(kessel, "ist-ruehrt", 900); ctx.zug("R"); } else { B.klang("boing"); kurz(regal, "ist-ruf", 900); } });
      const drin = el("span", "ei-kessel-drin");
      kessel.append(B.ding("schloss", 0), drin, el("span", "ei-ruehr"));
      const regal = el("div", `ei-regal ist-${k0.regal.length}`);
      const dinge = k0.regal.map((z) => {
        const b = knopf("ei-zutat", T.satz(`zutat${z}`), () => {
          const da = stand.kessel.includes(z);
          if (!da && stand.kessel.length >= 4) { B.klang("boing"); kurz(kessel, "ist-nein", 500); return; }
          ctx.sage(`zutat${z}`, { eigen: true });
          B.klang(da ? "tipp" : "plopp");
          ctx.zug(`Z${z}`);
        });
        b.dataset.zutat = String(z);
        b.append(B.ding("zutaten", z));
        regal.append(b);
        return { z, b };
      });
      kueche.append(kessel, regal);
      wirt.append(bett, kueche);
      zeigen = (k) => {
        dinge.forEach(({ z, b }) => b.classList.toggle("ist-drin", k.kessel.includes(z)));
        const jetzt = k.kessel.join("-");
        if (drin.dataset.jetzt !== jetzt) {
          drin.dataset.jetzt = jetzt;
          drin.innerHTML = "";
          k.kessel.forEach((z) => drin.append(B.ding("zutaten", z)));
        }
        kessel.classList.toggle("ist-voll", k.kessel.length > 0);
      };
    } else {
      const buch = el("div", "ei-buch");
      const reiter = el("div", "ei-reiter");
      const seiten = el("div", "ei-buch-seiten");
      let offen = 0;
      const tabs = k0.buch.map((b, i) => {
        const t = knopf("ei-tab", FORMNAME[b.form], () => { offen = i; blatt(); B.klang("tipp"); ctx.sage(`form${b.form}`, { eigen: true }); });
        t.dataset.form = String(b.form);
        t.append(B.form(L.FORMEN[b.form], "#6b4a86"));
        reiter.append(t);
        return t;
      });
      const blatt = () => {
        const b = k0.buch[offen];
        tabs.forEach((t, i) => t.classList.toggle("ist-da", i === offen));
        seiten.innerHTML = "";
        b.zutaten.forEach((z, f) => {
          const zeile = knopf("ei-rezept", `${FORMNAME[b.form]} ${FARBNAME[f]}: ${T.satz(`zutat${z}`)}`, () => { kurz(zeile, "ist-froh"); ctx.sage([`farbe${f}`, `zutat${z}`], { eigen: true }); });
          zeile.append(B.form(L.FORMEN[b.form], L.FARBEN[f], "", "rgba(90,60,30,0.35)"), el("span", "ei-rezept-pfeil"), B.ding("zutaten", z));
          seiten.append(zeile);
        });
        kurz(seiten, "ist-neu", 420);
      };
      const papier = el("div", "ei-buch-papier");
      papier.style.backgroundImage = `url("${B.url("buch")}")`;
      papier.append(seiten);
      buch.append(papier, reiter);
      wirt.append(buch);
      blatt();
      // Durch ein Guckloch sieht auch das Buch-Einhorn, was der Trank tut.
      const guckloch = el("div", "ei-guckloch");
      guckloch.append(krank.knoten);
      krank.haut.hidden = true;
      wirt.append(guckloch);
      zeigen = () => {};
      krank.zeigen = () => { kurz(guckloch, "ist-da", 4200); };
    }
    let stand = k0;

    return {
      anfang() {
        const n = k0.zeichen.length;
        const ids = [k0.arzt ? "k2blumen" : "k2eis"];
        if (n > 1 && k0.e !== 3) ids.unshift(n === 2 ? "k2zwei" : "k2drei");
        ctx.sagen(ids);
      },
      zeichne(k) {
        stand = k;
        zeigen(k);
        if (k.nr !== gesehen) {
          gesehen = k.nr;
          const l = k.letztes;
          if (l?.art === "falsch") {
            B.klang("wusch");
            krank.zeigen?.();
            krank.effekt(l.effekt);
            ctx.sagen([`k2fx${l.effekt}`, "k2falsch"]);
          } else if (l?.art === "fehlt") { B.klang("richtig"); ctx.sagen("k2fehlt"); } else if (l?.art === "gut") B.klang("glitzer");
        }
        if (k.bereit && !warBereit) {
          warBereit = true;
          wirt.classList.add("ist-bereit");
          halten = ctx.halten();
          ctx.feld.append(halten.knoten);
          if (!k.geschafft) ctx.sagen(["k2gut", "halten"]);
        }
        halten?.zeichne(k);
        if (k.geschafft && !krank.knoten.classList.contains("ist-gesund")) {
          krank.gesund();
          if (!arzt) wirt.querySelector(".ei-guckloch").classList.add("ist-bleibt");
          B.klang("fertig");
          ctx.sagen("k2gesund");
        }
      },
      jubelNach: 2300,
      tipp: (k) => (k.bereit ? "thalten" : arzt ? "t2arzt" : "t2buch"),
    };
  }

  // ==========================================================================
  // Kapitel 3: Das Tal von Tag und Nacht
  // ==========================================================================
  // Die Dinge im Garten: aus welchem Sammelbild.
  const GARTENDING = [["tal", 0], ["tal", 1], ["tal", 2], ["tal", 3], ["tal", 7], ["wald", 4], ["wald", 1], ["wald", 3]];
  const STERNBILD = [8, 9, 10, 12];

  function tal(ctx, k0) {
    const welt = ctx.figur() === k0.tag ? 0 : 1;
    if (k0.art === "samen") return samen(ctx, k0, welt);
    if (k0.art === "tor") return tor(ctx, k0, welt);
    if (k0.art === "pfad") return pfad(ctx, k0, welt);
    return schluss(ctx, ["b-tag", "b-nacht"], "k3s5", k0.tag);
  }
  const talGrund = (ctx, welt, o = {}) => ctx.hintergrund(welt ? "b-nacht" : "b-tag", { py: 0.85, ...o });

  function samen(ctx, k0, welt) {
    talGrund(ctx, welt);
    const garten = el("div", `ei-garten ist-${k0.plaetze.length} ${welt ? "ist-nacht" : "ist-tag"}`);
    garten.style.setProperty("--wiese", `url("${B.url("t-wiese")}")`);
    ctx.feld.append(garten);
    let gesehen = k0.nr;
    let stand = k0;
    const plaetze = k0.plaetze.map((art, ort) => {
      const p = knopf("ei-platz", T.satz(`ding${art}`), () => {
        if (stand.geschafft || ctx.zuschauer()) return;
        if (welt === 0) {
          if (stand.baum || stand.baeume.includes(ort)) { B.klang("boing"); return; }
          B.klang("plopp");
          ctx.zug(`P${ort}`);
          return;
        }
        if (stand.baum && stand.ziele[stand.runde] === ort) { B.klang("nimm"); ctx.zug(`F${ort}`); return; }
        ctx.sage(`ding${art}`, { eigen: true });
        kurz(p, "ist-froh");
      });
      p.dataset.ort = String(ort);
      const d = B.ding(...GARTENDING[art], "ei-platz-ding");
      const erde = B.ding("tal", 4, "ei-platz-erde");
      const baum = B.ding("tal", 6, "ei-platz-baum");
      const karotte = B.ding("zutaten", 5, "ei-platz-karotte");
      const stern = B.ding("tal", 8, "ei-platz-stern");
      p.append(d, baum, erde, karotte, stern);
      garten.append(p);
      return p;
    });
    return {
      anfang() { ctx.sagen(`k3s${k0.e}`); },
      zeichne(k) {
        stand = k;
        const ziel = k.geschafft ? -1 : k.ziele[k.runde];
        plaetze.forEach((p, ort) => {
          const gewachsen = k.baeume.includes(ort) || (k.baum && ort === ziel);
          p.classList.toggle("ist-baum", gewachsen);
          p.classList.toggle("ist-geerntet", k.baeume.includes(ort));
          p.classList.toggle("ist-stern", welt === 1 && ort === ziel);
          p.classList.toggle("ist-reif", welt === 1 && k.baum && ort === ziel);
        });
        garten.classList.toggle("ist-warten", welt === 0 && k.baum);
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        const l = k.letztes;
        const p = plaetze[l.ort];
        if (l.art === "falsch") { kurz(p, "ist-karotte", 1900); B.klang("boing"); ctx.sagen("k3falsch"); }
        else if (l.art === "baum") { B.klang("zauber"); funken(p, "#8fe06a", 12); ctx.sagen("k3baum"); }
        else if (l.art === "stern") { B.klang("glitzer"); funken(p, "#ffe066", 14); if (!k.geschafft) ctx.sagen(ctx.lob()); }
      },
      tipp: (k) => (welt === 0 ? "t3samentag" : k.baum ? "t3stern" : "t3samennacht"),
    };
  }

  // Eine Reihe zeigen (was die eine sieht) oder die Tasten dazu.
  function reihe(folge, bildVon) {
    const r = el("div", "ei-folge");
    folge.forEach((x) => { const f = el("span", "ei-folge-ding"); f.append(bildVon(x)); r.append(f); });
    return r;
  }

  function tor(ctx, k0, welt) {
    talGrund(ctx, welt);
    const wirt = el("div", `ei-tor ${welt ? "ist-nacht" : "ist-tag"}`);
    const portal = el("div", "ei-portal");
    portal.append(B.ding("schmuck", 5));
    const lichter = el("div", "ei-lichter");
    k0.runden.forEach(() => lichter.append(el("i")));
    portal.append(lichter);
    const unten = el("div", "ei-tor-unten");
    wirt.append(portal, unten);
    ctx.feld.append(wirt);
    let gesehen = k0.nr;
    let runde = -1;
    let zeile = null;
    const bildVon = (art) => (x) => (art === "tiere" ? B.ding("tiere", x) : B.ding("tal", STERNBILD[x]));
    const ding = (r, x) => `${r.art === "tiere" ? "tier" : "stern"}${x}`;
    const seher = (r) => welt === (r.art === "tiere" ? 1 : 0);
    function bauen(k) {
      runde = k.runde;
      unten.innerHTML = "";
      zeile = null;
      const r = k.runden[Math.min(k.runde, k.runden.length - 1)];
      if (k.geschafft) return;
      if (seher(r)) {
        zeile = reihe(r.folge, bildVon(r.art));
        zeile.classList.add(`ist-${r.art}`);
        // Antippen nennt den Namen: So findet man das Wort, das man zuruft.
        [...zeile.children].forEach((e, i) => e.addEventListener("click", () => { B.klang("tipp"); kurz(e, "ist-froh", 400); ctx.sage(ding(r, r.folge[i]), { eigen: true }); }));
        unten.append(zeile);
        return;
      }
      const tasten = el("div", `ei-tasten ist-${r.art}`);
      const zahl = r.art === "tiere" ? 8 : 4;
      for (let x = 0; x < zahl; x += 1) {
        const t = knopf("ei-taste", T.satz(ding(r, x)), () => { B.klang("tipp"); kurz(t, "ist-froh", 400); ctx.zug(`T${x}`); });
        t.dataset.x = String(x);
        t.append(bildVon(r.art)(x));
        tasten.append(t);
      }
      zeile = el("div", "ei-stellen");
      r.folge.forEach(() => zeile.append(el("i")));
      unten.append(zeile, tasten);
    }
    return {
      anfang() { ctx.sagen(`k3s${k0.e}`); },
      zeichne(k) {
        const neu = k.nr !== gesehen;
        if (k.runde !== runde) bauen(k);
        [...lichter.children].forEach((i, n) => i.classList.toggle("ist-an", n < k.runde));
        portal.classList.toggle("ist-offen", k.geschafft);
        if (zeile) [...zeile.children].forEach((e, i) => e.classList.toggle("ist-da", i < k.stelle));
        if (!neu) return;
        gesehen = k.nr;
        const l = k.letztes;
        if (l.art === "falsch") { B.klang("boing"); kurz(zeile, "ist-nein", 600); ctx.sagen("k3reihe"); }
        else if (l.art === "gut") B.klang("nimm", { hoehe: 1 + k.stelle * 0.12 });
        else if (l.art === "runde") { B.klang("glitzer"); funken(portal, "#ffe066", 14); if (!k.geschafft) ctx.sagen("k3wechsel"); }
      },
      tipp: (k) => (seher(k.runden[Math.min(k.runde, k.runden.length - 1)]) ? "t3sehen" : "t3tippen"),
    };
  }

  function pfad(ctx, k0, welt) {
    talGrund(ctx, welt, { klasse: "ist-weich" });
    const wirt = el("div", `ei-pfad ${welt ? "ist-nacht" : "ist-tag"}`);
    const brett = el("div", "ei-pfad-brett");
    brett.style.setProperty("--breit", k0.breit);
    brett.style.setProperty("--hoch", k0.hoch);
    const xy = (i) => [i % k0.breit, Math.floor(i / k0.breit)];
    const setze = (e, i) => { const [x, y] = xy(i); e.style.left = `calc(var(--c) * ${x})`; e.style.top = `calc(var(--c) * ${y})`; return e; };
    let stand = k0;
    let gesehen = k0.nr;
    const gehe = (code) => { if (stand.geschafft || ctx.zuschauer()) return; if (L.pfad.nachbar(stand, code) < 0) { B.klang("boing"); kurz(tier, "ist-nein", 400); return; } B.klang("tipp"); ctx.zug(code); };
    for (let i = 0; i < k0.breit * k0.hoch; i += 1) {
      const f = setze(el("span", "ei-pfad-feld"), i);
      f.style.setProperty("--d", `${(i % 5) * -0.7}s`);
      f.addEventListener("click", () => {
        const d = i - stand.ort;
        const code = welt === 0 ? (d === 1 ? "R" : d === -1 ? "L" : "") : d === k0.breit ? "U" : d === -k0.breit ? "O" : "";
        if (code && L.pfad.nachbar(stand, code) === i) gehe(code);
      });
      brett.append(f);
    }
    const torBild = setze(el("span", "ei-pfad-tor"), k0.tor);
    torBild.append(B.ding("schmuck", 5));
    brett.append(torBild);
    // Nur die Steine und Blumen der eigenen Welt; wogegen das Einhorn
    // schon gelaufen ist, sehen beide.
    const steine = new Map();
    const steinDazu = (s, neu = false) => { if (steine.has(s.ort)) return; const e = setze(el("span", `ei-pfad-stein${neu ? " ist-neu" : ""}`), s.ort); e.append(B.ding("wald", 4)); brett.append(e); steine.set(s.ort, e); };
    k0.steine.filter((s) => s.welt === welt).forEach((s) => steinDazu(s));
    const blumen = k0.blumen.map((b) => { if (b.welt !== welt) return null; const e = setze(el("span", "ei-pfad-blume"), b.ort); e.append(B.ding("wald", 7)); brett.append(e); return e; });
    const tier = setze(el("span", "ei-pfad-tier"), k0.ort);
    const traum = B.einhorn({ maehne: 8, pose: "steh", gross: 260 });
    tier.append(traum.knoten);
    brett.append(tier);
    const korb = el("div", "ei-blumenzahl");
    k0.blumen.forEach(() => korb.append(B.ding("wald", 7)));
    const pfeile = (welt === 0 ? [["L", "Nach links", "links"], ["R", "Nach rechts", "rechts"]] : [["O", "Hinauf", "oben"], ["U", "Hinunter", "unten"]])
      .map(([code, name, wo]) => { const p = knopf(`ei-steuer ist-${wo}`, name, () => gehe(code)); p.dataset.code = code; p.append(el("span", "ei-pfeil")); return p; });
    wirt.append(pfeile[0], brett, pfeile[1]);
    ctx.feld.append(wirt, korb);
    const taste = (e) => {
      const code = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "O", ArrowDown: "U" }[e.key];
      if (!code || e.repeat) return;
      if ((welt === 0) !== (code === "L" || code === "R")) return;
      e.preventDefault();
      gehe(code);
    };
    window.addEventListener("keydown", taste);
    return {
      anfang() { ctx.sagen(`k3s${k0.e}`); },
      zeichne(k) {
        stand = k;
        k.bekannt.forEach((ort) => steinDazu({ ort }, true));
        setze(tier, k.ort);
        blumen.forEach((b, i) => { if (b && k.gepflueckt.includes(i) && !b.classList.contains("ist-weg")) b.classList.add("ist-weg"); });
        [...korb.children].forEach((x, i) => x.classList.toggle("ist-da", i < k.gepflueckt.length));
        torBild.classList.toggle("ist-offen", k.gepflueckt.length === k.blumen.length);
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        const l = k.letztes;
        if (l.code === "L" || l.code === "R") tier.classList.toggle("ist-links", l.code === "L");
        if (l.art === "stein") { B.klang("boing"); kurz(tier, "ist-nein", 500); kurz(steine.get(l.ort), "ist-nein", 500); ctx.sagen("k3stein"); }
        else if (l.art === "blume") { B.klang("glitzer"); funken(tier, "#ffd84d", 12); ctx.sagen("k3blume"); }
        else if (l.art === "zu") { B.klang("tipp"); kurz(torBild, "ist-nein", 500); ctx.sagen("k3zu"); }
        else { B.klang("huf"); traum.pose(k.nr % 2 ? "trab2" : "trab1"); window.setTimeout(() => { if (gesehen === k.nr) traum.pose(k.geschafft ? "jubel" : "steh"); }, 260); }
      },
      groesse(w, h) {
        const hoch = ctx.masse().hochkant;
        wirt.classList.toggle("ist-hoch", hoch);
        const quer = !hoch ? 2 * Math.min(110, Math.max(70, w * 0.1)) + 40 : 20;
        const auf = hoch ? 130 : 24;
        const c = Math.max(30, Math.floor(Math.min((w - quer) / k0.breit, (h - auf) / k0.hoch, 128)));
        wirt.style.setProperty("--c", `${c}px`);
      },
      tipp: () => (welt ? "t3pfadnacht" : "t3pfadtag"),
      weg() { window.removeEventListener("keydown", taste); },
    };
  }

  // Das Ende eines Kapitels: beide halten ihr Horn.
  function schluss(ctx, bilder, ansage, links = 0, mehr = null) {
    const teile = el("div", "ei-zweiteilig");
    (links ? [bilder[1], bilder[0]] : bilder).forEach((b, i) => { if (!b) return; const h = el("div", `ei-haelfte ist-${i}`); h.style.backgroundImage = `url("${B.url(b)}")`; teile.append(h); });
    if (bilder.length > 1) { ctx.hintergrund("", {}); ctx.feld.append(teile); }
    const extra = mehr?.() || null;
    const h = ctx.halten();
    ctx.feld.append(h.knoten);
    return {
      anfang() { ctx.sagen(ansage); },
      zeichne(k) { h.zeichne(k); if (k.geschafft) { teile.classList.add("ist-vereint"); extra?.fertig?.(); } },
      jubelNach: 2300,
      tipp: () => "thalten",
    };
  }

  // ==========================================================================
  // Kapitel 4: Flug über die Wolken
  // ==========================================================================
  function flug(ctx, k0) {
    const { FLUG, FLUG_X, DORF_X, HOEHEN } = L;
    const plan = FLUG[k0.e];
    ctx.hintergrund("", {});
    const wirt = el("div", "ei-flug");
    const bild = el("canvas", "ei-flug-bild");
    const lichter = el("div", "ei-dorfzahl");
    for (let i = 0; i < plan.doerfer; i += 1) { const d = el("span"); d.append(B.ding("luft", 4)); lichter.append(d); }
    const los = knopf("ei-los ei-flug-los", "Los geht's", () => { B.klang("wusch"); ctx.zug("S"); });
    los.append(el("span", "ei-pfeil"));
    wirt.append(bild, lichter, los);
    ctx.feld.append(wirt);
    const g = bild.getContext("2d");
    const uhr = window.LernappEchtzeit.uhrFuer(`einhorn|${ctx.schluessel()}|${ctx.s().takt}|${k0.e}`);
    const FARBE = ["#5cc4ff", "#ff7ac0"];

    let stand = k0;
    let sim = null;
    let vorher = null;
    let simNr = -1;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let vorbei = false;
    let endeGeschickt = 0;
    let gezaehlt = 0;
    let bilder = null;
    let himmel = null;
    const schweif = [[], []];
    const funkenListe = [];

    // --- Der Stand bis zu einem Tick: Schritt für Schritt weiter, nach
    // einem neuen Zug von vorn (der kann ein wenig in der Vergangenheit
    // liegen).
    function rechnen(bis) {
      if (simNr !== stand.nr || !sim || sim.tick > bis) { sim = L.flug.start(stand); sim.i = 0; simNr = stand.nr; vorher = null; }
      const akt = stand.aktionen;
      while (sim.tick < bis && sim.ende === null) {
        while (sim.i < akt.length && akt[sim.i].tick <= sim.tick + 1) { sim.soll[akt[sim.i].figur] = akt[sim.i].h; sim.i += 1; }
        vorher = [...sim.y];
        L.flug.schritt(sim, stand);
      }
      return sim;
    }

    // --- Lenken: Der Finger zeigt die Höhe ------------------------------------
    // Ganz oben ist unter der Sprechblase (groesse rechnet es aus).
    let OBEN = 0.17;
    const UNTEN = 0.88;
    const yVon = (h) => (UNTEN - (h / HOEHEN) * (UNTEN - OBEN)) * H;
    const hVon = (y) => Math.max(0, Math.min(HOEHEN, Math.round(((UNTEN - y / H) / (UNTEN - OBEN)) * HOEHEN)));
    const will = [null, null];
    const gesendet = [null, null];
    const wann = [0, 0];
    function senden(f) {
      if (!stand.los || stand.geschafft || vorbei || will[f] === null || will[f] === gesendet[f]) return;
      const jetzt = performance.now();
      if (jetzt - wann[f] < 210) return;
      wann[f] = jetzt;
      gesendet[f] = will[f];
      ctx.zug(`T${Math.max(uhr.tick(), stand.letzter[f])}_${will[f]}`, f);
    }
    const figurAn = (x) => (ctx.allein() ? (x < bild.clientWidth / 2 ? 0 : 1) : ctx.figur());
    const finger = new Map();
    const zeigen = (e) => { const r = bild.getBoundingClientRect(); const f = finger.get(e.pointerId); if (f === undefined) return; will[f] = hVon(((e.clientY - r.top) / r.height) * H); senden(f); };
    bild.addEventListener("pointerdown", (e) => {
      if (ctx.zuschauer()) return;
      e.preventDefault();
      try { bild.setPointerCapture(e.pointerId); } catch { /* egal */ }
      finger.set(e.pointerId, figurAn(e.clientX - bild.getBoundingClientRect().left));
      zeigen(e);
    });
    bild.addEventListener("pointermove", zeigen);
    for (const art of ["pointerup", "pointercancel"]) bild.addEventListener(art, (e) => finger.delete(e.pointerId));
    const taste = (e) => {
      const wege = ctx.allein() ? { w: [0, 1], s: [0, -1], ArrowUp: [1, 1], ArrowDown: [1, -1] } : { ArrowUp: [ctx.figur(), 1], ArrowDown: [ctx.figur(), -1], w: [ctx.figur(), 1], s: [ctx.figur(), -1] };
      const w = wege[e.key];
      if (!w || ctx.zuschauer()) return;
      e.preventDefault();
      const [f, d] = w;
      const von = will[f] ?? Math.round(sim?.y[f] ?? 4);
      will[f] = Math.max(0, Math.min(HOEHEN, von + d));
      senden(f);
    };
    window.addEventListener("keydown", taste);

    // --- Malen --------------------------------------------------------------------
    async function holen() {
      const [eis, blumen, luft, hintergrund] = await Promise.all([
        B.einhornBild("flug", ctx.aussehen(0).maehne, ctx.aussehen(0).schmuck), B.einhornBild("flug", ctx.aussehen(1).maehne, ctx.aussehen(1).schmuck), B.bild("luft"), B.bild("b-himmel"),
      ]);
      if (!eis || !blumen || !luft || !hintergrund) return;
      bilder = { tiere: [eis, blumen], luft, hintergrund, dunkel: null };
      // Das dunkle Dorf: dasselbe Bild, entfärbt und dunkler.
      const d = document.createElement("canvas");
      d.width = luft.naturalWidth / 3;
      d.height = luft.naturalHeight / 2;
      const q = d.getContext("2d");
      B.dingMalen(q, luft, "luft", 3, 0, 0, d.width, d.height);
      q.globalCompositeOperation = "source-atop";
      q.fillStyle = "rgba(58, 52, 96, 0.62)";
      q.fillRect(0, 0, d.width, d.height);
      bilder.dunkel = d;
      himmelMalen();
    }
    function himmelMalen() {
      if (!bilder || !W) return;
      const b = bilder.hintergrund;
      const f = Math.max(H / b.naturalHeight, W / b.naturalWidth);
      const bw = Math.ceil(b.naturalWidth * f);
      // Als Band ohne Naht: Der rechte Rand blendet in den linken über.
      const bh = Math.ceil(b.naturalHeight * f);
      const y = Math.round((H - bh) / 2);
      const ueber = Math.round(bw * 0.3);
      const rand = document.createElement("canvas");
      rand.width = ueber;
      rand.height = H;
      const r = rand.getContext("2d");
      r.drawImage(b, ueber - bw, y, bw, bh);
      const v = r.createLinearGradient(0, 0, ueber, 0);
      v.addColorStop(0, "#000");
      v.addColorStop(1, "rgba(0, 0, 0, 0)");
      r.globalCompositeOperation = "destination-in";
      r.fillStyle = v;
      r.fillRect(0, 0, ueber, H);
      himmel = document.createElement("canvas");
      himmel.width = bw - ueber;
      himmel.height = H;
      const q = himmel.getContext("2d");
      q.drawImage(b, 0, y, bw, bh);
      q.drawImage(rand, 0, 0);
    }
    const px = (x) => (x / 100) * W;

    function malen(zeit) {
      raf = 0;
      if (!bild.isConnected) return;
      raf = window.requestAnimationFrame(malen);
      if (!W || !bilder || !himmel) return;
      const laeuft = stand.los && uhr.laeuft();
      const tick = laeuft ? uhr.tick() : -1;
      const s = laeuft ? rechnen(stand.ende ?? tick) : L.flug.start(stand);
      const bruch = laeuft && s.ende === null ? uhr.bruch() : 1;
      const strecke = s.strecke - (laeuft ? s.tempo * (1 - bruch) : 0);
      const ys = [0, 1].map((f) => { const v = vorher && laeuft ? vorher[f] : s.y[f]; return v + (s.y[f] - v) * bruch; });
      if (laeuft) { [0, 1].forEach(senden); melden(s); }

      // Himmel
      const versatz = (strecke * W * 0.0016) % himmel.width;
      for (let x = -versatz; x < W; x += himmel.width) g.drawImage(himmel, Math.round(x), 0);

      const gross = Math.min(W * 0.27, H * 0.3);
      // Die Dinge der Strecke
      const dorfGross = Math.min(W * 0.42, H * 0.42);
      for (let i = 0; i < stand.dinge.length; i += 1) {
        const t = stand.dinge[i];
        const x = t.d - strecke;
        if (x < -45 || x > 145) continue;
        const X = px(x);
        const Y = yVon(t.h);
        if (t.art === "dorf") {
          const hell = s.hell.includes(i);
          const weg = hell || s.verpasst.includes(i);
          if (!weg && x > DORF_X) {
            // Der goldene Pfad zeigt, auf welcher Höhe das Dorf liegt.
            const v = g.createLinearGradient(px(DORF_X - 8), 0, X, 0);
            v.addColorStop(0, "rgba(255, 232, 140, 0)");
            v.addColorStop(1, "rgba(255, 232, 140, 0.34)");
            g.fillStyle = v;
            for (const dick of [2.4, 1.6, 0.8]) { const b = (yVon(0) - yVon(1)) * dick; g.fillRect(px(DORF_X - 8), Y - b / 2, X - px(DORF_X - 8), b); }
          }
          if (hell) {
            const v = g.createRadialGradient(X, Y, 0, X, Y, dorfGross * 0.75);
            v.addColorStop(0, "rgba(255, 232, 140, 0.85)");
            v.addColorStop(1, "rgba(255, 232, 140, 0)");
            g.fillStyle = v;
            g.fillRect(X - dorfGross, Y - dorfGross, dorfGross * 2, dorfGross * 2);
            B.dingMalen(g, bilder.luft, "luft", 4, X - dorfGross / 2, Y - dorfGross / 2, dorfGross, dorfGross);
          } else g.drawImage(bilder.dunkel, X - dorfGross / 2, Y - dorfGross / 2, dorfGross, dorfGross);
        } else if (t.art === "ring") {
          if (s.ringe.includes(i)) continue;
          const r = gross * 0.2;
          g.lineWidth = r * 0.42;
          g.strokeStyle = "rgba(255, 255, 255, 0.85)";
          g.beginPath();
          g.ellipse(X, Y, r * 0.72, r, 0, 0, Math.PI * 2);
          g.stroke();
          g.lineWidth = r * 0.26;
          g.strokeStyle = FARBE[t.fuer];
          g.stroke();
        } else if (t.art === "wolke") {
          // Im Nebel sieht man nur, was auf die andere zufliegt.
          if (plan.nebel && !ctx.allein() && !ctx.zuschauer() && t.fuer === ctx.figur()) continue;
          const b = gross * 0.72;
          const v = g.createRadialGradient(X, Y, b * 0.1, X, Y, b * 0.75);
          v.addColorStop(0, `${FARBE[t.fuer]}cc`);
          v.addColorStop(1, `${FARBE[t.fuer]}00`);
          g.fillStyle = v;
          g.fillRect(X - b, Y - b, b * 2, b * 2);
          B.dingMalen(g, bilder.luft, "luft", 2, X - b / 2, Y - b / 2 + Math.sin(zeit / 260 + i) * 3, b, b);
        }
      }

      // Die Kutsche und die Zügel
      const mitteY = (yVon(ys[0]) + yVon(ys[1])) / 2;
      const kb = gross * 1.02;
      const kx = Math.max(kb * 0.44, px(FLUG_X[0]) - gross * 1.35);
      const wipp = Math.sin(zeit / 420) * 4 * dpr;
      g.strokeStyle = "rgba(255, 214, 110, 0.95)";
      g.lineWidth = Math.max(1.5, 2.2 * dpr);
      const orte = [0, 1].map((f) => ({ x: px(FLUG_X[f]), y: yVon(ys[f]) + Math.sin(zeit / 300 + f * 2) * 3 * dpr }));
      for (const f of [0, 1]) {
        g.beginPath();
        g.moveTo(kx + kb * 0.42, mitteY + wipp + kb * 0.06);
        g.quadraticCurveTo((kx + orte[f].x) / 2, (mitteY + orte[f].y) / 2 + gross * 0.24, orte[f].x - gross * 0.05, orte[f].y + gross * 0.1);
        g.stroke();
      }
      B.dingMalen(g, bilder.luft, "luft", 0, kx - kb / 2, mitteY - kb * 0.55 + wipp, kb, kb);

      // Die Einhörner: das vordere zuletzt, das eigene mit einem Schein
      for (const f of [0, 1]) {
        const o = orte[f];
        const spur = schweif[f];
        spur.unshift(o.y);
        if (spur.length > 26) spur.pop();
        g.save();
        g.lineCap = "round";
        for (let n = 1; n < spur.length; n += 2) {
          g.globalAlpha = 0.34 * (1 - n / spur.length);
          g.strokeStyle = FARBE[f];
          g.lineWidth = gross * 0.09 * (1 - n / spur.length);
          g.beginPath();
          g.moveTo(o.x - gross * 0.36 - (n - 1) * W * 0.006, spur[n - 1] + gross * 0.02);
          g.lineTo(o.x - gross * 0.36 - (n + 1) * W * 0.006, spur[Math.min(spur.length - 1, n + 1)] + gross * 0.02);
          g.stroke();
        }
        g.restore();
        const benommen = laeuft && s.benommen[f] > 0;
        g.save();
        g.translate(o.x, o.y);
        const neig = laeuft ? Math.max(-0.32, Math.min(0.32, (ys[f] - s.soll[f]) * 0.09)) : 0;
        g.rotate(benommen ? Math.sin(zeit / 45) * 0.28 : neig);
        g.drawImage(bilder.tiere[f], -gross / 2, -gross * 0.6, gross, gross);
        g.restore();
        if (!ctx.zuschauer() && (ctx.allein() || f === ctx.figur()) && (!laeuft || tick < 40)) {
          // Am Anfang: ein Pfeil auf das eigene Einhorn.
          const h = Math.sin(zeit / 180) * 6 * dpr;
          g.fillStyle = FARBE[f];
          g.strokeStyle = "#fff";
          g.lineWidth = 3 * dpr;
          g.beginPath();
          g.moveTo(o.x + gross * 0.1, o.y - gross * 0.66 + h);
          g.lineTo(o.x + gross * 0.1 - 13 * dpr, o.y - gross * 0.66 - 20 * dpr + h);
          g.lineTo(o.x + gross * 0.1 + 13 * dpr, o.y - gross * 0.66 - 20 * dpr + h);
          g.closePath();
          g.stroke();
          g.fill();
        }
        if (benommen) { g.fillStyle = "#ffe066"; for (let n = 0; n < 3; n += 1) { const w = zeit / 160 + (n * Math.PI * 2) / 3; g.beginPath(); g.arc(o.x + gross * 0.24 + Math.cos(w) * gross * 0.22, o.y - gross * 0.42 + Math.sin(w) * gross * 0.07, 4 * dpr, 0, 7); g.fill(); } }
      }
      // Funken
      for (let i = funkenListe.length - 1; i >= 0; i -= 1) {
        const f = funkenListe[i];
        const a = (zeit - f.t) / 900;
        if (a >= 1) { funkenListe.splice(i, 1); continue; }
        g.globalAlpha = 1 - a;
        g.fillStyle = f.farbe;
        g.beginPath();
        g.arc(f.x + f.vx * a, f.y + f.vy * a + a * a * 60 * dpr, 5 * dpr * (1 - a * 0.6), 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      if (plan.nebel) {
        const v = g.createLinearGradient(0, 0, 0, H);
        v.addColorStop(0, "rgba(226, 230, 246, 0.16)");
        v.addColorStop(0.5, "rgba(226, 230, 246, 0.4)");
        v.addColorStop(1, "rgba(226, 230, 246, 0.2)");
        g.fillStyle = v;
        g.fillRect(0, 0, W, H);
      }
      if (ctx.allein() && !laeuft) { g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(W / 2 - dpr, H * 0.2, 2 * dpr, H * 0.6); }
    }
    function spruehen(x, y, farbe, zahl) {
      if (B.ruhig()) return;
      for (let i = 0; i < zahl; i += 1) { const w = Math.random() * 6.28; const v = (40 + Math.random() * 90) * dpr; funkenListe.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, farbe, t: performance.now() }); }
    }

    // Was gerade geschah – einmal klingen und sagen.
    let zuletzt = "";
    let ersteWarnung = false;
    function melden(s) {
      const z = s.zuletzt;
      const schluessel = z ? `${z.art}${z.i}` : "";
      if (schluessel && schluessel !== zuletzt && uhr.tick() - z.tick < 12) {
        const t = stand.dinge[z.i];
        const x = px(t.d - s.strecke);
        if (z.art === "ring") { B.klang("nimm", { hoehe: t.fuer ? 1.15 : 1 }); spruehen(x, yVon(t.h), FARBE[t.fuer], 8); }
        if (z.art === "wolke") { B.klang("donner"); window.LernappKids?.vibrate?.(40); if (!ersteWarnung) { ersteWarnung = true; ctx.sagen("k4blitz"); } }
        if (z.art === "dorf") { B.klang("glitzer"); spruehen(x, yVon(t.h), "#ffe066", 26); if (s.ende === null) ctx.sagen(s.hell.length === 1 ? "k4dorf" : "k4dorf2"); }
        if (z.art === "verpasst") { B.klang("tipp"); ctx.sagen("k4verpasst"); }
      }
      zuletzt = schluessel;
      if (s.hell.length !== gezaehlt) { gezaehlt = s.hell.length; [...lichter.children].forEach((d, i) => d.classList.toggle("ist-hell", i < gezaehlt)); }
      if (s.ende !== null && !stand.geschafft && !ctx.zuschauer() && performance.now() - endeGeschickt > 900) { endeGeschickt = performance.now(); ctx.zug(`E${s.ende}`); }
    }

    holen();
    return {
      anfang() { ctx.sagen(`k4s${k0.e}`); },
      zeichne(k) {
        stand = k;
        los.hidden = k.los || ctx.zuschauer();
        if (k.los) uhr.stellen(Math.max(...k.letzter));
        if (k.geschafft) [...lichter.children].forEach((d) => d.classList.add("ist-hell"));
        if (!raf) raf = window.requestAnimationFrame(malen);
      },
      groesse(w, h) {
        dpr = Math.min(w * h > 700000 ? 1.5 : 2, window.devicePixelRatio || 1);
        W = Math.round(w * dpr);
        H = Math.round(h * dpr);
        bild.width = W;
        bild.height = H;
        OBEN = Math.min(0.4, ((ctx.masse().hochkant ? 150 : h < 480 ? 54 : 82) + Math.min(w * 0.27, h * 0.3) * 0.42) / h);
        himmelMalen();
      },
      rolle: () => true,
      jubelNach: 1900,
      tipp: () => (plan.nebel ? "t4nebel" : "t4"),
      weg() { vorbei = true; window.cancelAnimationFrame(raf); window.removeEventListener("keydown", taste); },
      // Für die Prüfung im Browser.
      stand: () => ({ tick: uhr.tick(), sim }),
    };
  }

  // ==========================================================================
  // Kapitel 5: Das Schattenschloss
  // ==========================================================================
  const HEBELFARBE = ["rot", "blau", "gruen", "gelb"];
  const MALFARBE = ["rot", "gelb", "blau"];
  const SCHLOSSFORM = ["herz", "stern", "mond", "klee"];
  const HIMMELSTERN = [8, 9, 10];     // gelb, blau, rosa

  function schloss(ctx, k0) {
    if (k0.art === "farben") return farben(ctx, k0);
    if (k0.art === "schluss") {
      ctx.hintergrund("b-saal", { py: 0.7 });
      return schluss(ctx, ["b-saal"], "k5s5", 0, () => {
        const g = el("div", "ei-graumel");
        const grau = B.figur("graumel");
        const bunt = B.figur("graumelbunt", "ist-bunt");
        bunt.style.opacity = "0.55";
        g.append(grau, bunt);
        ctx.feld.append(g);
        return { fertig() { g.classList.add("ist-froh"); bunt.style.opacity = "1"; grau.style.opacity = "0"; } };
      });
    }
    ctx.hintergrund(`b-turm${ctx.figur()}`, { py: 0.7 });
    const bau = { laternen, post, zahlen, fenster }[k0.art];
    return bau(ctx, k0);
  }
  const istSeher = (ctx, k, runde = k.runde) => ctx.figur() === (k.sieht + runde) % 2;

  function laternen(ctx, k0) {
    const wirt = el("div", "ei-turm");
    ctx.feld.append(wirt);
    let runde = -1;
    let gesehen = k0.nr;
    let zeile = null;
    function bauen(k) {
      runde = k.runde;
      wirt.innerHTML = "";
      const folge = k.folgen[Math.min(k.runde, k.folgen.length - 1)];
      const tuer = el("div", `ei-tuer${k.geschafft ? " ist-offen" : ""}`);
      tuer.append(B.ding("schloss", 10));
      const l = el("div", "ei-lichter");
      k.folgen.forEach((_, i) => { const x = el("i", i < k.runde ? "ist-an" : ""); l.append(x); });
      tuer.append(l);
      if (istSeher(ctx, k, Math.min(k.runde, k.folgen.length - 1))) {
        zeile = el("div", "ei-laternen");
        folge.forEach((x) => { const h = el("span", `ei-laterne ist-${HEBELFARBE[x]}`); h.append(el("b"), B.ding("dinge", 4 + x)); zeile.append(h); });
        wirt.append(zeile, tuer);
      } else {
        zeile = el("div", "ei-stellen");
        folge.forEach(() => zeile.append(el("i")));
        const hebel = el("div", "ei-hebel-reihe");
        HEBELFARBE.forEach((farbe, x) => {
          const h = knopf(`ei-hebel ist-${farbe}`, `Hebel ${farbe}`, () => { if (k.geschafft) return; kurz(h, "ist-zieht", 420); B.klang("tipp"); ctx.zug(`T${x}`); });
          h.dataset.x = String(x);
          h.append(B.ding("schloss", 9), el("b"));
          hebel.append(h);
        });
        wirt.append(tuer, zeile, hebel);
      }
    }
    return {
      anfang() { ctx.sagen("k5s0"); },
      zeichne(k) {
        const neu = k.nr !== gesehen;
        if (k.runde !== runde) bauen(k);
        if (zeile && !k.geschafft) [...zeile.children].forEach((e, i) => e.classList.toggle("ist-da", i < k.stelle));
        if (!neu) return;
        gesehen = k.nr;
        const l = k.letztes;
        if (l.art === "falsch") { B.klang("boing"); kurz(zeile, "ist-nein", 600); ctx.sagen("k5hebel"); }
        else if (l.art === "gut") B.klang("nimm", { hoehe: 1 + k.stelle * 0.12 });
        else { B.klang("zauber"); funken(wirt.querySelector(".ei-tuer"), "#ffe066", 14); ctx.sagen(k.geschafft ? "k5tuer" : ["lob0", "tauschen"]); }
      },
      tipp: (k) => (istSeher(ctx, k) ? "t5sehen" : "t5hebel"),
    };
  }

  function post(ctx, k0) {
    const empfaengt = ctx.figur() === k0.sieht;
    const wirt = el("div", `ei-post ${empfaengt ? "ist-truhe" : "ist-lager"}`);
    const spiegel = knopf("ei-spiegel", "Der Zauberspiegel", () => { if (empfaengt && stand.spiegel !== null) { B.klang("wusch"); ctx.zug("N"); } else B.klang("tipp"); });
    const imSpiegel = el("span", "ei-im-spiegel");
    spiegel.append(B.ding("schloss", 4), imSpiegel);
    const seite = el("div", "ei-post-seite");
    wirt.append(empfaengt ? seite : spiegel, empfaengt ? spiegel : seite);
    ctx.feld.append(wirt);
    let stand = k0;
    let gebaut = "";
    let gesehen = k0.nr;
    const sache = (k, x) => (k.runde === 0 ? B.ding("dinge", x) : B.ding("zutaten", x));
    function bauen(k) {
      seite.innerHTML = "";
      if (empfaengt) {
        const truhe = el("div", "ei-truhe");
        if (k.runde === 0) {
          truhe.append(B.ding("schloss", 1));
          const s = el("span", "ei-truhenschloss");
          s.append(B.form(SCHLOSSFORM[k.schloss], "#4a2f12"));
          truhe.append(s);
        } else {
          truhe.classList.add("ist-offen");
          truhe.append(B.ding("schloss", 2), B.ding("schloss", k.geschafft ? 6 : 5, "ei-katze"));
          if (!k.geschafft) { const t = el("span", "ei-traum"); t.append(B.ding("zutaten", k.wuensche[k.runde - 1])); truhe.append(t); }
        }
        seite.append(truhe);
      } else {
        const lager = el("div", `ei-lager ${k.runde === 0 ? "ist-schluessel" : "ist-vorrat"}`);
        (k.runde === 0 ? [0, 1, 2, 3] : k.regal).forEach((x) => {
          const name = k.runde === 0 ? `Schlüssel mit ${["Herz", "Stern", "Mond", "Kleeblatt"][x]}` : T.satz(`zutat${x}`);
          const b = knopf("ei-zutat", name, () => {
            if (stand.spiegel !== null || stand.geschafft) { B.klang("boing"); kurz(spiegel, "ist-nein", 500); return; }
            B.klang("wusch");
            if (stand.runde > 0) ctx.sage(`zutat${x}`, { eigen: true });
            ctx.zug(`G${x}`);
          });
          b.dataset.x = String(x);
          b.append(k.runde === 0 ? B.ding("dinge", x) : B.ding("zutaten", x));
          lager.append(b);
        });
        seite.append(lager);
      }
    }
    return {
      anfang() { ctx.sagen("k5s1"); },
      zeichne(k) {
        stand = k;
        const lage = empfaengt ? `${k.runde}` : `${k.runde === 0}`;
        if (lage !== gebaut) { gebaut = lage; bauen(k); }
        imSpiegel.innerHTML = "";
        if (k.spiegel !== null) imSpiegel.append(sache(k, k.spiegel));
        spiegel.classList.toggle("ist-voll", k.spiegel !== null);
        spiegel.classList.toggle("ist-ruf", empfaengt && k.spiegel !== null);
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        const l = k.letztes;
        if (l.art === "schickt") { B.klang("zauber"); if (empfaengt) funken(spiegel, "#a5e4ff", 12); }
        else if (l.art === "falsch") { B.klang("boing"); kurz(seite, "ist-nein", 600); ctx.sagen(k.runde === 0 ? "k5passtnicht" : "k5katzenein"); }
        else if (l.art === "auf") { B.klang("fertig"); funken(seite, "#ffe066", 14); ctx.sagen("k5katze"); }
        else if (l.art === "schmatz") { B.klang("glitzer"); funken(seite, "#ff8fc4", 10); ctx.sagen("k5schmatz"); }
      },
      tipp(k) {
        if (empfaengt) return k.spiegel !== null ? "t5spiegel" : k.runde === 0 ? "t5schloss" : "t5katze";
        return k.runde === 0 ? "t5schluessel" : "t5vorrat";
      },
    };
  }

  function zahlen(ctx, k0) {
    const seher = istSeher(ctx, k0);
    const wirt = el("div", "ei-turm ei-zahlen");
    ctx.feld.append(wirt);
    let gesehen = k0.nr;
    let stand = k0;
    let raeder = [];
    let tuer = null;
    if (seher) {
      const himmel = el("div", "ei-himmelfenster");
      // Die Sterne verteilt, jede Farbe gemischt – immer gleich für dieselbe
      // Saat, und nie aufeinander.
      const plaetze = [];
      for (let y = 0; y < 4; y += 1) for (let x = 0; x < 5; x += 1) plaetze.push([x, y]);
      const rnd = L.zufall(k0.himmel[0] * 101 + k0.himmel[1] * 17 + k0.himmel[2] * 5 + 7);
      const misch = L.mischen(plaetze, rnd);
      k0.himmel.forEach((n, farbe) => { for (let i = 0; i < n; i += 1) { const [x, y] = misch.pop(); const s = B.ding("tal", HIMMELSTERN[farbe], "ei-himmelstern"); s.style.left = `${50 + (x - 2) * (y ? 20 : 16) + (rnd() - 0.5) * 6}%`; s.style.top = `${15 + y * 23.5 + (rnd() - 0.5) * 6}%`; s.style.setProperty("--d", `${rnd() * -3}s`); himmel.append(s); } });
      wirt.append(himmel);
    } else {
      tuer = knopf("ei-tuer ist-knopf", "Die Tür öffnen", () => { if (stand.geschafft) return; if (stand.raeder.includes(0)) { B.klang("boing"); raeder.forEach((r) => kurz(r.k, "ist-nein", 500)); return; } B.klang("tipp"); ctx.zug("O"); });
      tuer.append(B.ding("schloss", 10));
      const reiheR = el("div", "ei-raeder");
      raeder = [0, 1, 2].map((i) => {
        const r = el("div", "ei-rad");
        const dreh = (d) => { if (stand.geschafft) return; const v = stand.raeder[i]; const n = v === 0 ? 1 : ((v - 1 + d + 5) % 5) + 1; B.klang("tipp"); ctx.zug(`D${i}${n}`); };
        const auf = knopf("ei-rad-pfeil ist-oben", "Eins mehr", () => dreh(1));
        auf.append(el("span", "ei-pfeil"));
        const ab = knopf("ei-rad-pfeil ist-unten", "Eins weniger", () => dreh(-1));
        ab.append(el("span", "ei-pfeil"));
        const zahl = knopf("ei-rad-zahl", "Das Rad drehen", () => dreh(1));
        r.append(B.ding("tal", HIMMELSTERN[i], "ei-rad-stern"), auf, zahl, ab);
        r.dataset.rad = String(i);
        reiheR.append(r);
        return { k: r, zahl };
      });
      wirt.append(reiheR, tuer);
    }
    return {
      anfang() { ctx.sagen("k5s2"); },
      zeichne(k) {
        stand = k;
        raeder.forEach((r, i) => {
          const n = k.raeder[i];
          if (r.zahl.dataset.n === String(n)) return;
          r.zahl.dataset.n = String(n);
          r.zahl.innerHTML = "";
          r.zahl.append(el("b", "", n ? String(n) : "?"));
          const p = el("span", "ei-rad-punkte");
          for (let j = 0; j < n; j += 1) p.append(el("i"));
          r.zahl.append(p);
        });
        tuer?.classList.toggle("ist-bereit", !k.raeder.includes(0) && !k.geschafft);
        tuer?.classList.toggle("ist-offen", k.geschafft);
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        if (k.letztes.art === "falsch") { B.klang("boing"); raeder.forEach((r) => kurz(r.k, "ist-nein", 500)); ctx.sagen("k5zahlfalsch"); }
        else if (k.letztes.art === "auf") { B.klang("fertig"); ctx.sagen("k5tuer"); }
      },
      tipp: () => (seher ? "t5zaehlen" : "t5raeder"),
    };
  }

  // Eine Scheibe des bunten Fensters: farbiges Glas mit einer Form darin.
  function scheibe(teil) {
    const s = el("span", "ei-scheibe");
    s.style.setProperty("--glas", B.FARBWERT[L.FARBEN[teil.farbe]]);
    s.append(B.form(L.FORMEN[teil.form], "#fffdf2", "", "rgba(60,30,60,0.55)"));
    return s;
  }
  function fenster(ctx, k0) {
    const wirt = el("div", "ei-turm ei-fensterbau");
    ctx.feld.append(wirt);
    let runde = -1;
    let gesehen = k0.nr;
    let stand = k0;
    let gewaehlt = -1;
    let plaetze = [];
    let teile = [];
    function bauen(k) {
      runde = k.runde;
      gewaehlt = -1;
      wirt.innerHTML = "";
      const r = Math.min(k.runde, k.bilder.length - 1);
      const b = k.bilder[r];
      const rahmen = el("div", `ei-buntfenster ist-${b.n}`);
      plaetze = [];
      teile = [];
      const seher = istSeher(ctx, k, r);
      for (let i = 0; i < b.n; i += 1) {
        if (seher || k.geschafft) { const p = el("span", "ei-fensterplatz"); p.append(scheibe(b.teile[b.muster[i]])); rahmen.append(p); continue; }
        const p = knopf("ei-fensterplatz", `Platz ${i + 1}`, () => legen(i));
        p.dataset.ort = String(i);
        rahmen.append(p);
        plaetze.push(p);
      }
      wirt.append(rahmen);
      if (seher || k.geschafft) return;
      const kiste = el("div", "ei-scherben");
      b.teile.forEach((t, i) => {
        const s = knopf("ei-scherbe", `${FORMNAME[t.form]} ${FARBNAME[t.farbe]}`, () => { gewaehlt = gewaehlt === i ? -1 : i; B.klang("tipp"); zeigen(); });
        s.dataset.teil = String(i);
        s.append(scheibe(t));
        kiste.append(s);
        teile.push(s);
      });
      wirt.append(kiste);
    }
    function legen(ort) {
      if (stand.geschafft) return;
      if (gewaehlt < 0) { B.klang("boing"); teile.forEach((t) => kurz(t, "ist-ruf", 700)); return; }
      const t = gewaehlt;
      gewaehlt = -1;
      B.klang("plopp");
      ctx.zug(`F${t}_${ort}`);
      zeigen();
    }
    function zeigen() {
      const b = stand.bilder[Math.min(stand.runde, stand.bilder.length - 1)];
      plaetze.forEach((p, i) => {
        const x = stand.gelegt[i];
        if (p.dataset.teil !== String(x)) { p.dataset.teil = String(x); p.innerHTML = ""; if (x >= 0) p.append(scheibe(b.teile[x])); }
        p.classList.toggle("ist-frei", gewaehlt >= 0 && x < 0);
      });
      teile.forEach((t, i) => { t.classList.toggle("ist-gewaehlt", i === gewaehlt); t.classList.toggle("ist-weg", stand.gelegt.includes(i)); });
    }
    return {
      anfang() { ctx.sagen("k5s3"); },
      zeichne(k) {
        stand = k;
        if (k.runde !== runde) bauen(k);
        zeigen();
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        const l = k.letztes;
        if (l.art === "falsch") { B.klang("boing"); (l.orte || []).forEach((i) => kurz(plaetze[i], "ist-nein", 700)); ctx.sagen("k5fensterfalsch"); }
        else if (l.art === "ganz") { B.klang("fertig"); funken(wirt, "#ffe066", 16); ctx.sagen(k.geschafft ? "k5fensterganz" : ["k5fensterganz", "tauschen"]); }
      },
      tipp: (k) => (istSeher(ctx, k, Math.min(k.runde, 1)) ? "t5fenster" : "t5teile"),
    };
  }

  function farben(ctx, k0) {
    ctx.hintergrund("b-saal", { py: 0.7 });
    const wirt = el("div", "ei-saal");
    const g = el("div", "ei-graumel");
    const grau = B.figur("graumel");
    const bunt = B.figur("graumelbunt", "ist-bunt");
    const wunsch = el("div", "ei-wunsch");
    g.append(grau, bunt, wunsch);
    const mischen = el("div", "ei-mischen");
    const toepfe = [0, 1].map((f) => { const t = el("span", `ei-topf ist-${f ? "blumen" : "eis"}`); mischen.append(t); return t; });
    const mitte = el("span", "ei-topf ei-mitte");
    mischen.insertBefore(mitte, toepfe[1]);
    const wahl = el("div", "ei-farbwahl");
    MALFARBE.forEach((farbe, i) => {
      const b = knopf(`ei-farbtropfen ist-${farbe}`, farbe, () => { if (stand.geschafft) return; B.klang("plopp"); kurz(b, "ist-froh", 400); ctx.sage(["farbe0", "farbe3", "farbe1"][i], { eigen: true }); ctx.zug(`M${i}`); });
      b.dataset.x = String(i);
      b.append(tropfen(B.FARBWERT[farbe]));
      wahl.append(b);
    });
    wirt.append(g, mischen, wahl);
    ctx.feld.append(wirt);
    let gesehen = k0.nr;
    let stand = k0;
    let gewuenscht = -1;
    let ruhe = 0;
    function wuenschen(k, mitStimme) {
      if (k.geschafft) { wunsch.classList.remove("ist-da"); return; }
      gewuenscht = k.runde;
      const farbe = L.MISCHUNG[k.wuensche[k.runde]];
      wunsch.innerHTML = "";
      wunsch.append(tropfen(B.FARBWERT[farbe]));
      wunsch.classList.add("ist-da");
      if (mitStimme) ctx.sagen(`k5${farbe}`, { hinten: true });
    }
    return {
      anfang() { const farbe = L.MISCHUNG[k0.wuensche[0]]; ctx.sagen(["k5s4", `k5${farbe}`]); },
      zeichne(k) {
        stand = k;
        const anteil = k.runde / k.runden;
        bunt.style.opacity = String(anteil * 0.6);
        const zeigeToepfe = (paar) => toepfe.forEach((t, f) => { t.innerHTML = ""; const x = paar[f]; if (x !== null && x !== undefined) t.append(tropfen(B.FARBWERT[MALFARBE[x]])); });
        if (gewuenscht < 0) wuenschen(k, false);
        const neu = k.nr !== gesehen;
        if (!neu) { if (!ruhe) zeigeToepfe(k.gibt); return; }
        gesehen = k.nr;
        const l = k.letztes;
        window.clearTimeout(ruhe);
        ruhe = 0;
        mitte.innerHTML = "";
        if (l.art === "gibt") { zeigeToepfe(k.gibt); B.klang("nimm"); return; }
        // Gemischt: beide Farben zeigen, dann das Ergebnis.
        zeigeToepfe(l.gegeben);
        const farbe = l.farbe || MALFARBE[l.gegeben[0]];
        mitte.append(tropfen(B.FARBWERT[farbe]));
        kurz(mitte, "ist-froh", 900);
        if (l.art === "mischt") {
          B.klang("zauber");
          funken(g, B.FARBWERT[farbe], 18);
          kurz(g, "ist-froh", 1200);
          ctx.sagen(`k5misch${farbe}`).then((ganz) => { if (ganz && stand === k && !k.geschafft) wuenschen(k, true); });
          window.setTimeout(() => { if (stand.runde === k.runde && gewuenscht !== k.runde) wuenschen(k, false); }, 2600);
        } else { B.klang("boing"); ctx.sagen("k5mischfalsch"); }
        ruhe = window.setTimeout(() => { ruhe = 0; mitte.innerHTML = ""; zeigeToepfe(stand.gibt); }, 2400);
      },
      jubelNach: 2400,
      tipp: () => "t5farben",
    };
  }
  function tropfen(farbe) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 100 100");
    s.setAttribute("class", "ei-tropfen");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = `<path d="M50 5C66 30 84 46 84 64a34 32 0 0 1-68 0C16 46 34 30 50 5z" fill="${farbe}" stroke="#fff" stroke-width="5"/><path d="M33 62c0-9 5-16 10-23" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="7" stroke-linecap="round"/>`;
    return s;
  }

  labyrinth.einSicht = true;
  flug.einSicht = true;
  window.EinhornSzenen = [null, labyrinth, klinik, tal, flug, schloss];
})();
