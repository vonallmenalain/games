  // --- Pilot: Anfang ---
  // Der eingebaute Pilot: Er kennt nur, was schon gemeldet ist, probiert
  // alle paar Schritte viele Wege durch und nimmt den, auf dem kein Bild
  // etwas berührt und ein Bild dem Stein am nächsten kommt. Mit Verzug,
  // Streuung und wenigen Bildern im Blick spielt er wie ein Mensch – für die
  // Prüfung und die Vorführung.
  function pilotBauen(kern) {
    const K = kern.K;
    const N = 20;
    const RX = [], RY = [];
    for (let i = 0; i < N; i += 1) { RX.push(Math.cos((i * 2 * Math.PI) / N)); RY.push(Math.sin((i * 2 * Math.PI) / N)); }
    const m = new Float64Array(32);

    function pilotNeu(o = {}) {
      const z = kern.wuerfel(o.saat ?? 7);
      return {
        v: o.v ?? 30,             // Einheiten je Schritt (30: gut 3 Halbmesser je Sekunde)
        sicht: o.sicht ?? 26,     // so viele Schritte voraus
        takt: o.takt ?? 2,        // so oft wird neu entschieden
        luft: o.luft ?? 16,       // so viel Abstand will er
        verzug: o.verzug ?? 0,    // so viele ms alt ist, was er von der Welt weiss
        lesen: o.lesen ?? 0,      // so lange braucht er am Anfang einer Stufe
        denken: o.denken ?? 0,    // und bei jedem Stein, bis er weiss, welches Bild ihn holt
        streu: o.streu ?? 0,      // zittert (Einheiten)
        blick: o.blick ?? 8,      // so viele Bilder behält er zugleich im Auge
        nah: o.nah ?? 70,         // so nah (Einheiten) übersieht er nichts mehr
        dreher: o.dreher ?? 0,    // so oft bewegt er sich zuerst verkehrt herum
        z, seit: 99, dx: 0, dy: 0, zx: 0, zy: 0, nx: 0, ny: 0, uebersehen: new Map(), falsch: 0, stein: -1, wahl: 0,
      };
    }

    // Übersieht er diese Gefahr bei diesem Bild? Je mehr Bilder über das
    // hinaus, was er im Auge behält, desto eher; nach einer Weile schaut er
    // wieder hin, und was ganz nah ist, sieht er immer.
    function sieht(P, S, G, j, nb) {
      if (nb <= P.blick) return true;
      const key = `${G.t0}|${G.art}|${j}`;
      let e = P.uebersehen.get(key);
      if (!e || S.ms > e.bis) {
        const X = m[j * 4] * S.x + m[j * 4 + 1] * S.y, Y = m[j * 4 + 2] * S.x + m[j * 4 + 3] * S.y;
        const nah = kern.abstand(G, (S.t - P.verzug) / 1000, X, Y) < P.nah;
        e = { da: nah || P.z() < P.blick / nb, bis: S.ms + 250 + P.z() * 250 };
        P.uebersehen.set(key, e);
        if (P.uebersehen.size > 400) P.uebersehen.clear();
      }
      return e.da;
    }

    function ziel(S, P) {
      P.seit += 1;
      if (P.seit >= P.takt || !P.gewaehlt) { P.seit = 0; entscheiden(S, P); }
      let x = P.zx, y = P.zy;
      if (P.streu) {
        P.nx += (P.z() * 2 - 1) * P.streu * 0.6 - P.nx * 0.18;
        P.ny += (P.z() * 2 - 1) * P.streu * 0.6 - P.ny * 0.18;
      }
      // Höchstens v weit je Schritt, sanft hin.
      const dx = x + P.nx - S.x, dy = y + P.ny - S.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= P.v) return { x: S.x + dx, y: S.y + dy };
      return { x: S.x + (dx / d) * P.v, y: S.y + (dy / d) * P.v };
    }

    function entscheiden(S, P) {
      P.gewaehlt = true;
      const st = S.st;
      const t0 = S.t / 1000;
      const V = P.v;
      if (S.lage !== "lauf") { P.zx = S.x; P.zy = S.y; return; }
      const nb = kern.abbildungen(st.k, kern.achse(st, t0), m);
      // Wohin: das Bild, das dem Stein am nächsten ist – in eigenen Schritten.
      const Q = st.steine[S.i];
      const key = S.n * 100 + S.i;
      if (P.stein !== key) {
        P.stein = key;
        P.steinAb = S.ms + P.verzug + (S.i === 0 ? P.lesen : P.denken) * (0.7 + 0.6 * P.z());
        P.falsch = P.z() < P.dreher && nb > 1 ? S.ms + P.verzug + 260 : 0;
        P.wahl = P.blick >= nb ? nb : Math.max(1, P.blick);
      }
      let gx = S.x, gy = S.y, best = 1e9;
      if (S.ms >= P.steinAb) {
        for (let j = 0; j < P.wahl; j += 1) {
          // Die Umkehrung einer Drehspiegelung ist ihre Transponierte.
          const X = m[j * 4] * Q.x + m[j * 4 + 2] * Q.y, Y = m[j * 4 + 1] * Q.x + m[j * 4 + 3] * Q.y;
          const d = (X - S.x) * (X - S.x) + (Y - S.y) * (Y - S.y);
          if (d < best) { best = d; gx = X; gy = Y; }
        }
        if (P.falsch > S.ms) { gx = 2 * S.x - gx; gy = 2 * S.y - gy; }
      }
      const wissen = t0 - P.verzug / 1000;
      const G = [];
      for (const g of st.G) if (g.t1 > t0 && g.an <= wissen && g.t0 < t0 + P.sicht * 0.033) G.push(g);
      let bestNote = -1e18;
      const probe = (dx, dy, weit, zielGerade) => {
        let x = S.x, y = S.y, frei = 1e9, an = 0;
        const nah = Math.max(2, Math.floor(P.sicht / 2.4));
        for (let s = 1; s <= P.sicht; s += 1) {
          if (zielGerade || s > weit) {
            const ex = gx - x, ey = gy - y, e = Math.sqrt(ex * ex + ey * ey);
            if (dx === null || !zielGerade) { /* wartet dort, wo er ist */ if (zielGerade) { if (e > V) { x += (ex / e) * V; y += (ey / e) * V; } else { x = gx; y = gy; } } } else if (e > V) { x += (ex / e) * V; y += (ey / e) * V; } else { x = gx; y = gy; }
          } else { x += dx * V; y += dy * V; }
          const r2 = x * x + y * y;
          if (r2 > K.RP * K.RP) { const f = K.RP / Math.sqrt(r2); x *= f; y *= f; }
          if (!an && (x - gx) * (x - gx) + (y - gy) * (y - gy) < K.GRIFF * K.GRIFF * 0.7) an = s;
          if (s > 3 && s % 2 && s > nah) continue;
          const t = t0 + s * 0.033;
          const n2 = st.dreh ? kern.abbildungen(st.k, kern.achse(st, t), m) : nb;
          for (const g of G) {
            for (let j = 0; j < n2; j += 1) {
              if (!sieht(P, S, g, j, n2)) continue;
              const X = m[j * 4] * x + m[j * 4 + 1] * y, Y = m[j * 4 + 2] * x + m[j * 4 + 3] * y;
              const d = kern.abstand(g, t, X, Y) - K.TREFF - P.luft * Math.min(1, 0.4 + s / 10);
              if (d < 0) { const n = 400 - s * 10 - d * 4; frei = Math.min(frei, -n); }
            }
          }
          if (an && s >= an + 3) break;
        }
        if (st.dreh) kern.abbildungen(st.k, kern.achse(st, t0), m);
        const rest = Math.sqrt((x - gx) * (x - gx) + (y - gy) * (y - gy));
        return (frei < 0 ? frei * 100 : 0) - (an ? an * 4 - 400 : rest) - (Math.sqrt(x * x + y * y) > 0.8 * K.R ? 12 : 0);
      };
      const nimm = (note, zx, zy) => { if (note > bestNote) { bestNote = note; P.zx = zx; P.zy = zy; } };
      nimm(probe(0, 0, 0, true) + 3, gx, gy);
      nimm(probe(0, 0, P.sicht, false) + 1, S.x, S.y);
      for (const weit of [3, 7, 12]) for (let i = 0; i < N; i += 1) nimm(probe(RX[i], RY[i], weit, weit < 12), S.x + RX[i] * V * Math.max(P.takt, 2), S.y + RY[i] * V * Math.max(P.takt, 2));
    }

    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---
