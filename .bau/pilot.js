  // --- Pilot: Anfang ---
  // Der eingebaute Pilot – für die Vorführung und die Prüfskripte. Er sieht
  // nur, was auch im Bild ist: Funken, die schon glimmen, Kreise am Boden, die
  // Fledermaus nach ihrem Ruf. Um die Motte liegt ein Gitter; für die nächsten
  // Augenblicke rechnet er aus, wie heiss es wann auf welchem Feld wird, und
  // sucht den kühlsten Weg hindurch. Mit lese (ms, bis er Neues begreift),
  // streu (Einheiten, wie unruhig die Hand ist), sicht (wie viele Funken er
  // zugleich beachtet), weit (Schritte zu 90 ms, wie weit er vorausdenkt),
  // tempo und mut (wie nah ans Feuer er will) spielt er wie ein Mensch.
  function pilotBauen(kern) {
    const { K } = kern;
    const HALB = 12;                 // so viele Felder reicht das Gitter in jede Richtung
    const B = 2 * HALB + 1;
    const FELD = 23;                 // Kantenlänge eines Feldes
    const DT = 90;                   // ein Schritt des Plans (ms)
    const MAXS = 18;
    const ZELLEN = B * B;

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

    function pilotNeu(o = {}) {
      const p = { lese: 60, streu: 0, sicht: 200, weit: 16, tempo: 620, mut: 215, takt: 2, gier: 1, fehler: 0, rand: 6, ...o };
      const r = Math.max(1, (p.tempo * DT) / 1000 / FELD);
      const zuege = [];
      for (let y = -3; y <= 3; y += 1) for (let x = -3; x <= 3; x += 1) { const d = Math.hypot(x, y); if (d <= r + 0.01) zuege.push({ x, y, i: y * B + x, k: d * 0.06 }); }
      return {
        ...p, zuege, zufall: wuerfel(p.saat || 1), zx: 0, zy: K.START_Y, nx: 0, ny: 0, n: 0, kannte: new Map(),
        glut: new Float32Array(ZELLEN), kosten: new Float32Array(ZELLEN), neu: new Float32Array(ZELLEN), von: new Int16Array(ZELLEN * MAXS),
        qi: new Int32Array(K.MAX), qd: new Float64Array(K.MAX),
      };
    }

    const P1 = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
    function ziel(S, P) {
      P.n += 1;
      // Die Hand zittert, mit etwas Gedächtnis.
      if (P.streu) {
        const g = () => (P.zufall() + P.zufall() + P.zufall() - 1.5) * 1.15;
        P.nx = P.nx * 0.85 + g() * P.streu;
        P.ny = P.ny * 0.85 + g() * P.streu;
      }
      if (P.n % P.takt === 0) denke(S, P);
      const dx = P.zx + P.nx * 0.5 - S.x, dy = P.zy + P.ny * 0.5 - S.y;
      const d = Math.hypot(dx, dy);
      const v = (P.tempo * K.TAKT_MS) / 1000;
      const k = d > v ? v / d : 1;
      return { x: S.x + dx * k, y: S.y + dy * k };
    }

    function denke(S, P) {
      const t = S.ms;
      const W = S.W;
      const wv = kern.windVersatz(W, t);
      const wx = wv.x, wy = wv.y;
      const mx = S.x, my = S.y;
      // Die Funken, die ihn etwas angehen – die nächsten, wenn alles weiterfliegt.
      let n = 0;
      for (let i = 0; i < S.n; i += 1) {
        const art = S.fArt[i] * 10 + (S.fW[i] ? 1 : 0);
        const alt = t - S.fAb[i];
        if (!P.kannte.has(art)) P.kannte.set(art, t);
        // Neues liest er langsamer.
        if (alt < P.lese * (t - P.kannte.get(art) < 2500 ? 1.6 : 1)) continue;
        kern.ort(S, i, t, wx, wy, P1);
        kern.ort(S, i, t + 400, wx, wy, P2);
        const d = Math.min((P1.x - mx) ** 2 + (P1.y - my) ** 2, (P2.x - mx) ** 2 + (P2.y - my) ** 2);
        if (d > 520 * 520) continue;
        P.qi[n] = i; P.qd[n] = d; n += 1;
      }
      let grenze = Infinity;
      if (n > P.sicht) { const l = Array.from(P.qd.subarray(0, n)).sort((a, b) => a - b); grenze = l[P.sicht]; }

      const f = kern.flammeBei(W, t);
      const kenntFlamme = f && t - f.t0 > P.lese;
      const gold = f && t >= f.tE + P.lese && t < f.tG;
      const { glut, zuege, von } = P;
      let { kosten, neu } = P;
      kosten.fill(1e9);
      kosten[HALB * B + HALB] = 0;
      const schritte = Math.min(MAXS, P.weit);
      for (let s = 0; s < schritte; s += 1) {
        const ms = (s + 1) * DT;
        const T = t + ms;
        const frueh = 1.5 - s / schritte;
        // Wie gut ein Feld an sich ist: nah an dem Kreis, in den er will.
        let mut = P.mut;
        if (gold) mut = f.tG - T > 350 ? Math.min(mut, 175 - 70 * P.gier) : Math.max(150, mut * 0.8);
        else if (kenntFlamme && T < f.tE) mut = Math.max(mut, K.SF_R + 50);
        let fr = kern.feuerRadius(W, T);
        if (f && !kenntFlamme && T < f.tE) fr = K.FEUER;
        const frS = (fr + 9 + P.rand) ** 2, frW = (fr + 36) ** 2;
        for (let y = 0, i = 0; y < B; y += 1) for (let x = 0; x < B; x += 1, i += 1) {
          const X = mx + (x - HALB) * FELD, Y = my + (y - HALB) * FELD;
          const r2 = X * X + Y * Y;
          if (r2 > 512 * 512) { glut[i] = 1e6; continue; }
          const r = Math.sqrt(r2);
          let g = Math.abs(r - mut) * 0.0035;
          if (r > K.RINGE[2] - 8) g += 0.15 + (S.jagdK || 0) * 0.6;
          if (r2 < frS) g += 90; else if (r2 < frW) g += 0.8;
          glut[i] = g;
        }
        const heiss = (px, py, qx, qy, tot, weich) => {
          // Alle Felder, die dem Weg von p nach q zu nahe kommen.
          const R = tot + weich;
          const x0 = Math.max(0, Math.ceil((Math.min(px, qx) - R - mx) / FELD) + HALB), x1 = Math.min(B - 1, Math.floor((Math.max(px, qx) + R - mx) / FELD) + HALB);
          const y0 = Math.max(0, Math.ceil((Math.min(py, qy) - R - my) / FELD) + HALB), y1 = Math.min(B - 1, Math.floor((Math.max(py, qy) + R - my) / FELD) + HALB);
          for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
            const X = mx + (x - HALB) * FELD, Y = my + (y - HALB) * FELD;
            const d = Math.sqrt(kern.naechste(px - X, py - Y, qx - X, qy - Y));
            if (d < tot) glut[y * B + x] += 60 * frueh;
            else if (d < R) glut[y * B + x] += 2.2 * frueh * (1 - (d - tot) / weich);
          }
        };
        for (let j = 0; j < n; j += 1) {
          if (P.qd[j] > grenze) continue;
          const i = P.qi[j];
          if (T + DT / 2 < S.fT[i]) continue;
          kern.ort(S, i, Math.max(S.fT[i], T - DT / 2), wx, wy, P1);
          kern.ort(S, i, T + DT / 2, wx, wy, P2);
          heiss(P1.x, P1.y, P2.x, P2.y, K.R_MOTTE + K.R_FUNKE + P.rand, 24);
        }
        // Ein Strahl, der noch folgt: dorthin wird geschossen, wo er jetzt zeigt.
        for (const z of S.strahlen) {
          if (z.fest || t < z.t - z.warn + P.lese || T < z.t) continue;
          const r = 66 + z.v * (T - z.t) / 1000;
          for (let j = 0; j < z.n; j += 1) { const w = z.th + (j - (z.n - 1) / 2) * z.breit; const c = Math.cos(w), s2 = Math.sin(w); heiss(c * (r - 12), s2 * (r - 12), c * (r + 12), s2 * (r + 12), K.R_MOTTE + K.R_FUNKE, 24); }
        }
        for (let i = S.iR; i < W.regen.length; i += 1) {
          const g = W.regen[i];
          if (g.t - K.RG_WARN + P.lese > t) break;
          if (T + DT / 2 < g.t || T - DT / 2 > g.t + K.RG_BRENNT) continue;
          heiss(g.x, g.y, g.x, g.y, K.RG_R + K.R_MOTTE + P.rand, 20);
        }
        for (const b of S.fleder) {
          if (t - b.t0 < P.lese || T + DT / 2 < b.tS) continue;
          const a0 = Math.max(0, kern.flederWeg(b, T - DT / 2)), a1 = kern.flederWeg(b, T + DT / 2);
          heiss(b.x0 + b.c * a0, b.y0 + b.s * a0, b.x0 + b.c * a1, b.y0 + b.s * a1, K.R_FLEDER + K.R_MOTTE + P.rand, 30);
        }
        neu.fill(1e9);
        const vS = s * ZELLEN;
        for (let y = 0, i = 0; y < B; y += 1) for (let x = 0; x < B; x += 1, i += 1) {
          const c = kosten[i];
          if (c > 1e8) continue;
          for (let z = 0; z < zuege.length; z += 1) {
            const Z = zuege[z];
            const nx = x + Z.x, ny = y + Z.y;
            if (nx < 0 || ny < 0 || nx >= B || ny >= B) continue;
            const j = i + Z.i;
            const k = c + glut[j] + Z.k;
            if (k < neu[j]) { neu[j] = k; von[vS + j] = i; }
          }
        }
        const h = kosten; kosten = neu; neu = h;
      }
      let best = Infinity, wo = HALB * B + HALB;
      for (let i = 0; i < ZELLEN; i += 1) { const k = kosten[i] + (P.fehler ? P.zufall() * P.fehler : 0); if (k < best) { best = k; wo = i; } }
      for (let s = schritte - 1; s >= 1; s -= 1) wo = von[s * ZELLEN + wo];
      P.zx = mx + ((wo % B) - HALB) * FELD;
      P.zy = my + (((wo / B) | 0) - HALB) * FELD;
      P.kosten = kosten; P.neu = neu;
    }
    return { pilotNeu, ziel, wuerfel };
  }
  // --- Pilot: Ende ---
