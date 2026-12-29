/*
 * Einhorninsel – die Knobelorte der Geheimen Insel, nur die Regeln:
 *   Klanggrotte     zusammen Lieder spielen, jede hat die Hälfte der Töne
 *   Zauberbäckerei  Torten stapeln, jede sieht nur die halbe Bestellung
 *   Spiegelpalast   einen Lichtstrahl lenken, jede dreht nur ihre Spiegel
 *
 * Wie in einhorninsel-logik.js: kein Bild, kein Ton, und niemand kann
 * verlieren. Die Logik lädt diese Datei vorher und gibt ihr die Helfer.
 */
(() => {
  window.EinhornGeheim = ({ ganz, mischen, bis }) => {
    // ========================================================================
    // Die Klanggrotte: sechs Kristalle, C D E F G A
    // ========================================================================
    /*
     * Einhorn 0 hat C, E und G, Einhorn 1 hat D, F und A (Ton % 2). Ein Ton
     * in eckigen Klammern im Lied heisst: beide zusammen, in beliebiger
     * Reihenfolge – G und D klingen miteinander schön.
     *   echo   vorspielen, nachspielen, es wird immer länger
     *   lied   die Kugeln zeigen, welcher Kristall drankommt
     *   sicht  "alle" · "andere" (jede sieht nur, was die andere spielen
     *          muss) · "luecken" (manche Kugeln sind leer, man muss hören)
     */
    const [C, D, E_, F, G, A] = [0, 1, 2, 3, 4, 5];
    const ENTCHEN = [C, D, E_, F, G, G, A, A, A, A, G, A, A, A, A, G, F, F, F, F, E_, E_, D, D, D, D, C];
    const FUNKEL = [C, C, G, G, A, A, G, F, F, E_, E_, D, D, C];
    const FREUDE = [E_, E_, F, G, G, F, E_, D, C, C, D, E_, E_, [D, G], [D, G]];
    const MUSIK = [
      { art: "echo", sicht: "alle", runden: [2, 3, 4] },
      { art: "lied", sicht: "alle", lied: "entchen", noten: ENTCHEN },
      { art: "echo", sicht: "andere", runden: [3, 4, 5] },
      { art: "lied", sicht: "luecken", lied: "funkel", noten: FUNKEL, jede: 4 },
      { art: "lied", sicht: "andere", lied: "freude", noten: FREUDE },
    ];
    const musik = {
      etappen: MUSIK.length,
      start(e, rnd, { schwer }) {
        const m = MUSIK[e];
        const k = { e, art: m.art, sicht: m.sicht, lied: m.lied || "", runde: 0, stelle: 0, halb: null, fehler: 0, nr: 0, letztes: null, geschafft: false, grenzen: m.art === "lied" ? [2, 7] : [1, 4] };
        if (m.art === "echo") {
          const laengen = m.runden.map((x) => x + (schwer ? 2 : 0));
          const alle = [];
          // Beide kommen dran, und kein Ton dreimal nacheinander.
          for (let i = 0; i < laengen[laengen.length - 1]; i += 1) {
            let t;
            do t = ganz(rnd, 6); while ((t === alle[i - 1] && t === alle[i - 2]) || (i === 1 && t % 2 === alle[0] % 2) || (i > 2 && [1, 2, 3].every((x) => alle[i - x] % 2 === t % 2)));
            alle.push(t);
          }
          k.reihen = laengen.map((n) => alle.slice(0, n));
          k.versteckt = [];
        } else {
          k.reihen = [m.noten];
          k.versteckt = m.sicht === "luecken" || schwer ? m.noten.map((_, i) => (schwer ? i % 2 === 1 : i % (m.jede || 4) === 2) && !Array.isArray(m.noten[i])) : [];
        }
        return k;
      },
      zug(k, figur, code) {
        const m = /^T([0-5])$/.exec(code);
        if (!m || Number(m[1]) % 2 !== figur) return false;
        const t = Number(m[1]);
        const reihe = k.reihen[k.runde];
        const soll = reihe[k.stelle];
        k.nr += 1;
        const recht = Array.isArray(soll) ? soll.includes(t) && k.halb !== t : soll === t;
        if (!recht) {
          k.fehler += 1;
          k.letztes = { art: "falsch", ton: t, figur, nr: k.nr };
          k.halb = null;
          if (k.art === "echo") k.stelle = 0;
          return true;
        }
        if (Array.isArray(soll) && k.halb === null) { k.halb = t; k.letztes = { art: "halb", ton: t, figur, nr: k.nr }; return true; }
        k.halb = null;
        k.stelle += 1;
        k.letztes = { art: "ton", ton: t, figur, nr: k.nr };
        if (k.stelle < reihe.length) return true;
        k.stelle = 0;
        k.runde += 1;
        k.letztes = { art: "runde", ton: t, figur, nr: k.nr };
        if (k.runde >= k.reihen.length) { k.runde = k.reihen.length - 1; k.stelle = reihe.length; k.geschafft = true; }
        return true;
      },
      // Was als Nächstes richtig wäre (für die Prüfungen).
      loesung(k) { const s = k.reihen[k.runde][k.stelle]; const t = Array.isArray(s) ? s.find((x) => x !== k.halb) : s; return [t % 2, `T${t}`]; },
    };

    // ========================================================================
    // Die Zauberbäckerei: acht Sorten Boden, vier Sachen für obendrauf
    // ========================================================================
    /*
     * Jede hat vier Sorten im Regal. Die Torte wächst von unten nach oben,
     * so wie sie bestellt ist.
     *   sicht "alle" · "andere" (jede sieht nur die Schichten, die die
     *   andere holen muss) · "merken" (die Bestellung verschwindet)
     *   ofen  nach dem Stapeln backen beide: im goldenen Augenblick drücken
     */
    const BACKEN = [
      { torten: [3, 4], deko: 1, sicht: "alle" },
      { torten: [4, 4], deko: 2, sicht: "andere" },
      { torten: [3, 4], deko: 1, sicht: "alle", ofen: true },
      { torten: [3, 4], deko: 2, sicht: "merken" },
      { torten: [8], deko: 4, sicht: "andere", ofen: true },
    ];
    const baecker = {
      etappen: BACKEN.length,
      start(e, rnd, { schwer }) {
        const b = BACKEN[e];
        const sorten = mischen(bis(8), rnd);
        const regal = [sorten.slice(0, 4).sort(), sorten.slice(4).sort()];
        const torten = b.torten.map((n) => {
          const schichten = [];
          let wer = ganz(rnd, 2);
          for (let i = 0; i < Math.min(8, n + (schwer ? 1 : 0)); i += 1) {
            let x;
            do x = regal[wer][ganz(rnd, 4)]; while (x === schichten[i - 1] || x === schichten[i - 2]);
            schichten.push(x);
            if (!(i % 3 === 1 && rnd() < 0.4)) wer = 1 - wer;
          }
          // Obendrauf: abwechselnd von beiden, die erste legt Einhorn 1.
          return { schichten, deko: Array.from({ length: b.deko }, () => ganz(rnd, 4)) };
        });
        return { e, sicht: schwer && b.sicht === "alle" ? "merken" : b.sicht, ofen: Boolean(b.ofen), regal, torten, runde: 0, gebaut: [], deko: [], backt: false, raus: [false, false], fehler: 0, nr: 0, letztes: null, geschafft: false, grenzen: [1, 4] };
      },
      zug(k, figur, code) {
        const t = k.torten[k.runde];
        const naechste = (art) => {
          k.letztes = { art, figur, nr: k.nr, torte: k.runde };
          if (k.runde + 1 >= k.torten.length) { k.geschafft = true; return; }
          k.runde += 1;
          k.gebaut = [];
          k.deko = [];
          k.raus = [false, false];
          k.backt = false;
        };
        let m = /^S([0-7])$/.exec(code);
        if (m) {
          const x = Number(m[1]);
          if (k.backt || !k.regal[figur].includes(x) || k.gebaut.length >= t.schichten.length) return false;
          k.nr += 1;
          if (t.schichten[k.gebaut.length] !== x) { k.fehler += 1; k.letztes = { art: "falsch", was: x, figur, nr: k.nr }; return true; }
          k.gebaut = [...k.gebaut, x];
          k.letztes = { art: "schicht", was: x, figur, nr: k.nr };
          if (k.gebaut.length === t.schichten.length && k.ofen) k.backt = true;
          return true;
        }
        m = /^R([01])$/.exec(code);
        if (m) {
          if (!k.backt || k.raus[figur]) return false;
          k.nr += 1;
          if (m[1] === "0") { k.fehler += 1; k.raus = [false, false]; k.letztes = { art: "verbrannt", figur, nr: k.nr }; return true; }
          k.raus = k.raus.map((x, i) => x || i === figur);
          k.letztes = { art: "raus", figur, nr: k.nr };
          if (k.raus[0] && k.raus[1]) { k.backt = false; k.letztes = { art: "gebacken", figur, nr: k.nr }; }
          return true;
        }
        m = /^D([0-3])$/.exec(code);
        if (m) {
          const x = Number(m[1]);
          if (k.backt || k.gebaut.length < t.schichten.length || (k.deko.length + 1) % 2 !== figur) return false;
          k.nr += 1;
          if (t.deko[k.deko.length] !== x) { k.fehler += 1; k.letztes = { art: "falschdeko", was: x, figur, nr: k.nr }; return true; }
          k.deko = [...k.deko, x];
          if (k.deko.length === t.deko.length) naechste("torte"); else k.letztes = { art: "deko", was: x, figur, nr: k.nr };
          return true;
        }
        return false;
      },
      loesung(k) {
        const t = k.torten[k.runde];
        if (k.backt) return [k.raus[0] ? 1 : 0, "R1"];
        if (k.gebaut.length < t.schichten.length) { const x = t.schichten[k.gebaut.length]; return [k.regal[0].includes(x) ? 0 : 1, `S${x}`]; }
        return [(k.deko.length + 1) % 2, `D${t.deko[k.deko.length]}`];
      },
    };

    // ========================================================================
    // Der Spiegelpalast: ein Lichtstrahl, viele Spiegel
    // ========================================================================
    /*
     * Ein Feld von w mal h. Der Strahl kommt von links oder oben herein und
     * soll die Blüte treffen. Ein Spiegel steht schräg: 0 = «/», 1 = «\».
     * Jede dreht nur die Spiegel in ihrer Farbe. nebel: Jede sieht nur eine
     * Hälfte des Saals – und zwar die, in der die andere dreht.
     */
    const SAAL = [
      { w: 6, h: 4, spiegel: [3], falsche: 1, runden: 2 },
      { w: 7, h: 5, spiegel: [4], falsche: 2, runden: 2 },
      { w: 7, h: 5, spiegel: [5], falsche: 3, runden: 2 },
      { w: 8, h: 5, spiegel: [3, 3], falsche: 2, runden: 2 },
      { w: 7, h: 5, spiegel: [4], falsche: 2, runden: 2, nebel: true },
      { w: 9, h: 6, spiegel: [4, 4], falsche: 3, runden: 1, nebel: true },
    ];
    // Richtung: 0 rechts, 1 unten, 2 links, 3 oben.
    const RX = [1, 0, -1, 0];
    const RY = [0, 1, 0, -1];
    const knick = (r, lage) => (lage === 0 ? [3, 2, 1, 0][r] : [1, 0, 3, 2][r]);
    // Der Weg des Lichts: alle Punkte und ob es die Blüte trifft.
    function strahl(saal, lagen, nr) {
      const q = saal.quellen[nr];
      let { x, y, r } = q;
      const weg = [{ x: x - RX[r], y: y - RY[r] }];
      for (let n = 0; n < 60; n += 1) {
        if (x < 0 || y < 0 || x >= saal.w || y >= saal.h) { weg.push({ x, y }); return { weg, ziel: false }; }
        weg.push({ x, y });
        const b = saal.blueten.findIndex((z) => z.x === x && z.y === y);
        if (b >= 0) return { weg, ziel: b === nr };
        const i = saal.spiegel.findIndex((s) => s.x === x && s.y === y);
        if (i >= 0) r = knick(r, lagen[i]);
        x += RX[r];
        y += RY[r];
      }
      return { weg, ziel: false };
    }
    function alleinGeht(saal, lagen, figur) {
      const meine = saal.spiegel.map((s, i) => (s.wer === figur ? i : -1)).filter((i) => i >= 0);
      for (let x = 0; x < 1 << meine.length; x += 1) {
        const l = [...lagen];
        meine.forEach((i, j) => { if (x & (1 << j)) l[i] = 1 - l[i]; });
        if (saal.quellen.every((_, n) => strahl(saal, l, n).ziel)) return true;
      }
      return false;
    }
    function saalBauen(p, rnd, schwer) {
      for (let versuch = 0; versuch < 400; versuch += 1) {
        const belegt = new Map();
        const saal = { w: p.w, h: p.h, quellen: [], blueten: [], spiegel: [], nebel: Boolean(p.nebel) };
        const richtig = [];
        let gut = true;
        for (let n = 0; n < p.spiegel.length && gut; n += 1) {
          let r = rnd() < 0.65 || p.spiegel.length > 1 ? 0 : 1;
          let x = r === 0 ? 0 : ganz(rnd, p.w);
          let y = r === 0 ? ganz(rnd, p.h) : 0;
          saal.quellen.push({ x, y, r });
          const zahl = p.spiegel[n] + (schwer ? 1 : 0);
          const geh = (schritte, letzter) => {
            for (let i = 0; i < schritte; i += 1) {
              if (x < 0 || y < 0 || x >= p.w || y >= p.h || belegt.get(`${x},${y}`) === "fest") return false;
              if (i < schritte - 1 || letzter) { if (!belegt.has(`${x},${y}`)) belegt.set(`${x},${y}`, "licht"); }
              if (i < schritte - 1) { x += RX[r]; y += RY[r]; }
            }
            return true;
          };
          for (let s = 0; s < zahl && gut; s += 1) {
            gut = geh(1 + ganz(rnd, 3) + (s ? 1 : 1), false);
            if (!gut || belegt.has(`${x},${y}`)) { gut = false; break; }
            belegt.set(`${x},${y}`, "fest");
            const lage = ganz(rnd, 2);
            saal.spiegel.push({ x, y, wer: (s + n) % 2 });
            richtig.push(lage);
            r = knick(r, lage);
            x += RX[r];
            y += RY[r];
          }
          if (!gut) break;
          gut = geh(1 + ganz(rnd, 2), false) && !belegt.has(`${x},${y}`);
          if (gut) { belegt.set(`${x},${y}`, "fest"); saal.blueten.push({ x, y }); }
        }
        if (!gut) continue;
        // Spiegel, die zu nichts gut sind – nur dort, wo kein Licht hin muss.
        for (let i = 0, n = 0; i < 60 && n < p.falsche; i += 1) {
          const x = ganz(rnd, p.w);
          const y = ganz(rnd, p.h);
          if (belegt.has(`${x},${y}`)) continue;
          belegt.set(`${x},${y}`, "fest");
          saal.spiegel.push({ x, y, wer: n % 2 });
          richtig.push(ganz(rnd, 2));
          n += 1;
        }
        // Im Nebel dreht jede in der Hälfte, die nur die andere sieht.
        if (p.nebel) saal.spiegel.forEach((s) => { s.wer = s.x < p.w / 2 ? 1 : 0; });
        const noetig = p.spiegel.reduce((a, b) => a + b, 0) + (schwer ? p.spiegel.length : 0);
        if (![0, 1].every((f) => saal.spiegel.slice(0, noetig).some((s) => s.wer === f))) continue;
        if (!saal.quellen.every((_, n) => strahl(saal, richtig, n).ziel)) continue;
        // Verdrehen – und zwar so, dass beide etwas zu tun haben.
        const lagen = richtig.map((l, i) => (i < noetig ? (rnd() < 0.7 ? 1 - l : l) : l));
        const falsch = lagen.map((l, i) => (l !== richtig[i] ? i : -1)).filter((i) => i >= 0);
        if (falsch.length < p.spiegel.length * 2 || ![0, 1].every((f) => falsch.some((i) => saal.spiegel[i].wer === f))) continue;
        // Und keine schafft es allein, auch nicht auf einem Umweg.
        if ([0, 1].some((f) => alleinGeht(saal, lagen, f))) continue;
        return { saal, lagen, richtig, noetig: falsch.length };
      }
      return null;
    }
    const spiegel = {
      etappen: SAAL.length,
      start(e, rnd, { schwer }) {
        const p = SAAL[e];
        const runden = [];
        for (let i = 0; i < p.runden; i += 1) runden.push(saalBauen(p, rnd, schwer) || saalBauen({ ...p, falsche: 0 }, rnd, false) || saalBauen(SAAL[0], rnd, false));
        return { e, runden, runde: 0, lagen: [...runden[0].lagen], drehungen: 0, fehler: 0, nr: 0, letztes: null, geschafft: false, grenzen: [0, 1] };
      },
      zug(k, figur, code) {
        const m = /^D(\d{1,2})$/.exec(code);
        const { saal } = k.runden[k.runde];
        const i = m ? Number(m[1]) : -1;
        if (!saal.spiegel[i] || saal.spiegel[i].wer !== figur) return false;
        k.nr += 1;
        k.drehungen += 1;
        k.lagen = k.lagen.map((l, j) => (j === i ? 1 - l : l));
        k.letztes = { art: "dreht", was: i, figur, nr: k.nr };
        if (!saal.quellen.every((_, n) => strahl(saal, k.lagen, n).ziel)) return true;
        k.letztes = { art: "leuchtet", was: i, figur, nr: k.nr };
        if (k.runde + 1 < k.runden.length) { k.runde += 1; k.lagen = [...k.runden[k.runde].lagen]; return true; }
        k.geschafft = true;
        const noetig = k.runden.reduce((s, r) => s + r.noetig, 0);
        k.fehler = k.drehungen <= noetig * 2 + 6 ? 0 : k.drehungen <= noetig * 4 + 12 ? 1 : 2;
        return true;
      },
      loesung(k) { const r = k.runden[k.runde]; const i = k.lagen.findIndex((l, j) => l !== r.richtig[j]); return [r.saal.spiegel[i].wer, `D${i}`]; },
      strahl,
    };

    return { musik, baecker, spiegel };
  };
})();
