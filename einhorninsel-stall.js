/*
 * Einhorninsel – der Stall, die Sattlerei und die Inselkarte.
 *
 * Alle drei öffnen sich auf der Insel über der offenen Welt (oeffnen in
 * einhorninsel.js) und geben { knoten, groesse, weg, zeichne, nach, tipp }
 * zurück. Was ein Einhorn besitzt und wie sein Stall aussieht, steht nur im
 * Spielstand dieses Geräts; was es trägt, geht als Zug A… auch zum anderen.
 *
 * Im Stall: putzen (Schwamm, Bürste, Kamm, Hufkratzer), füttern, anziehen,
 * schmücken, Magien tauschen. Geputzt und gefüttert hat das Einhorn im
 * nächsten Abenteuer je ein Herz mehr.
 */
(() => {
  const B = window.EinhornBild;
  const L = window.EinhornLogik;
  const T = window.EinhornTexte;
  const SZ = window.EinhornSzenen;
  if (!B || !L || !T || !SZ) return;
  const { el } = B;
  const { knopf, kurz, funken } = SZ;

  // ==========================================================================
  // Die Waren
  // ==========================================================================
  /*
   * teil: die Stelle im Aussehen (L.TRACHT), -1 für den Stall, -2 für seine
   * Wände. Je Ware [Preis, ab]: ab so vielen Sternen der ersten Insel –
   * oder { ort: n }, sobald dieser Ort ganz geschafft ist, oder { neu: n },
   * ab so vielen Sternen der Geheimen Insel. Was mit ihr zu tun hat, liegt
   * erst im Laden, wenn man einmal drüben war.
   */
  const nach = (ort) => ({ ort });
  const neu = (sterne) => ({ neu: sterne });
  const GRUPPEN = [
    { id: "sattel", teil: 2, waren: [[0, 1], [30, 0], [35, 8], [40, 16], [50, 28], [90, 60], [90, nach(26)], [60, nach(21)], [70, nach(19)], [50, nach(14)], [70, nach(24)], [80, nach(22)]] },
    { id: "decke", teil: 3, waren: [[12, 0], [12, 0], [24, nach(5)], [15, 5], [18, 12], [45, 50], [28, 30], [30, neu(4)], [35, neu(12)], [40, neu(24)], [60, neu(44)]] },
    { id: "kopf", teil: 4, waren: [[10, 0], [25, 6], [30, 14], [18, 0], [15, nach(4)], [20, 10], [35, 24], [30, 32], [20, nach(1)], [45, 44], [45, nach(24)], [50, nach(19)], [30, nach(16)], [90, nach(26)], [40, nach(21)], [25, neu(2)], [60, nach(25)], [25, neu(8)], [25, nach(23)], [45, nach(17)], [40, nach(20)], [60, nach(22)]] },
    { id: "fluegel", teil: 5, waren: [[45, nach(7)], [50, nach(7)], [60, nach(8)], [95, 70], [40, 12], [120, nach(26)], [80, nach(21)], [100, nach(22)], [110, nach(25)], [60, nach(14)], [150, neu(90)]] },
    { id: "band", teil: 6, waren: [[8, 0], [8, 0], [10, 4], [10, 8], [12, 13], [12, 18], [14, 24], [14, neu(0)], [16, neu(10)], [18, neu(20)]] },
    { id: "zaum", teil: 7, waren: [[10, 0], [12, 4], [14, 9], [18, 15], [22, 28], [20, neu(5)], [25, neu(15)], [30, neu(30)]] },
    { id: "schweif", teil: 8, waren: [[10, 2], [15, neu(0)], [20, nach(16)], [20, nach(23)]] },
    { id: "fell", teil: 0, waren: [[20, 2], [25, 5], [25, 8], [25, 11], [25, 14], [30, 18], [25, 22], [25, 26], [30, 34], [99, 75], [35, 40], [35, neu(6)], [40, neu(14)], [45, neu(26)], [60, neu(50)], [60, neu(80)]] },
    { id: "muster", teil: 1, waren: [[25, 3], [30, 9], [30, 15], [30, 21], [30, nach(2)], [35, nach(4)], [35, neu(3)], [35, neu(18)], [40, neu(28)], [40, neu(36)]] },
    { id: "spur", teil: 9, waren: [[25, 5], [25, 10], [30, nach(1)], [30, nach(4)], [35, nach(8)], [35, nach(6)], [80, 65], [45, nach(21)], [60, nach(26)], [35, nach(14)], [40, nach(23)]] },
    { id: "deko", teil: -1, waren: [
      [10, 0], [12, 0], [10, 0], [18, 4], [8, 0], [12, 0], [6, 0], [10, 1], [8, 0], [12, nach(12)], [20, 20], [18, 7], [20, 0], [12, 2], [12, 3], [16, 6],
      [10, 1], [18, 10], [15, nach(2)], [18, 14], [14, 5], [8, 0], [18, 16], [18, 12], [20, nach(5)], [15, nach(5)], [12, nach(1)], [10, nach(3)], [16, nach(4)], [30, 24], [35, nach(10)], [10, 0],
      [25, nach(21)], [20, nach(14)], [20, nach(19)], [30, neu(15)], [35, nach(24)], [40, nach(25)], [30, nach(17)], [22, nach(17)], [35, nach(22)], [20, nach(24)], [18, nach(18)], [20, nach(16)], [40, neu(25)], [60, nach(26)], [30, neu(35)], [30, nach(20)],
    ] },
    { id: "begleiter", teil: 10, waren: [[60, nach(14)], [60, nach(18)], [40, neu(5)], [50, neu(12)], [60, nach(19)], [60, nach(20)], [60, nach(21)], [60, nach(17)], [60, nach(23)], [60, nach(24)], [90, nach(25)], [120, nach(26)], [60, nach(15)]] },
    { id: "horn", teil: 11, waren: [[20, neu(0)], [25, neu(7)], [80, neu(60)], [60, nach(22)], [40, nach(19)], [60, nach(25)], [90, nach(26)]] },
    { id: "wand", teil: -2, waren: [[60, nach(14)], [70, nach(21)], [70, nach(19)], [90, neu(40)]] },
  ];
  // Jeder Ort der Geheimen Insel schenkt beim ersten Mal etwas davon.
  const GESCHENK = { 14: "begleiter1", 15: "begleiter13", 16: "kopf13", 17: "begleiter8", 18: "begleiter2", 19: "begleiter5", 20: "begleiter6", 21: "begleiter7", 22: "kopf22", 23: "begleiter9", 24: "begleiter10", 25: "begleiter11", 26: "begleiter12" };
  // Wie gross ein Ding im Stall ist (Teil der kürzeren Seite) – und was
  // flach auf dem Boden liegt.
  const DEKOGROSS = [0.4, 0.27, 0.46, 0.32, 0.28, 0.3, 0.19, 0.26, 0.17, 0.17, 0.27, 0.36, 0.22, 0.27, 0.25, 0.32, 0.48, 0.4, 0.28, 0.23, 0.34, 0.2, 0.26, 0.3, 0.21, 0.2, 0.24, 0.2, 0.3, 0.33, 0.18, 0.3, 0.38, 0.28, 0.27, 0.27, 0.27, 0.28, 0.25, 0.22, 0.4, 0.2, 0.22, 0.25, 0.36, 0.36, 0.28, 0.34];
  const FLACH = [0, 20];
  const SCHILD = 31;
  const gruppe = (id) => GRUPPEN.find((g) => g.id === id);
  const zuTeil = (teil) => GRUPPEN.find((g) => g.teil === teil);
  const istFrei = (ctx, ab) => { const { fort, alles } = ctx.s(); return alles || (typeof ab === "number" ? L.alleSterne(fort) >= ab : ab.ort ? L.fertig(fort, ab.ort) : L.drueben(fort) && L.alleSterne(fort, 2) >= ab.neu); };
  const vonDrueben = (ab) => typeof ab === "object" && (ab.neu !== undefined || L.WELTEN[ab.ort].land === 2);
  const zeigbar = (ctx, ab) => { const { fort, alles } = ctx.s(); return alles || L.drueben(fort) || !vonDrueben(ab); };

  // --- Die Bilder der Waren ---------------------------------------------------
  const SVG = (innen, box = "0 0 100 100") => { const s = el("span", "ei-ware-svg"); s.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${innen}</svg>`; return s; };
  let verlaufNr = 0;
  function farbe(f) {
    const farben = f === "regenbogen" ? B.REGENBOGEN : Array.isArray(f) ? f : [f];
    if (farben.length < 2) return { fuell: farben[0], def: "" };
    verlaufNr += 1;
    const id = `ei-bogen-${verlaufNr}`;
    return { fuell: `url(#${id})`, def: `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0.3">${farben.map((x, i) => `<stop offset="${i / (farben.length - 1)}" stop-color="${x}"/>`).join("")}</linearGradient></defs>` };
  }
  const BLUME = (x, y, r, f) => `${[0, 1, 2, 3, 4].map((i) => `<circle cx="${x + Math.cos(i * 1.257 - 1.57) * r * 0.62}" cy="${y + Math.sin(i * 1.257 - 1.57) * r * 0.62}" r="${r * 0.46}" fill="${f}"/>`).join("")}<circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="#fff3a8"/>`;
  const FLOCKE = (x, y, r, f) => `<g stroke="${f}" stroke-width="${r * 0.2}" stroke-linecap="round">${[0, 1, 2].map((i) => { const a = (i * Math.PI) / 3; return `<path d="M${x - Math.cos(a) * r} ${y - Math.sin(a) * r}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}"/>`; }).join("")}</g>`;
  const FORMBILD = (art, x, y, r, f) => {
    if (art === "blume") return BLUME(x, y, r, f);
    if (art === "flocke") return FLOCKE(x, y, r, f);
    if (art === "blatt") return `<path d="M${x - r} ${y}Q${x} ${y - r * 1.2} ${x + r} ${y}Q${x} ${y + r * 1.2} ${x - r} ${y}Z" fill="${f}"/>`;
    if (art === "blase") return `<circle cx="${x}" cy="${y}" r="${r * 0.8}" fill="${f}" fill-opacity=".55" stroke="${f}" stroke-width="3"/>`;
    return `<g transform="translate(${x - r} ${y - r}) scale(${(r * 2) / 100})"><path d="${B.FORMPFAD[art]}" fill="${f}"/></g>`;
  };
  const SPUR = [null, ["stern", ["#ffc933", "#ffe07a", "#ffb400"]], ["herz", ["#ff6fa8", "#ff9cc4", "#ff4f90"]], ["blume", ["#ff9ccb", "#ffc94d", "#8fd06a"]], ["flocke", ["#7cc4f5", "#a5dcff", "#5bb0ee"]], ["blase", ["#ff8a2a", "#ffb03a", "#ff6a2a"]], ["blase", ["#4b9ff5", "#7cc4f5", "#3b86e0"]], ["stern", ["#ff5d6c", "#4fd07a", "#8a6bf0"]], ["herz", ["#ff9ccb", "#ffc2a0", "#c98bff"]], ["stern", ["#ffd23f", "#8f9bff", "#5b67d8"]], ["blatt", ["#4fc46a", "#8fe06a", "#35a866"]], ["blume", ["#ff5fa2", "#ffd23f", "#7fd8ff"]]];
  // Die Stallwände: 0 wie am Anfang, dann Baumhaus, Zucker, Burg, Sternenhimmel.
  const WAND = ["b-box", "b-box2", "b-box3", "b-box4", "b-box5"];
  const dekoDing = (n) => (n < 32 ? B.ding("deko", n) : B.ding("deko2", n - 32));
  function warenbild(id, nr) {
    if (id === "begleiter") return B.ding(...B.BEGLEITER[nr]);
    if (id === "wand") { const w = el("span", "ei-ware-wand"); w.style.backgroundImage = `url("${B.url(WAND[nr])}")`; return w; }
    if (id === "horn") {
      const { fuell, def } = farbe(B.HOERNER[nr]);
      return SVG(`${def}<path d="M50 4L70 88Q50 98 30 88Z" fill="${fuell}" stroke="rgba(80,60,110,.4)" stroke-width="4" stroke-linejoin="round"/><path d="M45 26L56 32M41 43L60 51M37 60L64 70M33 77L67 88" stroke="rgba(255,255,255,.7)" stroke-width="5" stroke-linecap="round"/>`);
    }
    if (id === "sattel") return nr <= 6 ? B.ding("saettel", nr - 1) : B.ding("saettel2", nr - 7);
    if (id === "kopf" && nr > 10) return B.ding("kopf2", nr - 11);
    if (id === "fluegel" && nr > 5) return B.ding("fluegel2", nr - 6);
    if (id === "schweif" && nr > 1) return nr === 4 ? B.ding("kopf2", 8) : B.ding("torte", nr === 2 ? 15 : 10);
    if (id === "deko" && nr > 32) return B.ding("deko2", nr - 33);
    if (id === "kopf") return nr <= 8 ? B.ding("kopf", nr - 1) : B.ding("schmuck", nr === 9 ? 0 : 3);
    if (id === "fluegel") return nr <= 4 ? B.ding("kopf", 7 + nr) : B.ding("schmuck", 2);
    if (id === "schweif") return B.ding("kopf", 0);
    if (id === "deko") return B.ding("deko", nr - 1);
    if (id === "decke") {
      const [grund, rand] = B.DECKEN[nr];
      const { fuell, def } = farbe(grund);
      return SVG(`${def}<path d="M22 20Q50 8 78 20L90 74Q50 90 10 74Z" fill="${fuell}" stroke="${rand}" stroke-width="7" stroke-linejoin="round"/><path d="M22 20Q50 34 78 20" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="4"/>${[22, 38, 54, 70].map((x) => `<circle cx="${x + 4}" cy="${70 + Math.abs(46 - x) * -0.12}" r="3.4" fill="${rand}"/>`).join("")}`);
    }
    if (id === "band") {
      const f = B.BANDAGEN[nr];
      return SVG(`<path d="M58 50L92 78L84 90L48 66Z" fill="${f}" stroke="rgba(60,40,90,.28)" stroke-width="3"/><circle cx="42" cy="44" r="32" fill="${f}" stroke="rgba(60,40,90,.32)" stroke-width="4"/><path d="M42 44m-20 0a20 20 0 1 0 40 0a20 20 0 1 0-40 0M42 44m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0" fill="none" stroke="rgba(60,40,90,.28)" stroke-width="4"/>`);
    }
    if (id === "zaum") {
      const f = B.ZAUMZEUG[nr];
      return SVG(`<path d="M28 14Q50 2 70 14L80 58Q78 84 54 88Q32 86 26 58ZM22 36H75M27 62H80" fill="none" stroke="${f}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><g fill="none" stroke="#e0b13c" stroke-width="6"><circle cx="24" cy="62" r="8"/><circle cx="82" cy="61" r="8"/></g>`);
    }
    if (id === "fell") {
      const { fuell, def } = farbe(B.FELLE[nr]);
      return SVG(`${def}<path d="M50 6C70 6 90 20 92 44C94 70 76 94 50 94C24 94 6 72 8 46C10 20 30 6 50 6Z" fill="${fuell}" stroke="rgba(80,60,110,.3)" stroke-width="4"/><path d="M26 34q8 8 4 18M46 22q8 8 4 18M66 32q8 8 4 18M34 60q8 8 4 18M58 58q8 8 4 18" fill="none" stroke="rgba(70,50,100,.22)" stroke-width="5" stroke-linecap="round"/>`);
    }
    if (id === "muster") {
      const art = B.MUSTER[nr];
      const f = { punkt: "#a49dba", stern: "#f0b41e", herz: "#ff6fa8", streifen: "#4a4560", blume: "#ff8fc0", flocke: "#6db9f2", mond: "#8f7be8", klee: "#4fb86a", blitz: "#f0b41e", ring: "#5bb0ee" }[art];
      if (art === "streifen") return SVG(`<rect x="6" y="6" width="88" height="88" rx="26" fill="#fff" stroke="rgba(80,60,110,.25)" stroke-width="4"/><path d="M28 18q-8 32 4 62M46 14q-8 36 4 70M64 18q-8 32 4 62M80 30q-6 20 2 38" fill="none" stroke="${f}" stroke-width="8" stroke-linecap="round"/>`);
      return SVG(`<rect x="6" y="6" width="88" height="88" rx="26" fill="#fff" stroke="rgba(80,60,110,.25)" stroke-width="4"/>${[[32, 32, 14], [67, 38, 12], [42, 68, 13], [74, 72, 10]].map(([x, y, r]) => FORMBILD(art, x, y, r, f)).join("")}`);
    }
    const [art, farben] = SPUR[nr];
    return SVG(`${[[24, 66, 16, 0], [52, 42, 20, 1], [80, 22, 14, 2], [66, 76, 11, 1], [30, 28, 10, 2]].map(([x, y, r, i]) => FORMBILD(art, x, y, r, farben[i])).join("")}`);
  }
  const eisen = () => B.ding("sachen", 13, "ei-eisen");
  function geldSchild(ctx) {
    const k = el("div", "ei-geld");
    const zahl = el("b", "", String(ctx.mein().taler));
    k.append(eisen(), zahl);
    k.neu = () => { const t = String(ctx.mein().taler); if (zahl.textContent !== t) { zahl.textContent = t; kurz(k, "ist-froh", 500); } };
    return k;
  }
  const zuKnopf = (zu) => { const k = knopf("ei-rund ei-zu", "Zurück auf die Insel", () => { B.klang("tipp"); zu(); }); k.append(el("span", "ei-kreuz")); return k; };

  // ==========================================================================
  // Das Regal: Reiter oben, Waren darunter – im Laden und im Kleiderschrank
  // ==========================================================================
  function regal({ gruppen, bild, zelle, wahl }) {
    const k = el("div", "ei-regalwand");
    const reiter = el("div", "ei-schrankreiter");
    const fach = el("div", "ei-fach");
    k.append(reiter, fach);
    let jetzt = gruppen[0];
    const knoepfe = gruppen.map((id) => {
      const b = knopf("ei-schrankknopf", T.satz(`p_${id}`) || id, () => { B.klang("tipp"); zeige(id); wahl?.(id, true); });
      b.append(bild(id));
      b.dataset.gruppe = id;
      reiter.append(b);
      return b;
    });
    function zeige(id) {
      const gleich = id === jetzt && fach.children.length;
      const oben = fach.scrollTop;
      jetzt = id;
      knoepfe.forEach((b) => b.classList.toggle("ist-da", b.dataset.gruppe === id));
      const da = knoepfe.find((b) => b.dataset.gruppe === id);
      if (!gleich && da) reiter.scrollTo?.({ left: da.offsetLeft - reiter.clientWidth / 2 + da.offsetWidth / 2, top: da.offsetTop - reiter.clientHeight / 2, behavior: "smooth" });
      fach.innerHTML = "";
      fach.append(...zelle(id));
      fach.scrollTop = gleich ? oben : 0;
    }
    return { knoten: k, zeige, jetzt: () => jetzt };
  }

  // ==========================================================================
  // Die Sattlerei
  // ==========================================================================
  function laden(ctx, { zu, umkleiden, geld }) {
    const k = el("div", "ei-laden");
    k.style.backgroundImage = `url("${B.url("b-stall")}")`;
    const vorne = el("div", "ei-laden-vorne");
    // Drüben steht ein Papagei hinter dem Ladentisch.
    const verkauf = ctx.s().land === 2 ? B.ding("tierchen", 9, "ei-verkaeufer ist-papagei") : B.figur("graumelbunt", "ei-verkaeufer");
    const gruppen = GRUPPEN.filter((g) => g.waren.some(([, ab]) => zeigbar(ctx, ab))).map((g) => g.id);
    const probe = el("div", "ei-probe");
    let aus = [...ctx.mein().aus];
    const trage = (liste) => Object.fromEntries(L.TRACHT.map((x, i) => [x, liste[i]]));
    const tier = ctx.einhorn(ctx.figur(), { pose: "steh", gross: 560 });
    const stueck = el("div", "ei-probe-ding");
    probe.append(tier.knoten, stueck);
    const beutel = geldSchild(ctx);
    const kasse = knopf("ei-kasse", "Kaufen", () => kaufen());
    vorne.append(verkauf, probe, kasse);
    let gewaehlt = null;       // { id, nr }
    const besitzt = (id, nr) => ctx.mein().besitz.includes(`${id}${nr}`);

    function anprobe() {
      const g = gewaehlt && gruppe(gewaehlt.id);
      const zeig = [...aus];
      if (g && g.teil >= 0) zeig[g.teil] = gewaehlt.nr;
      tier.aussehen({ schmuck: { ...trage(zeig), glanz: L.glanz(ctx.s().fort) } });
      stueck.innerHTML = "";
      if (g && (g.teil < 0 || g.id === "spur")) stueck.append(warenbild(g.id, gewaehlt.nr));
      if (g?.id === "begleiter") stueck.append(warenbild(g.id, gewaehlt.nr));
      stueck.classList.toggle("ist-begleiter", g?.id === "begleiter");
      probe.classList.toggle("ist-ding", Boolean(g && g.teil < 0));
      kasse.innerHTML = "";
      kasse.hidden = !g || besitzt(gewaehlt.id, gewaehlt.nr) || !istFrei(ctx, g.waren[gewaehlt.nr - 1][1]);
      if (kasse.hidden) return;
      const preis = g.waren[gewaehlt.nr - 1][0];
      kasse.append(eisen(), el("b", "", String(preis)), el("span", "ei-haken"));
      kasse.classList.toggle("ist-teuer", preis > ctx.mein().taler);
    }
    function kaufen() {
      const g = gruppe(gewaehlt.id);
      const [preis] = g.waren[gewaehlt.nr - 1];
      const { id, nr } = gewaehlt;
      if (besitzt(id, nr)) return;
      if (ctx.mein().taler < preis) { B.klang("boing"); kurz(kasse, "ist-nein", 450); kurz(beutel, "ist-nein", 450); ctx.sagen("zuteuer", { eigen: true, still: true }); return; }
      ctx.meinAendern((m) => { m.taler -= preis; m.besitz.push(`${id}${nr}`); if (g.teil === -2) m.wand = nr; });
      if (g.teil >= 0) { aus[g.teil] = nr; ctx.aussehenSetzen(aus); umkleiden?.(); }
      B.klang("fertig");
      ctx.konfetti(probe);
      tier.pose("jubel");
      window.setTimeout(() => tier.pose("steh"), 1200);
      ctx.sagen("gekauft", { eigen: true, still: true });
      beutel.neu();
      geld?.();
      anprobe();
      wand.zeige(wand.jetzt());
    }
    const wand = regal({
      gruppen,
      bild: (id) => warenbild(id, { fell: 3, deko: 12, sattel: 3, begleiter: 11, horn: 3 }[id] || 1),
      wahl: (id) => { gewaehlt = null; anprobe(); ctx.sagen(`p_${id}`, { eigen: true, still: true }); },
      // Drüben liegt das Neue zuoberst.
      zelle: (id) => gruppe(id).waren.map(([preis, ab], i) => [preis, ab, i + 1]).filter(([, ab]) => zeigbar(ctx, ab)).sort((x, y) => (ctx.s().land === 2 ? Number(vonDrueben(y[1])) - Number(vonDrueben(x[1])) : 0)).map(([preis, ab, nr]) => {
        const hat = besitzt(id, nr);
        const auf = istFrei(ctx, ab);
        const b = knopf(`ei-ware${hat ? " ist-meins" : auf ? "" : " ist-zu"}`, `${T.satz(`p_${id}`)} ${nr}`, () => {
          if (!auf && !hat) { B.klang("boing"); kurz(b, "ist-nein", 450); ctx.sagen("nochzu", { eigen: true, still: true }); return; }
          B.klang("nimm");
          gewaehlt = { id, nr };
          if (hat && gruppe(id).teil === -2) ctx.meinAendern((m) => { m.wand = nr; });
          if (hat && gruppe(id).teil >= 0) { aus[gruppe(id).teil] = nr; ctx.aussehenSetzen(aus); umkleiden?.(); }
          k.querySelectorAll(".ei-ware.ist-gewaehlt").forEach((x) => x.classList.remove("ist-gewaehlt"));
          b.classList.add("ist-gewaehlt");
          anprobe();
        });
        b.dataset.ware = `${id}${nr}`;
        b.append(warenbild(id, nr));
        const zettel = el("span", "ei-zettel");
        if (hat) zettel.append(el("span", "ei-haken"));
        else if (!auf) { zettel.append(el("span", "ei-schloss")); if (typeof ab === "number" || ab.neu !== undefined) zettel.append(el("b", "", String(ab.neu ?? ab)), el("span", `ei-stern ist-voll${ab.neu !== undefined ? " ist-drueben" : ""}`)); else zettel.append(B.ding(...ctx.ORTBILD[L.WELTEN[ab.ort].id])); } else zettel.append(eisen(), el("b", "", String(preis)));
        b.append(zettel);
        if (gewaehlt?.id === id && gewaehlt.nr === nr) b.classList.add("ist-gewaehlt");
        return b;
      }),
    });
    k.append(vorne, wand.knoten, beutel, zuKnopf(zu));
    return {
      knoten: k,
      nach() { const erste = ctx.s().land === 2 ? "begleiter" : "sattel"; wand.zeige(gruppen.includes(erste) ? erste : "sattel"); anprobe(); ctx.sagen("laden", { eigen: true }); },
      tipp: () => "laden",
      fuerPruefung: { waren: GRUPPEN },
    };
  }

  // ==========================================================================
  // Der Stall
  // ==========================================================================
  // Wo der Dreck sitzt, wo die Mähne verfilzt ist, wo die Hufe sind –
  // Anteile am Bild der Pose «steh».
  const DRECK = [[0.36, 0.62], [0.47, 0.57], [0.41, 0.7], [0.53, 0.7], [0.6, 0.63], [0.31, 0.74], [0.59, 0.82], [0.43, 0.81], [0.67, 0.66], [0.75, 0.45]];
  const STAUB = [[0.34, 0.57], [0.44, 0.63], [0.52, 0.6], [0.56, 0.72], [0.36, 0.7], [0.63, 0.72], [0.32, 0.82], [0.7, 0.42]];
  const FILZ = [[0.62, 0.35], [0.55, 0.5], [0.56, 0.6], [0.79, 0.62], [0.2, 0.62], [0.17, 0.8]];
  const HUFE = [[0.315, 0.955], [0.43, 0.94], [0.607, 0.965], [0.685, 0.95]];
  // Die vier Werkzeuge in der Reihenfolge: Bild im Blatt «reiten».
  const WERKZEUG = [5, 4, 7, 6];
  const FUTTER = [["zutaten", 9], ["zutaten", 5], ["deko", 4], ["zutaten", 3], ["zutaten", 6], ["zutaten", 2]];

  function stall(ctx, { zu, umkleiden, farbKnoepfe }) {
    const k = el("div", "ei-box");
    const wand = el("div", "ei-box-wand");
    const wandZeigen = () => { wand.style.backgroundImage = `url("${B.url(WAND[ctx.mein().wand || 0] || WAND[0])}")`; };
    wandZeigen();
    const dekoLage = el("div", "ei-box-deko");
    const tierLage = el("div", "ei-box-tier");
    const gaeste = el("div", "ei-box-gaeste");
    const platz = el("div", "ei-box-platz");
    const leiste = el("div", "ei-box-leiste");
    const schluss = zuKnopf(() => (modus === "raum" ? zu() : setze("raum")));
    const beutel = geldSchild(ctx);
    k.append(wand, dekoLage, gaeste, tierLage, platz, leiste, beutel, schluss);
    let modus = "raum";
    let aus = [...ctx.mein().aus];
    let masse = { w: 1, h: 1 };
    let tier = null;
    let aufraeumen = null;     // beendet, was gerade läuft (putzen, füttern …)

    function tierBauen() {
      tierLage.innerHTML = "";
      tier = ctx.einhorn(ctx.figur(), { pose: "steh", gross: 640 });
      tierLage.append(tier.knoten);
      tier.knoten.addEventListener("click", () => { if (modus !== "raum") return; B.klang("nimm"); tier.pose("jubel"); funken(tier.knoten, "#ff8fb8", 8); window.setTimeout(() => tier.pose("steh"), 900); });
    }
    // Wer einmal gerettet wurde, kommt zu Besuch.
    function gaesteBauen() {
      gaeste.innerHTML = "";
      const { fort } = ctx.s();
      const gast = (knoten, klasse) => { const g = knopf(`ei-gast ${klasse}`, "Besuch", () => { B.klang("plopp"); kurz(g, "ist-froh", 700); }); g.append(knoten); gaeste.append(g); };
      if (L.fertig(fort, 2)) gast(B.figur("fohlen"), "ist-fohlen");
      if (L.fertig(fort, 1)) gast(B.ding("murrlinge", 4), "ist-flausch");
      if (L.fertig(fort, 6)) gast(B.ding("murrlinge", 5), "ist-flausch2");
      if (L.fertig(fort, L.STERNSCHLOSS)) gast(B.ding("gross", 9), "ist-lumi");
      // Die Schleifen vom Reitplatz hängen am Balken.
      const schleifen = el("div", "ei-schleifen");
      fort[L.REITPLATZ].forEach((x) => { if (x) schleifen.append(B.ding("reiten", 11 - x)); });
      if (schleifen.children.length) gaeste.append(schleifen);
    }

    // --- Was im Stall steht ----------------------------------------------------
    function dekoBild(d) {
      const x = el("div", `ei-deko${FLACH.includes(d.n) ? " ist-flach" : ""}`);
      x.dataset.nr = String(d.n);
      x.append(dekoDing(d.n));
      if (d.n === SCHILD) x.append(el("b", "", ctx.name(ctx.figur())));
      x.style.left = `${d.x}%`;
      x.style.top = `${d.y}%`;
      x.style.setProperty("--gross", String(DEKOGROSS[d.n]));
      return x;
    }
    function dekoZeigen() {
      dekoLage.innerHTML = "";
      const liste = [...ctx.mein().deko].sort((a, b) => Number(FLACH.includes(b.n)) - Number(FLACH.includes(a.n)) || a.y - b.y);
      liste.forEach((d) => { const x = dekoBild(d); dekoLage.append(x); if (modus === "deko") ziehbar(x, d.n); });
    }
    let lade = null;           // die Ablage unten, solange geschmückt wird
    function ablegen(n, x, y, weg) {
      ctx.meinAendern((m) => { m.deko = m.deko.filter((d) => d.n !== n); if (!weg) m.deko.push({ n, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }); });
      dekoZeigen();
      ladeZeigen();
    }
    function ziehbar(knoten, n) {
      knoten.addEventListener("pointerdown", (e) => {
        if (modus !== "deko") return;
        e.preventDefault();
        ziehe(knoten, n, e);
      });
    }
    function ziehe(knoten, n, e) {
      const r = k.getBoundingClientRect();
      const nr = knoten.getBoundingClientRect();
      const ab = { x: e.clientX - (nr.left + nr.width / 2), y: e.clientY - (nr.top + nr.height / 2) };
      let lage = null;
      knoten.classList.add("ist-gezogen");
      B.klang("nimm");
      const zieh = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const x = Math.max(4, Math.min(96, ((ev.clientX - ab.x - r.left) / r.width) * 100));
        const y = Math.max(8, Math.min(96, ((ev.clientY - ab.y - r.top) / r.height) * 100));
        lage = { x, y, unten: lade && ev.clientY > lade.getBoundingClientRect().top + 8 };
        knoten.style.left = `${x}%`;
        knoten.style.top = `${y}%`;
        knoten.classList.toggle("ist-weg", Boolean(lage.unten));
      };
      const los = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        window.removeEventListener("pointermove", zieh);
        window.removeEventListener("pointerup", los);
        window.removeEventListener("pointercancel", los);
        knoten.classList.remove("ist-gezogen");
        if (!lage) return;
        B.klang(lage.unten ? "tipp" : "plopp");
        ablegen(n, lage.x, lage.y, lage.unten);
      };
      window.addEventListener("pointermove", zieh);
      window.addEventListener("pointerup", los);
      window.addEventListener("pointercancel", los);
    }
    function ladeZeigen() {
      if (!lade) return;
      const oben = lade.scrollLeft;
      lade.innerHTML = "";
      const m = ctx.mein();
      const da = m.besitz.filter((x) => /^deko\d+$/.test(x)).map((x) => Number(x.slice(4)) - 1).sort((a, b) => a - b);
      const frei = da.filter((n) => !m.deko.some((d) => d.n === n));
      // Hat man mehr als eine Stallwand, steht vorne in der Ablage immer die
      // nächste: ein Tipp, und der Stall sieht anders aus.
      const waende = [0, ...WAND.map((_, i) => i).slice(1).filter((i) => m.besitz.includes(`wand${i}`))];
      if (waende.length > 1) {
        const naechste = waende[(waende.indexOf(m.wand || 0) + 1) % waende.length];
        const w = knopf("ei-wandknopf", T.satz("p_wand") || "Stallwand", () => { B.klang("nimm"); ctx.meinAendern((x) => { x.wand = naechste; }); wandZeigen(); ladeZeigen(); });
        w.style.backgroundImage = `url("${B.url(WAND[naechste])}")`;
        w.append(SVG('<path d="M20 50A30 30 0 1 1 32 74" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M6 40L22 62L40 42Z" fill="#fff"/>'));
        lade.append(w);
      }
      if (!da.length) { const p = el("div", "ei-leer"); p.append(B.ding("haeuser", 1), el("p", "", T.satz("nichtsda"))); lade.append(p); return; }
      for (const n of frei) {
        const b = knopf("ei-ladestueck", "In den Stall stellen", null);
        b.append(dekoDing(n));
        // Antippen stellt es in die Mitte, Hochziehen gleich dorthin, wo man
        // es haben will. Zur Seite wischen blättert in der Ablage.
        let start = null;
        b.addEventListener("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
        b.addEventListener("pointermove", (e) => {
          if (!start || e.pointerId !== start.id || start.y - e.clientY < 14) return;
          start = null;
          const r = k.getBoundingClientRect();
          const neu = dekoBild({ n, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          dekoLage.append(neu);
          b.classList.add("ist-weg");
          b.releasePointerCapture?.(e.pointerId);
          ziehe(neu, n, e);
        });
        b.addEventListener("click", () => { if (!start) return; start = null; B.klang("plopp"); ablegen(n, 22 + ((n * 37) % 56), FLACH.includes(n) ? 84 : [1, 2, 3, 8, 9, 10, 16, 17, 18, 19, 25, 26, 31, 34, 35, 46].includes(n) ? 26 : 72, false); });
        lade.append(b);
      }
      lade.scrollLeft = oben;
    }
    function schmuecken() {
      lade = el("div", "ei-lade");
      platz.append(lade);
      ladeZeigen();
      ctx.sagen("schmuecken", { eigen: true });
      return () => { lade = null; };
    }

    // --- Putzen --------------------------------------------------------------------
    /*
     * Vier Werkzeuge nacheinander. Jeder Fleck hat ein bisschen Leben, das
     * beim Reiben vergeht; auch Antippen hilft, wenn das Reiben noch nicht
     * klappt.
     */
    function putzen() {
      const m = ctx.mein();
      if (m.sauber) { ctx.sagen("schonsauber", { eigen: true }); window.setTimeout(() => { if (modus === "putzen") setze("raum"); }, 60); return () => {}; }
      const c = el("canvas", "ei-dreck");
      c.width = 640;
      c.height = 640;
      const g = c.getContext("2d");
      tierLage.append(c);
      const reihe = el("div", "ei-werkzeuge");
      const zeichen = WERKZEUG.map((nr) => { const w = el("span", "ei-werkzeug"); w.append(B.ding("reiten", nr)); reihe.append(w); return w; });
      platz.append(reihe);
      const hand = B.ding("reiten", WERKZEUG[0], "ei-hand");
      k.append(hand);
      let schritt = -1;
      let flecken = [];
      let fertig = false;
      const zufall = L.zufall((Date.now() >>> 4) >>> 0);
      const nimm = (liste, zahl) => L.mischen([...liste], zufall).slice(0, zahl);
      function malen() {
        g.clearRect(0, 0, 640, 640);
        flecken.forEach((f, i) => {
          if (f.l <= 0) return;
          const [x, y, r] = [f.x * 640, f.y * 640, f.r * 640];
          g.save();
          g.globalAlpha = Math.min(1, 0.25 + f.l);
          g.translate(x, y);
          g.rotate(i * 1.7);
          if (schritt === 0) {
            g.fillStyle = "#7b5632";
            g.beginPath();
            // Ein Klecks: eine Mitte, Zacken aus runden Tropfen, zwei Spritzer.
            const kreis = (kx, ky, kr) => { g.moveTo(kx + kr, ky); g.arc(kx, ky, kr, 0, 7); };
            kreis(0, 0, r * 0.74);
            for (let j = 0; j < 8; j += 1) { const w = j * 0.785 + Math.sin(i + j) * 0.2; kreis(Math.cos(w) * r * 0.66, Math.sin(w) * r * 0.66, r * (0.24 + ((i * 3 + j * 5) % 4) * 0.07)); }
            kreis(r * 1.24, -r * 0.32, r * 0.13);
            kreis(-r * 0.86, r * 0.98, r * 0.17);
            g.fill();
            g.fillStyle = "rgba(255,230,190,.28)";
            g.beginPath();
            g.ellipse(-r * 0.25, -r * 0.3, r * 0.3, r * 0.16, 0.5, 0, 7);
            g.fill();
          } else if (schritt === 1) {
            g.strokeStyle = "#c9a45c";
            g.lineCap = "round";
            g.lineWidth = 5;
            for (let j = 0; j < 7; j += 1) { const w = j * 0.9; g.beginPath(); g.moveTo(Math.cos(w) * r * 0.2 + Math.sin(j * 3) * r * 0.5, Math.sin(w * 2) * r * 0.6); g.lineTo(Math.cos(w) * r * 0.2 + Math.sin(j * 3) * r * 0.5 + Math.cos(w * 1.7) * r * 0.55, Math.sin(w * 2) * r * 0.6 + Math.sin(w * 1.7) * r * 0.55); g.stroke(); }
          } else if (schritt === 2) {
            g.strokeStyle = "rgba(60,30,80,.72)";
            g.lineWidth = 6;
            g.lineCap = "round";
            g.beginPath();
            for (let j = 0; j < 34; j += 1) { const w = j * 0.62; const q = (j / 34) * r; if (j) g.lineTo(Math.cos(w) * q, Math.sin(w) * q); else g.moveTo(0, 0); }
            g.stroke();
          } else {
            g.fillStyle = "#6a6675";
            for (const [a, b, q] of [[-0.35, 0.1, 0.42], [0.4, -0.15, 0.36], [0.1, 0.42, 0.3]]) { g.beginPath(); g.arc(a * r, b * r, q * r, 0, 7); g.fill(); }
            g.strokeStyle = "#7b5632";
            g.lineWidth = r * 0.3;
            g.beginPath();
            g.arc(0, 0, r * 0.7, 0.3, 2.8);
            g.stroke();
          }
          g.restore();
        });
      }
      function weiter() {
        schritt += 1;
        zeichen.forEach((z, i) => { z.classList.toggle("ist-jetzt", i === schritt); z.classList.toggle("ist-fertig", i < schritt); });
        if (schritt >= 4) { sauber(); return; }
        hand.style.backgroundPosition = B.ding("reiten", WERKZEUG[schritt]).style.backgroundPosition;
        const mach = (liste, r) => liste.map(([x, y]) => ({ x, y, r: r * (0.85 + zufall() * 0.35), l: 1 }));
        flecken = [() => mach(nimm(DRECK, Math.min(9, 3 + m.schmutz)), 0.05), () => mach(nimm(STAUB, 5), 0.055), () => mach(nimm(FILZ, 4), 0.055), () => mach(HUFE, 0.036)][schritt]();
        malen();
      }
      function sauber() {
        fertig = true;
        hand.remove();
        ctx.meinAendern((x) => { x.sauber = true; x.schmutz = 0; x.taler += 3; });
        beutel.neu();
        B.klang("fertig");
        ctx.konfetti(tierLage);
        funken(tier.knoten, "#ffe07a", 16);
        tier.pose("jubel");
        ctx.sagen("sauber", { eigen: true });
        window.setTimeout(() => { if (modus === "putzen") { tier.pose("steh"); setze("raum"); } }, 2600);
      }
      let vor = null;
      let klangUm = 0;
      function reibe(e, tippt) {
        if (fertig || schritt < 0) return;
        const r = c.getBoundingClientRect();
        const kr = k.getBoundingClientRect();
        hand.style.left = `${e.clientX - kr.left}px`;
        hand.style.top = `${e.clientY - kr.top}px`;
        hand.classList.add("ist-da");
        const p = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
        const d = vor ? Math.min(0.2, Math.hypot(p.x - vor.x, p.y - vor.y)) : 0;
        vor = p;
        let was = false;
        for (const f of flecken) {
          if (f.l <= 0 || Math.hypot(p.x - f.x, p.y - f.y) > f.r + 0.06) continue;
          f.l -= tippt ? 0.3 : d * 2.1;
          was = true;
          if (f.l <= 0) { B.klang("plopp"); funkeln(f); }
        }
        if (was) malen();
        if (was && performance.now() - klangUm > 240) { klangUm = performance.now(); B.klang(["wasser", "poch", "tipp", "poch"][schritt]); }
        if (flecken.every((f) => f.l <= 0)) { B.klang("richtig"); weiter(); }
      }
      function funkeln(f) {
        const x = el("span", "ei-glitzerpunkt");
        x.style.left = `${f.x * 100}%`;
        x.style.top = `${f.y * 100}%`;
        tierLage.append(x);
        window.setTimeout(() => x.remove(), 800);
      }
      const runter = (e) => { if (e.target.closest?.("button")) return; e.preventDefault(); vor = null; reibe(e, true); };
      const hin = (e) => { if (e.pointerType === "mouse" && !e.buttons) { const kr = k.getBoundingClientRect(); hand.style.left = `${e.clientX - kr.left}px`; hand.style.top = `${e.clientY - kr.top}px`; hand.classList.add("ist-da"); return; } reibe(e, false); };
      k.addEventListener("pointerdown", runter);
      k.addEventListener("pointermove", hin);
      weiter();
      ctx.sagen("putzen", { eigen: true });
      return () => { k.removeEventListener("pointerdown", runter); k.removeEventListener("pointermove", hin); c.remove(); hand.remove(); };
    }

    // --- Füttern -------------------------------------------------------------------
    function fuettern() {
      if (ctx.mein().satt) { ctx.sagen("schonsatt", { eigen: true }); window.setTimeout(() => { if (modus === "futter") setze("raum"); }, 60); return () => {}; }
      const wuensche = L.mischen(FUTTER.map((_, i) => i), L.zufall((Date.now() >>> 5) >>> 0)).slice(0, 3);
      let n = 0;
      let ruht = false;
      const blase = el("div", "ei-gedanke");
      const reihe = el("div", "ei-futterreihe");
      platz.append(reihe);
      tierLage.append(blase);
      const zeige = () => { blase.innerHTML = ""; blase.append(B.ding(...FUTTER[wuensche[n]])); kurz(blase, "ist-neu", 400); };
      FUTTER.forEach((f, i) => {
        const b = knopf("ei-futter", "Füttern", () => {
          if (ruht) return;
          if (i !== wuensche[n]) { B.klang("boing"); kurz(tier.knoten, "ist-nein", 500); return; }
          ruht = true;
          const flug = B.ding(...f, "ei-futterflug");
          const von = b.getBoundingClientRect();
          const nachR = tier.knoten.getBoundingClientRect();
          const kr = k.getBoundingClientRect();
          const gr = von.width * 0.8;
          Object.assign(flug.style, { width: `${gr}px`, left: `${von.left - kr.left}px`, top: `${von.top - kr.top}px` });
          k.append(flug);
          flug.animate?.([{ transform: "none" }, { transform: `translate(${nachR.left + nachR.width * 0.86 - von.left - gr / 2}px, ${nachR.top + nachR.height * 0.46 - von.top - gr / 2}px) scale(.55)` }], { duration: B.ruhig() ? 1 : 420, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" });
          window.setTimeout(() => {
            flug.remove();
            if (modus !== "futter") return;
            B.klang("poch");
            window.setTimeout(() => B.klang("poch"), 160);
            kurz(tier.knoten, "ist-froh", 500);
            funken(blase, "#ff8fb8", 6);
            n += 1;
            ruht = false;
            if (n < 3) { zeige(); return; }
            ruht = true;
            blase.remove();
            ctx.meinAendern((x) => { x.satt = true; });
            B.klang("fertig");
            tier.pose("jubel");
            ctx.sagen("satt", { eigen: true });
            window.setTimeout(() => { if (modus === "futter") { tier.pose("steh"); setze("raum"); } }, 2300);
          }, B.ruhig() ? 30 : 430);
        });
        b.append(B.ding(...f));
        reihe.append(b);
      });
      zeige();
      ctx.sagen("futter", { eigen: true });
      return () => { blase.remove(); };
    }

    // --- Anziehen: was man hat, dazu Mähne und Name ------------------------------------
    function anziehen() {
      const m = ctx.mein();
      const da = GRUPPEN.filter((g) => g.teil >= 0 && g.waren.some((_, i) => m.besitz.includes(`${g.id}${i + 1}`))).map((g) => g.id);
      let geaendert = false;
      const zeigeTier = () => tier.aussehen({ maehne: ctx.s().figuren[ctx.sitz()].maehne, schmuck: { ...Object.fromEntries(L.TRACHT.map((x, i) => [x, aus[i]])), glanz: L.glanz(ctx.s().fort) } });
      const wandR = regal({
        gruppen: [...da, "maehne", "name"],
        bild: (id) => (id === "maehne" ? SVG(`<path d="M20 86C8 50 24 12 62 10C44 22 40 34 48 44C62 30 82 32 90 50C74 46 62 54 64 66C70 80 58 92 44 90C50 78 44 70 36 72C28 74 24 80 20 86Z" fill="${((f) => (f === "regenbogen" ? "#ee62c0" : Array.isArray(f) ? f[0] : f || "#ec4fa3"))(B.MAEHNEN[ctx.s().figuren[ctx.sitz()].maehne])}" stroke="rgba(60,30,80,.3)" stroke-width="4"/>`) : id === "name" ? B.ding("deko", SCHILD) : warenbild(id, Number(m.besitz.find((x) => x.startsWith(id)).slice(id.length)))),
        zelle: (id) => {
          const f = ctx.s().figuren[ctx.sitz()];
          if (id === "maehne") return farbKnoepfe(f);
          if (id === "name") return Array.from({ length: L.NAMEN }, (_, i) => { const b = knopf(`ei-name-knopf${f.name === i + 1 ? " ist-gewaehlt" : ""}`, "", () => { B.klang("nimm"); ctx.sagen(`name${i + 1}`, { eigen: true, still: true }); ctx.zug(`N${i + 1}`); }); b.textContent = ctx.NAME(i + 1); return b; });
          const g = gruppe(id);
          const zelle = (nr) => {
            const b = knopf(`ei-ware${aus[g.teil] === nr ? " ist-gewaehlt" : ""}`, nr ? `${T.satz(`p_${id}`)} ${nr}` : "Nichts", () => { B.klang("nimm"); aus[g.teil] = nr; geaendert = true; zeigeTier(); wandR.zeige(id); });
            b.append(nr ? warenbild(id, nr) : el("span", "ei-kreuz"));
            return b;
          };
          return [zelle(0), ...g.waren.map((_, i) => i + 1).filter((nr) => ctx.mein().besitz.includes(`${id}${nr}`)).map(zelle)];
        },
      });
      platz.append(wandR.knoten);
      wandR.zeige(da[0] || "maehne");
      ctx.sagen("anziehen", { eigen: true });
      anziehenNeu = () => { zeigeTier(); wandR.zeige(wandR.jetzt()); };
      return () => { anziehenNeu = null; if (geaendert) { ctx.aussehenSetzen(aus); umkleiden?.(); } };
    }
    let anziehenNeu = null;

    // --- Die Knöpfe unten ----------------------------------------------------------------
    function leisteZeigen() {
      leiste.innerHTML = "";
      const m = ctx.mein();
      const mach = (id, name, bild, zusatz) => { const b = knopf(`ei-boxknopf ist-${id}`, name, () => { B.klang("tipp"); if (id === "magie") { zu(); ctx.zug("P"); } else setze(id); }); b.append(bild); if (zusatz) b.append(zusatz); b.append(el("span", "ei-boxknopf-wort", name)); leiste.append(b); return b; };
      const herz = (an) => el("span", `ei-herzchen${an ? " ist-voll" : ""}`);
      mach("putzen", "Putzen", B.ding("reiten", 4), herz(m.sauber));
      mach("futter", "Füttern", B.ding("deko", 21), herz(m.satt));
      mach("anziehen", "Anziehen", B.ding("saettel", 0));
      mach("deko", "Schmücken", B.ding("deko", 7));
      mach("magie", "Magien", B.ding("magien", L.magienVon(ctx.s())[ctx.figur()][0] || 0));
      if (ctx.allein()) {
        const b = knopf("ei-boxknopf ist-wechsel", "Zum anderen Einhorn", () => { B.klang("wusch"); setze("raum"); ctx.wechseln(1 - ctx.figur()); aus = [...ctx.mein().aus]; wandZeigen(); tierBauen(); gaesteBauen(); dekoZeigen(); leisteZeigen(); beutel.neu(); });
        b.append(ctx.einhorn(1 - ctx.figur(), { pose: "steh", gross: 200 }).knoten);
        leiste.append(b);
      }
    }
    function setze(neu) {
      aufraeumen?.();
      aufraeumen = null;
      platz.innerHTML = "";
      modus = neu;
      k.dataset.modus = neu;
      beutel.neu();
      dekoZeigen();
      if (neu === "raum") { leisteZeigen(); return; }
      aufraeumen = { putzen, futter: fuettern, anziehen, deko: schmuecken }[neu]();
      if (modus !== neu) return;
    }
    return {
      knoten: k,
      nach() {
        tierBauen();
        gaesteBauen();
        setze("raum");
        ctx.sagen("stallbox", { eigen: true });
      },
      groesse(w, h) { masse = { w, h }; k.style.setProperty("--kurz", `${Math.min(masse.w, masse.h * 1.25)}px`); },
      zeichne() { if (modus === "anziehen") anziehenNeu?.(); else tier?.aussehen(ctx.aussehen(ctx.figur())); dekoZeigen(); },
      weg() { aufraeumen?.(); aufraeumen = null; },
      tipp: () => ({ raum: "stallbox", putzen: "putzen", futter: "futter", anziehen: "anziehen", deko: "schmuecken" }[modus]),
      fuerPruefung: { setze, modus: () => modus },
    };
  }

  // ==========================================================================
  // Die Karte der Insel
  // ==========================================================================
  const GEGENDFARBE = { wald: "#9fcf74", frost: "#eaf4fc", sturm: "#a9bd92", feuer: "#8f6a5e", schloss: "#8b7aa8", strand: "#f3dfa9", fluester: "#4f9c94", raeuber: "#8fb060", zucker: "#f6bcd4", grotte: "#a99be0", burg: "#c2bfb2", mine: "#c9965e", garten: "#a98058", stern: "#6f7fd0", dorf: "#d9c08a" };
  const KRONE = { frost: "#b9d3ea", feuer: "#5d4038", schloss: "#5d4c80", sturm: "#7d8f6c", strand: "#7fae5c", fluester: "#7f8fe0", raeuber: "#3f7a3a", zucker: "#e0709c", grotte: "#7a63c8", burg: "#7f8a6a", mine: "#a05f38", garten: "#4f9a48", stern: "#3f4a9e" };
  const LICHT = { frost: "#e3f0fb", feuer: "#7a564c", schloss: "#7a68a0", sturm: "#98a986", strand: "#9cc777", fluester: "#b9c3ff", raeuber: "#5f9a4a", zucker: "#ffd3e2", grotte: "#b7a4f2", burg: "#a3ad86", mine: "#cf8f58", garten: "#83c26c", stern: "#8f9bef" };
  function karte(ctx, { bu, zu, ortInfo, naechster }) {
    const k = el("div", "ei-inselkarte");
    const blatt = el("div", "ei-inselkarte-blatt");
    const { W } = bu;
    const P = 8;
    const c = el("canvas");
    c.width = W.breit * P;
    c.height = W.hoch * P;
    const g = c.getContext("2d");
    const bei = (x, y) => (x < 0 || y < 0 || x >= W.breit || y >= W.hoch ? " " : W.fest[y * W.breit + x]);
    const mal = (ist, farbeF, r) => { for (let y = 0; y < W.hoch; y += 1) for (let x = 0; x < W.breit; x += 1) if (ist(x, y)) { g.fillStyle = farbeF(x, y); g.beginPath(); g.arc((x + 0.5) * P, (y + 0.5) * P, r * P, 0, 7); g.fill(); } };
    const landF = (x, y) => bei(x, y) !== " ";
    mal(landF, () => "rgba(255,255,255,.55)", 1.5);
    mal(landF, () => "#f3dfa9", 1.05);
    mal((x, y) => landF(x, y) && bu.landschaft(x, y) !== "strand", (x, y) => GEGENDFARBE[bu.landschaft(x, y)] || GEGENDFARBE.wald, 0.92);
    mal((x, y) => bei(x, y) === ":", () => "#e2c48c", 0.62);
    mal((x, y) => bei(x, y) === "~", () => "#6cc3e8", 0.86);
    mal((x, y) => bei(x, y) === "~", () => "#8fd6f2", 0.5);
    mal((x, y) => bei(x, y) === "!", () => "#ff8a3c", 0.8);
    mal((x, y) => bei(x, y) === "#", (x, y) => KRONE[bu.landschaft(x, y)] || "#5f9a48", 0.66);
    // Ein Licht auf jeder zweiten Krone, damit der Wald nach Bäumen aussieht.
    mal((x, y) => bei(x, y) === "#" && (x + y * 3) % 2 === 0, (x, y) => LICHT[bu.landschaft(x, y)] || "#7db85f", 0.36);
    blatt.append(c);
    const stelle = (e, x, y) => { e.style.left = `${(x / W.breit) * 100}%`; e.style.top = `${(y / W.hoch) * 100}%`; return e; };
    for (const q of W.orte) {
      const info = ortInfo(q.ort);
      const b = knopf(`ei-kartenort${info.auf === false ? " ist-zu" : ""}${L.WELTEN[naechster]?.id === q.ort ? " ist-naechster" : ""}`, q.ort, () => { B.klang("nimm"); zu(); bu.gehe(q.ort); });
      b.dataset.ort = q.ort;
      b.append(q.ort === "bruecke" && !info.offen ? B.ding("haeuser2", 13) : B.ding(...ctx.ortBild(q.ort)));
      if (info.auf === false) b.append(el("span", "ei-schloss"));
      else if (info.alle) { const s = el("span", "ei-kartensterne"); s.append(el("span", "ei-stern ist-voll"), el("b", "", String(info.sterne))); b.append(s); }
      blatt.append(stelle(b, q.x, q.y - 0.8));
    }
    W.spieler.forEach((p) => { const e = el("span", `ei-kartentier ist-f${p.f}`); e.append(ctx.einhorn(p.f, { pose: "steh", gross: 160 }).knoten); blatt.append(stelle(e, p.x, p.y)); });
    const rolle = el("div", "ei-inselkarte-rolle");
    rolle.append(blatt);
    k.append(rolle, zuKnopf(zu));
    // Hochkant wäre die ganze Karte winzig: Dann ist sie breiter als der
    // Schirm und lässt sich schieben – am Anfang steht das Einhorn in der Mitte.
    let geschoben = false;
    return {
      knoten: k,
      nach() { ctx.sagen("ortkarte", { eigen: true }); },
      groesse() {
        const [w, h] = [k.clientWidth - 12, k.clientHeight - 24];
        const ganz = Math.min(w / W.breit, h / W.hoch);
        const f = w < h ? Math.min((h / W.hoch) * 0.94, ganz * 1.9) : ganz;
        blatt.style.width = `${W.breit * f}px`;
        blatt.style.height = `${W.hoch * f}px`;
        if (geschoben || w <= 0) return;
        geschoben = true;
        const p = W.spieler[ctx.figur() ?? 0];
        rolle.scrollLeft = p.x * f - w / 2;
        // Liegt der nächste Ort ausserhalb, fährt die Karte gleich hin – so
        // sieht man auch, dass sie sich schieben lässt.
        const q = W.orte.find((x) => x.ort === L.WELTEN[naechster]?.id);
        if (!q || Math.abs(q.x * f - rolle.scrollLeft - w / 2) < w / 2 - 30) return;
        const uhr = window.setTimeout(() => rolle.scrollTo({ left: q.x * f - w / 2, behavior: ctx.B.ruhig() ? "auto" : "smooth" }), 900);
        rolle.addEventListener("pointerdown", () => window.clearTimeout(uhr), { once: true });
      },
      tipp: () => "ortkarte",
    };
  }

  window.EinhornStall = { stall, laden, karte, GRUPPEN, GESCHENK, WAND, warenbild, zuTeil };
})();
