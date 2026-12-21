  // --- Pilot: Anfang ---
  // Der eingebaute Pilot probiert in Gedanken ein paar Handbewegungen aus
  // (stehen, gehen, Stoss, Stoss und zurück, Bogen) und nimmt die, die ihm am
  // meisten bringt: Geister im selben Schwung, ohne einem zu nahe zu kommen.
  // Mit Verzögerung, kürzerer Sicht, weniger Einfällen und zitternder Hand
  // spielt er wie ein Mensch – für die Prüfung, die Kurve und die Vorführung.
  function pilotBauen(kern) {
    const K = kern.K;
    const h = K.TAKT_MS / 1000;
    const TAU = Math.PI * 2;
    const wuerfel = (saat) => { let a = (saat >>> 0) || 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
    const glatt = (u) => { const w = u < 0 ? 0 : u > 1 ? 1 : u; return w * w * (3 - 2 * w); };

    function pilotNeu(o = {}) {
      return {
        sehen: o.sehen ?? 0,          // so viele ms alt ist, was er sieht
        einfaelle: o.einfaelle ?? 26, // so viele Bewegungen probiert er
        weit: o.weit ?? 20,           // so viele Schritte voraus
        streu: o.streu ?? 0,          // die Hand zittert: Winkel (rad) und Länge (Anteil)
        takt: o.takt ?? 5,            // so viele Schritte mindestens zwischen zwei Entschlüssen
        mut: o.mut ?? 1,              // wie viel ihm Punkte gegen Abstand wert sind
        neu: o.neu ?? 0,              // so lange (ms) stutzt er vor einer Art, die er noch nie sah
        patzer: o.patzer ?? 0,        // Anteil der Entschlüsse, die gar nicht passen
        zahl: wuerfel(o.saat ?? 7), film: [], geste: null, seit: 0, gesehen: {}, warte: 0,
      };
    }

    // Eine Geste: Teile [Schritte, dx, dy] nacheinander, vom Ort (x, y) aus.
    function gesteBei(G, i, aus) {
      let x = G.x, y = G.y, t = i;
      for (const T of G.teile) {
        const u = glatt(t / T[0]);
        x += T[1] * u; y += T[2] * u;
        t -= T[0];
        if (t <= 0) break;
      }
      aus.x = x < K.RAND ? K.RAND : x > K.W - K.RAND ? K.W - K.RAND : x;
      aus.y = y < K.RAND ? K.RAND : y > K.H - K.RAND ? K.H - K.RAND : y;
      return aus;
    }

    const P1 = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
    const B = {};
    const geister = [];
    // Wie gut ist die Geste? Rechnet Figur und Glocke voraus, die Geister
    // geradeaus weiter (zu ihm hin, wie er sie zuletzt sah).
    function probe(S, sicht, G, P) {
      for (const k of ["x", "y", "vx", "vy", "bx", "by", "bvx", "bvy", "wickel", "wirr", "sinn", "straff"]) B[k] = S[k];
      B.laeuft = S.laeuft; B.n = S.n; B.bogen = S.bogen; B.zurueck = S.zurueck; B.ereignis = [];
      const dt = h / 2;
      let wert = 0, naechst = 99, letzt = 0;
      const n = sicht.length;
      for (let i = 0; i < n; i += 1) {
        const F = sicht[i];
        let q = geister[i];
        if (!q) { q = {}; geister[i] = q; }
        q.x = F.x; q.y = F.y; q.vx = F.vx; q.vy = F.vy; q.r = F.r; q.art = F.art; q.z = F.z; q.da = true; q.v = Math.sqrt(F.vx * F.vx + F.vy * F.vy); q.t = F.t; q.leben = F.leben; q.zx = F.zx; q.zy = F.zy;
      }
      gesteBei(G, 0, P1);
      for (let i = 1; i <= P.weit; i += 1) {
        gesteBei(G, i, P2);
        for (let j = 1; j <= 2; j += 1) {
          const zx = P1.x + (P2.x - P1.x) * j * 0.5, zy = P1.y + (P2.y - P1.y) * j * 0.5;
          const dw = kern.bewege(B, zx, zy, dt);
          const v = kern.tempo(B);
          kern.wickle(B, dw, v, dt);
          kern.schwung(B, dw, v);
          const schnell = v >= K.SCHNELL * 1.06 && B.wirr <= 0;
          for (let k = 0; k < n; k += 1) {
            const q = geister[k];
            if (!q.da) continue;
            if (q.art === "irr" || q.art === "hetz" || q.art === "bozen") {
              const dx = B.x - q.x, dy = B.y - q.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
              const kv = Math.max(q.v, 6);
              q.vx += ((dx / d) * kv - q.vx) * 0.05; q.vy += ((dy / d) * kv - q.vy) * 0.05;
            } else if (q.art === "geiss" && q.z === "zielt" && i > 8) { q.vx = q.zx * K.G_STOSS; q.vy = q.zy * K.G_STOSS; }
            q.x += q.vx * dt; q.y += q.vy * dt;
            if (q.z === "kommt" && i < (K.KOMMT_MS - q.t) / K.TAKT_MS) continue;
            if (schnell) {
              const gx = q.x - B.bx, gy = q.y - B.by, rr = q.r + K.RB - 0.5;
              if (gx * gx + gy * gy < rr * rr) {
                if (q.art === "bozen" && v < K.VOLL && q.leben > 1) { q.leben = 1; wert += 1.5; B.bvx *= -0.6; B.bvy *= -0.6; continue; }
                q.da = false; B.n += 1; wert += (0.6 + B.n) * (q.art === "bozen" ? 2.5 : 1) * (1 - i / (P.weit * 2.2));
                B.bvx *= K.BREMSE; B.bvy *= K.BREMSE;
                continue;
              }
            }
            const fx = q.x - B.x, fy = q.y - B.y, d = Math.sqrt(fx * fx + fy * fy) - q.r * K.TREFF - K.RF;
            if (d < 0) return -1000 + i * 10 + wert;
            if (d < naechst) naechst = d;
          }
          if (B.wirr > 0) wert -= 0.6;
        }
        P1.x = P2.x; P1.y = P2.y;
      }
      if (naechst < 9) letzt -= (9 - naechst) * 0.45;
      // Lieber in der Mitte als am Rand, lieber wenig Weg.
      const mx = (B.x - K.W / 2) / K.W, my = (B.y - K.H / 2) / K.H;
      letzt -= (mx * mx + my * my) * 3.2;
      const w = Math.abs(B.wickel) / TAU;
      if (w > 1) letzt -= (w - 1) * 1.6;
      return wert * P.mut + letzt - G.kosten;
    }

    function neueGeste(x, y, teile, kosten) { return { x, y, teile, kosten }; }

    function waehle(S, sicht, P, ziel) {
      let best = null, bw = -1e9;
      const nimm = (G) => { const w = probe(S, sicht, G, P); if (w > bw) { bw = w; best = G; } };
      const z = P.zahl;
      nimm(neueGeste(ziel.x, ziel.y, [[1, 0, 0]], 0));
      if (P.geste) { const R = { ...P.geste, x: P.geste.x, y: P.geste.y, teile: P.geste.teile, kosten: 0 }; void R; }
      // Auf die Nächsten gezielt und ringsum.
      const nah = sicht.slice().sort((a, b) => ((a.x - S.x) ** 2 + (a.y - S.y) ** 2) - ((b.x - S.x) ** 2 + (b.y - S.y) ** 2));
      for (let i = 0; i < P.einfaelle; i += 1) {
        const F = nah[i % Math.max(1, Math.min(3, nah.length))];
        let w = F && z() < 0.7 ? Math.atan2(F.y - S.y, F.x - S.x) + (Math.floor(z() * 5) - 2) * 0.35 : z() * TAU;
        const art = i % 5;
        const l = 9 + z() * 15;
        const c = Math.cos(w), s = Math.sin(w);
        if (art === 0) nimm(neueGeste(ziel.x, ziel.y, [[5, c * l, s * l]], 0.25));
        else if (art === 1) nimm(neueGeste(ziel.x, ziel.y, [[5, c * l, s * l], [5, -c * l * 0.8, -s * l * 0.8]], 0.3));
        else if (art === 2) nimm(neueGeste(ziel.x, ziel.y, [[4, -c * l * 0.6, -s * l * 0.6], [5, c * l, s * l]], 0.3));
        else if (art === 3) { const k = z() < 0.5 ? 1 : -1; nimm(neueGeste(ziel.x, ziel.y, [[4, c * l * 0.7, s * l * 0.7], [5, -s * l * 0.7 * k, c * l * 0.7 * k]], 0.3)); }
        else nimm(neueGeste(ziel.x, ziel.y, [[12, c * l * 1.6, s * l * 1.6]], 0.15));
      }
      P.wert = bw;
      return best;
    }

    const aus = { x: 0, y: 0 };
    // Das Ziel für den nächsten Schritt, in Einheiten.
    function ziel(S, P) {
      // Was er sieht: der Stand von vor `sehen` ms, die Geister in Gedanken weitergerechnet.
      P.film.push(S.F.map((F) => ({ id: F.id, art: F.art, x: F.x, y: F.y, vx: F.vx, vy: F.vy, r: F.r, z: F.z, t: F.t, leben: F.leben, zx: F.zx, zy: F.zy })));
      const alt = Math.round(P.sehen / K.TAKT_MS);
      if (P.film.length > alt + 1) P.film.shift();
      const jetzt = { x: S.zx, y: S.zy };
      P.seit += 1;
      if (P.warte > 0) P.warte -= 1;
      const G = P.geste;
      const dauer = G ? G.teile.reduce((a, T) => a + T[0], 0) : 0;
      if (!G || P.seit >= Math.max(P.takt, G.fest || 0) || P.seit >= dauer) {
        const nebel = kern.nebel(S.ms);
        const sicht = [];
        for (const F of P.film[0]) {
          if (nebel > 0.5 && P.sehen > 0 && (F.x - S.x) ** 2 + (F.y - S.y) ** 2 > 30 * 30) continue;
          if (P.neu && !P.gesehen[F.art]) { P.gesehen[F.art] = 1; P.warte = Math.round(P.neu / K.TAKT_MS); }
          const v = P.sehen / 1000;
          sicht.push({ ...F, x: F.x + F.vx * v, y: F.y + F.vy * v });
        }
        if (P.warte > 0 && P.zahl() < 0.7) { P.geste = neueGeste(jetzt.x, jetzt.y, [[3, 0, 0]], 0); P.seit = 0; } else {
          let N = waehle(S, sicht, P, jetzt);
          if (P.patzer && P.zahl() < P.patzer) { const w = P.zahl() * TAU, l = 6 + P.zahl() * 14; N = neueGeste(jetzt.x, jetzt.y, [[5, Math.cos(w) * l, Math.sin(w) * l]], 0); }
          if (P.streu) {
            const a = (P.zahl() + P.zahl() - 1) * P.streu * 1.4, m = 1 + (P.zahl() + P.zahl() - 1) * P.streu * 0.8;
            const c = Math.cos(a) * m, s = Math.sin(a) * m;
            N = neueGeste(N.x, N.y, N.teile.map((T) => [Math.max(2, Math.round(T[0] * (1 + (P.zahl() - 0.5) * P.streu * 1.2))), T[1] * c - T[2] * s, T[1] * s + T[2] * c]), 0);
          }
          P.geste = N;
          P.seit = 0;
        }
      }
      P.seit = P.seit || 0;
      return gesteBei(P.geste, P.seit + 1, aus);
    }

    // Drei nachgebildete Menschen – und der Pilot der Vorführung.
    const STUFEN = {
      neuling: { sehen: 300, einfaelle: 5, weit: 13, streu: 0.6, takt: 9, neu: 1100, patzer: 0.2, mut: 0.8 },
      geuebt: { sehen: 250, einfaelle: 10, weit: 16, streu: 0.38, takt: 7, neu: 350, patzer: 0.07, mut: 0.9 },
      koenner: { sehen: 220, einfaelle: 22, weit: 19, streu: 0.2, takt: 5, neu: 0, patzer: 0.015, mut: 1 },
    };

    return { pilotNeu, ziel, STUFEN };
  }
  // --- Pilot: Ende ---
