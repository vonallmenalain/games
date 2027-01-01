/*
 * spielrunde-tisch.js – Ein Tisch der Spielrunde.
 * ---------------------------------------------------------------------------
 * Alles, was die Kartenspiele gemeinsam haben, steht hier: wer am Tisch
 * sitzt, das Austeilen, der Weg eines Zugs auf alle Geräte, der Computer für
 * leere Plätze und für Leute, deren Handy gerade weg ist, das Ergebnis. Ein Spiel bringt seine Regeln (tiefstapler-logik.js,
 * zwoelferturm-logik.js) und sein Brett mit (spielrunde-tiefstapler.js,
 * spielrunde-zwoelferturm.js).
 *
 * In der Datenbank (database.rules.json):
 *
 *   tisch/<raum>
 *     info      spiel, bereich, name, erstellt                einmal
 *     wahl      regel (wie lang), bots (Computer am Tisch)
 *     spieler   <kennung>: name, online, seit (wann dazugekommen)
 *     partie    nr, saat, regel, ms, sitze (0…9: k Kennung, n Name)
 *     zuege     <nr>/<n>: ein Zug als Text – nur anhängen, nie ändern
 *     erinnern  <kennung>: t, an – «du bist dran» an jemanden am Tisch
 *
 * Gerechnet wird nichts in der Datenbank: Jedes Gerät baut aus der Saat und
 * den Zügen denselben Stand. Der Zug n ist, was zuerst an der Stelle n steht
 * (eine Transaktion); wer zu spät kommt, rechnet neu und versucht es an der
 * nächsten Stelle, wenn sein Zug dann noch geht. Ein Zug, den die Regeln des
 * Spiels nicht zulassen, ändert auf keinem Gerät etwas.
 *
 * Zwei Marken stehen zwischen den Zügen, die das Spiel nichts angehen:
 *   c*1   ab hier spielt der Computer für den Platz c (1: das Gerät ist weg,
 *         2: jemand am Tisch wollte weiterspielen, 3: aufgestanden)
 *   c+    c spielt wieder selbst
 *
 * Die Züge des Computers schreibt das Gerät, das am längsten am Tisch sitzt;
 * tut es nichts, springt kurz darauf das nächste ein. So bleibt nie eine
 * Partie stehen.
 */
(() => {
  "use strict";

  const W = window.SpielrundeWerk;
  const { el, knopf, rund, bild } = W;

  // Die Prüfungen lassen den Computer schneller spielen und warten kürzer.
  const TEMPO = Number(W.TEST?.tempo) || 1;
  const ZEIT = Number(W.TEST?.zeit) || 1;

  const MAX = 10;
  const ERSATZ_KNOPF_MS = 10000 * ZEIT;   // so lange weg: andere dürfen den Computer holen
  const ERSATZ_SELBST_MS = 40000 * ZEIT;  // so lange weg: er kommt von selbst
  const ERINNERN_MS = 35000 * ZEIT;       // so lange überlegt: erinnern
  const ERSATZ_WACH_MS = 90000 * ZEIT;    // da, aber tut nichts
  const WEITER_MS = 25000 * ZEIT;         // nach einer Runde geht es von selbst weiter
  const HERZ_MS = 20000;           // so oft meldet sich der Tisch im Bereich

  const satzAnfang = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  const SPIELE = {
    tiefstapler: {
      id: "tiefstapler", titel: "Tiefstapler", art: "ts",
      kurz: "Hohe Karten gegen tiefe tauschen. Die tiefste Summe gewinnt.",
      regeln: [
        { wert: "0", text: "Eine Runde", unter: "sehr kurz" },
        { wert: "50", text: "Bis 50", unter: "kurz" },
        { wert: "100", text: "Bis 100", unter: "normal" },
      ],
      vorgabe: "100", gut: 6,
      logik: () => window.TiefstaplerLogik,
      brett: (...a) => window.SpielrundeTiefstapler.brett(...a),
      anleitung: () => window.SpielrundeTiefstapler.anleitung(),
      regelText: (r) => (r === "0" ? "eine Runde" : `bis ${r} Punkte`),
    },
    zwoelferturm: {
      id: "zwoelferturm", titel: "Zwölferturm", art: "zt",
      kurz: "Karten von 1 bis 12 auf vier Türme legen. Wer seinen Vorrat zuerst los ist, gewinnt.",
      regeln: [
        { wert: "10", text: "10 Karten", unter: "kurz" },
        { wert: "15", text: "15 Karten", unter: "normal" },
        { wert: "20", text: "20 Karten", unter: "lang" },
        { wert: "30", text: "30 Karten", unter: "sehr lang" },
      ],
      vorgabe: "15", gut: 5,
      logik: () => window.ZwoelferturmLogik,
      brett: (...a) => window.SpielrundeZwoelferturm.brett(...a),
      anleitung: () => window.SpielrundeZwoelferturm.anleitung(),
      regelText: (r) => `${r} Karten im Vorrat`,
    },
  };
  const spielVon = (id) => SPIELE[id] || null;

  const buchstabe = (sitz) => String.fromCharCode(97 + sitz);

  function anleitungZeigen(id) {
    const spiel = spielVon(id);
    if (!spiel) return;
    W.blatt({ titel: `So geht ${spiel.titel}`, klasse: `sr-anleitung ist-${spiel.art}`, inhalt: spiel.anleitung() });
  }

  // Wer an den Tisch kommt: gemischte Sitzordnung, dann der Computer.
  function sitzeAus(personen, bots) {
    const leute = W.mischen(personen).slice(0, MAX);
    const wieViele = Math.max(leute.length < 2 ? 2 - leute.length : 0, Math.min(bots, MAX - leute.length));
    for (let i = 0; i < wieViele; i += 1) leute.push({ k: `bot${i + 1}`, n: `PC ${i + 1}` });
    return Object.fromEntries(leute.map((p, i) => [i, { k: p.k, n: String(p.n || "?").slice(0, 24) }]));
  }
  const partieNeu = ({ nr, regel, sitze }) => ({ nr, saat: W.saat(), regel, ms: W.TIMESTAMP() || Date.now(), sitze });
  // «Tisch 1», «Tisch 2» …: die erste Nummer, die gerade frei ist.
  const tischName = (vergeben = []) => { let i = 1; while (vergeben.includes(`Tisch ${i}`)) i += 1; return `Tisch ${i}`; };

  /*
   * Ein Tisch auf dem Bild. Zwei Arten: live (raum gegeben) oder allein zum
   * Üben (ueben: true, spiel). bereich: was der Tisch vom Bereich wissen
   * muss – { id, istLeitung() }.
   */
  function oeffne({ wirt, raum = "", spiel: spielId = "", ueben = false, bereich = null, beiWeg = () => {} }) {
    const ICH = ueben ? "mini_ich" : W.meineKennung();
    const T = {
      zu: false, raum, ueben, spiel: null, info: null, wahl: null, spieler: {}, partie: null,
      logik: null, basis: null, stand: null, n: 0, puffer: new Map(), aus: [], ersetzt: new Map(),
      schritte: [], zeigt: false, still: true, sitz: -1, brett: null, letzte: Date.now(), offSeit: {},
      ab: [], zugAb: null, botUhr: 0, botAuf: "", ergebnisBlatt: null, rundenBlatt: null, geschrieben: "", lobbySeit: Date.now(),
      dranGemeldet: "", herzUhr: 0, ansicht: "", hinweisZu: "", herzText: "",
    };
    const ref = (pfad = "") => W.db().ref(`tisch/${raum}${pfad ? `/${pfad}` : ""}`);
    const spielHier = () => T.spiel;

    // -- Der Rahmen auf dem Bild ---------------------------------------------
    const feld = el("section", "st");
    const leiste = el("header", "st-leiste");
    const titel = el("div", "st-titel");
    const titelName = el("strong");
    const titelUnter = el("span");
    titel.append(titelName, titelUnter);
    const mehrKnopf = rund("mehr", "Mehr", () => menue());
    leiste.append(rund("zurueck", "Zurück zur Spielrunde", () => gehen()), titel, mehrKnopf);
    const banner = el("div", "st-banner");
    banner.hidden = true;
    const mitte = el("div", "st-mitte");
    const satz = el("p", "st-satz");
    satz.setAttribute("aria-live", "polite");
    const netz = el("div", "st-netz", "Verbindung wird gesucht …");
    netz.hidden = true;
    feld.append(leiste, mitte, banner, netz);
    wirt.replaceChildren(feld);

    // -- Wer ist wer -----------------------------------------------------------
    const sitzListe = () => (T.partie ? T.partie.sitze : []);
    const person = (sitz) => {
      const s = sitzListe()[sitz] || { k: "", n: "?" };
      const bot = W.istBot(s.k);
      const eintrag = T.spieler[s.k];
      return {
        sitz, k: s.k, name: bot ? s.n : (eintrag?.name || s.n), bot, ich: s.k === ICH,
        ersetzt: T.ersetzt.has(sitz), online: bot || ueben || s.k === ICH || Boolean(eintrag?.online),
      };
    };
    const computerSpielt = (sitz) => { const p = person(sitz); return p.bot || p.ersetzt; };
    const namen = (sitz) => (sitz === T.sitz ? "Du" : person(sitz).name);
    const amTisch = () => Object.entries(T.spieler)
      .filter(([, p]) => p?.online)
      .map(([k, p]) => ({ k, n: p.name, seit: Number(p.seit) || 0 }))
      .sort((a, b) => a.seit - b.seit || (a.k < b.k ? -1 : 1));
    const chef = () => amTisch()[0] || null;
    const darfStarten = () => ueben || bereich?.istLeitung?.() || chef()?.k === ICH || (Date.now() - T.lobbySeit > 30000);
    const laeuft = () => Boolean(T.partie && T.stand && !T.stand.ende);
    const binDran = () => Boolean(laeuft() && T.sitz >= 0 && !T.ersetzt.has(T.sitz) && T.logik.dran(T.stand).includes(T.sitz));

    // -- Züge ------------------------------------------------------------------
    const marke = (text) => /^([a-j])([*+])([1-3])?$/.exec(text);

    // Der Stand, wie ihn die Datenbank kennt, plus das, was noch unterwegs ist.
    function neuRechnen() {
      T.stand = W.kopie(T.basis);
      T.aus = T.aus.filter((t) => marke(t) || T.logik.zug(T.stand, t));
    }

    function angekommen(n, text) {
      if (n < T.n || T.puffer.has(n)) return;
      T.puffer.set(n, text);
      while (T.puffer.has(T.n)) {
        const t = T.puffer.get(T.n);
        T.puffer.delete(T.n);
        T.n += 1;
        anwenden(t);
      }
    }
    function anwenden(text) {
      T.letzte = Date.now();
      const m = marke(text);
      const meiner = T.aus[0] === text;
      if (meiner) T.aus.shift();
      if (m) {
        const sitz = m[1].charCodeAt(0) - 97;
        if (m[2] === "*") T.ersetzt.set(sitz, m[3] || "2"); else T.ersetzt.delete(sitz);
        // Der Computer hat übernommen: Was ich vorhin noch wollte und nicht
        // hinausging, gilt nicht mehr.
        if (m[2] === "*" && sitz === T.sitz && T.aus.some((t) => !marke(t))) {
          T.aus = T.aus.filter(marke);
          neuRechnen();
          if (!T.still) dazu("", null);
        }
        if (!T.still) { if (sitz === T.sitz && m[2] === "+") W.meldung("Du spielst wieder selbst."); lage(); nachher(); }
        return;
      }
      const ging = T.logik.zug(T.basis, text);
      if (meiner || !ging) return;
      const letzter = T.basis.letzter;
      if (T.aus.length) neuRechnen(); else if (!T.still) T.stand = W.kopie(T.basis);
      if (!T.still) dazu(text, letzter);
    }
    function dazu(text, letzter) {
      T.schritte.push({ text, letzter: W.kopie(letzter), stand: W.kopie(T.stand) });
      zeigen();
    }

    // Ein eigener Zug (oder einer des Computers, den dieses Gerät macht):
    // sofort aufs Bild, dann hinaus.
    function schicke(text) {
      if (T.zu || !T.partie) return false;
      if (!marke(text)) {
        if (!T.logik.zug(T.stand, text)) return false;
        T.letzte = Date.now();
        if (ueben) { T.logik.zug(T.basis, text); T.n += 1; merkeUeben(text); } else T.aus.push(text);
        dazu(text, T.stand.letzter);
      } else if (ueben) return false;
      // Dieselbe Marke ist schon unterwegs (zweimal getippt).
      else if (T.aus.includes(text)) return true;
      else T.aus.push(text);
      if (!ueben) pumpe();
      return true;
    }
    // Was wartet, geht der Reihe nach hinaus.
    async function pumpe() {
      if (T.pumpt) return;
      T.pumpt = true;
      let fehler = 0;
      try {
        while (T.aus.length && !T.zu) {
          const text = T.aus[0];
          const n = T.n;
          const nr = T.partie.nr;
          let erg = null;
          try { erg = await ref(`zuege/${nr}/${n}`).transaction((da) => (da === null ? text : undefined), undefined, false); } catch (f) {
            // Abgelehnt: Die Partie ist schon eine andere – oder das Netz.
            fehler += 1;
            if (fehler > 4) { T.aus = []; neuRechnen(); dazu("", null); break; }
            await W.warte(400 * fehler);
            continue;
          }
          if (T.zu || nr !== T.partie.nr) break;
          fehler = 0;
          // Der Zug an der Stelle n kommt über das Hören herein, der eigene
          // wie der fremde. Erst dann weiter.
          for (let i = 0; i < 100 && T.n <= n && !T.zu && nr === T.partie.nr; i += 1) {
            const wert = erg?.snapshot?.val?.();
            if (i === 4 && wert) angekommen(n, String(wert));
            await W.warte(i < 10 ? 5 : 40);
          }
        }
      } finally { T.pumpt = false; }
      if (T.aus.length && !T.zu) pumpe(); else nachher();
    }

    // -- Das Bild --------------------------------------------------------------
    async function zeigen() {
      if (T.zeigt) return;
      T.zeigt = true;
      const brett = T.brett;
      try {
        while (T.schritte.length && !T.zu && T.brett === brett) {
          const s = T.schritte.shift();
          const viel = T.schritte.length;
          const tempo = document.visibilityState === "hidden" || W.ruhig() || viel > 14 || !s.letzter ? 0 : viel > 6 ? 0.4 : viel > 2 ? 0.65 : 1;
          try { await brett.zeige(s.stand, tempo ? s : null, tempo); } catch (fehler) { console.warn("Bild", fehler); brett.zeige(s.stand, null, 0); }
          if (!T.zu && T.brett === brett) lage();
        }
      } finally { if (T.brett === brett) T.zeigt = false; }
      // Hat inzwischen eine neue Partie begonnen, zeigt die ihr eigenes Bild.
      if (!T.zu && T.brett === brett) nachher();
    }

    function lage() {
      if (T.zu || !T.partie || T.ansicht !== "spiel") return;
      T.brett.lage();
      satz.textContent = satzText();
      satz.classList.toggle("ist-dran", binDran());
      feld.classList.toggle("bin-dran", binDran());
      titelUnter.textContent = T.sitz < 0 ? "Du schaust zu" : T.brett.unter();
      bannerPruefen();
    }
    function satzText() {
      if (!T.stand) return "";
      if (T.sitz >= 0 && T.ersetzt.has(T.sitz) && !T.stand.ende) return "Der Computer spielt für dich";
      const eigen = T.brett.satz();
      if (eigen) return eigen;
      const wer = T.logik.dran(T.stand);
      if (wer.length === 1) { const p = person(wer[0]); return p.ich ? "Du bist dran" : `${p.name} ist dran`; }
      return "";
    }

    // Was nach einem Zug zu tun ist, wenn das Bild zur Ruhe gekommen ist.
    function nachher() {
      if (T.zu || T.still || !T.partie || T.zeigt || T.schritte.length) return;
      if (T.stand.ende) { ende(); return; }
      if (T.stand.phase === "runde") rundeBlatt(); else rundeBlattZu();
      const ichDran = binDran();
      const zug = `${T.partie.nr}-${T.stand.phase}-${T.stand.am}-${T.stand.runde || 0}-${ichDran}`;
      if (ichDran && T.dranGemeldet !== zug && T.stand.phase !== "runde") { W.ton("dran"); W.spuere(25); }
      T.dranGemeldet = ichDran ? zug : "";
      document.title = ichDran ? `● Du bist dran – ${T.spiel.titel}` : `${T.spiel.titel} · Spielrunde`;
      computerPlanen();
    }

    // -- Der Computer ------------------------------------------------------------
    function computerPlanen() {
      if (T.zu || T.still || !laeuft() || T.aus.length) return;
      // Das Bild kommt nicht nach: erst ansehen, was schon geschehen ist.
      if (T.schritte.length > 1 && document.visibilityState === "visible") return;
      const wer = T.logik.dran(T.basis).filter(computerSpielt);
      if (!wer.length) { window.clearTimeout(T.botUhr); T.botAuf = ""; return; }
      const rang = ueben ? 0 : amTisch().findIndex((p) => p.k === ICH);
      if (rang < 0 || (!ueben && !W.verbunden())) return;
      const auf = `${T.partie.nr}-${T.n}-${wer[0]}`;
      if (T.botAuf === auf) return;
      T.botAuf = auf;
      window.clearTimeout(T.botUhr);
      const b = T.basis;
      const grund = b.phase === "aufdecken" ? 260 : b.phase === "runde" ? 700 : b.hand !== null && b.hand !== undefined && !Array.isArray(b.hand) ? 850 : 950;
      T.botUhr = window.setTimeout(() => {
        T.botAuf = "";
        if (T.zu || T.aus.length || !laeuft() || `${T.partie.nr}-${T.n}-${wer[0]}` !== auf) { computerPlanen(); return; }
        const text = T.logik.computer(T.basis, wer[0]);
        if (text) schicke(text);
      }, (grund + rang * 2600) * TEMPO);
    }

    // Wer steht dem Tisch im Weg? Erst ein Knopf, dann kommt der Computer von
    // selbst. Einmal in der Sekunde.
    function takt() {
      if (T.zu) return;
      if (T.ansicht === "lobby") { if (!T.lobbyAlt && darfStarten()) { T.lobbyAlt = true; lobbyZeichnen(); } return; }
      if (T.ergebnisBlatt && !T.lobbyAlt && darfStarten()) { T.lobbyAlt = true; T.ergebnisBlatt.zeichne?.(); }
      if (!laeuft() || T.still) return;
      const z = Date.now();
      bannerPruefen();
      computerPlanen();
      if (ueben) return;
      // Ich bin wieder da: selbst weiterspielen, wenn nur mein Gerät weg war.
      if (T.sitz >= 0 && T.ersetzt.has(T.sitz) && T.ersetzt.get(T.sitz) !== "2" && W.verbunden() && document.visibilityState === "visible" && !T.aus.length && !T.zeigt) {
        schicke(`${buchstabe(T.sitz)}+`);
        return;
      }
      // Die Runde ist um, und ich tue nichts: weiter.
      if (T.stand.phase === "runde" && binDran() && z - T.letzte > WEITER_MS + 3000) schicke(`${buchstabe(T.sitz)}B`);
      const weg = wartenAuf().find((p) => !p.online && z - Math.max(T.offSeit[p.k] || 0, T.letzte) > ERSATZ_SELBST_MS);
      const rang = amTisch().findIndex((p) => p.k === ICH);
      if (weg && rang >= 0 && !T.aus.length && z - Math.max(T.offSeit[weg.k] || 0, T.letzte) > ERSATZ_SELBST_MS + rang * 4000) schicke(`${buchstabe(weg.sitz)}*1`);
    }
    // Die Personen, auf die der Tisch gerade wartet (nicht ich, nicht der
    // Computer).
    function wartenAuf() {
      if (!laeuft()) return [];
      return T.logik.dran(T.basis).filter((s) => !computerSpielt(s)).map(person).filter((p) => !p.ich);
    }

    function bannerPruefen() {
      let was = null;
      const z = Date.now();
      const neueRunde = bereich?.neueRunde?.(raum);
      if (neueRunde) {
        was = { id: `runde${neueRunde.nr}`, text: "Die Leitung hat eine neue Runde gestartet.", tat: "Zum Tisch", tun: () => neueRunde.hin() };
      } else if (laeuft() && T.sitz >= 0 && T.ersetzt.has(T.sitz)) {
        was = { id: "ich", text: "Der Computer spielt gerade für dich.", tat: "Selbst spielen", tun: () => schicke(`${buchstabe(T.sitz)}+`) };
      } else if (laeuft() && !ueben && T.sitz >= 0) {
        const lang = wartenAuf().map((p) => ({ p, ms: z - Math.max(p.online ? 0 : T.offSeit[p.k] || 0, T.letzte) }));
        const weg = lang.find((x) => !x.p.online && x.ms > ERSATZ_KNOPF_MS) || lang.find((x) => x.p.online && x.ms > ERSATZ_WACH_MS);
        const langsam = lang.find((x) => x.p.online && x.ms > ERINNERN_MS);
        if (weg) was = { id: `weg${weg.p.sitz}`, text: weg.p.online ? `${weg.p.name} überlegt schon lange.` : `${weg.p.name} ist gerade nicht da.`, tat: "Computer spielt weiter", tun: () => schicke(`${buchstabe(weg.p.sitz)}*${weg.p.online ? 2 : 1}`) };
        else if (langsam && T.erinnert !== `${T.partie.nr}-${T.n}`) was = { id: `dran${langsam.p.sitz}`, text: `${langsam.p.name} ist dran.`, tat: "Erinnern", tun: () => { T.erinnert = `${T.partie.nr}-${T.n}`; erinnern(langsam.p.k); bannerPruefen(); } };
      }
      const id = was?.id || "";
      if (T.hinweisZu === id) return;
      T.hinweisZu = id;
      banner.replaceChildren();
      banner.hidden = !was;
      if (was) banner.append(el("span", "", was.text), knopf(was.tat, "ist-klein ist-voll", was.tun));
      feld.classList.toggle("hat-banner", Boolean(was));
    }

    // -- «Du bist dran» ------------------------------------------------------------
    function erinnern(an) {
      ref(`erinnern/${ICH}`).set({ an, t: W.TIMESTAMP() }).catch(() => {});
      W.meldung("Erinnerung geschickt.");
    }
    function erinnert(von) {
      if (!binDran()) return;
      W.ton("erinnern");
      W.spuere([60, 60, 120]);
      W.meldung(`${T.spieler[von]?.name || "Der Tisch"} wartet: Du bist dran.`);
    }

    // -- Die Partie beginnt ----------------------------------------------------------
    function partieGesetzt(roh) {
      const sitze = Object.keys(roh.sitze || {}).sort((a, b) => a - b).map((i) => roh.sitze[i]);
      const p = { nr: Number(roh.nr), saat: Number(roh.saat), regel: String(roh.regel), ms: Number(roh.ms) || 0, sitze };
      if (T.partie && T.partie.nr === p.nr) return;
      T.zugAb?.();
      T.partie = p;
      T.logik = T.spiel.logik();
      T.sitz = sitze.findIndex((s) => s.k === ICH);
      const neuStand = () => T.logik.neu({ saat: p.saat, anzahl: sitze.length, regel: p.regel });
      Object.assign(T, { basis: neuStand(), stand: neuStand(), n: 0, puffer: new Map(), aus: [], ersetzt: new Map(), schritte: [], still: true, letzte: Date.now(), botAuf: "", dranGemeldet: "", geschrieben: "", erinnert: "" });
      window.clearTimeout(T.botUhr);
      T.ergebnisBlatt?.schliesse();
      rundeBlattZu();
      spielAnsicht();
      if (ueben) { los(true); return; }
      const nr = p.nr;
      const r = ref(`zuege/${nr}`);
      const f = (s) => { if (T.partie.nr === nr) angekommen(Number(s.key), String(s.val())); };
      r.on("child_added", f, (fehler) => console.warn("Züge nicht lesbar", fehler));
      T.zugAb = () => r.off("child_added", f);
      r.once("value").then(() => { if (!T.zu && T.partie.nr === nr) los(T.n === 0); }, () => { if (!T.zu) los(false); });
    }
    // Alle Züge bis jetzt sind da: das Bild zeigen und mitspielen. frisch:
    // Die Partie beginnt gerade, die Karten werden ausgeteilt.
    async function los(frisch) {
      T.still = true;
      neuRechnen();
      if (T.stand.ende) T.endeGesehen = true;
      const brett = T.brett;
      T.zeigt = true;
      T.still = false;
      try {
        await brett.zeige(W.kopie(T.stand), null, 0);
        lage();
        if (T.sitz < 0 && !T.stand.ende) W.meldung("Die Partie läuft schon. Bei der nächsten spielst du mit.");
        if (frisch && !T.stand.ende) await brett.austeilen?.();
      } catch (fehler) { console.warn("Austeilen", fehler); }
      if (T.zu || T.brett !== brett) return;
      T.zeigt = false;
      if (T.schritte.length) zeigen(); else { lage(); nachher(); }
    }

    function spielAnsicht() {
      T.ansicht = "spiel";
      feld.className = `st st-${T.spiel.art} ist-spiel${T.sitz < 0 ? " ist-zuschauer" : ""}`;
      titelName.textContent = ueben ? T.spiel.titel : T.info?.name || T.spiel.titel;
      T.brett?.weg?.();
      T.brett = T.spiel.brett({
        satz, feld,
        sitz: () => T.sitz, stand: () => T.stand, person, namen, n: T.partie.sitze.length,
        amZug: () => binDran() && !T.zu,
        schicke: (rest) => binDran() && schicke(`${buchstabe(T.sitz)}${rest}`),
        anfaenger: () => Number(W.liesJson(`spielrunde.gespielt.${T.spiel.id}`, 0)) < 2,
        zurueckHolen: () => { if (T.sitz >= 0 && T.ersetzt.has(T.sitz) && laeuft()) { schicke(`${buchstabe(T.sitz)}+`); return true; } return false; },
      });
      mitte.replaceChildren(T.brett.knoten);
      T.brett.masse();
      W.wachHalten(true);
    }

    // -- Zwischen den Runden (Tiefstapler) ------------------------------------------
    function rundeBlatt() {
      if (T.rundenBlatt?.nr === T.stand.runde) { T.rundenBlatt.zeichne(); return; }
      rundeBlattZu();
      const nr = T.stand.runde;
      if (T.rundeGeplant === `${T.partie.nr}-${nr}`) return;
      T.rundeGeplant = `${T.partie.nr}-${nr}`;
      // Erst die aufgedeckten Karten ansehen, dann die Zahlen.
      window.setTimeout(() => {
        if (T.zu || !T.stand || T.stand.runde !== nr || T.stand.phase !== "runde") { T.rundeGeplant = ""; return; }
        const koerper = el("div");
        const unten = el("div", "sr-reihe ist-mitte st-fuss");
        const weiter = knopf("Weiter", "ist-voll ist-gross", () => { if (binDran()) schicke(`${buchstabe(T.sitz)}B`); });
        const wer = el("p", "sr-text ist-leise");
        unten.append(weiter);
        const b = W.blatt({ titel: `Runde ${nr}`, fest: true, klasse: `st-runde ist-${T.spiel.art}`, inhalt: [koerper, wer, unten] });
        const bis = T.letzte + WEITER_MS;
        koerper.append(T.brett.tafel({ runde: true }));
        const zeichne = () => {
          const ich = binDran();
          weiter.hidden = !ich;
          const s = Math.max(0, Math.ceil((bis - Date.now()) / 1000));
          weiter.lastChild.textContent = s > 0 && !ueben ? `Weiter (${s})` : "Weiter";
          const warten = T.logik.dran(T.stand).filter((x) => x !== T.sitz && !computerSpielt(x)).map(namen);
          wer.textContent = !ich && warten.length ? `Wartet auf ${warten.join(", ")}` : "";
          wer.hidden = !wer.textContent;
          unten.hidden = !ich;
        };
        zeichne();
        const uhr = window.setInterval(() => {
          if (T.zu || !T.rundenBlatt) { window.clearInterval(uhr); return; }
          const s = Math.max(0, Math.ceil((bis - Date.now()) / 1000));
          if (binDran()) { weiter.lastChild.textContent = s > 0 && !ueben ? `Weiter (${s})` : "Weiter"; if (s <= 0 && !ueben) schicke(`${buchstabe(T.sitz)}B`); }
        }, 500);
        T.rundenBlatt = { nr, zeichne, schliesse: () => { window.clearInterval(uhr); b.schliesse(); } };
        W.ton("runde");
      }, W.ruhig() ? 600 : 2600);
    }
    function rundeBlattZu() {
      if (!T.rundenBlatt) return;
      const r = T.rundenBlatt;
      T.rundenBlatt = null;
      r.schliesse();
    }

    // -- Der Schluss -------------------------------------------------------------------
    const menschen = () => sitzListe().filter((s) => !W.istBot(s.k)).length;
    function ende() {
      const nr = T.partie.nr;
      rundeBlattZu();
      document.title = `${T.spiel.titel} · Spielrunde`;
      ergebnisSchreiben();
      if (T.ergebnisBlatt || T.ergebnisNr === nr) return;
      T.ergebnisNr = nr;
      // Wer sich erst jetzt dazusetzt, den geht die alte Partie nichts an.
      if (T.endeGesehen && T.sitz < 0) { T.endeGesehen = false; lobby(); return; }
      if (ueben) W.schreibeJson(UEBEN_KEY, null);
      if (T.sitz >= 0 && !T.endeGesehen) W.schreibeJson(`spielrunde.gespielt.${T.spiel.id}`, Number(W.liesJson(`spielrunde.gespielt.${T.spiel.id}`, 0)) + 1);
      const gesehen = T.endeGesehen;
      T.endeGesehen = false;
      window.setTimeout(() => { if (!T.zu && T.partie.nr === nr) ergebnisZeigen(gesehen); }, gesehen || W.ruhig() ? 200 : T.spiel.id === "tiefstapler" ? 2600 : 1300);
    }
    function ergebnisSchreiben() {
      if (ueben || !bereich?.id || menschen() < 2 || T.geschrieben === `${T.partie.nr}`) return;
      // Mein letzter Zug ist noch unterwegs: nachher() kommt wieder vorbei.
      if (!T.basis.ende) return;
      T.geschrieben = `${T.partie.nr}`;
      const nr = T.partie.nr;
      const rang = Math.max(0, amTisch().findIndex((p) => p.k === ICH));
      const liste = T.logik.plaetze(T.basis).map((p) => {
        const s = sitzListe()[p.sitz];
        return { ...(W.istBot(s.k) ? {} : { k: s.k }), n: s.n, p: p.platz, z: p.punkte };
      });
      window.setTimeout(() => {
        const r = W.db().ref(`bereich/${bereich.id}/ergebnis/${raum}-${nr}`);
        r.transaction((da) => (da === null ? { raum, spiel: T.spiel.id, ms: W.jetzt(), liste } : undefined), undefined, false).catch(() => {});
      }, rang * 1500);
      herz();
    }
    function ergebnisZeigen(still) {
      const plaetze = T.logik.plaetze(T.stand);
      const mein = plaetze.find((p) => p.sitz === T.sitz);
      const sieger = plaetze.filter((p) => p.platz === 1);
      const gewonnen = mein?.platz === 1;
      const wer = sieger.map((p) => namen(p.sitz));
      const kopfText = gewonnen ? (sieger.length > 1 ? "Geteilter Sieg" : "Du hast gewonnen") : `${wer.join(" und ")} ${sieger.length > 1 ? "gewinnen" : "gewinnt"}`;
      const oben = el("div", "st-sieg");
      const koepfe = el("div", "st-siegkoepfe");
      sieger.slice(0, 3).forEach((p) => { const x = person(p.sitz); koepfe.append(W.kopf(x.k, x.name, "ist-riesig")); });
      oben.append(koepfe, el("h2", "", kopfText));
      if (mein && !gewonnen) oben.append(el("p", "sr-text", `Du bist auf Platz ${mein.platz} von ${plaetze.length}.`));
      const reihe = el("div", "sr-reihe ist-mitte st-fuss ist-drei");
      const koerper = el("div");
      koerper.append(T.brett.tafel({ runde: false }));
      const b = W.blatt({ fest: true, klasse: `st-ergebnis ist-${T.spiel.art}`, inhalt: [oben, koerper, reihe], beiZu: () => { T.ergebnisBlatt = null; } });
      T.ergebnisBlatt = b;
      const zeichne = () => {
        reihe.replaceChildren();
        if (ueben) {
          reihe.append(knopf("Noch einmal", "ist-voll ist-gross", () => { b.schliesse(); uebenStarten(); }), knopf("Fertig", "ist-still", () => { b.schliesse(); gehen(true); }));
          return;
        }
        const ich = darfStarten();
        if (ich) reihe.append(knopf("Noch eine Partie", "ist-voll ist-gross", () => starten()));
        else reihe.append(el("p", "sr-text ist-leise", `${chef()?.n || "Jemand"} startet die nächste Partie.`));
        reihe.append(knopf("Tisch ansehen", "ist-still", () => { b.schliesse(); lobby(); }), knopf("Zur Spielrunde", "ist-still", () => { b.schliesse(); gehen(true); }));
      };
      T.lobbySeit = Date.now();
      T.lobbyAlt = false;
      zeichne();
      b.zeichne = zeichne;
      if (still) return;
      if (gewonnen) { W.ton("sieg"); W.spuere([30, 50, 80]); } else W.ton("schluss");
    }

    // -- Die Lobby ----------------------------------------------------------------------
    function lobby() {
      T.ansicht = "lobby";
      T.lobbySeit = Date.now();
      T.lobbyAlt = false;
      T.hinweisZu = "";
      banner.hidden = true;
      T.brett?.weg?.();
      W.wachHalten(false);
      lobbyZeichnen();
    }
    function lobbyZeichnen() {
      if (T.zu || T.ansicht !== "lobby" || !T.info) return;
      const s = T.spiel;
      feld.className = `st st-${s.art} ist-lobby`;
      titelName.textContent = T.info.name;
      titelUnter.textContent = s.titel;
      const da = amTisch();
      const wahl = T.wahl || { regel: s.vorgabe, bots: 0 };
      const ichStarte = darfStarten();
      const karteL = el("div", "st-lobby");
      const kopfbild = el("div", "st-lobbybild");
      kopfbild.append(el("h1", "", s.titel), el("p", "", s.kurz));
      const innen = el("div", "st-lobbyinnen");
      let start = null;

      const leute = el("div", "st-plaetze");
      da.slice(0, MAX).forEach((p, i) => {
        const k = el("div", `st-sitz${p.k === ICH ? " bin-ich" : ""}`);
        k.append(W.kopf(p.k, p.n, "ist-gross"), el("span", "", p.k === ICH ? "Du" : p.n));
        if (i === 0) k.append(el("small", "", "startet"));
        leute.append(k);
      });
      const bots = Math.min(Number(wahl.bots) || 0, MAX - Math.min(MAX, da.length));
      for (let i = 0; i < bots; i += 1) {
        const k = el("div", "st-sitz ist-bot");
        k.append(W.kopf(`bot${i + 1}`, "", "ist-gross"), el("span", "", "Computer"));
        leute.append(k);
      }
      if (da.length + bots < MAX) {
        const k = el("div", "st-sitz ist-frei");
        k.append(el("span", "sr-kopf ist-gross", "+"), el("span", "", "frei"));
        leute.append(k);
      }
      innen.append(leute);

      const setzeWahl = (mehr) => {
        const neu = { regel: String(wahl.regel), bots: Number(wahl.bots) || 0, ...mehr };
        T.wahl = neu;
        ref("wahl").set(neu).catch(() => {});
        lobbyZeichnen();
      };
      if (ichStarte) {
        const z1 = el("div", "sr-feld");
        z1.append(el("h3", "", s.id === "tiefstapler" ? "Länge" : "Vorrat"), W.auswahl(s.regeln, String(wahl.regel), (r) => setzeWahl({ regel: r })).knoten);
        const z2 = el("div", "sr-feld ist-zeile");
        const t = el("div");
        t.append(el("h3", "", "Computer am Tisch"), el("p", "sr-text ist-leise", da.length < 2 ? "Allein am Tisch: mindestens einer" : "Füllen freie Plätze"));
        z2.append(t, W.zaehler(bots, { von: 0, bis: () => Math.max(0, MAX - da.length) }, (n) => setzeWahl({ bots: n })).knoten);
        innen.append(z1, z2);
        // Bleibt unten stehen: Wer startet, soll den Knopf nie suchen müssen.
        start = el("div", "st-lobbystart");
        const los = knopf(da.length + bots < 2 ? "Gegen den Computer starten" : "Partie starten", "ist-voll ist-gross", () => starten(), "start");
        start.append(los);
      } else {
        innen.append(el("p", "sr-text ist-mitte", `${satzAnfang(s.regelText(String(wahl.regel)))}. ${da[0]?.n || "Jemand"} startet die Partie.`));
      }
      const reihe = el("div", "sr-reihe ist-mitte");
      reihe.append(knopf("So geht das Spiel", "ist-still", () => anleitungZeigen(s.id), "buch"));
      if (bereich?.einladen) reihe.append(knopf("Link schicken", "ist-still", () => bereich.einladen(), "teilen"));
      innen.append(reihe);
      if (da.length > MAX) innen.append(el("p", "sr-text ist-leise ist-mitte", `Am Tisch haben ${MAX} Leute Platz, die übrigen schauen zu.`));
      karteL.append(kopfbild, innen);
      if (start) karteL.append(start);
      const rollte = mitte.firstChild?.scrollTop || 0;
      mitte.replaceChildren(karteL);
      karteL.scrollTop = rollte;
    }

    async function starten() {
      if (T.startet) return;
      T.startet = true;
      const vorher = T.partie?.nr || 0;
      try {
        if (laeuft() && !await W.frage("Neue Partie?", "Die laufende Partie wird abgebrochen.", { ja: "Neu beginnen" })) return;
        const wahl = T.wahl || {};
        const sitze = sitzeAus(amTisch().slice(0, MAX), Number(wahl.bots) || 0);
        const nr = (T.partie?.nr || 0) + 1;
        await ref("partie").set(partieNeu({ nr, regel: String(wahl.regel || T.spiel.vorgabe), sitze }));
      } catch (fehler) {
        // War jemand schneller, beginnt eben diese Partie.
        console.warn("Partie nicht gestartet", fehler);
        if ((T.partie?.nr || 0) <= vorher) W.meldung("Das hat nicht geklappt. Versuch es noch einmal.");
      } finally { T.startet = false; }
    }

    // -- Menü -------------------------------------------------------------------------------
    function menue() {
      const liste = el("div", "sr-menue");
      const b = W.blatt({ titel: ueben ? "Üben" : T.info?.name || "Tisch", klasse: `ist-klein ist-${T.spiel?.art || "ts"}`, inhalt: [liste] });
      const punkt = (zeichen, text, tun, klasse = "") => {
        const k = el("button", `sr-menuepunkt ${klasse}`.trim());
        k.type = "button";
        k.append(bild(zeichen), el("span", "", text));
        k.addEventListener("click", () => { b.schliesse(); tun(); });
        liste.append(k);
      };
      punkt("buch", "So geht das Spiel", () => anleitungZeigen(T.spiel.id));
      if (T.partie && T.ansicht === "spiel" && T.spiel.id === "tiefstapler") punkt("krone", "Zwischenstand", () => W.blatt({ titel: "Zwischenstand", klasse: `ist-${T.spiel.art}`, inhalt: [T.brett.tafel({ runde: false })] }));
      if (!ueben && bereich?.einladen) punkt("teilen", "Link schicken", () => bereich.einladen());
      if (!ueben && T.ansicht === "spiel" && (bereich?.istLeitung?.() || chef()?.k === ICH)) punkt("mischen", "Neue Partie beginnen", () => starten());
      if (ueben) punkt("mischen", "Neu beginnen", () => uebenStarten());
      punkt("tuer", ueben ? "Aufhören" : "Tisch verlassen", () => gehen(), laeuft() && T.sitz >= 0 && !ueben ? "ist-gefahr" : "");
      if (!ueben) {
        const schauen = amTisch().filter((p) => !sitzListe().some((s) => s.k === p.k));
        if (T.ansicht === "spiel" && schauen.length) liste.append(el("p", "sr-text ist-leise", `Es schauen zu: ${schauen.map((p) => p.n).join(", ")}`));
      }
    }

    // Den Platz gleich dem Computer geben, damit niemand warten muss.
    async function aufstehen() {
      for (let i = 0; i < 5 && !T.zu; i += 1) {
        try {
          const erg = await ref(`zuege/${T.partie.nr}/${T.n}`).transaction((da) => (da === null ? `${buchstabe(T.sitz)}*3` : undefined), undefined, false);
          if (erg?.committed) return;
        } catch { return; /* dann kommt er etwas später von selbst */ }
        await W.warte(120);
      }
    }
    async function gehen(ohneFrage = false) {
      if (!ohneFrage && !ueben && laeuft() && T.sitz >= 0 && !T.ersetzt.has(T.sitz)) {
        const ja = await W.frage("Tisch verlassen?", "Der Computer spielt für dich weiter. Solange die Partie läuft, kannst du zurückkommen.", { ja: "Verlassen", nein: "Bleiben" });
        if (!ja) return;
        await Promise.race([aufstehen(), W.warte(1500)]);
      }
      schliesse(true);
      beiWeg();
    }

    // -- Im Bereich melden, dass hier etwas los ist ------------------------------------------
    function herz() {
      if (ueben || T.zu || !bereich?.id || !T.info || !W.verbunden()) return;
      const da = amTisch();
      if (da[0]?.k !== ICH) return;
      const laeuftJetzt = laeuft();
      const wer = laeuftJetzt ? sitzListe().filter((s) => !W.istBot(s.k)).map((s) => s.n) : da.map((p) => p.n);
      const stand = { spiel: T.spiel.id, name: T.info.name, da: da.length, leute: wer.join(", ").slice(0, 300), laeuft: laeuftJetzt, seit: W.TIMESTAMP() };
      const text = JSON.stringify([stand.da, stand.leute, laeuftJetzt]);
      const neu = text !== T.herzText;
      if (!neu && Date.now() - (T.herzZuletzt || 0) < HERZ_MS) return;
      T.herzText = text;
      T.herzZuletzt = Date.now();
      W.db().ref(`bereich/${bereich.id}/tische/${raum}`).set(stand).catch(() => {});
    }

    // -- Verbinden ------------------------------------------------------------------------------
    async function melden() {
      if (ueben || T.zu || !T.info) return;
      const r = ref(`spieler/${ICH}`);
      try {
        // Erst der Eintrag, gleich dahinter das Abmelden für später: Die
        // Datenbank prüft es beim Anmelden, und ohne Eintrag wiese sie es ab.
        const alt = T.spieler[ICH];
        await Promise.all([
          r.set({ name: W.meinName().slice(0, 24) || "Gast", online: true, seit: Number(alt?.seit) || W.TIMESTAMP() }),
          r.child("online").onDisconnect().set(false),
        ]);
      } catch (fehler) { console.warn("Platz am Tisch nicht gemeldet", fehler); }
    }

    async function verbinden() {
      if (!W.db()) { scheitern("Keine Internetverbindung."); return; }
      mitte.replaceChildren(el("p", "sr-text ist-mitte st-laden", "Tisch wird geladen …"));
      let da = null;
      try {
        const s = await Promise.race([ref().once("value"), W.warte(12000).then(() => null)]);
        if (!s) { scheitern("Keine Verbindung zum Tisch.", true); return; }
        da = s.val();
      } catch (fehler) { console.warn(fehler); scheitern("Der Tisch liess sich nicht öffnen.", true); return; }
      if (T.zu) return;
      if (!da?.info || !spielVon(da.info.spiel)) { scheitern("Diesen Tisch gibt es nicht mehr."); return; }
      T.info = da.info;
      T.spiel = spielVon(da.info.spiel);
      T.spieler = da.spieler || {};
      T.wahl = da.wahl || null;
      const hoere = (pfad, art, f) => T.ab.push(W.hoere(ref(pfad), art, f));
      hoere("spieler", "value", (s) => {
        const neu = s.val() || {};
        const z = Date.now();
        Object.keys({ ...T.spieler, ...neu }).forEach((k) => {
          const on = Boolean(neu[k]?.online);
          if (on) delete T.offSeit[k]; else if (!T.offSeit[k]) T.offSeit[k] = z;
        });
        const vorher = T.spieler;
        T.spieler = neu;
        // Ein zweites Fenster, das zugeht, meldet mich ab, obwohl ich da bin.
        if (!T.zu && T.gemeldet && W.verbunden() && !neu[ICH]?.online) { T.gemeldet = false; melden().then(() => { T.gemeldet = true; }); }
        if (T.ansicht === "lobby") {
          if (Object.keys(neu).some((k) => neu[k].online && !vorher[k]?.online && k !== ICH) && T.gemeldet) W.ton("da");
          lobbyZeichnen();
        } else if (!T.zeigt) lage();
        T.ergebnisBlatt?.zeichne?.();
        herz();
        computerPlanen();
      });
      hoere("wahl", "value", (s) => { T.wahl = s.val() || T.wahl; lobbyZeichnen(); });
      hoere("partie", "value", (s) => { const p = s.val(); if (p?.sitze) { partieGesetzt(p); herz(); } });
      const seitJetzt = W.jetzt();
      const ruf = (s) => { const e = s.val(); if (e?.an === ICH && s.key !== ICH && Number(e.t) > seitJetzt - 2000 && W.jetzt() - Number(e.t) < 9000) erinnert(s.key); };
      hoere("erinnern", "child_added", ruf);
      hoere("erinnern", "child_changed", ruf);
      T.ab.push(W.beiVerbindung((an) => {
        window.clearTimeout(T.netzUhr);
        if (an) { netz.hidden = true; melden(); } else T.netzUhr = window.setTimeout(() => { if (!T.zu && !W.verbunden()) netz.hidden = false; }, 2500);
      }));
      await melden();
      T.gemeldet = true;
      if (!T.partie) lobby();
      herz();
    }
    function scheitern(text, nochmal = false) {
      if (T.zu) return;
      const k = el("div", "sr-karte st-fehler");
      k.append(el("p", "sr-text", text));
      const reihe = el("div", "sr-reihe ist-mitte");
      if (nochmal) reihe.append(knopf("Noch einmal", "ist-voll", () => { T.ab.forEach((f) => f()); T.ab = []; verbinden(); }));
      reihe.append(knopf("Zur Spielrunde", "ist-still", () => { schliesse(false); beiWeg(); }));
      k.append(reihe);
      mitte.replaceChildren(k);
    }

    // -- Allein üben -----------------------------------------------------------------------------
    const UEBEN_KEY = "spielrunde.ueben";
    function merkeUeben(text) {
      const u = W.liesJson(UEBEN_KEY, null);
      if (u?.partie) { u.zuege.push(text); W.schreibeJson(UEBEN_KEY, u); }
    }
    function uebenStarten() {
      const s = T.spiel;
      let gegner = Number(W.liesJson("spielrunde.uebengegner", 3)) || 3;
      let regel = s.regeln.some((r) => r.wert === W.liesJson(`spielrunde.uebenregel.${s.id}`, "")) ? W.liesJson(`spielrunde.uebenregel.${s.id}`, "") : s.regeln[0].wert;
      const z1 = el("div", "sr-feld");
      z1.append(el("h3", "", s.id === "tiefstapler" ? "Länge" : "Vorrat"), W.auswahl(s.regeln, regel, (r) => { regel = r; }).knoten);
      const z2 = el("div", "sr-feld ist-zeile");
      z2.append(el("h3", "", "Gegner"), W.zaehler(gegner, { von: 1, bis: 9 }, (n) => { gegner = n; }).knoten);
      let los = false;
      const b = W.blatt({
        titel: `${s.titel} üben`, klasse: `ist-klein ist-${s.art}`, inhalt: [el("p", "sr-text ist-leise", "Gegen den Computer, nur auf diesem Gerät."), z1, z2],
        beiZu: () => { if (!los && !T.partie) gehen(true); },
      });
      b.koerper.append(knopf("Los", "ist-voll ist-gross", () => {
        los = true;
        W.schreibeJson("spielrunde.uebengegner", gegner);
        W.schreibeJson(`spielrunde.uebenregel.${s.id}`, regel);
        b.schliesse();
        const sitze = sitzeAus([{ k: ICH, n: W.meinName() || "Du" }], gegner);
        // Wer übt, sitzt irgendwo – nicht immer vorn.
        const reihe = W.mischen(Object.values(sitze));
        const partie = { nr: (T.partie?.nr || 0) + 1, saat: W.saat(), regel, ms: Date.now(), sitze: Object.fromEntries(reihe.map((x, i) => [i, x])) };
        W.schreibeJson(UEBEN_KEY, { spiel: s.id, partie, zuege: [] });
        T.ergebnisNr = 0;
        partieGesetzt(partie);
      }, "start"));
    }
    function uebenOeffnen() {
      T.spiel = spielVon(spielId);
      if (!T.spiel) { beiWeg(); return; }
      feld.className = `st st-${T.spiel.art} ist-spiel`;
      titelName.textContent = T.spiel.titel;
      // Eine angefangene Übung geht weiter.
      const u = W.liesJson(UEBEN_KEY, null);
      if (u?.spiel === T.spiel.id && u.partie && u.zuege?.length) {
        partieGesetztAus(u.partie, u.zuege);
        return;
      }
      uebenStarten();
    }
    function partieGesetztAus(partie, zuege) {
      const sitze = Object.keys(partie.sitze).sort((a, b) => a - b).map((i) => partie.sitze[i]);
      T.partie = { ...partie, sitze };
      T.logik = T.spiel.logik();
      T.sitz = sitze.findIndex((s) => s.k === ICH);
      T.basis = T.logik.neu({ saat: partie.saat, anzahl: sitze.length, regel: partie.regel });
      zuege.forEach((z) => T.logik.zug(T.basis, z));
      T.n = zuege.length;
      T.stand = W.kopie(T.basis);
      spielAnsicht();
      los(false);
    }

    // -- Auf und zu ---------------------------------------------------------------------------------
    const uhr = window.setInterval(takt, 1000);
    const herzUhr = window.setInterval(herz, 5000);
    const gross = () => { if (T.ansicht === "spiel") { T.brett.masse(); } };
    window.addEventListener("resize", gross);
    window.visualViewport?.addEventListener?.("resize", gross);
    const wiederDa = () => { if (document.visibilityState === "visible" && !T.zu) { if (!ueben && T.gemeldet) melden(); herz(); if (T.ansicht === "spiel" && !T.zeigt) lage(); } };
    document.addEventListener("visibilitychange", wiederDa);

    function schliesse(aufstehen = false) {
      if (T.zu) return;
      const letzter = amTisch().length <= 1;
      T.zu = true;
      window.clearInterval(uhr);
      window.clearInterval(herzUhr);
      window.clearTimeout(T.botUhr);
      window.clearTimeout(T.netzUhr);
      window.removeEventListener("resize", gross);
      window.visualViewport?.removeEventListener?.("resize", gross);
      document.removeEventListener("visibilitychange", wiederDa);
      T.zugAb?.();
      T.ab.forEach((f) => f());
      T.brett?.weg?.();
      W.blaetterZu();
      W.wachHalten(false);
      if (!ueben && T.info) {
        const r = ref(`spieler/${ICH}`);
        try {
          r.child("online").onDisconnect().cancel();
          if (aufstehen) r.remove().catch(() => {}); else if (T.spieler[ICH]) r.child("online").set(false).catch(() => {});
          if (letzter && bereich?.id) W.db().ref(`bereich/${bereich.id}/tische/${raum}`).remove().catch(() => {});
        } catch { /* beim Gehen egal */ }
      }
      feld.remove();
    }

    if (ueben) uebenOeffnen(); else verbinden();

    return {
      raum, schliesse, gehen, laeuft: () => laeuft() && T.sitz >= 0 && !ueben, lage,
      // Für die Prüfungen: der Stand, wie ihn dieses Gerät sieht.
      innen: T, schicke,
    };
  }

  window.SpielrundeTisch = { SPIELE, MAX, spielVon, oeffne, anleitungZeigen, sitzeAus, partieNeu, tischName };
})();
