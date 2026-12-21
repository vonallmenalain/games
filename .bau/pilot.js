  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er sucht sich über die
  // nächsten Stockwerke den Weg mit dem wenigsten Rollen, will dort ein
  // Tempo, für das Tempo eine Neigung und zieht am Seil, bis sie stimmt. Mit
  // verzug, vor und streu spielt er wie ein Mensch: Er sieht alles zu spät,
  // rechnet es nur halb voraus und greift daneben.
  function pilotBauen(kern) {
    const { K, DT } = kern;
    const N = 25;
    const ORT = Array.from({ length: N }, (_, j) => -3 + j * 0.25);
    const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const pilotNeu = (o = {}) => {
      const { saat = 1, ...rest } = o;
      return {
        r: wuerfel(saat * 31 + 7), spur: [], naechste: 0, soll: [false, false], k: -1, fehl: 0, lesen: 0, kennt: new Set(), ziel: 0, plan: 0,
        // verzug: so spät sieht er (s); vor: wie gut er das ausgleicht (0 … 1);
        // takt: so oft entscheidet er; k1, k2: wie forsch; tot: so genau stellt
        // er die Neigung; streu…: wie ungenau er schätzt (Ort, Tempo, Dauer);
        // weit: so viele Stockwerke schaut er voraus; neu: so lange (s) liest er
        // etwas, was er zum ersten Mal sieht; gold: will er liefern; eile: wie
        // gern er mit beiden Händen zieht.
        verzug: 0, vor: 1, takt: 0.03, k1: 2.2, k2: 0.18, vMax: 3.2, nMax: 0.36, tot: 0.02, streuX: 0, streuV: 0, streuT: 0, streuN: 0, weit: 4, neu: 0, gold: true, eile: 0,
        ...rest,
      };
    };
    const gauss = (P) => { let s = 0; for (let i = 0; i < 6; i += 1) s += P.r(); return (s - 3) / 0.7071; };

    // Wohin: auf einem Raster von 25 cm die Folge über die nächsten P.weit
    // Stockwerke, die am wenigsten kostet.
    function wohin(S, P, k, x, y) {
      const vy = kern.tempo(y) + 0.5;
      let kost = null;
      for (let i = P.weit - 1; i >= 0; i -= 1) {
        const st = S.W.st[k + i];
        const loch = st.fenster.filter((F) => F.art === "offen" || F.art === "laden");
        const g = P.gold && S.goldK !== st.k ? st.fenster.find((F) => F.art === "gold") : null;
        const c = new Array(N).fill(0);
        for (let j = 0; j < N; j += 1) {
          let m = 9;
          for (const F of loch) m = Math.min(m, Math.abs(ORT[j] - F.x) - K.FB);
          c[j] = m < 0 ? 60 - 20 * m : m < 0.4 ? 14 * (0.4 - m) * (0.4 - m) : 0;
          if (Math.abs(ORT[j]) > 2.6) c[j] += 2 * (Math.abs(ORT[j]) - 2.6);
          if (g) c[j] += Math.min(1.2, 2.2 * Math.abs(ORT[j] - g.x));
          if (kost && !(g && Math.abs(ORT[j] - g.x) < 0.5)) {
            let b = 1e9;
            for (let q = 0; q < N; q += 1) b = Math.min(b, kost[q] + (4 * (ORT[q] - ORT[j]) * (ORT[q] - ORT[j]) * vy) / K.H);
            c[j] += b;
          }
        }
        kost = c;
      }
      const T0 = Math.max(0.35, (kern.boden(k) + K.SIMS - y) / vy);
      let best = x, bk = 1e9;
      for (let j = 0; j < N; j += 1) {
        // Beim gefassten Vorsatz bleibt er lieber.
        const c = kost[j] + ((ORT[j] - x) * (ORT[j] - x)) / T0 + 0.5 * Math.min(1, Math.abs(ORT[j] - P.plan));
        if (c < bk) { bk = c; best = ORT[j]; }
      }
      P.plan = best;
      return best;
    }

    // Was er in diesem Schritt zieht: [links, rechts].
    function ziel(S, P) {
      const t = S.tick * DT;
      const n1 = kern.neigung(S);
      if (S.liefert > 0) { P.spur.length = 0; P.plan = 0; P.soll = [false, false]; P.naechste = 0; return P.soll; }
      P.spur.push([S.x, S.v, n1, kern.hoeheBei(S, S.x)]);
      const nV = Math.round(P.verzug / DT);
      if (P.spur.length > nV + 2) P.spur.shift();
      if (t < P.naechste) return P.soll;
      const [x0, v0, n0, y] = P.spur[Math.max(0, P.spur.length - 1 - nV)];
      const st0 = kern.STUECKE[S.stueck];
      const G = K.G * st0.zug;
      const nn = n0 + (n1 - n0) * P.vor;
      let v = v0 + ((-G * (n0 + nn)) / 2 - v0 * st0.brems) * P.verzug * P.vor;
      v += gauss(P) * P.streuV * (0.3 + Math.abs(v));
      const x = x0 + ((v0 + v) / 2) * P.verzug * P.vor + gauss(P) * P.streuX * 0.5;
      let k = Math.max(1, kern.stockBei(y));
      if (y - kern.boden(k) - K.SIMS > K.BAND) k += 1;
      kern.weltBis(S.W, k + P.weit + 1);
      if (k !== P.k) {
        P.k = k;
        P.fehl = gauss(P) * P.streuX;
        for (const F of S.W.st[Math.min(k + 1, S.W.st.length - 1)].fenster) if (F.art !== "zu" && !P.kennt.has(F.art)) { P.kennt.add(F.art); P.lesen = t + P.neu; }
      }
      P.ziel = t < P.lesen ? x : wohin(S, P, k, x, y) + P.fehl * 0.5;
      const vd = kern.clamp(P.k1 * (P.ziel - x), -P.vMax, P.vMax);
      const lim = st0.kippt ? Math.min(P.nMax, 0.165) : P.nMax;
      const nd = kern.clamp(-P.k2 * (vd - v) + (S.wind / G) * (P.vor > 0.7 ? 1 : 0.6), -lim, lim);
      const f = nd - (nn + gauss(P) * P.streuN);
      let s = f > P.tot ? [false, true] : f < -P.tot ? [true, false] : [false, false];
      if (s[0] === s[1] && P.eile && Math.abs(P.ziel - x) < 0.35 && Math.abs(v) < 0.4 && P.r() < P.eile) s = [true, true];
      // So lange zieht er, bis die Neigung stimmen müsste.
      const rate = (K.ZUG + kern.tempo(y) * (1 - K.RUHE)) / (2 * K.LH);
      P.naechste = t + (s[0] !== s[1] ? Math.min(0.45, Math.max(0.03, Math.abs(f) / rate + gauss(P) * P.streuT)) : P.takt * (0.7 + 0.6 * P.r()));
      if (P.verzug === 0) P.naechste = Math.min(P.naechste, t + P.takt);
      P.soll = s;
      return s;
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---
