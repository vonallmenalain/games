/*
 * roesselsprung.js – Rösselsprung.
 * ---------------------------------------------------------------------------
 * Ein endloses Schachbrett aus Marmor über einem Wolkenmeer. Darauf ein
 * weisses Marmorpferd mit goldener Mähne; vor ihm stehen die Figuren des
 * Gegners, Statuen aus Obsidian mit glühenden Augen, und hinter ihm brechen
 * die Platten Reihe um Reihe weg und stürzen in die Wolken, immer schneller.
 *
 * Gesteuert wird mit einem Tipp: Auf welche Felder er springen kann (zwei vor
 * und eins zur Seite, wie im Schach), leuchtet türkis; das nächste Feld beim
 * Finger gilt. Der Sprung dauert K.SPRUNG Schritte, und die nächsten K.SCHLANGE
 * darf man schon tippen. Am Rechner klickt die Maus, oder zwei Pfeile
 * nacheinander: erst die Richtung mit den zwei Feldern, dann die Seite.
 *
 * Es gelten die Regeln des Schachs. Wer auf einem Feld landet oder steht, das
 * eine Figur bedroht, wird geschlagen: Sie gleitet heran, und die Runde ist
 * vorbei. Figuren, Säulen und fehlende Felder verstellen die Linien. Wer auf
 * einer Figur landet, schlägt sie – ausser, eine andere deckt sie. Fällt der
 * König (ihn darf man immer schlagen), zerfällt sein ganzes Heer.
 *
 * Punkte: jede neue Reihe einer, jede geschlagene Figur ihr Wert aus dem
 * Schach (Bauer 1, Springer und Läufer 3, Turm 5, Dame 9), der König K.KOENIG.
 *
 * Bis zum ersten Tor (Reihe K.SCHWACH_AB) glühen alle bedrohten Felder rot.
 * Danach zeigen sie sich nur noch beim Auftritt einer Figur stark, sonst
 * schwach, und wenn es blitzt; ab dem zweiten Tor (K.OHNE_AB) nur noch beim
 * Auftritt, und auch das immer kürzer: Da liest man selbst. Nur ziehende
 * Figuren bleiben immer getönt und kündigen sich an. Das Brett kommt in
 * Abschnitten, die ersten vierzehn an fester Stelle (kern.PLAN): Bauern,
 * Läufer, Turm, das Tor, Springer, fehlende Felder, Dame, König, Säulen, das
 * zweite Tor, ziehende Figuren – danach würfelt der Zufall, mit einem Tor und
 * einem König in festem Abstand.
 *
 * Gebaut wird aus dem Zufall (zufall.js – im Turnier für alle dasselbe Brett),
 * und immer schaffbar: Zuerst entsteht ein Weg aus Rösselsprüngen, dann kommen
 * die Figuren so, dass keine je ein Feld dieses Wegs bedroht, auch nicht durch
 * andere hindurch; sie bedrohen die Abkürzungen daneben. Von neun
 * Aufstellungen gilt die beste (kern, bewerten).
 *
 * Gerechnet wird in festen Schritten (TAKT_MS), nur mit Grundrechenarten:
 * dieselbe Saat und dieselben Tipps geben auf jedem Gerät denselben Lauf. Alle
 * drei Schritte (33 ms) liegt eine Probe in der Aufzeichnung (geist.js): a und
 * b, wo er ist (Spalte und Reihe mal 100), c der Tipp der drei Schritte davor
 * (1 + Sprung × 3 + Schritt, null ohne Tipp), dazu 64 nach dem Ende. Beim
 * Zuschauen springt er mit denselben Tipps Schritt für Schritt neu.
 *
 * Das Bild ist WebGL 2 ohne fremde Bibliothek: Die Figuren entstehen beim
 * Laden aus Drehkörpern und Schläuchen, der Marmor und die Wolken aus einem
 * einmal gerechneten Rauschen. Das ganze Brett ist ein einziger Aufruf; die
 * Platten kippen, fallen und steigen auf der Grafikkarte. Im Marmor spiegeln
 * sich die Figuren (Schablone), ihre Schatten liegen auf dem Brett. Fehlt
 * WebGL 2, malt ein einfacheres Bild dasselbe Brett in 2D (bildZweid).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "roesselsprung") return;

  const host = document.querySelector("#rsp-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Brett. Staub, Funken und Riesen nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("knightRun") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Brett, Springer, Figuren, Kante und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms). Je EIN Schritte (33 ms) liegt eine Probe
      // in der Aufzeichnung, mit höchstens einem Tipp darin.
      TAKT_MS: 11, EIN: 3,
      SPALTEN: 7,
      // Ein Sprung dauert SPRUNG Schritte, dann steht er mindestens BODEN
      // Schritte; so viele Sprünge merkt er sich voraus.
      SPRUNG: 15, BODEN: 3, SCHLANGE: 2,
      // So weit reichen Turm, Läufer und Dame – wie auf einem richtigen Brett.
      REICH: 7,
      // Die Bruchkante: Reihen je Sekunde am Anfang und zuletzt; auf halbem
      // Weg dorthin ist sie bei Reihe V_H. Weiter als FERN Reihen bleibt sie
      // nie zurück.
      V0: 1.15, V1: 4, V_H: 180, KANTE0: -5, FERN: 5,
      // Eine ziehende Figur gleitet so lange (ms) – dabei bedroht sie nichts.
      GLEIT: 187,
      // So lange vorher (ms) glühen die Felder auf, die sie dann bedroht.
      ANKUENDIGEN: 700,
      // Ein König zählt so viel, und mit ihm fallen alle Figuren bis so viele
      // Reihen vor ihm.
      KOENIG: 20, MATT_WEIT: 14,
      // Ab diesen Reihen: nur noch schwach getönt, und ohne Hilfe.
      SCHWACH_AB: 38, OHNE_AB: 86,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const N = K.SPALTEN;
    const LOCH = 0, FELD = 1, SAEULE = 2;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const rampe = (v, a, b) => klemm((v - a) / (b - a), 0, 1);

    // Die acht Rösselsprünge, vorwärts zuerst: [quer, vor].
    const SPRUENGE = [[-1, 2], [1, 2], [-2, 1], [2, 1], [-2, -1], [2, -1], [-1, -2], [1, -2]];
    // Die acht Richtungen: vier gerade, vier schräg.
    const STRAHL = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    // Die Figuren: b Bauer, s Springer, l Läufer, t Turm, d Dame, k König.
    const WERT = { b: 1, s: 3, l: 3, t: 5, d: 9, k: K.KOENIG };

    // Ein eigener Würfel je Abschnitt: Wie viele Zahlen der eine braucht,
    // ändert nichts am nächsten.
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // -------------------------------------------------------------------------
    // Der Plan: welcher Abschnitt wann kommt
    // -------------------------------------------------------------------------
    // l: so viele Reihen; f: die Figuren; loch, saeule: so viele fehlende
    // Felder und Säulen; zug: so viele der Figuren ziehen hin und her; neu:
    // was hier zum ersten Mal vorkommt (bleibt getönt).
    const PLAN = [
      { art: "frei", l: 6, f: "" },
      { art: "bauern", l: 8, f: "bbb", neu: "b" },
      { art: "laeufer", l: 8, f: "llb", neu: "l" },
      { art: "turm", l: 8, f: "tbb", neu: "t" },
      { art: "wache", l: 8, f: "tlbb" },
      { art: "tor", l: 6, f: "", eng: 1 },
      { art: "springer", l: 8, f: "ssbb", neu: "s" },
      { art: "luecken", l: 8, f: "tlb", loch: 11, neu: "loch" },
      { art: "dame", l: 8, f: "dbb", neu: "d" },
      { art: "koenig", l: 10, f: "ktlb", neu: "k" },
      { art: "saeulen", l: 8, f: "dtlb", saeule: 6, neu: "saeule" },
      { art: "tor", l: 6, f: "", eng: 1 },
      { art: "wandel", l: 8, f: "tlb", zug: 1, neu: "zug" },
      { art: "wache", l: 8, f: "dslbb" },
    ];
    // Danach würfelt der Zufall; jedes Tor hat seinen festen Platz.
    const TOR_ALLE = 6;         // jeder sechste Abschnitt ein Tor …
    const KOENIG_NACH = 3;      // … und drei Abschnitte danach ein König
    const POOL = [
      { art: "wache", w: 3 }, { art: "luecken", w: 2.4 }, { art: "saeulen", w: 2.2 },
      { art: "wandel", w: 2.6 }, { art: "herde", w: 1.5 }, { art: "damen", w: 1.5 }, { art: "gasse", w: 1.6 },
    ];
    function planFuer(W, n, zahl) {
      if (n < PLAN.length) return PLAN[n];
      const k = n - PLAN.length;
      const q = rampe(k, 0, 18);
      const mehr = (a, b) => Math.round(a + (b - a) * q);
      const phase = (k + 3) % TOR_ALLE;   // erstes Tor nach drei Abschnitten
      if (phase === 0 && k > 0) return { art: "tor", l: 6, f: "", eng: 1 };
      if (phase === KOENIG_NACH && k > 2) return { art: "koenig", l: 10, f: `k${["tlb", "dsb", "tsl", "dlb"][Math.floor(zahl() * 4)]}${q > 0.5 ? "s" : ""}`, zug: q > 0.6 ? 1 : 0 };
      const vorher = W.ab[n - 1]?.art;
      const wahl = POOL.filter((x) => x.art !== vorher);
      let z = zahl() * wahl.reduce((s, x) => s + x.w, 0);
      const art = (wahl.find((x) => (z -= x.w) < 0) || wahl[0]).art;
      const aus = (liste, m) => { let s = ""; for (let i = 0; i < m; i += 1) s += liste[Math.floor(zahl() * liste.length)]; return s; };
      if (art === "wache") return { art, l: 8, f: `${aus("dttl", 2)}${aus("slb", mehr(3, 5))}`, zug: q > 0.4 ? 1 : 0 };
      if (art === "luecken") return { art, l: 8, f: `${aus("tld", 2)}${aus("slb", mehr(2, 4))}`, loch: mehr(12, 17), zug: q > 0.7 ? 1 : 0 };
      if (art === "saeulen") return { art, l: 8, f: `d${aus("dtl", mehr(2, 3))}${aus("sb", mehr(1, 3))}`, saeule: mehr(6, 8) };
      if (art === "wandel") return { art, l: 8, f: `${aus("ttld", mehr(2, 3))}${aus("sb", mehr(2, 3))}`, zug: mehr(2, 3) };
      if (art === "herde") return { art, l: 8, f: `ssss${aus("sb", mehr(1, 3))}` };
      if (art === "damen") return { art, l: 8, f: `dd${aus("tsb", mehr(1, 3))}`, zug: q > 0.5 ? 1 : 0 };
      return { art: "gasse", l: 8, f: `${aus("tl", 1)}${aus("lsb", mehr(1, 3))}`, eng: 2 };
    }

    // -------------------------------------------------------------------------
    // Die Welt
    // -------------------------------------------------------------------------
    // reihen[r]: feld (Loch, Feld, Säule je Spalte), fig (wer gerade dort
    // steht), plan (was dort hingehört, auch wenn es schon geschlagen ist).
    const VOR = 6;              // so viele Reihen liegen hinter dem Start
    function neueWelt(zahl) {
      const W = { reihen: new Map(), figuren: [], ab: [], weg: [{ c: 3, r: 0 }], wegBis: 0, zahl, saaten: [], gebaut: 0 };
      for (let r = -VOR; r < 0; r += 1) reiheNeu(W, r);
      abschnittBauen(W);
      return W;
    }
    function reiheNeu(W, r) {
      const R = { feld: new Uint8Array(N).fill(FELD), fig: new Array(N).fill(null), plan: new Uint8Array(N), weg: new Uint8Array(N), s: -1 };
      W.reihen.set(r, R);
      return R;
    }
    const feldAt = (W, c, r) => (c < 0 || c >= N ? LOCH : W.reihen.get(r)?.feld[c] ?? LOCH);

    // Der Rahmen des Abschnitts n: Reihen, Engstelle und der Weg hindurch –
    // einen Abschnitt im Voraus, damit die Figuren davor ihn frei lassen.
    function rahmen(W, n) {
      while (W.ab.length <= n) {
        const i = W.ab.length;
        const saat = Math.floor(W.zahl() * 4294967296) >>> 0;
        const zahl = wuerfel(saat);
        const P = planFuer(W, i, zahl);
        const r0 = W.wegBis;
        const A = { ...P, i, r0, r1: r0 + P.l, zahl, tore: W.ab.filter((a) => a.art === "tor").length };
        for (let r = r0; r < A.r1; r += 1) {
          const R = reiheNeu(W, r);
          R.s = i;
          if (A.eng === 1 && r >= r0 + 1 && r < A.r1 - 1) { R.feld[0] = R.feld[1] = R.feld[5] = R.feld[6] = LOCH; }
          if (A.eng === 2) { R.feld[0] = LOCH; R.feld[6] = LOCH; if (((r - r0) >> 1) % 2 === (saat & 1)) R.feld[1] = LOCH; else R.feld[5] = LOCH; }
        }
        W.ab.push(A);
        W.wegBis = A.r1;
        wegBauen(W, A);
      }
    }

    // Der Weg: Rösselsprung um Rösselsprung über Felder, die keine der schon
    // stehenden Figuren bedroht (auch nicht durch andere Figuren hindurch).
    function wegBauen(W, A) {
      const { zahl } = A;
      let schritte = 0;
      const suche = (c, r) => {
        if (r >= A.r1 - 2 && (r >= A.r1 - 1 || zahl() < 0.6)) return [];
        schritte += 1;
        if (schritte > 400) return null;
        const zuege = [];
        for (let k = 0; k < 4; k += 1) {
          const [dc, dr] = SPRUENGE[k];
          const nc = c + dc, nr = r + dr;
          if (nr >= A.r1 || feldAt(W, nc, nr) !== FELD || W.reihen.get(nr).plan[nc]) continue;
          if (durchBedroht(W, nc, nr)) continue;
          // Zur Mitte hin lieber, und zwei Reihen lieber als eine.
          zuege.push({ nc, nr, g: zahl() + (dr === 2 ? 0.22 : 0) - Math.abs(nc - 3) * 0.05 });
        }
        zuege.sort((a, b) => b.g - a.g);
        for (const z of zuege) {
          const rest = suche(z.nc, z.nr);
          if (rest) return [{ c: z.nc, r: z.nr }, ...rest];
        }
        return null;
      };
      const p = W.weg[W.weg.length - 1];
      const weg = suche(p.c, p.r) || [];
      A.w0 = W.weg.length;
      for (const q of weg) { W.weg.push(q); W.reihen.get(q.r).weg[q.c] = 1; }
      A.w1 = W.weg.length;
      if (!W.reihen.get(0).weg[3]) W.reihen.get(0).weg[3] = 1;
    }

    // Was eine Figur von (c, r) aus bedroht – durch andere Figuren hindurch,
    // aber nicht über Löcher und Säulen. So bleibt der Weg frei, wen auch
    // immer man unterwegs schlägt.
    function strahlen(W, art, c, r, cb) {
      if (art === "b") { cb(c - 1, r - 1); cb(c + 1, r - 1); return; }
      if (art === "s") { for (const [dc, dr] of SPRUENGE) cb(c + dc, r + dr); return; }
      const von = art === "l" ? 4 : 0, bis = art === "t" ? 4 : 8;
      const weit = art === "k" ? 1 : K.REICH;
      for (let k = von; k < bis; k += 1) {
        const [dc, dr] = STRAHL[k];
        for (let i = 1; i <= weit; i += 1) {
          const x = c + dc * i, y = r + dr * i;
          if (feldAt(W, x, y) !== FELD) break;
          if (cb(x, y) === false) break;
        }
      }
    }
    function durchBedroht(W, c, r) {
      let ja = false;
      for (let i = W.figuren.length - 1; i >= 0 && !ja; i -= 1) {
        const f = W.figuren[i];
        if (f.r0 < r - K.REICH - 12) break;
        strahlen(W, f.art, f.c0, f.r0, (x, y) => { if (x === c && y === r) ja = true; });
        if (f.zieht && !ja) strahlen(W, f.art, f.c1, f.r1, (x, y) => { if (x === c && y === r) ja = true; });
      }
      return ja;
    }
    const trifftWeg = (W, art, c, r) => {
      let ja = false;
      strahlen(W, art, c, r, (x, y) => { if (W.reihen.get(y)?.weg[x]) ja = true; });
      return ja;
    };

    // Ein Abschnitt fertig: Löcher und Säulen, dann die Figuren – mehrere
    // Aufstellungen, die beste gilt.
    function abschnittBauen(W) {
      const n = W.gebaut;
      rahmen(W, n + 1);
      const A = W.ab[n];
      const { zahl } = A;
      const q = rampe(A.r0, 0, 260);
      const frei = (c, r) => {
        const R = W.reihen.get(r);
        return R && R.feld[c] === FELD && !R.weg[c] && !R.plan[c];
      };
      const streue = (anzahl, art) => {
        for (let i = 0, versuch = 0; i < anzahl && versuch < 200; versuch += 1) {
          const c = Math.floor(zahl() * N), r = A.r0 + Math.floor(zahl() * A.l);
          if (!frei(c, r)) continue;
          W.reihen.get(r).feld[c] = art;
          i += 1;
        }
      };
      if (A.loch) streue(A.loch, LOCH);
      if (A.saeule) streue(A.saeule, SAEULE);
      if (A.f) {
        let best = null;
        const runden = 9;
        for (let v = 0; v < runden; v += 1) {
          const satz = aufstellen(W, A, zahl, frei);
          const g = bewerten(W, A, satz, q);
          if (!best || g > best.g) best = { g, satz };
          raeumen(W, satz);
        }
        for (const f of best.satz) stellen(W, f);
        A.guete = best.g;
      }
      W.gebaut += 1;
    }
    // Belegt ist ihr Feld, bei einer ziehenden die ganze Bahn.
    function bahn(W, f, um) {
      const weit = Math.max(Math.abs(f.c1 - f.c0), Math.abs(f.r1 - f.r0));
      const dc = Math.sign(f.c1 - f.c0), dr = Math.sign(f.r1 - f.r0);
      for (let i = 0; i <= weit; i += 1) W.reihen.get(f.r0 + dr * i).plan[f.c0 + dc * i] += um;
    }
    function stellen(W, f) {
      W.reihen.get(f.r0).fig[f.c0] = f;
      bahn(W, f, 1);
      f.id = W.figuren.length;
      W.figuren.push(f);
    }
    function raeumen(W, satz) {
      for (let i = satz.length - 1; i >= 0; i -= 1) {
        const f = satz[i];
        W.reihen.get(f.r0).fig[f.c0] = null;
        bahn(W, f, -1);
        W.figuren.pop();
      }
    }

    // Die Felder neben dem Weg, auf die man von ihm aus vorwärts springen
    // könnte: Sie sollen Entscheidungen sein.
    function nebenWeg(W, A) {
      const M = new Map();
      for (let i = Math.max(0, A.w0 - 2); i < A.w1; i += 1) {
        const p = W.weg[i];
        for (let k = 0; k < 4; k += 1) {
          const c = p.c + SPRUENGE[k][0], r = p.r + SPRUENGE[k][1];
          if (feldAt(W, c, r) !== FELD || W.reihen.get(r).weg[c]) continue;
          M.set(r * 8 + c, (M.get(r * 8 + c) || 0) + 1);
        }
      }
      return M;
    }

    function aufstellen(W, A, zahl, frei) {
      const satz = [];
      const neben = nebenWeg(W, A);
      const gedeckt = new Set();
      let zuege = A.zug || 0;
      const gemischt = [...A.f];
      for (const art of gemischt) {
        let best = null;
        const proben = art === "k" ? 26 : 16;
        const zieht = zuege > 0 && "tld".includes(art);
        for (let v = 0; v < proben; v += 1) {
          const c = Math.floor(zahl() * N);
          // Bauern und Springer eher tief im Abschnitt, die Weitreichenden oben.
          const r = A.r0 + 1 + Math.floor(zahl() * (A.l - 1));
          if (!frei(c, r) || (art === "b" && r < 5)) continue;
          if (trifftWeg(W, art, c, r)) continue;
          let ziel = null;
          if (zieht) {
            ziel = zugZiel(W, A, art, c, r, zahl, frei);
            if (!ziel) continue;
          }
          let g = zahl() * 0.8;
          const zaehle = (x, y) => {
            const w = neben.get(y * 8 + x);
            if (w && !gedeckt.has(y * 8 + x)) g += w;
          };
          strahlen(W, art, c, r, zaehle);
          if (ziel) strahlen(W, art, ziel.c, ziel.r, zaehle);
          // Vom Weg aus zu schlagen? Das ist die Verlockung.
          if (neben.has(r * 8 + c)) g += art === "k" ? -2.5 : 1.1;
          if (art === "k") g += koenigsPlatz(W, c, r) * 1.2;
          // Nicht alles auf einem Haufen.
          for (const f of satz) if (Math.abs(f.c0 - c) + Math.abs(f.r0 - r) < 2) g -= 0.7;
          if (!best || g > best.g) best = { g, c, r, ziel };
        }
        if (!best) continue;
        const f = {
          art, c: best.c, r: best.r, c0: best.c, r0: best.r, c1: best.ziel ? best.ziel.c : best.c, r1: best.ziel ? best.ziel.r : best.r,
          zieht: Boolean(best.ziel), T: 0, off: 0, s: A.i, neu: Boolean(A.neu && (A.neu === art || (A.neu === "zug" && best.ziel))),
          weg: false, seit: -1e9, auf: -1,
        };
        if (f.zieht) {
          f.T = Math.round((A.neu === "zug" ? 2700 : 2400 - 1000 * rampe(A.r0, 90, 400)) / 33) * 33;
          f.off = Math.floor(zahl() * f.T);
          zuege -= 1;
        }
        stellen(W, f);
        satz.push(f);
        strahlen(W, art, f.c0, f.r0, (x, y) => { gedeckt.add(y * 8 + x); });
        if (f.zieht) strahlen(W, art, f.c1, f.r1, (x, y) => { gedeckt.add(y * 8 + x); });
      }
      return satz;
    }
    // Wohin eine ziehende Figur geht: zwei bis vier Felder auf ihrer Linie.
    function zugZiel(W, A, art, c, r, zahl, frei) {
      const von = art === "l" ? 4 : 0, bis = art === "t" ? 4 : 8;
      for (let v = 0; v < 6; v += 1) {
        const [dc, dr] = STRAHL[von + Math.floor(zahl() * (bis - von))];
        const weit = 2 + Math.floor(zahl() * 3);
        let gut = true;
        for (let i = 1; i <= weit && gut; i += 1) {
          const x = c + dc * i, y = r + dr * i;
          if (y < A.r0 || y >= A.r1 || x < 0 || x >= N || !frei(x, y)) gut = false;
        }
        if (!gut) continue;
        const ziel = { c: c + dc * weit, r: r + dr * weit };
        if (!trifftWeg(W, art, ziel.c, ziel.r)) return ziel;
      }
      return null;
    }
    // Wie viele Felder es gibt, von denen aus der König zu schlagen wäre.
    function koenigsPlatz(W, c, r) {
      let n = 0;
      for (const [dc, dr] of SPRUENGE) if (feldAt(W, c + dc, r + dr) === FELD) n += 1;
      return rampe(n, 2, 7);
    }

    // Statisch bedroht: mit allen Figuren am Platz, ziehende an beiden Enden.
    function festBedroht(W, c, r, ohne) {
      const da = (x, y) => { const R = W.reihen.get(y); return R ? R.fig[x] : null; };
      for (let k = 0; k < 8; k += 1) {
        const [dc, dr] = STRAHL[k];
        for (let i = 1; i <= K.REICH; i += 1) {
          const x = c + dc * i, y = r + dr * i;
          if (feldAt(W, x, y) !== FELD) break;
          const f = da(x, y);
          if (!f || f === ohne) continue;
          if (greift(f.art, k, i)) return true;
          break;
        }
      }
      for (const [dc, dr] of SPRUENGE) if (da(c + dc, r + dr)?.art === "s" && da(c + dc, r + dr) !== ohne) return true;
      for (let i = W.figuren.length - 1; i >= 0; i -= 1) {
        const f = W.figuren[i];
        if (f.r0 < r - 16) break;
        if (!f.zieht || f === ohne) continue;
        let ja = false;
        strahlen(W, f.art, f.c1, f.r1, (x, y) => { if (x === c && y === r) ja = true; });
        if (ja) return true;
      }
      return false;
    }
    // Ob eine Figur in Richtung k auf i Felder Abstand schlägt (k zeigt vom
    // bedrohten Feld zur Figur hin).
    function greift(art, k, i) {
      if (art === "d") return true;
      if (art === "t") return k < 4;
      if (art === "l") return k >= 4;
      if (art === "k") return i === 1;
      if (art === "b") return i === 1 && (k === 4 || k === 5);
      return false;
    }

    /*
     * Wie gut eine Aufstellung ist. Vom Weg aus erreichbar ist alles, was
     * unbedroht ist (auch eine ungedeckte Figur: Die schlägt man). Von jedem
     * dieser Felder muss es weitergehen – höchstens drei Sprünge zurück auf
     * den Weg –, sonst wäre es eine Falle ohne Ausweg.
     */
    function bewerten(W, A, satz, q) {
      const r0 = A.r0 - 2, r1 = A.r1 + 1;
      const n = (r1 - r0 + 1) * N;
      const sicher = new Uint8Array(n);
      const id = (c, r) => (r - r0) * N + c;
      const drin = (c, r) => c >= 0 && c < N && r >= r0 && r <= r1;
      for (let r = r0; r <= r1; r += 1) {
        for (let c = 0; c < N; c += 1) {
          if (feldAt(W, c, r) !== FELD) continue;
          const f = W.reihen.get(r).fig[c];
          if (f?.art === "k" || !festBedroht(W, c, r, f)) sicher[id(c, r)] = 1;
        }
      }
      // Zurück auf den Weg: von hinten her.
      const heim = new Int8Array(n).fill(-1);
      const reihe = [];
      for (let i = Math.max(0, A.w0 - 1); i < W.weg.length; i += 1) {
        const p = W.weg[i];
        if (drin(p.c, p.r)) { heim[id(p.c, p.r)] = 0; reihe.push(p.c, p.r); }
      }
      for (let k = 0; k < reihe.length; k += 2) {
        const c = reihe[k], r = reihe[k + 1];
        for (const [dc, dr] of SPRUENGE) {
          const x = c - dc, y = r - dr;
          if (!drin(x, y) || !sicher[id(x, y)] || heim[id(x, y)] >= 0) continue;
          // Zurück geht es höchstens eine Reihe unter das Feld.
          if (dr < -1 && q > 0.2) continue;
          heim[id(x, y)] = heim[id(c, r)] + 1;
          reihe.push(x, y);
        }
      }
      let g = 0;
      let alle = 0, bedroht = 0, sack = 0, beute = 0, koenigNah = 0;
      for (let i = Math.max(0, A.w0 - 1); i < A.w1; i += 1) {
        const p = W.weg[i];
        for (let k = 0; k < 4; k += 1) {
          const c = p.c + SPRUENGE[k][0], r = p.r + SPRUENGE[k][1];
          if (!drin(c, r) || feldAt(W, c, r) !== FELD || W.reihen.get(r).weg[c]) continue;
          alle += 1;
          if (!sicher[id(c, r)]) { bedroht += 1; continue; }
          const h = heim[id(c, r)];
          if (h < 0 || h > 3) sack += 1;
          const f = W.reihen.get(r).fig[c];
          if (f) beute += WERT[f.art] > 5 ? 2 : 1;
          for (const [dc, dr] of SPRUENGE) {
            const x = c + dc, y = r + dr;
            if (!drin(x, y) || feldAt(W, x, y) !== FELD || !sicher[id(x, y)]) continue;
            const b = W.reihen.get(y).fig[x];
            if (b?.art === "k") koenigNah += 1;
            else if (b) beute += 0.4;
          }
        }
      }
      const soll = 0.3 + 0.38 * q;
      const ist = alle ? bedroht / alle : 0;
      g -= Math.abs(ist - soll) * 9;
      g -= sack * (q < 0.25 ? 6 : 3.5);
      g += Math.min(beute, 3) * 1.1;
      g += satz.length * 0.4;
      if (A.f.includes("k")) g += koenigNah > 0 ? 6 : -8;
      if (A.f.includes("k") && !satz.some((f) => f.art === "k")) g -= 50;
      return g;
    }

    function weltBis(W, r) {
      while (W.gebaut === 0 || W.ab[W.gebaut - 1].r1 <= r) abschnittBauen(W);
    }

    // -------------------------------------------------------------------------
    // Ein Lauf
    // -------------------------------------------------------------------------
    const VORAUS = 24;
    function neuerLauf(W) {
      weltBis(W, VORAUS);
      return {
        W, tick: 0, ms: 0,
        c: 3, r: 0,               // wo er steht (oder woher er kommt)
        zug: null,                // { c0, r0, c, r, t0 }
        boden: 0,                 // seit wann er steht (Schritt)
        schlange: [],
        kante: K.KANTE0,          // Reihen darunter sind weg
        gebrochen: -VOR - 1,
        hoch: 0, punkte: 0, beute: 0, geschlagen: { b: 0, s: 0, l: 0, t: 0, d: 0, k: 0 },
        spruenge: 0,
        ab: 0,                    // ab dieser Figur kommen noch lebende
        aus: false, grund: "", taeter: null, amBoden: null,
        ereignis: [],
      };
    }

    const tempo = (hoch) => K.V0 + ((K.V1 - K.V0) * hoch) / (hoch + K.V_H);
    const da = (S, c, r) => (r < S.kante ? LOCH : feldAt(S.W, c, r));
    const figurBei = (S, c, r) => {
      const R = r < S.kante ? null : S.W.reihen.get(r);
      return (R && R.fig[c]) || null;
    };
    const wach = (S, f) => !f.zieht || S.ms - f.seit >= K.GLEIT;

    // Wer das Feld (c, r) bedroht – null, wenn niemand. Die Figur, die selbst
    // dort steht (ohne), zählt nicht.
    function bedroher(S, c, r, ohne = null) {
      for (let k = 0; k < 8; k += 1) {
        const dc = STRAHL[k][0], dr = STRAHL[k][1];
        for (let i = 1; i <= K.REICH; i += 1) {
          const x = c + dc * i, y = r + dr * i;
          if (da(S, x, y) !== FELD) break;
          const f = figurBei(S, x, y);
          if (!f) continue;
          if (f !== ohne && greift(f.art, k, i) && wach(S, f)) return f;
          break;
        }
      }
      for (let k = 0; k < 8; k += 1) {
        const f = figurBei(S, c + SPRUENGE[k][0], r + SPRUENGE[k][1]);
        if (f && f !== ohne && f.art === "s") return f;
      }
      return null;
    }
    // Umgekehrt: alle Felder, die eine Figur jetzt bedroht.
    function bedrohteFelder(S, f, cb) {
      if (f.weg || !wach(S, f)) return;
      if (f.art === "b") { for (const dc of [-1, 1]) if (da(S, f.c + dc, f.r - 1) === FELD) cb(f.c + dc, f.r - 1, 1); return; }
      if (f.art === "s") { for (const [dc, dr] of SPRUENGE) if (da(S, f.c + dc, f.r + dr) === FELD) cb(f.c + dc, f.r + dr, 2); return; }
      const von = f.art === "l" ? 4 : 0, bis = f.art === "t" ? 4 : 8;
      const weit = f.art === "k" ? 1 : K.REICH;
      for (let k = von; k < bis; k += 1) {
        for (let i = 1; i <= weit; i += 1) {
          const x = f.c + STRAHL[k][0] * i, y = f.r + STRAHL[k][1] * i;
          if (da(S, x, y) !== FELD) break;
          cb(x, y, i);
          if (figurBei(S, x, y)) break;
        }
      }
    }

    // Eine ziehende Figur kurz vor dem Zug (die letzten ANKUENDIGEN ms): wie
    // weit sie ist (0…1), und was sie von dort aus bedrohen wird.
    function gleichZieht(S, f) {
      if (!f.zieht || f.weg) return 0;
      const rest = f.T - ((S.ms + f.off) % f.T);
      return klemm(1 - rest / K.ANKUENDIGEN, 0, 1);
    }
    function bedrohtGleich(S, f, cb) {
      const heim = f.c === f.c0 && f.r === f.r0;
      const c0 = heim ? f.c1 : f.c0, r0 = heim ? f.r1 : f.r0;
      const von = f.art === "l" ? 4 : 0, bis = f.art === "t" ? 4 : 8;
      for (let k = von; k < bis; k += 1) {
        for (let i = 1; i <= K.REICH; i += 1) {
          const x = c0 + STRAHL[k][0] * i, y = r0 + STRAHL[k][1] * i;
          if (da(S, x, y) !== FELD) break;
          cb(x, y, i);
          const g = figurBei(S, x, y);
          if (g && g !== f) break;
        }
      }
    }

    // Wo der nächste Sprung beginnt: am Ende der Schlange.
    function absprung(S) {
      let c = S.zug ? S.zug.c : S.c, r = S.zug ? S.zug.r : S.r;
      for (const k of S.schlange) { c += SPRUENGE[k][0]; r += SPRUENGE[k][1]; }
      return { c, r };
    }
    // Die Felder, auf die er von dort springen kann (auch die bedrohten).
    function sprungziele(S) {
      const p = absprung(S);
      const raus = [];
      for (let k = 0; k < 8; k += 1) {
        const c = p.c + SPRUENGE[k][0], r = p.r + SPRUENGE[k][1];
        if (da(S, c, r) === FELD) raus.push({ k, c, r });
      }
      return raus;
    }
    function eingabe(S, k) {
      if (S.aus || S.schlange.length >= K.SCHLANGE || !(k >= 0 && k < 8)) return false;
      const p = absprung(S);
      if (da(S, p.c + SPRUENGE[k][0], p.r + SPRUENGE[k][1]) !== FELD) return false;
      S.schlange.push(k);
      return true;
    }

    function ende(S, grund, taeter = null) {
      S.aus = true;
      S.grund = grund;
      S.taeter = taeter;
      S.ereignis.push({ art: "aus", grund, taeter });
    }
    function entfernen(S, f) {
      f.weg = true;
      const R = S.W.reihen.get(f.r);
      if (R.fig[f.c] === f) R.fig[f.c] = null;
    }
    function werten(S) {
      S.punkte = S.hoch + S.beute;
    }
    function schlagen(S, f) {
      entfernen(S, f);
      S.geschlagen[f.art] += 1;
      S.beute += WERT[f.art];
      S.ereignis.push({ art: "schlaegt", f, wert: WERT[f.art] });
      if (f.art !== "k") return;
      // Schachmatt: Mit dem König fällt sein ganzes Heer.
      const mit = [];
      for (let i = S.ab; i < S.W.figuren.length; i += 1) {
        const g = S.W.figuren[i];
        if (!g.weg && g.r <= f.r + K.MATT_WEIT && g.r >= S.kante) mit.push(g);
      }
      for (const g of mit) entfernen(S, g);
      S.ereignis.push({ art: "matt", f, mit });
    }

    function landen(S) {
      const z = S.zug;
      S.zug = null;
      S.c = z.c;
      S.r = z.r;
      S.boden = S.tick;
      if (da(S, S.c, S.r) !== FELD) { ende(S, "kante"); return; }
      const f = figurBei(S, S.c, S.r);
      const t = f?.art === "k" ? null : bedroher(S, S.c, S.r, f);
      S.ereignis.push({ art: "landet", c: S.c, r: S.r, f });
      if (t) { S.amBoden = f; ende(S, f ? "gedeckt" : "bedroht", t); return; }
      if (f) schlagen(S, f);
      if (S.r > S.hoch) {
        S.hoch = S.r;
        weltBis(S.W, S.hoch + VORAUS);
        S.ereignis.push({ art: "reihe", r: S.r });
      }
      werten(S);
    }

    // Die Figuren, die im festen Takt hin und her ziehen.
    function ziehen(S) {
      const F = S.W.figuren;
      while (S.ab < F.length && (F[S.ab].weg || F[S.ab].r0 < S.kante - 4)) S.ab += 1;
      for (let i = S.ab; i < F.length; i += 1) {
        const f = F[i];
        if (!f.zieht || f.weg) continue;
        const drueben = Math.floor((S.ms + f.off) / f.T) % 2 === 1;
        const c = drueben ? f.c1 : f.c0, r = drueben ? f.r1 : f.r0;
        if (f.c === c && f.r === r) continue;
        const R = S.W.reihen.get(f.r);
        if (R.fig[f.c] === f) R.fig[f.c] = null;
        f.vc = f.c; f.vr = f.r;
        f.c = c; f.r = r;
        // Wo das Brett schon fehlt, stürzt sie ab.
        if (r < S.kante) { f.weg = true; f.faellt = true; S.ereignis.push({ art: "stuerzt", f }); continue; }
        S.W.reihen.get(r).fig[c] = f;
        f.seit = S.tick <= 1 ? -1e9 : S.ms;
        S.ereignis.push({ art: "zieht", f });
      }
    }

    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      ziehen(S);
      if (S.zug) {
        if (S.tick - S.zug.t0 >= K.SPRUNG) { landen(S); if (S.aus) return; }
      }
      if (!S.zug && S.schlange.length && S.tick - S.boden >= K.BODEN) {
        const k = S.schlange.shift();
        const c = S.c + SPRUENGE[k][0], r = S.r + SPRUENGE[k][1];
        if (da(S, c, r) === FELD) {
          S.zug = { k, c0: S.c, r0: S.r, c, r, t0: S.tick };
          S.spruenge += 1;
          S.ereignis.push({ art: "springt", k });
        } else S.schlange.length = 0;
      }
      // Die Kante.
      S.kante = Math.max(S.kante + tempo(S.hoch) * DT, S.hoch - K.FERN);
      while (S.gebrochen < Math.ceil(S.kante) - 1) {
        S.gebrochen += 1;
        S.ereignis.push({ art: "bricht", r: S.gebrochen });
        const R = S.W.reihen.get(S.gebrochen);
        if (R) for (let c = 0; c < N; c += 1) if (R.fig[c]) { R.fig[c].weg = true; R.fig[c].faellt = true; R.fig[c] = null; }
      }
      if (S.zug) return;
      if (S.r < S.kante) { ende(S, "kante"); return; }
      // Eine Figur ist gezogen, oder eine Linie ging auf: Steht er jetzt drin?
      const t = bedroher(S, S.c, S.r);
      if (t) ende(S, "bedroht", t);
    }

    // Wo er gerade ist (0…1 im Sprung).
    const flug = (S) => (S.zug ? klemm((S.tick - S.zug.t0) / K.SPRUNG, 0, 1) : 0);

    /*
     * Wie stark die Felder einer Figur getönt sind (0…1), wenn der Springer
     * bei Reihe S.hoch ist: am Anfang immer, nach dem ersten Tor schwach und
     * beim Auftritt kurz stark, nach dem zweiten nur noch beim Auftritt – und
     * der wird kürzer. Was neu ist, bleibt in seinem Abschnitt getönt, und wer
     * zieht, immer. Im Sturm zeigen die Blitze alles (blitz).
     */
    const SICHT = 8;
    function hilfe(S, f) {
      if (f.neu || f.zieht || f.r0 < K.SCHWACH_AB) return 1;
      if (f.auf < 0) return 0;
      const lang = 1500 - 900 * rampe(f.r0, K.OHNE_AB, 260);
      const seit = S.ms - f.auf;
      const auftritt = seit < lang ? 1 : klemm(1 - (seit - lang) / 350, 0, 1);
      const grund = f.r0 < K.OHNE_AB ? 0.34 : 0;
      return Math.max(auftritt, grund, blitz(S));
    }
    const BLITZ_ALLE = 4180, BLITZ_LANG = 520;
    const imSturm = (S) => S.hoch >= K.SCHWACH_AB && S.hoch < K.OHNE_AB;
    function blitz(S) {
      if (!imSturm(S)) return 0;
      const t = S.ms % BLITZ_ALLE;
      return t < BLITZ_LANG ? 1 - Math.max(0, (t - BLITZ_LANG * 0.5) / (BLITZ_LANG * 0.5)) : 0;
    }
    // Wer jetzt ins Blickfeld kommt, tritt auf.
    function auftritte(S) {
      for (let i = S.ab; i < S.W.figuren.length; i += 1) {
        const f = S.W.figuren[i];
        if (f.r0 > S.hoch + SICHT + 1) break;
        if (f.auf < 0 && f.r0 <= S.hoch + SICHT) { f.auf = S.ms; S.ereignis.push({ art: "auftritt", f }); }
      }
    }

    // Ob ein Feld als Landeplatz taugt: da, und von niemandem bedroht.
    function sicher(S, c, r) {
      if (da(S, c, r) !== FELD) return false;
      const f = figurBei(S, c, r);
      return f?.art === "k" || !bedroher(S, c, r, f);
    }

    return {
      K, N, LOCH, FELD, SAEULE, SPRUENGE, STRAHL, WERT, PLAN, SICHT, neueWelt, weltBis, neuerLauf, schritt, eingabe, absprung,
      sprungziele, bedroher, bedrohteFelder, gleichZieht, bedrohtGleich, figurBei, feldAt, da, sicher, tempo, flug, hilfe, blitz, imSturm, auftritte, wach, wuerfel, rampe,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;

  /*
   * Der eingebaute Pilot (Vorführung, Prüfskripte): Er schaut fünf Sprünge
   * voraus über Felder, die niemand bedroht – ziehende Figuren an beiden Enden
   * ihrer Bahn –, bleibt gern nah am gebauten Weg und nimmt mit, was
   * daneben steht.
   */
  function pilotBauen(kern) {
    const { SPRUENGE, WERT } = kern;
    function wahl(S, tiefe = 5) {
      const p = kern.absprung(S);
      const gut = new Map();
      const zieher = [];
      for (let i = S.ab; i < S.W.figuren.length; i += 1) {
        const f = S.W.figuren[i];
        if (f.r0 > p.r + 22) break;
        if (f.zieht && !f.weg) zieher.push(f);
      }
      const trifft = (f, x, y, c, r) => {
        const dc = c - x, dr = r - y, m = Math.max(Math.abs(dc), Math.abs(dr));
        if (!m || m > K.REICH) return false;
        const gerade = dc === 0 || dr === 0, schraeg = Math.abs(dc) === Math.abs(dr);
        if (!((gerade && f.art !== "l") || (schraeg && f.art !== "t"))) return false;
        // Löcher und Säulen verstellen die Linie immer.
        for (let i = 1; i < m; i += 1) if (kern.da(S, x + Math.sign(dc) * i, y + Math.sign(dr) * i) !== kern.FELD) return false;
        return true;
      };
      const taugt = (c, r) => {
        const id = r * 8 + c;
        if (!gut.has(id)) {
          let w = kern.sicher(S, c, r) ? 1 : 0;
          if (w && !S.W.reihen.get(r).weg[c]) for (const f of zieher) if (f !== kern.figurBei(S, c, r) && (trifft(f, f.c0, f.r0, c, r) || trifft(f, f.c1, f.r1, c, r))) { w = 0; break; }
          gut.set(id, w);
        }
        return gut.get(id);
      };
      // Von welchen Feldern es zurück auf den Weg geht, und in wie vielen
      // Sprüngen – von den Feldern des Wegs her gerechnet.
      const heim = new Map();
      const offen = [];
      for (let r = Math.ceil(S.kante) + 1; r < p.r + 16; r += 1) for (let c = 0; c < kern.N; c += 1) if (S.W.reihen.get(r)?.weg[c]) { heim.set(r * 8 + c, 0); offen.push(c, r); }
      for (let i = 0; i < offen.length; i += 2) {
        const d = heim.get(offen[i + 1] * 8 + offen[i]);
        for (const [dc, dr] of SPRUENGE) {
          const c = offen[i] - dc, r = offen[i + 1] - dr;
          if (r < S.kante + 1 || r > p.r + 16 || heim.has(r * 8 + c) || !taugt(c, r)) continue;
          heim.set(r * 8 + c, d + 1);
          offen.push(c, r);
        }
      }
      const amWeg = (c, r) => { const d = heim.get(r * 8 + c); return d === undefined ? -5 : 0.9 - 0.5 * d; };
      const wert = (c, r, t) => {
        let best = -4;
        for (let k = 0; k < 6; k += 1) {
          const x = c + SPRUENGE[k][0], y = r + SPRUENGE[k][1];
          if (y < S.kante + 2 || !taugt(x, y)) continue;
          const f = kern.figurBei(S, x, y);
          let w = SPRUENGE[k][1] + (f ? WERT[f.art] * 0.5 : 0) + amWeg(x, y);
          if (t > 1) w += 0.9 * wert(x, y, t - 1);
          if (w > best) best = w;
        }
        return best;
      };
      let bk = -1, bw = -1e9;
      for (let k = 0; k < 8; k += 1) {
        const x = p.c + SPRUENGE[k][0], y = p.r + SPRUENGE[k][1];
        if (kern.da(S, x, y) !== kern.FELD || !taugt(x, y)) continue;
        const f = kern.figurBei(S, x, y);
        const w = SPRUENGE[k][1] + (f ? WERT[f.art] * 0.5 : 0) + 0.9 * wert(x, y, tiefe - 1) + amWeg(x, y) - (y < S.kante + 1.5 ? 6 : 0);
        if (w > bw) { bw = w; bk = k; }
      }
      return bk;
    }
    // denk: so lange (ms) überlegt er zwischen zwei Tipps.
    const pilotNeu = ({ denk = 330 } = {}) => ({ denk, naechst: 500 });
    function pilotTipp(P, S) {
      if (S.ms < P.naechst || S.schlange.length) return -1;
      const k = wahl(S);
      P.naechst = S.ms + (k < 0 ? 66 : P.denk);
      return k;
    }
    return { wahl, pilotNeu, pilotTipp };
  }
  const pilot = pilotBauen(kern);

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;
  // Eine feste Zahl zwischen 0 und 1 zu einer Zahl – nur fürs Bild.
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const TOP_COUNT = 5;
  const TOD_MS = 1150;            // so lange sieht man das Ende, bevor die Tafel kommt
  const TREFFER = 0.24;           // so lange (s) braucht die Figur, die ihn schlägt
  const PROBE = K.TAKT_MS * K.EIN; // alle 33 ms eine Probe
  const ENDE = 64;                // in c: Hier war Schluss
  // Die Ansagen: Was neu kommt, steht kurz oben – für Neue mit der Regel dazu.
  const ANSAGEN = {
    1: ["Bauern: +1", "Bauern schlagen schräg nach vorn. Spring auf sie drauf: +1"],
    2: ["Läufer: +3", "Der Läufer trifft schräg, so weit frei ist"],
    3: ["Turm: +5", "Der Turm trifft gerade, so weit frei ist"],
    5: ["Das Tor – dahinter glüht es schwächer", "Das Tor – dahinter glühen die bedrohten Felder nur noch schwach"],
    6: ["Springer: +3", "Feindliche Springer treffen wie du"],
    7: ["Lücken im Brett", "Lücken im Brett – sie verstellen auch die Linien"],
    8: ["Dame: +9", "Die Dame trifft gerade und schräg"],
    9: ["König: +20", "Schlag den König: +20, und sein Heer zerfällt"],
    10: ["Säulen", "Säulen verstellen die Linien – auch dir den Platz"],
    11: ["Ab hier ohne Hilfe", "Ab hier ohne Hilfe: Lies die Linien selbst"],
    12: ["Ziehende Figuren", "Sie zieht hin und her – die Pfeile am Boden füllen sich"],
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.roesselsprung", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",              // woran es endete
    nachzug: false,         // … weil eine Figur zog, während er stand
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    halt: 0,                // so lange (s) steht die Zeit noch still (ein Treffer)
    wartend: [],            // Tipps, die der nächste Schritt nimmt
    tipp: 0,                // der Tipp der laufenden drei Schritte (Aufzeichnung)
    probe: { a: 300, b: 0, c: 0 },
    taste: 0,               // der erste Pfeil: 1 hoch, 2 rechts, 3 runter, 4 links
    // Fürs Bild:
    landung: -9, aufDauer: 1, aufBis: 0, bereitAb: 0, treffer: TREFFER,
    linie: null, truemmer: [], tore: [], torBis: -1, blitz: 0, blitzNr: -1, stoss: 0, dt: 0.016,
    wellen: [], welle: new Float32Array(12), wellenfarbe: new Float32Array(9), tritt: new Float32Array(8),
    tritte: [{ x: 0, z: 0, t0: -9, m: 0 }, { x: 0, z: 0, t0: -9, m: 0 }],
    schubX: 0, schubZ: 0, steigt: -9,
    angesagt: new Set(),
    neuling: true,
    beruehrung: false,      // Finger (true) oder Maus – für den Satz vor dem Start
    ersterLauf: true,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let bild = null;          // das Bild: WebGL 2 (bildGl) oder 2D (bildZweid)
  let hud = null;
  let hudG = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  let klGrollen = null;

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
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Der Wind über den Wolken (stärker im Gewitter), das Grollen der Kante.
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("roesselsprung.wind", { laut: 0 }) || null;
    klGrollen = klang()?.kulisse?.("roesselsprung.grollen", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klWind?.stop();
    klGrollen?.stop();
    klWind = null;
    klGrollen = null;
  }
  function klangTakt() {
    if (!klWind && !klGrollen) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    klWind?.setze?.(clamp(0.25 + kern.tempo(S.hoch) / 8, 0, 1));
    klWind?.laut?.(laeuft ? 0.3 + 0.15 * jetzt.regen : 0.12);
    // Je näher die Kante, desto lauter grollt es.
    const nah = laeuft ? clamp(1 - (S.r - S.kante) / 3.2, 0, 1) : 0;
    klGrollen?.setze?.(nah);
    klGrollen?.laut?.(nah * 0.7);
  }

  // ---------------------------------------------------------------------------
  // Die Netze: Figuren, Säulen und das Pferd, gebaut aus Drehkörpern und
  // Schläuchen – keine Datei, kein Bild.
  // ---------------------------------------------------------------------------
  // Der Stoff einer Ecke: Obsidian, Gold, Glut (die Augen), weisser Marmor.
  const STEIN = 0, GOLD = 1, GLUT = 2, WEISS = 3;

  function netzNeu() {
    const N = { p: [], n: [], m: [], b: [] };
    const ecke = (p, n, mat, ao, b) => {
      N.p.push(p[0], p[1], p[2]); N.n.push(n[0], n[1], n[2]); N.m.push(mat, ao); N.b.push(b ? b[0] : 0, b ? b[1] : 0, b ? b[2] : 1);
    };
    const drei = (a, b, c) => { ecke(...a); ecke(...b); ecke(...c); };
    N.drei = drei;
    N.vier = (a, b, c, d) => { drei(a, b, c); drei(a, c, d); };
    return N;
  }
  const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  // Ein Drehkörper aus seinem Umriss [[Radius, Höhe, Stoff?], …]. Knicke über
  // etwa 40° bleiben Kanten; in den Kehlen ist es dunkler (ao). rille: so viele
  // Kanneluren hat der Schaft zwischen den Höhen r0 und r1.
  function drehkoerper(N, U, seg = 20, { mat = STEIN, x = 0, z = 0, rille = 0, r0 = 0, r1 = 0 } = {}) {
    const n = U.length;
    const st = [];
    for (let i = 0; i < n - 1; i += 1) { const dx = U[i + 1][0] - U[i][0], dy = U[i + 1][1] - U[i][1]; const l = Math.hypot(dx, dy) || 1; st.push([dy / l, -dx / l]); }
    const ao = U.map(([r, y]) => { let g = r; for (const [q, v] of U) if (Math.abs(v - y) < 0.1) g = Math.max(g, q - Math.abs(v - y) * 0.6); return 0.5 + 0.5 * Math.min(1, (r + 0.02) / (g + 0.02)) ** 1.4; });
    const glatt = (i, seite) => {
      // Die Normale am Punkt i, gesehen vom Stück davor (−1) oder danach (0).
      const a = st[i + seite];
      const b = st[i + (seite ? 0 : -1)];
      if (!a) return b;
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    for (let i = 0; i < n - 1; i += 1) {
      const na = glatt(i, 0), nb = glatt(i + 1, -1);
      const stoff = U[i + 1][2] ?? mat;
      for (let k = 0; k < seg; k += 1) {
        const e = (j, q, nn) => {
          const w = (q / seg) * Math.PI * 2;
          let r = U[j][0];
          if (rille && U[j][1] >= r0 && U[j][1] <= r1) r *= 1 - 0.075 * Math.abs(Math.sin(w * rille / 2)) ** 0.6;
          const s = Math.sin(w), c = Math.cos(w);
          let wn = w;
          if (rille && U[j][1] >= r0 && U[j][1] <= r1) wn += Math.cos(w * rille / 2) * Math.sign(Math.sin(w * rille / 2)) * 0.5;
          return [[x + r * s, U[j][1], z + r * c], [nn[0] * Math.sin(wn), nn[1], nn[0] * Math.cos(wn)], stoff, ao[j]];
        };
        N.vier(e(i, k, na), e(i, k + 1, na), e(i + 1, k + 1, nb), e(i + 1, k, nb));
      }
    }
    return N;
  }

  function kugel(N, m, r, { mat = STEIN, seg = 10, ringe = 7, neig = 0, dreh = 0, ao = 1, b = null } = {}) {
    const cn = Math.cos(neig), sn = Math.sin(neig), cd = Math.cos(dreh), sd = Math.sin(dreh);
    const e = (i, k) => {
      const t = (i / ringe) * Math.PI, w = (k / seg) * Math.PI * 2;
      const n = [Math.sin(t) * Math.sin(w), Math.cos(t), Math.sin(t) * Math.cos(w)];
      const lage = (v) => {
        const x1 = v[0] * cn - v[1] * sn, y1 = v[0] * sn + v[1] * cn;       // um z gekippt
        return [x1 * cd + v[2] * sd, y1, -x1 * sd + v[2] * cd];
      };
      const p = lage([n[0] * r[0], n[1] * r[1], n[2] * r[2]]);
      return [[m[0] + p[0], m[1] + p[1], m[2] + p[2]], norm3(lage([n[0] / r[0], n[1] / r[1], n[2] / r[2]])), mat, ao, b];
    };
    for (let i = 0; i < ringe; i += 1) for (let k = 0; k < seg; k += 1) N.vier(e(i, k), e(i + 1, k), e(i + 1, k + 1), e(i, k + 1));
    return N;
  }

  // Ein Quader, um die Hochachse gedreht (dreh).
  function quader(N, m, h, { mat = STEIN, dreh = 0, ao = 1, kipp = 0 } = {}) {
    const cd = Math.cos(dreh), sd = Math.sin(dreh), ck = Math.cos(kipp), sk = Math.sin(kipp);
    const lage = ([x, y, z]) => { const x1 = x * ck - y * sk, y1 = x * sk + y * ck; return [x1 * cd + z * sd, y1, -x1 * sd + z * cd]; };
    const S = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (const [n, u, v] of S) {
      const e = (a, b) => { const q = lage([0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) * h[i])); return [[m[0] + q[0], m[1] + q[1], m[2] + q[2]], lage(n), mat, ao]; };
      N.vier(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1));
    }
    return N;
  }

  // Ein Schlauch in der Ebene des Pferdes: Punkte [x, y, z, rx, ry], glatt
  // verbunden. knochen(t) sagt, an welchen zwei Knochen er wo hängt.
  function schlauch(N, P, { seg = 12, fein = 3, mat = WEISS, knochen = null, ao = null, zu = true } = {}) {
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const Q = [];
    for (let i = 0; i < P.length - 1; i += 1) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < fein; k += 1) Q.push([0, 1, 2, 3, 4].map((j) => cr(a[j], b[j], c[j], d[j], k / fein)));
    }
    Q.push(P[P.length - 1]);
    if (zu) {
      const kappe = (a, b) => { const r = Math.min(a[3], a[4]) * 0.75; const v = norm3([a[0] - b[0], a[1] - b[1], a[2] - b[2]]); return [a[0] + v[0] * r, a[1] + v[1] * r, a[2] + v[2] * r, a[3] * 0.02, a[4] * 0.02]; };
      const mitte = (a, k) => [(a[0] + k[0] * 1.3) / 2.3, (a[1] + k[1] * 1.3) / 2.3, (a[2] + k[2] * 1.3) / 2.3, a[3] * 0.72, a[4] * 0.72];
      const k0 = kappe(Q[0], Q[1]), k1 = kappe(Q[Q.length - 1], Q[Q.length - 2]);
      Q.unshift(k0, mitte(Q[0], k0));
      Q.push(mitte(Q[Q.length - 1], k1), k1);
    }
    const m = Q.length;
    const ring = Q.map((q, i) => {
      const a = Q[Math.max(0, i - 1)], b = Q[Math.min(m - 1, i + 1)];
      const t = norm3([0, b[1] - a[1], b[2] - a[2]]);
      const dr = ((b[3] + b[4]) - (a[3] + a[4])) / 2 / (Math.hypot(b[1] - a[1], b[2] - a[2]) || 1);
      return { q, t, u: [0, t[2], -t[1]], dr };
    });
    const e = (i, k) => {
      const { q, t, u, dr } = ring[i];
      const w = (k / seg) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w);
      const f = i / (m - 1);
      const p = [q[0] + s * q[3], q[1] + u[1] * c * q[4], q[2] + u[2] * c * q[4]];
      const n = norm3([s / q[3] * q[4], u[1] * c - t[1] * dr, u[2] * c - t[2] * dr]);
      return [p, n, typeof mat === "function" ? mat(f) : mat, ao ? ao(f, c, s) : 1, knochen ? knochen(f) : null];
    };
    for (let i = 0; i < m - 1; i += 1) for (let k = 0; k < seg; k += 1) N.vier(e(i, k), e(i, k + 1), e(i + 1, k + 1), e(i + 1, k));
    return N;
  }

  // Der Fuss, auf dem alle Figuren stehen, bis zur Höhe 0,26.
  const FUSS = [[0, 0], [0.36, 0], [0.37, 0.05], [0.345, 0.09], [0.335, 0.1, GOLD], [0.335, 0.125, GOLD], [0.3, 0.15], [0.29, 0.19], [0.235, 0.24]];
  function augen(N, y, z, weit, gross = 0.045) {
    for (const s of [-1, 1]) kugel(N, [s * weit, y, z], [gross * 1.35, gross * 0.72, gross], { mat: GLUT, seg: 8, ringe: 5, neig: s * 0.42, dreh: -s * 0.35 });
  }
  const NETZE = {
    b() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.17, 0.34], [0.125, 0.45], [0.115, 0.55], [0.13, 0.585], [0.2, 0.6, GOLD], [0.205, 0.625, GOLD], [0.12, 0.65], [0.15, 0.68], [0.178, 0.735], [0.186, 0.79], [0.176, 0.85], [0.14, 0.905], [0.085, 0.94], [0.03, 0.955], [0, 0.957]], 18);
      augen(N, 0.815, -0.165, 0.07, 0.04);
      return N;
    },
    t() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.215, 0.34], [0.2, 0.52], [0.2, 0.7], [0.215, 0.78], [0.27, 0.85], [0.275, 0.87, GOLD], [0.275, 0.9, GOLD], [0.285, 0.92], [0.285, 1.0], [0.2, 1.0], [0.19, 0.93], [0, 0.93]], 20);
      for (let i = 0; i < 6; i += 1) { const w = (i + 0.5) / 6 * Math.PI * 2; quader(N, [Math.sin(w) * 0.236, 1.06, Math.cos(w) * 0.236], [0.075, 0.075, 0.05], { dreh: w }); }
      for (const s of [-1, 1]) quader(N, [s * 0.075, 0.68, -0.185], [0.03, 0.06, 0.03], { mat: GLUT, kipp: s * 0.35, dreh: -s * 0.35 });
      return N;
    },
    l() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.16, 0.36], [0.115, 0.55], [0.1, 0.78], [0.115, 0.86], [0.185, 0.885, GOLD], [0.19, 0.91, GOLD], [0.11, 0.94], [0.13, 0.975], [0.168, 1.05], [0.172, 1.12], [0.15, 1.2], [0.105, 1.29], [0.05, 1.365], [0.028, 1.385]], 18);
      kugel(N, [0, 1.41, 0], [0.042, 0.042, 0.042], { mat: GOLD, seg: 8, ringe: 6 });
      // Der Schnitt in der Mütze glüht – daran erkennt man ihn.
      quader(N, [0.045, 1.19, -0.105], [0.1, 0.017, 0.06], { mat: GLUT, kipp: -0.85, dreh: -0.15 });
      augen(N, 1.055, -0.15, 0.06, 0.034);
      return N;
    },
    d() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.185, 0.38], [0.125, 0.62], [0.105, 0.88], [0.12, 1.02], [0.205, 1.05, GOLD], [0.21, 1.08, GOLD], [0.12, 1.11], [0.125, 1.17], [0.16, 1.3], [0.21, 1.42], [0.215, 1.44, GOLD], [0.2, 1.455, GOLD], [0.14, 1.44], [0.1, 1.5], [0.045, 1.545], [0, 1.55]], 20);
      for (let i = 0; i < 8; i += 1) { const w = (i + 0.5) / 8 * Math.PI * 2; const q = [Math.sin(w), Math.cos(w)]; schlauch(N, [[q[0] * 0.185, 1.42, q[1] * 0.185, 0.05, 0.05], [q[0] * 0.205, 1.5, q[1] * 0.205, 0.034, 0.034], [q[0] * 0.225, 1.575, q[1] * 0.225, 0.008, 0.008]], { mat: GOLD, seg: 6, fein: 1 }); kugel(N, [q[0] * 0.228, 1.585, q[1] * 0.228], [0.022, 0.022, 0.022], { mat: GOLD, seg: 6, ringe: 4 }); }
      kugel(N, [0, 1.585, 0], [0.05, 0.05, 0.05], { mat: GOLD, seg: 8, ringe: 6 });
      augen(N, 1.29, -0.145, 0.062, 0.042);
      return N;
    },
    k() {
      const N = netzNeu();
      drehkoerper(N, [[0, 0], [0.39, 0], [0.4, 0.05], [0.37, 0.1, GOLD], [0.36, 0.14, GOLD], [0.32, 0.17], [0.31, 0.21], [0.25, 0.27], [0.2, 0.42], [0.145, 0.7], [0.13, 0.98], [0.145, 1.1], [0.235, 1.13, GOLD], [0.24, 1.17, GOLD], [0.14, 1.2], [0.145, 1.27], [0.18, 1.42], [0.225, 1.55], [0.23, 1.575, GOLD], [0.215, 1.6, GOLD], [0.17, 1.6], [0.13, 1.66], [0.06, 1.7], [0, 1.705]], 20);
      quader(N, [0, 1.82, 0], [0.032, 0.13, 0.03], { mat: GOLD });
      quader(N, [0, 1.85, 0], [0.095, 0.032, 0.028], { mat: GOLD });
      for (let i = 0; i < 10; i += 1) { const w = (i / 10) * Math.PI * 2; kugel(N, [Math.sin(w) * 0.212, 1.625, Math.cos(w) * 0.212], [0.03, 0.04, 0.03], { mat: GOLD, seg: 6, ringe: 4 }); }
      augen(N, 1.41, -0.165, 0.07, 0.046);
      return N;
    },
    // Der feindliche Springer: eine Pferdebüste. Er schaut zum Spieler (−z).
    s() {
      const N = netzNeu();
      drehkoerper(N, [...FUSS, [0.2, 0.29], [0.215, 0.33, GOLD], [0.21, 0.36, GOLD], [0.12, 0.4], [0, 0.42]], 18);
      const H = { mat: STEIN, seg: 12 };
      schlauch(N, [[0, 0.32, 0.03, 0.15, 0.2], [0, 0.52, 0.07, 0.135, 0.205], [0, 0.74, 0.09, 0.115, 0.18], [0, 0.95, 0.045, 0.098, 0.145], [0, 1.08, -0.04, 0.09, 0.12]], H);
      schlauch(N, [[0, 1.1, 0.0, 0.088, 0.115], [0, 1.06, -0.12, 0.094, 0.12], [0, 0.96, -0.24, 0.07, 0.088], [0, 0.86, -0.33, 0.058, 0.066], [0, 0.82, -0.365, 0.05, 0.05]], H);
      for (const s of [-1, 1]) schlauch(N, [[s * 0.05, 1.16, 0.0, 0.026, 0.035], [s * 0.062, 1.25, -0.01, 0.022, 0.028], [s * 0.066, 1.32, -0.025, 0.006, 0.008]], { mat: STEIN, seg: 6, fein: 2 });
      // Die Mähne: ein Kamm aus Zacken.
      for (let i = 0; i < 6; i += 1) {
        const f = i / 5; const y = 1.16 - f * 0.68, z = 0.08 + Math.sin(f * 2.4) * 0.14;
        schlauch(N, [[0, y + 0.05, z - 0.03, 0.03, 0.07], [0, y, z + 0.06, 0.026, 0.055], [0, y - 0.07, z + 0.12, 0.008, 0.012]], { mat: GOLD, seg: 6, fein: 2 });
      }
      for (const s of [-1, 1]) kugel(N, [s * 0.085, 1.075, -0.13], [0.026, 0.03, 0.05], { mat: GLUT, seg: 8, ringe: 5 });
      return N;
    },
    // Eine geborstene Säule: Sie steht im Weg und verstellt die Linien.
    saeule() {
      const N = netzNeu();
      drehkoerper(N, [[0, 0], [0.38, 0], [0.38, 0.08], [0.33, 0.1], [0.34, 0.15], [0.285, 0.18]], 20, { mat: WEISS });
      drehkoerper(N, [[0.27, 0.18], [0.265, 0.45], [0.258, 0.75], [0.25, 0.98]], 40, { mat: WEISS, rille: 14, r0: 0.18, r1: 1 });
      drehkoerper(N, [[0.25, 0.98], [0.21, 1.03], [0.12, 1.0], [0, 1.02]], 20, { mat: WEISS });
      quader(N, [0.1, 1.05, 0.05], [0.09, 0.07, 0.11], { mat: WEISS, dreh: 0.5, kipp: 0.3 });
      return N;
    },
    // Ein Winkel am Boden, zeigt nach +z: wohin eine ziehende Figur geht.
    pfeil() {
      const N = netzNeu();
      for (const s of [-1, 1]) quader(N, [s * 0.085, 0.016, 0], [0.12, 0.006, 0.032], { mat: GLUT, dreh: s * 0.757 });
      return N;
    },
    // Die Pfeiler am Tor: hoch, mit goldener Schale.
    pfeiler() {
      const N = netzNeu();
      // Der Sockel reicht tief in die Wolken.
      drehkoerper(N, [[0.62, -9], [0.52, -1.1], [0.52, -0.9, GOLD], [0.5, -0.8, GOLD], [0.44, -0.75], [0.42, 0]], 20, { mat: WEISS });
      drehkoerper(N, [[0, 0], [0.42, 0], [0.42, 0.12], [0.36, 0.16, GOLD], [0.36, 0.22, GOLD], [0.29, 0.26]], 20, { mat: WEISS });
      drehkoerper(N, [[0.27, 0.26], [0.26, 0.9], [0.25, 1.6], [0.235, 2.3]], 40, { mat: WEISS, rille: 14, r0: 0.2, r1: 2.4 });
      drehkoerper(N, [[0.24, 2.3], [0.26, 2.34, GOLD], [0.26, 2.4, GOLD], [0.34, 2.52], [0.36, 2.56], [0.36, 2.66], [0.2, 2.66], [0.16, 2.72, GOLD], [0.3, 2.86, GOLD], [0.33, 2.96, GOLD], [0.28, 2.94, GOLD], [0, 2.86, GOLD]], 20, { mat: WEISS });
      return N;
    },
  };

  // ---------------------------------------------------------------------------
  // Das Pferd: weisser Marmor, Mähne, Schweif und Hufe aus Gold. Es schaut
  // nach +z; seine Haut hängt an 13 Knochen.
  // ---------------------------------------------------------------------------
  // [Eltern, Drehpunkt]
  const KNOCHEN = [
    [-1, [0, 0.62, -0.05]],
    [0, [0, 0.72, 0.19]], [1, [0, 1.15, 0.37]],
    [0, [0, 0.6, 0.19]], [3, [0, 0.33, 0.2]], [0, [0, 0.6, 0.19]], [5, [0, 0.33, 0.2]],
    [0, [0, 0.62, -0.27]], [7, [0, 0.31, -0.35]], [0, [0, 0.62, -0.27]], [9, [0, 0.31, -0.35]],
    [0, [0, 0.74, -0.42]], [11, [0, 0.62, -0.62]],
  ];
  function pferdNetz() {
    const N = netzNeu();
    const weich = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const zwischen = (i, j, a, b) => (f) => [i, j, 1 - weich(a, b, f)];
    const unten = (f, c) => 0.78 + 0.22 * clamp(0.5 + c, 0, 1);
    // Rumpf, Hals, Kopf
    schlauch(N, [[0, 0.66, -0.4, 0.1, 0.11], [0, 0.665, -0.33, 0.158, 0.165], [0, 0.645, -0.2, 0.168, 0.175], [0, 0.61, -0.05, 0.152, 0.16], [0, 0.615, 0.1, 0.16, 0.178], [0, 0.645, 0.21, 0.145, 0.175], [0, 0.66, 0.28, 0.09, 0.11]], { seg: 14, knochen: () => [0, 0, 1], ao: unten });
    schlauch(N, [[0, 0.62, 0.17, 0.125, 0.165], [0, 0.78, 0.24, 0.105, 0.15], [0, 0.95, 0.31, 0.082, 0.12], [0, 1.09, 0.36, 0.068, 0.096], [0, 1.17, 0.4, 0.06, 0.075]], { seg: 14, knochen: (f) => (f < 0.7 ? [1, 0, weich(0.05, 0.42, f)] : [1, 2, 1 - weich(0.8, 1, f)]) });
    schlauch(N, [[0, 1.17, 0.36, 0.064, 0.076], [0, 1.155, 0.44, 0.072, 0.088], [0, 1.09, 0.53, 0.058, 0.07], [0, 1.01, 0.61, 0.044, 0.05], [0, 0.955, 0.66, 0.046, 0.046]], { seg: 12, knochen: () => [2, 2, 1] });
    for (const s of [-1, 1]) {
      schlauch(N, [[s * 0.036, 1.21, 0.38, 0.022, 0.03], [s * 0.044, 1.29, 0.385, 0.018, 0.024], [s * 0.046, 1.35, 0.4, 0.005, 0.006]], { seg: 6, fein: 2, knochen: () => [2, 2, 1] });
      kugel(N, [s * 0.066, 1.145, 0.465], [0.012, 0.018, 0.022], { mat: STEIN, seg: 6, ringe: 5, b: [2, 2, 1] });
    }
    // Die Beine: Oberbein, Fessel, Huf.
    const bein = (s, v) => {
      const i = v ? (s < 0 ? 3 : 5) : (s < 0 ? 7 : 9);
      const x = s * (v ? 0.085 : 0.095);
      const P = v
        ? [[x * 0.8, 0.62, 0.18, 0.07, 0.1], [x, 0.46, 0.2, 0.05, 0.062], [x, 0.34, 0.205, 0.035, 0.041], [x, 0.21, 0.19, 0.025, 0.028], [x, 0.11, 0.18, 0.029, 0.032]]
        : [[x * 0.75, 0.64, -0.25, 0.085, 0.13], [x, 0.47, -0.27, 0.062, 0.088], [x, 0.34, -0.345, 0.036, 0.046], [x, 0.21, -0.335, 0.026, 0.029], [x, 0.11, -0.315, 0.029, 0.032]];
      const z = v ? 0.185 : -0.31;
      schlauch(N, P, { seg: 9, fein: 3, knochen: (f) => (f < 0.3 ? [i, 0, 0.35 + 0.65 * weich(0.0, 0.3, f)] : zwischen(i, i + 1, 0.42, 0.64)(f)) });
      schlauch(N, [[x, 0.105, z, 0.032, 0.036], [x, 0.05, z + 0.02, 0.04, 0.048], [x, 0.004, z + 0.03, 0.046, 0.056]], { seg: 9, fein: 2, mat: GOLD, knochen: () => [i + 1, i + 1, 1] });
    };
    for (const s of [-1, 1]) { bein(s, true); bein(s, false); }
    // Mähne und Schopf: Locken, die nach hinten fallen.
    for (let i = 0; i < 9; i += 1) {
      const f = i / 8, y = 1.235 - f * 0.47, z = 0.37 - f * 0.2 - Math.sin(f * 3) * 0.03, s = i % 2 ? 1 : -1;
      const w = [1, 2, f < 0.2 ? 0.2 : 1];
      schlauch(N, [[s * 0.012, y, z + 0.02, 0.028, 0.045], [s * 0.034, y - 0.005, z - 0.075, 0.034, 0.05], [s * 0.05, y - 0.075, z - 0.14, 0.026, 0.038], [s * 0.05, y - 0.15, z - 0.15 - (i % 3) * 0.015, 0.006, 0.01]], { mat: GOLD, seg: 7, fein: 2, knochen: () => w });
    }
    schlauch(N, [[0, 1.25, 0.38, 0.022, 0.03], [0.012, 1.215, 0.46, 0.022, 0.02], [0.02, 1.15, 0.505, 0.006, 0.006]], { mat: GOLD, seg: 6, fein: 2, knochen: () => [2, 2, 1] });
    // Der Schweif.
    for (const [dx, dz, l] of [[0, 0, 1], [-0.03, 0.03, 0.88], [0.032, 0.035, 0.84]]) {
      schlauch(N, [[dx * 0.3, 0.74, -0.42, 0.028, 0.03], [dx * 0.8, 0.79, -0.53 + dz * 0.4, 0.04, 0.042], [dx, 0.68, -0.655 + dz, 0.05, 0.052], [dx * 1.3, 0.68 - 0.27 * l, -0.7 + dz, 0.044, 0.05], [dx * 1.2, 0.68 - 0.5 * l, -0.665 + dz, 0.008, 0.01]], { mat: GOLD, seg: 7, fein: 3, knochen: (f) => (f < 0.5 ? [11, 0, weich(0, 0.2, f)] : zwischen(11, 12, 0.5, 0.7)(f)) });
    }
    return N;
  }

  // Aus den Listen ein Feld für die Grafikkarte: Ort, Normale, Mitte und Zahl
  // des Bruchstücks, Stoff, Schatten der Kehle – und die Knochen.
  function netzPacken(N, stuecke, saat, haut = false) {
    const zahl = kern.wuerfel(saat);
    const n = N.p.length / 3;
    const hoch = Math.max(...N.p.filter((_, i) => i % 3 === 1));
    const kerne = Array.from({ length: stuecke }, () => { const w = zahl() * TAU, r = 0.05 + zahl() * 0.22; return [Math.sin(w) * r, zahl() * hoch, Math.cos(w) * r * (haut ? 2.2 : 1) , zahl()]; });
    const breit = haut ? 15 : 12;
    const D = new Float32Array(n * breit);
    for (let i = 0; i < n; i += 3) {
      const m = [0, 1, 2].map((j) => (N.p[i * 3 + j] + N.p[i * 3 + 3 + j] + N.p[i * 3 + 6 + j]) / 3);
      let best = kerne[0], bd = 1e9;
      for (const q of kerne) { const d = (q[0] - m[0]) ** 2 + (q[1] - m[1]) ** 2 + (q[2] - m[2]) ** 2; if (d < bd) { bd = d; best = q; } }
      for (let k = i; k < i + 3; k += 1) {
        const o = k * breit;
        for (let j = 0; j < 3; j += 1) { D[o + j] = N.p[k * 3 + j]; D[o + 3 + j] = N.n[k * 3 + j]; }
        for (let j = 0; j < 4; j += 1) D[o + 6 + j] = best[j];
        D[o + 10] = N.m[k * 2]; D[o + 11] = N.m[k * 2 + 1];
        if (haut) for (let j = 0; j < 3; j += 1) D[o + 12 + j] = N.b[k * 3 + j];
      }
    }
    return { daten: D, n, hoch, breit };
  }

  // ---------------------------------------------------------------------------
  // Die Stimmungen: mit jedem Tor eine andere Welt
  // ---------------------------------------------------------------------------
  // Farben als sRGB-Zahlen; sonne: wo sie steht (die Schatten fallen von ihr
  // weg), bild: wo ihre Scheibe über dem Kamm steht (Anteile des Himmels).
  const STIMMUNG = [
    { name: "Goldene Stunde", oben: "#22378c", mitte: "#a566b4", horizont: "#ffae6e", sonne: [-0.42, 0.62, 0.66], sonnenfarbe: "#ffc27c", kraft: 2.1, himmelslicht: "#8a95d8", licht: 0.62, wolke: "#ffd3ae", tief: "#6a5cb0", dunst: "#e39a94", bild: [-0.34, 0.17], scheibe: 0.075, sterne: 0, aurora: 0, regen: 0, strahlen: 0.8 },
    { name: "Gewitter", oben: "#0b111b", mitte: "#212e40", horizont: "#5c7288", sonne: [0.35, 0.86, 0.38], sonnenfarbe: "#9fc0e6", kraft: 1.0, himmelslicht: "#6f8cab", licht: 0.6, wolke: "#74879c", tief: "#141c29", dunst: "#3d4f63", bild: [0.4, 0.3], scheibe: 0, sterne: 0, aurora: 0, regen: 1, strahlen: 0 },
    { name: "Nordlicht", oben: "#040718", mitte: "#0c2147", horizont: "#1c6a72", sonne: [0.44, 0.7, 0.56], sonnenfarbe: "#a9ecff", kraft: 1.15, himmelslicht: "#3f78a4", licht: 0.6, wolke: "#4c93a5", tief: "#0d1a3a", dunst: "#1b4c62", bild: [0.36, 0.34], scheibe: 0.055, sterne: 1, aurora: 1, regen: 0, strahlen: 0 },
    { name: "Feuermorgen", oben: "#1f1550", mitte: "#a02a66", horizont: "#ff7a3c", sonne: [0.3, 0.46, 0.84], sonnenfarbe: "#ff8a4e", kraft: 2.2, himmelslicht: "#8a5fae", licht: 0.6, wolke: "#ff9d74", tief: "#4a2358", dunst: "#c65a5c", bild: [0.18, 0.07], scheibe: 0.12, sterne: 0.25, aurora: 0, regen: 0, strahlen: 1 },
    { name: "Olymp", oben: "#0b46b4", mitte: "#3f93e2", horizont: "#bfe0ee", sonne: [-0.4, 0.74, 0.5], sonnenfarbe: "#ffe6b4", kraft: 1.75, himmelslicht: "#8db4ee", licht: 0.6, wolke: "#f4f8ff", tief: "#4f82c8", dunst: "#a9cdea", bild: [-0.3, 0.42], scheibe: 0.06, sterne: 0, aurora: 0, regen: 0, strahlen: 0.5 },
    { name: "Finsternis", oben: "#050308", mitte: "#2b0a1e", horizont: "#7c1a2a", sonne: [0.1, 0.72, 0.68], sonnenfarbe: "#ffa48e", kraft: 1.15, himmelslicht: "#6f5a90", licht: 0.6, wolke: "#8a3a48", tief: "#16060f", dunst: "#43172a", bild: [0.0, 0.26], scheibe: -0.1, sterne: 1, aurora: 0, regen: 0, strahlen: 0.6 },
  ];
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const FARBEN = ["oben", "mitte", "horizont", "sonnenfarbe", "himmelslicht", "wolke", "tief", "dunst"];
  const ZAHLEN = ["kraft", "licht", "scheibe", "sterne", "aurora", "regen", "strahlen"];
  for (const s of STIMMUNG) { for (const f of FARBEN) s[f] = lin(s[f]); s.sonne = norm3(s.sonne); }
  // Die Stimmung von jetzt: gemischt aus zweien, ohne neue Listen je Bild.
  const jetzt = { sonne: [0, 1, 0], bild: [0, 0] };
  for (const f of FARBEN) jetzt[f] = [0, 0, 0];
  function mischeStimmung(a, b, k) {
    const A = STIMMUNG[a], B = STIMMUNG[b];
    for (const f of FARBEN) for (let i = 0; i < 3; i += 1) jetzt[f][i] = A[f][i] + (B[f][i] - A[f][i]) * k;
    for (const z of ZAHLEN) jetzt[z] = A[z] + (B[z] - A[z]) * k;
    let l = 0;
    for (let i = 0; i < 3; i += 1) { jetzt.sonne[i] = A.sonne[i] + (B.sonne[i] - A.sonne[i]) * k; l += jetzt.sonne[i] ** 2; }
    l = Math.sqrt(l);
    for (let i = 0; i < 3; i += 1) jetzt.sonne[i] /= l;
    jetzt.bild[0] = A.bild[0] + (B.bild[0] - A.bild[0]) * k;
    jetzt.bild[1] = A.bild[1] + (B.bild[1] - A.bild[1]) * k;
  }

  // ---------------------------------------------------------------------------
  // Die Schattierer (WebGL 2)
  // ---------------------------------------------------------------------------
  const KOPF = `#version 300 es
    precision highp float;
    precision highp int;
  `;
  // Die Kamera: ein Punkt der Welt (z ist die Reihe, von kam.z0 aus) im Bild.
  // Weit vorne wölbt sich das Brett hinab – über den Kamm.
  const LAGE = `
    uniform vec4 uKam;    // x, y, z der Kamera; ab hier (z) wölbt es sich
    uniform vec4 uBlick;  // sin, cos der Neigung; Massstab x, y
    uniform vec4 uLage;   // Verschiebung im Bild x, y; Wölbung; Zeit
    vec4 bild(vec3 w) {
      float b = max(0.0, w.z - uKam.w);
      w.y -= uLage.z * b * b;
      vec3 p = w - uKam.xyz;
      float d = p.z * uBlick.y - p.y * uBlick.x;
      float u = p.z * uBlick.x + p.y * uBlick.y;
      return vec4(p.x * uBlick.z + uLage.x * d, u * uBlick.w + uLage.y * d, d * 1.02 - 2.0, d);
    }
  `;
  const FARBE = `
    uniform vec3 uSonne; uniform vec3 uSonnenfarbe; uniform vec3 uOben; uniform vec3 uMitte; uniform vec3 uHorizont;
    uniform vec3 uHimmelslicht; uniform vec3 uWolke; uniform vec3 uTief; uniform vec3 uDunst;
    vec3 ton(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }
    // Was sich in Poliertem spiegelt: Himmel, Horizont, Wolken und die Sonne.
    vec3 umwelt(vec3 r) {
      vec3 c = mix(uHorizont, uMitte, smoothstep(0.02, 0.45, r.y));
      c = mix(c, uOben, smoothstep(0.35, 1.0, r.y));
      c = mix(c, uWolke * 0.55 + uTief * 0.2, smoothstep(0.05, -0.35, r.y));
      float s = max(dot(r, uSonne), 0.0);
      return c + uSonnenfarbe * (pow(s, 24.0) * 0.2 + pow(s, 160.0) * 2.0);
    }
    vec3 dunst(vec3 c, float weit, float y) {
      float f = 1.0 - exp(-max(0.0, weit - 24.0) * 0.05);
      c = mix(c, uDunst, clamp(f, 0.0, 0.7));
      return mix(c, mix(uTief, uWolke, 0.6), smoothstep(-2.2, -8.5, y));
    }
  `;

  const BRETT_VS = `${KOPF}${LAGE}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
    layout(location=2) in vec2 aFeld;       // Spalte, Platz der Reihe
    uniform sampler2D uFelder;              // je Feld: bedroht, Ziel, Figur, da
    uniform vec4 uReihe[34];                // Sturz (s), Aufbau (0…1), Beben, Reihe mod 64
    uniform float uR0;                      // die Reihe des ersten Platzes
    uniform vec4 uTritt[2];                 // Spalte, Reihe, wie tief
    out vec3 vW; out vec2 vL; out vec3 vN; flat out vec4 vF; flat out vec4 vI; flat out vec2 vR; out float vTop; out float vWeit;
    float zz(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 dreh(vec3 p, vec3 a, float w) { float c = cos(w), s = sin(w); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
    void main() {
      int i = int(aFeld.y);
      vec4 R = uReihe[i];
      vec4 F = texelFetch(uFelder, ivec2(int(aFeld.x), i), 0);
      vec2 id = vec2(aFeld.x, R.w);
      float h = zz(id), h2 = zz(id + 7.3);
      vec3 p = aP, n = aN;
      vec3 ort = vec3(aFeld.x - 3.0, 0.0, uR0 + aFeld.y);
      // Aufbau: Die Platten steigen aus den Wolken.
      float k = clamp(R.y * 1.45 - h * 0.45, 0.0, 1.0);
      if (k < 1.0) { float e = 1.0 - pow(1.0 - k, 3.0); vec3 a = normalize(vec3(h - 0.5, 0.2, h2 - 0.5)); float w = (1.0 - e) * (h2 - 0.5) * 2.4; p = dreh(p, a, w); n = dreh(n, a, w); ort.y -= (1.0 - e) * 9.0 - sin(e * 3.14159) * 0.12; }
      // Beben, kurz bevor die Reihe bricht.
      if (R.z > 0.0 && R.x < 0.0) { ort.y += sin(uLage.w * 46.0 + h * 40.0) * 0.016 * R.z - 0.035 * R.z * h; float w = sin(uLage.w * 39.0 + h2 * 30.0) * 0.02 * R.z; p = dreh(p, vec3(0.0, 0.0, 1.0), w); }
      // Der Sturz: jede Platte für sich, erst kippt sie, dann fällt sie.
      float t = R.x - h * 0.2;
      if (R.x >= 0.0 && t > 0.0) {
        vec3 a = normalize(vec3(0.9, (h - 0.5) * 0.5, (h2 - 0.5) * 1.6));
        float w = -t * t * (1.9 + 2.6 * h2) - t * 0.4;
        p = dreh(p, a, w); n = dreh(n, a, w);
        ort += vec3((h - 0.5) * 1.3 * t, -6.2 * t * t, -0.5 * t * h2);
      }
      for (int j = 0; j < 2; j += 1) if (uTritt[j].z != 0.0) { vec2 d = ort.xz - uTritt[j].xy; float m = max(abs(d.x), abs(d.y)); ort.y -= uTritt[j].z * (m < 0.5 ? 1.0 : m < 1.5 ? 0.22 : 0.0); }
      vec3 w = p + ort;
      if (F.a < 0.5) w = vec3(0.0, -400.0, uKam.z - 50.0);
      vW = w; vL = aP.xz; vN = n; vF = F; vI = vec4(id, h, h2); vTop = aN.y > 0.5 ? 1.0 : 0.0; vR = vec2(R.x, R.z);
      vWeit = length(w - uKam.xyz);
      gl_Position = bild(w);
    }
  `;
  const BRETT_FS = `${KOPF}${FARBE}
    uniform vec4 uKam; uniform vec4 uLage;
    uniform sampler2D uMarmor;
    uniform vec4 uWelle[3];                 // Mitte x, z; Halbmesser; Stärke
    uniform vec3 uWellenfarbe[3];
    uniform sampler2D uWolken; uniform float uBlitz; uniform float uSpiegelung;
    in vec3 vW; in vec2 vL; in vec3 vN; flat in vec4 vF; flat in vec4 vI; flat in vec2 vR; in float vTop; in float vWeit;
    out vec4 raus;
    void main() {
      vec3 N = normalize(vN), V = normalize(uKam.xyz - vW);
      float dunkel = mod(vI.x + vI.y, 2.0);
      // Jede Platte ist aus einem andern Block geschnitten.
      float w = floor(vI.z * 4.0) * 1.5708; vec2 q = vTop > 0.5 ? vL : vec2(vL.x + vL.y, vW.y);
      vec2 uv = mat2(cos(w), sin(w), -sin(w), cos(w)) * q * 0.3 + vec2(vI.z, vI.w) * 7.0;
      vec4 M = texture(uMarmor, uv);
      vec3 hell = mix(vec3(0.62, 0.595, 0.555), vec3(0.27, 0.27, 0.32), M.r * 0.85);
      vec3 tief = mix(vec3(0.014, 0.070, 0.092), vec3(0.16, 0.36, 0.36), M.g * 0.7);
      vec3 c = mix(hell, tief, dunkel) * (0.9 + 0.2 * vI.w);
      float gold = smoothstep(0.62, 0.8, M.b);
      c = mix(c, vec3(0.86, 0.52, 0.16), gold * 0.75);
      vec3 weich = normalize(N + vec3(M.a - 0.5, 0.0, M.r - 0.5) * 0.05);
      float d = max(dot(N, uSonne), 0.0);
      vec3 licht = uHimmelslicht * (0.55 + 0.45 * N.y) + uSonnenfarbe * d * 0.9 + uBlitz * vec3(0.55, 0.7, 1.0);
      // Wo eine Figur steht, wird es um ihren Fuss dunkel.
      float mitte = length(vL);
      licht *= 1.0 - vF.b * 0.62 * smoothstep(0.52, 0.2, mitte) * vTop;
      c *= licht;
      vec3 r = reflect(-V, weich);
      float fres = 0.05 + 0.95 * pow(1.0 - max(dot(weich, V), 0.0), 5.0);
      c = mix(c, umwelt(r), clamp(fres * 1.5 + gold * 0.25, 0.0, 0.85) * (vTop > 0.5 ? 1.0 : 0.35));
      vec3 H = normalize(uSonne + V);
      c += uSonnenfarbe * pow(max(dot(weich, H), 0.0), 120.0) * 0.9;
      float rand = max(abs(vL.x), abs(vL.y));
      if (vTop > 0.5) {
        // Bedroht: Glut unter dem Marmor.
        float b = vF.r;
        float puls = 0.9 + 0.1 * sin(uLage.w * 4.0 + vI.y * 0.7);
        c = mix(c, c * vec3(0.52, 0.055, 0.07) + mix(vec3(0.30, 0.012, 0.022), vec3(0.13, 0.004, 0.012), dunkel), b * 0.92);
        c += b * vec3(1.35, 0.05, 0.035) * (smoothstep(0.33, 0.47, rand) * 0.7 + 0.05 + 0.25 * M.r) * puls;
        // Ein Sprungziel: ein Ring aus Licht, das Feld darum gedämpft, damit
        // er auch auf weissem Marmor steht.
        float z = min(vF.g * 2.0, 1.0), gew = max(vF.g * 2.0 - 1.0, 0.0);
        float pz = 0.5 + 0.5 * sin(uLage.w * 5.0);
        float um = 0.3 + pz * 0.018;
        float ring = smoothstep(0.075, 0.035, abs(mitte - um));
        float hof = smoothstep(0.47, 0.3, mitte);
        c = mix(c, min(c, vec3(0.5)) * vec3(0.12, 0.38, 0.4) + vec3(0.0, 0.05, 0.055), z * hof * (1.0 - 0.35 * b));
        c = mix(c, vec3(0.0, 1.15, 0.95), min(1.0, z * 1.15) * ring);
        c += vec3(0.02, 0.5, 0.42) * z * (0.35 * smoothstep(0.24, 0.0, abs(mitte - um)) + 0.25 * smoothstep(0.12, 0.0, mitte));
        c = mix(c, vec3(0.08, 1.35, 1.15), gew * smoothstep(0.31, 0.27, mitte) * 0.92);
        for (int j = 0; j < 3; j += 1) if (uWelle[j].w > 0.0) { float e = abs(length(vW.xz - uWelle[j].xy) - uWelle[j].z); c += uWellenfarbe[j] * uWelle[j].w * (smoothstep(0.42, 0.0, e) + 0.25 * smoothstep(1.4, 0.0, e)); }
      } else {
        c *= 0.55 + 0.45 * smoothstep(-0.4, 0.02, vW.y);
      }
      // Risse, kurz bevor sie bricht und im Fallen: Licht aus der Tiefe.
      float kr = vR.x >= 0.0 ? 1.0 : vR.y;
      if (kr > 0.0) { float riss = texture(uWolken, uv * 1.35 + 0.37).b; c = mix(c, uSonnenfarbe * vec3(2.4, 1.5, 0.8) * 0.8, smoothstep(0.75 - 0.5 * kr, 1.0, riss) * kr); }
      c = dunst(c, vWeit, vW.y);
      raus = vec4(ton(c), vTop > 0.5 ? 1.0 - uSpiegelung * (0.16 + 0.5 * pow(1.0 - max(V.y, 0.0), 2.0)) : 1.0);
    }
  `;

  // Eine Figur (oder das Pferd, mit Knochen): gestellt, gespiegelt, als
  // Schatten auf dem Brett, oder in Stücken.
  const figurVs = (haut) => `${KOPF}${LAGE}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aM;
    ${haut ? "layout(location=4) in vec3 aB; uniform vec4 uKnochen[39];" : ""}
    uniform vec4 uOrt;      // wo sie steht, und ihr Massstab
    uniform vec4 uStand;    // sin, cos der Drehung, Kippen um x, um z
    uniform vec4 uArt;      // Spiegel (1/−1), Schatten (0/1), Bruch (s), Stauchung
    uniform vec3 uSchub;    // wohin die Stücke fliegen
    uniform vec3 uSonne;
    out vec3 vW; out vec3 vN; out vec3 vO; out vec2 vM; out float vWeit;
    vec3 dreh(vec3 p, vec3 a, float w) { float c = cos(w), s = sin(w); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
    void main() {
      vec3 p = aP, n = aN, m = aC.xyz;
      vO = aP;
      ${haut ? `vec4 q = vec4(aP, 1.0); int a = int(aB.x) * 3, b = int(aB.y) * 3;
      p = mix(vec3(dot(uKnochen[b], q), dot(uKnochen[b + 1], q), dot(uKnochen[b + 2], q)), vec3(dot(uKnochen[a], q), dot(uKnochen[a + 1], q), dot(uKnochen[a + 2], q)), aB.z);
      q = vec4(aN, 0.0);
      n = mix(vec3(dot(uKnochen[b], q), dot(uKnochen[b + 1], q), dot(uKnochen[b + 2], q)), vec3(dot(uKnochen[a], q), dot(uKnochen[a + 1], q), dot(uKnochen[a + 2], q)), aB.z);` : ""}
      p.y *= uArt.w; p.xz *= 1.0 + (1.0 - uArt.w) * 0.55;
      float t = uArt.z;
      vec3 flug = vec3(0.0);
      if (t > 0.0) {
        vec3 a = normalize(vec3(aC.w - 0.5, 0.35, fract(aC.w * 7.0) - 0.5));
        p = m + dreh(p - m, a, t * (5.0 + 9.0 * aC.w)) * (1.0 - smoothstep(0.55, 1.05, t));
        n = dreh(n, a, t * (5.0 + 9.0 * aC.w));
        vec3 weg = vec3(m.x * 5.0 + (aC.w - 0.5) * 1.6, 1.4 + 2.6 * fract(aC.w * 13.0), m.z * 5.0 + (fract(aC.w * 5.0) - 0.5) * 1.6) + uSchub;
        flug = weg * t + vec3(0.0, -7.5 * t * t, 0.0);
        flug.y = max(flug.y, 0.05 - m.y);
      }
      if (uStand.z != 0.0) { p = dreh(p, vec3(1.0, 0.0, 0.0), uStand.z); n = dreh(n, vec3(1.0, 0.0, 0.0), uStand.z); }
      if (uStand.w != 0.0) { p = dreh(p, vec3(0.0, 0.0, 1.0), uStand.w); n = dreh(n, vec3(0.0, 0.0, 1.0), uStand.w); }
      mat2 D = mat2(uStand.y, -uStand.x, uStand.x, uStand.y);
      p.xz = D * p.xz; n.xz = D * n.xz;
      vec3 w = p * uOrt.w + flug;
      w += uOrt.xyz;
      if (uArt.y > 0.5) { w -= uSonne * (w.y / uSonne.y); w.y = 0.012; }
      w.y *= uArt.x;
      n.y *= uArt.x;
      vW = w; vN = n; vM = aM; vWeit = length(w - uKam.xyz);
      gl_Position = bild(w);
    }
  `;
  const FIGUR_FS = `${KOPF}${FARBE}
    uniform vec4 uKam; uniform vec4 uLage; uniform vec4 uArt;
    uniform sampler2D uMarmor;
    uniform float uGlut; uniform float uBlitz;
    uniform vec4 uTon;      // Farbe und Deckkraft der Geister (a = 0: keiner)
    uniform vec2 uBoden;    // von hier bis dort löst sich eine Figur in Wolken auf
    in vec3 vW; in vec3 vN; in vec3 vO; in vec2 vM; in float vWeit;
    out vec4 raus;
    void main() {
      if (uArt.y > 0.5) { raus = vec4(uTief * 0.12, 0.42); return; }
      vec3 N = normalize(vN), V = normalize(uKam.xyz - vW);
      if (dot(N, V) < 0.0) N = -N;
      vec3 L = uSonne;
      vec4 M = texture(uMarmor, vec2(vO.x + vO.z * 0.7, vO.y * 0.8) * 0.45);
      float st = vM.x;
      float ao = vM.y;
      float d = dot(N, L);
      float rand = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 R = reflect(-V, N), E = umwelt(R);
      vec3 himmel = uHimmelslicht * (0.62 + 0.38 * N.y) + uWolke * 0.16 * max(-N.y, 0.0) + uBlitz * vec3(0.5, 0.65, 1.0);
      vec3 c;
      if (st > 1.5 && st < 2.5) {
        c = mix(vec3(0.35, 0.03, 0.01), vec3(3.2, 0.75, 0.12), uGlut) * (0.8 + 0.5 * max(dot(N, V), 0.0));
      } else if (st > 0.5 && st < 1.5) {
        vec3 au = vec3(0.92, 0.55, 0.17);
        float gE = dot(E, vec3(0.3, 0.5, 0.2));
        E = mix(E, vec3(gE), 0.65);
        c = au * (himmel * 0.35 + dot(himmel, vec3(0.1)) + uSonnenfarbe * max(d, 0.0) * 0.55) * ao + au * E * (0.55 + 0.6 * rand) * (0.5 + 0.5 * ao);
      } else if (st > 2.5) {
        vec3 a = mix(vec3(0.90, 0.88, 0.86), vec3(0.60, 0.60, 0.66), M.r * 0.55);
        a = mix(a, vec3(0.86, 0.55, 0.2), smoothstep(0.68, 0.82, M.b) * 0.7);
        // Marmor lässt Licht ein Stück ein: Der Schatten beginnt weich.
        float w = max((d + 0.35) / 1.35, 0.0);
        c = a * (himmel * 0.95 * ao + uSonnenfarbe * w * w * 0.85 + vec3(0.10, 0.09, 0.09)) + E * (0.05 + 0.5 * rand);
      } else {
        vec3 a = mix(vec3(0.020, 0.024, 0.034), vec3(0.11, 0.12, 0.15), M.r * 0.8);
        c = a * (himmel + uSonnenfarbe * max(d, 0.0)) * ao + E * (0.055 + 0.75 * rand) * (0.45 + 0.55 * ao);
        // Vom Fuss her schimmert die Glut, wenn sie wach ist.
        c += vec3(0.55, 0.05, 0.015) * uGlut * smoothstep(0.62, 0.82, M.b) * 1.4;
      }
      float s = pow(max(dot(N, normalize(L + V)), 0.0), 70.0);
      c += uSonnenfarbe * s * (st > 1.5 && st < 2.5 ? 0.0 : 0.6);
      float al = 1.0;
      if (uBoden.x < 90.0) {
        // Ein Riese im Nebel: fast nur Umriss, von der Sonne gestreift.
        al = smoothstep(uBoden.y, uBoden.x, vW.y);
        vec3 fern = uTief * 0.42 + uDunst * 0.16 + uMitte * 0.1 + uSonnenfarbe * (pow(max(d, 0.0), 1.5) * 0.16 + rand * 0.12) * ao;
        c = st > 1.5 && st < 2.5 ? c : mix(c * 0.8, fern, 0.72);
      }
      else c = dunst(c, vWeit, vW.y);
      if (uTon.a > 0.0) { c = uTon.rgb * (0.45 + 0.55 * max(dot(N, V), 0.0)) + rand * 0.5; al = uTon.a; }
      raus = vec4(ton(c), al);
    }
  `;

  // Himmel und Wolkenmeer, in einem Zug über das ganze Bild (nur wo nichts steht).
  const VOLL_VS = `${KOPF}
    out vec2 vP;
    void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0; vP = p; gl_Position = vec4(p, 0.99999, 1.0); }
  `;
  const HIMMEL_FS = `${KOPF}${FARBE}
    in vec2 vP; out vec4 raus;
    uniform sampler2D uWolken;
    uniform vec4 uSicht;    // Höhe des Horizonts (NDC), Breite je Höhe, Zeit, zurückgelegter Weg
    uniform vec4 uGestirn;  // Ort x, y; Grösse (negativ: Finsternis); Strahlen
    uniform vec4 uNacht;    // Sterne, Nordlicht, Regen, Blitz
    void main() {
      vec2 p = vec2(vP.x * uSicht.y, vP.y);
      float e = vP.y - uSicht.x, t = uSicht.z;
      vec3 c;
      // Getürmte Wolken am Horizont, drei Reihen hintereinander.
      vec2 g = p - vec2(uGestirn.x * uSicht.y, uSicht.x + uGestirn.y);
      float gd = length(g);
      vec3 schein = uSonnenfarbe * (0.32 * exp(-gd * 2.6) + 0.55 * exp(-gd * 9.0));
      c = mix(uHorizont, uMitte, smoothstep(-0.05, 0.42, e));
      c = mix(c, uOben, smoothstep(0.25, 1.05, e));
      if (e > -0.12) {
        if (uNacht.x > 0.0) {
          vec2 q = p * 34.0; vec2 z = floor(q); float h = fract(sin(dot(z, vec2(12.9898, 78.233))) * 43758.5453);
          vec2 o = vec2(fract(h * 57.3), fract(h * 91.7)) * 0.6 + 0.2;
          c += uNacht.x * step(0.86, h) * smoothstep(0.16, 0.0, length(fract(q) - o)) * (0.45 + 0.55 * sin(t * (1.0 + h * 3.0) + h * 40.0)) * smoothstep(0.0, 0.3, e) * 1.3;
        }
        if (uNacht.y > 0.0) {
          for (int i = 0; i < 2; i += 1) {
            float f = float(i);
            float n = texture(uWolken, vec2(p.x * 0.17 + t * 0.006 + f * 0.31, t * 0.011 + f * 0.5)).r;
            float n2 = texture(uWolken, vec2(p.x * 0.9 + n * 0.8 - t * 0.02, t * 0.017 + f * 0.2)).g;
            float y0 = 0.16 + f * 0.16 + (n - 0.5) * 0.75;
            float v = (e - y0);
            float band = smoothstep(0.0, 0.05, v) * exp(-max(v, 0.0) * (3.4 + f)) * (0.35 + 0.9 * n2);
            c += uNacht.y * band * mix(vec3(0.05, 0.95, 0.55), vec3(0.55, 0.18, 0.95), smoothstep(0.05, 0.55, v)) * 0.85;
          }
        }
        c += schein * (uGestirn.z < 0.0 ? 0.45 : 1.0);
        float kor = 1.0;
        if (uGestirn.z > 0.0) c += uSonnenfarbe * smoothstep(uGestirn.z, uGestirn.z * 0.92, gd) * 1.5;
        else if (uGestirn.z < 0.0) { float r = -uGestirn.z; kor = smoothstep(r * 0.97, r * 1.02, gd); c = mix(vec3(0.004, 0.002, 0.006), c, kor); c += kor * uSonnenfarbe * exp(-(gd - r) * 15.0) * (1.1 + 0.5 * texture(uWolken, vec2(atan(g.x, g.y) * 0.32, gd * 0.4 - t * 0.02)).g); }
        if (uGestirn.w > 0.0) { float a = atan(g.x, g.y) * 0.4774648; float s1 = texture(uWolken, vec2(a, t * 0.004)).g * texture(uWolken, vec2(a * 2.0 + 0.3, 0.7 - t * 0.006)).r; c += uSonnenfarbe * uGestirn.w * s1 * exp(-gd * 1.7) * 0.55 * kor; }
        for (int i = 0; i < 3; i += 1) {
          float f = float(i);
          float sk = 0.62 - f * 0.17;
          float x = p.x * sk * 0.5 + f * 0.37 + t * (0.0016 + 0.0012 * f);
          float n = texture(uWolken, vec2(x, 0.13 + f * 0.27)).r, fein = texture(uWolken, vec2(x * 4.0, e * 1.6 + f * 0.4)).g;
          float hoch = (0.15 - f * 0.072) + (n - 0.42) * (0.55 - f * 0.1) + (fein - 0.5) * 0.075;
          float a = smoothstep(0.0, 0.022, hoch - e);
          float tiefe = clamp((hoch - e) * 5.0, 0.0, 1.0);
          vec3 wk = mix(uWolke + schein * 0.9, mix(uTief, uDunst, 0.45), clamp(tiefe * 0.9 + (0.5 - fein) * 0.9, 0.0, 1.0));
          wk = mix(wk, uHorizont, 0.42 - f * 0.17);
          c = mix(c, wk, a * (0.9 + f * 0.05));
        }
      }
      if (e < 0.02) {
        // Das Wolkenmeer: Schicht über Schicht, von der Sonne gestreift.
        float k = 1.0 / (0.085 - min(e, 0.0));
        vec2 uv = vec2(p.x * k, k * 1.25) * 0.085 + vec2(0.0, uSicht.w * 0.0115);
        float a = texture(uWolken, uv * 0.55 + vec2(t * 0.0016, 0.0)).r;
        float b = texture(uWolken, uv * 1.7 - vec2(t * 0.0022, a * 0.12)).g;
        vec2 l = normalize(uSonne.xz + 0.001) * 0.026;
        float a2 = texture(uWolken, uv * 0.55 + vec2(t * 0.0016, 0.0) + l).r;
        float b2 = texture(uWolken, uv * 1.7 - vec2(t * 0.0022, a * 0.12) + l * 1.4).g;
        float dichte = a * 0.72 + b * 0.36;
        float hell = clamp(0.46 + (a - a2) * 3.6 + (b - b2) * 1.5 + (dichte - 0.5) * 0.9, 0.0, 1.25);
        vec3 wk = mix(uTief, uWolke, hell);
        wk = mix(uTief * 0.55, wk, smoothstep(0.2, 0.5, dichte));
        wk += uSonnenfarbe * pow(clamp(hell, 0.0, 1.0), 3.0) * 0.14;
        wk = mix(wk, uHorizont, smoothstep(5.5, 11.5, k) * 0.5);
        c = mix(c, wk, smoothstep(0.02, -0.06, e));
      }
      c += uNacht.w * vec3(0.30, 0.38, 0.55) * (0.35 + 0.65 * texture(uWolken, p * 0.3 + 0.2).r);
      raus = vec4(ton(c), 1.0);
    }
  `;

  // Leuchtpunkte, Staub und Splitter: Vierecke zur Kamera, je Stück ein Eintrag.
  const FUNKEN_VS = `${KOPF}${LAGE}
    layout(location=0) in vec2 aE; layout(location=1) in vec4 aOrt; layout(location=2) in vec4 aTon; layout(location=3) in vec2 aArt;
    out vec2 vL; out vec4 vT; flat out float vA;
    void main() {
      vec4 q = bild(aOrt.xyz);
      float c = cos(aArt.y), s = sin(aArt.y);
      vec2 e = aE; if (aArt.x > 2.5) e.x *= 0.09;
      e = vec2(e.x * c - e.y * s, e.x * s + e.y * c);
      q.xy += e * aOrt.w * vec2(uBlick.z, uBlick.w);
      vL = aE; vT = aTon; vA = aArt.x; gl_Position = q;
    }
  `;
  const FUNKEN_FS = `${KOPF}
    in vec2 vL; in vec4 vT; flat in float vA; out vec4 raus;
    uniform sampler2D uWolken;
    void main() {
      float d = length(vL);
      float a;
      if (vA < 0.5) a = exp(-d * d * 5.0) - 0.0067;
      else if (vA < 1.5) a = smoothstep(1.0, 0.0, d) * smoothstep(0.25, 0.75, texture(uWolken, vL * 0.13 + vT.xy).r + 0.32 - d * 0.35);
      else if (vA < 2.5) a = smoothstep(0.085, 0.0, abs(d - 0.86));
      else a = smoothstep(1.0, 0.1, abs(vL.y)) * smoothstep(1.0, 0.0, abs(vL.x));
      a = max(a, 0.0) * vT.a;
      // Vormultipliziert: Licht zählt dazu (Art 0, 2, 3), Staub deckt (Art 1).
      raus = vec4(vT.rgb * a, vA > 0.5 && vA < 1.5 ? a : 0.0);
    }
  `;
  // Regen, Schnee, Goldstaub: feste Stücke, die sich in einem Kasten vor der
  // Kamera im Kreis bewegen – gerechnet ganz auf der Grafikkarte.
  const WETTER_VS = `${KOPF}
    layout(location=0) in vec2 aE; layout(location=1) in vec4 aZ;
    uniform vec4 uW;        // Zeit, Regen, Schnee, Goldstaub
    uniform vec2 uGross;    // Breite je Höhe, zurückgelegter Weg
    out vec2 vL; out float vA; flat out float vR;
    void main() {
      float regen = uW.y;
      float t = uW.x;
      float tief = 0.35 + aZ.z * 0.95;
      vec2 v = mix(vec2(0.02 * (aZ.w - 0.5), -0.035 - 0.03 * aZ.w), vec2(-0.34, -2.9), regen) * (1.4 - 0.5 * aZ.z);
      vec2 p = fract(aZ.xy + v * t + vec2(sin(t * (0.4 + aZ.w) + aZ.x * 30.0) * 0.02 * (1.0 - regen), -uGross.y * 0.022 * (1.2 - aZ.z))) * 2.3 - 1.15;
      float gr = mix(0.0022 + 0.0034 * aZ.w * aZ.w, 0.0021, regen) / tief;
      vec2 e = aE * gr;
      if (regen > 0.5) { e.y *= 30.0; e.x += e.y * 0.117; }
      e.x /= uGross.x;
      vL = aE; vR = regen;
      vA = (regen > 0.5 ? 0.28 * regen : uW.z * 0.8 + uW.w * 0.8 * (0.45 + 0.55 * sin(t * (1.0 + 2.0 * aZ.w) + aZ.y * 40.0))) * smoothstep(1.15, 0.9, abs(p.y));
      gl_Position = vec4(p + e, -0.9, 1.0);
    }
  `;
  const WETTER_FS = `${KOPF}
    in vec2 vL; in float vA; flat in float vR; out vec4 raus; uniform vec3 uFarbe;
    void main() { float a = vA * (vR > 0.5 ? smoothstep(1.0, 0.0, abs(vL.x)) * smoothstep(1.0, 0.2, abs(vL.y)) : smoothstep(1.0, 0.2, length(vL))); raus = vec4(uFarbe * a, 0.0); }
  `;

  // Die zwei Texturen, einmal beim Laden gerechnet: Marmor (graue Adern, helle
  // Adern, Goldadern, Korn) und Wolken (Ballen, Fetzen, Risse, Korn). Beide
  // schliessen an sich selbst an.
  const BACK_FS = `${KOPF}
    in vec2 vP; out vec4 raus; uniform float uArt;
    float zz(vec2 p) { p = fract(p * vec2(0.1031, 0.1030) + 0.0137 * uArt); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
    float rausch(vec2 p, float m) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(mix(zz(mod(i, m)), zz(mod(i + vec2(1, 0), m)), f.x), mix(zz(mod(i + vec2(0, 1), m)), zz(mod(i + vec2(1, 1), m)), f.x), f.y); }
    float viel(vec2 p, float m) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i += 1) { s += a * rausch(p, m); p *= 2.0; m *= 2.0; a *= 0.5; p += 17.0; } return s; }
    float ballen(vec2 p, float m) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i += 1) { s += a * abs(rausch(p, m) * 2.0 - 1.0); p *= 2.0; m *= 2.0; a *= 0.5; p += 9.0; } return 1.0 - s; }
    vec2 zellen(vec2 p, float m) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y < 2; y += 1) for (int x = -1; x < 2; x += 1) { vec2 o = vec2(x, y), h = vec2(zz(mod(i + o, m)), zz(mod(i + o, m) + 51.0)); float d = length(o + h * 0.8 + 0.1 - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }
    void main() {
      vec2 u = vP * 0.5 + 0.5;
      if (uArt < 0.5) {
        vec2 w = vec2(viel(u * 4.0, 4.0), viel(u * 4.0 + 31.0, 4.0)) - 0.5;
        float a1 = 1.0 - abs(rausch(u * 3.0 + w * 3.4, 3.0) * 2.0 - 1.0), a2 = 1.0 - abs(rausch(u * 6.0 + w * 5.0 + 11.0, 6.0) * 2.0 - 1.0);
        float wolkig = viel(u * 3.0 + 5.0, 3.0);
        float r = pow(a1, 9.0) * 0.85 + pow(a2, 14.0) * 0.5 + (wolkig - 0.42) * 0.55;
        float b1 = 1.0 - abs(rausch(u * 4.0 + w * 4.2 + 23.0, 4.0) * 2.0 - 1.0);
        float g = pow(b1, 12.0) + pow(a2, 22.0) * 0.6 + (wolkig - 0.45) * 0.3;
        float c1 = 1.0 - abs(rausch(u * 2.0 + w * 4.6 + 47.0, 2.0) * 2.0 - 1.0);
        float gold = pow(c1, 34.0) * smoothstep(0.42, 0.58, viel(u * 4.0 + 71.0, 4.0));
        raus = vec4(clamp(vec3(r, g, gold), 0.0, 1.0), viel(u * 32.0, 32.0));
      } else {
        float b = ballen(u * 4.0, 4.0);
        float f = ballen(u * 8.0 + 13.0, 8.0) * 0.6 + viel(u * 6.0 + 3.0, 6.0) * 0.4;
        vec2 w = (vec2(viel(u * 8.0, 8.0), viel(u * 8.0 + 19.0, 8.0)) - 0.5) * 0.9;
        vec2 z = zellen(u * 7.0 + w, 7.0);
        raus = vec4(clamp((b - 0.42) * 1.9, 0.0, 1.0), clamp((f - 0.4) * 2.0, 0.0, 1.0), 1.0 - smoothstep(0.0, 0.11, z.y - z.x), viel(u * 16.0, 16.0));
      }
    }
  `;

  // ---------------------------------------------------------------------------
  // Das einfachere Bild ohne WebGL: dasselbe Brett in 2D
  // ---------------------------------------------------------------------------
  // Die Figuren malt einmal ein kleiner Rasterer aus denselben Netzen: Er
  // sortiert ihre Dreiecke nach der Tiefe und füllt sie, beleuchtet, in ein
  // Bild je Figur (beim Pferd je Haltung und Richtung, erst wenn nötig).
  const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.round(255 * clamp(v * k, 0, 1) ** 0.4545)).join(",")})`;
  function netzMalen(D, n, breit, { gross = 110, dreh = 0, knochen = null, stoffe = null } = {}) {
    const cw = Math.round(gross * 2.2), ch = Math.round(gross * 2.5);
    const cv = document.createElement("canvas");
    cv.width = cw; cv.height = ch;
    const c2 = cv.getContext("2d");
    const s = Math.sin(dreh), c = Math.cos(dreh), sn = view.sin, cs = view.cos;
    const T = [];
    const q = [0, 0, 0], m = [0, 0, 0];
    const haut = (o, ort) => {
      const v = [D[o], D[o + 1], D[o + 2]], w = ort ? 1 : 0;
      if (!knochen) return v;
      const a = D[o + 12 - (ort ? 0 : 3)] * 12, b = D[o + 13 - (ort ? 0 : 3)] * 12, g = D[o + 14 - (ort ? 0 : 3)];
      const r = [0, 0, 0];
      for (let i = 0; i < 3; i += 1) r[i] = [a, b].reduce((z, k, j) => z + (j ? 1 - g : g) * (knochen[k + i * 4] * v[0] + knochen[k + i * 4 + 1] * v[1] + knochen[k + i * 4 + 2] * v[2] + knochen[k + i * 4 + 3] * w), 0);
      return r;
    };
    const F = stoffe || [[0.035, 0.04, 0.06], [0.8, 0.46, 0.12], [1, 0.25, 0.04], [0.86, 0.85, 0.86]];
    for (let i = 0; i < n; i += 3) {
      const P2 = [];
      q.fill(0); m.fill(0);
      let tief = 0;
      for (let k = 0; k < 3; k += 1) {
        const o = (i + k) * breit;
        const v = haut(o, true), nn = haut(o + 3, false);
        const x = v[0] * c + v[2] * s, z = -v[0] * s + v[2] * c;
        const nx = nn[0] * c + nn[2] * s, nz = -nn[0] * s + nn[2] * c;
        P2.push(cw / 2 + x * gross, ch * 0.8 - (z * sn + v[1] * cs) * gross);
        tief += z * cs - v[1] * sn;
        q[0] += nx / 3; q[1] += nn[1] / 3; q[2] += nz / 3;
      }
      const licht = clamp(0.38 + 0.62 * (q[0] * -0.45 + q[1] * 0.75 + q[2] * -0.3), 0.1, 1.15);
      const st = D[i * breit + 10], ao = D[i * breit + 11];
      T.push({ P2, tief, f: rgb(F[st], st === 2 ? 1 : licht * (0.4 + 0.6 * ao) * (st === 0 ? 2.4 : 1)) });
    }
    T.sort((a, b) => b.tief - a.tief);
    c2.lineWidth = 0.7;
    for (const { P2, f } of T) {
      c2.fillStyle = f; c2.strokeStyle = f;
      c2.beginPath(); c2.moveTo(P2[0], P2[1]); c2.lineTo(P2[2], P2[3]); c2.lineTo(P2[4], P2[5]); c2.closePath();
      c2.fill(); c2.stroke();
    }
    return { cv, gross, ax: cw / 2, ay: ch * 0.8 };
  }

  function bildZweid(g) {
    const B = { ok: true, zweid: true };
    const figur = {}, pferde = new Map();
    let pferdD = null;
    let hinten = null, hintenK = "";
    const sprite = (art) => {
      if (!figur[art]) { const N = NETZE[art](); const M = netzPacken(N, 1, 1); figur[art] = netzMalen(M.daten, M.n, M.breit); }
      return figur[art];
    };
    function pferdBild(dreh, farbe = null) {
      const w = Math.round(dreh / (TAU / 16)) & 15;
      // Die Haltung in groben Stufen: Rumpf und ein Vorderbein genügen als Schlüssel.
      const key = `${w}|${Math.round(haltung[0] * 6)}|${Math.round(haltung[3] * 3)}|${Math.round(haltung[7] * 3)}|${farbe || ""}`;
      if (!pferde.has(key)) {
        if (pferde.size > 160) pferde.clear();
        if (!pferdD) pferdD = netzPacken(pferdNetz(), 1, 1, true);
        const s = farbe ? [farbe, farbe, farbe, farbe] : null;
        pferde.set(key, netzMalen(pferdD.daten, pferdD.n, pferdD.breit, { gross: 84, dreh: w * TAU / 16, knochen: knochenRechnen(), stoffe: s }));
      }
      return pferde.get(key);
    }
    function legen(b, x, y, z, m = 1, a = 1, w = 0) {
      const p = P(x, y, z), k = (p.s * m) / b.gross;
      g.globalAlpha = a;
      if (w) { g.save(); g.translate(p.x, p.y); g.rotate(w); g.drawImage(b.cv, -b.ax * k, -b.ay * k, b.cv.width * k, b.cv.height * k); g.restore(); }
      else g.drawImage(b.cv, p.x - b.ax * k, p.y - b.ay * k, b.cv.width * k, b.cv.height * k);
      g.globalAlpha = 1;
    }
    function hintergrund() {
      const { cssW, cssH } = view;
      const key = `${cssW}|${cssH}|${rgb(jetzt.horizont)}|${rgb(jetzt.oben)}`;
      if (key === hintenK) return;
      hintenK = key;
      hinten ||= document.createElement("canvas");
      hinten.width = Math.round(cssW / 2); hinten.height = Math.round(cssH / 2);
      const h = hinten.getContext("2d");
      const w = hinten.width, he = hinten.height, hz = he * (1 - view.horizont) / 2;
      let v = h.createLinearGradient(0, 0, 0, hz);
      v.addColorStop(0, rgb(jetzt.oben)); v.addColorStop(0.6, rgb(jetzt.mitte)); v.addColorStop(1, rgb(jetzt.horizont));
      h.fillStyle = v; h.fillRect(0, 0, w, hz + 1);
      v = h.createLinearGradient(0, hz, 0, he);
      v.addColorStop(0, rgb(jetzt.wolke)); v.addColorStop(1, rgb(jetzt.tief));
      h.fillStyle = v; h.fillRect(0, hz, w, he - hz);
      for (let i = 0; i < 70; i += 1) {
        const y = hz + (he - hz) * (i / 70) ** 1.6, r = w * (0.05 + 0.2 * (i / 70)) * (0.6 + hash01(i * 3.1));
        h.globalAlpha = 0.16;
        h.fillStyle = rgb(hash01(i * 7.7) > 0.5 ? jetzt.wolke : jetzt.tief);
        h.beginPath(); h.ellipse(hash01(i * 1.9) * w, y, r * 1.8, r * 0.5, 0, 0, TAU); h.fill();
      }
      h.globalAlpha = 1;
    }
    const ecke = new Float32Array(16);
    B.zeichnen = (geister) => {
      const { cssW, cssH, dpr } = view, t = state.zeit, S = state.S;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      hintergrund();
      g.drawImage(hinten, 0, 0, cssW, cssH);
      // Das Brett, von hinten nach vorn: Oberseite und Vorderkante.
      for (let i = PLAETZE - 1; i >= 0; i -= 1) {
        const r = r0Bild + i, d = r - kam.z;
        if (d > 20) continue;
        const stz = reihen[i * 4], auf = reihen[i * 4 + 1], beb = reihen[i * 4 + 2];
        for (let c = 0; c < kern.N; c += 1) {
          const q = (i * kern.N + c) * 4;
          if (!felder[q + 3]) continue;
          const h = hash01(c * 3.3 + r * 7.1);
          let y = -((1 - auf) ** 3) * 7, f = 0;
          if (stz >= 0) { f = Math.max(0, stz - h * 0.2); y -= 6.2 * f * f; } else if (beb > 0) y += Math.sin(t * 46 + h * 40) * 0.02 * beb;
          if (y < -9) continue;
          const kl = 0.472 * (1 - Math.min(0.5, f * 0.5));
          for (let k = 0; k < 8; k += 1) {
            const sx = k % 4 === 1 || k % 4 === 2 ? 1 : -1, sz = k % 4 > 1 ? 1 : -1;
            P(c - 3 + sx * kl, y - (k > 3 ? 0.3 : 0), r + sz * kl);
            ecke[k * 2] = pkt.x; ecke[k * 2 + 1] = pkt.y;
          }
          const dunkel = (c + r) % 2 !== 0;
          const grund = dunkel ? [0.07 + h * 0.03, 0.2 + h * 0.05, 0.24] : [0.7 + h * 0.12, 0.67 + h * 0.12, 0.64 + h * 0.1];
          const flaeche = (a, b, cc, e, farbe) => { g.fillStyle = farbe; g.beginPath(); g.moveTo(ecke[a * 2], ecke[a * 2 + 1]); g.lineTo(ecke[b * 2], ecke[b * 2 + 1]); g.lineTo(ecke[cc * 2], ecke[cc * 2 + 1]); g.lineTo(ecke[e * 2], ecke[e * 2 + 1]); g.closePath(); g.fill(); };
          flaeche(0, 1, 5, 4, rgb(grund, 0.35));
          const b = felder[q] / 255;
          flaeche(0, 1, 2, 3, rgb([lerp(grund[0], 0.62, b * 0.85), lerp(grund[1], 0.03, b * 0.85), lerp(grund[2], 0.03, b * 0.85)]));
          const z = felder[q + 1] / 255;
          if (z > 0) {
            P(c - 3, y, r);
            g.strokeStyle = g.fillStyle = "#4bfbe2";
            g.globalAlpha = Math.min(1, z * 2);
            g.lineWidth = Math.max(2, pkt.s * 0.07);
            g.beginPath(); g.ellipse(pkt.x, pkt.y, pkt.s * 0.31, pkt.s * 0.31 * view.sin, 0, 0, TAU);
            if (z > 0.5) { g.globalAlpha = 0.8; g.fill(); } else { g.stroke(); g.globalAlpha *= 0.25; g.fill(); }
            g.globalAlpha = 1;
          }
        }
        // Was auf dieser Reihe steht, davor alles von weiter vorn.
        for (let k = 0; k < Math.min(teileN, teile.length); k += 1) {
          const q = teile[k];
          if (Math.round(q.z) !== r || q.art === "pfeil") continue;
          legen(sprite(q.art), q.x, q.y, q.z, q.m, q.bruch ? Math.max(0, 1 - q.bruch * 2) : 1, q.kz);
        }
        for (const o of geister) if (Math.round(o.z) === r) { geistHaltung(o); legen(pferdBild(o.dreh, o.ton.slice(0, 3)), o.x, o.y, o.z, 1, 0.5); knochenRechnen(); }
        if (ross.sichtbar && ross.bruch < 0.4 && Math.round(ross.z) === r) {
          geistWeg();
          P(ross.x, 0, ross.z);
          g.globalAlpha = 0.35; g.fillStyle = "#05070f";
          g.beginPath(); g.ellipse(pkt.x, pkt.y, pkt.s * 0.34, pkt.s * 0.24, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
          legen(pferdBild(ross.dreh), ross.x, ross.y, ross.z, 1, 1 - ross.bruch * 2.5, ross.roll);
        }
      }
      for (let k = 0; k < Math.min(teileN, teile.length); k += 1) {
        const q = teile[k];
        if (q.art !== "pfeil") continue;
        P(q.x, 0.02, q.z);
        g.save(); g.translate(pkt.x, pkt.y); g.scale(pkt.s, pkt.s * view.sin); g.rotate(q.dreh);
        g.strokeStyle = q.glut > 0.6 ? "#ffb14a" : "rgba(255,120,60,0.5)"; g.lineWidth = 0.08;
        g.beginPath(); g.moveTo(-0.17, 0.08); g.lineTo(0, -0.1); g.lineTo(0.17, 0.08); g.stroke(); g.restore();
      }
      g.globalCompositeOperation = "lighter";
      for (const f of funken) {
        if (!f.an || f.art === 1) continue;
        const k = f.t / f.max;
        P(f.x, f.y, f.z);
        g.globalAlpha = (1 - k) * f.a;
        g.fillStyle = rgb(f.c);
        g.beginPath(); g.arc(pkt.x, pkt.y, Math.max(1, pkt.s * f.r * 0.6), 0, TAU); g.fill();
      }
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      if (state.blitz > 0) { g.fillStyle = `rgba(190,215,255,${0.28 * state.blitz})`; g.fillRect(0, 0, cssW, cssH); }
      if (S.aus) geistWeg();
    };
    B.messen = () => { if (canvas.width !== view.pw) canvas.width = view.pw; if (canvas.height !== view.ph) canvas.height = view.ph; };
    return B;
  }

  // ---------------------------------------------------------------------------
  // Die Fläche und die Kamera
  // ---------------------------------------------------------------------------
  // Die Kamera steht hinter und über ihm und schaut schräg hinab, damit die
  // Felder für den Finger gross bleiben. Weit vorne wölbt sich das Brett über
  // einen Kamm hinab; darüber steht der Himmel. Hochkant trägt die Breite des
  // Bilds das Brett, quer die Höhe.
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, grob: 1, fest: 0,
    hoch: true, sin: 0.77, cos: 0.64, d0: 20, s0: 50, py: 600, b0: 7, q: 0.03, F: 1000, horizont: 0.3,
  };
  const kam = { z: 0, z0: 0, y: 0, sx: 0, rx: 0, ry: 0 };
  const PLAETZE = 34;       // so viele Reihen hält das Netz des Bretts
  const HINTEN = 9;         // so viele davon hinter dem Springer

  function kameraLage() {
    const h = view.hoch;
    const { cssW, cssH, frei } = view;
    const neig = (h ? 50 : 45) * Math.PI / 180;
    view.sin = Math.sin(neig);
    view.cos = Math.cos(neig);
    view.d0 = h ? 18 : 15;
    // Hochkant füllt das Brett die Breite – aber unter ihm müssen noch gut
    // fünf Reihen Platz haben. Quer zählt nur die Höhe.
    const hoehe = cssH - frei * 0.5;
    view.s0 = h ? Math.min(cssW * 0.875 / 7, hoehe * 0.066) : Math.min(hoehe * 0.09, cssW / 9);
    view.py = cssH - view.s0 * view.sin * (h ? 5.15 : 3.2);
    view.b0 = h ? 7 : 5.5;
    view.q = h ? 0.034 : 0.036;
    view.F = view.s0 * view.d0;
    // Wo der Kamm liegt: der höchste Punkt, den das Brett im Bild erreicht.
    let oben = 1e9;
    for (let z = 4; z < 40; z += 0.5) oben = Math.min(oben, P(0, 0, z, 0).y);
    view.horizont = 1 - (2 * oben) / cssH;
  }
  // Ein Punkt der Welt (z in Reihen, von kamZ aus) im Bild, in CSS-Pixeln.
  const pkt = { x: 0, y: 0, s: 1 };
  function P(x, y, z, kamZ = kam.z) {
    const dz = z - kamZ;
    const b = Math.max(0, dz - view.b0);
    const h = y - view.q * b * b;
    const d = view.d0 + dz * view.cos - h * view.sin;
    const u = dz * view.sin + h * view.cos;
    pkt.x = view.cssW / 2 + (view.F * (x - kam.sx)) / d;
    pkt.y = view.py - (view.F * u) / d;
    pkt.s = view.F / d;
    return pkt;
  }

  // ---------------------------------------------------------------------------
  // Die Haltung des Pferdes: Winkel je Knochen (um die Querachse, im
  // Bogenmass), dazu Nicken und Stauchung des ganzen Körpers.
  // ---------------------------------------------------------------------------
  // Reihenfolge: Rumpf, Hals, Kopf, vorne links oben/unten, vorne rechts,
  // hinten links, hinten rechts, Schweif zweimal, Stauchung, Höhe.
  const HALTUNG = {
    steh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    huf: [0, -0.05, 0.12, -0.95, 1.5, 0.02, 0, 0.05, 0, -0.04, 0, 0.05, 0.05, 1, 0],
    hocke: [0.1, 0.3, -0.12, -0.55, 0.95, -0.5, 0.9, -0.5, 0.85, -0.45, 0.8, 0.25, 0.3, 0.86, -0.12],
    ab: [-0.5, -0.12, 0.15, -1.15, 1.5, -1.0, 1.55, 0.75, 0.1, 0.65, 0.2, -0.3, -0.2, 1.08, 0],
    flug: [-0.06, 0.12, -0.05, -1.35, 0.95, -1.15, 0.7, 0.95, 0.35, 0.8, 0.5, -0.65, -0.35, 1.03, 0],
    an: [0.36, -0.18, 0.12, -0.75, 0.15, -0.55, 0.1, -0.15, 0.95, -0.3, 1.0, -0.8, -0.3, 1.02, 0],
    steigen: [-0.85, -0.15, 0.5, -1.1, 1.7, -0.8, 1.6, 0.85, 0.05, 0.7, 0.15, 0.45, 0.2, 1.02, 0.02],
    fall: [0.5, -0.45, -0.3, -1.3, 0.8, -0.6, 1.4, 1.0, 0.6, 0.2, 1.2, -0.9, -0.5, 1, 0],
  };
  const HN = 15;
  const haltung = new Float32Array(HN);
  const haltungWeg = (a, b, k) => { const A = HALTUNG[a], B = HALTUNG[b]; for (let i = 0; i < HN; i += 1) haltung[i] = A[i] + (B[i] - A[i]) * k; };
  const haltungDazu = (b, k) => { const B = HALTUNG[b]; for (let i = 0; i < HN; i += 1) haltung[i] += (B[i] - haltung[i]) * k; };
  // Der Springer im Bild: Ort, Höhe, Drehung – aus dem Kern und dem Rest des
  // Bildes dazwischen gerechnet.
  const ross = { x: 0, y: 0, z: 0, dreh: 0.45, ziel: 0.45, kipp: 0, roll: 0, seitLandung: 9, steigt: -9, sichtbar: true, bruch: 0, tief: 0 };
  function rossStellen(dt) {
    const S = state.S, z = S.zug, t = state.zeit;
    const seit = t - state.landung;
    if (z) {
      const k = clamp((S.tick - z.t0 + state.rest / K.TAKT_MS) / K.SPRUNG, 0, 1);
      const e = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
      ross.x = lerp(z.c0, z.c, e) - 3;
      ross.z = lerp(z.r0, z.r, e);
      ross.y = 4 * k * (1 - k) * 1.05;
      ross.ziel = Math.atan2(z.c - z.c0, z.r - z.r0);
      if (k < 0.3) haltungWeg("hocke", "ab", k / 0.3);
      else if (k < 0.62) haltungWeg("ab", "flug", (k - 0.3) / 0.32);
      else haltungWeg("flug", "an", (k - 0.62) / 0.38);
    } else {
      ross.x = S.c - 3;
      ross.z = S.r;
      ross.y = 0;
      // Steht er, dreht er sich halb zur Seite: So sieht man ihn ganz.
      if (seit > 0.28) ross.ziel = Math.cos(ross.ziel) < -0.2 ? ross.ziel : (Math.sin(ross.ziel) >= 0 ? 1 : -1) * 0.62;
      const l = clamp(seit / 0.1, 0, 1), auf = clamp((seit - 0.07) / 0.22, 0, 1);
      haltungWeg("an", "hocke", l);
      haltungDazu("steh", auf * auf * (3 - 2 * auf));
      if (auf >= 1) {
        // Atmen, scharren, den Kopf werfen.
        const a = Math.sin(t * 2.1), scharr = Math.max(0, Math.sin(t * 1.3 + 0.6)) ** 6;
        haltungDazu("huf", scharr * 0.9);
        haltung[1] += a * 0.035; haltung[2] += Math.sin(t * 1.7 + 1) * 0.05 - scharr * 0.15;
        haltung[11] += Math.sin(t * 2.6) * 0.1; haltung[12] += Math.sin(t * 2.6 - 0.8) * 0.16;
        haltung[13] += a * 0.006;
        const auf2 = t - state.steigt;
        if (state.phase === "bereit" && auf2 > 0 && auf2 < 1.1) haltungDazu("steigen", Math.sin(Math.min(1, auf2 / 1.1) * Math.PI) ** 0.7);
        // Bebt der Boden, scheut er.
        const angst = clamp(1 - (S.r - S.kante) / 1.5, 0, 1);
        if (state.phase !== "bereit" && !state.endet && angst > 0) haltungDazu("steigen", angst * (0.75 + 0.25 * Math.sin(t * 9)));
      }
    }
    let dw = ross.ziel - ross.dreh;
    while (dw > Math.PI) dw -= TAU;
    while (dw < -Math.PI) dw += TAU;
    ross.dreh += dw * (1 - Math.exp(-dt * (z ? 34 : 7)));
    ross.kipp = 0; ross.roll = 0; ross.tief = 0; ross.bruch = 0; ross.sichtbar = true;
    // Das Ende: Er stürzt mit seinem Feld, oder er zerspringt.
    if (state.endet) {
      const s = t - state.endet;
      if (state.grund === "kante") {
        haltungWeg("steigen", "fall", clamp(s / 0.35, 0, 1));
        haltung[3] += Math.sin(s * 21) * 0.5; haltung[5] += Math.sin(s * 21 + 2) * 0.5; haltung[7] += Math.sin(s * 19 + 1) * 0.4; haltung[9] += Math.sin(s * 19 + 3) * 0.4;
        const f = Math.max(0, s - 0.12);
        ross.y = ross.y * 0 - 5.4 * f * f;
        ross.kipp = -f * f * 1.7 - f * 0.4;
        ross.roll = f * 0.7;
      } else if (state.grund !== "zeit") {
        const f = s - state.treffer;
        if (f < 0) haltungDazu("steigen", clamp(s / 0.12, 0, 1));
        else ross.bruch = f + 0.001;
      }
    }
  }
  const knochenRoh = new Float32Array(13 * 12);
  function knochenRechnen() {
    const M = knochenRoh;
    for (let j = 0; j < 13; j += 1) {
      const [e, p] = KNOCHEN[j];
      const a = haltung[j], c = Math.cos(a), s = Math.sin(a);
      // Drehen um die Querachse durch den Punkt p: y' = c y − s z, z' = s y + c z.
      const ty = p[1] - c * p[1] + s * p[2] + (j === 0 ? haltung[14] : 0), tz = p[2] - s * p[1] - c * p[2];
      const o = j * 12;
      if (e < 0) {
        M[o] = 1; M[o + 1] = 0; M[o + 2] = 0; M[o + 3] = 0;
        M[o + 4] = 0; M[o + 5] = c; M[o + 6] = -s; M[o + 7] = ty;
        M[o + 8] = 0; M[o + 9] = s; M[o + 10] = c; M[o + 11] = tz;
      } else {
        const q = e * 12;
        for (let i = 0; i < 3; i += 1) {
          const a0 = M[q + i * 4], a1 = M[q + i * 4 + 1], a2 = M[q + i * 4 + 2], a3 = M[q + i * 4 + 3];
          M[o + i * 4] = a0;
          M[o + i * 4 + 1] = a1 * c + a2 * s;
          M[o + i * 4 + 2] = -a1 * s + a2 * c;
          M[o + i * 4 + 3] = a1 * ty + a2 * tz + a3;
        }
      }
    }
    return M;
  }

  // ---------------------------------------------------------------------------
  // Was je Feld im Bild steht: bedroht, Ziel, Figur, da
  // ---------------------------------------------------------------------------
  const felder = new Uint8Array(kern.N * PLAETZE * 4);
  const glut = new Float32Array(kern.N * PLAETZE);
  const reihen = new Float32Array(PLAETZE * 4);
  const bruchZeit = new Float32Array(64), aufZeit = new Float32Array(64);
  let r0Bild = 0;
  function felderStellen() {
    const S = state.S, N = kern.N, t = state.zeit;
    const r0 = Math.floor(kam.z) - HINTEN;
    r0Bild = r0;
    glut.fill(0);
    const F = S.W.figuren;
    const rot = (c, r, wert) => { const i = (r - r0) * N + c; if (r >= r0 && r < r0 + PLAETZE && glut[i] < wert) glut[i] = wert; };
    // Am Ende zeigt sich nur noch, wer ihn schlug.
    if (state.endet) {
      const f = S.taeter;
      if (f && !f.weg && state.linie) for (const [c, r] of state.linie) rot(c, r, 1);
    } else if (state.phase !== "bereit" || state.zeit > 1) {
      for (let i = S.ab; i < F.length; i += 1) {
        const f = F[i];
        if (f.r0 > r0 + PLAETZE) break;
        if (f.weg) continue;
        const h = kern.hilfe(S, f);
        if (h <= 0.01) continue;
        const seit = f.auf >= 0 ? S.ms - f.auf : 0;
        // Vom Fuss der Figur aus breitet es sich über das Brett.
        kern.bedrohteFelder(S, f, (c, r, weit) => rot(c, r, h * clamp((seit - weit * 42) / 160, 0, 1)));
        // Gleich zieht sie: Was sie dann bedroht, glüht schon auf.
        const g = kern.gleichZieht(S, f);
        if (g > 0) kern.bedrohtGleich(S, f, (c, r) => rot(c, r, g * (0.45 + 0.25 * Math.sin(t * 24))));
      }
    }
    const zeigeZiele = !state.endet && state.phase !== "ende" && (state.phase !== "zuschauen");
    for (let i = 0; i < PLAETZE; i += 1) {
      const r = r0 + i, R = S.W.reihen.get(r), m = r & 63;
      const weg = r < S.kante;
      const o = i * 4;
      reihen[o] = weg ? Math.max(0, t - bruchZeit[m]) : -1;
      reihen[o + 1] = clamp((t - aufZeit[m]) / state.aufDauer, 0, 1);
      reihen[o + 2] = weg || state.phase === "bereit" ? 0 : clamp(1 - (r - S.kante) / 1.5, 0, 1);
      reihen[o + 3] = ((r % 64) + 64) % 64;
      const sicht = !R || reihen[o + 1] <= 0 || (weg && t - bruchZeit[m] > 1.9) ? 0 : 255;
      for (let c = 0; c < N; c += 1) {
        const q = (i * N + c) * 4;
        felder[q] = weg ? 0 : Math.round(clamp(glut[i * N + c], 0, 1) * 255);
        felder[q + 1] = 0;
        felder[q + 2] = R && !weg && (R.fig[c] || R.feld[c] === kern.SAEULE) ? 255 : 0;
        felder[q + 3] = R && R.feld[c] !== kern.LOCH ? sicht : 0;
      }
    }
    const setze = (c, r, w) => { const i = r - r0; if (i >= 0 && i < PLAETZE && c >= 0 && c < N) felder[(i * N + c) * 4 + 1] = w; };
    if (zeigeZiele) {
      const p = kern.absprung(S);
      const voll = S.schlange.length >= K.SCHLANGE;
      const an = state.phase === "bereit" ? clamp((t - state.bereitAb) / 0.35, 0, 1) : 1;
      for (let k = 0; k < 8; k += 1) {
        const c = p.c + kern.SPRUENGE[k][0], r = p.r + kern.SPRUENGE[k][1];
        if (kern.da(S, c, r) !== kern.FELD) continue;
        const i = (r - r0) * N + c;
        // Wo die Tönung warnt, tritt der Ring zurück.
        let w = (voll ? 0.4 : k < 4 ? 1 : 0.72) * (1 - 0.6 * (glut[i] || 0)) * an;
        if (state.taste && !passtTaste(k)) w *= 0.25;
        setze(c, r, Math.round(127 * w));
      }
    }
    // Wohin er unterwegs ist, und was er sich gemerkt hat.
    if (S.zug) setze(S.zug.c, S.zug.r, 255);
    if (S.schlange.length) { let c = S.zug ? S.zug.c : S.c, r = S.zug ? S.zug.r : S.r; for (const k of S.schlange) { c += kern.SPRUENGE[k][0]; r += kern.SPRUENGE[k][1]; setze(c, r, 235); } }
  }

  // ---------------------------------------------------------------------------
  // Was alles auf dem Brett steht – je Bild neu gesammelt, ohne neue Objekte
  // ---------------------------------------------------------------------------
  const teile = Array.from({ length: 150 }, () => ({ art: "", x: 0, y: 0, z: 0, m: 1, dreh: 0, kx: 0, kz: 0, bruch: 0, st: 1, glut: 0, sx: 0, sz: 0 }));
  let teileN = 0;
  const HOEHE = { b: 0.82, t: 0.7, l: 1.06, d: 1.3, k: 1.42, s: 1.08 };
  function teilNeu(art, x, y, z) {
    const q = teile[Math.min(teileN, teile.length - 1)];
    teileN += 1;
    q.art = art; q.x = x; q.y = y; q.z = z; q.m = 1; q.dreh = 0; q.kx = 0; q.kz = 0; q.bruch = 0; q.st = 1; q.glut = 0; q.sx = 0; q.sz = 0;
    return q;
  }
  // Wo eine Figur im Bild steht (gleitet sie, dann dazwischen).
  function figurOrt(f, aus) {
    const k = f.zieht && f.vc !== undefined ? clamp((state.S.ms + state.rest - f.seit) / K.GLEIT, 0, 1) : 1;
    const e = k * k * (3 - 2 * k);
    aus.x = (k < 1 ? lerp(f.vc, f.c, e) : f.c) - 3;
    aus.z = k < 1 ? lerp(f.vr, f.r, e) : f.r;
    return aus;
  }
  const stelle = { x: 0, z: 0 };
  function teileSammeln(dt) {
    teileN = 0;
    const S = state.S, t = state.zeit, N = kern.N;
    for (let i = 0; i < PLAETZE - 4; i += 1) {
      const r = r0Bild + i, R = S.W.reihen.get(r);
      if (!R || r < S.kante) continue;
      const m = r & 63;
      // Erst liegt die Platte, dann fällt die Figur darauf.
      const auf = (t - aufZeit[m]) / state.aufDauer - 0.75;
      if (auf <= 0) continue;
      const beben = reihen[i * 4 + 2];
      for (let c = 0; c < N; c += 1) {
        if (R.feld[c] === kern.SAEULE) {
          const q = teilNeu("saeule", c - 3, sturzHoehe(auf), r);
          q.dreh = (c * 37 + r * 11) % 6; q.kx = Math.sin(t * 37 + c) * 0.03 * beben;
        }
        const f = R.fig[c];
        if (!f || f.weg || (state.endet && f === S.amBoden)) continue;
        if (state.endet && f === S.taeter && state.grund !== "kante") { taeterStellen(f); continue; }
        figurOrt(f, stelle);
        const q = teilNeu(f.art, stelle.x, sturzHoehe(auf), stelle.z);
        const dx = ross.x - stelle.x, dz = ross.z - stelle.z;
        // Sie drehen sich nach ihm um.
        const ziel = dz > 0.4 ? Math.atan2(-dx, dz) * -0.5 : clamp(Math.atan2(-dx, -dz), -1.1, 1.1);
        if (f.blick === undefined) f.blick = 0;
        f.blick += (ziel - f.blick) * (1 - Math.exp(-dt * 5));
        q.dreh = f.blick;
        q.kx = Math.sin(t * 41 + c) * 0.035 * beben;
        // Kurz bevor sie zieht, zittert sie.
        if (f.zieht) { const rest = f.T - ((S.ms + f.off) % f.T); if (rest < 420 && state.phase !== "bereit") { q.kz = Math.sin(t * 55) * 0.045 * (1 - rest / 420); q.glut = 0.4 * (1 - rest / 420); } if (S.ms - f.seit < K.GLEIT) q.kx = -0.14; }
        const h = kern.hilfe(S, f);
        const nah = r - S.hoch < 9 ? 1 : 0.35;
        f.glut = f.glut === undefined ? 0 : f.glut + ((0.45 * nah + 0.55 * h) - f.glut) * (1 - Math.exp(-dt * 6));
        q.glut = Math.min(1.4, q.glut + f.glut);
        if (f.art === "k") q.m = 1.04;
        if (f.zieht && state.phase !== "bereit" && r - S.hoch < 10) bahnStellen(f);
      }
    }
    // Was zersprungen ist oder mit dem Brett stürzt.
    for (let i = state.truemmer.length - 1; i >= 0; i -= 1) {
      const u = state.truemmer[i], s = t - u.t0;
      if (s > (u.sturz ? 1.8 : 1.1)) { state.truemmer.splice(i, 1); continue; }
      const q = teilNeu(u.art, u.x, 0, u.z);
      q.dreh = u.dreh;
      if (s < 0) { q.glut = 1; continue; }
      if (u.sturz) { const f = Math.max(0, s - 0.08); q.y = -6 * f * f; q.kx = -f * f * 1.5 - f * 0.3; q.kz = f * u.sx; } else { q.bruch = s + 0.001; q.sx = u.sx; q.sz = u.sz; q.glut = Math.max(0, 1.2 - s * 2); }
    }
  }
  // Die Winkel am Boden, bis dorthin, wo sie als Nächstes steht: Sie füllen
  // sich, bis sie zieht.
  function bahnStellen(f) {
    const heim = f.c === f.c0 && f.r === f.r0;
    const zc = heim ? f.c1 : f.c0, zr = heim ? f.r1 : f.r0;
    const dc = zc - f.c, dr = zr - f.r, n = Math.max(Math.abs(dc), Math.abs(dr)) * 2;
    const voll = 1 - (f.T - ((state.S.ms + f.off) % f.T)) / f.T;
    for (let i = 1; i <= n; i += 1) {
      const q = teilNeu("pfeil", f.c - 3 + (dc * i) / n, 0, f.r + (dr * i) / n);
      q.dreh = Math.atan2(dc, dr);
      const an = clamp(voll * (n + 1) - i + 0.5, 0, 1);
      q.glut = 0.14 + 0.9 * an;
      q.m = 0.85 + 0.35 * an;
    }
  }
  const sturzHoehe = (a) => { const f = 1 - clamp(a / 0.35, 0, 1); return f * f * 3.4 + (a > 0.35 && a < 0.6 ? Math.sin((a - 0.35) / 0.25 * Math.PI) * 0.03 : 0); };
  // Wer ihn schlug, kommt auf sein Feld: Er gleitet (der Springer springt).
  function taeterStellen(f) {
    const s = state.zeit - state.endet;
    const k = clamp((s - 0.1) / Math.max(0.05, state.treffer - 0.1), 0, 1), e = k * k;
    const zx = state.S.c - 3, zz = state.S.r;
    const q = teilNeu(f.art, lerp(f.c - 3, zx, e), f.art === "s" ? 4 * k * (1 - k) * 0.9 : 0, lerp(f.r, zz, e));
    q.dreh = Math.atan2(-(zx - (f.c - 3)), -(zz - f.r)) || 0;
    q.kx = k > 0 && k < 1 ? 0.2 * k : 0;
    q.glut = 1.5;
  }

  // Die Riesen im Nebel: dieselben Figuren, haushoch, bis zur Brust in Wolken.
  const RIESEN = ["k", "t", "d", "s", "l", "d", "t", "k", "l", "s"];
  function riese(k, aus) {
    const art = RIESEN[((k % 10) + 10) % 10], s = k % 2 ? 1 : -1;
    const h = hash01(k * 3.7), h2 = hash01(k * 9.1);
    aus.art = art;
    aus.z = 8 + k * 7.5;
    aus.m = (view.hoch ? 4.6 : 6.2) + h * 1.6;
    aus.x = s * ((view.hoch ? 6.2 : 9.2) + h2 * (view.hoch ? 1.2 : 4));
    aus.y = -(view.hoch ? 5 : 6) - h * 1.5;
    aus.dreh = s * 0.35;
    return aus;
  }

  // ---------------------------------------------------------------------------
  // Leuchtpunkte, Staub und Splitter (fest gedeckelt, wiederverwendet)
  // ---------------------------------------------------------------------------
  const FUNKEN = 260;
  const funken = Array.from({ length: FUNKEN }, () => ({ an: false, art: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, zug: 0, r: 0, r1: 0, t: 0, max: 1, a: 1, c: null, w: 0, dw: 0 }));
  let funkenPlatz = 0;
  const GLUTROT = [1, 0.28, 0.06], GOLDLICHT = [1, 0.72, 0.3], TUERKIS = [0.2, 1, 0.9], STAUB = [0.86, 0.84, 0.9], WEISSLICHT = [1, 0.97, 0.9];
  function funke(art, x, y, z, vx, vy, vz, r, max, c, { g = 0, zug = 0, r1 = 0, a = 1, w = 0, dw = 0 } = {}) {
    const f = funken[funkenPlatz];
    funkenPlatz = (funkenPlatz + 1) % FUNKEN;
    f.an = true; f.art = art; f.x = x; f.y = y; f.z = z; f.vx = vx; f.vy = vy; f.vz = vz; f.r = r; f.r1 = r1 || r; f.t = 0; f.max = max; f.c = c; f.g = g; f.zug = zug; f.a = a; f.w = w; f.dw = dw;
  }
  function funkenTakt(dt) {
    for (const f of funken) {
      if (!f.an) continue;
      f.t += dt;
      if (f.t >= f.max) { f.an = false; continue; }
      const b = Math.exp(-dt * f.zug);
      f.vy -= f.g * dt;
      f.vx *= b; f.vy *= b; f.vz *= b;
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      f.w += f.dw * dt;
      if (f.g > 0 && f.y < 0.03 && f.vy < 0) { f.y = 0.03; f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; }
    }
  }
  const streu = (n) => (Math.random() - 0.5) * 2 * n;
  function staubStoss(x, z, n, kraft = 1) {
    for (let i = 0; i < n; i += 1) {
      const w = (i / n) * TAU + Math.random() * 0.5;
      funke(1, x + Math.sin(w) * 0.25, 0.08, z + Math.cos(w) * 0.25, Math.sin(w) * 1.5 * kraft, 0.25 + Math.random() * 0.3, Math.cos(w) * 1.5 * kraft, 0.16, 0.5 + Math.random() * 0.25, STAUB, { zug: 4, r1: 0.42, a: 0.34 });
    }
  }
  function glutStoss(x, y, z, n, kraft = 1, c = GLUTROT) {
    for (let i = 0; i < n; i += 1) funke(0, x + streu(0.15), y + streu(0.25), z + streu(0.15), streu(2.4) * kraft, 1 + Math.random() * 3.2 * kraft, streu(2.4) * kraft, 0.05 + Math.random() * 0.05, 0.45 + Math.random() * 0.5, c, { g: 6.5, zug: 0.8, r1: 0.015 });
  }

  // ---------------------------------------------------------------------------
  // Das Bild in WebGL 2
  // ---------------------------------------------------------------------------
  function bildGl(gl) {
    const B = { gl, ok: true, spiegel: true };
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [art, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(art);
        gl.shaderSource(s, text.replace(/^\s*#version/, "#version"));
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Schattierer: ${gl.getShaderInfoLog(s)}`);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Schattierer: ${gl.getProgramInfoLog(p)}`);
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i += 1) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ""); u[name] = gl.getUniformLocation(p, name); }
      gl.useProgram(p);
      ["uMarmor", "uWolken", "uFelder"].forEach((name, i) => { if (u[name]) gl.uniform1i(u[name], i); });
      return { p, u };
    };
    const brettP = prog(BRETT_VS, BRETT_FS), figurP = prog(figurVs(false), FIGUR_FS), pferdP = prog(figurVs(true), FIGUR_FS);
    const himmelP = prog(VOLL_VS, HIMMEL_FS), funkenP = prog(FUNKEN_VS, FUNKEN_FS), wetterP = prog(WETTER_VS, WETTER_FS);

    // Die Texturen backen.
    const back = prog(VOLL_VS, BACK_FS);
    const leer = gl.createVertexArray();
    const textur = (n, art) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, n, n);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST);
      gl.useProgram(back.p);
      gl.uniform1f(back.u.uArt, art);
      gl.bindVertexArray(leer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(f);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const marmorT = textur(512, 0), wolkenT = textur(512, 1);
    const felderT = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, felderT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, kern.N, PLAETZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, felder);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wolkenT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, marmorT);

    const puffer = (daten, art = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, daten, art); return b; };
    const eingang = (ort, n, breit, ab, je = 0) => { gl.enableVertexAttribArray(ort); gl.vertexAttribPointer(ort, n, gl.FLOAT, false, breit * 4, ab * 4); if (je) gl.vertexAttribDivisor(ort, je); };

    // Eine Platte: oben mit Fase, Seiten, Unterseite. Zuerst die Oberseite –
    // sie allein malt die Schablone für Spiegelung und Schatten.
    const brettV = gl.createVertexArray();
    let obenN = 0, platteN = 0;
    {
      const D = [];
      const v = (p, n) => D.push(...p, ...n);
      const vier = (a, b, c, d, n) => { for (const p of [a, b, c, a, c, d]) v(p, n); };
      const o = 0.468, i = 0.492, f = -0.024, u = -0.36, k = 0.44;
      vier([-o, 0, -o], [-o, 0, o], [o, 0, o], [o, 0, -o], [0, 1, 0]);
      obenN = 6;
      const q = Math.SQRT1_2;
      const seite = (dx, dz) => {
        const p = (r, y, s) => [dx * r + dz * s * r, y, dz * r - dx * s * r];
        const g = (r1, y1, r2, y2, n) => { const a = p(r1, y1, -1), b = p(r1, y1, 1), c = p(r2, y2, 1), d = p(r2, y2, -1); for (const x of [a, d, c, a, c, b]) v(x, n); };
        g(o, 0, i, f, [dx * q, q, dz * q]);
        g(i, f, i, u * 0.6, [dx, 0, dz]);
        g(i, u * 0.6, k, u, [dx * 0.9, -0.42, dz * 0.9]);
      };
      seite(1, 0); seite(-1, 0); seite(0, 1); seite(0, -1);
      vier([-k, u, -k], [k, u, -k], [k, u, k], [-k, u, k], [0, -1, 0]);
      platteN = D.length / 6;
      gl.bindVertexArray(brettV);
      puffer(new Float32Array(D));
      eingang(0, 3, 6, 0); eingang(1, 3, 6, 3);
      const I = [];
      for (let r = 0; r < PLAETZE; r += 1) for (let c = 0; c < kern.N; c += 1) I.push(c, r);
      puffer(new Float32Array(I));
      eingang(2, 2, 2, 0, 1);
    }
    // Die Figuren.
    const netze = {};
    const netzLaden = (name, N, stuecke, haut) => {
      const M = netzPacken(N, stuecke, name.length * 977 + name.charCodeAt(0) * 31, haut);
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      puffer(M.daten);
      eingang(0, 3, M.breit, 0); eingang(1, 3, M.breit, 3); eingang(2, 4, M.breit, 6); eingang(3, 2, M.breit, 10);
      if (haut) eingang(4, 3, M.breit, 12);
      netze[name] = { vao, n: M.n };
    };
    for (const [name, bau] of Object.entries(NETZE)) netzLaden(name, bau(), 20, false);
    netzLaden("pferd", pferdNetz(), 26, true);
    // Vierecke für Funken und Wetter.
    const eckig = puffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
    const funkenV = gl.createVertexArray(), funkenD = new Float32Array(420 * 10);
    gl.bindVertexArray(funkenV);
    gl.bindBuffer(gl.ARRAY_BUFFER, eckig); eingang(0, 2, 2, 0);
    const funkenB = puffer(funkenD, gl.DYNAMIC_DRAW);
    eingang(1, 4, 10, 0, 1); eingang(2, 4, 10, 4, 1); eingang(3, 2, 10, 8, 1);
    const wetterV = gl.createVertexArray();
    gl.bindVertexArray(wetterV);
    gl.bindBuffer(gl.ARRAY_BUFFER, eckig); eingang(0, 2, 2, 0);
    const WN = 110;
    puffer(new Float32Array(Array.from({ length: WN * 4 }, (_, i) => hash01(i * 1.37 + 5))));
    eingang(1, 4, 4, 0, 1);
    gl.bindVertexArray(null);

    // Was alle Schattierer brauchen.
    const F3 = { uSonne: "sonne", uSonnenfarbe: "farbeKraft", uOben: "oben", uMitte: "mitte", uHorizont: "horizont", uHimmelslicht: "himmelKraft", uWolke: "wolke", uTief: "tief", uDunst: "dunst" };
    const mitKraft = { farbeKraft: [0, 0, 0], himmelKraft: [0, 0, 0] };
    const lage = { kam: new Float32Array(4), blick: new Float32Array(4), lage: new Float32Array(4) };
    function an(P0) {
      gl.useProgram(P0.p);
      const u = P0.u;
      if (u.uKam) gl.uniform4fv(u.uKam, lage.kam);
      if (u.uBlick) gl.uniform4fv(u.uBlick, lage.blick);
      if (u.uLage) gl.uniform4fv(u.uLage, lage.lage);
      for (const n in F3) if (u[n]) gl.uniform3fv(u[n], mitKraft[F3[n]] || jetzt[F3[n]]);
      if (u.uBlitz) gl.uniform1f(u.uBlitz, state.blitz);
    }
    const tonJs = (c) => { const x = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return clamp(x, 0, 1) ** 0.4545; };

    // Die Figuren in einem von vier Durchgängen: gespiegelt (−1), als
    // Schatten (2), aufrecht (1).
    function figuren(art) {
      an(figurP);
      const u = figurP.u;
      gl.uniform4f(u.uTon, 0, 0, 0, 0);
      gl.uniform2f(u.uBoden, 99, 99);
      let netz = "";
      for (let i = 0; i < Math.min(teileN, teile.length); i += 1) {
        const q = teile[i];
        // Spiegelbild und Schatten nur dort, wo man sie noch sieht.
        if (art !== 1 && (q.y < -0.3 || q.y > 3 || q.art === "pfeil" || q.z - kam.z > (art === 2 ? 14 : 10))) continue;
        if (q.art !== netz) { netz = q.art; gl.bindVertexArray(netze[netz].vao); }
        gl.uniform4f(u.uOrt, q.x, q.y, q.z - kam.z0, q.m);
        gl.uniform4f(u.uStand, Math.sin(q.dreh), Math.cos(q.dreh), q.kx, q.kz);
        gl.uniform4f(u.uArt, art === -1 ? -1 : 1, art === 2 ? 1 : 0, q.bruch, q.st);
        gl.uniform3f(u.uSchub, q.sx, 0, q.sz);
        gl.uniform1f(u.uGlut, q.glut);
        gl.drawArrays(gl.TRIANGLES, 0, netze[netz].n);
      }
    }
    function pferd(art, o = ross, ton = null) {
      an(pferdP);
      const u = pferdP.u;
      if (ton) gl.uniform4f(u.uTon, ton[0], ton[1], ton[2], ton[3]); else gl.uniform4f(u.uTon, 0, 0, 0, 0);
      gl.uniform2f(u.uBoden, 99, 99);
      gl.uniform4fv(u.uKnochen, knochenRoh);
      gl.uniform4f(u.uOrt, o.x, o.y, o.z - kam.z0, 1.14);
      gl.uniform4f(u.uStand, Math.sin(o.dreh), Math.cos(o.dreh), o.kipp || 0, o.roll || 0);
      gl.uniform4f(u.uArt, art === -1 ? -1 : 1, art === 2 ? 1 : 0, ton ? 0 : o.bruch, haltung[13]);
      gl.uniform3f(u.uSchub, state.schubX, 0, state.schubZ);
      gl.uniform1f(u.uGlut, 0);
      gl.bindVertexArray(netze.pferd.vao);
      gl.drawArrays(gl.TRIANGLES, 0, netze.pferd.n);
    }
    function brett(nurOben) {
      an(brettP);
      const u = brettP.u;
      gl.uniform4fv(u.uReihe, reihen);
      gl.uniform1f(u.uR0, r0Bild - kam.z0);
      gl.uniform4fv(u.uTritt, state.tritt);
      gl.uniform4fv(u.uWelle, state.welle);
      gl.uniform3fv(u.uWellenfarbe, state.wellenfarbe);
      gl.uniform1f(u.uSpiegelung, B.spiegel ? 1 : 0);
      gl.bindVertexArray(brettV);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, nurOben ? obenN : platteN, kern.N * PLAETZE);
    }

    let fN = 0;
    const punkt = (art, x, y, z, r, c, a, w = 0) => {
      if (fN >= 420) return;
      const o = fN * 10;
      funkenD[o] = x; funkenD[o + 1] = y; funkenD[o + 2] = z - kam.z0; funkenD[o + 3] = r;
      funkenD[o + 4] = c[0]; funkenD[o + 5] = c[1]; funkenD[o + 6] = c[2]; funkenD[o + 7] = a; funkenD[o + 8] = art; funkenD[o + 9] = w;
      fN += 1;
    };
    function lichter() {
      fN = 0;
      const t = state.zeit;
      // Der Schein um die Augen.
      for (let i = 0; i < Math.min(teileN, teile.length); i += 1) {
        const q = teile[i], h = HOEHE[q.art];
        if (!h || q.glut < 0.05 || q.bruch > 0.4 || q.y > 1) continue;
        const s = Math.sin(q.dreh), c = Math.cos(q.dreh);
        punkt(0, q.x - s * 0.2, q.y + h, q.z - c * 0.2, 0.3 + 0.16 * q.glut, GLUTROT, 0.42 * q.glut * (0.9 + 0.1 * Math.sin(t * 7 + i)));
      }
      // Die Tore: ein Vorhang aus Licht, und Glut in den Schalen.
      for (const T of state.tore) {
        const d = T.r - kam.z;
        if (d < -8 || d > 22) continue;
        for (const s of [-1, 1]) punkt(0, s * 2.35, 3.05, T.r, 0.75 + 0.06 * Math.sin(t * 9 + s), GOLDLICHT, 0.75), punkt(0, s * 2.35, 3.1, T.r, 0.3, WEISSLICHT, 0.8);
      }
      for (const f of funken) {
        if (!f.an) continue;
        const k = f.t / f.max;
        punkt(f.art, f.x, f.y, f.z, f.r + (f.r1 - f.r) * k, f.c, f.a * (f.art === 1 ? Math.min(1, k * 8) * (1 - k) : 1 - k * k), f.w);
      }
      if (!fN) return;
      gl.useProgram(funkenP.p);
      gl.uniform4fv(funkenP.u.uKam, lage.kam); gl.uniform4fv(funkenP.u.uBlick, lage.blick); gl.uniform4fv(funkenP.u.uLage, lage.lage);
      gl.bindVertexArray(funkenV);
      gl.bindBuffer(gl.ARRAY_BUFFER, funkenB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, funkenD, 0, fN * 10);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fN);
    }

    B.zeichnen = (geister) => {
      if (gl.isContextLost()) return;
      const { pw, ph, cssW, cssH } = view;
      const t = state.zeit;
      kam.z0 = Math.floor(kam.z);
      lage.kam.set([kam.rx, kam.y, kam.z - kam.z0, kam.z - kam.z0 + view.b0]);
      // Die Kamera sitzt d0 hinter dem Punkt, auf den sie schaut.
      lage.kam[1] += view.d0 * view.sin; lage.kam[2] -= view.d0 * view.cos;
      lage.blick.set([view.sin, view.cos, (2 * view.F) / cssW, (2 * view.F) / cssH]);
      lage.lage.set([0, 1 - (2 * (view.py + kam.ry)) / cssH, view.q, t]);
      for (let i = 0; i < 3; i += 1) { mitKraft.farbeKraft[i] = jetzt.sonnenfarbe[i] * jetzt.kraft; mitKraft.himmelKraft[i] = jetzt.himmelslicht[i] * jetzt.licht * 1.5; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pw, ph);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, felderT);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, kern.N, PLAETZE, gl.RGBA, gl.UNSIGNED_BYTE, felder);
      gl.activeTexture(gl.TEXTURE0);
      const hg = [0, 1, 2].map((i) => tonJs(jetzt.mitte[i] * 0.55 + jetzt.horizont[i] * 0.3 + jetzt.oben[i] * 0.2));
      gl.clearColor(hg[0], hg[1], hg[2], 1);
      gl.clearStencil(0); gl.clearDepth(1);
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(255);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.STENCIL_TEST);
      // 1. Die Oberseiten des Bretts: nur in die Schablone.
      gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      gl.colorMask(false, false, false, false); gl.depthMask(false);
      brett(true);
      gl.colorMask(true, true, true, true); gl.depthMask(true);
      // 2. Was sich im Marmor spiegelt.
      if (B.spiegel) {
        gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        figuren(-1);
        if (ross.sichtbar && ross.y > -0.2) pferd(-1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      // 3. Das Brett darüber, ein wenig durchsichtig.
      gl.disable(gl.STENCIL_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      brett(false);
      // 4. Die Schatten: jeder Bildpunkt nur einmal.
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.depthMask(false);
      figuren(2);
      if (ross.sichtbar && ross.y > -0.05 && ross.bruch < 0.5) pferd(2);
      gl.depthMask(true);
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
      // 5. Die Figuren, die Tore, das Pferd.
      figuren(1);
      for (const T of state.tore) {
        const d = T.r - kam.z;
        if (d < -10 || d > 24) continue;
        const u = figurP.u;
        gl.bindVertexArray(netze.pfeiler.vao);
        const f = T.r < state.S.kante ? Math.max(0, t - bruchZeit[T.r & 63]) : 0;
        const auf = 1 - clamp((t - aufZeit[T.r & 63]) / state.aufDauer, 0, 1);
        for (const s of [-1, 1]) {
          gl.uniform4f(u.uOrt, s * 2.35, -0.5 - 5.5 * f * f - auf * auf * 9, T.r - kam.z0, 1);
          gl.uniform4f(u.uStand, 0, 1, -f * f, f * 0.3 * s);
          gl.uniform4f(u.uArt, 1, 0, 0, 1); gl.uniform3f(u.uSchub, 0, 0, 0); gl.uniform1f(u.uGlut, 0);
          gl.drawArrays(gl.TRIANGLES, 0, netze.pfeiler.n);
        }
      }
      if (ross.sichtbar && ross.bruch < 1.1) pferd(1);
      // 6. Himmel und Wolkenmeer, wo nichts steht.
      an(himmelP);
      {
        const u = himmelP.u;
        gl.uniform4f(u.uSicht, view.horizont + 0.02 + (2 * kam.ry) / cssH * -1, cssW / cssH, t, kam.z);
        gl.uniform4f(u.uGestirn, jetzt.bild[0], jetzt.bild[1] * (view.hoch ? 0.95 : 0.85), jetzt.scheibe * (view.hoch ? 1.15 : 1.5), jetzt.strahlen);
        gl.uniform4f(u.uNacht, jetzt.sterne, jetzt.aurora, jetzt.regen, state.blitz);
        gl.bindVertexArray(leer);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // 7. Die Riesen im Nebel, Lichter und Wetter.
      gl.enable(gl.BLEND); gl.depthMask(true);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      an(figurP);
      {
        const u = figurP.u;
        gl.uniform4f(u.uTon, 0, 0, 0, 0);
        const k0 = Math.floor((kam.z - 14) / 7.5);
        for (let k = k0 + 6; k >= k0; k -= 1) {
          const q = riese(k, riesenTeil);
          gl.uniform2f(u.uBoden, q.y + 1.05 * q.m, q.y + 0.35 * q.m);
          gl.uniform4f(u.uOrt, q.x, q.y, q.z - kam.z0, q.m);
          gl.uniform4f(u.uStand, Math.sin(q.dreh), Math.cos(q.dreh), 0, 0);
          gl.uniform4f(u.uArt, 1, 0, 0, 1); gl.uniform3f(u.uSchub, 0, 0, 0);
          gl.uniform1f(u.uGlut, 0.9);
          gl.bindVertexArray(netze[q.art].vao);
          // Zuerst nur die Tiefe: So scheint nichts durch ihn hindurch.
          gl.colorMask(false, false, false, false);
          gl.drawArrays(gl.TRIANGLES, 0, netze[q.art].n);
          gl.colorMask(true, true, true, true);
          gl.drawArrays(gl.TRIANGLES, 0, netze[q.art].n);
        }
      }
      for (const o of geister) { geistHaltung(o); knochenRechnen(); pferd(1, o, o.ton); }
      gl.depthMask(false);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      lichter();
      if (!ruhig()) {
        gl.useProgram(wetterP.p);
        gl.uniform4f(wetterP.u.uW, t, jetzt.regen > 0.5 ? jetzt.regen : 0, jetzt.regen > 0.5 ? 0 : jetzt.sterne * 0.8 * (1 - jetzt.strahlen), jetzt.regen > 0.5 ? 0 : jetzt.strahlen);
        gl.uniform2f(wetterP.u.uGross, cssW / cssH, kam.z);
        const c = jetzt.regen > 0.5 ? jetzt.wolke : jetzt.sonnenfarbe;
        gl.uniform3f(wetterP.u.uFarbe, tonJs(c[0]), tonJs(c[1]), tonJs(c[2]));
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(wetterV);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, WN);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.bindVertexArray(null);
      gl.depthMask(true);
    };
    B.messen = () => { if (canvas.width !== view.pw) canvas.width = view.pw; if (canvas.height !== view.ph) canvas.height = view.ph; };
    return B;
  }
  const riesenTeil = {};

  // ---------------------------------------------------------------------------
  // Texte im Bild: Ansagen oben, Punkte am Ort (als Elemente, nicht gemalt)
  // ---------------------------------------------------------------------------
  let ansageEl = null, ansageBis = 0;
  const plus = [];
  let plusPlatz = 0;
  function ansagen(text, lang = 2.8) {
    if (!ansageEl) return;
    ansageEl.textContent = text;
    ansageEl.classList.add("is-an");
    ansageBis = state.zeit + lang;
  }
  function plusZeigen(text, x, y, z, art = "") {
    if (!plus.length) return;
    const el = plus[plusPlatz];
    plusPlatz = (plusPlatz + 1) % plus.length;
    P(x, y, z);
    el.textContent = text;
    el.className = `rsp-plus${art ? ` is-${art}` : ""}`;
    el.style.left = `${Math.round(clamp(pkt.x, 34, view.cssW - 34))}px`;
    el.style.top = `${Math.round(clamp(pkt.y, view.frei + 30, view.cssH - 20))}px`;
    // Neu anstossen, auch wenn dieselbe Klasse schon lief.
    void el.offsetWidth;
    el.classList.add("is-an");
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  function welle(x, z, farbe, st = 1, v = 9, dauer = 0.9) {
    if (state.wellen.length > 2) state.wellen.shift();
    state.wellen.push({ x, z, farbe, st, v, dauer, t0: state.zeit });
  }
  function treten(x, z, m) {
    const a = state.tritte[0].t0 < state.tritte[1].t0 ? state.tritte[0] : state.tritte[1];
    a.x = x; a.z = z; a.m = m; a.t0 = state.zeit;
  }
  function truemmer(o) {
    if (state.truemmer.length > 26) state.truemmer.shift();
    state.truemmer.push({ dreh: 0, sx: 0, sz: 0, sturz: false, t0: state.zeit, ...o });
  }
  const TONHOEHE = { b: 1.35, s: 1.12, l: 1, t: 0.84, d: 0.72, k: 0.6 };
  function ereignisse(S) {
    const zeigt = state.phase !== "bereit";
    for (const e of S.ereignis) {
      if (e.art === "springt") {
        ton("roesselsprung.sprung", { laut: 0.38, hoehe: 0.92 + Math.random() * 0.16 }, 30);
        treten(S.zug.c0 - 3, S.zug.r0, 0.06);
      } else if (e.art === "landet") {
        state.landung = state.zeit;
        treten(e.c - 3, e.r, e.f ? 0.2 : 0.13);
        staubStoss(e.c - 3, e.r, ruhig() ? 4 : 9);
        // Jede Spalte hat ihren Ton: Der Weg klingt.
        ton("roesselsprung.landung", { laut: 0.5, hoehe: 0.86 + e.c * 0.055 }, 30);
        if (!e.f) welle(e.c - 3, e.r, TUERKIS, 0.22, 7, 0.4);
      } else if (e.art === "schlaegt") {
        const f = e.f, x = f.c - 3, z = f.r;
        const dx = Math.sin(ross.ziel), dz = Math.cos(ross.ziel);
        truemmer({ art: f.art, x, z, dreh: f.blick || 0, sx: dx * 2.6, sz: dz * 2.6 });
        glutStoss(x, 0.5, z, f.art === "b" ? 12 : 22, 1);
        welle(x, z, GOLDLICHT, 0.7 + Math.min(0.6, e.wert * 0.06), 10, 0.7);
        state.stoss = Math.max(state.stoss, 0.25 + Math.min(0.5, e.wert * 0.05));
        state.halt = f.art === "k" ? 0.07 : 0.03;
        ton("roesselsprung.schlag", { laut: 0.6 + Math.min(0.25, e.wert * 0.025), hoehe: TONHOEHE[f.art] }, 0);
        ton("roesselsprung.beute", { laut: 0.5, hoehe: 0.8 + Math.min(0.7, e.wert * 0.07) }, 0);
        plusZeigen(`+${e.wert}`, x, 1.1, z, f.art === "k" ? "koenig" : e.wert >= 5 ? "gross" : "");
        kids()?.vibrate?.(f.art === "k" ? [14, 30, 40] : 12);
      } else if (e.art === "matt") {
        const x = e.f.c - 3, z = e.f.r;
        welle(x, z, GOLDLICHT, 1.6, 13, 1.5);
        e.mit.forEach((g) => {
          const d = Math.hypot(g.c - 3 - x, g.r - z);
          truemmer({ art: g.art, x: g.c - 3, z: g.r, dreh: g.blick || 0, t0: state.zeit + d / 13, sx: (g.c - 3 - x) / (d || 1) * 1.6, sz: (g.r - z) / (d || 1) * 1.6 });
        });
        glutStoss(x, 1, z, 34, 1.7, GOLDLICHT);
        state.stoss = 0.9;
        ton("roesselsprung.matt", { laut: 0.75 }, 0);
      } else if (e.art === "zieht") {
        if (e.f.r - S.hoch < 9) {
          ton("roesselsprung.zug", { laut: 0.32, hoehe: TONHOEHE[e.f.art] }, 60);
          treten(e.f.c - 3, e.f.r, 0.05);
        }
      } else if (e.art === "bricht") {
        const r = e.r;
        bruchZeit[r & 63] = state.zeit;
        const R = S.W.reihen.get(r);
        if (R) for (let c = 0; c < kern.N; c += 1) if (R.feld[c] === kern.SAEULE) truemmer({ art: "saeule", x: c - 3, z: r, sturz: true, sx: streu(0.8) });
        if (zeigt && r > S.kante - 3) {
          ton("roesselsprung.bruch", { laut: 0.3 + 0.3 * clamp(1 - (S.r - r) / 5, 0, 1), hoehe: 0.85 + Math.random() * 0.3 }, 80);
          if (!ruhig()) for (let c = 0; c < kern.N; c += 2) funke(1, c - 3 + streu(0.4), -0.1, r + 0.4, streu(0.4), 0.5 + Math.random() * 0.4, -0.3, 0.2, 0.8 + Math.random() * 0.4, STAUB, { zug: 1.4, r1: 0.6, a: 0.26 });
          state.stoss = Math.max(state.stoss, 0.1 * clamp(1 - (S.r - r) / 4, 0, 1));
        }
      } else if (e.art === "auftritt") {
        if (zeigt && e.f.art !== "b" && S.ms > 300) ton("roesselsprung.auftritt", { laut: e.f.art === "k" ? 0.6 : 0.3, hoehe: TONHOEHE[e.f.art] }, 130);
      } else if (e.art === "aus") endeZeigen(S, e);
    }
    // Was mit der Reihe oder am Rand abstürzt.
    for (let i = Math.max(0, S.ab - 12); i < S.W.figuren.length; i += 1) {
      const f = S.W.figuren[i];
      if (f.r0 > S.kante + 8) break;
      if (f.faellt && !f.fiel) { f.fiel = true; truemmer({ art: f.art, x: f.c - 3, z: f.r, dreh: f.blick || 0, sturz: true, sx: streu(0.7) }); }
    }
  }

  // Das Ende: Die Figur gleitet heran und schlägt ihn – oder er stürzt.
  function endeZeigen(S, e) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.nachzug = e.grund === "bedroht" && S.tick !== S.boden;
    state.taste = 0;
    state.wartend.length = 0;
    const T = e.taeter;
    state.linie = null;
    if (T) {
      state.treffer = TREFFER;
      const L = [[S.c, S.r]];
      const dc = Math.sign(T.c - S.c), dr = Math.sign(T.r - S.r);
      if (T.art !== "s") for (let i = 1, c = S.c + dc, r = S.r + dr; i < 9 && (c !== T.c || r !== T.r); i += 1, c += dc, r += dr) L.push([c, r]);
      state.linie = L;
      const d = Math.hypot(S.c - T.c, S.r - T.r) || 1;
      state.schubX = ((S.c - T.c) / d) * 3.4;
      state.schubZ = ((S.r - T.r) / d) * 3.4;
      ton("roesselsprung.zug", { laut: 0.7, hoehe: TONHOEHE[T.art] * 0.85 }, 0);
      if (S.amBoden) { truemmer({ art: S.amBoden.art, x: S.c - 3, z: S.r, dreh: S.amBoden.blick || 0 }); glutStoss(S.c - 3, 0.5, S.r, 10); }
      kids()?.vibrate?.(20);
    } else {
      state.treffer = 0;
      ton("roesselsprung.sturz", { laut: 0.7 }, 0);
      state.stoss = 0.35;
      kids()?.vibrate?.([20, 40, 30]);
    }
    if (state.phase !== "spiel") return;
    // Die Aufzeichnung hält genau hier fest, dass Schluss ist.
    S.ms = Math.ceil(S.ms / PROBE) * PROBE;
    probeStellen(state.tipp | ENDE);
    gegner?.takt(state.punkte, state.probe);
    state.probe.c = ENDE;
    clearStep();
    stepTimer = window.setTimeout(finish, TOD_MS);
  }
  // Der Augenblick, in dem er zerspringt.
  let zersprungen = false;
  function todTakt() {
    if (!state.endet || zersprungen || state.grund === "kante" || !state.grund || state.grund === "zeit") return;
    if (state.zeit - state.endet < state.treffer) return;
    zersprungen = true;
    const x = state.S.c - 3, z = state.S.r;
    glutStoss(x, 0.7, z, ruhig() ? 10 : 30, 1.4, WEISSLICHT);
    glutStoss(x, 0.7, z, ruhig() ? 4 : 14, 1.2, GOLDLICHT);
    staubStoss(x, z, 12, 1.8);
    welle(x, z, GLUTROT, 1.3, 12, 0.9);
    treten(x, z, 0.3);
    state.stoss = 1;
    ton("roesselsprung.tod", { laut: 0.85 }, 0);
    kids()?.vibrate?.([40, 30, 60]);
  }

  // ---------------------------------------------------------------------------
  // Die Eingabe: ein Tipp wartet höchstens bis zum nächsten Schritt
  // ---------------------------------------------------------------------------
  // Von wo der nächste Tipp zählt: am Ende von Schlange und Warteliste.
  function vonWo() {
    const p = kern.absprung(state.S);
    for (const k of state.wartend) { p.c += kern.SPRUENGE[k][0]; p.r += kern.SPRUENGE[k][1]; }
    return p;
  }
  function tippe(k) {
    if (state.phase !== "spiel" || state.endet || !(k >= 0 && k < 8)) return false;
    if (state.S.schlange.length + state.wartend.length >= K.SCHLANGE) return false;
    const p = vonWo();
    if (kern.da(state.S, p.c + kern.SPRUENGE[k][0], p.r + kern.SPRUENGE[k][1]) !== kern.FELD) return false;
    state.wartend.push(k);
    return true;
  }
  // Das nächste Sprungfeld beim Finger – aber nicht vom anderen Ende des Bilds.
  function feldBei(x, y) {
    const p = vonWo();
    let best = -1, bd = 1e9;
    for (let k = 0; k < 8; k += 1) {
      const c = p.c + kern.SPRUENGE[k][0], r = p.r + kern.SPRUENGE[k][1];
      if (kern.da(state.S, c, r) !== kern.FELD) continue;
      P(c - 3, 0, r);
      // Die Reihen liegen im Bild enger als die Spalten: Dort zählt es mehr.
      const d = Math.hypot(x - pkt.x, (y - pkt.y) / view.sin) / pkt.s;
      if (d < bd) { bd = d; best = k; }
    }
    return bd < 1.6 ? best : -1;
  }
  const RICHTUNG = [null, [0, 1], [1, 0], [0, -1], [-1, 0]];
  function passtTaste(k) {
    const [dx, dy] = RICHTUNG[state.taste], [c, r] = kern.SPRUENGE[k];
    return (dx && c === dx * 2) || (dy && r === dy * 2);
  }
  function pfeil(n) {
    if (!state.taste || (state.taste - n) % 2 === 0) { state.taste = n; return; }
    const a = RICHTUNG[state.taste], b = RICHTUNG[n];
    state.taste = 0;
    tippe(kern.SPRUENGE.findIndex(([c, r]) => c === a[0] * 2 + b[0] && r === a[1] * 2 + b[1]));
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function probeStellen(c) {
    const S = state.S, k = kern.flug(S), z = S.zug;
    state.probe.a = Math.round((z ? lerp(z.c0, z.c, k) : S.c) * 100);
    state.probe.b = Math.round((z ? lerp(z.r0, z.r, k) : S.r) * 100);
    state.probe.c = c;
  }
  function einSchritt(S) {
    kern.schritt(S);
    kern.auftritte(S);
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (state.autopilot) { const k = pilot.pilotTipp(state.autopilot, S); if (k >= 0) tippe(k); }
      if (!state.tipp && state.wartend.length) {
        const k = state.wartend.shift();
        if (kern.eingabe(S, k)) state.tipp = 1 + k * K.EIN + (S.tick % K.EIN);
      }
      einSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) {
        probeStellen(state.tipp);
        state.tipp = 0;
        gegner?.takt(state.punkte, state.probe);
      }
      if (state.halt > 0) break;
    }
    if (S.aus) state.rest = 0;
  }

  function stimmungStellen() {
    let j = 0, k = 0;
    for (const T of state.tore) {
      const a = clamp((kam.z - (T.r - 3)) / 8, 0, 1);
      if (a >= 1) j += 1;
      else { k = a * a * (3 - 2 * a); break; }
    }
    mischeStimmung(j % STIMMUNG.length, (j + 1) % STIMMUNG.length, k);
  }

  function nebenbei(dt) {
    const S = state.S, t = state.zeit;
    state.dt = dt;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    rossStellen(dt);
    if (!(state.endet && state.grund === "kante")) kam.z += (ross.z - kam.z) * (1 - Math.exp(-dt * 6.5));
    kam.sx += (ross.x * 0.045 - kam.sx) * (1 - Math.exp(-dt * 3));
    const s = ruhig() ? 0 : state.stoss * state.stoss;
    kam.rx = kam.sx + streu(0.09) * s;
    kam.ry = streu(9) * s;
    // Neue Reihen steigen aus den Wolken, kurz bevor sie über den Kamm kommen.
    while (state.aufBis < kam.z + 15.5) { state.aufBis += 1; aufZeit[state.aufBis & 63] = t; }
    while (S.W.ab[state.torBis + 1]) {
      state.torBis += 1;
      const A = S.W.ab[state.torBis];
      if (A.art === "tor") state.tore.push({ r: A.r0 + 2.5, s: A.i });
    }
    stimmungStellen();
    // Der Blitz im Gewitter: Er zeigt alle Linien.
    const b = state.phase === "bereit" ? 0 : kern.blitz(S);
    if (b > 0) {
      const u = S.ms % 4180, nr = Math.floor(S.ms / 4180);
      state.blitz = (ruhig() ? 0.25 : 1) * (u < 70 ? 1 : u < 130 ? 0.3 : u < 190 ? 0.85 : b * 0.5);
      if (nr !== state.blitzNr) { state.blitzNr = nr; ton("roesselsprung.donner", { laut: 0.5, hoehe: 0.9 + hash01(nr) * 0.25 }, 500); }
    } else state.blitz = 0;
    todTakt();
    funkenTakt(dt);
    // Goldstaub aus der Mähne, wenn er fliegt.
    if (S.zug && !ruhig() && Math.random() < dt * 40) funke(0, ross.x + streu(0.1), ross.y + 0.8, ross.z + streu(0.1), streu(0.3), 0.2, streu(0.3), 0.045, 0.5, GOLDLICHT, { g: 1.2, r1: 0.01, a: 0.8 });
    // Asche aus den Schalen am Tor.
    for (const T of state.tore) if (Math.abs(T.r - kam.z - 5) < 11 && !ruhig() && Math.random() < dt * 9) funke(0, (Math.random() < 0.5 ? -1 : 1) * 2.35 + streu(0.15), 3.1, T.r + streu(0.15), streu(0.25), 0.9 + Math.random(), streu(0.25), 0.05, 0.9, GOLDLICHT, { r1: 0.01 });
    if (state.phase === "spiel" || state.phase === "zuschauen") {
      const A = S.W.ab.find((a) => a.r0 <= S.hoch + 6 && a.r1 > S.hoch + 6);
      if (A && ANSAGEN[A.i] && !state.angesagt.has(A.i) && !state.endet) {
        state.angesagt.add(A.i);
        ansagen(ANSAGEN[A.i][state.neuling ? 1 : 0], state.neuling ? 3.6 : 2.4);
        if (A.art === "tor") ton("roesselsprung.los", { laut: 0.5, hoehe: 0.75 }, 0);
      }
    }
    if (ansageBis && (t > ansageBis || state.endet)) { ansageBis = 0; ansageEl?.classList.remove("is-an"); }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.halt > 0 && !state.endet) state.halt -= dt;
    else if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) { state.halt = 0; spielTakt(dt); }
    // Ist er geschlagen, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.probe);
    }
    nebenbei(dt);
    klangTakt();
  }

  // Stockt das Bild während der Runde, fällt zuerst die Spiegelung weg, und
  // die Bühne senkt die Auflösung (game-shell.js, bildpunkte: bis auf einen
  // Bildpunkt je CSS-Pixel). Reicht auch das nicht – ein Rechner ohne
  // Grafikkarte –, malt das Spiel in zwei Schritten noch gröber.
  let zaeh = 0;
  function gueteTakt(sekunden) {
    if (!bild || bild.zweid || view.fest || (state.phase !== "spiel" && state.phase !== "zuschauen") || sekunden > 0.7) return;
    const s = Math.min(sekunden, 0.15);
    if (bild.spiegel) {
      zaeh = Math.max(0, zaeh + (s > 0.0215 ? s : -s * 0.7));
      if (zaeh > 0.7) { bild.spiegel = false; zaeh = 0; }
    } else if (view.grob > 0.5 && view.dpr <= 1.01) {
      zaeh = Math.max(0, zaeh + (s > 0.034 ? s : -s * 0.7));
      if (zaeh > 1.2) { view.grob *= 0.7; zaeh = 0; }
    }
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    gueteTakt((now - last) / 1000);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  // Die Geister: blasse Pferde dort, wo die anderen gerade sind.
  const geistListe = [];
  const geistDreh = new Map();
  function geisterSammeln() {
    geistListe.length = 0;
    if (!gegner || state.phase === "bereit") return geistListe;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o) => {
      // Wem man zuschaut, der springt schon selbst.
      if (o.ziel) return;
      const c = o.a / 100, r = o.b / 100;
      const da = Math.abs(c - Math.round(c)), db = Math.abs(r - Math.round(r));
      // Der kurze Schenkel des Sprungs sagt, wie weit er ist.
      const m = Math.abs(db - Math.min(2 * da, 1 - 2 * da)) < Math.abs(da - Math.min(2 * db, 1 - 2 * db)) ? da : db;
      const id = o.id || o.name || "";
      if (Math.hypot(o.da || 0, o.db || 0) > 12) geistDreh.set(id, Math.atan2(o.da, o.db));
      const f = lin(/^#[0-9a-f]{6}$/i.test(o.farbe || "") ? o.farbe : "#d9c7ff");
      geistListe.push({ x: c - 3, y: 4 * m * (1 - m), z: r, sprung: Math.min(1, m * 2), dreh: geistDreh.get(id) ?? 0.5, ton: [f[0], f[1], f[2], 0.42 * (o.blass ?? 1)], o });
    });
    return geistListe;
  }
  const haltungRoss = new Float32Array(HN);
  function geistHaltung(o) { haltungWeg("steh", "flug", o.sprung); }
  function geistWeg() { haltung.set(haltungRoss); knochenRechnen(); }
  function namenMalen() {
    if (!geistListe.length) { if (hud && !hud.hidden) hud.hidden = true; return; }
    if (!hud) {
      hud = document.createElement("canvas");
      hud.className = "rsp-hud";
      hud.setAttribute("aria-hidden", "true");
      hudG = hud.getContext("2d");
    }
    if (!hud.isConnected) feld.append(hud);
    hud.hidden = false;
    const d = Math.min(2, view.dpr), w = Math.round(view.cssW * d), h = Math.round(view.cssH * d);
    if (hud.width !== w || hud.height !== h) { hud.width = w; hud.height = h; }
    hudG.setTransform(d, 0, 0, d, 0, 0);
    hudG.clearRect(0, 0, view.cssW, view.cssH);
    window.LernappGeist.namen(hudG, geistListe.map((q) => {
      P(q.x, q.y + 1.35, q.z);
      const v = Math.round(q.z - state.S.r);
      return { ...q.o, sx: pkt.x, sy: pkt.y, weit: v ? `${v > 0 ? "+" : ""}${v}` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
  }

  function zeichnen() {
    if (!bild?.ok || !state.S || !view.pw) return;
    felderStellen();
    teileSammeln(state.dt);
    haltungRoss.set(haltung);
    knochenRechnen();
    const t = state.zeit, z0 = Math.floor(kam.z);
    state.welle.fill(0);
    for (let i = state.wellen.length - 1; i >= 0; i -= 1) {
      const w = state.wellen[i], s = t - w.t0;
      if (s > w.dauer) { state.wellen.splice(i, 1); continue; }
    }
    state.wellen.forEach((w, i) => {
      const s = t - w.t0;
      state.welle[i * 4] = w.x; state.welle[i * 4 + 1] = w.z - z0; state.welle[i * 4 + 2] = 0.3 + s * w.v; state.welle[i * 4 + 3] = w.st * (1 - s / w.dauer) ** 1.5;
      for (let j = 0; j < 3; j += 1) state.wellenfarbe[i * 3 + j] = w.farbe[j];
    });
    state.tritte.forEach((q, i) => {
      const s = t - q.t0;
      state.tritt[i * 4] = q.x; state.tritt[i * 4 + 1] = q.z - z0;
      state.tritt[i * 4 + 2] = s > 0 && s < 0.7 ? q.m * Math.exp(-s * 7) * Math.cos(s * 19) * Math.min(1, s * 40) : 0;
    });
    // Er steht auf der Platte: Gibt sie nach, sinkt er mit.
    const q = state.tritte[0].t0 > state.tritte[1].t0 ? 0 : 1;
    if (!state.S.zug && !state.endet && state.tritt[q * 4] === state.S.c - 3 && state.tritte[q].z === state.S.r) ross.y = -state.tritt[q * 4 + 2];
    bild.zeichnen(geisterSammeln());
    namenMalen();
  }

  // ---------------------------------------------------------------------------
  // Die Leinwand: einmal gebaut, von Runde zu Runde dieselbe
  // ---------------------------------------------------------------------------
  let zweidNur = false;
  function leinwandBauen() {
    canvas?.remove();
    canvas = document.createElement("canvas");
    canvas.className = "rsp-canvas";
    canvas.setAttribute("aria-hidden", "true");
    bild = null;
    if (!zweidNur) {
      try {
        const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: true, powerPreference: "high-performance" });
        if (gl) bild = bildGl(gl);
      } catch (fehler) {
        console.warn(fehler);
        // Die Leinwand gehört jetzt WebGL – fürs einfachere Bild eine neue.
        zweidNur = true;
        leinwandBauen();
        return;
      }
    }
    if (!bild) { bild = bildZweid(canvas.getContext("2d")); return; }
    const c = canvas;
    let warten = null;
    c.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      if (canvas !== c) return;
      bild = null;
      // Kommt die Grafikkarte nicht wieder, geht es in 2D weiter.
      warten = window.setTimeout(() => { if (canvas === c) { zweidNur = true; neueLeinwand(); } }, 2500);
    });
    c.addEventListener("webglcontextrestored", () => {
      window.clearTimeout(warten);
      if (canvas !== c) return;
      try { bild = bildGl(c.getContext("webgl2")); } catch (fehler) { console.warn(fehler); zweidNur = true; neueLeinwand(); }
    });
  }
  function neueLeinwand() {
    leinwandBauen();
    feld?.prepend(canvas);
    view.cssW = 0;
    messen();
  }

  function buildPlatz() {
    const platz = shell.el("div", "rsp-platz");
    feld = shell.el("div", "rsp-feld");
    if (!canvas) leinwandBauen();
    feld.append(canvas);
    ansageEl = shell.el("p", "rsp-ansage", "");
    ansageEl.setAttribute("aria-live", "polite");
    feld.append(ansageEl);
    plus.length = 0;
    for (let i = 0; i < 5; i += 1) { const e = shell.el("span", "rsp-plus", ""); e.setAttribute("aria-hidden", "true"); plus.push(e); feld.append(e); }
    platz.append(feld);
    return platz;
  }

  // Mehr Bildpunkte malt es nie: Auf einem grossen Bildschirm genügt das.
  const PIXEL_MAX = 3.2e6;
  function messen() {
    if (!canvas || !feld || !bild) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = view.fest || Math.min(shellApi.bildpunkte(cssW, cssH, 2), Math.sqrt(PIXEL_MAX / (cssW * cssH))) * view.grob;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.05;
    kameraLage();
    bild.messen();
    if (ansageEl) ansageEl.style.top = `${Math.round(frei + 10)}px`;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seinem eigenen Brett: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dasselbe Brett, und er
  // springt Schritt für Schritt neu – mit genau den Tipps von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const u = S.tick % K.EIN;
      // Die Probe am Ende der drei Schritte sagt, was in ihnen getippt wurde.
      if (u === 0) state.probe.c = Math.round(lauf.ort(S.ms + PROBE)?.c) || 0;
      const c = (state.probe.c & (ENDE - 1)) - 1;
      if (c >= 0 && c % K.EIN === u) kern.eingabe(S, Math.floor(c / K.EIN));
      einSchritt(S);
      // Damals war hier Schluss.
      if (!S.aus && u === K.EIN - 1 && state.probe.c & ENDE) {
        S.aus = true;
        S.ereignis.length = 0;
        endeZeigen(S, { grund: "zeit", taeter: null });
        break;
      }
      n += 1;
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    probeStellen(0);
    gegner?.los();
    gegner?.takt(0, state.probe);
    kulisseAn();
    ton("roesselsprung.los", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      S, phase: "bereit", punkte: 0, grund: "", nachzug: false, endet: 0, dauer: 0, zeit: 0, rest: 0, halt: 0, tipp: 0, taste: 0,
      landung: -9, linie: null, blitz: 0, blitzNr: -1, stoss: 0, dt: 0, torBis: -1,
    });
    state.probe = { a: 300, b: 0, c: 0 };
    state.wartend.length = 0;
    state.truemmer.length = 0;
    state.wellen.length = 0;
    state.tore.length = 0;
    state.tritte.forEach((q) => { q.t0 = -9; });
    state.angesagt = new Set();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zersprungen = false;
    ansageBis = 0;
    for (const f of funken) f.an = false;
    geistDreh.clear();
    // Das Brett baut sich auf: beim ersten Mal mit Musse, dann im Nu.
    const erst = state.ersterLauf && !ruhig();
    state.aufDauer = erst ? 1.25 : 0.5;
    bruchZeit.fill(-99);
    for (let r = -6; r <= 15; r += 1) aufZeit[r & 63] = ruhig() ? -9 : Math.max(0, Math.abs(r - 1) - 1) * (erst ? 0.1 : 0.022);
    state.aufBis = 15;
    state.bereitAb = ruhig() ? -9 : erst ? 0.9 : 0.25;
    // Steht das Brett, steigt er einmal auf die Hinterbeine.
    state.steigt = ruhig() ? -9 : erst ? 1.7 : 0.55;
    state.ersterLauf = false;
    ross.dreh = ross.ziel = 0.62;
    kam.z = 0;
    kam.sx = 0;
    kern.auftritte(S);
    S.ereignis.length = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt rsp-prompt", state.beruehrung
      ? "Tipp auf ein leuchtendes Feld: Du springst wie der Springer im Schach. Lande nie auf Rot – und schlag, was du kannst."
      : "Klick auf ein leuchtendes Feld (oder zwei Pfeile, zuerst die lange Richtung): Du springst wie der Springer im Schach. Lande nie auf Rot – und schlag, was du kannst.");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    messen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }
  let promptEl = null;

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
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

  const WER = { b: "einem Bauern", s: "einem Springer", l: "einem Läufer", t: "einem Turm", d: "einer Dame", k: "dem König" };
  function grundText() {
    const T = state.S.taeter;
    if (state.grund === "kante") return "Das Brett brach unter dir weg";
    if (!T) return "";
    if (state.grund === "gedeckt") return `Die Figur war gedeckt – geschlagen von ${WER[T.art]}`;
    return state.nachzug ? `Die Linie ging auf – geschlagen von ${WER[T.art]}` : `Auf ein bedrohtes Feld gesprungen – geschlagen von ${WER[T.art]}`;
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const koenige = S.geschlagen.k;
    const figuren = Object.entries(S.geschlagen).reduce((s, [art, n]) => s + (art === "k" ? 0 : n), 0);
    const wert = S.beute - koenige * K.KOENIG;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      // Wie die Zahl zustande kam – nur wenn etwas geschlagen wurde.
      rechnung: S.beute > 0 ? [
        { was: `${S.hoch} ${S.hoch === 1 ? "Reihe" : "Reihen"}`, punkte: S.hoch },
        figuren ? { was: `${figuren} ${figuren === 1 ? "Figur" : "Figuren"} geschlagen`, punkte: wert } : null,
        koenige ? { was: `${koenige} ${koenige === 1 ? "König" : "Könige"}`, mal: `× ${K.KOENIG}`, punkte: koenige * K.KOENIG } : null,
      ].filter(Boolean) : null,
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Rösselsprung",
    area: "geschwindigkeit",
    accent: "#2FD9C6",
    accentDark: "#0f6f69",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "knightRun", fassung: "r1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "knightRun", host, art: "tempo", fassung: "r1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (state.phase !== "spiel" || !canvas) return;
    const r = canvas.getBoundingClientRect();
    state.taste = 0;
    tippe(feldBei(event.clientX - r.left, event.clientY - r.top));
  });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const PFEIL = { ArrowUp: 1, w: 1, W: 1, ArrowRight: 2, d: 2, D: 2, ArrowDown: 3, s: 3, S: 3, ArrowLeft: 4, a: 4, A: 4 };
  document.addEventListener("keydown", (event) => {
    const n = PFEIL[event.key];
    const los = event.key === " " || event.key === "Enter";
    if (!n && !los) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (n && state.phase === "spiel") pfeil(n);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Brett als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    while (W.gebaut <= n) kern.weltBis(W, W.ab[W.gebaut - 1].r1);
    return W.ab.slice(0, n + 1).map((A) => {
      const Z = [];
      for (let r = A.r0; r < A.r1; r += 1) Z.push([...W.reihen.get(r).feld].join(""));
      return `${A.i} ${A.art} ${Z.join("/")} ${W.figuren.filter((f) => f.s === A.i).map((f) => `${f.art}${f.c0},${f.r0}${f.zieht ? `>${f.c1},${f.r1}/${f.T}+${f.off}` : ""}`).join(" ")}`;
    }).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRoesselsprung = {
    K, kern, state, view, kam, takt, zeichnen, losGehts, kursText, pilot, tippe,
    // Wo die Mitte eines Felds im Bild steht (CSS-Pixel der Leinwand).
    ort: (c, r, y = 0) => { P(c - 3, y, r); return { x: pkt.x, y: pkt.y, s: pkt.s }; },
    // Die Auflösung festhalten (Aufnahmen), 0 gibt sie wieder frei.
    guete(dpr) { view.fest = dpr || 0; view.cssW = 0; messen(); },
    // Das einfachere Bild ohne WebGL (Prüfung).
    zweid() { zweidNur = true; neueLeinwand(); },
    bildArt: () => (bild ? (bild.zweid ? "2d" : "webgl2") : ""),
    spiegel(an) { if (bild) bild.spiegel = an; },
    // Der eingebaute Pilot spielt (true, oder { denk }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
