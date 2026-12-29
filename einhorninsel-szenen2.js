/*
 * Einhorninsel – die Knobelorte der Geheimen Insel im Bild:
 *   grotte   sechs Kristalle, sechs Töne: zusammen ein Lied spielen
 *   baecker  Torten stapeln, backen und verzieren
 *   palast   Spiegel drehen, bis das Licht die Blüte trifft
 *
 * Die Regeln stehen in einhorninsel-geheim.js. Hier geht es nur ums Sehen,
 * Hören und Tippen. Auf einem Gerät zu zweit (oder allein) liegt alles offen
 * da; auf zwei Geräten sieht jede, was die ANDERE tun muss.
 */
(() => {
  const SZ = window.EinhornSzenen;
  const B = window.EinhornBild;
  const L = window.EinhornLogik;
  const { el } = B;
  const { knopf, kurz, funken } = SZ;
  const WER = ["Rosa", "Orange"];
  // Wer darf hier tippen? Auf einem Gerät beide, sonst nur das eigene Einhorn.
  const darf = (ctx, figur) => !ctx.zuschauer() && (ctx.allein() || ctx.figur() === figur);
  // Sieht dieses Gerät, was Einhorn «figur» tun muss?
  const sieht = (ctx, figur) => ctx.allein() || ctx.zuschauer() || ctx.figur() !== figur;

  // ==========================================================================
  // Die Klanggrotte
  // ==========================================================================
  const TONFARBE = ["#ff5f7e", "#ff9d3c", "#ffd93b", "#4fd37a", "#45b6ff", "#b07bff"];
  const HOCH = [0, 2, 4, 5, 7, 9].map((h) => 2 ** (h / 12));
  const kristall = (t) => `<svg viewBox="20 2 68 144" aria-hidden="true"><g stroke="rgba(255,255,255,.75)" stroke-width="2" stroke-linejoin="round"><path d="M24 62L34 48L44 64L40 142H26Z" fill="color-mix(in srgb, ${TONFARBE[t]} 70%, #2b1a55)"/><path d="M60 58L74 42L84 62L78 142H60Z" fill="color-mix(in srgb, ${TONFARBE[t]} 78%, #2b1a55)"/><path d="M34 34L52 6L68 36L64 142H38Z" fill="${TONFARBE[t]}"/><path d="M34 34L52 6L50 40L46 142H38Z" fill="color-mix(in srgb, ${TONFARBE[t]} 55%, #fff)"/><path d="M52 6L68 36L50 40Z" fill="color-mix(in srgb, ${TONFARBE[t]} 35%, #fff)"/></g></svg>`;
  function grotte(ctx, k0) {
    ctx.hintergrund("b-grotte", { py: 0.6 });
    const wirt = el("div", `ei-grotte ist-${k0.art}`);
    const oben = el("div", "ei-lied");
    const reihe = el("div", "ei-kristalle");
    const lichter = el("div", "ei-lichter ei-grottenlichter");
    if (k0.reihen.length > 1) k0.reihen.forEach(() => lichter.append(el("i")));
    const ohr = knopf("ei-klangknopf", "Die Töne noch einmal hören", () => { vorspielen(stand); });
    ohr.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 38H36L58 18V82L36 62H18Z" fill="#fff"/><path d="M68 34C76 44 76 56 68 66M78 24C92 40 92 60 78 76" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>';
    const tasten = [0, 1, 2, 3, 4, 5].map((t) => {
      const f = t % 2;
      const b = knopf(`ei-kristall ist-f${f}${darf(ctx, f) ? "" : " ist-fremd"}`, `Kristall ${t + 1}`, null);
      b.dataset.t = String(t);
      b.style.setProperty("--farbe", TONFARBE[t]);
      b.innerHTML = kristall(t);
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); schlage(t); });
      b.addEventListener("click", (e) => { if (e.detail === 0) schlage(t); });
      reihe.append(b);
      return b;
    });
    const igel = B.ding("tierchen", 7, "ei-klangigel");
    wirt.append(oben, reihe, igel);
    if (k0.art === "echo") wirt.append(lichter);
    wirt.append(ohr);
    ctx.feld.append(wirt);
    let stand = k0;
    let gesehen = k0.nr;
    const uhren = [];
    let weg = false;
    let spielt = false;
    const spaeter = (fn, ms) => uhren.push(window.setTimeout(() => { if (!weg) fn(); }, ms));
    const halt = () => { uhren.splice(0).forEach((u) => window.clearTimeout(u)); spielt = false; wirt.classList.remove("ist-vorspiel"); };
    const ton = (t) => B.klang("kristall", { hoehe: HOCH[t] });
    const leuchte = (t, wie = "ist-an") => { kurz(tasten[t], wie, 420); };
    function schlage(t) {
      if (stand.geschafft || !darf(ctx, t % 2)) return;
      if (spielt) halt();
      ton(t);
      leuchte(t);
      ctx.zug(`T${t}`, t % 2);
    }
    const toene = (x) => (Array.isArray(x) ? x : [x]);
    // Vorspielen: Beim Echo leuchten die Kristalle auf – auf zwei Geräten
    // später nur noch die der anderen.
    function vorspielen(k) {
      halt();
      if (k.geschafft) return;
      spielt = true;
      wirt.classList.add("ist-vorspiel");
      const r = k.reihen[k.runde];
      const ab = k.art === "echo" ? 0 : k.stelle;
      const takt = k.art === "echo" ? 620 : 430;
      const bis = k.art === "echo" ? r.length : Math.min(r.length, ab + 8);
      for (let i = ab; i < bis; i += 1) spaeter(() => toene(r[i]).forEach((t) => { ton(t); if (k.sicht !== "andere" || sieht(ctx, t % 2)) leuchte(t); else kurz(wirt, "ist-frage", 420); }), 260 + (i - ab) * takt);
      spaeter(halt, 260 + (bis - ab) * takt);
    }
    // Das Lied als Kugelreihe: Die Farbe sagt, welcher Kristall drankommt.
    let gezeichnet = "";
    function kugeln(k) {
      if (k.art === "echo") return;
      const r = k.reihen[0];
      const klein = ctx.masse().hochkant ? 5 : 7;
      const von = Math.max(0, Math.min(k.stelle - 1, r.length - klein));
      const jetzt = `${von}|${k.stelle}|${k.halb}|${k.geschafft}|${klein}`;
      if (jetzt === gezeichnet) return;
      gezeichnet = jetzt;
      oben.innerHTML = "";
      for (let i = von; i < Math.min(r.length, von + klein); i += 1) {
        const paar = toene(r[i]);
        const p = el("span", `ei-note${i < k.stelle ? " ist-da" : ""}${i === k.stelle && !k.geschafft ? " ist-jetzt" : ""}${paar.length > 1 ? " ist-paar" : ""}`);
        paar.forEach((t) => {
          const n = el("i");
          const offen = i < k.stelle || (k.sicht === "andere" ? sieht(ctx, t % 2) : !k.versteckt[i]);
          if (offen) n.style.setProperty("--farbe", TONFARBE[t]); else { n.className = "ist-zu"; n.textContent = k.sicht === "andere" ? "?" : "♪"; }
          if (k.halb === t && i === k.stelle) n.classList.add("ist-gespielt");
          p.append(n);
        });
        oben.append(p);
      }
    }
    return {
      anfang() { ctx.sagen(`z_grotte${k0.e}`); if (k0.art === "echo") spaeter(() => vorspielen(stand), 2400); },
      zeichne(k) {
        stand = k;
        kugeln(k);
        [...lichter.children].forEach((i, n) => i.classList.toggle("ist-an", n < k.runde || k.geschafft));
        const soll = k.geschafft ? [] : toene(k.reihen[k.runde][k.stelle]);
        // Im Lied mit offenen Kugeln wippt der Kristall, der drankommt.
        tasten.forEach((b, t) => b.classList.toggle("ist-dran", k.art === "lied" && soll.includes(t) && t !== k.halb && (k.sicht === "alle" ? !k.versteckt[k.stelle] : false)));
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        const l = k.letztes;
        const meins = darf(ctx, l.figur);
        if (!meins) { ton(l.ton); leuchte(l.ton); }
        if (l.art === "falsch") { B.klang("boing"); kurz(tasten[l.ton], "ist-nein", 500); kurz(oben, "ist-nein", 500); if (k.art === "echo") spaeter(() => vorspielen(stand), 900); }
        else funken(tasten[l.ton], TONFARBE[l.ton], 9);
        if (l.art === "runde" && !k.geschafft) { spaeter(() => B.klang("glitzer"), 300); kurz(igel, "ist-froh", 900); spaeter(() => vorspielen(stand), 1500); }
        if (k.geschafft) {
          // Zum Schluss klingt alles noch einmal, und die Grotte leuchtet auf.
          halt();
          wirt.classList.add("ist-geschafft");
          igel.classList.add("ist-tanzt");
          const r = k.reihen[k.reihen.length - 1];
          const takt = k.art === "lied" ? 210 : 260;
          r.forEach((x, i) => spaeter(() => toene(x).forEach((t) => { ton(t); leuchte(t); }), 500 + i * takt));
          spaeter(() => { B.klang("doppelbogen"); tasten.forEach((b, t) => { leuchte(t); funken(b, TONFARBE[t], 14); }); }, 700 + r.length * takt);
        }
      },
      groesse() { gezeichnet = ""; kugeln(stand); },
      get jubelNach() { return stand.art === "lied" ? 1700 + stand.reihen[0].length * 210 : 3000; },
      tipp: (k) => (k.sicht === "andere" && !ctx.allein() ? "t_grotte2" : "t_grotte"),
      weg() { weg = true; halt(); },
      fuerPruefung: { vorspielen: () => vorspielen(stand) },
    };
  }
  grotte.einSicht = true;

  // ==========================================================================
  // Die Zauberbäckerei
  // ==========================================================================
  // Eine Torte aus Schichten; null heisst: Das weiss nur die andere.
  function torte(schichten, deko, klasse = "") {
    const t = el("span", `ei-torte ${klasse}`.trim());
    t.style.setProperty("--n", String(Math.max(1, schichten.length)));
    schichten.forEach((x, i) => { const s = el("span", `ei-schicht${x === null ? " ist-zu" : ""}`); s.style.setProperty("--i", String(i)); if (x === null) s.append(el("b", "", "?")); else s.append(B.ding("torte", x)); t.append(s); });
    if (deko.length) { const d = el("span", "ei-tortendeko"); deko.forEach((x) => d.append(x === null ? el("b", "", "?") : B.ding("torte", 8 + x))); t.append(d); }
    return t;
  }
  function baecker(ctx, k0) {
    ctx.hintergrund("b-backstube", { py: 0.9 });
    const wirt = el("div", `ei-backen${ctx.allein() ? " ist-beide" : ""}`);
    const zettel = knopf("ei-bestellung", "Die Bestellung noch einmal ansehen", () => { if (stand.sicht === "merken") zeigen(2600); });
    const tisch = el("div", "ei-backtisch");
    const ofen = el("div", "ei-ofen");
    const unten = el("div", "ei-backregal");
    wirt.append(zettel, tisch, ofen, unten);
    ctx.feld.append(wirt);
    let stand = k0;
    let gesehen = k0.nr;
    let zettelAlt = "";
    let regalAlt = "";
    let tischAlt = "";
    let offenBis = 0;
    let uhr = 0;
    let weg = false;
    const kunde = [["tierchen", 1], ["murr2", 4], ["tierchen", 6], ["raeuber", 1], ["gross", 5]];
    // Beim Merken liegt die Bestellung nur kurz offen da.
    function zeigen(ms) { offenBis = Date.now() + ms; zettelAlt = ""; bestellung(stand); window.clearTimeout(uhr); uhr = window.setTimeout(() => { if (!weg) { zettelAlt = ""; bestellung(stand); } }, ms + 30); }
    function bestellung(k) {
      const t = k.torten[k.runde];
      const zu = k.sicht === "merken" && Date.now() > offenBis && !k.geschafft;
      const jetzt = `${k.runde}|${zu}|${k.geschafft}`;
      if (jetzt === zettelAlt) return;
      zettelAlt = jetzt;
      zettel.innerHTML = "";
      zettel.classList.toggle("ist-zu", zu);
      zettel.append(B.ding(...kunde[(k.e + k.runde) % kunde.length], "ei-backkunde"));
      const von = (x) => (k.regal[0].includes(x) ? 0 : 1);
      const offen = (f) => k.geschafft || k.sicht !== "andere" || sieht(ctx, f);
      if (zu) { const f = el("b", "ei-zettelfrage", "?"); zettel.append(f); return; }
      zettel.append(torte(t.schichten.map((x) => (offen(von(x)) ? x : null)), t.deko.map((x, i) => (offen((i + 1) % 2) ? x : null)), "ist-klein"));
    }
    const dranDeko = (k) => !k.backt && k.gebaut.length >= k.torten[k.runde].schichten.length;
    function regal(k) {
      const deko = dranDeko(k);
      const jetzt = `${deko}|${k.backt}|${k.geschafft}|${deko ? k.deko.length % 2 : 0}|${k.raus}`;
      if (jetzt === regalAlt) return;
      regalAlt = jetzt;
      unten.innerHTML = "";
      unten.className = `ei-backregal${deko ? " ist-deko" : ""}${k.backt ? " ist-ofen" : ""}`;
      if (k.geschafft) return;
      const figuren = ctx.allein() ? [0, 1] : [ctx.figur()];
      if (k.backt) {
        // Der Ofen: Beide drücken, wenn der Zeiger im goldenen Feld ist.
        figuren.forEach((f) => { const b = knopf(`ei-ofenknopf ist-f${f}${k.raus[f] ? " ist-fertig" : ""}`, "Aus dem Ofen holen", null); b.append(B.ding("torte", 14)); b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (!darf(ctx, f) || stand.raus[f] || !stand.backt) return; const gut = imGold(); B.klang(gut ? "nimm" : "tipp"); ctx.zug(gut ? "R1" : "R0", f); }); unten.append(b); });
        return;
      }
      figuren.forEach((f) => {
        const brett = el("div", `ei-backbrett ist-f${f}`);
        const zahl = deko ? [0, 1, 2, 3] : k.regal[f];
        zahl.forEach((x) => {
          const b = knopf("ei-backware", deko ? "Obendrauf" : "Tortenboden", () => { if (!darf(ctx, f) || stand.geschafft || stand.backt) return; B.klang("tipp"); kurz(b, "ist-froh", 350); ctx.zug(`${deko ? "D" : "S"}${x}`, f); });
          b.dataset.x = String(x);
          b.append(B.ding("torte", deko ? 8 + x : x));
          brett.append(b);
        });
        if (deko) brett.classList.toggle("ist-wartet", (k.deko.length + 1) % 2 !== f);
        unten.append(brett);
      });
    }
    function bauen(k) {
      const jetzt = `${k.runde}|${k.gebaut}|${k.deko}|${k.geschafft}|${k.backt}`;
      if (jetzt === tischAlt) return;
      tischAlt = jetzt;
      tisch.innerHTML = "";
      const t = k.torten[k.runde];
      const fertig = k.geschafft;
      const x = torte(fertig ? t.schichten : k.gebaut, fertig ? t.deko : k.deko);
      [x, tisch].forEach((e) => e.style.setProperty("--n", String(t.schichten.length)));
      tisch.append(B.ding("torte", 12, "ei-tortenplatte"), x);
      tisch.classList.toggle("ist-drin", k.backt);
    }
    // Der Ofenzeiger läuft auf jedem Gerät für sich hin und her.
    const zeiger = el("i", "ei-ofenzeiger");
    const gold = el("i", "ei-ofengold");
    const skala = el("span", "ei-ofenskala");
    skala.append(gold, zeiger);
    const ofenBild = [B.ding("torte", 13), B.ding("torte", 14)];
    ofen.append(...ofenBild, skala);
    const [GA, GB] = k0.e >= 4 ? [0.6, 0.86] : [0.56, 0.9];
    gold.style.left = `${GA * 100}%`;
    gold.style.width = `${(GB - GA) * 100}%`;
    const wo = () => { const t = (performance.now() / (k0.e >= 4 ? 2300 : 2900)) % 1; return t < 0.5 ? t * 2 : 2 - t * 2; };
    const imGold = () => { const x = wo(); return x > GA - 0.03 && x < GB + 0.03; };
    let rahmen = 0;
    const lauf = () => { if (weg) return; rahmen = window.requestAnimationFrame(lauf); if (!stand.backt) return; zeiger.style.left = `${wo() * 100}%`; ofen.classList.toggle("ist-gold", imGold()); };
    rahmen = window.requestAnimationFrame(lauf);
    return {
      anfang() { ctx.sagen(`z_baecker${k0.e}`); if (k0.sicht === "merken") zeigen(6500); },
      zeichne(k) {
        const vorher = stand;
        stand = k;
        if (k.runde !== vorher.runde && k.sicht === "merken") zeigen(5200);
        bestellung(k);
        regal(k);
        bauen(k);
        ofen.classList.toggle("ist-da", k.backt);
        if (k.nr === gesehen) return;
        gesehen = k.nr;
        const l = k.letztes;
        const x = tisch.querySelector(".ei-torte");
        if (l.art === "schicht") { B.klang("stapel"); B.klang("nimm", { hoehe: 1 + k.gebaut.length * 0.09 }); kurz(x, "ist-plumps", 450); if (k.backt) { B.klang("feuer"); ctx.sagen("t_ofen"); } else if (dranDeko(k)) ctx.sagen("t_deko"); }
        else if (l.art === "falsch" || l.art === "falschdeko") { B.klang("boing"); kurz(tisch, "ist-nein", 500); funken(tisch, "#fff3d6", 8); }
        else if (l.art === "raus") { B.klang("richtig"); }
        else if (l.art === "gebacken") { B.klang("fertig"); funken(tisch, "#ffd23f", 18); if (dranDeko(k)) ctx.sagen("t_deko"); }
        else if (l.art === "verbrannt") { B.klang("puff"); kurz(ofen, "ist-nein", 500); }
        else if (l.art === "deko") { B.klang("glitzer"); funken(tisch, "#ff9ecb", 10); }
        else if (l.art === "torte") { B.klang("fertig"); funken(tisch, "#ffd23f", 20); funken(tisch, "#ff9ecb", 16); if (!k.geschafft) ctx.ausrufen("Nächste Torte!", "ist-gold"); }
        if (k.geschafft) { wirt.classList.add("ist-geschafft"); ctx.konfetti(tisch); }
      },
      groesse() { regalAlt = ""; regal(stand); },
      jubelNach: 2400,
      tipp: (k) => (k.backt ? "t_ofen" : dranDeko(k) ? "t_deko" : k.sicht === "andere" && !ctx.allein() ? "t_baecker2" : k.sicht === "merken" ? "t_baecker3" : "t_baecker"),
      weg() { weg = true; window.clearTimeout(uhr); window.cancelAnimationFrame(rahmen); },
      fuerPruefung: { imGold, wo },
    };
  }
  baecker.einSicht = true;

  // ==========================================================================
  // Der Spiegelpalast
  // ==========================================================================
  const LICHT = [["#ffd84a", "#fff6cf"], ["#c07bff", "#f3e2ff"]];
  const RAHMEN = ["#f2639f", "#f58233"];
  const spiegelbild = (wer) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(45 50 50)"><rect x="39" y="3" width="22" height="94" rx="11" fill="${RAHMEN[wer]}"/><rect x="39" y="3" width="22" height="94" rx="11" fill="none" stroke="#fff" stroke-width="3"/><rect x="44" y="9" width="12" height="82" rx="6" fill="#dff3ff"/><path d="M46 20L54 14M46 34L54 28M46 78L54 72" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g><circle cx="50" cy="50" r="7" fill="#fff" stroke="${RAHMEN[wer]}" stroke-width="4"/></svg>`;
  function palast(ctx, k0) {
    ctx.hintergrund("b-palast", { py: 0.7 });
    const wirt = el("div", "ei-palast");
    const brett = el("div", "ei-spiegelsaal");
    const lichter = el("div", "ei-lichter ei-grottenlichter");
    k0.runden.forEach(() => lichter.append(el("i")));
    wirt.append(brett, lichter);
    ctx.feld.append(wirt);
    const { strahl } = L.geheim.spiegel;
    let stand = k0;
    let gesehen = k0.nr;
    let runde = -1;
    let teile = null;
    let sperre = 0;
    let uhr = 0;
    let weg = false;
    // Im Nebel sieht jede nur die Hälfte, in der die andere dreht.
    const imNebel = (saal, x) => saal.nebel && !ctx.allein() && !ctx.zuschauer() && !stand.geschafft && (x < saal.w / 2 ? 1 : 0) === ctx.figur();
    function bauen(k, nr) {
      runde = nr;
      sperre = 0;
      brett.dataset.runde = String(nr);
      const { saal } = k.runden[nr];
      brett.innerHTML = "";
      brett.style.setProperty("--sw", String(saal.w));
      brett.style.setProperty("--sh", String(saal.h));
      brett.classList.toggle("ist-nebel", saal.nebel);
      const setze = (e, x, y) => { e.style.left = `${((x + 0.5) / saal.w) * 100}%`; e.style.top = `${((y + 0.5) / saal.h) * 100}%`; return e; };
      const licht = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      licht.setAttribute("viewBox", `0 0 ${saal.w * 100} ${saal.h * 100}`);
      licht.setAttribute("class", "ei-strahlen");
      brett.append(licht);
      const quellen = saal.quellen.map((q, i) => { const e = setze(el("span", `ei-lichtquelle ist-r${q.r}`), q.x - (q.r === 0 ? 1 : 0), q.y - (q.r === 1 ? 1 : 0)); e.style.setProperty("--farbe", LICHT[i][0]); brett.append(e); return e; });
      const blueten = saal.blueten.map((q, i) => { const e = setze(el("span", "ei-lichtbluete"), q.x, q.y); e.style.setProperty("--farbe", LICHT[i][0]); e.append(B.ding("land2", 12)); brett.append(e); return e; });
      const spiegel = saal.spiegel.map((q, i) => {
        const b = setze(knopf(`ei-lichtspiegel ist-f${q.wer}${darf(ctx, q.wer) ? "" : " ist-fremd"}`, `Spiegel von ${WER[q.wer]}`, null), q.x, q.y);
        b.dataset.i = String(i);
        b.innerHTML = `${spiegelbild(q.wer)}<b>?</b>`;
        const drehe = () => { if (stand.geschafft || Date.now() < sperre) return; if (!darf(ctx, q.wer)) { B.klang("tipp"); kurz(b, "ist-nein", 400); return; } ctx.zug(`D${i}`, q.wer); };
        b.addEventListener("pointerdown", (e) => { e.preventDefault(); drehe(); });
        b.addEventListener("click", (e) => { if (e.detail === 0) drehe(); });
        brett.append(b);
        return b;
      });
      teile = { saal, licht, quellen, blueten, spiegel, winkel: saal.spiegel.map((_, i) => (k.runden[nr].lagen[i] ? 90 : 0)) };
      void quellen;
      if (saal.nebel) for (const s of [0, 1]) { const n = el("span", `ei-spiegelnebel ist-${s}`); n.style.width = `${((s ? Math.floor(saal.w / 2) : Math.ceil(saal.w / 2)) / saal.w) * 100}%`; teile[`nebel${s}`] = n; brett.append(n); }
    }
    function malen(lagen) {
      const { saal, licht, blueten, spiegel, winkel } = teile;
      licht.innerHTML = saal.quellen.map((_, nr) => {
        const { weg: punkte } = strahl(saal, lagen, nr);
        // Was im Nebel liegt, sieht man nicht – der Strahl hört dort auf.
        const stuecke = [[]];
        punkte.forEach((p, i) => {
          if (i) { const v = punkte[i - 1]; const mx = (v.x + p.x) / 2; if (imNebel(saal, mx)) { if (stuecke[stuecke.length - 1].length) stuecke.push([]); return; } if (!stuecke[stuecke.length - 1].length) stuecke[stuecke.length - 1].push(v); }
          if (i || !imNebel(saal, p.x)) stuecke[stuecke.length - 1].push(p);
        });
        return stuecke.filter((s) => s.length > 1).map((s) => { const d = s.map((p, i) => `${i ? "L" : "M"}${p.x * 100 + 50} ${p.y * 100 + 50}`).join(""); return `<path d="${d}" stroke="${LICHT[nr][0]}" stroke-opacity=".38" stroke-width="34"/><path d="${d}" stroke="${LICHT[nr][0]}" stroke-width="15"/><path class="ei-strahl-lauf" d="${d}" stroke="${LICHT[nr][1]}" stroke-width="7"/>`; }).join("");
      }).join("");
      saal.quellen.forEach((_, nr) => { const an = strahl(saal, lagen, nr).ziel && !imNebel(saal, saal.blueten[nr].x); if (an && !blueten[nr].classList.contains("ist-an")) { B.klang("glitzer"); funken(blueten[nr], LICHT[nr][0], 14); } blueten[nr].classList.toggle("ist-an", an); });
      spiegel.forEach((b, i) => {
        // Immer in dieselbe Richtung weiterdrehen, nie zurückschnellen.
        const soll = lagen[i] ? 90 : 0;
        if ((winkel[i] % 180) !== soll) winkel[i] += 90;
        b.firstElementChild.style.transform = `rotate(${winkel[i]}deg)`;
        b.classList.toggle("ist-unsicher", imNebel(saal, saal.spiegel[i].x));
      });
      [0, 1].forEach((s) => teile[`nebel${s}`]?.classList.toggle("ist-da", imNebel(saal, s ? saal.w - 1 : 0)));
    }
    return {
      anfang() { ctx.sagen(`z_palast${k0.e}`); },
      zeichne(k) {
        const neu = k.nr !== gesehen;
        gesehen = k.nr;
        stand = k;
        if (runde < 0) bauen(k, k.runde);
        if (k.runde !== runde && neu) {
          // Der Saal leuchtet auf – erst dann kommt der nächste.
          const alt = k.runden[runde];
          const lagen = [...alt.richtig];
          sperre = Date.now() + 1700;
          malen(lagen);
          fertig();
          window.clearTimeout(uhr);
          uhr = window.setTimeout(() => { if (weg) return; brett.classList.remove("ist-hell"); bauen(stand, stand.runde); malen(stand.lagen); groesse(); }, 1650);
          return;
        }
        if (k.runde !== runde) { bauen(k, k.runde); groesse(); }
        malen(k.lagen);
        [...lichter.children].forEach((i, n) => i.classList.toggle("ist-an", n < k.runde || k.geschafft));
        if (!neu) return;
        if (k.letztes.art === "dreht") B.klang("dreh");
        if (k.geschafft) fertig();
      },
      groesse, jubelNach: 2300,
      tipp: () => (teile?.saal.nebel && !ctx.allein() ? "t_palast2" : "t_palast"),
      weg() { weg = true; window.clearTimeout(uhr); },
    };
    function fertig() {
      brett.classList.add("ist-hell");
      B.klang("doppelbogen");
      [...lichter.children].forEach((i, n) => i.classList.toggle("ist-an", n < stand.runde || stand.geschafft));
      teile.blueten.forEach((b, i) => funken(b, LICHT[i][0], 20));
      teile.spiegel.forEach((b, i) => window.setTimeout(() => { if (!weg) kurz(b, "ist-froh", 500); }, i * 70));
    }
    function groesse() {
      const { w: sw, h: sh } = stand.runden[runde < 0 ? 0 : runde].saal;
      const breit = ctx.feld.clientWidth;
      const hoch = ctx.feld.clientHeight;
      if (!breit || !hoch) return;
      const c = Math.floor(Math.min((breit - 90) / sw, (hoch - 104) / sh, 132));
      brett.style.setProperty("--c", `${Math.max(30, c)}px`);
    }
  }
  palast.einSicht = true;

  Object.assign(SZ, { grotte, baecker, palast });
})();
