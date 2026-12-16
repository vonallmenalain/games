/*
 * sturmauge.js – Auge des Sturms.
 * ---------------------------------------------------------------------------
 * Der Blick fällt von oben ins ruhige Auge eines Hurrikans: Nacht, das Meer
 * glänzt im Mondlicht, ringsum dreht sich die Wolkenwand, es blitzt und
 * regnet in Bändern. Im Auge kreist eine Sturmschwalbe auf fester Bahn.
 *
 * Aus der Wolkenwand lösen sich Ringe aus Wolken und ziehen sich zur Mitte
 * zusammen. Jeder Ring hat Lücken – durch eine davon muss die Schwalbe,
 * wenn der Ring über ihre Bahn zieht. Links halten (A, Pfeil links, linke
 * Bildhälfte): Sie kreist gegen den Uhrzeigersinn. Rechts halten: mit ihm.
 * Erfasst sie ein Ring, stürzt sie ins Meer und die Runde ist vorbei.
 * Seitlich an eine Wand stossen ist kein Sturz: Die Wand hält sie auf.
 * Gezählt werden die Ringe, die über sie hinweggezogen sind.
 *
 * Die Ringe kommen in Mustern (Tor, Doppeltor, Zickzack, Kranz, Gegentor,
 * Wendeltreppe, Schlange, Wirbel – ein Ring, der sich dreht und sie
 * schiebt). Jedes kommt ab seiner Stufe das erste Mal für sich, danach
 * würfelt der Zufall (zufall.js; im Turnier für alle dieselbe Welt). Alle
 * 20 Sekunden kehrt der Sturm seine Drehung um (die Kamera dreht dann
 * andersherum, nur fürs Bild), und gleich danach kommt die Böe: eine lange
 * Wendeltreppe, fest und vorhersehbar. Schaffbar ist jeder Ring: Er kommt
 * erst, wenn die Schwalbe von überall im vorigen Ring hinkommt (abstand),
 * und nur, wenn man ihn lange genug sieht (LESE) – sonst kommt statt des
 * Musters ein Tor.
 *
 * Die ersten Sekunden sind ruhig: breite Tore in gleichmässigem Takt. Ab
 * vier Sekunden steigt die Stufe, nach einer Minute ist sie 1 und steigt
 * langsamer weiter: Die Ringe kommen schneller, man sieht sie kürzer, die
 * Lücken werden schmaler und die Muster dichter.
 *
 * Gerechnet wird in festen Schritten (TAKT); wer dieselben Eingaben zur
 * selben Zeit gibt, sieht denselben Lauf. Die Gegner (geist.js) kreisen als
 * Schwalben aus Licht mit (a: ihr Winkel in Tausendstelradiant, frei
 * weitergezählt; c: 1 links, 2 rechts, 4 der Sturz, 8 an einer Wand), und
 * die besten Läufe lassen sich anschauen (?zuschauen=): mit derselben Saat
 * derselbe Sturm.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "sturmauge") return;

  const host = document.querySelector("#stm-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Ringe – welches Muster, wie gedreht, wie breit.
  // Blitze, Regen und Wellen nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("stormEye") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: der Sturm, seine Ringe und die Schwalbe – ohne Bild und ohne Ton.
  //
  // Winkel wie auf der Leinwand: 0 rechts, π/2 unten, wachsend im
  // Uhrzeigersinn. Die Schwalbe fliegt auf dem Kreis RB um die Mitte; ihr
  // Winkel phi läuft frei weiter (nicht auf 0 … 2π gestutzt), damit die
  // Aufzeichnung zwischen zwei Proben nicht über den ganzen Kreis springt.
  function kernBauen() {
    const TAU = Math.PI * 2;
    const K = {
      TAKT: 1 / 240,
      N: 6,                 // Sektoren je Ring
      RB: 1,                // Radius der Bahn der Schwalbe
      SICHT: 2.2,           // hier tauchen die Ringe aus der Wolkenwand auf (Einheiten)
      HALB: 0.1,            // halbe Breite der Schwalbe (rad) – näher kommt sie keiner Wand
      TOT: 0.035,           // erfasst ein Ring sie, so weit darf ihre Mitte neben der Wand sein
      PHI0: Math.PI / 2,    // hier beginnt sie: unten
      EINFLUG: 4,           // so lange bleibt alles auf der ersten Stufe (s)
      VOLL: 60,             // hier ist die Stufe 1
      NACH: 90,             // danach steigt sie in 90 s um 1 …
      DMAX: 1.5,            // … bis höchstens 1,5
      SICHT_T0: 1.5,        // so lange sieht man einen Ring kommen, am Anfang (s) …
      SICHT_T1: 0.62,       // … auf Stufe 1 …
      SICHT_TMIN: 0.55,     // … und höchstens so kurz
      W0: 5.0,              // so schnell kreist die Schwalbe (rad/s), am Anfang …
      W1: 6.8,              // … auf Stufe 1 …
      WMAX: 7.6,            // … und höchstens
      LESE: 0.22,           // so viel Zeit bleibt jedem Ring mindestens zum Lesen
      ERSTER: 2.4,          // da kommt der erste Ring an
      WENDE: 20,            // alle 20 s kehrt der Wirbel um – danach eine Böe
    };
    const SEK = TAU / K.N;
    const VOLLMASKE = (1 << K.N) - 1;
    const norm = (x) => ((x % TAU) + TAU) % TAU;
    const lerp = (a, b, k) => a + (b - a) * k;

    // Die Stufe: 0 im Einflug, 1 nach einer Minute, danach langsamer weiter.
    function stufe(t) {
      if (t <= K.EINFLUG) return 0;
      if (t <= K.VOLL) return ((t - K.EINFLUG) / (K.VOLL - K.EINFLUG)) ** 0.85;
      return Math.min(K.DMAX, 1 + (t - K.VOLL) / K.NACH);
    }
    // So lange sieht man einen Ring, bevor er die Bahn erreicht.
    const sichtzeit = (d) => (d <= 1 ? lerp(K.SICHT_T0, K.SICHT_T1, d) : Math.max(K.SICHT_TMIN, lerp(K.SICHT_T1, K.SICHT_TMIN, (d - 1) / (K.DMAX - 1))));
    // So schnell ziehen die Ringe heran (Einheiten je Sekunde).
    const tempo = (t) => (K.SICHT - K.RB) / sichtzeit(stufe(t));
    // So schnell kreist die Schwalbe.
    const omega = (t) => {
      const d = stufe(t);
      return d <= 1 ? lerp(K.W0, K.W1, d) : lerp(K.W1, K.WMAX, (d - 1) / (K.DMAX - 1));
    };
    // Der Spielraum zwischen zwei Ringen über das reine Hinfliegen hinaus:
    // zwischen zwei Mustern (aussen) mehr als innerhalb eines Musters.
    const randAussen = (d) => (d <= 1 ? lerp(0.85, 0.18, d) : lerp(0.18, 0.12, (d - 1) / (K.DMAX - 1)));
    const pause = (d) => lerp(0.4, 0.12, Math.min(1, d));
    const randInnen = (d) => 0.55 * randAussen(d);
    // So lange ist ein Ring auf der Bahn (seine Dicke in Sekunden).
    const dicke = (d) => lerp(0.17, 0.11, Math.min(1, d));

    // Wie weit die Ringe bis t herangezogen sind: das Integral von tempo,
    // in Schritten von 1/120 s vorausgerechnet. Nur fürs Bild – ob ein Ring
    // trifft, entscheidet seine Ankunftszeit.
    const WEG_DT = 1 / 120;
    const wegTab = [0];
    function weg(t) {
      if (!(t > 0)) return tempo(0) * t;
      const i = t / WEG_DT;
      const n = Math.floor(i);
      while (wegTab.length <= n + 1) {
        const j = wegTab.length;
        wegTab.push(wegTab[j - 1] + 0.5 * (tempo((j - 1) * WEG_DT) + tempo(j * WEG_DT)) * WEG_DT);
      }
      return wegTab[n] + (wegTab[n + 1] - wegTab[n]) * (i - n);
    }

    // Die geschlossenen (oder offenen) Läufe einer Maske: [erster Sektor, Länge].
    const LAEUFE = [];
    for (let m = 0; m <= VOLLMASKE; m += 1) {
      const l = [];
      if (m === VOLLMASKE) l.push([0, K.N]);
      else if (m) {
        let s = 0;
        while ((m >> s) & 1) s += 1;     // ein offener Sektor: dort beginnt die Runde
        for (let k = 1; k <= K.N; k += 1) {
          const i = (s + k) % K.N;
          if ((m >> i) & 1) {
            if (l.length && l[l.length - 1].ende === i) { l[l.length - 1][1] += 1; l[l.length - 1].ende = (i + 1) % K.N; } else { const lauf = [i, 1]; lauf.ende = (i + 1) % K.N; l.push(lauf); }
          }
        }
      }
      LAEUFE.push(l.map(([a, n]) => [a, n]));
    }
    // Die Lücke: alles zu ausser w Sektoren ab s.
    const luecke = (s, w) => {
      let m = VOLLMASKE;
      for (let i = 0; i < w; i += 1) m &= ~(1 << (((s + i) % K.N + K.N) % K.N));
      return m;
    };
    // Wie ein Ring zur Zeit t gedreht ist.
    const drehung = (r, t) => r.rot + r.wr * (t - r.t);
    // Die Wände eines Rings zur Zeit t als Bögen [von, bis] (bis > von),
    // um rand verbreitert (negativ: verschmälert).
    function waende(r, t, rand = 0) {
      const o = drehung(r, t);
      return LAEUFE[r.zu].map(([a, n]) => [o + a * SEK - rand, o + (a + n) * SEK + rand]);
    }
    // Die offenen Bögen, um rand verschmälert – wo die Mitte der Schwalbe sein darf.
    function offen(r, t, rand = 0) {
      const o = drehung(r, t);
      return LAEUFE[VOLLMASKE & ~r.zu].map(([a, n]) => [o + a * SEK + rand, o + (a + n) * SEK - rand]).filter(([a, b]) => b > a);
    }
    // Ob ein Winkel in einem der Bögen liegt.
    const inBogen = (phi, [a, b]) => norm(phi - a) < b - a;
    // Kürzester Weg von phi in einen Bogen (0, wenn schon drin) – mit Vorzeichen.
    function wegZu(phi, [a, b]) {
      if (inBogen(phi, [a, b])) return 0;
      const vor = norm(a - phi);
      const zurueck = norm(phi - b);
      return vor <= zurueck ? vor : -zurueck;
    }
    // Wie weit es von einem Bogen-Satz zum andern schlimmstenfalls ist: Wo auch
    // immer die Schwalbe in den offenen Bögen von a steht, so weit muss sie
    // höchstens fliegen, bis sie in einem offenen Bogen von b ist.
    function abstand(von, nach) {
      let max = 0;
      for (const [a, b] of von) {
        const n = Math.max(1, Math.ceil((b - a) / 0.02));
        for (let i = 0; i <= n; i += 1) {
          const p = a + ((b - a) * i) / n;
          let min = Infinity;
          for (const bo of nach) min = Math.min(min, Math.abs(wegZu(p, bo)));
          max = Math.max(max, min);
        }
      }
      return max;
    }

    // Die Muster. Jedes kommt ab seiner Stufe (ab) das erste Mal für sich,
    // danach würfelt der Zufall nach Gewicht (w). bau gibt die Ringe zurück:
    // Masken in Sektoren, relativ zur Drehung des Musters.
    const breite = (d, z) => (d < 0.2 ? 3 : d < 0.45 ? 2 : z() < 0.3 ? 2 : 1);
    const richtung = (z) => (z() < 0.5 ? 1 : -1);
    const MUSTER = [
      // Ein Tor: eine Lücke.
      { name: "tor", ab: 0, w: 2.5, bau: (d, z) => [{ zu: luecke(0, breite(d, z)) }] },
      // Zwei Tore knapp hintereinander, das zweite um einen Sektor versetzt.
      { name: "doppel", ab: 0.18, w: 2, bau: (d, z) => { const w = Math.max(1, breite(d, z)); const r = richtung(z); return [{ zu: luecke(0, w) }, { zu: luecke(r, w) }]; } },
      // Halb zu, halb offen – im Wechsel.
      { name: "zickzack", ab: 0.28, w: 2, bau: (d, z) => {
        const n = 3 + Math.floor(Math.min(1, d) * 2.5 + z());
        const w = d > 0.7 && z() < 0.5 ? 2 : 3;
        return Array.from({ length: n }, (_, i) => ({ zu: luecke(i % 2 ? 3 : 0, w) }));
      } },
      // Jeder zweite Sektor zu, im Wechsel.
      { name: "kranz", ab: 0.38, w: 1.6, bau: (d, z) => {
        const n = 3 + Math.floor(Math.min(1, d) * 2 + z());
        return Array.from({ length: n }, (_, i) => ({ zu: i % 2 ? 0b101010 : 0b010101 }));
      } },
      // Zwei Lücken einander gegenüber.
      { name: "gegen", ab: 0.48, w: 1.5, bau: () => [{ zu: luecke(0, 2) }, { zu: luecke(3, 2) }] },
      // Die Wendeltreppe: die Lücke wandert Ring um Ring weiter.
      { name: "leiter", ab: 0.56, w: 1.5, bau: (d, z) => {
        const n = 4 + Math.floor(Math.min(1, d) * 3 + z());
        const w = d < 0.6 ? 2 : 1;
        const r = richtung(z);
        return Array.from({ length: n }, (_, i) => ({ zu: luecke(i * r, w) }));
      } },
      // Die Schlange: die Lücke springt einen Sektor hin oder her.
      { name: "schlange", ab: 0.66, w: 1.3, bau: (d, z) => {
        const n = 4 + Math.floor(Math.min(1, d) * 2 + z());
        const w = d < 0.6 ? 2 : 1;
        let s = 0;
        return Array.from({ length: n }, (_, i) => { if (i) s += richtung(z); return { zu: luecke(s, w) }; });
      } },
      // Der Wirbel: ein Ring, der sich dreht, während er herankommt.
      { name: "wirbel", ab: 0.76, w: 1.2, bau: (d, z) => {
        const n = d > 0.85 ? 2 : 1;
        const w = d > 1.1 ? 1 : 2;
        const r = richtung(z);
        return Array.from({ length: n }, (_, i) => ({ zu: luecke(0, w), dreh: (i % 2 ? -r : r) * (0.28 + 0.2 * Math.min(1, d)) }));
      } },
    ];
    // Die Böe nach jeder Wende: eine lange Wendeltreppe in die neue Richtung.
    const BOEE = {
      name: "boee", bau: (d, z, k) => {
        const n = Math.min(10, 5 + k);
        const w = k <= 1 ? 2 : 1;
        const r = k % 2 ? 1 : -1;
        return Array.from({ length: n }, (_, i) => ({ zu: luecke(i * r, w) }));
      },
    };

    function neueWelt(zahl) {
      return { ringe: [], zahl, ende: 0, neu: 0, wende: 1, nr: 0, ersatz: 0 };
    }

    // Wann ein Ring frühestens ankommen darf, damit die Schwalbe von überall
    // im vorigen hinkommt, und ob er dann lesbar bleibt.
    function setze(W, roh, rand, vor) {
      const tVorEnde = vor ? vor.t + vor.dt : 0;
      const ring = { nr: W.nr, t: 0, dt: dicke(stufe(tVorEnde)), zu: roh.zu, rot: roh.rot, wr: 0, muster: roh.muster, erst: roh.erst };
      const von = vor ? offen(vor, tVorEnde, K.HALB) : [[K.PHI0, K.PHI0]];
      const nach = offen(ring, 0, K.HALB + 0.05);
      const weite = abstand(von, nach);
      const om = omega(tVorEnde);
      ring.t = vor ? tVorEnde + weite / om + rand : K.ERSTER;
      ring.dt = dicke(stufe(ring.t));
      if (roh.dreh) ring.wr = roh.dreh * omega(ring.t);
      ring.weite = weite;
      // Lesbar: Was man sieht, muss man noch erreichen können.
      const ok = weite <= omega(ring.t) * (sichtzeit(stufe(ring.t)) - K.LESE) + 1e-9;
      return { ring, ok };
    }

    function anhaengen(W) {
      const z = W.zahl;
      const vor = W.ringe[W.ringe.length - 1] || null;
      if (!vor) {
        // Der erste Ring: eine breite Lücke genau dort, wo sie fliegt.
        const w = 3;
        const rot = K.PHI0 - (w / 2) * SEK;
        const { ring } = setze(W, { zu: luecke(0, w), rot, muster: "tor", erst: true }, 0, null);
        W.ringe.push(ring);
        W.nr += 1;
        W.ende = ring.t + ring.dt;
        return;
      }
      const t0 = vor.t + vor.dt;
      const d = stufe(t0);
      let art = null;
      let liste = null;
      if (t0 + pause(d) >= W.wende * K.WENDE) {
        art = BOEE;
        liste = BOEE.bau(d, z, W.wende);
        W.wende += 1;
      } else if (W.neu < MUSTER.length && d >= MUSTER[W.neu].ab) {
        art = MUSTER[W.neu];
        W.neu += 1;
        liste = art.bau(d, z);
      } else {
        const moeglich = MUSTER.filter((m) => d >= m.ab);
        let x = z() * moeglich.reduce((s, m) => s + m.w, 0);
        art = moeglich.find((m) => (x -= m.w) < 0) || moeglich[moeglich.length - 1];
        liste = art.bau(d, z);
      }
      // Wo die Lücke des vorigen Rings ist (die erste, wenn er mehrere hat).
      const mitteVor = offen(vor, t0, 0).reduce((m, [a, b]) => m ?? (a + b) / 2, null) ?? 0;
      // Wo die erste Lücke des Musters liegt, ungedreht.
      const [l0, n0] = LAEUFE[VOLLMASKE & ~liste[0].zu][0];
      const anVor = mitteVor - (l0 + n0 / 2) * SEK;
      // Probeweise setzen: Passt der erste Ring nicht (zu weit weg, um ihn
      // rechtzeitig zu lesen), beginnt das Muster dort, wo die vorige Lücke
      // ist. Passt dann ein späterer Ring nicht, kommt statt des Musters ein
      // Tor nahe der letzten Lücke. Die Böe beginnt immer an der vorigen
      // Lücke – so kommt sie verlässlich.
      const versuche = (rot) => {
        const neu = [];
        let letzter = vor;
        for (let i = 0; i < liste.length; i += 1) {
          const rand = i === 0 ? randAussen(d) + pause(d) : randInnen(d);
          const r = setze(W, { ...liste[i], rot, muster: art.name, erst: i === 0 }, rand, letzter);
          if (!r.ok) return { neu, bei: i };
          r.ring.nr = W.nr + neu.length;
          neu.push(r.ring);
          letzter = r.ring;
        }
        return { neu, bei: -1 };
      };
      const zufaellig = z() * TAU;
      let v = versuche(art === BOEE ? anVor : zufaellig);
      if (v.bei === 0 && art !== BOEE) v = versuche(anVor + (z() - 0.5) * 0.4);
      const neu = v.neu;
      if (v.bei >= 0) {
        W.ersatz += 1;
        neu.length = 0;
        const w = breite(d, z);
        const rotTor = mitteVor - (w / 2) * SEK + (z() - 0.5) * SEK;
        const r = setze(W, { zu: luecke(0, w), rot: rotTor, muster: "tor", erst: true }, randAussen(d) + pause(d), vor);
        r.ring.nr = W.nr;
        neu.push(r.ring);
      }
      for (const r of neu) W.ringe.push(r);
      W.nr += neu.length;
      const l = neu[neu.length - 1];
      W.ende = l.t + l.dt;
    }

    function weltBis(W, t) {
      while (W.ende < t || !W.ringe.length) anhaengen(W);
    }

    function neuerLauf(W) {
      weltBis(W, 10);
      return {
        W,
        uhr: 0,
        tick: 0,
        phi: K.PHI0,
        dir: 0,             // -1 gegen den Uhrzeigersinn (links), 1 mit (rechts)
        aus: false,
        grund: "",
        punkte: 0,
        gezaehlt: 0,        // so viele Ringe sind ganz vorbei
        i0: 0,              // ab hier können Ringe noch auf der Bahn sein
        anstoss: false,     // sie liegt an einer Wand an
        anstossZuvor: false,
        ereignis: [],
      };
    }

    // Eine Wand, die sich dreht, schiebt die Schwalbe vor sich her.
    function schieben(S, r, t) {
      for (const [a, b] of waende(r, t, K.HALB)) {
        const u = norm(S.phi - a);
        const len = b - a;
        if (u >= len) continue;
        S.phi += u < len - u ? -u - 1e-6 : len - u + 1e-6;
      }
    }

    // Wie weit sie in diesem Schritt fliegen darf: Eine Wand auf der Bahn
    // hält sie auf, seitlich ist das kein Sturz.
    function begrenzen(S, r, t, d) {
      for (const [a, b] of waende(r, t, K.HALB)) {
        const u = norm(S.phi - a);
        const len = b - a;
        if (u < len) {
          // Schon an der Wand (der Ring kam knapp neben ihr an): nur weg von ihr.
          const zumEnde = len - u;
          if ((d > 0 && zumEnde > u) || (d < 0 && u >= zumEnde)) { S.anstoss = true; return 0; }
          continue;
        }
        if (d > 0) {
          const frei = norm(a - S.phi);
          if (d >= frei) { d = Math.max(0, frei - 1e-6); S.anstoss = true; }
        } else if (d < 0) {
          const frei = norm(S.phi - b);
          if (-d >= frei) { d = -Math.max(0, frei - 1e-6); S.anstoss = true; }
        }
      }
      return d;
    }

    // Ob ein Ring sie zur Zeit t erfasst.
    const erfasst = (r, t, phi) => waende(r, t, K.TOT).some((bo) => inBogen(phi, bo));
    const aufDerBahn = (r, t) => r.t <= t && t <= r.t + r.dt;

    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      const t = S.tick * K.TAKT;
      S.uhr = t;
      const W = S.W;
      weltBis(W, t + 8);
      const R = W.ringe;
      while (S.i0 < R.length && R[S.i0].t + R[S.i0].dt < t - 0.5) S.i0 += 1;
      S.anstossZuvor = S.anstoss;
      S.anstoss = false;
      let d = S.dir * omega(t) * K.TAKT;
      for (let i = S.i0; i < R.length && R[i].t <= t; i += 1) {
        const r = R[i];
        if (!aufDerBahn(r, t)) continue;
        if (r.wr) schieben(S, r, t);
        if (d) d = begrenzen(S, r, t, d);
      }
      S.phi += d;
      if (S.anstoss && !S.anstossZuvor && S.dir) S.ereignis.push({ art: "anstoss" });
      for (let i = S.i0; i < R.length && R[i].t <= t; i += 1) {
        const r = R[i];
        if (!aufDerBahn(r, t)) continue;
        if (erfasst(r, t, S.phi)) {
          S.aus = true;
          S.grund = r.wr ? "wirbel" : "ring";
          S.ereignis.push({ art: "sturz", nr: r.nr, grund: S.grund });
          return;
        }
      }
      while (S.gezaehlt < R.length && R[S.gezaehlt].t + R[S.gezaehlt].dt <= t) {
        const r = R[S.gezaehlt];
        S.gezaehlt += 1;
        S.punkte += 1;
        S.ereignis.push({ art: "ring", nr: r.nr, muster: r.muster });
      }
      const wende = Math.floor(t / K.WENDE);
      if (wende > Math.floor((t - K.TAKT) / K.WENDE)) S.ereignis.push({ art: "wende", k: wende });
    }

    // Wohin es zur nächsten Lücke am kürzesten ist – ohne durch eine Wand zu
    // müssen, die gerade auf der Bahn ist. sieht: welche Ringe der Pilot
    // schon kennt (für nachgebildete Spieler); rand: wie weit er in die Lücke
    // hineinzielt. Gibt das Ziel als freien Winkel zurück (oder null).
    function ziel(S, { sieht = null, rand = 0.08 } = {}) {
      const t = S.uhr;
      const R = S.W.ringe;
      let jetzt = null;
      let naechst = null;
      for (let i = S.i0; i < R.length; i += 1) {
        const r = R[i];
        if (r.t + r.dt < t) continue;
        if (r.t <= t) { jetzt = r; continue; }
        if (sieht && !sieht(r)) break;
        naechst = r;
        break;
      }
      // Wie weit sie sich jetzt bewegen kann: der freie Bogen, in dem sie
      // steckt (relativ zu phi).
      let lo = -Infinity;
      let hi = Infinity;
      if (jetzt) {
        for (const [a, b] of waende(jetzt, t, K.HALB)) {
          const u = norm(S.phi - a);
          const len = b - a;
          if (u < len) continue;
          hi = Math.min(hi, norm(a - S.phi));
          lo = Math.max(lo, -norm(S.phi - b));
        }
        if (jetzt.wr) {
          // Im Wirbel die Mitte des freien Bogens halten.
          if (!naechst) return S.phi + (Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : 0);
        }
      }
      if (!naechst) return null;
      // Liegt sie schon in einer Lücke des nächsten Rings, bleibt sie.
      for (const bo of offen(naechst, naechst.t, K.HALB + rand * 0.5)) if (inBogen(S.phi, bo)) return S.phi;
      let best = null;
      for (const bo of offen(naechst, naechst.t, K.HALB + rand)) {
        for (const dq of [norm(bo[0] - S.phi), -norm(S.phi - bo[1])]) {
          // Was jetzt schon geht (bis zur Wand des Rings auf der Bahn) und was
          // erst danach – das Warten kostet ein wenig mehr.
          const ein = Math.max(lo, Math.min(hi, dq));
          const kosten = Math.abs(ein) + Math.abs(dq - ein) * 1.01;
          if (!best || kosten < best.kosten) best = { kosten, ziel: S.phi + ein };
        }
      }
      return best ? best.ziel : null;
    }

    // Der eingebaute Pilot: -1, 0 oder 1.
    function pilot(S, opt) {
      if (S.aus) return 0;
      const z = ziel(S, opt);
      if (z === null) return 0;
      const diff = z - S.phi;
      if (Math.abs(diff) < 0.012) return 0;
      return diff > 0 ? 1 : -1;
    }

    return {
      K, SEK, TAU, MUSTER, BOEE, LAEUFE, norm, stufe, sichtzeit, tempo, omega, weg, randAussen, randInnen, pause, dicke,
      luecke, drehung, waende, offen, inBogen, abstand, neueWelt, weltBis, neuerLauf, schritt, ziel, pilot, erfasst, aufDerBahn,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1300;          // so lange sieht man sie stürzen, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.sturmauge", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns: Ringe und Schwalbe
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der sie stürzte
    dauer: 0,               // die Spielzeit dazu
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    lenkung: 0,             // was die Finger wollen: -1 links, 0, 1 rechts
    autopilot: false,
    neuling: false,
    hinweis: 0,             // welcher Knopf dem Neuling pulsiert (-1, 0, 1)
    kam: { w: 0, v: 0.1, dir: 1, zoom: 0 },
    blick: 1,               // wohin sie schaut: 1 im Uhrzeigersinn, -1 gegen
    flug: 0,                // wie sehr sie gerade fliegt (0 … 1)
    schlag: 0,              // der Flügelschlag (Phase)
    spur: [],               // wo sie eben war – für den Schweif
    blitz: null,            // der Blitz, der gerade zuckt
    naechsterBlitz: 1.2,
    donner: [],             // Donner, der noch kommt
    regen: [],
    puffs: [],              // Wolkenfetzen, wo sie an eine Wand stösst
    federn: [],
    fall: null,             // wie sie stürzt: { t0, phi, grund }
    wendeBild: -9,          // wann der Sturm zuletzt umkehrte (Bildzeit)
    schau: { gezaehlt: 0, wende: 0, anstoss: false },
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
  let klSturm = null;
  let klRegen = null;
  let klGrollen = null;
  let knopfLinks = null;
  let knopfRechts = null;
  const finger = [];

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

  function kulissenAn() {
    if (!klSturm) klSturm = klang()?.kulisse?.("sturmauge.sturm", { laut: 0.3 }) || null;
    if (!klRegen) klRegen = klang()?.kulisse?.("sturmauge.regen", { laut: 0.22 }) || null;
    if (!klGrollen) klGrollen = klang()?.kulisse?.("sturmauge.grollen", { laut: 0.15 }) || null;
  }

  function kulissenAus() {
    klSturm?.stop();
    klSturm = null;
    klRegen?.stop();
    klRegen = null;
    klGrollen?.stop();
    klGrollen = null;
  }

  // Je weiter der Lauf, desto lauter der Sturm.
  function kulissenStellen() {
    if (!klSturm) return;
    const d = state.S ? Math.min(1.2, kern.stufe(state.S.uhr)) : 0;
    const aus = state.endet ? 0.5 : 1;
    klSturm.laut((0.26 + 0.3 * d) * aus);
    klRegen?.laut((0.18 + 0.16 * d) * aus);
    klGrollen?.laut((0.12 + 0.36 * d) * aus);
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Bild, Zahl
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "ring") ringVorbei(S.punkte);
      else if (e.art === "anstoss") anstoss(S.phi);
      else if (e.art === "wende") wende(e.k);
      else if (e.art === "sturz") sturz();
    }
  }

  function ringVorbei(punkte) {
    if (punkte > state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    ton("sturmauge.ring", { laut: 0.3, hoehe: 0.92 + Math.random() * 0.16 }, 70);
    if (!ruhig()) state.kam.zoom = Math.max(state.kam.zoom, 0.006);
  }

  // Sie stösst seitlich an eine Wand: ein Wolkenfetzen stiebt.
  function anstoss(phi) {
    ton("sturmauge.anstoss", { laut: 0.45, hoehe: 0.9 + Math.random() * 0.2 }, 180);
    const n = ruhig() ? 2 : 5;
    for (let i = 0; i < n; i += 1) {
      if (state.puffs.length > 30) state.puffs.shift();
      state.puffs.push({
        phi: phi + state.blick * (0.08 + Math.random() * 0.05), r: K.RB + (Math.random() - 0.5) * 0.14,
        vr: (Math.random() - 0.5) * 0.5, va: state.blick * (0.2 + Math.random() * 0.4), t0: state.zeit, leben: 0.45 + Math.random() * 0.25,
        gr: 0.03 + Math.random() * 0.035,
      });
    }
  }

  // Alle WENDE Sekunden kehrt der Sturm um: Die Kamera dreht andersherum,
  // ein Windstoss heult, und gleich danach kommt die Böe.
  function wende(k) {
    state.kam.dir = k % 2 ? -1 : 1;
    state.wendeBild = state.zeit;
    ton("sturmauge.wende", { laut: 0.85 }, 0);
    if (!ruhig()) state.kam.zoom = Math.max(state.kam.zoom, 0.02);
    blitzZucken(true);
  }

  // Der Ring erfasst sie: Sie wirbelt ins Meer.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(S.phi * 1000), b: 0, c: ortC() + 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.uhr;
    state.grund = S.grund || "ring";
    state.fall = { t0: state.zeit, phi: S.phi, grund: state.grund };
    const n = ruhig() ? 5 : 14;
    for (let i = 0; i < n; i += 1) {
      state.federn.push({
        phi: S.phi, r: K.RB, va: (Math.random() - 0.5) * 1.6, vr: (Math.random() - 0.5) * 1.4,
        w: Math.random() * TAU, dw: (Math.random() - 0.5) * 16, t0: state.zeit, leben: 0.7 + Math.random() * 0.7,
        hell: Math.random() < 0.3,
      });
    }
    ton("sturmauge.absturz", { laut: 1 }, 0);
    ton("sturmauge.schrei", { laut: 0.55, hoehe: 1.1 }, 0);
    kids()?.vibrate?.([30, 40, 70]);
    blitzZucken(true, S.phi);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // Was die Aufzeichnung ausser dem Winkel festhält: links (1) oder rechts
  // (2) gehalten, gestürzt (4, in sturz), an einer Wand (8).
  const ortC = () => {
    const S = state.S;
    return (S.dir < 0 ? 1 : S.dir > 0 ? 2 : 0) + (S.anstoss ? 8 : 0);
  };

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      S.dir = state.autopilot ? kern.pilot(S) : state.lenkung;
      kern.schritt(S);
      if (S.dir) state.blick = S.dir;
      ereignisse(S);
    }
    if (S.aus) state.rest = 0;
  }

  // Blitze zucken in der Wolkenwand – reiner Schmuck, nach Math.random.
  function blitzZucken(nah = false, phi = null) {
    const r0 = K.SICHT + 0.35;
    let a = 0;
    let r = r0;
    if (phi !== null) {
      a = phi;
      r = K.RB + 0.15;
    } else {
      // Ein Ort in der Wolkenwand, der im Bild liegt.
      for (let i = 0; i < 12; i += 1) {
        a = Math.random() * TAU;
        const rand = randImBild(a + state.kam.w);
        r = Math.min(r0 + Math.random() * 1.2, rand - 0.2);
        if (r >= K.SICHT + 0.15) break;
      }
    }
    const zacken = [];
    let x = 0;
    let y = 0;
    const lang = phi !== null ? 0.35 : 0.6 + Math.random() * 0.7;
    const richtung = Math.random() * TAU;
    const n = 7 + Math.floor(Math.random() * 5);
    zacken.push([0, 0]);
    for (let i = 1; i <= n; i += 1) {
      x += Math.cos(richtung) * (lang / n) + (Math.random() - 0.5) * 0.12;
      y += Math.sin(richtung) * (lang / n) + (Math.random() - 0.5) * 0.12;
      zacken.push([x, y]);
    }
    const ast = [];
    const von = zacken[2 + Math.floor(Math.random() * (n - 3))];
    let ax = von[0];
    let ay = von[1];
    const ar = richtung + (Math.random() < 0.5 ? 0.8 : -0.8);
    ast.push([ax, ay]);
    for (let i = 0; i < 4; i += 1) {
      ax += Math.cos(ar) * lang * 0.1 + (Math.random() - 0.5) * 0.08;
      ay += Math.sin(ar) * lang * 0.1 + (Math.random() - 0.5) * 0.08;
      ast.push([ax, ay]);
    }
    state.blitz = { t0: state.zeit, a, r, zacken, ast, hell: nah ? 1 : 0.65 + Math.random() * 0.35 };
    state.donner.push({ t: state.zeit + (nah ? 0.08 : 0.35 + Math.random() * 0.9), laut: nah ? 0.9 : 0.4 + Math.random() * 0.35 });
  }

  // Wie weit das Bild in Richtung a reicht (in Einheiten).
  function randImBild(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const dx = c > 0 ? (view.W - view.cx) / c : c < 0 ? -view.cx / c : Infinity;
    const dy = s > 0 ? (view.H - view.cy) / s : s < 0 ? -view.cy / s : Infinity;
    return Math.min(dx, dy) / view.E;
  }

  function nebenbei(dt) {
    const d = state.S ? Math.min(1.2, kern.stufe(state.S.uhr)) : 0;
    // Blitze: alle paar Sekunden, später öfter.
    if (state.zeit >= state.naechsterBlitz && state.phase !== "ende") {
      if (state.phase !== "bereit" || Math.random() < 0.6) blitzZucken();
      state.naechsterBlitz = state.zeit + (2.6 + Math.random() * 4) / (1 + d * 0.8);
    }
    if (state.blitz && state.zeit - state.blitz.t0 > 0.5) state.blitz = null;
    for (let i = state.donner.length - 1; i >= 0; i -= 1) {
      const dn = state.donner[i];
      if (state.zeit < dn.t) continue;
      state.donner.splice(i, 1);
      if (state.phase !== "bereit") ton("sturmauge.donner", { laut: dn.laut, hoehe: 0.85 + Math.random() * 0.3 }, 300);
      if (!ruhig()) state.kam.zoom = Math.max(state.kam.zoom, 0.012 * dn.laut);
    }
    // Regen in Bändern draussen in der Wolkenwand.
    const soll = ruhig() ? 18 : 46 + Math.round(d * 30);
    while (state.regen.length < soll) {
      state.regen.push({
        a: Math.random() * TAU, r: K.SICHT + 0.1 + Math.random() * Math.max(0.5, view.Rvis - K.SICHT + 0.2),
        v: 1.6 + Math.random() * 1.6, len: 0.08 + Math.random() * 0.14, al: 0.1 + Math.random() * 0.22,
      });
    }
    for (let i = state.regen.length - 1; i >= 0; i -= 1) {
      const p = state.regen[i];
      p.r -= p.v * dt;
      p.a -= (0.35 + 0.2 * d) * dt;
      if (p.r < K.SICHT) state.regen.splice(i, 1);
    }
    for (let i = state.puffs.length - 1; i >= 0; i -= 1) {
      const p = state.puffs[i];
      if (state.zeit - p.t0 > p.leben) { state.puffs.splice(i, 1); continue; }
      p.phi += p.va * dt;
      p.r += p.vr * dt;
    }
    for (let i = state.federn.length - 1; i >= 0; i -= 1) {
      const f = state.federn[i];
      if (state.zeit - f.t0 > f.leben) { state.federn.splice(i, 1); continue; }
      f.phi += f.va * dt;
      f.r += f.vr * dt;
      f.va *= Math.exp(-dt * 2);
      f.vr *= Math.exp(-dt * 2);
      f.w += f.dw * dt;
    }
    // Die Schwalbe: Flügelschlag und Schweif.
    const S = state.S;
    if (S && !state.endet) {
      const fliegt = state.phase === "zuschauen" ? (state.schau.c & 3 ? 1 : 0) : S.dir ? 1 : 0;
      state.flug += (fliegt - state.flug) * (1 - Math.exp(-dt * 10));
      state.schlag += dt * (6.5 + 4 * state.flug);
      state.spur.push({ phi: S.phi, t: state.zeit });
      while (state.spur.length && state.zeit - state.spur[0].t > 0.28) state.spur.shift();
    }
  }

  // Die Kamera dreht sich langsam mit dem Sturm – nach jeder Wende
  // andersherum – und atmet mit dem Donner. Nur fürs Bild.
  function kameraTakt(dt) {
    const k = state.kam;
    const d = state.S ? Math.min(1.3, kern.stufe(state.S.uhr)) : 0;
    const ziel = k.dir * (0.1 + 0.3 * d);
    k.v += (ziel - k.v) * (1 - Math.exp(-dt * 0.8));
    if (!ruhig()) k.w += k.v * dt;
    k.zoom *= Math.exp(-dt * 5);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Während sie stürzt, läuft die Uhr weiter: So sieht man den Sturz beim
    // Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.uhr += dt;
    if (state.S && state.endet) kern.weltBis(state.S.W, state.S.uhr + 8);
    nebenbei(dt);
    kameraTakt(dt);
    hinweisStellen();
    kulissenStellen();
    const zeigt = state.phase === "zuschauen" ? 0 : state.lenkung;
    knopfLinks?.classList.toggle("ist-an", zeigt < 0);
    knopfRechts?.classList.toggle("ist-an", zeigt > 0);
    knopfLinks?.classList.toggle("ist-hinweis", state.hinweis < 0);
    knopfRechts?.classList.toggle("ist-hinweis", state.hinweis > 0);
    if (state.phase === "spiel" && !state.endet) {
      const S = state.S;
      gegner?.takt(state.punkte, { a: Math.round(S.phi * 1000), b: 0, c: ortC() });
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Der Hinweis: Wer noch kaum gespielt hat, sieht in den ersten Sekunden
  // den Knopf pulsieren, der zur nächsten Lücke führt.
  // ---------------------------------------------------------------------------
  function hinweisStellen() {
    state.hinweis = 0;
    if (!state.neuling || state.phase !== "spiel" || state.endet || state.autopilot) return;
    const S = state.S;
    if (S.uhr > 16) return;
    state.hinweis = kern.pilot(S, { rand: 0.25 });
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Die Mitte des Auges liegt in der Mitte des freien Bildes; die Ringe
  // tauchen bei SICHT aus der Wolkenwand auf, und das passt an der schmalen
  // Seite gerade ins Bild. Was darüber hinaus zu sehen ist, ist Wolkenwand.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, cx: 0, cy: 0, E: 80, Rvis: 4 };

  function buildPlatz() {
    const platz = shell.el("div", "stm-platz");
    feld = shell.el("div", "stm-feld");
    canvas = document.createElement("canvas");
    canvas.className = "stm-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    // Die zwei Knöpfe: unten links gegen den Uhrzeigersinn, unten rechts mit
    // ihm. Gehalten wird die ganze Hälfte des Bildes; die Knöpfe zeigen nur,
    // wo.
    const tipp = shell.el("div", "stm-tipp");
    tipp.setAttribute("aria-hidden", "true");
    knopfLinks = shell.el("span", "stm-knopf stm-knopf-links");
    knopfRechts = shell.el("span", "stm-knopf stm-knopf-rechts");
    knopfLinks.append(knopfZeichen(-1));
    knopfRechts.append(knopfZeichen(1));
    tipp.append(knopfLinks, knopfRechts);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  // Ein Kreispfeil: gegen den Uhrzeigersinn (-1) oder mit ihm (1).
  function knopfZeichen(r) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const pfad = (d, breit) => {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", String(breit));
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      svg.append(p);
    };
    if (r > 0) {
      pfad("M12 5A7 7 0 1 1 5.94 8.5", 2.2);
      pfad("M2.54 10L5.94 8.5L6.34 12.2", 2.2);
    } else {
      pfad("M12 5A7 7 0 1 0 18.06 8.5", 2.2);
      pfad("M21.46 10L18.06 8.5L17.66 12.2", 2.2);
    }
    return svg;
  }

  let hintergrund = null;
  let glanz = null;
  let schein = null;
  let wolkig = null;
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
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
    view.W = Math.round(cssW * dpr);
    view.H = Math.round(cssH * dpr);
    // Unten bleibt Platz für die Knöpfe – hochkant liegt das Auge darum
    // eine Spur höher.
    const hochkant = cssH >= cssW * 1.15;
    const unten = hochkant ? Math.min(cssH * 0.1, 70) : 0;
    const hoch = cssH - frei - unten;
    const halb = Math.min(cssW, hoch) / 2;
    view.E = (halb / (K.SICHT + 0.12)) * dpr;
    view.cx = (cssW / 2) * dpr;
    view.cy = (frei + hoch / 2) * dpr;
    view.Rvis = Math.hypot(Math.max(view.cx, view.W - view.cx), Math.max(view.cy, view.H - view.cy)) / view.E;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    hintergrund = null;
    state.regen.length = 0;
  }

  // ---------------------------------------------------------------------------
  // Farben
  // ---------------------------------------------------------------------------
  const rgb = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const misch = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const WOLKE_NAH = [196, 208, 226];      // ein Ring nah am Auge, im Mondlicht
  const WOLKE_FERN = [92, 104, 128];      // einer draussen in der Wand
  const WOLKE_SCHATTEN = [24, 32, 50];
  const WIRBEL = [176, 150, 236];         // die Ringe, die sich drehen
  const MONDLICHT = [232, 242, 255];

  // Ein fester Würfel für das Vorgemalte: Es sieht bei jedem Laden gleich aus.
  const wuerfel = (saat) => {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---------------------------------------------------------------------------
  // Vorgemaltes: das Meer, das Mondglitzern und die Wolkenwand – einmal
  // gemalt (in halber Auflösung), dann nur noch gedreht aufgelegt.
  // ---------------------------------------------------------------------------
  function hintergrundMalen() {
    const E = view.E / view.dpr;
    const D = Math.ceil(2 * view.Rvis * E * 1.04) + 8;
    const c = document.createElement("canvas");
    c.width = D;
    c.height = D;
    const b = c.getContext("2d");
    const m = D / 2;
    const R = D / 2;
    const z = wuerfel(1717);
    // Das Meer: im Auge vom Mond erhellt, nach aussen tiefer und dunkler.
    const meer = b.createRadialGradient(m, m, 0, m, m, R);
    meer.addColorStop(0, "#2d5a78");
    meer.addColorStop(clamp((0.8 * E) / R, 0, 1), "#1d4060");
    meer.addColorStop(clamp((K.SICHT * E) / R, 0, 1), "#0f2238");
    meer.addColorStop(1, "#060c17");
    b.fillStyle = meer;
    b.fillRect(0, 0, D, D);
    // Wellen: kurze Kämme, quer zum Wind, der spiralförmig einwärts weht.
    // Draussen höher und dichter, im Auge ruhig.
    const flaeche = (D * D) / (E * E);
    const nWellen = Math.round(flaeche * 34);
    b.lineCap = "round";
    for (let i = 0; i < nWellen; i += 1) {
      const rr = Math.sqrt(z()) * (R / E);
      const a = z() * TAU;
      const x = m + Math.cos(a) * rr * E;
      const y = m + Math.sin(a) * rr * E;
      const rau = clamp((rr - 0.6) / (K.SICHT - 0.6), 0.05, 1.3);
      // Der Kamm liegt quer zum Wind: Der weht tangential und etwas einwärts.
      const wind = a - Math.PI / 2 - 0.35;
      const quer = wind + Math.PI / 2;
      const len = (0.05 + 0.12 * z()) * E * (0.5 + 0.7 * rau);
      const bug = (z() - 0.3) * len * 0.35;
      const dx = Math.cos(quer) * len * 0.5;
      const dy = Math.sin(quer) * len * 0.5;
      const nx = Math.cos(wind) * bug;
      const ny = Math.sin(wind) * bug;
      const al = (0.05 + 0.15 * z()) * (0.35 + 0.65 * Math.min(1, rau));
      // Erst das Wellental (dunkel, windabwärts), dann der Kamm.
      b.strokeStyle = `rgba(2,8,18,${al * 1.2})`;
      b.lineWidth = Math.max(1, len * 0.12);
      b.beginPath();
      b.moveTo(x - dx + Math.cos(wind) * 1.6, y - dy + Math.sin(wind) * 1.6);
      b.quadraticCurveTo(x + nx + Math.cos(wind) * 1.6, y + ny + Math.sin(wind) * 1.6, x + dx + Math.cos(wind) * 1.6, y + dy + Math.sin(wind) * 1.6);
      b.stroke();
      b.strokeStyle = `rgba(178,210,232,${al})`;
      b.lineWidth = Math.max(0.8, len * 0.07);
      b.beginPath();
      b.moveTo(x - dx, y - dy);
      b.quadraticCurveTo(x + nx, y + ny, x + dx, y + dy);
      b.stroke();
    }
    // Gischtstreifen draussen: lange, helle Fäden im Wind.
    for (let i = 0; i < Math.round(flaeche * 3); i += 1) {
      const rr = K.SICHT * 0.75 + z() * (R / E - K.SICHT * 0.6);
      const a0 = z() * TAU;
      const len = 0.25 + z() * 0.6;
      b.strokeStyle = `rgba(210,228,240,${0.04 + z() * 0.07})`;
      b.lineWidth = 0.8 + z() * 1.4;
      b.beginPath();
      for (let k = 0; k <= 8; k += 1) {
        const a = a0 + (k / 8) * (len / rr);
        const r = (rr - (k / 8) * 0.12) * E;
        if (k) b.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
        else b.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
      }
      b.stroke();
    }
    // Das Mondglitzern im Auge: viele kleine Lichter auf dem Wasser.
    const mond = b.createRadialGradient(m, m, 0, m, m, 0.9 * E);
    mond.addColorStop(0, "rgba(220,236,255,0.32)");
    mond.addColorStop(0.5, "rgba(190,215,245,0.1)");
    mond.addColorStop(1, "rgba(190,215,245,0)");
    b.fillStyle = mond;
    b.fillRect(m - E, m - E, 2 * E, 2 * E);
    // Glitzer: kleine Lichtpunkte auf den Wellen, um die Mitte gehäuft.
    for (let i = 0; i < 170; i += 1) {
      const u = z();
      const v = z();
      const rr = Math.sqrt(-2 * Math.log(Math.max(1e-6, u))) * 0.36;
      const a = v * TAU;
      const x = m + Math.cos(a) * rr * E;
      const y = m + Math.sin(a) * rr * E;
      const al = (0.15 + 0.55 * z()) * Math.exp(-rr * rr * 2.2);
      const gr = 0.5 + z() * z() * 1.6;
      b.fillStyle = `rgba(238,246,255,${al})`;
      b.beginPath();
      b.arc(x, y, gr, 0, TAU);
      b.fill();
    }
    // Regenbänder: weite, blasse Spiralbögen zwischen Auge und Wand.
    b.lineCap = "round";
    for (let i = 0; i < 26; i += 1) {
      const rr = K.SICHT + 0.3 + z() * Math.max(0.3, R / E - K.SICHT);
      const a0 = z() * TAU;
      const len = 0.8 + z() * 1.6;
      b.strokeStyle = `rgba(150,170,200,${0.025 + z() * 0.035})`;
      b.lineWidth = (0.1 + z() * 0.25) * E;
      b.beginPath();
      for (let k = 0; k <= 14; k += 1) {
        const a = a0 + (k / 14) * len;
        const r = (rr - (k / 14) * 0.5) * E;
        if (k) b.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
        else b.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
      }
      b.stroke();
    }
    // Die Wolkenwand: dichte Ballen ab SICHT, nach aussen immer mehr, die
    // dem Auge zugewandte Seite im Mondlicht.
    const nBallen = Math.round(flaeche * 7);
    for (let i = 0; i < nBallen; i += 1) {
      const rr = K.SICHT + 0.05 + z() ** 0.8 * (R / E - K.SICHT + 0.3);
      const a = z() * TAU;
      const x = m + Math.cos(a) * rr * E;
      const y = m + Math.sin(a) * rr * E;
      const gr = (0.22 + 0.4 * z()) * E * (0.8 + 0.25 * (rr - K.SICHT));
      const tief = clamp((rr - K.SICHT) / 1.6, 0, 1);
      const kern0 = misch([62, 72, 96], [30, 37, 54], tief);
      const ball = b.createRadialGradient(x, y, 0, x, y, gr);
      ball.addColorStop(0, rgb(kern0, 0.75));
      ball.addColorStop(0.6, rgb(kern0, 0.45));
      ball.addColorStop(1, rgb(kern0, 0));
      b.fillStyle = ball;
      b.fillRect(x - gr, y - gr, gr * 2, gr * 2);
      // Die Kuppe im Mondlicht: zum Auge hin versetzt.
      if (z() < 0.75) {
        const hx = x - Math.cos(a) * gr * 0.35;
        const hy = y - Math.sin(a) * gr * 0.35;
        const hg = gr * (0.35 + 0.25 * z());
        const licht = b.createRadialGradient(hx, hy, 0, hx, hy, hg);
        const al = (0.1 + 0.16 * z()) * (1 - tief * 0.6);
        licht.addColorStop(0, `rgba(178,192,218,${al})`);
        licht.addColorStop(1, "rgba(178,192,218,0)");
        b.fillStyle = licht;
        b.fillRect(hx - hg, hy - hg, hg * 2, hg * 2);
      }
    }
    // Der Rand dunkelt ab.
    const rand = b.createRadialGradient(m, m, (K.SICHT + 0.6) * E, m, m, R);
    rand.addColorStop(0, "rgba(4,8,16,0)");
    rand.addColorStop(1, "rgba(4,8,16,0.7)");
    b.fillStyle = rand;
    b.fillRect(0, 0, D, D);
    return c;
  }

  // Ein weicher Lichthof (für die Schwalbe) und ein Blitzschein – klein
  // vorgemalt, gross aufgelegt.
  function hofMalen(farbe) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const b = c.getContext("2d");
    const gr = b.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgb(farbe, 0.9));
    gr.addColorStop(0.35, rgb(farbe, 0.35));
    gr.addColorStop(1, rgb(farbe, 0));
    b.fillStyle = gr;
    b.fillRect(0, 0, 128, 128);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  // Ein Winkel der Welt im Bild: dazu die Drehung der Kamera.
  const zoomJetzt = () => 1 + state.kam.zoom;
  function punkt(phi, r) {
    const a = phi + state.kam.w;
    const s = r * view.E * zoomJetzt();
    return { x: view.cx + Math.cos(a) * s, y: view.cy + Math.sin(a) * s, a };
  }

  // Wie hell der Blitz gerade ist (0 … 1).
  function blitzHell() {
    const bl = state.blitz;
    if (!bl) return 0;
    const k = (state.zeit - bl.t0) / 0.5;
    if (k >= 1) return 0;
    const flacker = k < 0.12 ? 1 : k < 0.2 ? 0.35 : k < 0.3 ? 0.8 : 1 - k;
    return bl.hell * flacker * (1 - k * 0.6);
  }

  function zeichneHintergrund() {
    if (!hintergrund) hintergrund = hintergrundMalen();
    const z = zoomJetzt() * view.dpr;
    // Das Meer dreht sich mit der Kamera und treibt dazu langsam im Wind.
    const w = state.kam.w - state.zeit * 0.035;
    const c = Math.cos(w) * z;
    const s = Math.sin(w) * z;
    g.setTransform(c, s, -s, c, view.cx, view.cy);
    g.imageSmoothingEnabled = true;
    g.drawImage(hintergrund, -hintergrund.width / 2, -hintergrund.height / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function zeichneBlitz() {
    const bl = state.blitz;
    const hell = blitzHell();
    if (!bl || hell <= 0.01) return;
    if (!schein) schein = hofMalen([170, 200, 255]);
    const p = punkt(bl.a, bl.r);
    // Der Schein: Er erhellt die Wolken ringsum.
    const gr = (bl.r > K.RB + 0.5 ? 4.2 : 1.4) * view.E;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = Math.min(1, hell * 0.85);
    g.drawImage(schein, p.x - gr / 2, p.y - gr / 2, gr, gr);
    g.globalAlpha = Math.min(1, hell * 0.6);
    g.drawImage(schein, p.x - gr / 5, p.y - gr / 5, gr / 2.5, gr / 2.5);
    g.globalAlpha = 1;
    // Der Blitz selbst: ein zackiger Faden mit einem Ast.
    const E = view.E * zoomJetzt();
    const w = state.kam.w;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const zug = (liste) => {
      g.beginPath();
      liste.forEach(([x, y], i) => {
        const X = p.x + (x * c - y * s) * E;
        const Y = p.y + (x * s + y * c) * E;
        if (i) g.lineTo(X, Y);
        else g.moveTo(X, Y);
      });
      g.stroke();
    };
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = `rgba(150,180,255,${0.4 * hell})`;
    g.lineWidth = 9 * view.dpr;
    zug(bl.zacken);
    g.lineWidth = 5 * view.dpr;
    zug(bl.ast);
    g.strokeStyle = `rgba(248,250,255,${hell})`;
    g.lineWidth = 2.2 * view.dpr;
    zug(bl.zacken);
    g.lineWidth = 1.3 * view.dpr;
    zug(bl.ast);
    g.globalCompositeOperation = "source-over";
  }

  function zeichneRegen() {
    if (!state.regen.length) return;
    g.lineCap = "round";
    g.lineWidth = 1.1 * view.dpr;
    const E = view.E * zoomJetzt();
    const w = state.kam.w;
    for (const p of state.regen) {
      const a = p.a + w;
      const fade = clamp((p.r - K.SICHT) / 0.4, 0, 1);
      g.strokeStyle = `rgba(190,210,235,${p.al * fade})`;
      const x0 = view.cx + Math.cos(a) * p.r * E;
      const y0 = view.cy + Math.sin(a) * p.r * E;
      const a1 = a + p.len * 0.35 / p.r;
      const x1 = view.cx + Math.cos(a1) * (p.r + p.len) * E;
      const y1 = view.cy + Math.sin(a1) * (p.r + p.len) * E;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
  }

  // Wo ein Ring zur Zeit u ist: innen (er erreicht die Bahn zu r.t) und
  // aussen (er verlässt sie zu r.t + r.dt).
  function ringRadien(r, u) {
    const w = kern.weg(u);
    return { ri: K.RB + kern.weg(r.t) - w, ro: K.RB + kern.weg(r.t + r.dt) - w };
  }

  // Ein Ring aus Wolken: die geschlossenen Bögen als Band, aussen gebauscht,
  // innen eine klare, helle Kante – dort wird es gefährlich. Ein Ring, der
  // sich dreht, ist violett und trägt Pfeile in seine Drehrichtung.
  function zeichneRing(r, u, hell) {
    const { ri, ro } = ringRadien(r, u);
    if (ro < 0.3) return;
    const rein = clamp((K.SICHT + 1.5 - ri) / 0.7, 0, 1);
    if (rein <= 0) return;
    // Vorbei: Er löst sich im Auge auf.
    const raus = ro >= K.RB ? 1 : clamp((ri - 0.35) / 0.55, 0, 1) * 0.55;
    const alpha = rein * raus;
    if (alpha <= 0.01) return;
    const z = zoomJetzt();
    const E = view.E * z;
    const RI = Math.max(1, ri * E);
    const RO = Math.max(RI + 1, ro * E);
    const dicke = RO - RI;
    const w = state.kam.w;
    const naehe = clamp((ri - K.RB) / (K.SICHT - K.RB), 0, 1);
    const grund = r.wr ? misch(WIRBEL, [70, 60, 110], naehe * 0.6) : misch(WOLKE_NAH, WOLKE_FERN, naehe);
    const farbe = misch(grund, MONDLICHT, hell * 0.45);
    const koerper = new Path2D();
    const bausch = new Path2D();
    const kuppen = [];
    const bogen = kern.waende(r, u, 0);
    const bR = clamp(dicke * 0.62, 2.5 * view.dpr, 20 * view.dpr);
    for (const [a0, a1] of bogen) {
      const A0 = a0 + w;
      const A1 = a1 + w;
      koerper.moveTo(view.cx + Math.cos(A0) * RO, view.cy + Math.sin(A0) * RO);
      koerper.arc(view.cx, view.cy, RO, A0, A1);
      koerper.arc(view.cx, view.cy, RI, A1, A0, true);
      koerper.closePath();
      // Die Bausche aussen, ungleich gross – nicht über die Kante der Lücke
      // hinaus. Abgezählt vom Anfang des Bogens: So bleiben sie, wo sie
      // sind, während der Ring heranzieht.
      const rand = (bR * 0.8) / RO;
      const lang = (A1 - A0 - 2 * rand) * RO;
      if (lang <= 0) continue;
      const n = Math.max(1, Math.round(lang / (bR * 1.25)));
      for (let i = 0; i <= n; i += 1) {
        const h = hash01(r.nr * 13.1 + a0 * 7.7 + i * 3.3);
        const h2 = hash01(r.nr * 5.3 + i * 9.1 + 0.5);
        const a = A0 + rand + ((A1 - A0 - 2 * rand) * (i + (h2 - 0.5) * 0.5 * (i > 0 && i < n ? 1 : 0))) / n;
        const gr = bR * (0.55 + 0.5 * h);
        const rb = RO - gr * 0.55;
        const x = view.cx + Math.cos(a) * rb;
        const y = view.cy + Math.sin(a) * rb;
        bausch.moveTo(x + gr, y);
        bausch.arc(x, y, gr, 0, TAU);
        // Die Kuppe im Mondlicht: ein weicher, heller Fleck obenauf.
        if (i % 2 === 0 || h > 0.6) {
          const rk = (RI + RO) / 2 + (RO - RI) * 0.1;
          kuppen.push(view.cx + Math.cos(a) * rk, view.cy + Math.sin(a) * rk, gr * (1.5 + h * 0.8));
        }
      }
    }
    g.globalAlpha = alpha;
    // Der Schatten auf dem Meer: etwas versetzt.
    g.save();
    g.translate(0.035 * E, 0.06 * E);
    g.fillStyle = rgb(WOLKE_SCHATTEN, 0.5);
    g.fill(koerper);
    g.fill(bausch);
    g.restore();
    g.fillStyle = rgb(misch(farbe, WOLKE_SCHATTEN, 0.3));
    g.fill(bausch);
    g.fillStyle = rgb(farbe);
    g.fill(koerper);
    if (!wolkig) wolkig = hofMalen([236, 244, 255]);
    g.globalAlpha = alpha * (0.3 + 0.25 * hell);
    for (let i = 0; i < kuppen.length; i += 3) {
      const s = kuppen[i + 2];
      g.drawImage(wolkig, kuppen[i] - s / 2, kuppen[i + 1] - s / 2, s, s);
    }
    g.globalAlpha = alpha;
    // Die Innenkante: klar und hell.
    g.strokeStyle = rgb(misch(farbe, MONDLICHT, 0.7));
    g.lineWidth = Math.max(1.2, 1.6 * view.dpr);
    g.beginPath();
    for (const [a0, a1] of bogen) {
      const A0 = a0 + w;
      const A1 = a1 + w;
      g.moveTo(view.cx + Math.cos(A0) * RO, view.cy + Math.sin(A0) * RO);
      g.lineTo(view.cx + Math.cos(A0) * RI, view.cy + Math.sin(A0) * RI);
      g.arc(view.cx, view.cy, RI, A0, A1);
      g.lineTo(view.cx + Math.cos(A1) * RO, view.cy + Math.sin(A1) * RO);
    }
    g.stroke();
    // Ein Wirbel: Pfeile in seine Drehrichtung.
    if (r.wr) {
      const dir = Math.sign(r.wr);
      const rm = (RI + RO) / 2;
      const schritt = Math.max(0.35, (dicke * 2.2) / rm);
      const lauf = (state.zeit * 1.4) % 1;
      g.strokeStyle = rgb([250, 244, 255], 0.85);
      g.lineWidth = Math.max(1.2, dicke * 0.16);
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      for (const [a0, a1] of bogen) {
        for (let a = a0 + schritt * (0.5 + lauf * 0.5); a < a1 - schritt * 0.3; a += schritt) {
          const A = a + w;
          const sp = (dicke * 0.32) / rm;
          const vor = dir * sp;
          const x = (aa, rr) => view.cx + Math.cos(aa) * rr;
          const y = (aa, rr) => view.cy + Math.sin(aa) * rr;
          g.moveTo(x(A - vor, rm - dicke * 0.28), y(A - vor, rm - dicke * 0.28));
          g.lineTo(x(A + vor * 0.4, rm), y(A + vor * 0.4, rm));
          g.lineTo(x(A - vor, rm + dicke * 0.28), y(A - vor, rm + dicke * 0.28));
        }
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  function zeichneRinge(u, hell) {
    const S = state.S;
    const R = S.W.ringe;
    // Von aussen nach innen: Die nahen liegen oben.
    let bis = S.i0;
    while (bis < R.length && ringRadien(R[bis], u).ri < K.SICHT + 1.5) bis += 1;
    for (let i = Math.min(R.length - 1, bis); i >= S.i0; i -= 1) zeichneRing(R[i], u, hell);
  }

  // Die Bahn: ein feiner Kreis, auf dem sie fliegt.
  function zeichneBahn() {
    const R = K.RB * view.E * zoomJetzt();
    g.strokeStyle = "rgba(200,225,255,0.13)";
    g.lineWidth = 1.2 * view.dpr;
    g.setLineDash([3 * view.dpr, 7 * view.dpr]);
    g.beginPath();
    g.arc(view.cx, view.cy, R, 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }

  // Die Sturmschwalbe von oben: dunkel, mit weissem Bürzel, die Flügel quer
  // zur Bahn. Länge und Breite in Einheiten der Welt.
  function vogel(x, y, kurs, schlag, flug, farbe = null, mass = 1) {
    const s = view.E * zoomJetzt() * 0.1 * mass;
    g.save();
    g.translate(x, y);
    g.rotate(kurs);
    // Im Flügelschlag werden die Flügel von oben kürzer und wieder lang.
    const auf = Math.sin(schlag * TAU);
    const spann = s * (1.55 + 0.45 * auf) * (0.92 + 0.08 * flug);
    const zurueck = s * (0.55 - 0.2 * auf);
    // Ein Geist ganz in seiner Farbe (ein CSS-Farbwert aus geist.js).
    const dunkel = farbe || "#1e1a1d";
    const kante = farbe ? "rgba(255,255,255,0.55)" : "rgba(196,210,232,0.85)";
    for (const seite of [-1, 1]) {
      g.fillStyle = dunkel;
      g.beginPath();
      g.moveTo(s * 0.35, seite * s * 0.12);
      g.quadraticCurveTo(s * 0.35, seite * spann * 0.55, -zurueck * 0.4, seite * spann);
      g.quadraticCurveTo(-zurueck * 0.9, seite * spann * 0.5, -s * 0.35, seite * s * 0.12);
      g.closePath();
      g.fill();
      g.strokeStyle = kante;
      g.lineWidth = Math.max(1, s * 0.09);
      g.beginPath();
      g.moveTo(s * 0.35, seite * s * 0.14);
      g.quadraticCurveTo(s * 0.35, seite * spann * 0.55, -zurueck * 0.4, seite * spann);
      g.stroke();
    }
    // Der Schwanz, leicht gegabelt.
    g.fillStyle = dunkel;
    g.beginPath();
    g.moveTo(-s * 0.7, -s * 0.16);
    g.lineTo(-s * 1.2, -s * 0.24);
    g.lineTo(-s * 1.05, 0);
    g.lineTo(-s * 1.2, s * 0.24);
    g.lineTo(-s * 0.7, s * 0.16);
    g.closePath();
    g.fill();
    // Der Rumpf.
    g.beginPath();
    g.ellipse(0, 0, s * 0.85, s * 0.24, 0, 0, TAU);
    g.fill();
    // Der weisse Bürzel.
    g.fillStyle = farbe ? "rgba(255,255,255,0.8)" : "#f4f7fb";
    g.beginPath();
    g.ellipse(-s * 0.55, 0, s * 0.17, s * 0.25, 0, 0, TAU);
    g.fill();
    // Der Kopf und der Schnabel.
    g.fillStyle = farbe || "#141113";
    g.beginPath();
    g.arc(s * 0.78, 0, s * 0.22, 0, TAU);
    g.fill();
    g.strokeStyle = farbe ? kante : "#3c3a40";
    g.lineWidth = Math.max(1, s * 0.08);
    g.beginPath();
    g.moveTo(s * 0.95, 0);
    g.lineTo(s * 1.18, 0);
    g.stroke();
    g.restore();
  }

  // Der Kurs im Bild: tangential, im Uhrzeigersinn (blick 1) oder gegen ihn.
  const kursBei = (a, blick) => a + (blick >= 0 ? Math.PI / 2 : -Math.PI / 2);

  function zeichneSchwalbe() {
    const S = state.S;
    if (!glanz) glanz = hofMalen([200, 228, 255]);
    const fall = state.fall;
    if (fall) {
      // Sie wirbelt hinab ins Meer und wird kleiner.
      const k = clamp((state.zeit - fall.t0) / (STURZ_MS / 1000), 0, 1);
      const p = punkt(fall.phi, K.RB - 0.28 * k);
      if (k > 0.62) {
        // Wo sie ins Wasser schlägt: ein Kreis aus Gischt.
        const kk = (k - 0.62) / 0.38;
        g.strokeStyle = `rgba(225,238,255,${0.7 * (1 - kk)})`;
        g.lineWidth = 2 * view.dpr;
        g.beginPath();
        g.arc(p.x, p.y, (0.05 + 0.3 * kk) * view.E, 0, TAU);
        g.stroke();
        g.beginPath();
        g.arc(p.x, p.y, (0.02 + 0.18 * kk) * view.E, 0, TAU);
        g.stroke();
      }
      if (k < 0.75) {
        g.globalAlpha = 1 - k / 0.75 * 0.6;
        vogel(p.x, p.y, kursBei(p.a, state.blick) + k * 11, k * 3, 0, null, 1.15 * (1 - 0.55 * k));
        g.globalAlpha = 1;
      }
      return;
    }
    const p = punkt(S.phi, K.RB);
    // Der Schweif: wo sie eben war, ein heller Streifen auf der Bahn.
    if (state.spur.length > 2 && !ruhig()) {
      const R = K.RB * view.E * zoomJetzt();
      g.lineCap = "round";
      for (let i = 1; i < state.spur.length; i += 1) {
        const a = state.spur[i - 1];
        const b = state.spur[i];
        if (Math.abs(b.phi - a.phi) < 1e-4) continue;
        const k = 1 - (state.zeit - b.t) / 0.28;
        g.strokeStyle = `rgba(215,235,255,${0.32 * k})`;
        g.lineWidth = (1 + 3 * k) * view.dpr;
        g.beginPath();
        g.arc(view.cx, view.cy, R, Math.min(a.phi, b.phi) + state.kam.w, Math.max(a.phi, b.phi) + state.kam.w);
        g.stroke();
      }
    }
    // Ein Lichthof, damit man sie auf dem dunklen Meer sieht.
    const gr = view.E * 0.62;
    g.globalAlpha = 0.42;
    g.drawImage(glanz, p.x - gr / 2, p.y - gr / 2, gr, gr);
    g.globalAlpha = 1;
    vogel(p.x, p.y, kursBei(p.a, state.blick), state.schlag, state.flug, null, 1.15);
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    const namen = [];
    orte.forEach((o, i) => {
      if (o.ziel) return;
      const phi = o.a / 1000;
      const c = Math.round(o.c) || 0;
      const p = punkt(phi, c & 4 ? K.RB - 0.12 : K.RB);
      g.globalAlpha = 0.55 * o.blass;
      // Wohin er schaut: wohin er zuletzt flog (da: der Winkel gleich danach).
      const blick = c & 1 ? -1 : c & 2 ? 1 : o.da < 0 ? -1 : 1;
      vogel(p.x, p.y, kursBei(p.a, blick), state.schlag + i * 0.37, c & 3 ? 1 : 0, o.farbe, 0.9);
      g.globalAlpha = 1;
      namen.push({ ...o, sx: p.x / view.dpr, sy: (p.y - 0.2 * view.E) / view.dpr });
    });
    return namen;
  }

  function zeichneFetzen() {
    for (const p of state.puffs) {
      const k = (state.zeit - p.t0) / p.leben;
      const q = punkt(p.phi, p.r);
      g.fillStyle = `rgba(220,232,248,${0.55 * (1 - k)})`;
      g.beginPath();
      g.arc(q.x, q.y, (p.gr * (1 + k * 1.5)) * view.E, 0, TAU);
      g.fill();
    }
    for (const f of state.federn) {
      const k = (state.zeit - f.t0) / f.leben;
      const q = punkt(f.phi, f.r);
      g.save();
      g.translate(q.x, q.y);
      g.rotate(f.w);
      g.fillStyle = f.hell ? `rgba(240,244,250,${1 - k})` : `rgba(30,26,30,${1 - k})`;
      g.beginPath();
      g.ellipse(0, 0, 0.045 * view.E, 0.014 * view.E, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  }

  // Nach der Wende: ein Kreispfeil im Auge zeigt, wohin der Sturm jetzt dreht.
  function zeichneWende() {
    const k = (state.zeit - state.wendeBild) / 1.8;
    if (k < 0 || k > 1) return;
    const al = Math.sin(k * Math.PI) * 0.55;
    const R = 0.5 * view.E * zoomJetzt();
    const dir = state.kam.dir;
    const a0 = state.zeit * dir * 1.5;
    const span = 4.4;
    g.strokeStyle = `rgba(220,236,255,${al})`;
    g.lineWidth = 3 * view.dpr;
    g.lineCap = "round";
    g.beginPath();
    g.arc(view.cx, view.cy, R, a0, a0 + span * dir, dir < 0);
    g.stroke();
    const ae = a0 + span * dir;
    const tx = view.cx + Math.cos(ae) * R;
    const ty = view.cy + Math.sin(ae) * R;
    const kurs = ae + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    const sp = 9 * view.dpr;
    g.beginPath();
    g.moveTo(tx + Math.cos(kurs + 2.5) * sp, ty + Math.sin(kurs + 2.5) * sp);
    g.lineTo(tx, ty);
    g.lineTo(tx + Math.cos(kurs - 2.5) * sp, ty + Math.sin(kurs - 2.5) * sp);
    g.stroke();
  }

  function zeichnen() {
    if (!g || !state.S) return;
    const S = state.S;
    const hell = blitzHell();
    zeichneHintergrund();
    zeichneBlitz();
    zeichneRegen();
    zeichneBahn();
    zeichneWende();
    kern.weltBis(S.W, S.uhr + 8);
    zeichneRinge(S.uhr, hell);
    const namen = zeichneGeister();
    zeichneFetzen();
    zeichneSchwalbe();
    if (namen.length) {
      g.save();
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf durch seinen eigenen Sturm: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselben Ringe, und die
  // Schwalbe fliegt Bild für Bild dort, wo sie war.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulissenAn();
  }

  function zuschauenTakt() {
    const s = zuschauer.stand();
    if (!s) return;
    // Die allererste Probe ist leer (geist.js schreibt sie vor dem ersten
    // Ort): Bis die zweite da ist, steht sie am Start.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const sc = state.schau;
    const c = Math.round(s.c) || 0;
    sc.c = c;
    S.uhr = s.t / 1000;
    S.phi = s.a / 1000;
    S.dir = c & 1 ? -1 : c & 2 ? 1 : 0;
    if (S.dir) state.blick = S.dir;
    const R = S.W.ringe;
    kern.weltBis(S.W, S.uhr + 8);
    while (S.i0 < R.length && R[S.i0].t + R[S.i0].dt < S.uhr - 0.5) S.i0 += 1;
    // Was in der Zeit vorbeizog: Ringe, Wenden.
    while (sc.gezaehlt < R.length && R[sc.gezaehlt].t + R[sc.gezaehlt].dt <= S.uhr) {
      sc.gezaehlt += 1;
      ringVorbei(Math.max(state.punkte, Math.round(s.punkte)));
    }
    const wn = Math.floor(S.uhr / K.WENDE);
    if (wn > sc.wende) { sc.wende = wn; wende(wn); }
    const punkte = Math.max(0, Math.round(s.punkte));
    if (punkte > state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    const an = Boolean(c & 8);
    if (an && !sc.anstoss && S.dir) anstoss(S.phi);
    sc.anstoss = an;
    // Hier stürzte sie (c, Bit 4): Die Tafel kommt danach (geist.js).
    if (c & 4) {
      const r = R.find((x) => x.t <= S.uhr + 0.02 && S.uhr <= x.t + x.dt + 0.02 && kern.erfasst(x, S.uhr, S.phi));
      S.grund = r?.wr ? "wirbel" : "ring";
      sturz(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Links und rechts
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    ton("sturmauge.schrei", { laut: 0.5 }, 0);
    kids()?.vibrate?.(8);
  }

  function lenkeNeu() {
    state.lenkung = finger.length ? finger[finger.length - 1].r : 0;
  }

  // Ein Finger (oder eine Taste) kommt: Er lenkt, bis er geht. Der erste
  // startet die Runde.
  function fingerAuf(id, r) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const da = finger.findIndex((f) => f.id === id);
    if (da >= 0) finger.splice(da, 1);
    finger.push({ id, r });
    lenkeNeu();
    if (!shell.live) losGehts();
  }

  function fingerWeg(id) {
    const da = finger.findIndex((f) => f.id === id);
    if (da < 0) return;
    finger.splice(da, 1);
    lenkeNeu();
  }

  function alleWeg() {
    finger.length = 0;
    lenkeNeu();
  }

  // Für die Prüfskripte und die Vorführung: lenken wie mit einem Finger –
  // -1 links, 1 rechts, 0 loslassen.
  function lenke(r) {
    finger.length = 0;
    if (r) finger.push({ id: "auto", r: Math.sign(r) });
    lenkeNeu();
    if (r && !shell.live) losGehts();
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
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.hinweis = 0;
    state.kam = { w: 0, v: 0.1, dir: 1, zoom: 0 };
    state.blick = 1;
    state.flug = 0;
    state.schlag = 0;
    state.spur = [];
    state.blitz = null;
    state.naechsterBlitz = 1.2;
    state.donner = [];
    state.puffs = [];
    state.federn = [];
    state.fall = null;
    state.wendeBild = -9;
    state.schau = { gezaehlt: 0, wende: 0, anstoss: false, c: 0 };
    alleWeg();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt stm-prompt", "Halte links: gegen den Uhrzeigersinn. Halte rechts: im Uhrzeigersinn. Flieg durch die Lücken der Wolkenringe – erfasst dich ein Ring, stürzt du ins Meer.");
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
    const dauer = Math.min(900, 200 + ziel * 8);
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
    ring: "Ein Wolkenring hat dich erfasst",
    wirbel: "Ein Wirbelring hat dich erfasst",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulissenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    alleWeg();
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.dauer || state.S.uhr)} Sekunden`;
    shell.showResult({
      label: "Deine Ringe",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Auge des Sturms",
    area: "geschwindigkeit",
    accent: "#8FB4E8",
    accentDark: "#3e5f93",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "stormEye", fassung: "e1", zufall, einheit: "Ringe", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "stormEye", host, art: "tempo", fassung: "e1", alle: true, zufall, uhr: () => (state.S ? state.S.uhr * 1000 : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Die linke Hälfte des Bildes kreist gegen den Uhrzeigersinn, die rechte
  // mit ihm – jeder Finger für sich (pointerdown je Zeiger). Ein Finger
  // bleibt auf seiner Seite, bis er geht. Nur Knöpfe bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const rahmen = (feld || host).getBoundingClientRect();
    fingerAuf(event.pointerId, event.clientX < rahmen.left + rahmen.width / 2 ? -1 : 1);
  });
  window.addEventListener("pointerup", (event) => fingerWeg(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerWeg(event.pointerId));
  // Wer das Fenster verlässt, nimmt auch die Finger vom Bild.
  window.addEventListener("blur", alleWeg);

  // Pfeil links oder A, Pfeil rechts oder D. Leertaste und Enter starten nur.
  // Steht der Fokus auf einem Knopf, gilt die Taste dem Knopf.
  const seiteDerTaste = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    return 0;
  };
  document.addEventListener("keydown", (event) => {
    const r = seiteDerTaste(event);
    const start = event.key === " " || event.key === "Enter";
    if (!r && !start) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    if (r) fingerAuf(r < 0 ? "taste-l" : "taste-r", r);
    else if (!shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const r = seiteDerTaste(event);
    if (r) fingerWeg(r < 0 ? "taste-l" : "taste-r");
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Der Sturm als Text: je Ring das Muster, die Maske und die Drehung – für
  // die Prüfung «dieselbe Welt».
  function kursText(n = 40) {
    const W = state.S.W;
    while (W.ringe.length < n) kern.weltBis(W, W.ende + 1);
    return W.ringe.slice(0, n).map((r) => `${r.muster[0]}${r.zu.toString(16)}${Math.round(kern.norm(r.rot) * 100)}${r.wr ? "w" : ""}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSturmauge = {
    K, kern, state, view, takt, zeichnen, losGehts, lenke, kursText, punkt,
    // Der eingebaute Pilot fliegt (true) oder die Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
