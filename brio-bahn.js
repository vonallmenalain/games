/*
 * brio-bahn.js – Brio-Bahn (bis zum 30. Dezember 2026 «Stellwerk»).
 * ---------------------------------------------------------------------------
 * Eine Holzbahn von oben. Aus einem Tunnel kommen farbige Züge, und jeder
 * muss in das Haus seiner Farbe (im Code: Bahnhof). Dazwischen liegen
 * Weichen, über das ganze Bild verteilt: Ein Tipp auf eine Weiche stellt sie
 * um – sofort und immer. Jeder Zug, der richtig ankommt, ist ein Punkt. Biegt
 * einer falsch ab, wird die Lampe am Tunnel rot, und die Runde ist vorbei.
 *
 * Die Runde beginnt mit zwei Weichen und drei Farben. Alle paar Züge wächst
 * das Netz: Mitten auf einem Gleis erscheint eine neue Weiche, von ihr ein
 * neues Gleis zu einem neuen Bahnhof in einer neuen Farbe – bis es neun
 * Weichen und zehn Bahnhöfe sind. Der nächste Zug aus dem Tunnel fährt
 * gleich dorthin. Dazu kommen die Züge dichter und fahren schneller, stetig
 * und ohne Sprung.
 *
 * Alle Züge fahren gleich schnell, darum fährt nie einer auf einen anderen
 * auf. Bis zur ersten Weiche sind es immer gut drei Felder oder mehr: So sieht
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
 * Nummer × 16 und was (0 der Start, 1 bis 9 die Weiche), und wer sie
 * anschaut, stellt dieselben Weichen im selben Schritt.
 *
 * Zu sehen ist eine Holzbahn auf einer Wolldecke. Alles Gezeichnete steht in
 * einem Teil («Das Bild»), getrennt vom Kern: Am Bild lässt sich alles ändern,
 * ohne dass sich am Spiel etwas ändert.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "brio-bahn") return;

  const host = document.querySelector("#wk-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: Netz, Farben und Züge.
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
    const LEBEN = 1;            // der wievielte falsche Zug die Runde beendet: gleich der erste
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
      "50SSSSWWSSOON 46SSWWWWN 44NNNNWWWW 35WWWS 10SSSS 05NN 42WWN 12WN 48O 22SS",
      "50SSSSSWWWWNNNN 15WSSO 45SSSWW 38NNWW 13WS 54WWNNW 32NNO 30W 34WN 47O",
      "50SSSSSSSSWW 54WWWNN 24WWSSSSOO 48NNNWWW 46WWS 23OONNWW 04NNN 07O 31N 42W",
      "10SSSOOOONNNWW 23SSSSSOO 38NNNOON 51WWWN 36OOSS 26WWSSO 06NNOS 45NW 43N 21S",
      "50SSSSWWWWSSSSW 14WNNNN 54SSSWWW 18OOOO 16WS 03OO 34NNN 32W 37NNO 35WS",
      "02OOSSOOONNWWN 34SSWWWSSO 16NNWS 52NNWWWSWW 54SSS 14NW 20WW 56W 36SS 32S",
      "50SSSWWWWWNNNOOSSO 43SSSWWWWNN 16SSOOO 20OOSS 36SOOS 45WW 13NN 35N 41W 57NN",
      "50SSSSSSSSWWWWNN 57WWWNNWWN 54WWWWNNOO 22NNOO 13OOONNW 25OOS 20WWSSS 17W 01O 37N",
      "50SSSSSSSSWWW 55WWWWWNN 38NNWWS 35NNNNNWW 04OONN 16WSS 32OSS 30O 57W 36O",
      "20SSSSSOOOSS 35SSSOO 24WWNNNOSS 55NNNNWW 04SSOO 37WW 48NN 01NO 53WWN 33SO",
      "00SSSSOOOOOS 14NNNNOO 54NNNNW 20SSSOO 34SSW 33NNO 04SSSS 06OSS 17O 36SSO",
      "10SSSOOONNNW 33SSSSO 35OOSSSWW 42WWNN 55NNNN 23SSS 37WWWN 25WWNN 04O 21O",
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
    const AB = [0, 0, 6, 12, 19, 26, 34, 42, 51];
    const VORHER = 1.2;         // so lange vor seinem ersten Zug erscheint ein Bahnhof (Sekunden)
    const PAUSE = 1;            // die Atempause, wenn das Netz wächst (Sekunden mehr Abstand)
    // Das Tempo in Feldern je Sekunde, nach der Zeit: für alle Züge dasselbe.
    const tempoBei = (sek) => Math.min(1.15, 0.83 + 0.0015 * sek);
    // Der Abstand von Zug zu Zug (Sekunden, im Mittel): Je Sekunde kommen
    // stetig mehr.
    const abstandBei = (k) => Math.max(1, 1 / (1 / 3.15 + 0.0033 * k + 0.000037 * k * k));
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
  const STURZ_MS = 1800;          // so lange sieht man den falschen Zug, bevor die Tafel kommt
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

  // Die Farben der Züge und Bahnhöfe: jeder Zug und jeder Bahnhof genau eine,
  // ohne Zeichen. Zeichen und zweifarbige Züge gab es kurz; beides verwirrte.
  // Es sind so viele, wie sich einzeln noch klar unterscheiden lassen – mit
  // einer elften (Braun neben Rot, Hellgrün neben Gelb) würde es eng. ton ist
  // der Lack; ausgesucht sind sie so, wie Häuser und Züge damit aussehen.
  const FARBE = [
    { name: "rot", ton: "#c0121c" },
    { name: "blau", ton: "#0670c4" },
    { name: "gelb", ton: "#ffce14" },
    { name: "grün", ton: "#288430" },
    { name: "weiss", ton: "#fffaf3" },
    { name: "schwarz", ton: "#0b0b0d" },
    { name: "violett", ton: "#7a3896" },
    { name: "orange", ton: "#f67006" },
    { name: "rosa", ton: "#ff98c2" },
    { name: "türkis", ton: "#1ac8c6" },
  ];
  // Die geläufigsten zuerst, Weiss immer ganz am Schluss; innerhalb einer
  // Gruppe mischt der Fahrplan.
  const FARB_GRUPPEN = [[0, 1, 2], [3, 5, 7], [6, 8, 9], [4]];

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
    hinweis: null,          // «Tippen» an einer Weiche, einmal je Runde: { i, k, da }
    gestellt: [],           // je Weiche: wann zuletzt umgestellt (Bildzeit)
    daSeit: [],             // je Weiche: wann sie erschien
    ankunft: [],            // je Bahnhof: wann zuletzt einer ankam
    gesucht: [],            // je Bahnhof: wann zuletzt ein Zug hierher falsch abbog
    lampe: [],              // je Lampe: wann sie ausging
    fehlerRing: [],         // { weiche, seit } – wo einer falsch abbog
    einfahrt: [],           // die Züge, die gerade in ein Haus hineinfahren (nur fürs Bild)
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
  // Jedes Haus klingt ein wenig anders: fünf Töne eines Holz-Xylophons.
  const TONLEITER = [0.9, 1, 1.125, 1.2, 1.35];
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 50) {
    if (state.stumm) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    klFahrt = klang()?.kulisse?.("briobahn.rollen", { laut: 0 }) || null;
  }

  function kulissenAus() {
    klFahrt?.stop();
    klFahrt = null;
  }

  // ---------------------------------------------------------------------------
  // Was auf dem Netz geschieht
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "tipp") {
        state.gestellt[e.weiche] = state.stumm ? -9 : state.zeit;
        ton("briobahn.weiche", { laut: 0.8, hoehe: 0.94 + (e.weiche % 5) * 0.035 }, 20);
      } else if (e.art === "neu") {
        state.daSeit[e.weiche] = state.stumm ? -9 : state.zeit;
        ton("briobahn.legen", { laut: 0.7 }, 0);
      } else if (e.art === "ankunft") {
        state.punkte = S.punkte;
        if (state.stumm) continue;
        shell.setCount(state.punkte);
        state.ankunft[e.ziel] = state.zeit;
        const z = S.fahrt.find((q) => q.k === e.k);
        if (z) state.einfahrt.push(z);
        ton("briobahn.ankunft", { laut: 0.65, hoehe: TONLEITER[e.ziel % TONLEITER.length] }, 0);
        gegner?.takt(state.punkte);
      } else if (e.art === "falsch") {
        state.lampe[S.fehler - 1] = state.stumm ? -9 : state.zeit;
        if (!state.stumm) {
          state.gesucht[e.ziel] = state.zeit;
          state.fehlerRing.push({ weiche: e.weiche, seit: state.zeit });
          kids()?.vibrate?.([30, 40, 60]);
        }
        if (S.aus) schluss(state.phase === "zuschauen");
      }
    }
  }

  // Ein Zug ist falsch abgebogen: Alle bremsen, und kurz darauf kommt die Tafel.
  function schluss(nurBild = false) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-3;
    state.dauer = state.S.endTick / HZ;
    state.grund = "falsch";
    ton("briobahn.sturz", { laut: 0.85 }, 0);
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
   *   c   die laufende Nummer × 16 + was: 0 der Start, 1 bis 9 die Weiche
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
    nebenbei();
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

  function nebenbei() {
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
    nebenbei();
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
    // Oben etwas mehr: Die Dächer der ersten Zeile ragen über ihr Feld hinaus.
    const dach = 0.14;
    const hoch = Math.min(w / K.BREIT, h / (K.HOCH + dach)), quer = Math.min(w / K.HOCH, h / (K.BREIT + dach));
    view.quer = quer > hoch;
    view.s = Math.max(8, view.quer ? quer : hoch);
    view.ox = (pw - (view.quer ? K.HOCH : K.BREIT) * view.s) / 2;
    view.oy = oben + (h - ((view.quer ? K.BREIT : K.HOCH) - dach) * view.s) / 2;
    view.pw = pw;
    view.ph = ph;
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    grund.stand = -1;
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
  /*
   * Eine Holzbahn auf einer Wolldecke. Schienen, Drehscheiben, Tunnel, Häuser
   * und Decke sind aus dem Entwurfsbild herausgelöst (bilder/brio-bahn/), die
   * Züge kommen aus einer 3D-Szene mit demselben Licht: von links oben, mit
   * weichen, dunklen Schatten nach rechts unten. Ein Feld ist ein Quadrat; was
   * hoch ist, ragt nach oben. Jedes Teil hat seinen Fusspunkt auf dem Boden.
   *
   *   gerade-s   4 Felder gerades Gleis am Stück, hinauf und hinunter; am Ende
   *   gerade-w   geht es am Anfang nahtlos weiter. gerade-w: das liegende
   *   kurven     4 × 3: die Bögen zwischen unten/rechts, oben/rechts,
   *              unten/links und oben/links, je drei Bretter; an den Enden
   *              genau der Querschnitt der Geraden, damit die Rillen treffen
   *   scheiben   4 × 3: die Spalte ist die Richtung, aus der man einfährt
   *              (N O S W), die Zeilen geradeaus, nach rechts, nach links
   *   haeuser    5 × 2, in der Reihenfolge von FARBE; das Tor ist ein Loch
   *   tunnel     2 × 1: mit grüner und mit roter Lampe
   *   zug        16 × 8: 64 Richtungen im Uhrzeigersinn ab rechts, zuerst die
   *              Lok, dann der Wagen; oben mit schwarzem, unten der Anteil mit
   *              weissem Lack, daraus mischt gefaerbt() jede Farbe. zug-form:
   *              der Umriss
   *
   * Fehlen die Bilder (schlechtes Netz), malt das Spiel einfache Formen.
   */
  const ORT = "bilder/brio-bahn/", STAND = "?v=3";
  const TEILE = ["falten", "wolle", "gerade-s", "gerade-w", "kurven", "scheiben", "scheibenschatten", "haeuser", "hausschatten", "tunnel", "tunnelschatten", "zug", "zug-form", "zugschatten"];
  const DECKE = "#89918e", BUCHE = "#e6c6a3", NUSS = "#6b4332", AHORN = "#f8e6c6", SCHRIFT = "#2b211a";
  const ERSCHEINEN = 0.8;         // so lange dauert es, ein neues Gleis hinzulegen (Sekunden)
  const RICHTUNGEN = 64;
  const bilder = new Map();
  let bilderDa = false;
  function ladeBild(name) {
    return new Promise((ja) => {
      const b = new Image();
      let mal = 0;
      b.decoding = "async";
      b.onload = () => { bilder.set(name, b); ja(); };
      // Bei schlechtem Netz noch dreimal, mit längeren Pausen; dann geht es ohne.
      b.onerror = () => {
        mal += 1;
        if (mal < 4) window.setTimeout(() => { b.src = `${ORT}${name}.webp${STAND}`; }, 400 * mal * mal);
        else ja();
      };
      b.src = `${ORT}${name}.webp${STAND}`;
    });
  }
  Promise.all(TEILE.map(ladeBild)).then(() => {
    bilderDa = true;
    grund.stand = -1;
    stuecke.clear();
  });

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Ein Teil in der Grösse des Bildes, einmal vorgemalt: w × h Felder gross,
  // (ax, ay) sein Fusspunkt von links oben. malen(q) malt in Feldern.
  const stuecke = new Map();
  function stueck(name, w, h, ax, ay, malen) {
    let t = stuecke.get(name);
    if (!t) {
      const c = leinwand(Math.ceil(w * view.s), Math.ceil(h * view.s));
      const q = c.getContext("2d");
      q.scale(c.width / w, c.height / h);
      q.imageSmoothingQuality = "high";
      q.lineJoin = "round";
      q.lineCap = "round";
      malen(q);
      t = { c, ax: (ax * c.width) / w, ay: (ay * c.height) / h };
      stuecke.set(name, t);
    }
    return t;
  }
  function auflegen(t, px, py, gross = 1, dreh = 0, q = g) {
    if (!dreh && gross === 1) { q.drawImage(t.c, Math.round(px - t.ax), Math.round(py - t.ay)); return; }
    q.save();
    q.translate(px, py);
    if (dreh) q.rotate(dreh);
    if (gross !== 1) q.scale(gross, gross);
    q.drawImage(t.c, -t.ax, -t.ay);
    q.restore();
  }
  // Ein Kästchen aus einem Bild mit spalten × zeilen Kästchen.
  function kaestchen(q, b, spalten, zeilen, i, j, w, h) {
    const kw = b.naturalWidth / spalten, kh = b.naturalHeight / zeilen;
    q.drawImage(b, i * kw, j * kh, kw, kh, 0, 0, w, h);
  }
  // Ein lackiertes Teil in einer Farbe: der weisse Anteil mal die Farbe, dazu
  // alles, was nicht Lack ist (Räder, Magnete, Glanz), im Umriss des Teils.
  function gefaerbt(q, name, ton, w, h) {
    const b = bilder.get(name), form = bilder.get(`${name}-form`), hh = b.naturalHeight / 2;
    q.drawImage(b, 0, hh, b.naturalWidth, hh, 0, 0, w, h);
    q.globalCompositeOperation = "multiply";
    q.fillStyle = ton;
    q.fillRect(0, 0, w, h);
    q.globalCompositeOperation = "lighter";
    q.drawImage(b, 0, 0, b.naturalWidth, hh, 0, 0, w, h);
    q.globalCompositeOperation = "destination-in";
    q.drawImage(form, 0, 0, w, h);
    q.globalCompositeOperation = "source-over";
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

  // Eine Richtung des Netzes (0 hinauf, 1 rechts, 2 hinunter, 3 links), wie sie
  // im Bild liegt: Im Querformat sind Spalten und Zeilen vertauscht.
  const imBild = (r) => (view.quer ? 3 - r : r);

  const hausBild = (f) => stueck(`haus${f}`, 0.98, 1.1, 0.49, 0.68, (q) => {
    if (bilder.has("haeuser")) { kaestchen(q, bilder.get("haeuser"), 5, 2, f % 5, Math.floor(f / 5), 0.98, 1.1); return; }
    q.fillStyle = FARBE[f].ton;
    q.beginPath();
    for (const [x, y] of [[0.09, 1.04], [0.06, 0.4], [0.5, 0.06], [0.91, 0.32], [0.86, 1.04], [0.63, 1.04], [0.67, 0.8], [0.39, 0.8], [0.35, 1.04]]) q.lineTo(x, y);
    q.fill();
  });
  const tunnelBild = (rot) => stueck(`tunnel${rot ? 1 : 0}`, 1.04, 0.92, 0.51, 0.56, (q) => {
    if (bilder.has("tunnel")) { kaestchen(q, bilder.get("tunnel"), 2, 1, rot ? 1 : 0, 0, 1.04, 0.92); return; }
    q.fillStyle = "#4c4e52";
    eckig(q, 0.06, 0.06, 0.94, 0.54, 0.16);
    q.fill();
    q.fillRect(0.08, 0.5, 0.15, 0.32);
    q.fillRect(0.78, 0.5, 0.2, 0.32);
    q.fillStyle = rot ? "#ff4a36" : "#4dff7a";
    q.beginPath();
    q.arc(0.5, 0.32, 0.1, 0, TAU);
    q.fill();
  });
  // Ein Schatten auf der Decke. Auf den Gleisen des Teils selbst (gleise: die
  // Richtungen im Bild) liegt er nur schwach: Sie sind höher als der Boden.
  const schatten = (name, w, h, ax, ay, gleise = [], bleibt = 0.35) => stueck(`${name}${gleise}`, w, h, ax, ay, (q) => {
    if (!bilder.has(name)) return;
    q.drawImage(bilder.get(name), 0, 0, w, h);
    q.globalCompositeOperation = "destination-out";
    q.fillStyle = `rgba(0,0,0,${1 - bleibt})`;
    if (gleise.includes(1)) q.fillRect(ax, ay - 0.205, w - ax, 0.37);
    if (gleise.includes(2)) q.fillRect(ax - 0.175, ay + (gleise.includes(1) ? 0.165 : 0), 0.35, h);
    q.globalCompositeOperation = "source-over";
  });
  const schein = (rot) => stueck(rot ? "scheinrot" : "scheingruen", 0.8, 0.8, 0.4, 0.4, (q) => {
    const v = q.createRadialGradient(0.4, 0.4, 0.03, 0.4, 0.4, 0.4);
    const f = rot ? "255,70,45" : "90,255,130";
    v.addColorStop(0, `rgba(${f},0.6)`);
    v.addColorStop(0.35, `rgba(${f},0.2)`);
    v.addColorStop(1, `rgba(${f},0)`);
    q.fillStyle = v;
    q.fillRect(0, 0, 0.8, 0.8);
  });
  // Die Drehscheibe mit ihrem Pfeil: aus Richtung ein, nach Richtung aus.
  const scheibenBild = (ein, aus) => stueck(`scheibe${ein}${aus}`, 1, 1, 0.5, 0.53, (q) => {
    const wie = (aus - ein + 4) % 4;
    if (bilder.has("scheiben")) { kaestchen(q, bilder.get("scheiben"), 4, 3, ein, wie === 0 ? 0 : wie === 1 ? 1 : 2, 1, 1); return; }
    q.fillStyle = NUSS;
    q.beginPath();
    q.arc(0.5, 0.48, 0.415, 0, TAU);
    q.fill();
    q.strokeStyle = AHORN;
    q.fillStyle = AHORN;
    q.lineWidth = 0.13;
    q.beginPath();
    for (let n = 0; n <= 8; n += 1) { kern.ortIn(0.5, 0.48, ein, aus, (aus === ein ? 1 : K.BOGEN) * (0.14 + 0.056 * n), T1); q.lineTo(T1.x, T1.y); }
    q.stroke();
    q.beginPath();
    q.moveTo(T1.x + T1.dx * 0.18, T1.y + T1.dy * 0.18);
    q.lineTo(T1.x - T1.dy * 0.15, T1.y + T1.dx * 0.15);
    q.lineTo(T1.x + T1.dy * 0.15, T1.y - T1.dx * 0.15);
    q.fill();
  });
  // Ein Stück Gleis durch ein Feld. nr wählt bei Geraden die Stelle des Bretts –
  // benachbarte Felder schliessen nahtlos an –, bei Kurven eines von dreien.
  const gleisBild = (ein, aus, nr) => {
    const steht = ein % 2 === 0, name = steht ? "gerade-s" : "gerade-w";
    if (ein === aus) {
      return stueck(`${name}${nr % 4}`, steht ? 0.48 : 1.04, steht ? 1.04 : 0.48, steht ? 0.24 : 0.52, steht ? 0.52 : 0.24, (q) => {
        const b = bilder.get(name), i = nr % 4;
        if (!b) { einfachesGleis(q, steht ? 0.24 : 0.52, steht ? 0.52 : 0.24, ein, aus); return; }
        const f = (steht ? b.naturalHeight : b.naturalWidth) / 4.08;
        if (steht) q.drawImage(b, 0, f * (i + 0.02), b.naturalWidth, f * 1.04, 0, 0, 0.48, 1.04);
        else q.drawImage(b, f * (i + 0.02), 0, f * 1.04, b.naturalHeight, 0, 0, 1.04, 0.48);
      });
    }
    const zu = (ein + 2) % 4, unten = zu === 2 || aus === 2, rechts = zu === 1 || aus === 1;
    const art = (rechts ? 0 : 2) + (unten ? 0 : 1);
    return stueck(`kurve${art}${nr % 3}`, 1.08, 1.08, 0.54, 0.54, (q) => {
      if (bilder.has("kurven")) kaestchen(q, bilder.get("kurven"), 4, 3, art, nr % 3, 1.08, 1.08);
      else einfachesGleis(q, 0.54, 0.54, ein, aus);
    });
  };
  function einfachesGleis(q, x, y, ein, aus) {
    q.lineCap = "butt";
    for (const [farbe, breit, seite] of [[BUCHE, 0.35, 0], ["#c39a75", 0.04, 0.118], ["#c39a75", 0.04, -0.118]]) {
      q.strokeStyle = farbe;
      q.lineWidth = breit;
      q.beginPath();
      for (let n = 0; n <= 12; n += 1) { kern.ortIn(x, y - 0.02, ein, aus, ((aus === ein ? 1 : K.BOGEN) * n) / 12, T1); q.lineTo(T1.x - T1.dy * seite, T1.y + T1.dx * seite); }
      q.stroke();
    }
  }
  // Die Steckverbindung: Am Ende des einen Teils sitzt ein Zapfen mit rundem
  // Kopf, er steckt in der gleich geformten Nut des nächsten. r: wohin er im
  // Bild zeigt. Die Mitte ist die Stossstelle auf der Achse des Gleises.
  const KOPF = 0.05, HALS = 0.019, WEIT = 0.088;
  const fugenBild = (r) => stueck(`fuge${r}`, 0.5, 0.5, 0.25, 0.25, (q) => {
    const steht = r % 2 === 0;
    // a: in Richtung des Zapfens, b: quer dazu, von links nach rechts oder von
    // oben nach unten; mx, my: die Mitte der Oberseite (sie liegt höher als der Boden).
    const mx = 0.25 - (steht ? 0.0145 : 0), my = 0.25 - (steht ? 0 : 0.038);
    const vor = r === 0 || r === 3 ? -1 : 1;
    const punkt = (a, b) => (steht ? [mx + b, my + vor * a] : [mx + vor * a, my + b]);
    // Von Kante zu Kante, in der Mitte um den Zapfen herum.
    const linie = [punkt(0, -0.158), punkt(0, -HALS - 0.006), punkt(0.004, -HALS)];
    const knick = Math.asin(HALS / KOPF);
    for (let i = 0; i <= 28; i += 1) {
      const w = knick + ((TAU - 2 * knick) * i) / 28;
      linie.push(punkt(WEIT - KOPF * Math.cos(w), -KOPF * Math.sin(w)));
    }
    linie.push(punkt(0.004, HALS), punkt(0, HALS + 0.006), punkt(0, 0.158));
    const ziehen = (punkte, weg, breit, farbe) => {
      q.strokeStyle = farbe;
      q.lineWidth = Math.max(breit, 0.8 / view.s);
      q.beginPath();
      for (const [x, y] of punkte) q.lineTo(x + weg, y + weg);
      q.stroke();
    };
    // Der Kopf ist rund gedreht: links oben Licht, rechts unten Schatten.
    const [kx, ky] = punkt(WEIT, 0);
    const v = q.createRadialGradient(kx - 0.02, ky - 0.022, 0.004, kx, ky, KOPF);
    v.addColorStop(0, "rgba(255,244,224,0.34)");
    v.addColorStop(0.55, "rgba(200,150,105,0.05)");
    v.addColorStop(1, "rgba(112,62,28,0.26)");
    q.fillStyle = v;
    q.beginPath();
    q.arc(kx, ky, KOPF, 0, TAU);
    q.fill();
    q.lineJoin = "round";
    q.lineCap = "butt";
    ziehen(linie, 0, 0.024, "rgba(96,54,26,0.18)");
    ziehen(linie, 0.0065, 0.0065, "rgba(255,240,214,0.55)");
    ziehen(linie, 0, 0.0095, "rgba(62,34,17,0.84)");
    // An der Wand vorn läuft die Stossstelle weiter, schräg nach unten.
    const [ex, ey] = punkt(0, 0.156);
    ziehen([[ex, ey], [ex + 0.018, ey + 0.027]], 0, 0.0085, "rgba(40,21,10,0.7)");
  });

  // Alle Ansichten von Lok und Wagen in einer Farbe, auf einem Blatt.
  const ZUG = 0.66;               // so gross ist ein Kästchen (Felder), der Fusspunkt liegt in (0.33, 0.42)
  function zugBlatt(f) {
    const name = `zug${f}`;
    let t = stuecke.get(name);
    if (!t) {
      const k = Math.max(4, Math.round(ZUG * view.s));
      const c = leinwand(16 * k, 8 * k), q = c.getContext("2d");
      q.imageSmoothingQuality = "high";
      if (bilder.has("zug") && bilder.has("zug-form")) gefaerbt(q, "zug", FARBE[f].ton, c.width, c.height);
      else {
        for (let i = 0; i < 2 * RICHTUNGEN; i += 1) {
          const lang = i < RICHTUNGEN ? LOK : WAGEN;
          q.setTransform(k / ZUG, 0, 0, k / ZUG, ((i % 16) + 0.5) * k, (Math.floor(i / 16) + 0.55) * k);
          q.rotate((i * TAU) / RICHTUNGEN);
          eckig(q, -lang / 2, -0.12, lang, 0.24, 0.06);
          q.fillStyle = FARBE[f].ton;
          q.fill();
          q.fillStyle = "rgba(0,0,0,0.35)";
          if (i < RICHTUNGEN) q.fillRect(lang / 2 - 0.13, -0.04, 0.07, 0.08);
        }
      }
      t = { c, k };
      stuecke.set(name, t);
    }
    return t;
  }
  // Die Blätter entstehen, bevor sie gebraucht werden, höchstens eines je Bild.
  function vorbereiten() {
    const { farben } = state.S.F;
    const bis = Math.min(farben.length - 1, state.S.offen + 1);
    for (let i = 0; i <= bis; i += 1) if (!stuecke.has(`zug${farben[i]}`)) { zugBlatt(farben[i]); return; }
  }

  // --- Die Gleise ---------------------------------------------------------------
  // Die Punkte eines Weges über mehrere Felder.
  const T1 = { x: 0, y: 0, dx: 0, dy: 0 };
  function wegPunkte(teile) {
    const punkte = [];
    for (const t of teile) {
      const n = t.aus < 0 || t.aus === t.ein ? 2 : 8;
      for (let i = punkte.length ? 1 : 0; i <= n; i += 1) {
        kern.ortIn(t.x, t.y, t.ein, t.aus, (t.lang * i) / n + (t.ab || 0), T1);
        punkte.push([T1.x, T1.y]);
      }
    }
    return punkte;
  }
  // Die Stücke von Ast i: vom Tunnel oder von seiner Weiche bis in das Haus.
  // Am Anfang und am Ende liegt nur ein halbes, der Rest wäre verdeckt.
  function astTeile(netz, i) {
    const b = netz.bahnhoefe[i];
    return b.strecke.map((nr, j) => {
      const f = netz.felder[nr];
      const anfang = j === 0, ende = j === b.strecke.length - 1;
      const aus = anfang ? (i === 0 ? netz.tunnel.r : f.aus[1]) : ende ? -1 : f.aus[0];
      const ein = anfang ? aus : f.ein;
      return { x: f.x, y: f.y, ein, aus, halb: anfang ? 1 : ende ? -1 : 0, ab: anfang ? 0.5 : 0, lang: anfang || ende ? 0.5 : aus === ein ? 1 : K.BOGEN };
    });
  }
  // Ein Stück liegt bei (x, y); beim Hinlegen kommt es von oben (gross über 1).
  function legeGleis(q, t, gross = 1) {
    const ein = imBild(t.ein), aus = t.aus < 0 ? ein : imBild(t.aus);
    const px = PX(t.x, t.y), py = PY(t.x, t.y), s = view.s;
    const spalte = view.quer ? t.y : t.x, zeile = view.quer ? t.x : t.y;
    const nr = ein !== aus ? spalte + 2 * zeile : ein % 2 ? spalte + 2 * zeile : zeile + 2 * spalte;
    if (!t.halb) { auflegen(gleisBild(ein, aus, nr), px, py, gross, 0, q); return; }
    const dx = kern.DX[ein] * t.halb, dy = kern.DY[ein] * t.halb, w = 0.7 * s * gross;
    q.save();
    q.beginPath();
    q.rect(px + Math.min(0, dx) * w - (dx ? 0 : w), py + Math.min(0, dy) * w - (dy ? 0 : w), dx ? w : 2 * w, dy ? w : 2 * w);
    q.clip();
    auflegen(gleisBild(ein, ein, nr), px, py, gross, 0, q);
    q.restore();
  }
  // Wo zwei Teile zusammenstossen, steckt ein Zapfen in der Nut: an den Enden der
  // Kurven, rund um eine Drehscheibe und auf langen Geraden alle zwei Felder.
  // Je Ast eine Liste (jede Fuge gehört dem Ast, mit dem sie entsteht): [x, y]
  // der Feldgrenze und wohin im Netz der Zapfen zeigt – mit der Fahrt, aber
  // immer von einer Drehscheibe weg, auch von einer, die erst noch kommt: Sie
  // würde ihn sonst verdecken.
  const fugen = { netz: null, liste: [] };
  function fugenVon(netz, i) {
    if (fugen.netz !== netz) {
      const schon = new Set();
      const scheibe = (x, y) => netz.weichen.some((w) => w.x === x && w.y === y);
      fugen.netz = netz;
      fugen.liste = netz.bahnhoefe.map((_, j) => {
        const neu = [];
        const dazu = (f, r) => {
          const x = f.x + kern.DX[r] / 2, y = f.y + kern.DY[r] / 2;
          if (schon.has(`${x},${y}`)) return;
          schon.add(`${x},${y}`);
          neu.push([x, y, scheibe(f.x + kern.DX[r], f.y + kern.DY[r]) && !scheibe(f.x, f.y) ? (r + 2) % 4 : r]);
        };
        if (j > 0) {
          const w = netz.weichen[j - 1];
          for (const r of [(w.ein + 2) % 4, w.aus[0], w.aus[1]]) dazu(w, r);
        }
        const teile = astTeile(netz, j);
        let seit = 0;
        teile.forEach((e, k) => {
          const d = teile[k + 1];
          if (!d) return;
          seit += 1;
          const krumm = e.aus !== e.ein || (d.aus >= 0 && d.aus !== d.ein);
          if (!krumm && seit < 2) return;
          dazu(e, e.aus);
          seit = 0;
        });
        return neu;
      });
    }
    return fugen.liste[i];
  }
  function legeFuge(q, [x, y, zeigt]) {
    auflegen(fugenBild(imBild(zeigt)), PX(x, y), PY(x, y), 1, 0, q);
  }
  // Das Licht kommt von links oben. Der Schatten eines Gleises, vom Rand weg
  // nach rechts unten, so wie im Entwurf gemessen: am Holz fast schwarz, nach
  // einem Fünftel Feld verlaufen. Jeder Strich liegt etwas weiter weg als der
  // letzte und trägt gerade so viel bei, dass die Summe stimmt.
  const VERLAUF = [0.74, 0.71, 0.68, 0.64, 0.58, 0.5, 0.41, 0.32, 0.235, 0.165, 0.11, 0.065, 0.03, 0.01];
  function gleisSchatten(q, teile, stark = 1) {
    const s = view.s, punkte = wegPunkte(teile);
    q.lineCap = "butt";
    q.lineJoin = "round";
    const strich = (breit, weg, a) => {
      q.strokeStyle = `rgba(22,22,17,${a * stark})`;
      q.lineWidth = breit * s;
      q.beginPath();
      for (const [x, y] of punkte) q.lineTo(PX(x, y) + weg * s, PY(x, y) + (weg * 0.8 - 0.015) * s);
      q.stroke();
    };
    // Auf grossen Schirmen mehr Striche, damit man keine Stufen sieht.
    const zahl = clamp(Math.round(s * 0.11), 12, 34);
    const dicht = (k) => {
      const u = (k / zahl) * VERLAUF.length, i = Math.floor(u);
      return i >= VERLAUF.length ? 0 : VERLAUF[i] + ((VERLAUF[i + 1] || 0) - VERLAUF[i]) * (u - i);
    };
    strich(0.39, 0, 0.07);
    for (let k = zahl; k > 0; k -= 1) strich(0.34, (k * 0.22) / zahl, 1 - (1 - dicht(k - 1)) / (1 - dicht(k)));
  }
  const vonOben = (a, b) => PY(a.x, a.y) - PY(b.x, b.y);
  function astLegen(q, i) {
    const teile = astTeile(state.S.F.netz, i);
    gleisSchatten(q, teile);
    for (const t of [...teile].sort(vonOben)) legeGleis(q, t);
    for (const f of fugenVon(state.S.F.netz, i)) legeFuge(q, f);
  }

  // Die Wolldecke: zuerst Farbe und Falten über das ganze Bild, darauf das
  // Gewebe. Es hat immer denselben Massstab zur Bahn (WOLLE Bildpunkte je Feld)
  // und ist überall gleich scharf, auf dem Handy wie auf dem grossen Schirm.
  const WOLLE = 250;
  function deckeMalen(q) {
    q.fillStyle = DECKE;
    q.fillRect(0, 0, view.pw, view.ph);
    const f = bilder.get("falten"), t = bilder.get("wolle");
    if (f) {
      // Im Querformat liegt die Decke auf der Seite; das Licht kommt so weiter von links oben.
      const w = view.quer ? view.ph : view.pw, h = view.quer ? view.pw : view.ph;
      const k = Math.max(w / f.naturalWidth, h / f.naturalHeight);
      if (view.quer) q.setTransform(0, 1, 1, 0, 0, 0);
      q.drawImage(f, (w - f.naturalWidth * k) / 2, (h - f.naturalHeight * k) / 2, f.naturalWidth * k, f.naturalHeight * k);
      q.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (t) {
      // Mittelgrau lässt die Falten, wie sie sind, heller und dunkler zeichnet die Fasern.
      const seite = Math.max(8, Math.round((t.naturalWidth * view.s) / WOLLE));
      const c = leinwand(seite, seite), p = c.getContext("2d");
      p.imageSmoothingQuality = "high";
      p.drawImage(t, 0, 0, seite, seite);
      q.globalCompositeOperation = "hard-light";
      for (let y = 0; y < view.ph; y += seite) for (let x = 0; x < view.pw; x += seite) q.drawImage(c, x, y);
      q.globalCompositeOperation = "source-over";
    }
  }

  // Der Grund: die Decke mit den fertigen Gleisen. Kommt ein Ast dazu, legt er
  // sich darüber; neu gemalt wird nur, wenn sich die Grösse oder das Netz ändert.
  const grund = { bild: null, stand: -1, netz: null };
  function grundMalen(fertig) {
    const { netz } = state.S.F;
    if (grund.stand === fertig && grund.netz === netz) return;
    if (!grund.bild) grund.bild = document.createElement("canvas");
    const c = grund.bild;
    const weiter = grund.netz === netz && grund.stand >= 0 && grund.stand < fertig;
    if (c.width !== view.pw || c.height !== view.ph) { c.width = view.pw; c.height = view.ph; }
    const q = c.getContext("2d");
    q.imageSmoothingQuality = "high";
    if (!weiter) {
      deckeMalen(q);
    }
    for (let i = weiter ? grund.stand + 1 : 0; i <= fertig; i += 1) astLegen(q, i);
    grund.stand = fertig;
    grund.netz = netz;
  }

  // Etwas wird hingelegt: Es kommt von oben und liegt nach k = 1.
  const faellt = (k) => 1 + 0.45 * (1 - k) ** 2;

  // Ein neuer Ast: Stück um Stück wird er hingelegt, von der Weiche bis zum Haus.
  function zeichneNeue(ab) {
    const S = state.S;
    for (let i = ab; i < S.offen; i += 1) {
      const teile = astTeile(S.F.netz, i + 1);
      const t = (state.zeit - state.daSeit[i]) / ERSCHEINEN;
      const k = (j) => clamp((t - 0.62 * (j / teile.length)) / 0.22, 0, 1);
      teile.forEach((e, j) => { e.k = k(j); });
      for (const e of teile) if (e.k > 0) gleisSchatten(g, [e], e.k);
      for (const e of teile.sort(vonOben)) {
        if (e.k <= 0) continue;
        g.globalAlpha = Math.min(1, e.k * 2.5);
        legeGleis(g, e, faellt(e.k));
        g.globalAlpha = 1;
      }
      if (teile.every((e) => e.k >= 1)) for (const f of fugenVon(S.F.netz, i + 1)) legeFuge(g, f);
    }
  }

  // --- Die Drehscheiben -----------------------------------------------------------
  function kreis(px, py, r, farbe, dick) {
    g.strokeStyle = farbe;
    g.lineWidth = dick;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.stroke();
  }
  function zeichneWeichen() {
    const S = state.S;
    const s = view.s;
    const { netz } = S.F;
    for (let i = 0; i < S.offen; i += 1) {
      const w = netz.weichen[i];
      const px = PX(w.x, w.y), py = PY(w.x, w.y);
      const da = clamp((state.zeit - state.daSeit[i]) / 0.22, 0, 1);
      const k = clamp((state.zeit - state.gestellt[i]) / 0.17, 0, 1);
      g.globalAlpha = da;
      auflegen(schatten("scheibenschatten", 1.5, 1.5, 0.65, 0.65, [(w.ein + 2) % 4, ...w.aus].map(imBild).sort()), px, py);
      // Nur das gestellte Gleis, mit einem Pfeil am Ausgang. Das andere bleibt
      // weg: Auch dunkel gezeichnet verwirrte es beim Spielen. Nach einem Tipp
      // schwingt die Scheibe das letzte Stück in ihre neue Lage.
      const ein = imBild(w.ein), aus = imBild(w.aus[S.w[i].lage]), vor = imBild(w.aus[1 - S.w[i].lage]);
      const seite = (((aus - vor + 6) % 4) - 2) || 1;
      auflegen(scheibenBild(ein, aus), px, py, faellt(da) * (1 - 0.05 * Math.sin(k * Math.PI)), k < 1 ? -seite * 0.6 * (1 - k) ** 2 : 0);
      g.globalAlpha = 1;
      if (da < 1) continue;
      if (state.maus === i) kreis(px, py - 0.03 * s, 0.4 * s, "rgba(255,244,222,0.55)", 0.035 * s);
      // Ein Ring zeigt, dass der Tipp angekommen ist – und wo etwas neu ist.
      const ring = clamp((state.zeit - state.gestellt[i]) / 0.35, 0, 1);
      if (ring < 1) kreis(px, py, (0.43 + 0.16 * ring) * s, `rgba(255,246,228,${0.75 * (1 - ring)})`, 0.045 * s);
      const neu = (state.zeit - state.daSeit[i]) / 1.6;
      if (neu < 1 && state.daSeit[i] > 0) kreis(px, py, (0.43 + 0.45 * ((neu * 2) % 1)) * s, `rgba(255,236,170,${0.9 * (1 - ((neu * 2) % 1))})`, 0.06 * s);
    }
  }

  // --- Tunnel und Häuser -----------------------------------------------------------
  // Beide sind hohl: zuerst der Schatten und das dunkle Tor, dann die Züge, dann
  // Wände und Dach. So fährt ein Zug wirklich hinein – vorn durchs Tor, von der
  // Seite unter das Dach, von hinten hinter das Haus.
  const HAUSTOR = [[-0.185, 0.355], [-0.155, 0.11], [0.19, 0.11], [0.185, 0.355]];
  const TUNNELTOR = [[-0.29, 0.262], [-0.29, 0], [0.275, 0], [0.275, 0.262]];
  function haeuser(vorn) {
    const S = state.S;
    const s = view.s;
    for (let i = 0; i <= S.offen; i += 1) {
      const b = S.F.netz.bahnhoefe[i];
      const px = PX(b.x, b.y), py = PY(b.x, b.y);
      // Ein neues Haus wird hingestellt, wenn sein Gleis liegt.
      const seit = i === 0 || !(state.daSeit[i - 1] > 0) ? 9 : state.zeit - state.daSeit[i - 1] - ERSCHEINEN * 0.72;
      if (seit <= 0) continue;
      const auf = clamp(seit / 0.2, 0, 1);
      if (!vorn) {
        g.globalAlpha = auf * auf;
        auflegen(schatten("hausschatten", 2.1, 1.7, 0.7, 0.6, [(imBild(b.ein) + 2) % 4], 0.5), px, py);
        if (auf >= 1 && imBild(b.ein) === 0) tor(HAUSTOR, px, py, LEER, INNEN[S.F.farben[i]]);
        g.globalAlpha = 1;
        continue;
      }
      g.globalAlpha = Math.min(1, auf * 4);
      // Kommt ein Zug an, wackelt das Haus ein wenig.
      const an = clamp((state.zeit - state.ankunft[i]) / 0.42, 0, 1);
      const wackelt = an < 1 && !ruhig() ? Math.sin(an * TAU * 1.5) * 0.045 * (1 - an) : 0;
      const gross = faellt(auf) * (1 + 0.06 * Math.sin(an * Math.PI));
      if (auf >= 1) tor(HAUSTOR, px, py, imBild(b.ein) === 0 ? DRIN : ZU, INNEN[S.F.farben[i]], gross);
      auflegen(hausBild(S.F.farben[i]), px, py, gross, wackelt);
      g.globalAlpha = 1;
      if (i > 0 && state.daSeit[i - 1] > 0 && seit < 1.8) { const k = (seit / 0.6) % 1; kreis(px, py - 0.06 * s, (0.5 + 0.35 * k) * s, `rgba(255,236,170,${0.9 * (1 - k)})`, 0.06 * s); }
      // Hierher hätte der falsche Zug gehört.
      const g1 = state.zeit - state.gesucht[i];
      if (g1 < 1.6) kreis(px, py - 0.06 * s, 0.57 * s, `rgba(226,52,34,${(0.65 + 0.35 * Math.sin(g1 * 14)) * Math.min(1, 1.6 - g1)})`, 0.075 * s);
    }
  }
  // Das Dunkel hinter einem Tor, zwischen vier Ecken (Felder vom Fusspunkt aus).
  // LEER: oben schwarz, auf der Schwelle sieht man noch das Gleis. DRIN legt
  // sich über einen Zug, der im Tor steht: Er verschwindet im Dunkeln. ZU: Das
  // Gleis kommt von der Seite oder von hinten, vorn ist nur ein schwarzes Loch.
  // Innen ist es dunkel, aber noch vom Lack gefärbt.
  const LEER = [0.97, 0.78, 0.05], DRIN = [0.9, 0.42, 0], ZU = [0.98, 0.95, 0.88];
  const INNEN = FARBE.map(({ ton }) => [1, 3, 5].map((i) => Math.round(parseInt(ton.slice(i, i + 2), 16) * 0.2)).join());
  function tor(ecken, px, py, [tief, halb, schwelle], ton = "15,14,15", gross = 1) {
    const s = view.s * gross;
    const v = g.createLinearGradient(0, py + ecken[1][1] * s, 0, py + ecken[0][1] * s);
    v.addColorStop(0, `rgba(${ton},${tief})`);
    v.addColorStop(0.5, `rgba(${ton},${halb})`);
    v.addColorStop(1, `rgba(${ton},${schwelle})`);
    g.fillStyle = v;
    g.beginPath();
    for (const [x, y] of ecken) g.lineTo(px + x * s, py + y * s);
    g.fill();
  }
  function tunnel(vorn) {
    const S = state.S;
    const s = view.s;
    const t = S.F.netz.tunnel;
    const px = PX(t.x, t.y), py = PY(t.x, t.y);
    const nachVorn = imBild(t.r) === 2;
    if (!vorn) {
      auflegen(schatten("tunnelschatten", 2.1, 1.5, 0.7, 0.6, [imBild(t.r)]), px, py);
      if (!nachVorn) return;
      // Neben den Schienen bleibt es bis zur Schwelle dunkel.
      g.fillStyle = "rgba(15,14,15,0.8)";
      g.fillRect(px - 0.29 * s, py, 0.115 * s, 0.262 * s);
      g.fillRect(px + 0.175 * s, py, 0.1 * s, 0.262 * s);
      tor(TUNNELTOR, px, py, LEER);
      return;
    }
    tor(TUNNELTOR, px, py, nachVorn ? DRIN : ZU);
    // Die Lampe vorn: grün, solange die Runde läuft, rot am Ende.
    const rot = S.fehler >= LEBEN;
    auflegen(tunnelBild(rot), px, py);
    const lx = px - 0.013 * s, ly = py - 0.24 * s;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = rot ? 0.7 + 0.3 * Math.sin(state.zeit * 9) : 0.4;
    auflegen(schein(rot), lx, ly);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const aus = state.zeit - state.lampe[LEBEN - 1];
    if (rot && aus < 1.2) kreis(lx, ly, (0.1 + 0.5 * (aus / 1.2)) * s, `rgba(226,52,34,${1 - aus / 1.2})`, 0.06 * s);
  }

  // --- Die Züge ---------------------------------------------------------------------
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
  // Wie weit Lok und Wagen in ein Haus hineinfahren, je nachdem, woher sie
  // kommen (Richtung im Bild: hinauf, rechts, hinunter, links). Weiter innen
  // sieht sie niemand; dort bleiben sie stehen, statt hinten herauszuschauen.
  const HINEIN = [[0, 0], [0.13, 0.13], [0.1, 0], [0.13, 0.13]];
  const wagenListe = [];
  let wagenZahl = 0;
  function einreihen(z, art, mitte, lang, weg) {
    let zeigt = clamp((mitte + 0.07) / 0.12, 0, 1);      // aus dem Dunkel des Tunnels
    if (zeigt <= 0) return;
    const letztes = z.stuecke[z.stuecke.length - 1];
    let d = mitte;
    if (letztes.aus < 0) {
      const r = imBild(letztes.ein), drin = mitte - z.bis;
      const wagen = weg - z.weg0 - LOK - KUPPLUNG - WAGEN / 2 - z.bis;
      // Vorn durchs Tor sieht man sie im Dunkel verschwinden, sonst sind sie verdeckt.
      zeigt *= r === 0 ? clamp(-drin / 0.16, 0, 1) : clamp(1 - wagen / 0.2, 0, 1);
      d = z.bis + Math.min(drin, HINEIN[r][art]);
      if (zeigt <= 0) return;
    }
    const v = stelleAuf(z, d + lang * 0.36, O1), h = stelleAuf(z, d - lang * 0.36, O2);
    const vx = PX(v.x, v.y), vy = PY(v.x, v.y), hx = PX(h.x, h.y), hy = PY(h.x, h.y);
    let w = Math.atan2(vy - hy, vx - hx);
    const S = state.S;
    // Der Zug, der die Runde beendet, rüttelt beim Anhalten.
    if (S.aus && z.falsch && S.falsch.k === z.k && !ruhig()) { const t = state.zeit - state.endet; w += 0.2 * Math.sin(t * 34 + art * 2) * Math.exp(-t * 5); }
    const e = wagenListe[wagenZahl] || (wagenListe[wagenZahl] = {});
    wagenZahl += 1;
    e.x = (vx + hx) / 2;
    e.y = (vy + hy) / 2;
    e.art = art;
    e.f = S.F.farben[z.ziel];
    e.nr = Math.round((w * RICHTUNGEN) / TAU);
    e.rest = w - (e.nr * TAU) / RICHTUNGEN;
    e.nr = ((e.nr % RICHTUNGEN) + RICHTUNGEN) % RICHTUNGEN;
    e.a = zeigt;
  }
  const nachY = (a, b) => a.y - b.y;
  function zeichneZuege(weg) {
    const S = state.S;
    const s = view.s;
    wagenZahl = 0;
    // Wer angekommen ist, fährt im Bild noch ganz hinein (state.einfahrt),
    // auch wenn ihn der Kern schon vergessen hat.
    state.einfahrt = state.einfahrt.filter((z) => weg - z.weg0 - LOK - KUPPLUNG - WAGEN / 2 - z.bis < 0.2);
    for (const liste of [S.fahrt, state.einfahrt]) {
      for (const z of liste) {
        if (z.angekommen && liste === S.fahrt) continue;
        const d = weg - z.weg0;
        einreihen(z, 1, d - LOK - KUPPLUNG - WAGEN / 2, WAGEN, weg);
        einreihen(z, 0, d - LOK / 2, LOK, weg);
      }
    }
    const reihe = wagenListe.slice(0, wagenZahl).sort(nachY);
    const sch = bilder.get("zugschatten");
    if (sch) {
      const kw = sch.naturalWidth / 16, kh = sch.naturalHeight / 8;
      for (const e of reihe) {
        g.globalAlpha = e.a;
        g.drawImage(sch, (e.nr % 16) * kw, ((e.nr >> 4) + 4 * e.art) * kh, kw, kh, e.x - 0.35 * s, e.y - 0.41 * s, 0.84 * s, 0.84 * s);
      }
    }
    for (const e of reihe) {
      const { c, k } = zugBlatt(e.f);
      const co = Math.cos(e.rest), si = Math.sin(e.rest), gross = (ZUG * s) / k;
      g.globalAlpha = e.a;
      g.setTransform(co * gross, si * gross, -si * gross, co * gross, e.x, e.y);
      g.drawImage(c, (e.nr % 16) * k, ((e.nr >> 4) + 4 * e.art) * k, k, k, -0.5 * k, (-0.42 / ZUG) * k, k, k);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
  }

  function zeichneRinge() {
    const S = state.S;
    const s = view.s;
    for (const r of state.fehlerRing) {
      const w = S.F.netz.weichen[r.weiche];
      const t = state.zeit - r.seit;
      const bleibt = S.aus && r === state.fehlerRing[state.fehlerRing.length - 1];
      const a = bleibt ? 0.75 + 0.25 * Math.sin(t * 12) : clamp(1 - t / 1.2, 0, 1);
      kreis(PX(w.x, w.y), PY(w.x, w.y), (0.46 + 0.08 * clamp(t / 0.3, 0, 1)) * s, `rgba(226,52,34,${a})`, 0.08 * s);
    }
  }

  // «Tippen» steht in einer Runde nur ein einziges Mal: an der ersten Weiche,
  // die für den Zug davor falsch liegt. Ist sie gestellt oder der Zug vorbei,
  // kommt der Hinweis nicht wieder – und gar nicht, wenn jemand schon getippt
  // hat.
  function hinweisSuchen(S) {
    const falsch = (i) => { const n = kern.naechsterUeber(S, i); return n && n.stellung !== S.w[i].lage && n.k < S.naechster && n.wann <= 2.8 ? n : null; };
    const H = state.hinweis;
    if (H) { if (H.da) H.da = falsch(H.i)?.k === H.k; return; }
    if (state.tipps > 0) return;
    for (let i = 0; i < S.offen; i += 1) {
      const n = falsch(i);
      if (n && (!state.hinweis || n.wann < state.hinweis.wann)) state.hinweis = { i, k: n.k, wann: n.wann, da: true };
    }
  }
  function zeichneHinweis() {
    const S = state.S;
    if (state.phase !== "spiel" || S.aus) return;
    hinweisSuchen(S);
    if (state.hinweis?.da) {
      const s = view.s;
      const w = S.F.netz.weichen[state.hinweis.i];
      const px = PX(w.x, w.y), py = PY(w.x, w.y);
      const k = (state.zeit * 1.4) % 1;
      kreis(px, py, (0.45 + 0.4 * k) * s, `rgba(255,255,255,${0.95 * (1 - k)})`, 0.07 * s);
      g.font = `800 ${Math.round(0.27 * s)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = 0.09 * s;
      g.lineJoin = "round";
      g.strokeStyle = SCHRIFT;
      g.strokeText("Tippen", px, py - 0.64 * s);
      g.fillStyle = "#ffffff";
      g.fillText("Tippen", px, py - 0.64 * s);
    }
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    // Solange die Bilder laden, liegt nur die Decke da – ausser jemand spielt schon.
    if (!bilderDa && state.phase === "bereit" && state.zeit < 6) {
      g.fillStyle = DECKE;
      g.fillRect(0, 0, view.pw, view.ph);
      return;
    }
    vorbereiten();
    // Neue Gleise werden Stück um Stück hingelegt; fertige liegen im Grund.
    let fertig = S.offen;
    while (fertig > 0 && state.zeit - state.daSeit[fertig - 1] < ERSCHEINEN && state.daSeit[fertig - 1] > 0) fertig -= 1;
    grundMalen(fertig);
    g.drawImage(grund.bild, 0, 0);
    zeichneNeue(fertig);
    haeuser(false);
    tunnel(false);
    zeichneWeichen();
    zeichneZuege(bildWeg());
    tunnel(true);
    haeuser(true);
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
    state.einfahrt = [];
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
    state.einfahrt = [];
    state.maus = -1;
    state.zugNr = 0;
    state.zugVerlauf = [];
    state.stumm = false;
    state.hinweis = null;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt wk-prompt", "Tippen startet. Jeder Tipp stellt eine Weiche: jeden Zug in das Haus seiner Farbe. Fährt einer falsch, ist Schluss.");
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
    title: "Brio-Bahn",
    area: "geschwindigkeit",
    accent: "#E8A33D",
    accentDark: "#8a5620",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "signalBox", fassung: "z6", zufall, zuege: true, einheit: "Züge", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "signalBox", host, art: "ziel" }) || null;
    aufnahme = window.LernappGeist?.zuege?.({ fassung: "z6", zufall }) || null;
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
  window.LernappBrioBahn = {
    K, kern, state, view, FARBE, FARB_GRUPPEN, bilder: () => bilderDa && bilder.size, takt, zeichnen, losGehts, kursText, pilot, stelle, tipp, weicheBei, netzBei,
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
