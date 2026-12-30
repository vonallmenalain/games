/*
 * vier.js – Der Rahmen der Spiele zu viert: vier Kinder, zwei Tablets.
 * ---------------------------------------------------------------------------
 * Er sitzt auf dem Rahmen der Spiele zu zweit (zwei.js: Menü, Code, Raum,
 * Verbindung) und bringt dazu, was alle Spiele zu viert gleich haben:
 *
 *   Plätze     Jedes Kind sucht sich ein Tier aus, links und rechts an jedem
 *              Tablet, und ob es leicht oder knifflig sein soll. Wo niemand
 *              sitzt, spielt Robi, der Computer.
 *   Karte      Die Etappen mit ihren Sternen. Gemerkt auf beiden Tablets.
 *   Bereit     Jede sieht ihre Aufgabe und drückt ihren Knopf. Erst wenn
 *              alle bereit sind, geht es los.
 *   Runde      Tablet a rechnet die Welt, Tablet b schickt, was seine zwei
 *              Kinder tun, und zeigt dieselbe Welt (unten, «Die Leitung»).
 *   Ergebnis   Sterne für das ganze Team, keine Rangliste.
 *   Platztausch  Nach jeder zweiten Runde tauschen zwei Kinder den Platz.
 *
 * Der Ablauf steht als Züge in der Datenbank (vier-kern.js), er überlebt also
 * jedes Neuladen. Nichts wartet je auf jemanden, der weg ist: Fehlt das andere
 * Tablet, steht da ein Weg weiter («Allein weiter», «Zur Karte»).
 *
 * Was ein Spiel mitbringt (LernappVier.starte):
 *
 *   logik       das Spiel ohne Bild (eigene Datei, ohne document – sie läuft
 *               auch in Node, scripts/pruefen.mjs):
 *     id, titel, seite
 *     etappen     [{ name, symbol, satz?, … }] – satz: was am Anfang gesagt
 *                 wird (id aus saetze)
 *     saetze      { id: "Text" } für die Stimme (scripts/vier-stimme.mjs)
 *     takt        Sekunden je Schritt (Vorgabe 1/30)
 *     plan({ etappe, saat, leute })   alles, was in der Runde fest steht. Muss
 *                 { etappe, saat, leute } enthalten; leute[platz] =
 *                 { art: "kind"|"computer", tier, stufe: 0|1, farbe }. Auf
 *                 beiden Tablets gleich – aus der Saat, nie Math.random.
 *     neu(plan)   die Welt am Anfang: reines JSON, klein (Ziel unter 1500
 *                 Zeichen), denn sie geht zwölfmal in der Sekunde hinaus
 *     schritt(plan, w, ein, dt)   ein Schritt; ein[platz] ist, was dieses Kind
 *                 gerade tut (setze) – null, solange noch nichts kam. Ist die
 *                 Runde aus: w.ende = { sterne: 0…3, punkte, warte? (ms) }
 *     ereignis(plan, w, platz, art, daten)   etwas, das einmal geschieht
 *     computer(plan, w, platz, merk, dt)   was Robi tut: { s, e: [[art, …]] }
 *                 oder null. merk gehört ihm. Er sieht nur, was ein Kind sähe.
 *     mische(plan, a, b, f)   (wenn es eines gibt) die Welt zwischen zwei
 *                 Ständen, 0 = a, 1 = b – damit es am Tablet b rund läuft
 *   stand       "?v=1", die Nummer der eigenen Bilder
 *   unter       der Satz im Menü
 *   held        Bild im Menü («schloss/kachel»)
 *   grund       Hintergrund von Plätzen, Karte und Bereit («schloss/karte»)
 *   musik       { karte, runde } – Namen von Aufnahmen, runde auch (etappe) =>
 *   rolle(platz, plan)   { symbol | knoten, text } – die Aufgabe auf «Bereit»
 *   buehne(ctx) → { zeichne(w, dt, jetzt), effekt?(art, daten, w), start?(),
 *                   ende?(w), halt?() } – baut sich in ctx.wirt
 *
 * ctx: wirt, plan, leute, meine (die zwei Plätze dieses Tablets, links und
 * rechts), sitz ("a"|"b"), allein, gastgeber, W (vier-werk.js), K
 * (vier-kern.js), stand, ruhig,
 *   setze(platz, wert)        was dieses Kind gerade tut (Halten, Richtung …):
 *                             klein, JSON; der letzte Wert gilt
 *   ereignis(platz, art, …)   etwas, das einmal geschieht; kommt sicher an
 *   eigen(platz)              was dieses Tablet zuletzt gesetzt hat – sofort
 *   offen()                   eigene Ereignisse, die noch unterwegs sind
 *   sprich(id, { hier, hinten })   nur ein Tablet redet (a) – ausser hier
 *   klang(art, …)
 *
 * Die Leitung: a schreibt partie/<raum>/live/<nr>-1 (die Welt), b schreibt
 * <nr>-2 (was seine Kinder tun, mit allen Ereignissen, die a noch nicht
 * bestätigt hat). Beides sind «letzter Stand gilt»-Werte – geht einer
 * verloren, sagt der nächste alles.
 */
(() => {
  "use strict";

  const Z = window.LernappZwei;
  const K = window.LernappVierKern;
  const W = window.LernappVierWerk;
  if (!Z || !K || !W) return;
  const { el } = W;

  const SENDEN_MS = 80;         // so oft geht die Welt hinaus
  const SENDEN_GAST_MS = 55;    // so oft, was die Kinder am Tablet b tun
  const HERZ_MS = 700;          // auch wenn sich nichts tut
  const STILL_MS = 2600;        // so lange still: Die Welt wartet
  const FEHLT_MS = 4200;        // so lange still: Es steht da
  const VERZUG_MS = 130;        // so weit hinten zeigt b die Welt, damit sie rund läuft
  const VORLAUF_MS = 3000;
  const SICHERN_MS = 1000;
  const WELT_GILT_MS = 15 * 60 * 1000;
  const ALLEIN = "zusammen";
  const TEST = Boolean(Z.test);

  const lies = (k, d) => { try { const t = JSON.parse(localStorage.getItem(k) || "null"); return t ?? d; } catch { return d; } };
  const schreib = (k, w) => { try { localStorage.setItem(k, JSON.stringify(w)); } catch { /* voll oder gesperrt */ } };
  const anderer = (sitz) => (sitz === "a" ? "b" : "a");

  /*
   * Knöpfe für Kinderhände: Sie wirken beim Berühren, nicht erst beim
   * Loslassen. Ein Klick entsteht am iPad nur, wenn ein einziger Finger auf
   * dem Glas ist – hier tippen aber zwei Kinder zugleich.
   */
  function druck(k, tun, { sperre = 0 } = {}) {
    const ab = performance.now() + sperre;
    const los = (e) => {
      if (k.disabled || performance.now() < ab) return;
      // Ein Klick zählt nur von der Tastatur: Nach einem Tipp träfe er sonst
      // den Knopf, der inzwischen an derselben Stelle steht.
      if (e.type === "click" ? e.detail !== 0 : e.button) return;
      tun(e);
    };
    k.addEventListener("pointerdown", los);
    k.addEventListener("click", los);
    return k;
  }
  function knopf(klasse, inhalt, tun, { name = "", sperre = 0 } = {}) {
    const k = el("button", klasse);
    k.type = "button";
    if (name) k.setAttribute("aria-label", name);
    (Array.isArray(inhalt) ? inhalt : [inhalt]).forEach((x) => { if (x) k.append(x); });
    return druck(k, tun, { sperre });
  }
  const ICH = {
    herz: "\u{1F496}", pflanze: "\u{1F331}", stern: "\u2B50", karte: "\u{1F5FA}\uFE0F", leute: "\u{1F465}", schloss: "\u{1F512}",
  };
  function sterneBild(zahl, klasse = "") {
    const s = el("span", `v4-sterne${klasse ? ` ${klasse}` : ""}`);
    for (let i = 0; i < 3; i += 1) s.append(el("span", `v4-stern${i < zahl ? " ist-an" : ""}`, "★"));
    return s;
  }

  function starte(spiel) {
    const L = spiel.logik;
    if (!L || document.body?.dataset?.page !== L.seite) return;
    const N = L.etappen.length;
    const TAKT = L.takt || 1 / 30;
    const sterneKey = `vier.${L.id}.sterne`;
    W.saetzeDazu("vier", K.SAETZE);
    W.saetzeDazu(L.seite, L.saetze, spiel.stand);
    if (spiel.grund) W.bild(spiel.grund, spiel.stand);
    W.tiereLaden();

    const gespeichert = () => { const t = String(lies(sterneKey, "") || ""); return Array.from({ length: N }, (_, i) => Math.min(3, Number(t[i]) || 0)); };
    function merkeSterne(sterne) {
      const alt = gespeichert();
      const neu = alt.map((s, i) => Math.max(s, sterne[i] || 0));
      if (neu.join("") !== alt.join("")) schreib(sterneKey, neu.join(""));
    }

    // Wer zuletzt an diesem Tablet sass, sitzt schon da, wenn es losgeht.
    let vorgewaehlt = "";
    function auto(l, sitz, { raum }) {
      if (!l.kennt[sitz]) return `K${sitz}:${gespeichert().join("")}`;
      if (l.phase !== "platz" || vorgewaehlt === raum) return null;
      const letzte = lies("vier.plaetze", []);
      const [li, re] = K.plaetzeVon(sitz);
      for (const [i, platz] of [[0, li], [1, re]]) {
        const p = letzte?.[i];
        if (!p || K.amPlatz(l, platz).art !== "frei") continue;
        const z = `P${platz}:${p.tier},${p.stufe}`;
        if (K.darf(l, z, sitz)) return z;
      }
      vorgewaehlt = raum;
      return null;
    }

    function held() {
      const b = el("div", "v4-held");
      if (spiel.held) b.style.backgroundImage = `url("/bilder/${spiel.held}.webp${spiel.stand}")`;
      return b;
    }

    // =========================================================================
    function brett({ zug, rahmen, ruhig }) {
      const wurzel = el("div", `v4 v4-${L.id}`);
      const grund = el("div", "v4-grund");
      if (spiel.grund) grund.style.backgroundImage = `url("/bilder/${spiel.grund}.webp${spiel.stand}")`;
      const feld = el("div", "v4-feld");
      const tafel = el("div", "v4-tafel");
      const zahl = el("div", "v4-zahl");
      zahl.setAttribute("aria-hidden", "true");
      const oben = el("div", "v4-oben");
      const frage = el("div", "v4-frage");
      frage.hidden = true;
      oben.hidden = true;
      wurzel.append(grund, feld, tafel, zahl, oben, frage);
      // Der Ton darf erst nach dem ersten Tipp – am iPad beim Loslassen.
      ["touchend", "pointerup"].forEach((t) => wurzel.addEventListener(t, () => window.LernappKids?.audioKontext?.(), { passive: true }));
      wurzel.addEventListener("contextmenu", (e) => e.preventDefault());

      let B = null;               // das letzte Bild von zwei.js
      let l = null;               // die Lage
      let runde = null;
      let unterschrift = "";
      let phase = "";
      let gesagt = "";
      let seit = 0;               // seit wann diese Tafel steht
      // Gleich nach dem Wechsel gilt kein Tipp: Er war noch fürs Bild davor.
      // Wird dieselbe Tafel nur neu gemalt, wirken die Knöpfe sofort.
      const sperre = (ms) => Math.max(0, seit + ms - performance.now());
      const ich = () => (B?.ich === "b" ? "b" : "a");
      const meine = () => K.plaetzeVon(ich());
      const redet = () => ich() === "a";
      const sage = (ids, wann = {}) => { if (redet()) W.sprich(ids, wann); };
      const farbe = (platz) => l.sitz[platz];
      const amPlatz = (platz) => K.amPlatz(l, platz);
      const figur = (platz, klasse) => W.figurBild(amPlatz(platz).tier, farbe(platz), klasse);
      const farben = (n, platz) => { const f = W.FARBEN[farbe(platz)]; n.style.setProperty("--farbe", f.farbe); n.style.setProperty("--tief", f.tief); n.style.setProperty("--hell", f.hell); return n; };

      // --- Plätze --------------------------------------------------------------
      function platzZeigen() {
        const mein = ich();
        const [li, re] = meine();
        const fertig = l.fertig[mein];
        const drueben = K.plaetzeVon(anderer(mein));
        const s = el("div", "v4-schirm v4-platz");
        const halbe = (platz) => {
          const p = amPlatz(platz);
          const h = farben(el("section", `v4-halb${p.art === "kind" ? " ist-da" : ""}`), platz);
          const gross = el("div", "v4-gross");
          if (p.art === "kind") gross.append(figur(platz, "ist-gross"));
          else gross.append(el("span", "v4-frei", "?"));
          h.append(gross);
          const gitter = el("div", "v4-tiere");
          for (let t = 0; t < 8; t += 1) {
            const belegt = l.leute.some((q) => q !== p && q.art === "kind" && q.tier === t);
            const mich = p.art === "kind" && p.tier === t;
            const k = knopf(`v4-tier${mich ? " ist-gewaehlt" : ""}`, W.figurBild(t, mich ? farbe(platz) : -1), () => {
              W.klang(mich ? "runter" : "nimm");
              zug(mich ? `P${platz}:f` : `P${platz}:${t},${p.art === "kind" ? p.stufe : 0}`);
            }, { name: `${K.TIERE[t]}${mich ? ", gewählt" : ""}` });
            k.disabled = belegt;
            gitter.append(k);
          }
          h.append(gitter);
          const art = el("div", "v4-stufen");
          if (p.art === "kind") art.append(...stufenKnoepfe(platz));
          else { art.append(W.figurBild(K.ROBI, -1, "ist-klein"), el("span", "v4-leise", "Leer? Robi spielt mit.")); }
          h.append(art);
          return h;
        };
        s.append(halbe(li), halbe(re));
        const mitte = el("div", "v4-mitte");
        const da = meine().some((x) => amPlatz(x).art === "kind");
        if (!l.allein) {
          const d = el("div", "v4-drueben");
          d.append(el("span", "v4-leise", "Drüben"));
          drueben.forEach((x) => { const p = amPlatz(x); d.append(p.art === "kind" ? figur(x, "ist-klein") : el("span", "v4-frei ist-klein", "?")); });
          if (l.fertig[anderer(mein)]) d.append(el("span", "v4-haken", "✓"));
          mitte.append(d);
        }
        if (fertig) mitte.append(el("p", "v4-warte", "Warte auf das andere Tablet …"));
        else {
          const k = knopf("v4-los", el("span", "", "Los!"), () => { W.klang("bereit"); merkePlaetze(); zug(`F${mein}`); if (!l.allein && !l.fertig[anderer(mein)]) sage("platz-warten"); }, { name: "Los" });
          k.disabled = !da;
          mitte.append(k);
        }
        s.append(mitte);
        tafel.replaceChildren(s);
      }
      function merkePlaetze() { schreib("vier.plaetze", meine().map((x) => { const p = amPlatz(x); return p.art === "kind" ? { tier: p.tier, stufe: p.stufe } : null; })); }
      function stufenKnoepfe(platz) {
        const p = amPlatz(platz);
        return [[0, ICH.pflanze, "Leicht"], [1, ICH.stern, "Knifflig"]].map(([st, zeichen, wort]) => {
          const k = knopf(`v4-stufe${p.stufe === st ? " ist-gewaehlt" : ""}`, [el("span", "v4-stufe-zeichen", zeichen), el("span", "", wort)], () => { if (p.stufe === st) return; W.klang("tipp"); zug(`P${platz}:${p.tier},${st}`); }, { name: wort });
          k.setAttribute("aria-pressed", String(p.stufe === st));
          return k;
        });
      }

      // --- Karte ---------------------------------------------------------------
      // Die Etappen in einer Schlange über das ganze Bild, quer in zwei oder
      // drei Reihen, hoch in mehr.
      function karteOrte() {
        const b = wurzel.clientWidth || 1000;
        const h = wurzel.clientHeight || 700;
        const quer = b > h * 1.05;
        const spalten = Math.max(2, Math.min(N, quer ? Math.ceil(N / (h < 420 || N < 7 ? 2 : N > 10 ? 3 : 2)) : Math.max(2, Math.floor(b / 175))));
        const reihen = Math.ceil(N / spalten);
        return Array.from({ length: N }, (_, i) => {
          const r = Math.floor(i / spalten);
          const c = r % 2 ? spalten - 1 - (i % spalten) : i % spalten;
          return [((c + 0.5) / spalten) * 84 + 8, ((r + 0.5) / reihen) * 66 + 17 + (i % 2 ? 2.5 : -2.5)];
        });
      }
      function karteZeigen() {
        const s = el("div", "v4-schirm v4-karte");
        const orte = karteOrte();
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 100 100");
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("aria-hidden", "true");
        const weg = document.createElementNS(NS, "polyline");
        weg.setAttribute("points", orte.map((o) => o.join(",")).join(" "));
        svg.append(weg);
        s.append(svg);
        const naechste = l.sterne.findIndex((x, i) => x === 0 && K.offen(l, i));
        orte.forEach(([x, y], i) => {
          const auf = K.offen(l, i);
          const k = knopf(`v4-ort${auf ? "" : " ist-zu"}${i === naechste ? " ist-naechste" : ""}`, [el("span", "v4-ort-bild", auf ? L.etappen[i].symbol : ICH.schloss), sterneBild(l.sterne[i], "ist-klein")], () => {
            if (!auf) { W.klang("boing"); k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); return; }
            W.klang("richtig");
            zug(`E${i}`);
          }, { name: `${i + 1}. ${L.etappen[i].name}${auf ? "" : ", noch zu"}`, sperre: sperre(350) });
          k.style.left = `${x}%`;
          k.style.top = `${y}%`;
          k.dataset.etappe = String(i);
          s.append(k);
        });
        const titel = el("div", "v4-band");
        titel.append(el("span", "", L.titel), el("span", "v4-band-sterne", `★ ${l.sterne.reduce((a, x) => a + x, 0)} / ${N * 3}`));
        s.append(titel);
        const unten = el("div", "v4-fuss");
        const team = el("div", "v4-team");
        [0, 1, 2, 3].forEach((x) => team.append(figur(x, "ist-klein")));
        unten.append(knopf("v4-rund", ICH.leute, () => { W.klang("tipp"); zug("V"); }, { name: "Plätze wählen" }), team);
        s.append(unten);
        tafel.replaceChildren(s);
      }

      // --- Bereit --------------------------------------------------------------
      const planFuer = () => L.plan({
        etappe: l.etappe,
        saat: ((Number(B.saat) || 1) * 31 + l.nr * 7919 + 17) >>> 0,
        leute: [0, 1, 2, 3].map((p) => ({ ...amPlatz(p), farbe: farbe(p) })),
      });
      function bereitZeigen() {
        const plan = planFuer();
        const s = el("div", "v4-schirm v4-bereit");
        const [li, re] = meine();
        const halbe = (platz) => {
          const p = amPlatz(platz);
          const h = farben(el("section", `v4-halb${l.bereit[platz] ? " ist-bereit" : ""}${l.getauscht?.includes(platz) ? " ist-neu" : ""}`), platz);
          const gross = el("div", "v4-gross");
          gross.append(figur(platz, "ist-gross"));
          h.append(gross);
          let rolle = null;
          try { rolle = spiel.rolle?.(platz, plan) || null; } catch (fehler) { console.warn("rolle", fehler); }
          if (rolle) {
            const r = el("div", "v4-rolle");
            if (rolle.knoten) r.append(rolle.knoten);
            else if (rolle.symbol) r.append(el("span", "v4-rolle-bild", rolle.symbol));
            if (rolle.text) r.append(el("span", "v4-rolle-text", rolle.text));
            h.append(r);
          }
          if (p.art === "kind") {
            const da = l.bereit[platz];
            const k = knopf(`v4-los v4-hand${da ? " ist-an" : ""}`, el("span", "", da ? "✓" : "Bereit!"), () => { if (l.bereit[platz]) return; k.classList.add("ist-an"); W.klang("bereit", { hoehe: 1 + platz * 0.12 }); zug(`B${platz}`); }, { name: "Bereit", sperre: sperre(450) });
            k.dataset.platz = String(platz);
            h.append(k);
            const reihe = el("div", "v4-stufen");
            if (!da) {
              reihe.append(...stufenKnoepfe(platz));
              if (K.darf(l, `P${platz}:c`, ich())) reihe.append(knopf("v4-stufe v4-robi", W.figurBild(K.ROBI, -1, "ist-klein"), () => { W.klang("tipp"); zug(`P${platz}:c`); }, { name: "Robi spielt hier" }));
            }
            h.append(reihe);
          } else {
            h.append(knopf("v4-los v4-hand ist-robi", el("span", "", "Ich spiele mit!"), () => {
              const frei = K.TIERE.findIndex((_, t) => K.darf(l, `P${platz}:${t},0`, ich()));
              if (frei >= 0) { W.klang("nimm"); zug(`P${platz}:${frei},0`); }
            }, { name: "Ich spiele mit", sperre: sperre(450) }));
          }
          return h;
        };
        s.append(halbe(li), halbe(re));
        const kopf = el("div", "v4-band");
        kopf.append(el("span", "v4-band-bild", L.etappen[l.etappe].symbol), el("span", "", L.etappen[l.etappe].name));
        s.append(kopf);
        const mitte = el("div", "v4-mitte");
        if (l.getauscht) {
          const [x, y] = l.getauscht;
          const t = el("div", "v4-tausch");
          t.append(figur(x, "ist-klein"), el("span", "v4-tausch-pfeil", "⇄"), figur(y, "ist-klein"), el("span", "", "Platztausch!"));
          mitte.append(t);
        }
        const team = el("div", "v4-team");
        [0, 1, 2, 3].forEach((x) => {
          const n = el("span", `v4-team-eins${l.bereit[x] || amPlatz(x).art !== "kind" ? " ist-bereit" : ""}`);
          n.append(figur(x, "ist-klein"));
          team.append(n);
        });
        mitte.append(team);
        s.append(mitte);
        tafel.replaceChildren(s);
      }

      // --- Ergebnis --------------------------------------------------------------
      function ergebnisZeigen() {
        const e = l.ergebnis || { sterne: 0 };
        const s = el("div", "v4-schirm v4-ergebnis");
        const k = el("div", "v4-tafelbild");
        const st = el("div", "v4-grosse-sterne");
        for (let i = 0; i < 3; i += 1) {
          const x = el("span", `v4-stern${i < e.sterne ? " ist-an" : ""}`, "★");
          x.style.setProperty("--n", String(i));
          st.append(x);
        }
        const team = el("div", "v4-jubel");
        [0, 1, 2, 3].forEach((x) => { const n = el("span", e.sterne ? "ist-froh" : ""); n.style.setProperty("--n", String(x)); n.append(figur(x)); team.append(n); });
        k.append(st, el("h2", "v4-titel", e.sterne === 3 ? "Super Team!" : e.sterne ? "Geschafft!" : "Fast!"), team);
        const zeile = el("div", "v4-zeile");
        const weiter = e.sterne > 0 && l.etappe + 1 < N ? l.etappe + 1 : l.etappe;
        const warte = sperre(1100);
        if (weiter !== l.etappe) {
          zeile.append(knopf("v4-rund", "↻", () => { W.klang("tipp"); zug(`E${l.etappe}`); }, { name: "Nochmal", sperre: warte }));
          zeile.append(knopf("v4-los v4-weiter", el("span", "", "Weiter"), () => { W.klang("richtig"); zug(`E${weiter}`); }, { name: "Weiter", sperre: warte }));
        } else zeile.append(knopf("v4-los v4-weiter", el("span", "", "Nochmal"), () => { W.klang("richtig"); zug(`E${l.etappe}`); }, { name: "Nochmal", sperre: warte }));
        zeile.append(knopf("v4-rund", ICH.karte, () => { W.klang("tipp"); zug("Z"); }, { name: "Zur Karte", sperre: warte }));
        k.append(zeile);
        s.append(k);
        tafel.replaceChildren(s);
        for (let i = 0; i < e.sterne; i += 1) window.setTimeout(() => { if (phase === "ergebnis") W.klang("stern", { hoehe: 1 + i * 0.19 }); }, ruhig() ? 60 : 380 + i * 320);
        if (e.sterne) window.LernappKids?.burstConfetti?.(tafel, 40 + e.sterne * 14);
        sage(`gut-${e.sterne}`, { hinten: true });
      }

      // --- Die Runde ---------------------------------------------------------------
      function rundeStarten() {
        const plan = planFuer();
        const gast = !l.allein && ich() === "b";
        const kanal = l.allein ? null : Z.live(B.raum);
        const r = {
          nr: l.nr, plan, gast, w: L.neu(plan), ein: [null, null, null, null], merk: [{}, {}, {}, {}], laeuft: false,
          vorlauf: VORLAUF_MS, rest: 0, vor: 0, gesendet: 0, letztes: "", herz: 0, gehoert: 0, gesichert: 0, gemeldet: 0,
          offen: [], nummer: Math.floor(Date.now() / 100) % 1000000000, bestaetigt: 0, fx: 0, puffer: [], uhr: null, pauseHier: false, pauseDort: false, aus: [], rahmen: 0, stufe: -1,
        };
        r.w.t = 0;
        if (!gast) {
          const alt = lies("vier.welt", null);
          if (alt && alt.raum === B.raum && !l.allein && alt.spiel === L.id && alt.nr === r.nr && Date.now() - alt.ms < WELT_GILT_MS && alt.w) { r.w = alt.w; r.bestaetigt = alt.q || 0; }
        }
        r.fx = r.w.fn || 0;
        feld.replaceChildren();
        const wirt = el("div", "v4-buehne");
        feld.append(wirt);
        const plaetze = meine();
        const ctx = {
          wirt, plan, leute: plan.leute, meine: plaetze, sitz: ich(), allein: l.allein, gastgeber: !gast, W, K, L, stand: spiel.stand, ruhig: ruhig(),
          setze(platz, wert) {
            if (!plaetze.includes(platz) || plan.leute[platz].art !== "kind") return;
            r.ein[platz] = wert;
          },
          ereignis(platz, art, ...daten) {
            if (!plaetze.includes(platz)) return;
            if (gast) { r.nummer += 1; r.offen.push([r.nummer, platz, art, daten]); return; }
            if (r.laeuft && !r.w.ende) L.ereignis?.(plan, r.w, platz, art, daten);
          },
          eigen: (platz) => r.ein[platz],
          offen: () => r.offen.map(([, platz, art, daten]) => ({ platz, art, daten })),
          laeuft: () => r.laeuft && !pausiert(r),
          sprich: (ids, { hier = false, hinten = false } = {}) => { if (hier || redet()) W.sprich(ids, { hinten }); },
          klang: W.klang,
        };
        r.ctx = ctx;
        try { r.buehne = spiel.buehne(ctx) || {}; } catch (fehler) { console.error("Die Bühne liess sich nicht bauen", fehler); r.buehne = {}; }
        if (kanal) {
          r.schreibe = (wert) => kanal.schreibe(`${r.nr}-${gast ? 2 : 1}`, wert);
          r.aus.push(kanal.hoere(`${r.nr}-${gast ? 1 : 2}`, (text) => { const m = K.entpacke(text); if (m) hoeren(r, m); }));
        }
        runde = r;
        const bild = () => {
          if (runde !== r) return;
          r.rahmen = window.requestAnimationFrame(bild);
          try { takten(r); } catch (fehler) { if (!r.fehler) console.error("Runde", fehler); r.fehler = true; }
        };
        r.buehne.start?.();
        r.rahmen = window.requestAnimationFrame(bild);
        if (redet()) {
          const m = spiel.musik?.runde;
          W.musikAn(typeof m === "function" ? m(l.etappe) : m);
        }
      }

      function hoeren(r, m) {
        if (runde !== r) return;
        const jetzt = performance.now();
        r.gehoert = jetzt;
        r.pauseDort = Boolean(m.p);
        if (r.gast) {
          if (m.c !== undefined) r.vorlauf = m.c;
          else r.vorlauf = 0;
          r.puffer.push({ t: m.w.t, w: m.w, q: m.q || 0, an: jetzt });
          if (r.puffer.length > 12) r.puffer.shift();
          return;
        }
        // Was die Kinder am anderen Tablet tun – nur für ihre eigenen Plätze.
        for (const p of [2, 3]) if (m.s && m.s[p] !== undefined && r.plan.leute[p].art === "kind") r.ein[p] = m.s[p];
        for (const [nr, platz, art, daten] of m.e || []) {
          if (nr <= r.bestaetigt) continue;
          r.bestaetigt = nr;
          if (r.laeuft && !r.w.ende && (platz === 2 || platz === 3)) L.ereignis?.(r.plan, r.w, platz, art, daten || []);
        }
      }
      const pausiert = (r) => r.pauseHier || r.pauseDort;

      // Robi – und in der Prüfung auch die Kinder dieses Tablets (automat).
      function robis(r, dt) {
        for (let p = 0; p < 4; p += 1) {
          const kind = r.plan.leute[p].art === "kind";
          if (kind && !(TEST && test.automat && r.ctx.meine.includes(p) && !test.untaetig.includes(p))) continue;
          if (!kind && r.gast) continue;
          let tat = null;
          try { tat = L.computer(r.plan, r.w, p, r.merk[p], dt); } catch (fehler) { if (!r.fehler) console.error("Robi", fehler); r.fehler = true; }
          if (!tat) continue;
          if (tat.s !== undefined) r.ein[p] = tat.s;
          for (const [art, ...daten] of tat.e || []) {
            if (r.gast) r.ctx.ereignis(p, art, ...daten);
            else if (!r.w.ende) L.ereignis?.(r.plan, r.w, p, art, daten);
          }
        }
      }
      function effekte(r, w) {
        if (!w.fx || (w.fn || 0) <= r.fx) return;
        for (const [nr, art, ...daten] of w.fx) if (nr > r.fx) { try { r.buehne.effekt?.(art, daten, w); } catch (fehler) { if (!r.fehler) console.error("Effekt", fehler); r.fehler = true; } }
        r.fx = w.fn;
      }

      function takten(r) {
        const jetzt = performance.now();
        const dt = Math.min(0.1, r.vor ? (jetzt - r.vor) / 1000 : 0);
        r.vor = jetzt;
        if (!r.anfang) r.anfang = jetzt;
        const still = l.allein ? 0 : jetzt - (r.gehoert || r.anfang);
        const da = l.allein || (r.gehoert && still < STILL_MS);
        let zeigen = r.w;
        if (r.gast) {
          zeigen = gastWelt(r, jetzt, dt);
          r.laeuft = r.vorlauf <= 0 && r.puffer.length > 0;
          if (r.laeuft && !pausiert(r)) { r.robiRest = (r.robiRest || 0) + dt; if (r.robiRest >= TAKT) { robis(r, r.robiRest); r.robiRest = 0; } }
          gastSenden(r, jetzt);
        } else {
          if (!r.laeuft) {
            if (da && !pausiert(r)) r.vorlauf -= dt * 1000;
            if (r.vorlauf <= 0) { r.vorlauf = 0; r.laeuft = true; }
          } else if (da && !pausiert(r)) {
            r.rest = Math.min(r.rest + dt * (TEST ? test.tempo : 1), TAKT * (TEST ? 40 : 5));
            while (r.rest >= TAKT) {
              r.rest -= TAKT;
              if (!r.w.ende) robis(r, TAKT);
              L.schritt(r.plan, r.w, r.ein, TAKT);
              r.w.t += TAKT * 1000;
            }
          }
          senden(r, jetzt);
          sichern(r, jetzt);
          if (r.w.ende && !r.gemeldet) r.gemeldet = jetzt + (r.w.ende.warte ?? 1800);
          if (r.gemeldet && jetzt > r.gemeldet) {
            r.gemeldet = jetzt + 2500;
            zug(`R${r.nr}:${K.klemm(Math.round(r.w.ende.sterne) || 0, 0, 3)},${K.klemm(Math.round(r.w.ende.punkte) || 0, 0, 999999)}`);
          }
        }
        effekte(r, zeigen);
        zaehlen(r);
        r.buehne.zeichne?.(zeigen, dt, jetzt);
        r.gezeigt = zeigen;
        fehltZeigen(!l.allein && still > FEHLT_MS);
      }

      function zaehlen(r) {
        const n = r.laeuft ? 0 : Math.ceil(Math.min(VORLAUF_MS, r.vorlauf) / 1000);
        const wartet = !r.laeuft && !l.allein && !r.gehoert;
        const s = r.laeuft ? 0 : wartet ? 9 : n;
        if (s === r.stufe) return;
        r.stufe = s;
        zahl.textContent = s === 9 ? "…" : s ? String(s) : "";
        zahl.classList.remove("ist-an");
        if (s) { void zahl.offsetWidth; zahl.classList.add("ist-an"); if (s < 9) W.klang("tick", { hoehe: 0.8 }); } else if (r.laeuft) W.klang("los");
      }

      // Tablet a: die Welt geht hinaus.
      function senden(r, jetzt) {
        if (!r.schreibe || !B.verbunden) return;
        if (jetzt - r.gesendet < SENDEN_MS) return;
        const m = { w: r.w, q: r.bestaetigt };
        if (!r.laeuft) m.c = Math.max(1, Math.round(r.vorlauf / 100) * 100);
        if (r.pauseHier) m.p = 1;
        const text = K.packe(m);
        if (text === r.letztes && jetzt - r.gesendet < HERZ_MS) return;
        r.letztes = text;
        r.gesendet = jetzt;
        r.herz = (r.herz + 1) % 10;
        r.schreibe(K.packe({ ...m, h: r.herz }));
      }
      // Tablet b: was seine Kinder tun.
      function gastSenden(r, jetzt) {
        if (!r.schreibe || !B.verbunden) return;
        if (jetzt - r.gesendet < SENDEN_GAST_MS) return;
        const s = {};
        for (const p of [2, 3]) if (r.ein[p] !== null) s[p] = r.ein[p];
        const m = { s, e: r.offen };
        if (r.pauseHier) m.p = 1;
        const text = K.packe(m);
        if (text === r.letztes && jetzt - r.gesendet < HERZ_MS) return;
        r.letztes = text;
        r.gesendet = jetzt;
        r.herz = (r.herz + 1) % 10;
        r.schreibe(K.packe({ ...m, h: r.herz }));
      }
      // Tablet b zeigt die Welt ein wenig verzögert, dafür gleichmässig:
      // zwischen den zwei Ständen, die um seine Uhr herum liegen.
      function gastWelt(r, jetzt, dt) {
        const p = r.puffer;
        if (!p.length) return r.w;
        const neu = p[p.length - 1];
        const ziel = neu.t + Math.min(250, jetzt - neu.an) - VERZUG_MS;
        if (r.uhr === null || Math.abs(ziel - r.uhr) > 600) r.uhr = ziel;
        else r.uhr += dt * 1000 + (ziel - r.uhr) * Math.min(1, dt * 4);
        let a = p[0];
        let b = p[0];
        for (const x of p) { if (x.t <= r.uhr) a = x; b = x; if (x.t > r.uhr) break; }
        if (a.t > b.t) a = b;
        const f = b.t > a.t ? K.klemm((r.uhr - a.t) / (b.t - a.t), 0, 1) : 1;
        r.w = L.mische && a !== b ? L.mische(r.plan, a.w, b.w, f) : (f >= 0.5 ? b : a).w;
        if (r.w.fn !== b.w.fn && f >= 0.5) { r.w = { ...r.w, fn: b.w.fn, fx: b.w.fx }; }
        const q = (f >= 0.5 ? b : a).q;
        if (r.offen.length) r.offen = r.offen.filter(([nr]) => nr > q);
        return r.w;
      }
      function sichern(r, jetzt) {
        if (l.allein || !r.laeuft || r.w.ende || jetzt - r.gesichert < SICHERN_MS) return;
        r.gesichert = jetzt;
        schreib("vier.welt", { spiel: L.id, raum: B.raum, nr: r.nr, ms: Date.now(), w: r.w, q: r.bestaetigt });
      }
      function rundeAus({ bild = false } = {}) {
        if (!runde) return;
        const r = runde;
        runde = null;
        window.cancelAnimationFrame(r.rahmen);
        r.aus.forEach((f) => { try { f(); } catch { /* schon ab */ } });
        if (r.schreibe && B?.verbunden) r.schreibe("");
        zahl.textContent = "";
        zahl.classList.remove("ist-an");
        fehltZeigen(false);
        frageZu();
        try { r.buehne.halt?.(); } catch (fehler) { console.warn("halt", fehler); }
        // Hinter dem Ergebnis bleibt das letzte Bild stehen.
        if (!bild) feld.replaceChildren();
      }

      // --- Das andere Tablet ist weg ------------------------------------------------
      let fehlt = false;
      function fehltZeigen(an) {
        if (an === fehlt) return;
        fehlt = an;
        oben.hidden = !an;
        if (!an) { oben.replaceChildren(); return; }
        const k = [el("p", "v4-oben-text", "Wo ist das andere Tablet?")];
        const z = el("div", "v4-zeile");
        if (rahmen?.allein) z.append(knopf("v4-klein", "Allein weiter", () => rahmen.allein(ALLEIN), { sperre: 400 }));
        if (phase === "runde") z.append(knopf("v4-klein ist-still", "Zur Karte", () => zug("Z"), { sperre: 400 }));
        oben.replaceChildren(...k, z);
        W.sprich("fehlt");
      }

      // --- Zurück: zuerst fragen, dann gehen -------------------------------------------
      function frageZu() { frage.hidden = true; frage.replaceChildren(); if (runde) runde.pauseHier = false; }
      function zurueck() {
        if (!l) return false;
        if (!frage.hidden) { frageZu(); return true; }
        if (l.phase === "bereit" || l.phase === "ergebnis") { zug("Z"); return true; }
        if (l.phase !== "runde" || !runde) return false;
        runde.pauseHier = true;
        const k = el("div", "v4-tafelbild ist-klein");
        k.append(el("h2", "v4-titel", "Pause"));
        const z = el("div", "v4-zeile");
        z.append(knopf("v4-los v4-weiter", el("span", "", "Weiter"), () => { W.klang("tipp"); frageZu(); }, { name: "Weiterspielen", sperre: 250 }),
          knopf("v4-rund", ICH.karte, () => { frageZu(); zug("Z"); }, { name: "Zur Karte", sperre: 250 }));
        k.append(z);
        frage.replaceChildren(k);
        frage.hidden = false;
        return true;
      }

      // --- Was sich geändert hat, neu zeigen ----------------------------------------------
      function zeichne(bild) {
        B = bild;
        l = bild.lage;
        merkeSterne(l.sterne);
        wurzel.dataset.phase = l.phase;
        wurzel.dataset.sitz = bild.ich || "";
        if (!bild.ich) {
          rundeAus();
          const s = el("div", "v4-schirm v4-voll");
          s.append(el("p", "v4-warte", "Hier spielen schon zwei Tablets."));
          tafel.replaceChildren(s);
          return;
        }
        const neuePhase = l.phase !== phase || (l.phase === "runde" && runde?.nr !== l.nr) || (l.phase === "bereit" && gesagt !== `bereit${l.nr}`);
        phase = l.phase;
        if (neuePhase) seit = performance.now();
        if (phase === "runde") {
          if (!runde || runde.nr !== l.nr) { rundeAus(); tafel.replaceChildren(); unterschrift = ""; W.schweig(); rundeStarten(); }
          return;
        }
        if (runde) {
          if (runde.w?.ende || phase === "ergebnis") { try { runde.buehne.ende?.(runde.gezeigt || runde.w); } catch (fehler) { console.warn("ende", fehler); } }
          rundeAus({ bild: phase === "ergebnis" });
        }
        const u = JSON.stringify([phase, l.leute, l.sitz, l.fertig, l.sterne, l.etappe, l.nr, l.bereit, l.ergebnis, wurzel.clientWidth > wurzel.clientHeight]);
        fehltZeigen(!l.allein && Boolean(bild.weg?.[anderer(ich())]));
        if (u === unterschrift) return;
        unterschrift = u;
        if (phase !== "ergebnis") feld.replaceChildren();
        if (phase === "platz") platzZeigen();
        else if (phase === "karte") karteZeigen();
        else if (phase === "bereit") bereitZeigen();
        else if (phase === "ergebnis") ergebnisZeigen();
        if (neuePhase) {
          if (redet() && phase !== "ergebnis") W.musikAn(spiel.musik?.karte);
          if (phase === "platz") sage("platz");
          if (phase === "karte") sage("karte", { hinten: true });
          if (phase === "bereit" && gesagt !== `bereit${l.nr}`) {
            gesagt = `bereit${l.nr}`;
            const satz = L.etappen[l.etappe].satz;
            sage([...(l.getauscht ? ["tausch"] : []), ...(satz ? [satz] : []), "bereit"]);
          }
          if (phase !== "bereit") gesagt = "";
        }
      }
      let wartetGroesse = 0;
      const neuMessen = () => { window.clearTimeout(wartetGroesse); wartetGroesse = window.setTimeout(() => { if (B && wurzel.isConnected && phase === "karte") { unterschrift = ""; zeichne(B); } }, 180); };
      window.addEventListener("resize", neuMessen);
      // Verlässt jemand die Seite des Spiels, wird es still.
      const wache = window.setInterval(() => { if (wurzel.isConnected || !B) return; window.clearInterval(wache); window.removeEventListener("resize", neuMessen); rundeAus(); W.musikAus(); W.schweig(); }, 800);

      if (TEST) test.jetzt = () => ({ phase, lage: l, runde: runde && { nr: runde.nr, laeuft: runde.laeuft, w: runde.gezeigt || runde.w, plan: runde.plan, ein: runde.ein, offen: runde.offen.length, gast: runde.gast, fehler: Boolean(runde.fehler) }, fehlt });
      return { knoten: wurzel, zeichne, zurueck };
    }

    Z.starte({
      id: L.id,
      titel: L.titel,
      seite: L.seite,
      unter: spiel.unter,
      held,
      trenner: ".",
      gemeinsam: true,
      eigeneBuehne: true,
      liveZuerst: true,
      ohneBilanz: true,
      stufen: { [ALLEIN]: { name: "An einem Tablet", sterne: 0, satz: "Ihr spielt zu zweit, Robi hilft mit" } },
      stufenTitel: "Nur ein Tablet da?",
      worte: {
        live: "Zu viert an zwei Tablets",
        liveText: "Zwei Kinder an jedem Tablet. Eines eröffnet, das andere tippt die vier Ziffern ein.",
        liveTurnier: "Zwei Kinder an jedem Tablet. Eines eröffnet, am anderen tippt ihr auf den Knopf, der hier erscheint.",
        eroeffnen: "Spiel eröffnen",
        name: "Wie heisst dieses Tablet?",
        fordert: (name) => `${name} lädt euch ein`,
        lobby: "Und das zweite Tablet?",
        lobbyText: "Öffnet dort dasselbe Spiel und tippt die vier Ziffern ein.",
        duell: "Spiel",
      },
      lage: (zuege, { stufe }) => K.lageVon(zuege, { etappen: N, allein: Boolean(stufe) }),
      darf: (l, zug, sitz) => K.darf(l, zug, sitz),
      auto,
      brett,
      computer: () => null,
    });
  }

  // Für die Prüfung im Browser (nur mit dem Emulator, zwei.js): automat lässt
  // die Kinder dieses Tablets von allein spielen, tempo rafft die Zeit.
  const test = { automat: false, untaetig: [], tempo: 1, jetzt: () => null, zug: (z) => Z.test?.zug(z) };
  window.LernappVier = { starte, test: TEST ? test : null };
})();
