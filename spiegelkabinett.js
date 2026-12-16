/*
 * spiegelkabinett.js – Spiegelkabinett.
 * ---------------------------------------------------------------------------
 * Ein Spiegelkabinett auf dem nächtlichen Jahrmarkt: zwischen roten
 * Samtvorhängen ein Brett aus schwarzem Marmor in einem goldenen Rahmen voller
 * Glühbirnen, darauf sieben mal sieben Felder und in vielen davon ein
 * schräger Spiegel im Goldrahmen. Links im Rahmen steht eine Messinglampe,
 * und aus ihr läuft ein Lichtstrahl, Feld für Feld, gleichmässig.
 *
 * Ein Tipp klappt einen Spiegel um (aus «/» wird «\» und umgekehrt). Trifft
 * der Strahl einen Spiegel, biegt er ab – nach links oder rechts, je nachdem,
 * wie der Spiegel steht. Den Spiegel, durch dessen Feld der Strahl gerade
 * läuft, kann man nicht mehr klappen. Ziel sind die Kristalle: Läuft der
 * Strahl durch einen, leuchtet er auf und zählt, und der nächste ist dran
 * (er schimmert schon vorher). Trifft der Strahl den Rahmen, ist es aus.
 *
 * Das Licht verblasst: Die Birnen im Rahmen gehen eine nach der andern aus,
 * und jeder Kristall macht sie alle wieder an. Wer im Kreis läuft, dem geht
 * das Licht aus. Jeder fünfte Kristall ist golden und zählt drei.
 *
 * Schwerer wird es mit jedem Kristall (K.RAMPE_AB bis K.RAMPE_BIS): Der
 * Strahl läuft schneller (K.V0 bis K.V1), das Licht reicht weniger lang, die
 * Kristalle liegen weiter weg. Nach dem sechsten Kristall erscheint der erste
 * feste Spiegel (dunkles Eisen, nicht klappbar), dann nach jedem dritten
 * weiteren einer – angekündigt, solange der Kristall davor dran ist.
 *
 * Die Welt kommt aus dem Zufall (zufall.js – im Turnier für alle dieselbe):
 * welche Felder Spiegel tragen, wie sie zu Beginn stehen, wo die Kristalle
 * und die festen Spiegel liegen. Sie ist gesucht: Der erste Kristall braucht
 * genau einen Tipp, jeder weitere ist von überall, wo man den vorigen
 * erreichen kann, auf einem Weg zu erreichen, nach dem es weitergeht, und
 * nicht weiter, als das Licht reicht.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS) und in Feldern, nur mit
 * Grundrechenarten: dieselbe Saat und dieselben Tipps geben auf jedem Gerät
 * denselben Lauf. Getippt wird, wann man will, umgeklappt alle drei Schritte
 * (33 ms, im Takt der Aufzeichnung), höchstens ein Spiegel auf einmal. Die
 * Aufzeichnung (geist.js) hält fest, wo der Strahl ist (a, b: in Zehnteln
 * eines Feldes) und in c, wie viele Spiegel umgeklappt sind (mal 128), den
 * zuletzt geklappten (Feld + 1, mal 2) und im untersten Bit, dass Schluss
 * ist. Wer einen Lauf anschaut, sieht ihn mit denselben Tipps Schritt für
 * Schritt neu entstehen. Gegner mit derselben Welt laufen als blasse Funken mit.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "spiegelkabinett") return;

  const host = document.querySelector("#spk-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – Spiegel, Kristalle, feste Spiegel. Staub und
  // Funken nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("mirrorCabinet") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Raster, Spiegel, Strahl und Kristalle – ohne Bild und ohne Ton.
  // Ein Feld hat die Kantenlänge 1, x zeigt nach rechts, y nach unten; die
  // Mitte von Feld (x, y) liegt bei (x + 0,5, y + 0,5). Richtungen: 0 rechts,
  // 1 unten, 2 links, 3 oben. Ein Spiegel «/» (0) lenkt nach rechts Laufendes
  // nach oben, «\» (1) nach unten.
  function kernBauen() {
    const N = 7;
    const K = {
      N,
      TAKT_MS: 11,            // ein Schritt
      EIN: 3,                 // alle drei Schritte (33 ms) zählt der Finger – im Takt der Aufzeichnung
      LAMPE_Y: 3,             // die Lampe steht links in der Mitte; ihr Strahl läuft nach rechts
      V0: 1.25,               // Felder je Sekunde am Anfang …
      V1: 3.5,                // … und am Ende der Rampe
      LICHT0: 14,             // so viele Sekunden reicht volles Licht am Anfang …
      LICHT1: 7.5,            // … und am Ende der Rampe
      LUFT0: 2.6,             // so viel mehr Licht, als der kürzeste Weg braucht, am Anfang …
      LUFT1: 1.6,             // … und am Ende der Rampe (der Spielraum für Umwege)
      RAMPE_AB: 3,            // ab dem wievielten Kristall es schwerer wird …
      RAMPE_BIS: 30,          // … und bis zu welchem
      DICHTE: 0.46,           // so viele Felder tragen einen Spiegel
      GOLD_ALLE: 5,           // jeder fünfte Kristall ist golden …
      GOLD_P: 3,              // … und zählt drei
      FEST_AB: 6,             // nach dem sechsten Kristall erscheint der erste feste Spiegel, …
      FEST_ALLE: 3,           // … dann nach jedem dritten weiteren einer, …
      FEST_MAX: 9,            // … höchstens neun
      LEBT: 0.7,              // so viel von dem, was die Lampe erreicht, muss der Strahl nach einem Kristall noch erreichen
      NETZ: 0.85,             // so viele Felder muss der Strahl von der Lampe aus erreichen können
      GUETE: 0.8,             // und so viele leere Felder müssen sich für einen Kristall eignen (guete)
      GUETE_FEST: 0.7,        // … auch mit den festen Spiegeln
    };
    const DX = [1, 0, -1, 0];
    const DY = [0, 1, 0, -1];
    const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
    const idx = (x, y) => y * N + x;
    const imRaster = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
    // «/» (0): rechts → oben, unten → links, links → unten, oben → rechts.
    // «\» (1): rechts → unten, unten → rechts, links → oben, oben → links.
    const dreh = (d, o) => (o === 0 ? 3 - d : d ^ 1);
    const rampe = (j) => klemme((j - K.RAMPE_AB) / (K.RAMPE_BIS - K.RAMPE_AB), 0, 1);
    const tempo = (j) => K.V0 + (K.V1 - K.V0) * rampe(j);
    const lichtS = (j) => K.LICHT0 + (K.LICHT1 - K.LICHT0) * rampe(j);
    const istGold = (j) => j % K.GOLD_ALLE === K.GOLD_ALLE - 1;
    // Erscheint beim Einsammeln von Kristall j ein fester Spiegel?
    const festBei = (j) => {
      const n = j + 1 - K.FEST_AB;
      return n >= 0 && n % K.FEST_ALLE === 0 && n / K.FEST_ALLE < K.FEST_MAX;
    };
    // Wie weit Kristall j vom vorigen liegt – in Feldern auf dem kürzesten
    // Weg, von jeder Richtung aus, in der man den vorigen erreichen kann.
    function weite(j) {
      const r = rampe(j);
      const gold = istGold(j);
      const min = 3 + Math.round(3 * r) + (gold ? 2 : 0);
      const luft = K.LUFT0 + (K.LUFT1 - K.LUFT0) * r;
      const max = Math.max(min + 2, Math.floor((lichtS(j) * tempo(j)) / luft) + (gold ? 1 : 0));
      return { min, max };
    }

    /*
     * Die Suche: Von einem Zustand aus – der Strahl hat Feld (x, y) durchlaufen
     * und geht nach d weiter – wie viele Felder bis zu jedem Zustand (Feld,
     * Richtung danach), wenn jeder klappbare Spiegel so steht, wie man will.
     * Ein fester steht, wie er steht. o: die Spiegel (-1 keiner), fest: welche
     * fest sind. dist: -1 unerreicht; vor: der Zustand davor (-1 der Anfang).
     */
    const SN = N * N * 4;
    function suche(o, fest, x, y, d) {
      const dist = new Int16Array(SN).fill(-1);
      const vor = new Int32Array(SN).fill(-1);
      const schlange = new Int32Array(SN);
      let kopf = 0;
      let ende = 0;
      const geh = (sx, sy, sd, von, n) => {
        const nx = sx + DX[sd];
        const ny = sy + DY[sd];
        if (!imRaster(nx, ny)) return;
        const z = idx(nx, ny);
        const rein = (nd) => {
          const t = z * 4 + nd;
          if (dist[t] >= 0) return;
          dist[t] = n;
          vor[t] = von;
          schlange[ende] = t;
          ende += 1;
        };
        if (o[z] < 0) rein(sd);
        else if (fest[z]) rein(dreh(sd, o[z]));
        else { rein(dreh(sd, 0)); rein(dreh(sd, 1)); }
      };
      geh(x, y, d, -1, 1);
      while (kopf < ende) {
        const s = schlange[kopf];
        kopf += 1;
        const z = s >> 2;
        const sx = z % N;
        geh(sx, (z - sx) / N, s & 3, s, dist[s] + 1);
      }
      return { dist, vor };
    }
    // Der kürzeste Weg zu Feld z (gleich in welcher Richtung) – oder -1.
    function zuFeld(dist, z, maske = 15) {
      let m = -1;
      for (let d = 0; d < 4; d += 1) {
        if (!(maske & (1 << d))) continue;
        const v = dist[z * 4 + d];
        if (v >= 0 && (m < 0 || v < m)) m = v;
      }
      return m;
    }
    // Wie viele Felder der Strahl von (z, d) aus noch erreichen kann.
    function reichweite(o, fest, z, d) {
      const { dist } = suche(o, fest, z % N, Math.floor(z / N), d);
      let n = 0;
      for (let f = 0; f < N * N; f += 1) if (zuFeld(dist, f) >= 0) n += 1;
      return n;
    }
    // Lebt der Strahl in (z, d) weiter – kommt er von dort noch fast überall hin?
    const lebendig = (W, o, fest, z, d) => reichweite(o, fest, z, d) >= Math.ceil(K.LEBT * W.netz);

    // Wie gut das Brett ist: wie viele der leeren Felder der Strahl von der
    // Lampe aus in einer Richtung erreichen kann, aus der er danach noch fast
    // überall hinkommt – dort kann ein Kristall stehen.
    function guete(W, o, fest) {
      const { dist } = suche(o, fest, -1, K.LAMPE_Y, 0);
      let leer = 0;
      let gut = 0;
      for (let z = 0; z < N * N; z += 1) {
        if (o[z] >= 0) continue;
        leer += 1;
        for (let d = 0; d < 4; d += 1) {
          if (dist[z * 4 + d] >= 0 && lebendig(W, o, fest, z, d)) { gut += 1; break; }
        }
      }
      return leer ? gut / leer : 0;
    }

    // Der Weg des Strahls, wenn niemand tippt: die Zustände nach jedem Feld.
    function pfad(o, x, y, d, n) {
      const weg = [];
      for (let i = 0; i < n; i += 1) {
        x += DX[d];
        y += DY[d];
        if (!imRaster(x, y)) break;
        const z = idx(x, y);
        if (o[z] >= 0) d = dreh(d, o[z]);
        weg.push({ z, d });
      }
      return weg;
    }

    /*
     * Die Welt: welche Felder Spiegel tragen und wie sie zu Beginn stehen,
     * und die Kristalle – einer nach dem andern, aus derselben Saat. Der
     * erste braucht genau einen Tipp: den ersten Spiegel vor der Lampe. Wer
     * gar nichts tut, sieht den Strahl erst ein Stück laufen.
     */
    function neueWelt(rnd) {
      const y = K.LAMPE_Y;
      const erster = idx(2, y);
      for (let versuch = 0; versuch < 500; versuch += 1) {
        const o = new Int8Array(N * N).fill(-1);
        for (let z = 0; z < N * N; z += 1) if (rnd() < K.DICHTE) o[z] = rnd() < 0.5 ? 0 : 1;
        o[idx(0, y)] = -1;
        o[idx(1, y)] = -1;
        if (o[erster] < 0) o[erster] = rnd() < 0.5 ? 0 : 1;
        // Jede Zeile und jede Spalte mit mindestens zwei Spiegeln – sonst wäre sie eine Rinne zur Wand.
        let leer = false;
        for (let i = 0; i < N && !leer; i += 1) {
          let zeile = 0;
          let spalte = 0;
          for (let k = 0; k < N; k += 1) {
            if (o[idx(k, i)] >= 0) zeile += 1;
            if (o[idx(i, k)] >= 0) spalte += 1;
          }
          if (zeile < 2 || spalte < 2) leer = true;
        }
        if (leer) continue;
        const ohne = pfad(o, -1, y, 0, 40);
        if (ohne.length < 7) continue;
        const mit = Int8Array.from(o);
        mit[erster] ^= 1;
        const weg = pfad(mit, -1, y, 0, 9);
        const fest = new Uint8Array(N * N);
        const { dist } = suche(o, fest, -1, y, 0);
        let netz = 0;
        for (let z = 0; z < N * N; z += 1) if (zuFeld(dist, z) >= 0) netz += 1;
        if (netz < K.NETZ * N * N) continue;
        const W = { o0: o, rnd, versuch, netz, kr: [], gen: { o: Int8Array.from(o), fest } };
        if (guete(W, o, fest) < K.GUETE) continue;
        // Wer den Spiegel geklappt hat und dem Strahl zum Kristall folgt, kommt
        // danach weiter (nicht gleich an die Wand).
        const tabu = new Set(ohne.map((s) => s.z));
        const wahl = [];
        for (let i = 4; i < weg.length && i <= 7; i += 1) {
          const s = weg[i];
          if (o[s.z] < 0 && !tabu.has(s.z) && lebendig(W, o, fest, s.z, s.d)) wahl.push(s.z);
        }
        if (!wahl.length) continue;
        const z0 = wahl[Math.floor(rnd() * wahl.length)];
        let ank = 0;
        for (let d = 0; d < 4; d += 1) {
          if (dist[z0 * 4 + d] >= 0 && lebendig(W, o, fest, z0, d)) ank |= 1 << d;
        }
        if (!ank) continue;
        W.kr.push({ z: z0, gold: false, ank, fest: null, weg: zuFeld(dist, z0) });
        kristallFest(W, 0);
        return W;
      }
      throw new Error("Spiegelkabinett: keine Welt gefunden");
    }

    // Der feste Spiegel, der beim Einsammeln von Kristall j erscheint (wenn
    // einer fällig ist): in einem leeren Feld, und so, dass der Strahl von
    // jedem Kristall aus noch weit kommt.
    function kristallFest(W, j) {
      const kr = W.kr[j];
      if (!festBei(j)) return;
      const { o, fest } = W.gen;
      const felder = [];
      for (let z = 0; z < N * N; z += 1) if (o[z] < 0 && z !== kr.z) felder.push(z);
      for (let i = felder.length - 1; i > 0; i -= 1) {
        const k = Math.floor(W.rnd() * (i + 1));
        [felder[i], felder[k]] = [felder[k], felder[i]];
      }
      for (const f of felder.slice(0, 30)) {
        const fo = W.rnd() < 0.5 ? 0 : 1;
        o[f] = fo;
        fest[f] = 1;
        let gut = true;
        for (let d = 0; d < 4 && gut; d += 1) {
          if ((kr.ank & (1 << d)) && !lebendig(W, o, fest, kr.z, d)) gut = false;
        }
        if (gut && guete(W, o, fest) < K.GUETE_FEST) gut = false;
        if (gut) { kr.fest = { z: f, o: fo }; return; }
        o[f] = -1;
        fest[f] = 0;
      }
    }

    // Kristall j = W.kr.length, aus dem vorigen.
    function naechster(W) {
      const j = W.kr.length;
      const vor = W.kr[j - 1];
      const { o, fest } = W.gen;
      const vx = vor.z % N;
      const vy = (vor.z - vx) / N;
      const starts = [0, 1, 2, 3].filter((d) => vor.ank & (1 << d));
      const suchen = starts.map((d) => suche(o, fest, vx, vy, d).dist);
      const { min, max } = weite(j);
      const lebt = new Map();
      const kand = [];
      for (let z = 0; z < N * N; z += 1) {
        if (o[z] >= 0 || z === vor.z) continue;
        // In welchen Richtungen man hier ankommen kann – und von dort weiterkommt.
        let ank = 0;
        for (let d = 0; d < 4; d += 1) {
          if (!suchen.some((dist) => dist[z * 4 + d] >= 0)) continue;
          const key = z * 4 + d;
          if (!lebt.has(key)) lebt.set(key, lebendig(W, o, fest, z, d));
          if (lebt.get(key)) ank |= 1 << d;
        }
        if (!ank) continue;
        const ds = suchen.map((dist) => zuFeld(dist, z, ank));
        if (ds.some((v) => v < 0)) continue;
        kand.push({ z, ank, lo: Math.min(...ds), hi: Math.max(...ds) });
      }
      let pick = null;
      for (let lockern = 0; lockern < 10 && !pick; lockern += 1) {
        const passt = kand.filter((k) => k.lo >= Math.max(2, min - Math.floor(lockern / 3)) && k.hi <= max + lockern);
        if (passt.length) pick = passt[Math.floor(W.rnd() * passt.length)];
      }
      if (!pick && kand.length) pick = kand[Math.floor(W.rnd() * kand.length)];
      if (!pick) {
        // Kommt nicht vor (die festen Spiegel lassen immer Raum) – zur Sicherheit irgendein leeres Feld.
        const leer = [];
        for (let z = 0; z < N * N; z += 1) if (o[z] < 0 && z !== vor.z) leer.push(z);
        pick = { z: leer[Math.floor(W.rnd() * leer.length)], ank: 15, lo: -1, hi: -1 };
      }
      W.kr.push({ z: pick.z, gold: istGold(j), ank: pick.ank, fest: null, weg: pick.lo, wegMax: pick.hi });
      kristallFest(W, j);
    }

    function kristallBis(W, n) {
      while (W.kr.length < n) naechster(W);
      return W.kr;
    }

    /*
     * Ein Lauf. Der Strahl beginnt in der Lampe (links vor Feld 0 der
     * Lampenzeile), p zählt, wie weit er durch sein Feld ist: 0 an der
     * Kante, an der er hereinkam, 0,5 in der Mitte (dort lenkt ein Spiegel
     * ihn um und dort leuchtet ein Kristall auf), 1 an der Kante gegenüber.
     */
    function neuerLauf(W) {
      kristallBis(W, 3);
      return {
        W,
        o: Int8Array.from(W.o0),
        fest: new Uint8Array(N * N),
        x: -1, y: K.LAMPE_Y, d: 0, p: 0.5,
        v: tempo(0),
        licht: 1,
        k: 0,                 // die eingesammelten Kristalle
        gold: 0,              // davon golden
        punkte: 0,
        klapps: 0,            // umgeklappte Spiegel
        felder: 0,            // durchlaufene Felder
        tick: 0,
        ms: 0,
        aus: false,
        grund: "",
        ereignis: [],
        ecken: [{ x: 0, y: K.LAMPE_Y + 0.5 }],   // wo der Strahl abbog (fürs Bild)
      };
    }

    const kopf = (S) => ({ x: S.x + 0.5 + (S.p - 0.5) * DX[S.d], y: S.y + 0.5 + (S.p - 0.5) * DY[S.d] });
    // Das Feld, in dem der Strahl gerade ist (gesperrt) – oder -1 (in der Lampe, an der Wand).
    const hier = (S) => (imRaster(S.x, S.y) ? idx(S.x, S.y) : -1);

    // Ein Tipp auf Feld z: klappt den Spiegel dort um – wenn es einer ist, er
    // nicht fest ist und der Strahl nicht gerade durch sein Feld läuft.
    function klappe(S, z) {
      if (S.aus || z < 0 || z >= N * N || S.o[z] < 0) return false;
      if (S.fest[z]) { S.ereignis.push({ art: "fest", z }); return false; }
      if (z === hier(S)) { S.ereignis.push({ art: "gesperrt", z }); return false; }
      S.o[z] ^= 1;
      S.klapps += 1;
      S.ereignis.push({ art: "klapp", z, o: S.o[z] });
      return true;
    }

    function schluss(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      const k = kopf(S);
      S.ecken.push({ x: k.x, y: k.y });
      S.ereignis.push({ art: "aus", grund, x: k.x, y: k.y });
    }

    function mitte(S) {
      const z = idx(S.x, S.y);
      if (S.o[z] >= 0) {
        S.d = dreh(S.d, S.o[z]);
        S.ecken.push({ x: S.x + 0.5, y: S.y + 0.5 });
        if (S.ecken.length > 80) S.ecken.splice(0, S.ecken.length - 60);
        S.ereignis.push({ art: "spiegel", z, fest: S.fest[z] === 1 });
      }
      const kr = S.W.kr[S.k];
      if (z === kr.z) {
        const p = kr.gold ? K.GOLD_P : 1;
        S.punkte += p;
        if (kr.gold) S.gold += 1;
        S.k += 1;
        S.licht = 1;
        S.v = tempo(S.k);
        if (kr.fest) {
          S.o[kr.fest.z] = kr.fest.o;
          S.fest[kr.fest.z] = 1;
          S.ereignis.push({ art: "festNeu", z: kr.fest.z });
        }
        kristallBis(S.W, S.k + 3);
        S.ereignis.push({ art: "kristall", z, gold: kr.gold, punkte: p, k: S.k });
      }
    }

    // Ein Schritt: Das Licht nimmt ab, der Strahl läuft v · Schritt weiter.
    function schritt(S) {
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      const dt = K.TAKT_MS / 1000;
      S.licht -= dt / lichtS(S.k);
      if (S.licht <= 0) { S.licht = 0; schluss(S, "licht"); return; }
      let rest = S.v * dt;
      for (let n = 0; n < 8 && rest > 1e-9 && !S.aus; n += 1) {
        if (S.p < 0.5) {
          const bis = 0.5 - S.p;
          if (rest >= bis) {
            S.p = 0.5;
            rest -= bis;
            if (imRaster(S.x, S.y)) mitte(S);
          } else { S.p += rest; rest = 0; }
        } else {
          const bis = 1 - S.p;
          if (rest >= bis) {
            rest -= bis;
            S.x += DX[S.d];
            S.y += DY[S.d];
            S.p = 0;
            S.felder += 1;
            if (!imRaster(S.x, S.y)) schluss(S, "wand");
          } else { S.p += rest; rest = 0; }
        }
      }
    }

    // Von wo aus geplant wird: das Feld, dessen Mitte der Strahl als nächstes
    // hinter sich hat, und die Richtung danach – und der Kristall, der dann dran ist.
    function lage(S) {
      let d = S.d;
      let k = S.k;
      if (imRaster(S.x, S.y) && S.p < 0.5) {
        const z = idx(S.x, S.y);
        if (S.o[z] >= 0) d = dreh(d, S.o[z]);
        if (z === S.W.kr[k].z) k += 1;
      }
      return { x: S.x, y: S.y, d, k };
    }

    // Wohin der Strahl läuft, wenn niemand mehr tippt: bis zum n-ten Spiegel
    // (oder an die Wand). Fürs Bild (die Vorschau) und die Leertaste.
    function voraus(S, spiegelMax = 2, felderMax = 3 * N) {
      const L = lage(S);
      let { x, y, d } = L;
      const weg = [];
      let spiegel = 0;
      for (let i = 0; i < felderMax; i += 1) {
        x += DX[d];
        y += DY[d];
        if (!imRaster(x, y)) { weg.push({ x, y, wand: true, d }); break; }
        const z = idx(x, y);
        const vorher = d;
        if (S.o[z] >= 0) d = dreh(d, S.o[z]);
        weg.push({ x, y, z, d, rein: vorher, spiegel: S.o[z] >= 0 });
        if (S.o[z] >= 0) {
          spiegel += 1;
          if (spiegel >= spiegelMax) break;
        }
      }
      return weg;
    }

    return {
      K, N, DX, DY, idx, imRaster, dreh, rampe, tempo, lichtS, istGold, festBei, weite,
      suche, zuFeld, reichweite, pfad, neueWelt, kristallBis, neuerLauf, schritt, klappe,
      kopf, hier, lage, voraus,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot: Er sucht den kürzesten Weg zum Kristall – so, dass
  // es danach auch kurz zum nächsten ist – und klappt die Spiegel auf diesem
  // Weg der Reihe nach. Ohne Verzug (für die Vorführung und die Prüfung)
  // oder wie ein Mensch: Er schaut alle denk Sekunden neu hin, braucht für
  // jeden Tipp hand Sekunden und vertippt sich mit der Wahrscheinlichkeit irr.
  function pilotBauen(kern) {
    const { N, idx, dreh, suche, zuFeld } = kern;

    // Der Weg als Liste der Spiegel, die er braucht: [{ z, o }], der Reihe nach.
    function plan(S) {
      const L = kern.lage(S);
      const W = S.W;
      kern.kristallBis(W, L.k + 3);
      const kr = W.kr[L.k];
      const z1 = kr.z;
      const z2 = W.kr[L.k + 1].z;
      const A = suche(S.o, S.fest, L.x, L.y, L.d);
      let o2 = S.o;
      let f2 = S.fest;
      if (kr.fest) {
        o2 = Int8Array.from(S.o);
        f2 = Uint8Array.from(S.fest);
        o2[kr.fest.z] = kr.fest.o;
        f2[kr.fest.z] = 1;
      }
      let best = -1;
      let wert = Infinity;
      const kr2 = W.kr[L.k + 1];
      for (let d = 0; d < 4; d += 1) {
        const s = z1 * 4 + d;
        if (A.dist[s] < 0) continue;
        const B = suche(o2, f2, z1 % N, Math.floor(z1 / N), d);
        let d2 = zuFeld(B.dist, z2, kr2.ank);
        if (d2 < 0) d2 = zuFeld(B.dist, z2) + 40;
        const w = A.dist[s] + (d2 < 40 ? d2 : 120) + ((kr.ank >> d) & 1 ? 0 : 40);
        if (w < wert) { wert = w; best = s; }
      }
      if (best < 0) {
        // Kein Weg zum Kristall: so lange wie möglich überleben.
        let tief = 0;
        for (let s = 0; s < A.dist.length; s += 1) if (A.dist[s] > tief) { tief = A.dist[s]; best = s; }
      }
      if (best < 0) return [];
      const kette = [];
      for (let s = best; s >= 0; s = A.vor[s]) kette.push(s);
      kette.reverse();
      const liste = [];
      const schon = new Set();
      let rein = L.d;
      for (const s of kette) {
        const z = s >> 2;
        const raus = s & 3;
        if (S.o[z] >= 0 && !S.fest[z] && !schon.has(z)) {
          schon.add(z);
          liste.push({ z, o: dreh(rein, 0) === raus ? 0 : 1 });
        }
        rein = raus;
      }
      return liste;
    }

    // Die Spiegel auf dem Weg, die noch falsch stehen.
    const falsch = (S, liste) => liste.filter((f) => S.o[f.z] !== f.o && f.z !== kern.hier(S));

    function wuerfel(saat) {
      let a = saat >>> 0 || 1;
      return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    }

    function pilotNeu(art = {}) {
      return {
        denk: art.denk ?? 0, hand: art.hand ?? 0, streu: art.streu ?? 0, irr: art.irr ?? 0,
        rnd: wuerfel(art.saat ?? 7), liste: [], denkAb: 0, handAb: 0,
      };
    }

    // Was der Pilot in diesem Augenblick tippt: ein Feld oder -1.
    function zug(S, P) {
      const t = S.ms / 1000;
      if (!P.denk && !P.hand) {
        const f = falsch(S, plan(S))[0];
        return f ? f.z : -1;
      }
      const streu = () => 1 + (P.rnd() * 2 - 1) * P.streu;
      if (t >= P.denkAb) {
        P.liste = falsch(S, plan(S)).map((f) => f.z);
        P.denkAb = t + P.denk * streu();
        if (P.handAb < t) P.handAb = t + P.hand * streu();
      }
      if (!P.liste.length || t < P.handAb) return -1;
      let z = P.liste.shift();
      if (P.rnd() < P.irr) {
        // Vertippt: ein Spiegel daneben.
        const x = z % N;
        const y = Math.floor(z / N);
        const nah = [];
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            const ny = y + dy;
            if ((dx || dy) && kern.imRaster(nx, ny) && S.o[idx(nx, ny)] >= 0) nah.push(idx(nx, ny));
          }
        }
        if (nah.length) z = nah[Math.floor(P.rnd() * nah.length)];
      }
      P.handAb = t + P.hand * streu();
      return z;
    }

    return { plan, zug, pilotNeu };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const N = K.N;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1500;           // so lange sieht man das Ende, bevor die Tafel kommt
  const WARTE_MAX = 3;            // so viele Tipps warten höchstens aufs Umklappen
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.spiegelkabinett", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    grund: "",
    endet: 0,               // die Bildzeit, zu der der Lauf endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    warte: [],              // getippte Spiegel, die noch umklappen
    letzte: -1,             // der zuletzt umgeklappte Spiegel (für die Aufzeichnung)
    ziel: { a: 0, b: 0, c: 0 },   // was die Aufzeichnung zuletzt bekam
    vor: null,              // der Strahl einen Schritt zuvor – fürs Bild dazwischen
    klappBild: new Map(),   // z → { t, von }: Spiegel, die sich gerade drehen
    blitz: new Map(),       // z → Bildzeit: Spiegel, an denen der Strahl gerade abprallte
    nein: new Map(),        // z → Bildzeit: Spiegel, die sich nicht klappen liessen
    kristallSeit: -9,
    festSeit: -9,
    anzeige: 1,             // wie viel Licht die Birnen zeigen
    teile: [],
    zettel: [],
    wand: null,             // wo der Strahl den Rahmen traf
    neuling: true,
    beruehrung: false,
    cursor: { x: 2, y: K.LAMPE_Y, an: false },
    gelesen: -1,            // beim Zuschauen: der Schritt, dessen Tipp zuletzt gelesen wurde
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klRummel = null;
  let klSummen = null;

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
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  // Draussen der Rummel, drinnen das Summen des Lichts.
  function kulisseAn() {
    kulisseAus();
    klRummel = klang()?.kulisse?.("spiegelkabinett.rummel", { laut: 0.16 }) || null;
    klSummen = klang()?.kulisse?.("spiegelkabinett.summen", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klRummel?.stop();
    klSummen?.stop();
    klRummel = null;
    klSummen = null;
  }

  function klangTakt() {
    if (!klSummen) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    klSummen.laut?.(laeuft ? 0.08 + 0.14 * S.licht : 0);
    klSummen.setze?.(laeuft ? clamp((S.v - K.V0) / (K.V1 - K.V0), 0, 1) : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Staub im Licht, Funken
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    if (state.teile.length > 180) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, t: 0, leben, r, farbe });
  }
  function funken(x, y, n, kraft = 1, farben = ["#fff3c4", "#ffd27a", "#ffffff"]) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU;
      const v = (0.6 + Math.random() * 1.8) * kraft;
      teil("funke", x, y, Math.cos(w) * v, Math.sin(w) * v, 0.25 + Math.random() * 0.4, 0.025 + Math.random() * 0.03, farben[i % farben.length]);
    }
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const p = T[i];
      p.t += dt;
      if (p.t >= p.leben) { T.splice(i, 1); continue; }
      if (p.art === "staub") { p.vx *= 1 - dt * 0.6; p.vy = p.vy * (1 - dt * 0.6) - dt * 0.05; }
      else { p.vx *= 1 - dt * 3.2; p.vy *= 1 - dt * 3.2; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.1) Z.splice(i, 1); }
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet
  // ---------------------------------------------------------------------------
  const mitteVon = (z) => ({ x: (z % N) + 0.5, y: Math.floor(z / N) + 0.5 });

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "klapp") {
        const alt = state.klappBild.get(e.z);
        state.klappBild.set(e.z, { t: state.zeit, von: alt && state.zeit - alt.t < 0.12 ? e.o : 1 - e.o });
        ton("spiegelkabinett.klapp", { laut: 0.5, hoehe: e.o ? 1.06 : 0.94 }, 30);
        kids()?.vibrate?.(6);
      } else if (e.art === "gesperrt" || e.art === "fest") {
        state.nein.set(e.z, state.zeit);
        ton("spiegelkabinett.gesperrt", { laut: 0.5 }, 120);
      } else if (e.art === "spiegel") {
        state.blitz.set(e.z, state.zeit);
        const m = mitteVon(e.z);
        funken(m.x, m.y, ruhig() ? 0 : 4, 0.6);
        ton("spiegelkabinett.spiegel", { laut: 0.16, hoehe: 0.9 + (e.z % 7) * 0.035 }, 70);
      } else if (e.art === "kristall") {
        state.kristallSeit = state.zeit;
        const m = mitteVon(e.z);
        funken(m.x, m.y, ruhig() ? 0 : (e.gold ? 26 : 16), e.gold ? 1.6 : 1.2, e.gold ? ["#ffe08a", "#ffb43d", "#fff6d8"] : ["#c9f6ff", "#8fdcff", "#ffffff", "#d7c4ff"]);
        state.zettel.push({ x: m.x, y: m.y - 0.35, t: 0, text: `+${e.punkte}`, gold: e.gold });
        ton(e.gold ? "spiegelkabinett.gold" : "spiegelkabinett.kristall", { laut: 0.6, hoehe: e.gold ? 1 : 0.92 + Math.min(0.3, e.k * 0.012) }, 0);
        kids()?.vibrate?.(e.gold ? [12, 30, 12] : 10);
      } else if (e.art === "festNeu") {
        state.festSeit = state.zeit;
        state.blitz.set(e.z, state.zeit);
        const m = mitteVon(e.z);
        funken(m.x, m.y, ruhig() ? 0 : 10, 0.9, ["#b9c3d6", "#ffffff", "#8a93a6"]);
        ton("spiegelkabinett.eisen", { laut: 0.55, hoehe: 0.7 }, 0);
      } else if (e.art === "aus") ende(e, state.phase === "zuschauen");
    }
    S.ereignis = [];
  }

  // Der Lauf ist aus: an den Rahmen geprallt, oder das Licht ist erloschen.
  function ende(e, nurBild = false) {
    if (state.endet) return;
    // In der Aufzeichnung steht, dass hier Schluss war (c, unterstes Bit).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 1 });
    state.endet = state.zeit || 1e-3;
    state.grund = e.grund;
    if (e.grund === "wand") {
      state.wand = { x: e.x, y: e.y, t: state.zeit };
      funken(e.x, e.y, ruhig() ? 0 : 30, 2.2, ["#ffd27a", "#ff8a5c", "#ffffff", "#fff3c4"]);
      ton("spiegelkabinett.wand", { laut: 0.85 }, 0);
      kids()?.vibrate?.([30, 40, 60]);
    } else {
      ton("spiegelkabinett.aus", { laut: 0.7 }, 0);
      kids()?.vibrate?.(20);
    }
    if (nurBild) return;
    state.warte = [];
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Tipps – alle drei Schritte wird höchstens ein Spiegel umgeklappt
  // ---------------------------------------------------------------------------
  // c: unterstes Bit Schluss, darüber das zuletzt geklappte Feld + 1 (mal 2),
  // darüber, wie viele Spiegel umgeklappt sind (mal 128).
  const cWert = (S, letzte, aus) => (aus ? 1 : 0) + 2 * (letzte + 1) + 128 * S.klapps;

  function eingabe() {
    const S = state.S;
    let z = -1;
    if (state.autopilot) z = pilot.zug(S, state.autopilot);
    else if (state.warte.length) z = state.warte.shift();
    if (z >= 0) {
      if (kern.klappe(S, z)) state.letzte = z;
      ereignisse(S);
    }
    const k = kern.kopf(S);
    state.ziel = { a: Math.round(k.x * 10), b: Math.round(k.y * 10), c: cWert(S, state.letzte, false) };
    gegner?.takt(state.punkte, state.ziel);
  }

  // Ein Tipp auf Feld z: wartet bis zum nächsten Takt.
  function tippe(z) {
    if (z < 0) return;
    if (state.warte.length >= WARTE_MAX) return;
    state.warte.push(z);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    const k = kern.kopf(S);
    state.vor = { x: k.x, y: k.y, n: S.ecken.length };
  }

  function nachSchritt(S) {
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
      merkeVor(S);
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) eingabe();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    teileTakt(dt);
    const S = state.S;
    // Die Birnen: aus geht es sofort, an mit einem Lauf durch den Rahmen.
    state.anzeige = S.licht < state.anzeige ? S.licht : Math.min(S.licht, state.anzeige + dt * 2.6);
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    if (laeuft && !ruhig() && Math.random() < dt * 14) {
      // Staub, der im Licht tanzt.
      const k = strahlKopf();
      teil("staub", k.x + (Math.random() - 0.5) * 0.7, k.y + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, 1.2 + Math.random() * 1.4, 0.012 + Math.random() * 0.018, Math.random() < 0.5 ? "#fff1c8" : "#ffd89a");
    }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist der Lauf aus, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Stand fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 1 });
    }
    nebenbei(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // Wo der Strahl im Bild ist: zwischen dem letzten und dem jetzigen Schritt.
  function strahlKopf() {
    const S = state.S;
    const k = kern.kopf(S);
    const V = state.vor;
    if (!V || state.phase !== "spiel" || state.endet || V.n !== S.ecken.length) return k;
    const f = clamp(state.rest / K.TAKT_MS, 0, 1);
    return { x: V.x + (k.x - V.x) * f, y: V.y + (k.y - V.y) * f };
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // In Bildpunkten: c die Kante eines Feldes; ox, oy die linke obere Ecke des
  // Bretts; r die Breite des Rahmens.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, seitlich: false, pw: 0, ph: 0, hoch: false, c: 40, ox: 0, oy: 0, r: 20 };
  const RAHMEN = 0.56;            // der Rahmen, in Feldern
  let X = (x) => view.ox + x * view.c;
  let Y = (y) => view.oy + y * view.c;

  function buildPlatz() {
    const platz = shell.el("div", "spk-platz");
    feld = shell.el("div", "spk-feld");
    canvas = document.createElement("canvas");
    canvas.className = "spk-canvas";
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
    // Oben frei bleibt, was die Leiste zudeckt – und der Satz mit der Regel:
    // Er steht vor dem ersten Tipp über dem Brett, nicht auf der obersten
    // Reihe. Er bleibt auch danach ausgespart, damit das Brett nie springt.
    let frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    // Quer und flach (das Handy quer): Dort stehen der Satz links und der
    // Hinweis an Neue rechts neben dem Brett – so wird es so gross wie
    // möglich, und die Felder bleiben gut zu treffen.
    const seitC = (cssH - frei - 16) / (N + 2 * RAHMEN);
    const seitlich = cssW > cssH * 1.15 && cssH < 560 && (cssW - seitC * (N + 2 * RAHMEN)) / 2 >= 180;
    if (!seitlich) promptOrt(false);
    if (!seitlich && promptEl?.isConnected) {
      const unten = promptEl.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
      frei = Math.max(frei, Math.min(cssH * 0.3, Math.round(unten)));
    }
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && seitlich === view.seitlich) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.seitlich = seitlich;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.15;
    const breit = cssW - 12;
    // Unten Platz für den Hinweis an Neue (zeichneHilfe) – ausser er steht daneben.
    const unten = seitlich ? 8 : view.hoch ? 34 : 30;
    const hoch = cssH - frei - 8 - unten;
    const c = Math.floor((Math.min(breit, hoch) / (N + 2 * RAHMEN)) * dpr);
    view.c = c;
    view.r = Math.round(c * RAHMEN);
    const ganz = N * c + 2 * view.r;
    view.ox = Math.round((view.pw - N * c) / 2);
    const oben = (frei + 8) * dpr;
    view.oy = Math.round(oben + Math.max(0, (view.ph - oben - unten * dpr - ganz) / 2) + view.r);
    X = (x) => view.ox + x * view.c;
    Y = (y) => view.oy + y * view.c;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    hinterBild = null;
    promptSetzen();
    promptOrt(seitlich);
  }

  // Der Satz mit der Regel: über dem Brett (wie überall, styles.css) oder,
  // quer und flach, links daneben – oben bündig mit dem Rahmen.
  function promptOrt(seitlich) {
    if (!promptEl) return;
    const s = promptEl.style;
    if (!seitlich) {
      if (s.left) { s.left = ""; s.top = ""; s.width = ""; s.maxWidth = ""; s.transform = ""; s.textAlign = ""; }
      return;
    }
    const eltern = promptEl.offsetParent?.getBoundingClientRect();
    if (!eltern || !canvas) return;
    const lw = canvas.getBoundingClientRect();
    const rand = (view.ox - view.r) / view.dpr;
    const w = Math.max(120, Math.min(280, rand - 28));
    s.left = `${Math.round(lw.left - eltern.left + (rand - w) / 2)}px`;
    s.top = `${Math.round(lw.top - eltern.top + (view.oy - view.r) / view.dpr)}px`;
    s.width = `${Math.round(w)}px`;
    s.maxWidth = "none";
    s.transform = "none";
    s.textAlign = "left";
  }

  // Welches Feld ein Tipp meint: das unter dem Finger, wenn dort ein Spiegel
  // steht – sonst der nächste Spiegel in Reichweite.
  function feldBei(clientX, clientY) {
    const S = state.S;
    if (!canvas || !S) return -1;
    const r = canvas.getBoundingClientRect();
    const gx = ((clientX - r.left) * view.dpr - view.ox) / view.c;
    const gy = ((clientY - r.top) * view.dpr - view.oy) / view.c;
    if (gx < -0.45 || gy < -0.45 || gx > N + 0.45 || gy > N + 0.45) return -1;
    const fx = Math.floor(gx);
    const fy = Math.floor(gy);
    if (kern.imRaster(fx, fy) && S.o[kern.idx(fx, fy)] >= 0) return kern.idx(fx, fy);
    let best = -1;
    let bd = 0.78 * 0.78;
    for (let z = 0; z < N * N; z += 1) {
      if (S.o[z] < 0) continue;
      const dx = gx - ((z % N) + 0.5);
      const dy = gy - (Math.floor(z / N) + 0.5);
      const d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = z; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes. Auf dem iPhone rastert der Prozessor jede Fläche – was sich
  // nicht ändert, wird einmal gemalt und dann nur noch aufgelegt.
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let b = bilder.get(key);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    bilder.set(key, b);
    return b;
  }

  // Ein fester Zufall fürs Bild (Lichter, Adern im Marmor) – nie die Welt.
  function bildZufall(saat) {
    let a = saat >>> 0;
    return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  }

  // Ein weicher Lichtpunkt: Farbe in der Mitte, aussen nichts.
  function glut(farbe, r, kern2 = 0.18) {
    const s = Math.max(2, Math.ceil(r * 2));
    return bild(`glut:${farbe}:${s}:${kern2}`, s, s, (k) => {
      const v = k.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      v.addColorStop(0, farbe);
      v.addColorStop(kern2, farbe);
      v.addColorStop(1, "rgba(0,0,0,0)");
      k.fillStyle = v;
      k.fillRect(0, 0, s, s);
    });
  }
  const mitAlpha = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  };

  function goldVerlauf(k, x0, y0, x1, y1) {
    const v = k.createLinearGradient(x0, y0, x1, y1);
    v.addColorStop(0, "#5e3b0c");
    v.addColorStop(0.18, "#d9ae55");
    v.addColorStop(0.36, "#9a6a1c");
    v.addColorStop(0.55, "#ffe6a0");
    v.addColorStop(0.74, "#b6842c");
    v.addColorStop(1, "#5a380b");
    return v;
  }

  // Wo die Birnen im Rahmen sitzen – im Uhrzeigersinn, oben links beginnend
  // (die Lampe hat keine).
  function birnenOrte() {
    const c = view.c;
    const m = view.r / 2;
    const L = [];
    for (let i = 0; i < N; i += 1) L.push({ x: view.ox + (i + 0.5) * c, y: view.oy - m });
    for (let i = 0; i < N; i += 1) L.push({ x: view.ox + N * c + m, y: view.oy + (i + 0.5) * c });
    for (let i = N - 1; i >= 0; i -= 1) L.push({ x: view.ox + (i + 0.5) * c, y: view.oy + N * c + m });
    for (let i = N - 1; i >= 0; i -= 1) if (i !== K.LAMPE_Y) L.push({ x: view.ox - m, y: view.oy + (i + 0.5) * c });
    return L;
  }

  // --- Der Hintergrund: Rummel, Vorhänge, Rahmen und Brett, einmal gemalt ---
  let hinterBild = null;
  function hinter() {
    if (hinterBild) return hinterBild;
    const b = document.createElement("canvas");
    b.width = view.pw;
    b.height = view.ph;
    const k = b.getContext("2d");
    malHimmel(k);
    malRummel(k);
    malVorhaenge(k);
    malBrett(k);
    malRahmen(k);
    malLampe(k);
    hinterBild = b;
    return b;
  }

  function malHimmel(k) {
    const W = view.pw;
    const H = view.ph;
    const v = k.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, "#08051a");
    v.addColorStop(0.5, "#170a2a");
    v.addColorStop(0.82, "#2c0d27");
    v.addColorStop(1, "#3a1220");
    k.fillStyle = v;
    k.fillRect(0, 0, W, H);
    // Sterne, blass.
    const rnd = bildZufall(91);
    for (let i = 0; i < 70; i += 1) {
      k.globalAlpha = 0.15 + rnd() * 0.45;
      k.fillStyle = "#e9e3ff";
      const r = (0.4 + rnd() * 0.9) * view.dpr;
      k.fillRect(rnd() * W, rnd() * H * 0.55, r, r);
    }
    k.globalAlpha = 1;
  }

  // Draussen der Rummel: ein Riesenrad, Lichterketten, verschwommene Lichter.
  function malRummel(k) {
    const W = view.pw;
    const H = view.ph;
    const d = view.dpr;
    const rnd = bildZufall(7);
    const brett = N * view.c + 2 * view.r;
    // Verschwommene Lichter der Buden, unten.
    const farben = ["#ffcf6b", "#ff8a5c", "#ff5f8f", "#7fd8ff", "#c98bff", "#ffe9a8"];
    for (let i = 0; i < 80; i += 1) {
      const r = (6 + rnd() * 22) * d;
      const x = rnd() * W;
      const y = H * (0.45 + rnd() * 0.55);
      k.globalAlpha = 0.12 + rnd() * 0.22;
      k.drawImage(glut(farben[i % farben.length], r, 0.45), x - r, y - r, 2 * r, 2 * r);
    }
    k.globalAlpha = 1;
    // Das Riesenrad, halb hinter dem Brett.
    const R = Math.min(W, H) * (view.hoch ? 0.34 : 0.3);
    const cx = view.hoch ? W * 0.74 : Math.min(W - R * 0.6, view.ox + N * view.c + view.r + R * 0.55);
    const cy = view.hoch ? view.oy - view.r - R * 0.25 : H * 0.42;
    k.save();
    k.globalAlpha = 0.85;
    k.strokeStyle = "#2a1838";
    k.lineWidth = Math.max(2, R * 0.025);
    k.beginPath();
    k.moveTo(cx, cy);
    k.lineTo(cx - R * 0.55, H);
    k.moveTo(cx, cy);
    k.lineTo(cx + R * 0.55, H);
    k.stroke();
    k.lineWidth = Math.max(1.5, R * 0.012);
    k.strokeStyle = "#3a2450";
    k.beginPath();
    k.arc(cx, cy, R, 0, TAU);
    k.arc(cx, cy, R * 0.93, 0, TAU);
    k.stroke();
    const speichen = 16;
    k.beginPath();
    for (let i = 0; i < speichen; i += 1) {
      const w = (i / speichen) * TAU;
      k.moveTo(cx, cy);
      k.lineTo(cx + Math.cos(w) * R, cy + Math.sin(w) * R);
    }
    k.stroke();
    k.globalAlpha = 1;
    // Seine Lichter.
    const lichtFarben = ["#ffd66b", "#ff7aa8", "#8ee3ff", "#ffffff"];
    for (let i = 0; i < 64; i += 1) {
      const w = (i / 64) * TAU;
      const r = R;
      const x = cx + Math.cos(w) * r;
      const y = cy + Math.sin(w) * r;
      const s = R * 0.05;
      k.globalAlpha = 0.85;
      k.drawImage(glut(lichtFarben[i % 4], s), x - s, y - s, 2 * s, 2 * s);
    }
    for (let i = 0; i < speichen; i += 1) {
      const w = (i / speichen) * TAU;
      for (let j = 1; j <= 4; j += 1) {
        const x = cx + Math.cos(w) * R * j * 0.2;
        const y = cy + Math.sin(w) * R * j * 0.2;
        const s = R * 0.032;
        k.globalAlpha = 0.7;
        k.drawImage(glut(lichtFarben[(i + j) % 4], s), x - s, y - s, 2 * s, 2 * s);
      }
      // Die Gondeln.
      if (i % 2 === 0) {
        const x = cx + Math.cos(w) * R;
        const y = cy + Math.sin(w) * R;
        k.globalAlpha = 0.9;
        k.fillStyle = "#2b1a3a";
        k.fillRect(x - R * 0.05, y + R * 0.02, R * 0.1, R * 0.08);
        k.fillStyle = "#ffcf7a";
        k.globalAlpha = 0.6;
        k.fillRect(x - R * 0.035, y + R * 0.035, R * 0.07, R * 0.03);
      }
    }
    k.globalAlpha = 1;
    const nabe = R * 0.09;
    k.drawImage(glut("#ffe9a8", nabe), cx - nabe, cy - nabe, 2 * nabe, 2 * nabe);
    k.restore();
    // Lichterketten quer über den Platz.
    const ketten = view.hoch ? [0.22, 0.86] : [0.2, 0.9];
    ketten.forEach((hy, n) => {
      const y0 = H * hy;
      const durch = H * 0.05;
      const schritt = 26 * d;
      for (let x = -schritt; x < W + schritt; x += schritt) {
        const u = ((x / W) * 2.2 + n * 0.4) % 1;
        const y = y0 + Math.sin(u * Math.PI) * durch;
        const s = 5 * d;
        k.globalAlpha = 0.75;
        k.drawImage(glut(farben[(Math.floor(x / schritt) + n + farben.length) % farben.length], s * 2.2), x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4);
        k.globalAlpha = 1;
        k.fillStyle = "#fff6dc";
        k.beginPath();
        k.arc(x, y, 1.6 * d, 0, TAU);
        k.fill();
      }
      k.globalAlpha = 0.35;
      k.strokeStyle = "#1a0f22";
      k.lineWidth = d;
      k.beginPath();
      for (let x = -schritt; x < W + schritt; x += 4 * d) {
        const u = ((x / W) * 2.2 + n * 0.4) % 1;
        const y = y0 + Math.sin(u * Math.PI) * durch;
        if (x <= -schritt) k.moveTo(x, y); else k.lineTo(x, y);
      }
      k.stroke();
      k.globalAlpha = 1;
    });
    // Der Lichtkegel auf das Brett.
    const bx = view.ox + (N * view.c) / 2;
    const by = view.oy + (N * view.c) / 2;
    const v = k.createRadialGradient(bx, by, brett * 0.2, bx, by, brett * 1.05);
    v.addColorStop(0, "rgba(255, 214, 150, 0.22)");
    v.addColorStop(1, "rgba(255, 214, 150, 0)");
    k.fillStyle = v;
    k.fillRect(0, 0, W, H);
  }

  // Die roten Samtvorhänge links und rechts, oben der Behang mit Fransen.
  function malVorhaenge(k) {
    const W = view.pw;
    const H = view.ph;
    const d = view.dpr;
    const brett = N * view.c + 2 * view.r;
    const platz = (W - brett) / 2;
    const breit = view.hoch ? Math.max(14 * d, W * 0.075) : Math.max(30 * d, Math.min(platz * 0.62, W * 0.2));
    const oben = view.frei * d;
    for (const links of [true, false]) {
      const s = links ? 1 : -1;
      const x0 = links ? 0 : W;
      const hT = oben + (H - oben) * 0.6;
      const pfad = () => {
        k.beginPath();
        k.moveTo(x0, oben);
        k.lineTo(x0 + s * breit, oben);
        k.quadraticCurveTo(x0 + s * breit * 0.66, oben + (hT - oben) * 0.55, x0 + s * breit * 0.44, hT);
        k.quadraticCurveTo(x0 + s * breit * 0.52, hT + (H - hT) * 0.5, x0 + s * breit * 0.82, H);
        k.lineTo(x0, H);
        k.closePath();
      };
      k.save();
      k.shadowColor = "rgba(0, 0, 0, 0.65)";
      k.shadowBlur = 18 * d;
      k.shadowOffsetX = s * 6 * d;
      pfad();
      k.fillStyle = "#3d0716";
      k.fill();
      k.restore();
      k.save();
      pfad();
      k.clip();
      const v = k.createLinearGradient(x0, 0, x0 + s * breit, 0);
      v.addColorStop(0, "#2a0410");
      v.addColorStop(0.7, "#5c0c22");
      v.addColorStop(1, "#2e0511");
      k.fillStyle = v;
      k.fillRect(0, 0, W, H);
      const falten = Math.max(3, Math.round(breit / (16 * d)));
      for (let f = 0; f < falten; f += 1) {
        const u = (f + 0.5) / falten;
        const bahn = () => {
          k.beginPath();
          k.moveTo(x0 + s * breit * u, oben);
          k.quadraticCurveTo(x0 + s * breit * u * 0.66, oben + (hT - oben) * 0.55, x0 + s * breit * u * 0.44, hT);
          k.quadraticCurveTo(x0 + s * breit * u * 0.52, hT + (H - hT) * 0.5, x0 + s * breit * u * 0.82, H);
        };
        const fb = (breit / falten);
        for (const [w, a] of [[1, 0.1], [0.6, 0.12], [0.28, 0.16]]) {
          bahn();
          k.lineWidth = fb * w;
          k.strokeStyle = `rgba(214, 60, 96, ${a})`;
          k.stroke();
        }
        k.save();
        k.translate(s * fb * 0.5, 0);
        bahn();
        k.lineWidth = Math.max(1, fb * 0.12);
        k.strokeStyle = "rgba(10, 0, 4, 0.45)";
        k.stroke();
        k.restore();
      }
      k.restore();
      // Die goldene Kordel, die ihn rafft.
      k.save();
      k.lineCap = "round";
      k.lineWidth = Math.max(3 * d, breit * 0.07);
      k.strokeStyle = goldVerlauf(k, x0, hT - 10 * d, x0 + s * breit * 0.5, hT + 10 * d);
      k.beginPath();
      k.moveTo(x0, hT - 6 * d);
      k.quadraticCurveTo(x0 + s * breit * 0.3, hT + 10 * d, x0 + s * breit * 0.5, hT - 2 * d);
      k.stroke();
      const qx = x0 + s * breit * 0.5;
      k.fillStyle = goldVerlauf(k, qx - 6 * d, hT, qx + 6 * d, hT + 30 * d);
      k.beginPath();
      k.moveTo(qx, hT);
      k.lineTo(qx - 5 * d, hT + 26 * d);
      k.lineTo(qx + 5 * d, hT + 26 * d);
      k.closePath();
      k.fill();
      k.restore();
    }
    // Der Behang oben, in Bögen, mit Goldborte und Fransen.
    const hv = Math.max(22 * d, Math.min(view.c * 0.75, H * 0.06));
    const boegen = Math.max(4, Math.round(W / (view.c * 1.7)));
    const bw = W / boegen;
    k.save();
    k.shadowColor = "rgba(0, 0, 0, 0.6)";
    k.shadowBlur = 14 * d;
    k.shadowOffsetY = 5 * d;
    k.beginPath();
    k.moveTo(0, oben);
    for (let i = 0; i < boegen; i += 1) {
      k.lineTo(i * bw, oben + hv * 0.55);
      k.quadraticCurveTo((i + 0.5) * bw, oben + hv * 1.35, (i + 1) * bw, oben + hv * 0.55);
    }
    k.lineTo(W, oben);
    k.closePath();
    const vb = k.createLinearGradient(0, oben, 0, oben + hv);
    vb.addColorStop(0, "#2e0511");
    vb.addColorStop(0.6, "#6a1026");
    vb.addColorStop(1, "#3a0715");
    k.fillStyle = vb;
    k.fill();
    k.restore();
    k.save();
    k.lineWidth = Math.max(2, 3 * d);
    k.strokeStyle = goldVerlauf(k, 0, oben, W, oben + hv);
    k.beginPath();
    for (let i = 0; i < boegen; i += 1) {
      k.moveTo(i * bw, oben + hv * 0.55);
      k.quadraticCurveTo((i + 0.5) * bw, oben + hv * 1.35, (i + 1) * bw, oben + hv * 0.55);
    }
    k.stroke();
    // Fransen.
    k.lineWidth = Math.max(1, d);
    k.strokeStyle = "rgba(240, 200, 110, 0.55)";
    k.beginPath();
    for (let i = 0; i < boegen; i += 1) {
      for (let t = 0.05; t < 1; t += 0.07) {
        const x = (i + t) * bw;
        const y = oben + hv * 0.55 + (1 - (2 * t - 1) * (2 * t - 1)) * hv * 0.4;
        k.moveTo(x, y);
        k.lineTo(x, y + 6 * d);
      }
    }
    k.stroke();
    // Quasten an den Spitzen.
    for (let i = 0; i <= boegen; i += 1) {
      const x = i * bw;
      const y = oben + hv * 0.55;
      k.fillStyle = goldVerlauf(k, x - 5 * d, y, x + 5 * d, y + 22 * d);
      k.beginPath();
      k.arc(x, y + 3 * d, 3.2 * d, 0, TAU);
      k.fill();
      k.beginPath();
      k.moveTo(x, y + 4 * d);
      k.lineTo(x - 4 * d, y + 18 * d);
      k.lineTo(x + 4 * d, y + 18 * d);
      k.closePath();
      k.fill();
    }
    k.restore();
  }

  // Das Brett: schwarzer Marmor mit feinen Adern, ein Hauch von Gold in den Fugen.
  function malBrett(k) {
    const c = view.c;
    const x0 = view.ox;
    const y0 = view.oy;
    const B = N * c;
    k.save();
    k.shadowColor = "rgba(0, 0, 0, 0.75)";
    k.shadowBlur = c * 0.8;
    k.shadowOffsetY = c * 0.18;
    k.fillStyle = "#0c0812";
    k.fillRect(x0 - view.r, y0 - view.r, B + 2 * view.r, B + 2 * view.r);
    k.restore();
    for (let y = 0; y < N; y += 1) {
      for (let x = 0; x < N; x += 1) {
        k.fillStyle = (x + y) % 2 ? "#120c1a" : "#17101f";
        k.fillRect(x0 + x * c, y0 + y * c, c, c);
      }
    }
    // Adern im Marmor.
    k.save();
    k.beginPath();
    k.rect(x0, y0, B, B);
    k.clip();
    const rnd = bildZufall(23);
    for (let i = 0; i < 14; i += 1) {
      let x = x0 + rnd() * B;
      let y = y0 + rnd() * B;
      k.beginPath();
      k.moveTo(x, y);
      for (let j = 0; j < 6; j += 1) {
        const nx = x + (rnd() - 0.3) * c * 1.4;
        const ny = y + (rnd() - 0.5) * c * 1.4;
        k.quadraticCurveTo((x + nx) / 2 + (rnd() - 0.5) * c * 0.5, (y + ny) / 2 + (rnd() - 0.5) * c * 0.5, nx, ny);
        x = nx;
        y = ny;
      }
      k.lineWidth = Math.max(1, c * (0.008 + rnd() * 0.015));
      k.strokeStyle = `rgba(200, 180, 230, ${0.04 + rnd() * 0.06})`;
      k.stroke();
    }
    // Ein Glanz, als spiegle der Marmor das Licht von oben.
    const v = k.createLinearGradient(x0, y0, x0 + B, y0 + B);
    v.addColorStop(0, "rgba(255, 230, 190, 0.07)");
    v.addColorStop(0.45, "rgba(255, 230, 190, 0)");
    v.addColorStop(0.7, "rgba(255, 230, 190, 0.035)");
    v.addColorStop(1, "rgba(255, 230, 190, 0)");
    k.fillStyle = v;
    k.fillRect(x0, y0, B, B);
    k.restore();
    // Fugen und Nieten.
    k.strokeStyle = "rgba(255, 214, 150, 0.09)";
    k.lineWidth = Math.max(1, c * 0.018);
    k.beginPath();
    for (let i = 1; i < N; i += 1) {
      k.moveTo(x0 + i * c, y0);
      k.lineTo(x0 + i * c, y0 + B);
      k.moveTo(x0, y0 + i * c);
      k.lineTo(x0 + B, y0 + i * c);
    }
    k.stroke();
    k.fillStyle = "rgba(240, 200, 120, 0.35)";
    for (let i = 1; i < N; i += 1) {
      for (let j = 1; j < N; j += 1) {
        k.beginPath();
        k.arc(x0 + i * c, y0 + j * c, Math.max(1, c * 0.025), 0, TAU);
        k.fill();
      }
    }
  }

  // Der goldene Rahmen mit Rosetten in den Ecken und den Fassungen der Birnen.
  function malRahmen(k) {
    const c = view.c;
    const r = view.r;
    const x0 = view.ox - r;
    const y0 = view.oy - r;
    const A = N * c + 2 * r;
    k.save();
    k.beginPath();
    k.rect(x0, y0, A, A);
    k.rect(view.ox, view.oy, N * c, N * c);
    k.fillStyle = goldVerlauf(k, x0, y0, x0 + A, y0 + A);
    k.fill("evenodd");
    // Kehlen und Kanten.
    const linie = (inset, farbe, w) => {
      k.strokeStyle = farbe;
      k.lineWidth = w;
      k.strokeRect(x0 + inset, y0 + inset, A - 2 * inset, A - 2 * inset);
    };
    linie(c * 0.02, "rgba(60, 34, 6, 0.9)", c * 0.04);
    linie(c * 0.07, "rgba(255, 242, 190, 0.55)", c * 0.02);
    linie(r * 0.5, "rgba(80, 48, 10, 0.55)", c * 0.03);
    linie(r * 0.5 + c * 0.025, "rgba(255, 236, 170, 0.35)", c * 0.015);
    linie(r - c * 0.03, "rgba(255, 242, 190, 0.5)", c * 0.02);
    linie(r - c * 0.005, "rgba(40, 20, 4, 0.95)", c * 0.03);
    // Ein Samtstreifen zwischen Rahmen und Brett.
    k.strokeStyle = "#4a0a1c";
    k.lineWidth = c * 0.06;
    k.strokeRect(view.ox - c * 0.03, view.oy - c * 0.03, N * c + c * 0.06, N * c + c * 0.06);
    k.restore();
    // Die Fassungen der Birnen.
    for (const b of birnenOrte()) {
      k.fillStyle = "#2a1806";
      k.beginPath();
      k.arc(b.x, b.y, c * 0.12, 0, TAU);
      k.fill();
      k.strokeStyle = "rgba(255, 230, 160, 0.6)";
      k.lineWidth = Math.max(1, c * 0.02);
      k.stroke();
      k.fillStyle = "#4b3a2a";
      k.beginPath();
      k.arc(b.x, b.y, c * 0.07, 0, TAU);
      k.fill();
    }
    // Rosetten in den Ecken.
    const ecken = [[x0 + r / 2, y0 + r / 2], [x0 + A - r / 2, y0 + r / 2], [x0 + A - r / 2, y0 + A - r / 2], [x0 + r / 2, y0 + A - r / 2]];
    for (const [ex, ey] of ecken) {
      const R = r * 0.62;
      k.save();
      k.translate(ex, ey);
      for (let i = 0; i < 8; i += 1) {
        k.rotate(TAU / 8);
        k.fillStyle = goldVerlauf(k, -R, -R, R, R);
        k.beginPath();
        k.ellipse(R * 0.55, 0, R * 0.42, R * 0.2, 0, 0, TAU);
        k.fill();
        k.strokeStyle = "rgba(70, 40, 6, 0.6)";
        k.lineWidth = Math.max(1, c * 0.012);
        k.stroke();
      }
      const v = k.createRadialGradient(-R * 0.15, -R * 0.15, 0, 0, 0, R * 0.45);
      v.addColorStop(0, "#ff9aa8");
      v.addColorStop(0.4, "#c0102e");
      v.addColorStop(1, "#4a0412");
      k.fillStyle = v;
      k.beginPath();
      k.arc(0, 0, R * 0.38, 0, TAU);
      k.fill();
      k.strokeStyle = goldVerlauf(k, -R, -R, R, R);
      k.lineWidth = Math.max(1, c * 0.03);
      k.stroke();
      k.restore();
    }
  }

  // Die Messinglampe links im Rahmen, aus der der Strahl kommt.
  function malLampe(k) {
    const c = view.c;
    const x = view.ox - view.r / 2;
    const y = view.oy + (K.LAMPE_Y + 0.5) * c;
    k.save();
    k.shadowColor = "rgba(0, 0, 0, 0.6)";
    k.shadowBlur = c * 0.25;
    k.shadowOffsetY = c * 0.06;
    const messing = (y0, y1) => {
      const v = k.createLinearGradient(0, y0, 0, y1);
      v.addColorStop(0, "#5a3a12");
      v.addColorStop(0.3, "#f3d38a");
      v.addColorStop(0.55, "#b78433");
      v.addColorStop(1, "#4a2e0c");
      return v;
    };
    // Der Körper.
    k.fillStyle = messing(y - c * 0.24, y + c * 0.24);
    k.beginPath();
    k.roundRect(x - c * 0.72, y - c * 0.22, c * 0.86, c * 0.44, c * 0.08);
    k.fill();
    k.restore();
    k.save();
    // Bänder und Kühlrippen.
    k.strokeStyle = "rgba(60, 36, 8, 0.7)";
    k.lineWidth = Math.max(1, c * 0.025);
    for (let i = 0; i < 4; i += 1) {
      const bx = x - c * 0.6 + i * c * 0.1;
      k.beginPath();
      k.moveTo(bx, y - c * 0.2);
      k.lineTo(bx, y + c * 0.2);
      k.stroke();
    }
    // Der Kamin oben.
    k.fillStyle = messing(y - c * 0.42, y - c * 0.2);
    k.beginPath();
    k.roundRect(x - c * 0.48, y - c * 0.4, c * 0.18, c * 0.2, c * 0.03);
    k.fill();
    k.fillStyle = "#3b240a";
    k.fillRect(x - c * 0.52, y - c * 0.43, c * 0.26, c * 0.05);
    // Der Ring um die Linse.
    k.fillStyle = messing(y - c * 0.3, y + c * 0.3);
    k.beginPath();
    k.ellipse(x + c * 0.16, y, c * 0.1, c * 0.29, 0, 0, TAU);
    k.fill();
    k.fillStyle = "#1c1206";
    k.beginPath();
    k.ellipse(x + c * 0.19, y, c * 0.06, c * 0.21, 0, 0, TAU);
    k.fill();
    k.restore();
  }

  // --- Spiegel, Kristalle, Birnen: vorgemalte Bilder ---
  // Ein Spiegel «/» (gedreht um ein Viertel ist er «\»), in Gold – oder fest, in Eisen.
  function spiegelBild(fest, o) {
    const c = view.c;
    const s = Math.ceil(c * 1.3);
    return bild(`spiegel:${fest ? 1 : 0}:${o}:${s}`, s, s, (k) => {
      k.translate(s / 2, s / 2);
      k.rotate(o ? Math.PI / 4 : -Math.PI / 4);
      const L = c * 1.12;
      const T = c * 0.2;
      // Schatten auf dem Marmor.
      k.save();
      k.translate(c * 0.02, c * 0.06);
      k.fillStyle = "rgba(0, 0, 0, 0.45)";
      k.beginPath();
      k.roundRect(-L / 2, -T / 2, L, T, T / 2);
      k.fill();
      k.restore();
      // Der Rahmen.
      const rv = k.createLinearGradient(0, -T / 2, 0, T / 2);
      if (fest) {
        rv.addColorStop(0, "#2b2d33");
        rv.addColorStop(0.35, "#9aa0ab");
        rv.addColorStop(0.6, "#4a4e58");
        rv.addColorStop(1, "#1d1f24");
      } else {
        rv.addColorStop(0, "#5e3b0c");
        rv.addColorStop(0.35, "#ffe6a0");
        rv.addColorStop(0.6, "#b6842c");
        rv.addColorStop(1, "#4a2e08");
      }
      k.fillStyle = rv;
      k.beginPath();
      k.roundRect(-L / 2, -T / 2, L, T, T / 2);
      k.fill();
      // Das Glas.
      const gi = c * 0.035;
      const gv = k.createLinearGradient(-L / 2, -T / 2, L / 2, T / 2);
      if (fest) {
        gv.addColorStop(0, "#4b5566");
        gv.addColorStop(0.4, "#a4b0c2");
        gv.addColorStop(0.55, "#d8e0ec");
        gv.addColorStop(1, "#56606f");
      } else {
        gv.addColorStop(0, "#7f9cc0");
        gv.addColorStop(0.35, "#dcecff");
        gv.addColorStop(0.5, "#ffffff");
        gv.addColorStop(0.65, "#b5cce8");
        gv.addColorStop(1, "#6d88ad");
      }
      k.fillStyle = gv;
      k.beginPath();
      k.roundRect(-L / 2 + gi, -T / 2 + gi, L - 2 * gi, T - 2 * gi, (T - 2 * gi) / 2);
      k.fill();
      // Ein Glanzstreifen.
      k.strokeStyle = "rgba(255, 255, 255, 0.75)";
      k.lineWidth = Math.max(1, c * 0.014);
      k.beginPath();
      k.moveTo(-L / 2 + T * 0.6, -T * 0.16);
      k.lineTo(L / 2 - T * 0.6, -T * 0.16);
      k.stroke();
      // Kugeln an den Enden, die Achse in der Mitte (oder Nieten, wenn fest).
      for (const sx of [-1, 1]) {
        const kx = sx * (L / 2 - T * 0.15);
        const kv = k.createRadialGradient(kx - T * 0.1, -T * 0.1, 0, kx, 0, T * 0.32);
        kv.addColorStop(0, fest ? "#e6eaf0" : "#fff4c8");
        kv.addColorStop(1, fest ? "#3a3d44" : "#8a5a14");
        k.fillStyle = kv;
        k.beginPath();
        k.arc(kx, 0, T * 0.3, 0, TAU);
        k.fill();
      }
      k.fillStyle = fest ? "#2a2c31" : "#6e4510";
      k.beginPath();
      k.arc(0, 0, T * 0.22, 0, TAU);
      k.fill();
      k.fillStyle = fest ? "#c3c9d2" : "#ffe9a8";
      k.beginPath();
      k.arc(-T * 0.05, -T * 0.05, T * 0.1, 0, TAU);
      k.fill();
      if (fest) {
        k.fillStyle = "#1d1f24";
        for (const sx of [-0.28, 0.28]) {
          k.beginPath();
          k.arc(sx * L, 0, T * 0.12, 0, TAU);
          k.fill();
        }
      }
    });
  }

  // Ein heller Schein auf einem Spiegel, an dem der Strahl gerade ist.
  function spiegelGlanz(o) {
    const c = view.c;
    const s = Math.ceil(c * 1.6);
    return bild(`glanz:${o}:${s}`, s, s, (k) => {
      k.translate(s / 2, s / 2);
      k.rotate(o ? Math.PI / 4 : -Math.PI / 4);
      k.scale(1, 0.32);
      const v = k.createRadialGradient(0, 0, 0, 0, 0, c * 0.75);
      v.addColorStop(0, "rgba(255, 246, 214, 0.95)");
      v.addColorStop(0.35, "rgba(255, 214, 140, 0.45)");
      v.addColorStop(1, "rgba(255, 200, 120, 0)");
      k.fillStyle = v;
      k.beginPath();
      k.arc(0, 0, c * 0.75, 0, TAU);
      k.fill();
    });
  }

  // Ein geschliffener Kristall, von oben: blau-violett oder golden.
  function kristallBild(gold) {
    const c = view.c;
    const s = Math.ceil(c * 0.8);
    return bild(`kristall:${gold ? 1 : 0}:${s}`, s, s, (k) => {
      const R = s * 0.44;
      const r = R * 0.52;
      const n = 8;
      const farben = gold
        ? ["#fff3b8", "#f6c64e", "#d18a1c", "#ffe08a", "#a86410", "#ffd36b", "#e7a52c", "#fff0a8"]
        : ["#d9fbff", "#62d2f0", "#2b7fb8", "#9ae6ff", "#5a4fd8", "#7fd8ff", "#3f9fd6", "#c9b8ff"];
      k.translate(s / 2, s / 2);
      const P = (rad, i) => ({ x: Math.cos((i / n) * TAU - Math.PI / 2 + Math.PI / n) * rad, y: Math.sin((i / n) * TAU - Math.PI / 2 + Math.PI / n) * rad });
      for (let i = 0; i < n; i += 1) {
        const a = P(R, i);
        const b = P(R, i + 1);
        const ia = P(r, i);
        const ib = P(r, i + 1);
        k.fillStyle = farben[i];
        k.beginPath();
        k.moveTo(a.x, a.y);
        k.lineTo(b.x, b.y);
        k.lineTo(ib.x, ib.y);
        k.lineTo(ia.x, ia.y);
        k.closePath();
        k.fill();
      }
      const tv = k.createLinearGradient(-r, -r, r, r);
      tv.addColorStop(0, gold ? "#fffbe0" : "#f2feff");
      tv.addColorStop(0.5, gold ? "#ffd86a" : "#8ee3ff");
      tv.addColorStop(1, gold ? "#c88a20" : "#4c8fe0");
      k.fillStyle = tv;
      k.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const p = P(r, i);
        if (i) k.lineTo(p.x, p.y); else k.moveTo(p.x, p.y);
      }
      k.fill();
      k.strokeStyle = gold ? "rgba(255, 250, 220, 0.7)" : "rgba(235, 252, 255, 0.7)";
      k.lineWidth = Math.max(1, s * 0.015);
      k.beginPath();
      for (let i = 0; i < n; i += 1) {
        const a = P(R, i);
        const ia = P(r, i);
        k.moveTo(a.x, a.y);
        k.lineTo(ia.x, ia.y);
      }
      for (let i = 0; i <= n; i += 1) {
        const p = P(R, i);
        if (i) k.lineTo(p.x, p.y); else k.moveTo(p.x, p.y);
      }
      k.stroke();
      // Ein Funkeln.
      k.fillStyle = "rgba(255, 255, 255, 0.95)";
      k.beginPath();
      const fx = -r * 0.35;
      const fy = -r * 0.4;
      const f = s * 0.12;
      k.moveTo(fx, fy - f);
      k.quadraticCurveTo(fx, fy, fx + f * 0.35, fy);
      k.quadraticCurveTo(fx, fy, fx, fy + f);
      k.quadraticCurveTo(fx, fy, fx - f * 0.35, fy);
      k.quadraticCurveTo(fx, fy, fx, fy - f);
      k.fill();
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function zeichneBirnen() {
    const L = birnenOrte();
    const n = L.length;
    const c = view.c;
    const an = state.endet && state.grund === "licht" ? 0 : Math.ceil(state.anzeige * n - 1e-6);
    const knapp = state.anzeige < 0.25 && !state.endet && state.phase !== "bereit";
    const blink = knapp ? 0.55 + 0.45 * Math.sin(state.zeit * 14) : 1;
    const voll = glut("#ffd88a", c * 0.3, 0.12);
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < an && i < n; i += 1) {
      const b = L[i];
      g.globalAlpha = 0.85 * blink;
      g.drawImage(voll, b.x - c * 0.3, b.y - c * 0.3, c * 0.6, c * 0.6);
    }
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#fff6dc";
    for (let i = 0; i < an && i < n; i += 1) {
      const b = L[i];
      g.globalAlpha = blink;
      g.beginPath();
      g.arc(b.x, b.y, c * 0.065, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // Die Linse der Lampe glüht, solange Licht da ist.
  function zeichneLampe(S) {
    const c = view.c;
    const x = view.ox - view.r / 2 + c * 0.2;
    const y = view.oy + (K.LAMPE_Y + 0.5) * c;
    const hell = state.endet && state.grund === "licht" ? 0.15 : 0.5 + 0.5 * S.licht;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = hell;
    const s = c * 0.55;
    g.drawImage(glut("#ffe2a0", s, 0.2), x - s, y - s, 2 * s, 2 * s);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = `rgba(255, 248, 225, ${0.6 + 0.4 * hell})`;
    g.beginPath();
    g.ellipse(x - c * 0.01, y, c * 0.05, c * 0.17, 0, 0, TAU);
    g.fill();
  }

  // Wohin der Strahl läuft, wenn niemand tippt: gepunktet bis hinter den
  // zweiten Spiegel – und rot, wo er den Rahmen träfe.
  function zeichneVorschau(S) {
    if (state.endet || state.phase === "ende") return;
    const weg = kern.voraus(S, 2);
    if (!weg.length) return;
    const k = strahlKopf();
    const c = view.c;
    const punkte = [{ x: k.x, y: k.y }];
    // Noch vor der Mitte des eigenen Feldes: erst dorthin.
    if (kern.imRaster(S.x, S.y) && S.p < 0.5) punkte.push({ x: S.x + 0.5, y: S.y + 0.5 });
    for (const w of weg) {
      if (w.wand) {
        punkte.push({ x: w.x + 0.5 - 0.5 * kern.DX[w.d], y: w.y + 0.5 - 0.5 * kern.DY[w.d], wand: true });
        break;
      }
      punkte.push({ x: w.x + 0.5, y: w.y + 0.5 });
    }
    g.globalCompositeOperation = "lighter";
    const tupf = glut("#ffe6b0", c * 0.06, 0.3);
    let rest = 0.12;
    for (let i = 1; i < punkte.length; i += 1) {
      const a = punkte[i - 1];
      const b = punkte[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let t = rest; t < len; t += 0.2) {
        const u = t / len;
        g.globalAlpha = 0.5;
        g.drawImage(tupf, X(a.x + (b.x - a.x) * u) - c * 0.06, Y(a.y + (b.y - a.y) * u) - c * 0.06, c * 0.12, c * 0.12);
      }
      rest = 0.2 - ((len - rest) % 0.2);
      if (b.wand) {
        const s = c * (0.32 + 0.06 * Math.sin(state.zeit * 9));
        g.globalAlpha = 0.85;
        g.drawImage(glut("#ff5a4a", s, 0.15), X(b.x) - s, Y(b.y) - s, 2 * s, 2 * s);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneKristalle(S) {
    const W = S.W;
    const c = view.c;
    const kr = W.kr[S.k];
    const nach = W.kr[S.k + 1];
    if (!kr) return;
    // Der nächste schimmert schon.
    if (nach) {
      const m = mitteVon(nach.z);
      const b = kristallBild(nach.gold);
      const s = b.width * 0.78;
      g.globalAlpha = 0.3;
      g.drawImage(b, X(m.x) - s / 2, Y(m.y) - s / 2, s, s);
      g.globalAlpha = 1;
    }
    const m = mitteVon(kr.z);
    const puls = ruhig() ? 0.5 : 0.5 + 0.5 * Math.sin(state.zeit * 3.2);
    const neu = clamp((state.zeit - state.kristallSeit) / 0.35, 0, 1);
    g.globalCompositeOperation = "lighter";
    const gs = c * (0.62 + 0.1 * puls) * (0.6 + 0.4 * neu);
    g.globalAlpha = 0.65 + 0.25 * puls;
    g.drawImage(glut(kr.gold ? "#ffcf5a" : "#7fd8ff", gs, 0.1), X(m.x) - gs, Y(m.y) - gs, 2 * gs, 2 * gs);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const b = kristallBild(kr.gold);
    const s = b.width * (0.55 + 0.45 * neu) * (kr.gold ? 1.08 : 1);
    const dy = ruhig() ? 0 : Math.sin(state.zeit * 2.1) * c * 0.03;
    g.drawImage(b, X(m.x) - s / 2, Y(m.y) - s / 2 + dy, s, s);
    // Funkeln.
    if (!ruhig()) {
      const f = (state.zeit * 0.9) % 1;
      if (f < 0.25) {
        const fs = c * 0.18 * Math.sin((f / 0.25) * Math.PI);
        g.globalCompositeOperation = "lighter";
        g.drawImage(glut("#ffffff", fs, 0.2), X(m.x) + c * 0.12 - fs, Y(m.y) - c * 0.14 - fs + dy, 2 * fs, 2 * fs);
        g.globalCompositeOperation = "source-over";
      }
    }
  }

  // Der feste Spiegel, der mit diesem Kristall kommt: schon als Schatten da.
  function zeichneAnkuendigung(S) {
    const kr = S.W.kr[S.k];
    if (!kr?.fest || state.endet) return;
    const m = mitteVon(kr.fest.z);
    const b = spiegelBild(true, kr.fest.o);
    g.globalAlpha = 0.22 + 0.14 * (ruhig() ? 0.5 : 0.5 + 0.5 * Math.sin(state.zeit * 4));
    g.drawImage(b, X(m.x) - b.width / 2, Y(m.y) - b.height / 2);
    g.globalAlpha = 1;
  }

  function zeichneSpiegel(S) {
    const c = view.c;
    const hier = kern.hier(S);
    for (let z = 0; z < N * N; z += 1) {
      const o = S.o[z];
      if (o < 0) continue;
      const fest = S.fest[z] === 1;
      const m = mitteVon(z);
      const x = X(m.x);
      const y = Y(m.y);
      const anim = state.klappBild.get(z);
      const nein = state.nein.get(z);
      let wackel = 0;
      if (nein !== undefined && state.zeit - nein < 0.25) wackel = Math.sin((state.zeit - nein) * 60) * c * 0.03 * (1 - (state.zeit - nein) / 0.25);
      else if (nein !== undefined) state.nein.delete(z);
      // Ein fester erscheint: Er wächst aus dem Boden.
      let gross = 1;
      if (fest && state.zeit - state.festSeit < 0.4 && state.blitz.get(z) === state.festSeit) gross = 0.5 + 0.5 * clamp((state.zeit - state.festSeit) / 0.4, 0, 1);
      if (anim && state.zeit - anim.t < 0.13 && !ruhig()) {
        const u = clamp((state.zeit - anim.t) / 0.13, 0, 1);
        const e = 1 - (1 - u) * (1 - u);
        const w = (anim.von + (o - anim.von) * e) * (Math.PI / 2);
        const b = spiegelBild(fest, 0);
        const cs = Math.cos(w);
        const sn = Math.sin(w);
        g.setTransform(cs, sn, -sn, cs, x + wackel, y);
        g.drawImage(b, -b.width / 2, -b.height / 2);
        g.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        if (anim) state.klappBild.delete(z);
        const b = spiegelBild(fest, o);
        const s = b.width * gross;
        g.drawImage(b, x - s / 2 + wackel, y - s / 2, s, s);
      }
      // Der Strahl ist hier (gesperrt) oder prallte eben ab: ein heller Schein.
      const bl = state.blitz.get(z);
      const frisch = bl !== undefined ? clamp(1 - (state.zeit - bl) / 0.45, 0, 1) : 0;
      const an = z === hier && !state.endet ? 1 : frisch;
      if (an > 0.01) {
        const gl = spiegelGlanz(o);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = an * (0.55 + 0.45 * state.S.licht);
        g.drawImage(gl, x - gl.width / 2, y - gl.height / 2);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      } else if (bl !== undefined) state.blitz.delete(z);
      // Ein Tipp, der nicht ging: kurz rot.
      if (nein !== undefined && state.zeit - nein < 0.3) {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 1 - (state.zeit - nein) / 0.3;
        const s = c * 0.5;
        g.drawImage(glut("#ff4a3a", s, 0.2), x - s, y - s, 2 * s, 2 * s);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
    }
  }

  // Der Strahl: ein Kometenschweif aus Licht, der Kopf hell.
  function zeichneStrahl(S) {
    const c = view.c;
    const k = state.endet ? kern.kopf(S) : strahlKopf();
    const nachEnde = state.endet ? clamp((state.zeit - state.endet) / 0.9, 0, 1) : 0;
    let hell = (0.45 + 0.55 * Math.min(1, S.licht * 1.6)) * (1 - nachEnde);
    if (S.licht < 0.2 && !state.endet && !ruhig()) hell *= 0.78 + 0.22 * Math.sin(state.zeit * 37);
    if (state.phase === "bereit") hell = 0.85;
    if (hell <= 0.01) return;
    // Der Weg rückwärts, bis die Länge des Schweifs erreicht ist.
    const lang = 2.6 + S.v * 0.7;
    const punkte = [{ x: k.x, y: k.y }];
    let summe = 0;
    for (let i = S.ecken.length - 1; i >= 0 && summe < lang; i -= 1) {
      const a = punkte[punkte.length - 1];
      let b = S.ecken[i];
      if (state.endet && i === S.ecken.length - 1 && Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (summe + l > lang) {
        const u = (lang - summe) / l;
        b = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
        summe = lang;
      } else summe += l;
      punkte.push({ x: b.x, y: b.y });
    }
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.lineJoin = "round";
    // In Stücken, hinten blasser.
    let gelaufen = 0;
    const stamp = glut("#ffcf7a", c * 0.3, 0.12);
    for (let i = 1; i < punkte.length; i += 1) {
      const a = punkte[i - 1];
      const b = punkte[i];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      const teile = Math.max(1, Math.ceil(l / 0.35));
      for (let j = 0; j < teile; j += 1) {
        const u0 = j / teile;
        const u1 = (j + 1) / teile;
        const f = 1 - (gelaufen + l * u0) / Math.max(0.001, summe || lang);
        const x0 = X(a.x + (b.x - a.x) * u0);
        const y0 = Y(a.y + (b.y - a.y) * u0);
        const x1 = X(a.x + (b.x - a.x) * u1);
        const y1 = Y(a.y + (b.y - a.y) * u1);
        g.globalAlpha = hell * f * f * 0.55;
        g.drawImage(stamp, (x0 + x1) / 2 - c * 0.3, (y0 + y1) / 2 - c * 0.3, c * 0.6, c * 0.6);
        g.globalAlpha = hell * f * 0.3;
        g.strokeStyle = "#ff9a3c";
        g.lineWidth = c * 0.24;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.globalAlpha = hell * f * 0.6;
        g.strokeStyle = "#ffc46a";
        g.lineWidth = c * 0.11;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.globalAlpha = hell * Math.min(1, f * 1.4);
        g.strokeStyle = "#fff6dc";
        g.lineWidth = c * 0.05;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      gelaufen += l;
    }
    // Der Kopf.
    const ks = c * (0.55 + (ruhig() ? 0 : 0.05 * Math.sin(state.zeit * 11)));
    g.globalAlpha = hell;
    g.drawImage(glut("#ffd88a", ks, 0.1), X(k.x) - ks, Y(k.y) - ks, 2 * ks, 2 * ks);
    const ks2 = c * 0.16;
    g.drawImage(glut("#ffffff", ks2, 0.35), X(k.x) - ks2, Y(k.y) - ks2, 2 * ks2, 2 * ks2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    // Am Rahmen zerstoben.
    if (state.wand) {
      const t = state.zeit - state.wand.t;
      if (t < 0.6) {
        const s = c * (0.5 + t * 2);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 1 - t / 0.6;
        g.drawImage(glut("#ff8a5c", s, 0.1), X(state.wand.x) - s, Y(state.wand.y) - s, 2 * s, 2 * s);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
    }
  }

  function zeichneTeile() {
    const c = view.c;
    g.globalCompositeOperation = "lighter";
    for (const p of state.teile) {
      const k = p.t / p.leben;
      g.globalAlpha = p.art === "staub" ? Math.sin(k * Math.PI) * 0.7 : 1 - k;
      g.fillStyle = p.farbe;
      const r = Math.max(1, p.r * c);
      g.fillRect(X(p.x) - r / 2, Y(p.y) - r / 2, r, r);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneZettel() {
    const c = view.c;
    const d = view.dpr;
    for (const z of state.zettel) {
      const k = z.t / 1.1;
      g.globalAlpha = k < 0.15 ? k / 0.15 : 1 - clamp((k - 0.55) / 0.45, 0, 1);
      const groesse = Math.round((z.gold ? 26 : 20) * d * (1 + 0.2 * Math.max(0, 1 - k * 5)));
      g.font = `800 ${groesse}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "bottom";
      const x = X(z.x);
      const y = Y(z.y) - k * 0.6 * c;
      g.lineWidth = 4 * d;
      g.strokeStyle = "rgba(20, 8, 30, 0.85)";
      g.strokeText(z.text, x, y);
      g.fillStyle = z.gold ? "#ffd56b" : "#e9fbff";
      g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  // Die Gegner mit derselben Welt: blasse Funken, wo ihr Strahl gerade war.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const c = view.c;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (!Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      const x = X(o.a / 10);
      const y = Y(o.b / 10);
      const s = c * 0.36;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.55 * (o.blass ?? 1);
      g.drawImage(glut(o.farbe || "#d9c7ff", s, 0.15), x - s, y - s, 2 * s, 2 * s);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      zeigen.push({ ...o, sx: x / view.dpr, sy: (y - s * 0.6) / view.dpr });
    });
    if (!zeigen.length) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Für Neue: Der erste Spiegel pulsiert, darunter ein Satz.
  function zeichneHilfe(S) {
    const c = view.c;
    const d = view.dpr;
    if (state.cursor.an && state.phase !== "zuschauen") {
      const x = X(state.cursor.x);
      const y = Y(state.cursor.y);
      g.strokeStyle = "rgba(255, 226, 150, 0.9)";
      g.lineWidth = Math.max(2, c * 0.04);
      g.beginPath();
      g.roundRect(x + c * 0.05, y + c * 0.05, c * 0.9, c * 0.9, c * 0.12);
      g.stroke();
    }
    if (!state.neuling || S.k > 0 || S.klapps > 0 || state.phase === "zuschauen" || state.endet) return;
    const z = kern.idx(2, K.LAMPE_Y);
    const m = mitteVon(z);
    const puls = ruhig() ? 0.5 : 0.5 + 0.5 * Math.sin(state.zeit * 5);
    g.strokeStyle = `rgba(255, 230, 160, ${0.45 + 0.45 * puls})`;
    g.lineWidth = Math.max(2, c * 0.05);
    g.beginPath();
    g.arc(X(m.x), Y(m.y), c * (0.52 + 0.08 * puls), 0, TAU);
    g.stroke();
    const text = state.beruehrung ? "Tipp auf diesen Spiegel – er klappt um" : "Klick auf diesen Spiegel – er klappt um";
    g.font = `700 ${Math.round(15 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.lineWidth = 4 * d;
    g.strokeStyle = "rgba(14, 6, 20, 0.85)";
    g.fillStyle = "#ffe9b8";
    if (view.seitlich) {
      // Quer und flach: rechts neben dem Brett, auf der Höhe der Lampe, in zwei Zeilen.
      const [a, b] = text.split(" – ");
      g.textAlign = "left";
      g.textBaseline = "middle";
      const tx = view.ox + N * c + view.r + 16 * d;
      const ty = Y(K.LAMPE_Y + 0.5);
      for (const [zeile, dy] of [[`${a} –`, -10], [b, 10]]) {
        g.strokeText(zeile, tx, ty + dy * d);
        g.fillText(zeile, tx, ty + dy * d);
      }
      return;
    }
    g.textAlign = "center";
    g.textBaseline = "top";
    const ty = view.oy + N * c + view.r + 8 * d;
    const tx = view.ox + (N * c) / 2;
    g.strokeText(text, tx, ty);
    g.fillText(text, tx, ty);
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(hinter(), 0, 0);
    zeichneBirnen();
    zeichneLampe(S);
    zeichneAnkuendigung(S);
    zeichneVorschau(S);
    zeichneKristalle(S);
    zeichneSpiegel(S);
    zeichneStrahl(S);
    zeichneGeister();
    zeichneTeile();
    zeichneZettel();
    zeichneHilfe(S);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselbe Welt, und der Strahl
  // läuft Schritt für Schritt neu – mit denselben Tipps wie damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.gelesen = -1;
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
    // Wie im Spiel: Der Tipp eines Eingabeschritts gilt gleich nach diesem
    // Schritt (beim Start: zur Zeit null) – so steht das Brett zu jeder
    // Spielzeit genau so da wie damals.
    const lies = () => {
      state.gelesen = S.tick;
      const o = lauf.ort(S.ms);
      if (!o) return false;
      const c = Math.round(o.c) || 0;
      const klapps = Math.floor(c / 128);
      const z = Math.floor((c % 128) / 2) - 1;
      if (klapps > S.klapps && z >= 0) {
        if (kern.klappe(S, z)) state.letzte = z;
        ereignisse(S);
      }
      state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c };
      // Damals war hier Schluss – auch wenn der Strahl hier noch läuft.
      if (c & 1) { verlorenNach(S); return true; }
      return false;
    };
    let n = 0;
    while (!state.endet && !S.aus && n < 400) {
      if (S.tick % K.EIN === 0 && state.gelesen !== S.tick && lies()) break;
      if (S.ms + K.TAKT_MS > t + 1e-6) break;
      merkeVor(S);
      kern.schritt(S);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Die Aufzeichnung sagt «hier war Schluss», der Lauf selbst noch nicht.
  function verlorenNach(S) {
    if (state.endet) return;
    const k = kern.kopf(S);
    S.aus = true;
    S.grund = "wand";
    ende({ grund: "wand", x: k.x, y: k.y }, true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Die erste Probe der
  // Aufzeichnung ist der Stand zur Spielzeit null (mit einem ersten Tipp).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    eingabe();
    gegner?.los();
    kulisseAn();
    ton("spiegelkabinett.los", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.warte = [];
    state.letzte = -1;
    state.ziel = { a: Math.round(kern.kopf(state.S).x * 10), b: Math.round(kern.kopf(state.S).y * 10), c: 0 };
    state.vor = null;
    state.klappBild = new Map();
    state.blitz = new Map();
    state.nein = new Map();
    state.kristallSeit = -9;
    state.festSeit = -9;
    state.anzeige = 1;
    state.teile = [];
    state.zettel = [];
    state.wand = null;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt spk-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    promptSetzen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Tipp: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Ein Tipp klappt einen Spiegel um." : "Ein Klick klappt einen Spiegel um, die Leertaste den nächsten vor dem Strahl.";
    const text = `${wie} Lenk den Lichtstrahl durch die Kristalle – trifft er den Rahmen, ist es aus. Das Licht verblasst; jeder Kristall macht es wieder hell.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 20);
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

  const GRUND_TEXT = {
    wand: "Der Strahl traf den Rahmen",
    licht: "Das Licht ist erloschen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    state.warte = [];
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Kristalle und die goldenen.
    const normal = S.k - S.gold;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${normal} ${normal === 1 ? "Kristall" : "Kristalle"}`, punkte: normal },
        { was: `${S.gold} ${S.gold === 1 ? "goldener" : "goldene"} × ${K.GOLD_P}`, punkte: S.gold * K.GOLD_P },
      ],
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${S.klapps} ${S.klapps === 1 ? "Spiegel" : "Spiegel"} geklappt`,
        `${Math.round(S.ms / 1000)} s`,
      ].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Spiegelkabinett",
    area: "problemloesen",
    accent: "#E8B64C",
    accentDark: "#9a6b16",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "mirrorCabinet", fassung: "s1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "mirrorCabinet", host, art: "tempo", fassung: "s1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: Der Tipp gilt dem Spiegel darunter (oder dem nächsten).
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType === "touch" && !state.beruehrung) { state.beruehrung = true; promptSetzen(); }
    state.cursor.an = false;
    const z = feldBei(event.clientX, event.clientY);
    if (state.autopilot) return;
    if (z >= 0) tippe(z);
    if (state.phase === "bereit" && !shell.live) losGehts();
  });

  // Tasten: Leertaste klappt den nächsten Spiegel vor dem Strahl; Pfeile
  // wählen ein Feld, Enter klappt es.
  function naechsterVorne() {
    const S = state.S;
    const w = kern.voraus(S, 9, 4 * N).find((f) => f.spiegel && !S.fest[f.z]);
    return w ? w.z : -1;
  }
  const PFEIL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  document.addEventListener("keydown", (event) => {
    const pfeil = PFEIL[event.key];
    const taste = event.key === " " || event.key === "Enter";
    if (!pfeil && !taste) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat && taste) return;
    const C = state.cursor;
    if (pfeil) {
      if (C.an) {
        C.x = clamp(C.x + pfeil[0], 0, N - 1);
        C.y = clamp(C.y + pfeil[1], 0, N - 1);
      }
      C.an = true;
      return;
    }
    if (!state.autopilot) {
      if (event.key === "Enter" && C.an) tippe(kern.idx(C.x, C.y));
      else if (state.phase === "spiel" || state.phase === "bereit") tippe(naechsterVorne());
    }
    if (state.phase === "bereit" && !shell.live) losGehts();
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: das Brett und die ersten n Kristalle – für die
  // Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    kern.kristallBis(W, n);
    const brett = Array.from(W.o0, (o) => (o < 0 ? "." : o ? "\\" : "/")).join("");
    return `${brett}\n${W.kr.slice(0, n).map((k, j) => `${j} ${k.z}${k.gold ? " G" : ""}${k.fest ? ` F${k.fest.z}/${k.fest.o}` : ""}`).join("\n")}`;
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSpiegelkabinett = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, tippe, feldBei,
    // Wo die Mitte eines Feldes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (z) => { const m = mitteVon(z); return { x: X(m.x) / view.dpr, y: Y(m.y) / view.dpr }; },
    // Der eingebaute Pilot spielt (true, oder { denk, hand, … }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
