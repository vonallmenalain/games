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
      V0: 0.95, V1: 6.5, V_H: 400, KANTE0: -5, FERN: 5,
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
