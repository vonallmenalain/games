/*
 * stellwerk.js – Stellwerk.
 * ---------------------------------------------------------------------------
 * Ein Gleisnetz von oben. Aus einem Tunnel kommen farbige Züge, und jeder
 * muss in den Bahnhof seiner Farbe. Dazwischen liegen Weichen, über das ganze
 * Bild verteilt: Ein Tipp auf eine Weiche stellt sie um – sofort und immer.
 * Jeder Zug, der richtig ankommt, ist ein Punkt. Biegt einer falsch ab, geht
 * am Tunnel eine der drei Lampen aus; ist die letzte aus, ist die Runde vorbei.
 *
 * Die Runde beginnt mit zwei Weichen und drei Farben. Alle paar Züge wächst
 * das Netz: Mitten auf einem Gleis erscheint eine neue Weiche, von ihr ein
 * neues Gleis zu einem neuen Bahnhof in einer neuen Farbe – bis es elf
 * Weichen und zwölf Bahnhöfe sind. Der nächste Zug aus dem Tunnel fährt
 * gleich dorthin. Dazu kommen die Züge dichter und fahren schneller, stetig
 * und ohne Sprung.
 *
 * Alle Züge fahren gleich schnell, darum fährt nie einer auf einen anderen
 * auf. Bis zur ersten Weiche sind es immer mindestens vier Felder: So sieht
 * man einen Zug lange, bevor man für ihn etwas tun muss, und die meisten
 * Entscheide fallen unterwegs, nicht am Tunnel.
 *
 * Die Netze (NETZE) sind fest und einzeln ausgesucht; jede Runde nimmt eines
 * davon, vielleicht gespiegelt, mit gemischten Farben. Netz, Farben und Züge
 * kommen aus dem Zufall (zufall.js – im Turnier für alle dieselben).
 *
 * Gerechnet wird in festen Schritten (TAKT, 120 je Sekunde): Wer dieselben
 * Weichen im selben Schritt stellt, sieht dieselbe Runde – darum zeichnet die
 * Runde ihre Tipps auf (geist.js, zuege): a der Schritt, c die laufende
 * Nummer × 16 und was (0 der Start, 1 bis 11 die Weiche), und wer sie
 * anschaut, stellt dieselben Weichen im selben Schritt.
 *
 * Das Bild ist vorläufig: Zuerst soll das Spiel stimmen. Alles Gezeichnete
 * steht deshalb in einem Teil («Das Bild») und besteht aus wenigen Stücken –
 * Haus, Lok, Wagen, Tunnel, Weiche, Gleis –, die sich später durch Bilder
 * ersetzen lassen, ohne dass sich am Spiel etwas ändert.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "stellwerk") return;

  const host = document.querySelector("#wk-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: Netz, Farben und Züge. Funken nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("signalBox") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Gleise, Weichen und Züge, ohne Bild und ohne Ton. Er rechnet in
  // Feldern (das Netz ist 6 breit und 9 hoch) und in festen Schritten.
  function kernBauen() {
    const HZ = 120;
    const TAKT = 1 / HZ;
    const BREIT = 6, HOCH = 9;
    const LOK = 0.42;           // so lang ist die Lok (in Feldern)
    const WAGEN = 0.32;         // und ihr Wagen
    const KUPPLUNG = 0.06;
    const LEBEN = 3;            // so viele Züge dürfen falsch abbiegen – der dritte beendet die Runde
    // Ein Zug entscheidet sich nicht genau am Rand der Weiche, sondern ein
    // klein wenig später: Bis dahin sieht man noch keinen Unterschied, und
    // ein Tipp im letzten Moment zählt noch.
    const GNADE = 0.12;
    const AM_ZIEL = 0.2;        // so weit im Feld des Bahnhofs zählt der Zug
    const VERBLASST = 1.1;      // so lange sieht man einen falschen Zug noch (Sekunden)

    // Die Richtungen: 0 hinauf, 1 rechts, 2 hinunter, 3 links.
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    const RICHTUNG = { N: 0, O: 1, S: 2, W: 3 };

    // Die Netze. Jedes ist eine Reihe von Gleisen: zwei Ziffern (Spalte und
    // Zeile, wo es beginnt) und der Weg von Feld zu Feld. Das erste beginnt im
    // Tunnel, jedes weitere an einer neuen Weiche auf einem Gleis davor; am
    // Ende steht ein Bahnhof. In dieser Reihenfolge wächst das Netz.
    const NETZE = [
      "50SSSSWWSSOON 46SSWWWWN 44NNNNWWWW 35WWWS 10SSSS 05NN 42WWN 12WN 48O 22SS 30S 28NNW",
      "50SSSSSWWWWNNNN 15WSSO 45SSSWW 38NNWW 13WS 54WWNNW 32NNO 30W 34WN 47O 07SO 26S",
      "50SSSSSSSSWW 54WWWNN 24WWSSSSOO 48NNNWWW 46WWS 23OONNWW 04NNN 07O 31N 42W 02O 26W",
      "10SSSOOOONNNWW 23SSSSSOO 38NNNOON 51WWWN 36OOSS 26WWSSO 06NNOS 45NW 43N 21S 57W 04NNNN",
      "50SSSSWWWWSSSSW 14WNNNN 54SSSWWW 18OOOO 16WS 03OO 34NNN 32W 37NNO 35WS 01OO 56W",
      "02OOSSOOONNWWN 34SSWWWSSO 16NNWS 52NNWWWSWW 54SSS 14NW 20WW 56W 36SS 32S 07OOS 40S",
      "50SSSWWWWWNNNOOSSO 43SSSWWWWNN 16SSOOO 20OOSS 36SOOS 45WW 13NN 35N 41W 57NN 05O 28N",
      "50SSSSSSSSWWWWNN 57WWWNNWWN 54WWWWNNOO 22NNOO 13OOONNW 25OOS 20WWSSS 17W 01O 37N 18W 05S",
      "50SSSSSSSSWWW 55WWWWWNN 38NNWWS 35NNNNNWW 04OONN 16WSS 32OSS 30O 57W 36O 23WNN 12W",
      "20SSSSSOOOSS 35SSSOO 24WWNNNOSS 55NNNNWW 04SSOO 37WW 48NN 01NO 53WWN 33SO 41S 16N",
      "00SSSSOOOOOS 14NNNNOO 54NNNNW 20SSSOO 34SSW 33NNO 04SSSS 06OSS 17O 36SSO 38W 52W",
      "10SSSOOONNNW 33SSSSO 35OOSSSWW 42WWNN 55NNNN 23SSS 37WWWN 25WWNN 04O 21O 40O 07SOO",
    ];

    const id = (x, y) => y * BREIT + x;
    const BOGEN = Math.PI / 4;  // so lang ist ein Viertelbogen in einem Feld (Radius ein halbes)

    // Aus der Schreibweise das Netz: die Felder mit ihren Gleisen, die Weichen
    // in der Reihenfolge, in der sie erscheinen, die Bahnhöfe und der Weg vom
    // Tunnel zu jedem.
    function netzBauen(nr, spiegel) {
      const felder = new Array(BREIT * HOCH).fill(null);
      const weichen = [];
      const bahnhoefe = [];
      let tunnel = null;
      NETZE[nr].split(" ").forEach((text, i) => {
        let x = Number(text[0]), y = Number(text[1]);
        if (spiegel) x = BREIT - 1 - x;
        const weg = [...text.slice(2)].map((b) => {
          const r = RICHTUNG[b];
          return spiegel && (r & 1) ? 4 - r : r;
        });
        const strecke = [id(x, y)];
        if (i === 0) {
          tunnel = { feld: id(x, y), x, y, r: weg[0] };
          felder[id(x, y)] = { x, y, ein: weg[0], aus: [weg[0]], weiche: -1, bahnhof: -1, ast: 0 };
        } else {
          const f = felder[id(x, y)];
          f.weiche = weichen.length;
          f.aus.push(weg[0]);
          weichen.push({ nr: weichen.length, feld: id(x, y), x, y, ein: f.ein, aus: f.aus });
        }
        weg.forEach((r, j) => {
          x += DX[r];
          y += DY[r];
          const ende = j === weg.length - 1;
          felder[id(x, y)] = { x, y, ein: r, aus: ende ? [] : [weg[j + 1]], weiche: -1, bahnhof: ende ? i : -1, ast: i };
          strecke.push(id(x, y));
          if (ende) bahnhoefe.push({ nr: i, feld: id(x, y), x, y, ein: r, strecke });
        });
      });
      // Der Weg vom Tunnel zu jedem Bahnhof: jede Weiche darauf mit dem
      // Abstand vom Tunnel und wie sie stehen muss. erreicht: welche Bahnhöfe
      // hinter einem Feld liegen.
      const wege = bahnhoefe.map(() => null);
      const erreicht = new Array(felder.length).fill(null);
      const geh = (feld, L, liste) => {
        const f = felder[feld];
        if (f.bahnhof >= 0) {
          wege[f.bahnhof] = { L, weichen: liste };
          erreicht[feld] = 1 << f.bahnhof;
          return erreicht[feld];
        }
        let alle = 0;
        f.aus.forEach((r, j) => {
          const lang = feld === tunnel.feld ? 0.5 : r === f.ein ? 1 : BOGEN;
          const weiter = f.weiche >= 0 ? [...liste, { weiche: f.weiche, L, stellung: j }] : liste;
          alle |= geh(id(f.x + DX[r], f.y + DY[r]), L + lang, weiter);
        });
        erreicht[feld] = alle;
        return alle;
      };
      geh(tunnel.feld, 0, []);
      return { nr, spiegel, felder, weichen, bahnhoefe, tunnel, wege, erreicht };
    }

    // Wo man auf einem Feld ist, das man in Richtung ein betritt und in
    // Richtung aus verlässt, nach der Strecke s: Ort und Fahrtrichtung.
    // Gerade oder ein Viertelbogen. (Nur fürs Bild.)
    function ortIn(x, y, ein, aus, s, raus = { x: 0, y: 0, dx: 0, dy: 0 }) {
      const ex = DX[ein], ey = DY[ein];
      if (aus < 0 || aus === ein || s <= 0) {
        raus.x = x + ex * (s - 0.5);
        raus.y = y + ey * (s - 0.5);
        raus.dx = ex;
        raus.dy = ey;
        return raus;
      }
      const ax = DX[aus], ay = DY[aus];
      const w = Math.min(s, BOGEN) * 2;
      const c = Math.cos(w), t = Math.sin(w), rest = Math.max(0, s - BOGEN);
      raus.x = x + (ax - ex) * 0.5 - ax * 0.5 * c + ex * 0.5 * t + ax * rest;
      raus.y = y + (ay - ey) * 0.5 - ay * 0.5 * c + ey * 0.5 * t + ay * rest;
      raus.dx = ex * c + ax * t;
      raus.dy = ey * c + ay * t;
      return raus;
    }

    // --- Die Kurve ------------------------------------------------------------
    // Fest und vorhersehbar, nach der Zahl der Züge (k zählt ab 0).
    // AB[i]: Mit diesem Zug kommt Weiche i dazu.
    const AB = [0, 0, 4, 8, 12, 17, 22, 28, 34, 41, 48];
    const VORHER = 1.1;         // so lange vor seinem ersten Zug erscheint ein Bahnhof (Sekunden)
    const PAUSE = 0.9;          // die Atempause, wenn das Netz wächst (Sekunden mehr Abstand)
    // Das Tempo in Feldern je Sekunde, nach der Zeit: für alle Züge dasselbe.
    const tempoBei = (sek) => Math.min(2, 1.1 + 0.0065 * sek);
    // Der Abstand von Zug zu Zug (Sekunden, im Mittel): Je Sekunde kommen
    // stetig mehr.
    const abstandBei = (k) => Math.max(0.72, 1 / (1 / 2.6 + 0.0075 * k + 0.0001 * k * k));
    const STREU = 0.22;         // so weit weicht ein Abstand vom Mittel ab
    const MIN_FELDER = 1.15;    // so weit liegen zwei Züge immer mindestens auseinander

    // Der Fahrplan: das Netz, die Farben und die Züge – einer nach dem andern
    // gewürfelt, so viele wie gebraucht. Er hängt nicht davon ab, wie gestellt wird.
    function neuerFahrplan(zahl, farbGruppen) {
      const netz = netzBauen(Math.min(NETZE.length - 1, Math.floor(zahl() * NETZE.length)), zahl() < 0.5);
      // Die Farben: in jeder Gruppe gemischt, die Gruppen der Reihe nach –
      // zuerst die, die man am leichtesten unterscheidet.
      const farben = [];
      for (const gruppe of farbGruppen) {
        const rest = [...gruppe];
        while (rest.length) farben.push(rest.splice(Math.min(rest.length - 1, Math.floor(zahl() * rest.length)), 1)[0]);
      }
      return { zahl, netz, farben, zuege: [] };
    }

    const offenBei = (k) => { let n = 0; while (n < AB.length && AB[n] <= k) n += 1; return n; };

    function zugNr(F, k) {
      while (F.zuege.length <= k) {
        const n = F.zuege.length;
        const vor = F.zuege[n - 1] || null;
        const offen = offenBei(n);
        const neu = n > 0 && offen > offenBei(n - 1);
        // Der erste Zug nach einer neuen Weiche fährt in ihren Bahnhof; sonst
        // irgendeiner, nur nie dreimal nacheinander derselbe.
        let ziel = Math.min(offen, Math.floor(F.zahl() * (offen + 1)));
        const gleich = n >= 2 && vor.ziel === F.zuege[n - 2].ziel ? vor.ziel : -1;
        if (ziel === gleich) ziel = (ziel + 1 + Math.min(offen - 1, Math.floor(F.zahl() * offen))) % (offen + 1);
        if (neu) ziel = offen;
        const streu = 1 - STREU + 2 * STREU * F.zahl();
        let tick0 = Math.round(0.35 * HZ);
        if (vor) {
          const min = MIN_FELDER / tempoBei(vor.tick0 / HZ);
          tick0 = vor.tick0 + Math.round(Math.max(min, abstandBei(n) * streu + (neu ? PAUSE : 0)) * HZ);
        }
        F.zuege.push({ k: n, ziel, tick0, neu });
      }
      return F.zuege[k];
    }

    // --- Ein Lauf --------------------------------------------------------------
    function neuerLauf(F) {
      // Jede Weiche steht zuerst geradeaus, auf dem Gleis, das schon da war –
      // nur die erste auf dem Weg des ersten Zuges steht falsch für ihn: Er
      // lehrt das Tippen.
      const w = F.netz.weichen.map((_, i) => ({ lage: 0, aktiv: AB[i] === 0 }));
      const erste = F.netz.wege[zugNr(F, 0).ziel].weichen.find((q) => w[q.weiche].aktiv);
      if (erste) w[erste.weiche].lage = 1 - erste.stellung;
      return {
        F,
        tick: 0,
        weg: 0,                 // so weit ist ein Zug gefahren, der am Anfang losfuhr (Felder)
        tempo: tempoBei(0),
        punkte: 0,
        fehler: 0,
        w,
        offen: offenBei(0),     // so viele Weichen gibt es schon
        naechster: 0,           // der nächste Zug, der noch nicht losgefahren ist
        fahrt: [],              // die Züge auf dem Netz
        aus: false,
        falsch: null,           // { k, weiche, ziel } – der letzte Zug, der falsch abbog
        endTick: 0,
        ereignis: [],
      };
    }

    // Ein Tipp auf Weiche i: Sie liegt sofort anders herum. Wer schon darauf
    // ist, fährt seinen Weg zu Ende.
    function tippe(S, i) {
      const w = S.w[i];
      if (!w || !w.aktiv || S.aus) return false;
      w.lage = 1 - w.lage;
      S.ereignis.push({ art: "tipp", weiche: i });
      return true;
    }

    // Das nächste Feld eines Zuges, hinter seinem letzten Stück.
    function anhaengen(S, z, feld, aus) {
      const f = S.F.netz.felder[feld];
      const L = z.stuecke.length ? z.bis : 0;
      let lang = 1;
      if (z.stuecke.length === 0) lang = 0.5;        // aus der Mitte des Tunnels
      else if (aus < 0) lang = 0.5;                  // bis in die Mitte des Bahnhofs
      else if (aus !== f.ein) lang = BOGEN;
      z.stuecke.push({ feld, ein: f.ein, aus, L, lang });
      z.bis = L + lang;
      z.dann = aus < 0 ? -1 : id(f.x + DX[aus], f.y + DY[aus]);
    }

    const kopf = (S, z) => S.weg - z.weg0;

    function schritt(S) {
      S.ereignis = [];
      if (S.aus) return;
      S.tick += 1;
      S.tempo = tempoBei(S.tick / HZ);
      S.weg += S.tempo * TAKT;
      const { netz } = S.F;
      // Das Netz wächst, kurz bevor der erste Zug dorthin losfährt.
      while (S.offen < AB.length && S.tick >= zugNr(S.F, AB[S.offen]).tick0 - VORHER * HZ) {
        S.w[S.offen].aktiv = true;
        S.ereignis.push({ art: "neu", weiche: S.offen, bahnhof: S.offen + 1 });
        S.offen += 1;
      }
      // Neue Züge.
      while (zugNr(S.F, S.naechster).tick0 <= S.tick) {
        const z = zugNr(S.F, S.naechster);
        const neu = { k: z.k, ziel: z.ziel, weg0: S.weg, stuecke: [], bis: 0, dann: -1, falsch: 0, angekommen: false };
        anhaengen(S, neu, netz.tunnel.feld, netz.tunnel.r);
        S.fahrt.push(neu);
        S.naechster += 1;
        S.ereignis.push({ art: "zug", k: z.k, ziel: z.ziel });
      }
      // Die Züge fahren. An jeder Weiche nehmen sie die Lage, die sie hat.
      for (const z of S.fahrt) {
        const d = kopf(S, z);
        const f = z.dann >= 0 ? netz.felder[z.dann] : null;
        if (f) {
          const w = f.weiche >= 0 && S.w[f.weiche].aktiv ? S.w[f.weiche] : null;
          if (d >= z.bis + (w ? GNADE : 0)) {
            const feld = z.dann;
            const aus = f.bahnhof >= 0 ? -1 : f.aus[w ? w.lage : 0];
            anhaengen(S, z, feld, aus);
            if (w && !z.falsch) {
              if ((netz.erreicht[z.dann] >> z.ziel) & 1) S.ereignis.push({ art: "ueber", weiche: f.weiche, k: z.k });
              else {
                z.falsch = S.tick;
                S.fehler += 1;
                S.falsch = { k: z.k, weiche: f.weiche, ziel: z.ziel };
                S.ereignis.push({ art: "falsch", k: z.k, weiche: f.weiche, ziel: z.ziel });
                if (S.fehler >= LEBEN) {
                  S.aus = true;
                  S.endTick = S.tick;
                  return;
                }
              }
            }
          }
        } else if (!z.falsch && !z.angekommen && d >= z.bis - 0.5 + AM_ZIEL) {
          z.angekommen = true;
          S.punkte += 1;
          S.ereignis.push({ art: "ankunft", k: z.k, ziel: z.ziel });
        }
      }
      // Wer im Bahnhof verschwunden ist, und wer falsch fuhr und verblasst ist, ist weg.
      const lang = LOK + KUPPLUNG + WAGEN;
      S.fahrt = S.fahrt.filter((z) => (z.falsch ? S.tick - z.falsch < VERBLASST * HZ : !(z.angekommen && kopf(S, z) - lang >= z.bis - 0.3)));
    }

    // Welcher Zug als nächster über Weiche i fährt und wie sie für ihn stehen
    // muss – oder null. wann in Sekunden. Für den Piloten und den Hinweis.
    function naechsterUeber(S, i) {
      let best = null;
      const pruefe = (k, ziel, d, spaeter) => {
        for (const q of S.F.netz.wege[ziel].weichen) {
          if (q.weiche !== i) continue;
          const noch = q.L + GNADE - d;
          if (noch <= 0) return;
          const wann = spaeter + noch / S.tempo;
          if (!best || wann < best.wann) best = { k, wann, stellung: q.stellung };
        }
      };
      for (const z of S.fahrt) if (!z.falsch && !z.angekommen) pruefe(z.k, z.ziel, kopf(S, z), 0);
      if (!best) {
        const z = zugNr(S.F, S.naechster);
        pruefe(z.k, z.ziel, 0, (z.tick0 - S.tick) / HZ);
      }
      return best;
    }

    return {
      K: { HZ, TAKT, BREIT, HOCH, LOK, WAGEN, KUPPLUNG, LEBEN, GNADE, AM_ZIEL, VERBLASST, BOGEN, AB, VORHER, PAUSE, MIN_FELDER, WEICHEN: AB.length },
      NETZE, DX, DY, netzBauen, ortIn, tempoBei, abstandBei, offenBei,
      neuerFahrplan, zugNr, neuerLauf, tippe, schritt, kopf, naechsterUeber,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const { HZ, LOK, WAGEN, KUPPLUNG, WEICHEN, LEBEN } = K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1800;          // so lange sieht man den letzten falschen Zug, bevor die Tafel kommt
  const AUFHOLEN_MAX = 12;        // so viele Schritte holt ein Bild höchstens auf
  const ZUG_VORHER = 5;           // im Multiplayer: so viele Tipps davor reisen mit (b)
  const ZUG_STELLE = 512;         // jeder davon in einer Stelle zu 512
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.stellwerk", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Farben der Züge und Bahnhöfe – nur Farben, keine Zeichen darauf: Die
  // verwirrten beim Spielen mehr, als sie halfen. a ist die Lok und das Dach,
  // b der Wagen und die Wand.
  const FARBE = [
    { name: "rot", a: "#e0243c", b: "#e0243c" },
    { name: "blau", a: "#25a0ff", b: "#25a0ff" },
    { name: "gelb", a: "#ffde26", b: "#ffde26" },
    { name: "grün", a: "#25b34b", b: "#25b34b" },
    { name: "weiss", a: "#f2f4f5", b: "#f2f4f5" },
    { name: "schwarz", a: "#20262c", b: "#20262c" },
    { name: "violett", a: "#9a3fe0", b: "#9a3fe0" },
    { name: "orange", a: "#ff8c1a", b: "#ff8c1a" },
    { name: "rot-weiss", a: "#e0243c", b: "#f2f4f5" },
    { name: "blau-gelb", a: "#25a0ff", b: "#ffde26" },
    { name: "schwarz-grün", a: "#20262c", b: "#25b34b" },
    { name: "weiss-violett", a: "#f2f4f5", b: "#9a3fe0" },
  ];
  // Die einfarbigen zuerst, die zweifarbigen zuletzt; innerhalb einer Gruppe
  // mischt der Fahrplan.
  const FARB_GRUPPEN = [[0, 1, 2], [3, 4, 5], [6, 7], [8, 9, 10, 11]];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const viele = (n, wert) => new Array(n).fill(wert);
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns: Weichen, Züge, Punkte
    punkte: 0,
    tipps: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der der letzte Zug falsch abbog
    dauer: 0,               // die Spielzeit dann (Sekunden)
    zeit: 0,                // die Bildzeit – läuft immer
    losMs: 0,               // wann die Runde begann (performance.now)
    neuling: false,         // die ersten Runden: mehr Hinweise an den Weichen
    gestellt: [],           // je Weiche: wann zuletzt umgestellt (Bildzeit)
    daSeit: [],             // je Weiche: wann sie erschien
    ankunft: [],            // je Bahnhof: wann zuletzt einer ankam
    gesucht: [],            // je Bahnhof: wann zuletzt ein Zug hierher falsch abbog
    lampe: [],              // je Lampe: wann sie ausging
    fehlerRing: [],         // { weiche, seit } – wo einer falsch abbog
    funken: [],
    maus: -1,               // die Weiche unter dem Mauszeiger
    autopilot: false,       // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    zugNr: 0,               // die Tipps der Aufzeichnung (geist.js, zuege)
    zugVerlauf: [],
    stumm: false,           // beim Neuaufbau einer angeschauten Runde: kein Ton, kein Bild
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let aufnahme = null;
  let zuschauer = null;
  let klNacht = null;
  let klFahrt = null;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 50) {
    if (state.stumm) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    klNacht = klang()?.kulisse?.("stellwerk.nacht", { laut: 0.4 }) || null;
    klFahrt = klang()?.kulisse?.("stellwerk.fahrt", { laut: 0 }) || null;
  }

  function kulissenAus() {
    klNacht?.stop();
    klFahrt?.stop();
    klNacht = null;
    klFahrt = null;
  }

  // ---------------------------------------------------------------------------
  // Was auf dem Netz geschieht
  // ---------------------------------------------------------------------------
  function funkenStoss(x, y, n, farbe) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl && state.funken.length < 120; i += 1) {
      const w = Math.random() * TAU, v = 0.8 + Math.random() * 1.6, leben = 0.3 + Math.random() * 0.35;
      state.funken.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, leben, max: leben, farbe });
    }
  }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "tipp") {
        state.gestellt[e.weiche] = state.stumm ? -9 : state.zeit;
        ton("stellwerk.weiche", { laut: 0.8, hoehe: 0.92 + (e.weiche % 5) * 0.04 }, 20);
      } else if (e.art === "zug") {
        ton("stellwerk.ansage", { laut: 0.2 }, 80);
      } else if (e.art === "neu") {
        state.daSeit[e.weiche] = state.stumm ? -9 : state.zeit;
        ton("stellwerk.stufe", { laut: 0.6 }, 0);
      } else if (e.art === "ankunft") {
        state.punkte = S.punkte;
        if (state.stumm) continue;
        shell.setCount(state.punkte);
        state.ankunft[e.ziel] = state.zeit;
        const b = S.F.netz.bahnhoefe[e.ziel];
        funkenStoss(b.x, b.y, 10, FARBE[S.F.farben[e.ziel]].a);
        ton("stellwerk.ankunft", { laut: 0.6, hoehe: 0.89 + (e.ziel % 6) * 0.07 }, 0);
        gegner?.takt(state.punkte);
      } else if (e.art === "falsch") {
        state.lampe[S.fehler - 1] = state.stumm ? -9 : state.zeit;
        if (!state.stumm) {
          state.gesucht[e.ziel] = state.zeit;
          state.fehlerRing.push({ weiche: e.weiche, seit: state.zeit });
          ton("stellwerk.falsch", { laut: 0.8 }, 0);
          kids()?.vibrate?.([30, 40, 60]);
        }
        if (S.aus) schluss(state.phase === "zuschauen");
      }
    }
  }

  // Die letzte Lampe ist aus: Die Züge bremsen, und kurz darauf kommt die Tafel.
  function schluss(nurBild = false) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-3;
    state.dauer = state.S.endTick / HZ;
    state.grund = "falsch";
    ton("stellwerk.halt", { laut: 0.9 }, 0);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Tipps der Aufzeichnung (geist.js, zuege) und des Multiplayers
  // ---------------------------------------------------------------------------
  /*
   * Jeder Tipp ist ein Zug: { a, b, c } mit
   *   a   der Schritt, in dem er wirkt
   *   c   die laufende Nummer × 16 + was: 0 der Start, 1 bis 11 die Weiche
   *   b   im Multiplayer die bis zu fünf Tipps davor, wenn sie höchstens 15
   *       Schritte zurückliegen: je 1 + was + 16 × wie viele Schritte davor,
   *       in Stellen zu 512 – dort werden Tipps, die innert 40 ms kommen, zu
   *       einem (live-spiel.js, zug). In der Hall of Fame ist b null.
   *   p   die Züge im Bahnhof bis dahin
   */
  function meldeZug(was) {
    if (state.phase === "zuschauen" || state.stumm) return;
    const T = state.S.tick;
    let b = 0;
    let stelle = 1;
    for (let i = 1; i <= ZUG_VORHER; i += 1) {
      const e = state.zugVerlauf[state.zugVerlauf.length - i];
      if (!e || T - e.tick > 15) break;
      b += (1 + e.was + 16 * (T - e.tick)) * stelle;
      stelle *= ZUG_STELLE;
    }
    const ort = { a: T, b, c: state.zugNr * 16 + was };
    state.zugVerlauf.push({ tick: T, was });
    if (state.zugVerlauf.length > ZUG_VORHER) state.zugVerlauf.shift();
    state.zugNr += 1;
    aufnahme?.zug(state.punkte, { ...ort, b: 0 });
    const live = window.LernappLiveSpiel;
    if (shell?.live && live?.zug && live.gestartet?.()) live.zug(state.punkte, ort);
  }

  // Ein Tipp auf Weiche i – vom Finger oder vom Piloten.
  function stelle(i) {
    const S = state.S;
    if (!S || S.aus || state.phase !== "spiel") return;
    S.ereignis = [];
    if (kern.tippe(S, i)) {
      state.tipps += 1;
      meldeZug(1 + i);
      ereignisse(S);
      S.ereignis = [];
    }
  }

  // Der Pilot: Er stellt jede Weiche für den Zug, der als nächster darüber
  // fährt. Für die Vorführung und die Prüfskripte.
  function pilot(S) {
    const tipps = [];
    for (let i = 0; i < S.offen; i += 1) {
      const n = kern.naechsterUeber(S, i);
      if (n && S.w[i].lage !== n.stellung) tipps.push(i);
    }
    return tipps;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function simSchritt() {
    const S = state.S;
    if (state.autopilot && state.phase === "spiel") for (const i of pilot(S)) stelle(i);
    kern.schritt(S);
    ereignisse(S);
  }

  // Die Runde folgt der echten Zeit seit dem Start (losMs) in festen
  // Schritten – so passen die Tipps, die mit der echten Zeit aufgezeichnet
  // werden, zur Runde. Hängt ein Bild, holt sie höchstens AUFHOLEN_MAX
  // Schritte auf; der Rest fällt weg.
  function aufholen() {
    if (state.phase !== "spiel" || state.S.aus) return;
    let soll = Math.floor((performance.now() - state.losMs) / (1000 / HZ));
    if (soll - state.S.tick > AUFHOLEN_MAX) {
      state.losMs += (soll - state.S.tick - AUFHOLEN_MAX) * (1000 / HZ);
      soll = state.S.tick + AUFHOLEN_MAX;
    }
    while (state.S.tick < soll && !state.S.aus && state.phase === "spiel") simSchritt();
  }

  // Für die Prüfskripte und die Vorführung: die Runde um dt weiter, ohne Uhr.
  function takt(dt) {
    if (state.phase === "spiel" && !state.S.aus) {
      const soll = state.S.tick + Math.max(1, Math.round(dt * HZ));
      while (state.S.tick < soll && !state.S.aus && state.phase === "spiel") simSchritt();
      state.losMs = performance.now() - state.S.tick * (1000 / HZ);
    }
    nebenbei(dt);
  }

  // Wie weit die Züge im Bild sind: der Weg der Runde, zwischen zwei
  // Schritten weitergerechnet – und nach dem Ende ein kurzes Ausrollen.
  function bildWeg() {
    const S = state.S;
    if (S.aus) {
      const n = clamp(state.zeit - state.endet, 0, 0.7);
      return S.weg + S.tempo * (n - (n * n) / 1.4);
    }
    if (state.phase !== "spiel" || state.autopilot) return S.weg;
    const echt = (performance.now() - state.losMs) / (1000 / HZ);
    return S.weg + clamp(echt - S.tick, 0, 1) * S.tempo * K.TAKT;
  }

  function nebenbei(dt) {
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      f.leben -= dt;
      if (f.leben <= 0) { state.funken.splice(i, 1); continue; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= 1 - dt * 2.5;
      f.vy *= 1 - dt * 2.5;
    }
    if (state.fehlerRing.length && !state.endet) state.fehlerRing = state.fehlerRing.filter((r) => state.zeit - r.seit < 1.2);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    state.zeit += dt;
    if (state.phase === "spiel") aufholen();
    else if (state.phase === "zuschauen") zuschauenTakt();
    nebenbei(dt);
    // Das Rollen: lauter, je mehr Züge fahren.
    const S = state.S;
    klFahrt?.laut(S && !S.aus ? clamp(S.fahrt.length * 0.1, 0, 0.65) : 0);
    klFahrt?.setze?.(S ? clamp(0.4 + S.offen * 0.05, 0, 1) : 0.4);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Hochkant steht das Netz, wie es ist (6 breit, 9 hoch); im Querformat liegt
  // es auf der Seite: Spalten und Zeilen sind vertauscht. s ist die Breite
  // eines Feldes in Bildpunkten.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, s: 40, ox: 0, oy: 0, pw: 0, ph: 0, quer: false };
  const PX = (x, y) => view.ox + ((view.quer ? y : x) + 0.5) * view.s;
  const PY = (x, y) => view.oy + ((view.quer ? x : y) + 0.5) * view.s;

  function buildPlatz() {
    const platz = shell.el("div", "wk-platz");
    feld = shell.el("div", "wk-feld");
    canvas = document.createElement("canvas");
    canvas.className = "wk-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    const sicher = parseFloat(getComputedStyle(host).getPropertyValue("--safe-bottom")) || 0;
    const oben = (frei + 6) * dpr;
    const unten = (6 + sicher) * dpr;
    const rand = 6 * dpr;
    const w = pw - 2 * rand, h = ph - oben - unten;
    const hoch = Math.min(w / K.BREIT, h / K.HOCH), quer = Math.min(w / K.HOCH, h / K.BREIT);
    view.quer = quer > hoch;
    view.s = Math.max(8, view.quer ? quer : hoch);
    view.ox = (pw - (view.quer ? K.HOCH : K.BREIT) * view.s) / 2;
    view.oy = oben + (h - (view.quer ? K.BREIT : K.HOCH) * view.s) / 2;
    view.pw = pw;
    view.ph = ph;
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    grund.stand = "";
    stuecke.clear();
  }

  // Welche Stelle des Netzes unter einem Punkt des Bildes liegt (CSS-Pixel) –
  // in Feldern, ganze Zahlen sind die Mitten.
  function netzBei(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const a = ((cx - r.left) * view.dpr - view.ox) / view.s - 0.5;
    const b = ((cy - r.top) * view.dpr - view.oy) / view.s - 0.5;
    return view.quer ? { x: b, y: a } : { x: a, y: b };
  }

  // Die Weiche, die einem Punkt am nächsten liegt – wer daneben tippt, trifft
  // sie bis ein Feld weit; weiter weg gehört der Tipp keiner.
  const GRIFF = 1;
  function weicheBei(x, y) {
    const S = state.S;
    let best = -1, bestD = GRIFF * GRIFF;
    for (let i = 0; i < S.offen; i += 1) {
      const w = S.F.netz.weichen[i];
      const d = (x - w.x) ** 2 + (y - w.y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Vorläufig: flache Formen, einmal je Grösse vorgemalt (stueck) und dann nur
  // noch aufgelegt. Später treten hier Bilder an ihre Stelle.
  const BODEN = "#24333d", BETT = "#17222a", SCHWELLE = "#33454f", SCHIENE = "#8ea3b0";
  const SCHEIBE = "#48667a", SCHEIBE_RAND = "#17222a", WEG_HELL = "#d9f2ff", LINIE = "#ffffff";
  const ERSCHEINEN = 0.8;         // so lange wächst ein neues Gleis (Sekunden)

  // Ein Stück, w × h Felder gross, vorgemalt mit der Mitte in (0, 0).
  const stuecke = new Map();
  function stueck(name, w, h, malen) {
    let c = stuecke.get(name);
    if (!c) {
      c = document.createElement("canvas");
      c.width = Math.max(1, Math.ceil(w * view.s));
      c.height = Math.max(1, Math.ceil(h * view.s));
      const q = c.getContext("2d");
      q.translate(c.width / 2, c.height / 2);
      q.scale(view.s, view.s);
      q.lineJoin = "round";
      q.lineCap = "round";
      malen(q);
      stuecke.set(name, c);
    }
    return c;
  }
  function auflegen(c, px, py, dreh = 0, gross = 1) {
    if (!dreh && gross === 1) { g.drawImage(c, Math.round(px - c.width / 2), Math.round(py - c.height / 2)); return; }
    g.save();
    g.translate(px, py);
    if (dreh) g.rotate(dreh);
    if (gross !== 1) g.scale(gross, gross);
    g.drawImage(c, -c.width / 2, -c.height / 2);
    g.restore();
  }

  function eckig(q, x, y, w, h, r) {
    q.beginPath();
    q.moveTo(x + r, y);
    q.arcTo(x + w, y, x + w, y + h, r);
    q.arcTo(x + w, y + h, x, y + h, r);
    q.arcTo(x, y + h, x, y, r);
    q.arcTo(x, y, x + w, y, r);
    q.closePath();
  }

  const hausBild = (f) => stueck(`haus${f}`, 1, 1, (q) => {
    const F = FARBE[f];
    const form = () => { q.beginPath(); q.moveTo(-0.3, 0.36); q.lineTo(-0.3, -0.06); q.lineTo(-0.39, -0.06); q.lineTo(0, -0.4); q.lineTo(0.39, -0.06); q.lineTo(0.3, -0.06); q.lineTo(0.3, 0.36); q.closePath(); };
    form();
    q.lineWidth = 0.1;
    q.strokeStyle = LINIE;
    q.stroke();
    q.fillStyle = F.b;
    q.fill();
    q.save();
    q.clip();
    q.fillStyle = "rgba(0,0,0,0.13)";
    q.fillRect(0.1, -0.06, 0.3, 0.5);
    q.restore();
    q.beginPath();
    q.moveTo(-0.39, -0.06);
    q.lineTo(0, -0.4);
    q.lineTo(0.39, -0.06);
    q.closePath();
    q.fillStyle = F.a;
    q.fill();
    q.lineWidth = 0.025;
    q.strokeStyle = "rgba(0,0,0,0.35)";
    q.stroke();
    // Das Tor: so dunkel wie ein Schatten, damit die Farbe die Farbe bleibt.
    q.fillStyle = F.b === "#20262c" ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.3)";
    eckig(q, -0.1, 0.1, 0.2, 0.3, 0.05);
    q.save();
    q.clip();
    q.fillRect(-0.1, 0.1, 0.2, 0.26);
    q.restore();
  });
  // Lok und Wagen fahren nach rechts.
  const lokBild = (f) => stueck(`lok${f}`, 0.6, 0.45, (q) => {
    const F = FARBE[f];
    eckig(q, -LOK / 2, -0.145, LOK, 0.29, 0.07);
    q.lineWidth = 0.075;
    q.strokeStyle = LINIE;
    q.stroke();
    q.fillStyle = F.a;
    q.fill();
    q.fillStyle = "rgba(0,0,0,0.28)";
    q.fillRect(-LOK / 2 + 0.02, -0.12, 0.05, 0.24);
    q.fillStyle = "#fff6c8";
    q.fillRect(LOK / 2 - 0.045, -0.1, 0.045, 0.06);
    q.fillRect(LOK / 2 - 0.045, 0.04, 0.045, 0.06);
  });
  const wagenBild = (f) => stueck(`wagen${f}`, 0.5, 0.42, (q) => {
    const F = FARBE[f];
    eckig(q, -WAGEN / 2, -0.13, WAGEN, 0.26, 0.045);
    q.lineWidth = 0.075;
    q.strokeStyle = LINIE;
    q.stroke();
    q.fillStyle = F.b;
    q.fill();
    q.fillStyle = "rgba(0,0,0,0.2)";
    q.fillRect(-WAGEN / 2 + 0.05, -0.035, WAGEN - 0.1, 0.07);
  });

  // Die Punkte eines Weges über mehrere Felder, bis zur Länge bis (in Feldern).
  const T1 = { x: 0, y: 0, dx: 0, dy: 0 };
  function wegPunkte(teile, bis = Infinity) {
    const punkte = [];
    let rest = bis;
    for (const t of teile) {
      const lang = t.lang;
      const n = t.aus < 0 || t.aus === t.ein ? 2 : 8;
      for (let i = punkte.length ? 1 : 0; i <= n; i += 1) {
        const s = Math.min((lang * i) / n, rest);
        kern.ortIn(t.x, t.y, t.ein, t.aus, s + (t.ab || 0), T1);
        punkte.push([T1.x, T1.y, T1.dx, T1.dy]);
        if (s >= rest) return punkte;
      }
      rest -= lang;
    }
    return punkte;
  }
  // Das Gleis von Ast i: vom Tunnel oder von seiner Weiche bis in den Bahnhof.
  function astTeile(netz, i) {
    const b = netz.bahnhoefe[i];
    const teile = b.strecke.map((nr) => ({ ...netz.felder[nr] }));
    return teile.map((f, j) => {
      const aus = j === 0 ? (i === 0 ? netz.tunnel.r : f.aus[1]) : j === teile.length - 1 ? -1 : f.aus[0];
      const tunnel = i === 0 && j === 0;
      return { x: f.x, y: f.y, ein: f.ein, aus, ab: tunnel ? 0.5 : 0, lang: tunnel || aus < 0 ? 0.5 : aus === f.ein ? 1 : K.BOGEN };
    });
  }
  function linie(q, punkte, seite = 0) {
    q.beginPath();
    punkte.forEach(([x, y, dx, dy], i) => {
      const a = x - dy * seite, b = y + dx * seite;
      if (i) q.lineTo(PX(a, b), PY(a, b));
      else q.moveTo(PX(a, b), PY(a, b));
    });
    q.stroke();
  }
  function gleise(q, wege) {
    const s = view.s;
    q.lineCap = "butt";
    q.lineJoin = "round";
    q.strokeStyle = BETT;
    q.lineWidth = 0.36 * s;
    for (const w of wege) linie(q, w);
    q.strokeStyle = SCHWELLE;
    q.lineWidth = 0.26 * s;
    q.setLineDash([0.055 * s, 0.085 * s]);
    for (const w of wege) linie(q, w);
    q.setLineDash([]);
    q.strokeStyle = SCHIENE;
    q.lineWidth = Math.max(1, 0.032 * s);
    for (const w of wege) { linie(q, w, 0.08); linie(q, w, -0.08); }
  }

  // Der Grund mit den fertigen Gleisen: neu gemalt, wenn eines dazukommt.
  const grund = { bild: null, stand: "" };
  function grundMalen(fertig) {
    const stand = `${fertig}`;
    if (grund.stand === stand && grund.netz === state.S.F.netz) return;
    if (!grund.bild) grund.bild = document.createElement("canvas");
    const c = grund.bild;
    if (c.width !== view.pw || c.height !== view.ph) { c.width = view.pw; c.height = view.ph; }
    const q = c.getContext("2d");
    q.setTransform(1, 0, 0, 1, 0, 0);
    const v = q.createRadialGradient(view.pw / 2, view.ph / 2, 0, view.pw / 2, view.ph / 2, Math.hypot(view.pw, view.ph) / 2);
    v.addColorStop(0, "#2c3e49");
    v.addColorStop(1, BODEN);
    q.fillStyle = v;
    q.fillRect(0, 0, view.pw, view.ph);
    gleise(q, Array.from({ length: fertig + 1 }, (_, i) => wegPunkte(astTeile(state.S.F.netz, i))));
    grund.stand = stand;
    grund.netz = state.S.F.netz;
  }

  // Wo eine Stelle d eines Zuges ist (Felder ab dem Tunnel). Über sein
  // letztes Stück hinaus: dorthin, wohin die Weiche gerade zeigt.
  const O1 = { x: 0, y: 0, dx: 0, dy: 0 }, O2 = { x: 0, y: 0, dx: 0, dy: 0 };
  function stelleAuf(z, d, raus) {
    const { felder } = state.S.F.netz;
    if (d >= z.bis && z.dann >= 0) {
      const f = felder[z.dann];
      const w = f.weiche >= 0 && state.S.w[f.weiche].aktiv ? state.S.w[f.weiche].lage : 0;
      return kern.ortIn(f.x, f.y, f.ein, f.bahnhof >= 0 ? -1 : f.aus[w], d - z.bis, raus);
    }
    let i = z.stuecke.length - 1;
    while (i > 0 && z.stuecke[i].L > d) i -= 1;
    const t = z.stuecke[i], f = felder[t.feld];
    return kern.ortIn(f.x, f.y, t.ein, t.aus, d - t.L + (i === 0 ? 0.5 : 0), raus);
  }

  function zeichneWeichen() {
    const S = state.S;
    const s = view.s;
    const { netz } = S.F;
    for (let i = 0; i < S.offen; i += 1) {
      const w = netz.weichen[i];
      const px = PX(w.x, w.y), py = PY(w.x, w.y);
      const da = clamp((state.zeit - state.daSeit[i]) / 0.35, 0, 1);
      const k = clamp((state.zeit - state.gestellt[i]) / 0.16, 0, 1);
      const r = 0.41 * s * (da < 1 ? 1.35 * Math.sin(da * 2.1) / Math.sin(2.1) * (1 - da * 0.26) : 1) * (1 + 0.1 * (1 - k));
      g.fillStyle = state.maus === i ? "#587b91" : SCHEIBE;
      g.beginPath();
      g.arc(px, py, r, 0, TAU);
      g.fill();
      g.strokeStyle = SCHEIBE_RAND;
      g.lineWidth = 0.05 * s;
      g.stroke();
      if (da < 1) continue;
      g.lineCap = "round";
      // Das Gleis, das gerade nicht gilt, dunkel; das gestellte hell, mit
      // einem Pfeil am Ausgang.
      for (const [j, hell] of [[1 - S.w[i].lage, false], [S.w[i].lage, true]]) {
        const aus = w.aus[j];
        const lang = aus === w.ein ? 1 : K.BOGEN;
        const von = lang * 0.13, bis = lang * (hell ? lerp(0.45, 0.8, k) : 0.87);
        const punkte = [];
        for (let n = 0; n <= 8; n += 1) { kern.ortIn(w.x, w.y, w.ein, aus, von + ((bis - von) * n) / 8, T1); punkte.push([T1.x, T1.y, T1.dx, T1.dy]); }
        g.strokeStyle = hell ? WEG_HELL : "#33495a";
        g.lineWidth = (hell ? 0.17 : 0.13) * s;
        linie(g, punkte);
        if (hell) {
          const e = punkte[8];
          const vx = view.quer ? e[3] : e[2], vy = view.quer ? e[2] : e[3];
          const ex = PX(e[0], e[1]), ey = PY(e[0], e[1]);
          g.fillStyle = WEG_HELL;
          g.beginPath();
          g.moveTo(ex + vx * 0.17 * s, ey + vy * 0.17 * s);
          g.lineTo(ex - vy * 0.17 * s, ey + vx * 0.17 * s);
          g.lineTo(ex + vy * 0.17 * s, ey - vx * 0.17 * s);
          g.closePath();
          g.fill();
        }
      }
      // Ein Ring zeigt, dass der Tipp angekommen ist – und wo etwas neu ist.
      const ring = clamp((state.zeit - state.gestellt[i]) / 0.35, 0, 1);
      if (ring < 1) kreis(px, py, (0.42 + 0.2 * ring) * s, `rgba(217,242,255,${0.8 * (1 - ring)})`, 0.05 * s);
      const neu = (state.zeit - state.daSeit[i]) / 1.6;
      if (neu < 1 && state.daSeit[i] > 0) kreis(px, py, (0.42 + 0.5 * ((neu * 2) % 1)) * s, `rgba(255,225,120,${0.9 * (1 - ((neu * 2) % 1))})`, 0.06 * s);
    }
  }

  function kreis(px, py, r, farbe, dick) {
    g.strokeStyle = farbe;
    g.lineWidth = dick;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.stroke();
  }

  function zeichneBahnhoefe() {
    const S = state.S;
    const s = view.s;
    for (let i = 0; i <= S.offen; i += 1) {
      const b = S.F.netz.bahnhoefe[i];
      const px = PX(b.x, b.y), py = PY(b.x, b.y);
      // Ein neuer Bahnhof springt auf, wenn sein Gleis da ist.
      const seit = i === 0 ? 9 : state.zeit - state.daSeit[i - 1] - (state.daSeit[i - 1] > 0 ? ERSCHEINEN * 0.75 : 0);
      if (seit <= 0) continue;
      const auf = clamp(seit / 0.4, 0, 1);
      const an = clamp((state.zeit - state.ankunft[i]) / 0.35, 0, 1);
      const gross = (auf < 1 ? 1 + 2.7 * (auf - 1) ** 3 + 1.7 * (auf - 1) ** 2 : 1) * (1 + 0.16 * Math.sin(an * Math.PI));
      auflegen(hausBild(S.F.farben[i]), px, py, 0, Math.max(0.01, gross));
      if (i > 0 && state.daSeit[i - 1] > 0 && seit < 1.8) { const k = (seit / 0.6) % 1; kreis(px, py, (0.5 + 0.4 * k) * s, `rgba(255,225,120,${0.9 * (1 - k)})`, 0.07 * s); }
      // Hierher hätte der falsche Zug gehört.
      const g1 = state.zeit - state.gesucht[i];
      if (g1 < 1.2) kreis(px, py, 0.56 * s, `rgba(255,90,70,${(0.55 + 0.45 * Math.sin(g1 * 16)) * (1 - g1 / 1.2)})`, 0.08 * s);
    }
  }

  function zeichneZuege(weg) {
    const S = state.S;
    const { farben } = S.F;
    for (const z of S.fahrt) {
      const d = weg - z.weg0;
      const f = farben[z.ziel];
      const alt = z.falsch ? (S.aus && S.falsch.k === z.k ? 0 : (S.tick - z.falsch) / HZ) : 0;
      if (z.falsch) g.globalAlpha = clamp(1.1 - alt / K.VERBLASST, 0, 1) * (0.65 + 0.35 * Math.cos(state.zeit * 22));
      for (const [bild, mitte, lang] of [[wagenBild(f), d - LOK - KUPPLUNG - WAGEN / 2, WAGEN], [lokBild(f), d - LOK / 2, LOK]]) {
        if (mitte < -0.3) continue;
        const v = stelleAuf(z, mitte + lang * 0.36, O1), h = stelleAuf(z, mitte - lang * 0.36, O2);
        const vx = PX(v.x, v.y), vy = PY(v.x, v.y), hx = PX(h.x, h.y), hy = PY(h.x, h.y);
        auflegen(bild, (vx + hx) / 2, (vy + hy) / 2, Math.atan2(vy - hy, vx - hx) || 1e-6);
      }
      g.globalAlpha = 1;
    }
  }

  // Der Tunnel: ein Hügel über dem Feld, aus dem die Züge kommen, und darauf
  // die drei Lampen – so viele Züge dürfen noch falsch abbiegen.
  function zeichneTunnel() {
    const S = state.S;
    const s = view.s;
    const t = S.F.netz.tunnel;
    const px = PX(t.x, t.y), py = PY(t.x, t.y);
    const dx = view.quer ? kern.DY[t.r] : kern.DX[t.r], dy = view.quer ? kern.DX[t.r] : kern.DY[t.r];
    auflegen(stueck("tunnel", 1.1, 1.1, (q) => {
      eckig(q, -0.5, -0.46, 0.66, 0.92, 0.2);
      q.fillStyle = "#59707e";
      q.fill();
      q.lineWidth = 0.05;
      q.strokeStyle = LINIE;
      q.stroke();
      eckig(q, 0.02, -0.27, 0.17, 0.54, 0.05);
      q.fillStyle = "#0c1216";
      q.fill();
      q.fillStyle = "#16212a";
      eckig(q, -0.41, -0.38, 0.3, 0.76, 0.15);
      q.fill();
    }), px, py, Math.atan2(dy, dx) || 1e-6);
    for (let i = 0; i < LEBEN; i += 1) {
      // Von hinten nach vorn gezählt: Die letzte Lampe ist die, die am längsten brennt.
      const an = i >= S.fehler;
      const quer1 = (i - (LEBEN - 1) / 2) * 0.24;
      const x = px - dx * 0.26 * s - dy * quer1 * s, y = py - dy * 0.26 * s + dx * quer1 * s;
      const aus = state.zeit - state.lampe[i];
      g.fillStyle = an ? "#7dff9a" : "#4b2a2a";
      g.beginPath();
      g.arc(x, y, 0.085 * s, 0, TAU);
      g.fill();
      if (!an && aus < 1.2) kreis(x, y, (0.1 + 0.5 * (aus / 1.2)) * s, `rgba(255,80,60,${1 - aus / 1.2})`, 0.07 * s);
    }
  }

  function zeichneRinge() {
    const S = state.S;
    const s = view.s;
    for (const r of state.fehlerRing) {
      const w = S.F.netz.weichen[r.weiche];
      const t = state.zeit - r.seit;
      const bleibt = S.aus && r === state.fehlerRing[state.fehlerRing.length - 1];
      const a = bleibt ? 0.7 + 0.3 * Math.sin(t * 12) : clamp(1 - t / 1.2, 0, 1);
      kreis(PX(w.x, w.y), PY(w.x, w.y), (0.46 + 0.12 * clamp(t / 0.3, 0, 1)) * s, `rgba(255,80,60,${a})`, 0.09 * s);
    }
    for (const f of state.funken) {
      g.globalAlpha = clamp(f.leben / f.max, 0, 1);
      g.fillStyle = f.farbe;
      g.beginPath();
      g.arc(PX(f.x, f.y), PY(f.x, f.y), 0.05 * s, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // Bis zum ersten Tipp – in den ersten Runden bis zum fünften Zug –: Steht
  // eine Weiche falsch für den Zug, der gleich darüber fährt, zeigt ein Ring,
  // wohin getippt wird.
  function zeichneHinweis() {
    const S = state.S;
    if (state.phase !== "spiel" || S.aus || !(state.neuling ? S.naechster <= 5 : state.tipps === 0 && S.naechster <= 2)) return;
    const s = view.s;
    for (let i = 0; i < S.offen; i += 1) {
      const n = kern.naechsterUeber(S, i);
      if (!n || n.stellung === S.w[i].lage || n.k >= S.naechster || n.wann > 2.8) continue;
      const w = S.F.netz.weichen[i];
      const px = PX(w.x, w.y), py = PY(w.x, w.y);
      const k = (state.zeit * 1.4) % 1;
      kreis(px, py, (0.45 + 0.45 * k) * s, `rgba(255,255,255,${0.95 * (1 - k)})`, 0.08 * s);
      g.font = `800 ${Math.round(0.27 * s)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = 0.08 * s;
      g.lineJoin = "round";
      g.strokeStyle = BETT;
      g.strokeText("Tippen", px, py - 0.62 * s);
      g.fillStyle = "#ffffff";
      g.fillText("Tippen", px, py - 0.62 * s);
    }
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S;
    // Neue Gleise wachsen aus ihrer Weiche; fertige stehen im Grund.
    let fertig = S.offen;
    while (fertig > 0 && state.zeit - state.daSeit[fertig - 1] < ERSCHEINEN && state.daSeit[fertig - 1] > 0) fertig -= 1;
    grundMalen(fertig);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(grund.bild, 0, 0);
    for (let i = fertig; i < S.offen; i += 1) {
      const teile = astTeile(S.F.netz, i + 1);
      const lang = teile.reduce((l, t) => l + t.lang, 0);
      const k = clamp((state.zeit - state.daSeit[i]) / ERSCHEINEN, 0, 1);
      gleise(g, [wegPunkte(teile, Math.max(0.05, lang * (1 - (1 - k) * (1 - k))))]);
    }
    zeichneWeichen();
    zeichneZuege(bildWeg());
    zeichneBahnhoefe();
    zeichneTunnel();
    zeichneRinge();
    zeichneHinweis();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Eine Runde des anderen: dieselbe Saat, dieselben Züge – und seine Tipps,
  // jeder im selben Schritt. Kam ein Tipp zu spät an (sein Schritt ist hier
  // schon vorbei), baut sich die Runde still von vorn bis hierher neu.
  let zugListe = [];
  let zugNaechster = 0;
  let zugAnker = -1;
  let zugErwartet = 0;
  let gesehenBis = -Infinity;

  const mod = (a, n) => ((a % n) + n) % n;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 16);
    const was = mod(z.c, 16);
    const raus = [];
    if (nr > zugErwartet) {
      const fehlen = nr - zugErwartet;
      const vorher = [];
      let rest = Math.max(0, Math.round(z.b || 0));
      for (let i = 1; i <= ZUG_VORHER && rest > 0; i += 1) {
        const code = rest % ZUG_STELLE;
        rest = Math.floor(rest / ZUG_STELLE);
        if (!code) break;
        vorher.push({ was: (code - 1) % 16, a: z.a - Math.floor((code - 1) / 16) });
      }
      for (let i = Math.min(fehlen, vorher.length); i >= 1; i -= 1) {
        const v = vorher[i - 1];
        raus.push({ nr: nr - i, was: v.was, a: v.a, t: z.t });
      }
    }
    if (nr >= zugErwartet) {
      raus.push({ nr, was, a: z.a, t: z.t, p: z.p });
      zugErwartet = nr + 1;
    }
    return raus;
  }

  function zuegeAnwenden() {
    const S = state.S;
    while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) {
      const e = zugListe[zugNaechster];
      zugNaechster += 1;
      if (e.was >= 1 && e.was <= WEICHEN) {
        S.ereignis = [];
        kern.tippe(S, e.was - 1);
        ereignisse(S);
        S.ereignis = [];
      }
    }
  }

  function zuschauSchritt() {
    zuegeAnwenden();
    kern.schritt(state.S);
    ereignisse(state.S);
  }

  function neuAufbauen() {
    const bis = state.S.tick;
    state.stumm = true;
    // Derselbe Fahrplan (er hängt nicht davon ab, wie gestellt wird), ein
    // neuer Lauf darauf.
    state.S = kern.neuerLauf(state.S.F);
    state.endet = 0;
    state.fehlerRing = [];
    zugNaechster = 0;
    while (state.S.tick < bis && !state.S.aus) zuschauSchritt();
    state.stumm = false;
    state.punkte = state.S.punkte;
    shell.setCount(state.punkte);
  }

  function zuschauenTakt() {
    if (!zuschauer?.seit) return;
    const jetztMs = zuschauer.jetzt();
    let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) {
      gesehenBis = z.t;
      for (const e of zugAuspacken(z)) {
        zugListe.push(e);
        if (e.a < state.S.tick) spaet = true;
      }
    }
    if (spaet) {
      zugListe.sort((x, y) => x.nr - y.nr);
      neuAufbauen();
    }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    const anker = zugListe[zugAnker];
    const verzug = zuschauer.live ? 30 : 2;
    const ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug;
    for (let n = 0; n < 2400 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden();
    // Eine Runde aus der Hall of Fame: am Schluss die Tafel – und das Netz
    // schweigt.
    if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }

  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    gesehenBis = -Infinity;
    zugListe = [];
    zugNaechster = 0;
    zugAnker = -1;
    zugErwartet = 0;
    zuschauer.los?.();
    kulissenAn();
    zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Die Finger
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – der nur beginnt und nichts
  // stellt – oder im Live-Modus zum gemeinsamen Start (game-shell.js,
  // live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.losMs = performance.now();
    shell.setPhase("play");
    gegner?.los();
    aufnahme?.los();
    meldeZug(0);
    kulissenAn();
    kids()?.vibrate?.(8);
  }

  function tipp(i) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (!shell.live) losGehts();
      return;
    }
    if (state.autopilot) return;
    if (i >= 0) stelle(i);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    kulissenAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neuerFahrplan(() => zufall.zahl(), FARB_GRUPPEN));
    state.phase = "bereit";
    state.punkte = 0;
    state.tipps = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.losMs = performance.now();
    state.gestellt = viele(WEICHEN, -9);
    state.daSeit = viele(WEICHEN, -9);
    state.ankunft = viele(WEICHEN + 1, -9);
    state.gesucht = viele(WEICHEN + 1, -9);
    state.lampe = viele(LEBEN, -9);
    state.fehlerRing = [];
    state.funken = [];
    state.maus = -1;
    state.zugNr = 0;
    state.zugVerlauf = [];
    state.stumm = false;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt wk-prompt", "Tippen startet. Jeder Tipp stellt eine Weiche: alle Züge in den Bahnhof ihrer Farbe. Beim dritten falschen ist Schluss.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 200 + ziel * 30);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulissenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.dauer || state.S.tick / HZ)} Sekunden`;
    shell.showResult({
      label: "Deine Züge",
      points: punkte,
      detail: `${state.S.offen} Weichen · ${sekunden}`,
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Stellwerk",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "signalBox", fassung: "z3", zufall, zuege: true, einheit: "Züge", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "signalBox", host, art: "ziel" }) || null;
    aufnahme = window.LernappGeist?.zuege?.({ fassung: "z3", zufall }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!canvas || !state.S) return;
    const p = netzBei(event.clientX, event.clientY);
    tipp(weicheBei(p.x, p.y));
  });
  // Mit der Maus leuchtet die Weiche auf, die ein Klick stellen würde.
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !canvas || !state.S || state.phase !== "spiel") return;
    const p = netzBei(event.clientX, event.clientY);
    const i = event.target === canvas ? weicheBei(p.x, p.y) : -1;
    if (i === state.maus) return;
    state.maus = i;
    canvas.style.cursor = i >= 0 ? "pointer" : "";
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "A") return;
    if (state.phase !== "bereit" || event.repeat) return;
    event.preventDefault();
    tipp(-1);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Der Fahrplan als Text: das Netz, die Farben und die ersten n Züge – für
  // die Prüfung «derselbe Lauf».
  function kursText(n = 20) {
    const { F } = state.S;
    const zeilen = [`Netz ${F.netz.nr}${F.netz.spiegel ? " gespiegelt" : ""} · ${F.farben.join(" ")}`];
    for (let k = 0; k < n; k += 1) {
      const z = kern.zugNr(F, k);
      zeilen.push(`${k} ${z.ziel} ${z.tick0}`);
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappStellwerk = {
    K, kern, state, view, FARBE, FARB_GRUPPEN, takt, zeichnen, losGehts, kursText, pilot, stelle, tipp, weicheBei, netzBei,
    // Wo Weiche i im Fenster liegt (CSS-Pixel).
    weicheOrt(i) {
      const w = state.S.F.netz.weichen[i];
      const r = canvas.getBoundingClientRect();
      return { x: r.left + PX(w.x, w.y) / view.dpr, y: r.top + PY(w.x, w.y) / view.dpr };
    },
    // Der eingebaute Pilot spielt (true) oder die Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
