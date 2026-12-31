/*
 * kantoenligeist.js – Kantönligeist
 * ---------------------------------------------------------------------------
 * Die Schweiz, 26 Kantone, und in jedem spukt ein Kantönligeist mit Fahne.
 * Du bist der Berner. Er läuft immer; du gibst nur die Richtung, frei in jede,
 * auch im Kreis. Ausserhalb des eigenen Landes zieht er ein Band hinter sich
 * her, und kommt er heim, gehört ihm alles, was es umschliesst – fremdes Land
 * auch, und jeder Zipfel, den es vom Rest der Schweiz abschneidet. Kreuzt
 * jemand dein Band, solange du draussen bist, ist es aus; bei den anderen
 * gilt dasselbe. Je länger das Band, desto mehr von ihnen kommen.
 *
 * Punkte: 1 je Tausendstel der Schweiz (was du schon einmal hattest, zählt
 * noch ein Viertel), 20 je Kanton, der (fast) ganz deiner wird, 15 für jeden
 * Geist, den du hinauswirfst. Wer drei Fünftel des Landes hat, bekommt 250 und
 * eine frisch verteilte Karte mit wacheren Gegnern. Wer daheim hockt und
 * nichts dazugewinnt, zieht die anderen an (hocken) und wird eingekreist.
 *
 * Unterwegs: Am Anfang schlafen die anderen noch; dann rücken neue nach,
 * schneller und frecher (vier Arten: Bauer, Jäger, Nimmersatt, Flinker). Ab und
 * zu liegt ein Fondue da (die anderen bleiben kleben) oder der Föhn (du bist
 * schneller).
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 *
 * Besitz sind im Kern feine Zellen. Das Bild zeigt sie nie: Es zieht daraus
 * runde Umrisse (umriss) und malt die Karte nur dort neu, wo sich etwas
 * geändert hat (karteNach, maleKarte).
 */
(() => {
  "use strict";

  // KERN-ANFANG (die Prüfungen lesen den Kern von hier bis KERN-ENDE und
  // rechnen damit ohne Browser)
  const kern = (() => {
    // 16,5 ms: Zwei Schritte sind genau eine Probe der Aufzeichnung (33 ms).
    const TAKT_MS = 16.5, HZ = 1000 / TAKT_MS, DT = TAKT_MS / 1000, EIN = 2;
    const PI = 3.141592653589793, TAU = 2 * PI;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Der Winkel eines Pfeils (wie atan2), auf etwa 0,0001 genau, überall gleich.
    function winkel(y, x) {
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; if (ax + ay === 0) return 0;
      const q = ax > ay ? ay / ax : ax / ay, s = q * q;
      let w = q * (0.99997726 + s * (-0.33262347 + s * (0.19354346 + s * (-0.11643287 + s * (0.05265332 - 0.01172120 * s)))));
      if (ay > ax) w = PI / 2 - w; if (x < 0) w = PI - w; return y < 0 ? -w : w;
    }
    // Der Unterschied zweier Winkel, −PI bis PI
    const dreh = (a, b) => { const d = a - b; return d - TAU * Math.floor(d / TAU + 0.5); };
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Eine Einheit sind 10 km. Wem was gehört, steht in feinen Zellen; man
    // sieht sie nie (das Bild zieht daraus runde Grenzen).
    // a: Richtung in 64 Stufen (1 bis 64), 0 heisst: weiter wie bisher.
    const K = {
      TAKT_MS, EIN, B: 284, H: 188, Z: 0.125, STUFEN: 64, AUSSEN: 255,
      TEMPO: 4.7, WENDIG: 6.8, RAND: 0.2,
      // So viel der eigenen Linie liegt noch «unter den Füssen» (in Zellen):
      // Wer eng dreht, stolpert nicht über sich selbst. Und eine Linie, die
      // noch so kurz ist, kann niemand durchschneiden.
      NACHSICHT: 17,
      GANZ: 0.88, ZIEL: 0.6, ABSCHNITT: 0.045,
      PUNKT_KANTON: 20, PUNKT_RAUS: 15, PUNKT_LAND: 250,
      DING_AB: 13, DING_ALLE: 15, DING_LANG: 15, FONDUE: 3.2, FOEHN: 5,
      LEUTE: 10,
    };
    const { B, H, Z, AUSSEN } = K, N = B * H;

    // Die Schweiz, von Hand vereinfacht: Punkte als Länge und Breite in
    // Hundertsteln Grad, zuerst das Land, dann Kanton um Kanton. Gemalt wird
    // der Reihe nach, der spätere liegt oben: So steht jede Grenze nur einmal
    // da. Was übrig bleibt, ist Bern.
    const LAND = [595.6,4613, 597,4621, 606,4625, 611,4630, 610,4637, 607,4645, 612,4654, 629,4669, 638,4673, 645,4679, 645,4686, 643,4693, 664,4701, 671,4707, 686,4717, 695,4727, 706,4735, 693,4734, 689,4738, 701,4750, 714,4748, 719,4749, 725,4742, 738,4743, 745,4748, 752,4752, 756,4759, 769,4761, 764,4756, 772,4754, 779,4756, 791,4756, 806,4757, 824,4762, 831,4759, 842,4757, 848,4760, 857,4762, 857,4765, 847,4764, 841,4767, 848,4777, 860,4781, 866,4779, 874,4776, 872,4771, 882,4771, 889,4766, 898,4768, 917,4766, 938,4758, 944,4752, 950,4748, 960,4749, 966,4745, 966,4738, 957,4731, 951,4718, 949,4707, 957,4706, 968,4704, 984,4701, 988,4693, 1010,4684, 1023,4687, 1036,4700, 1041,4699, 1047,4688, 1039,4677, 1045,4665, 1049,4661, 1045,4654, 1030,4655, 1024,4664, 1010,4661, 1005,4653, 1006,4644, 1017,4639, 1015,4623, 1004,4628, 991,4638, 978,4634, 971,4629, 962,4629, 951,4633, 946,4640, 944,4650, 933,4651, 927,4642, 925,4630, 918,4617, 908,4606, 902,4599, 908,4596, 902,4592, 907,4587, 904,4582, 891,4584, 888,4588, 892,4592, 884,4597, 879,4600, 881,4609, 871,4611, 861,4613, 848,4623, 844,4633, 846,4643, 842,4646, 822,4640, 813,4630, 816,4618, 803,4611, 803,4600, 787,4593, 766,4598, 756,4596, 738,4590, 717,4587, 709,4586, 703,4593, 696,4605, 688,4605, 680,4613, 677,4628, 680,4639, 652,4646, 638,4643, 628,4636, 625,4630, 631,4625, 624,4618, 614,4614];
    // Kürzel, Name, Farbton (fürs Bild), Umrisse
    const KANTONE = [
      ["BE", "Bern", []],
      ["VD", "Waadt", [[590,4640, 610,4628, 622,4633, 650,4630, 680,4640, 688,4636, 694,4630, 697,4624, 701,4621, 707,4621, 713,4628, 720,4631, 723,4637, 720,4643, 725,4648, 722,4654, 712,4656, 705,4696, 702,4700, 692,4694, 679,4686, 650,4686, 630,4690]]],
      ["VS", "Wallis", [[670,4640, 680,4640, 688,4636, 694,4630, 697,4624, 701,4621, 707,4621, 713,4628, 720,4631, 730,4635, 744,4638, 753,4640, 769,4643, 780,4645, 788,4649, 796,4654, 812,4654, 822,4654, 833,4657, 839,4662, 843,4658, 847,4652, 842,4646, 840,4620, 810,4580, 690,4570, 660,4610]]],
      ["FR", "Freiburg", [[690,4651, 697,4648, 706,4647, 714,4653, 722,4654, 731,4658, 731,4665, 737,4669, 732,4674, 733,4680, 735,4687, 725,4692, 725,4698, 717,4700, 709,4697, 707,4692, 709,4688, 703,4684, 698,4681, 693,4676, 686,4673, 685,4667, 680,4663, 683,4658], [679,4685, 690,4692, 693,4687, 689,4682, 682,4679, 677,4681]]],
      ["NE", "Neuenburg", [[686,4718, 694,4714, 702,4711, 709,4706, 702,4701, 692,4694, 679,4686, 670,4688, 660,4688, 650,4685, 635,4683, 630,4695, 660,4720]]],
      ["GE", "Genf", [[590,4605, 590,4630, 608,4627, 612,4630, 620,4632, 627,4634, 640,4625, 620,4605]]],
      ["JU", "Jura", [[685,4716, 697,4718, 705,4722, 712,4725, 722,4729, 732,4726.5, 742,4726.5, 746,4730, 750,4736, 748,4739, 743,4738.5, 736,4741, 730,4750, 710,4760, 680,4750, 670,4720]]],
      ["BL", "Baselland", [[730,4750, 736,4741, 743,4738, 752,4740, 760,4740, 766,4738.5, 772,4734.5, 780,4736, 788,4738, 796,4743, 796,4747, 790,4751, 783,4751, 775,4753, 772,4760, 740,4760]]],
      ["SO", "Solothurn", [[736,4721, 736,4717, 742,4715, 743,4710, 750,4711, 755,4715, 762,4714, 767,4718, 763,4722, 762,4724, 766,4729, 773,4729, 783,4727, 786,4730, 791,4733.5, 799,4734, 804,4738.5, 801,4742, 797,4745, 793,4742, 788,4738, 780,4736, 772,4734.5, 767,4738.5, 766,4742, 769,4746, 765,4749.5, 759.5,4749.5, 761.5,4745, 758,4742.5, 754,4739.5, 748,4739, 750,4736, 752,4732, 750,4728, 742,4725]]],
      ["BS", "Basel", [[745,4757, 755,4753.5, 762,4753, 764,4756, 775,4762, 760,4765, 750,4762]]],
      ["AG", "Aargau", [[772,4756, 775,4753, 783,4751, 790,4751, 796,4747, 801,4742, 804,4738.5, 799,4734, 791,4733.5, 786,4730, 782,4727, 784,4723, 791,4728, 801,4728, 807,4724, 817,4724, 822,4727, 829,4724, 837,4720, 841,4714, 842,4722, 840,4729, 841,4736, 836,4741, 839,4747, 842,4752, 842,4765, 790,4770]]],
      ["LU", "Luzern", [[784,4723, 791,4728, 801,4728, 807,4724, 817,4724, 822,4727, 829,4724, 837,4720, 842,4714, 842,4710, 839,4706, 844,4703, 847,4699, 838,4700, 831,4699, 824,4698, 816,4692, 810,4684, 805,4678, 797,4679, 788,4680, 786,4688, 793,4697, 793,4703, 787,4710, 787,4717]]],
      ["ZG", "Zug", [[848,4711, 842,4713, 840,4717, 842,4722, 850,4724, 858,4723, 865,4719, 870,4717, 865,4714, 861,4711, 855,4708, 850,4707]]],
      ["ZH", "Zürich", [[842,4722, 840,4729, 841,4736, 836,4741, 839,4747, 842,4752, 842,4760, 850,4764, 860,4765, 864,4769, 869,4768, 879,4765, 883,4759, 882,4754, 887,4749, 890,4744, 894,4737, 899,4733, 893,4730, 889,4725, 880,4724, 878,4722, 871,4720, 869,4717, 858,4723, 850,4724]]],
      ["SH", "Schaffhausen", [[835,4763, 850,4765, 858,4766, 862,4768, 870,4769, 885,4768, 895,4775, 860,4790, 830,4775]]],
      ["TG", "Thurgau", [[894,4737, 890,4744, 887,4749, 882,4754, 883,4759, 879,4765, 869,4768, 870,4770, 885,4768, 890,4775, 930,4780, 960,4760, 944,4751, 936,4751, 928,4752, 920,4748, 908,4749, 902,4747, 900,4742, 895,4738]]],
      ["SG", "St. Gallen", [[880,4720, 880,4724, 889,4725, 893,4730, 899,4733, 895,4738, 900,4742, 902,4747, 908,4749, 920,4748, 928,4752, 936,4751, 944,4751, 950,4760, 980,4750, 970,4700, 950,4705, 950,4699, 945,4691, 936,4690, 924,4691, 925,4701, 920,4706, 918,4713, 908,4714, 901,4716, 897,4722, 887,4721.5]]],
      ["AR", "Appenzell A.", [[921,4740, 918,4736, 920,4732, 923,4728, 934,4724, 936,4731, 950,4734, 950,4738, 955,4742, 962,4744, 961,4747, 952,4747, 945,4744, 936,4741, 927,4741]]],
      ["AI", "Appenzell I.", [[932,4724, 942,4723, 947,4727, 948,4732, 945,4735.5, 938,4735.5, 931,4734, 929,4730, 932,4727]]],
      ["GL", "Glarus", [[892,4681, 891,4686, 896,4691, 887,4694, 885,4699, 893,4703, 897,4709, 901,4716, 908,4714, 918,4713, 920,4706, 925,4701, 924,4691, 916,4688, 905,4684]]],
      ["SZ", "Schwyz", [[862,4697, 856,4698.5, 847,4699, 844,4703, 839,4706, 842,4710, 848,4711, 850,4707, 855,4708, 861,4711, 865,4714, 869,4717, 871,4720, 878,4722, 887,4721.5, 897,4722, 901,4716, 897,4709, 893,4703, 885,4699, 887,4694, 875,4692, 866,4693]]],
      ["OW", "Obwalden", [[824,4698, 831,4697, 834,4694, 833,4690, 836,4686, 847,4685, 848,4683, 844,4677, 835,4678, 830,4677, 820,4676, 814,4675.5, 805,4678, 810,4684, 816,4692]]],
      ["NW", "Nidwalden", [[831,4699, 840,4700, 847,4699, 856,4698.5, 856,4693, 850,4689, 847,4685, 836,4686, 833,4690, 834,4694, 828,4696]]],
      ["GR", "Graubünden", [[866,4662, 868,4668, 875,4672, 885,4677, 892,4681, 905,4684, 916,4688, 924,4691, 936,4690, 945,4691, 950,4699, 948,4704, 955,4710, 990,4715, 1060,4710, 1070,4640, 1010,4610, 950,4620, 915,4615, 890,4640]]],
      ["UR", "Uri", [[842,4657, 842,4662, 841,4668, 845,4673, 844,4679, 848,4683, 850,4689, 856,4693, 856,4699, 862,4697, 866,4693, 875,4692, 883,4693, 895,4691, 893,4686, 892,4681, 885,4677, 874,4671, 868,4667, 866,4661, 857,4656, 847,4652]]],
      ["TI", "Tessin", [[842,4646, 847,4652, 857,4656, 870,4658, 880,4657, 888,4660, 897,4660, 903,4656, 904,4649, 909,4640, 910,4632, 906,4626, 910,4622, 920,4618, 930,4600, 920,4570, 860,4580, 830,4620]]],
    ];

    // Aus den Umrissen werden einmal die Zellen: welcher Kanton wo liegt, wie
    // weit es bis zur Landesgrenze ist, und wo jeder Kanton seine Mitte hat.
    const X = (l) => (l / 100 - 5.9) * 7.62, Y = (b) => (47.85 - b / 100) * 11.12;
    let karte = null;
    function karteBauen() {
      if (karte) return karte;
      const kanton = new Uint8Array(N).fill(AUSSEN), rand = new Float32Array(N);
      // Zeile um Zeile füllen: wo die Linie den Umriss schneidet, wechselt es.
      const fuelle = (P, wie) => {
        const xs = [], ys = []; for (let i = 0; i < P.length; i += 2) { xs.push(X(P[i])); ys.push(Y(P[i + 1])); }
        for (let r = 0; r < H; r += 1) {
          const y = (r + 0.5) * Z, s = [];
          for (let i = 0, j = xs.length - 1; i < xs.length; j = i, i += 1) if ((ys[i] > y) !== (ys[j] > y)) s.push((xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i]) + xs[i]);
          s.sort((a, b) => a - b);
          for (let i = 0; i + 1 < s.length; i += 2) for (let c = Math.max(0, Math.floor(s[i] / Z + 0.5)); c < B && (c + 0.5) * Z < s[i + 1]; c += 1) wie(r * B + c);
        }
      };
      fuelle(LAND, (i) => { kanton[i] = 0; });
      KANTONE.forEach((q, k) => { for (const P of q[2]) fuelle(P, (i) => { if (kanton[i] !== AUSSEN) kanton[i] = k; }); });
      // Splitter (Lücken zwischen zwei Umrissen) gehen an den Nachbarn.
      const marke = new Uint8Array(N), liste = [];
      for (let i = 0; i < N; i += 1) {
        if (kanton[i] === AUSSEN || marke[i]) continue; const k = kanton[i]; liste.length = 0; liste.push(i); marke[i] = 1;
        for (let n = 0; n < liste.length; n += 1) for (const d of [1, -1, B, -B]) { const j = liste[n] + d; if (kanton[j] === k && !marke[j]) { marke[j] = 1; liste.push(j); } }
        if (liste.length < 26) for (let runde = 0, rest = liste.slice(); rest.length && runde < 30; runde += 1) rest = rest.filter((j) => { for (const d of [1, -1, B, -B]) { const q = kanton[j + d]; if (q !== AUSSEN && q !== k) { kanton[j] = q; return false; } } return true; });
      }
      // Abstand zur Landesgrenze, in Einheiten, geglättet: So gleitet man rund.
      const weit = new Float32Array(N); for (let i = 0; i < N; i += 1) weit[i] = kanton[i] === AUSSEN ? 0 : 999;
      const S2 = Math.sqrt(2);
      for (let i = B + 1; i < N; i += 1) if (weit[i]) weit[i] = Math.min(weit[i], weit[i - 1] + 1, weit[i - B] + 1, weit[i - B - 1] + S2, weit[i - B + 1] + S2);
      for (let i = N - B - 2; i > 0; i -= 1) if (weit[i]) weit[i] = Math.min(weit[i], weit[i + 1] + 1, weit[i + B] + 1, weit[i + B + 1] + S2, weit[i + B - 1] + S2);
      let von = weit; for (let n = 0; n < 2; n += 1) { const zu = n ? rand : new Float32Array(N); for (let i = B + 1; i < N - B - 1; i += 1) zu[i] = (von[i] * 4 + (von[i - 1] + von[i + 1] + von[i - B] + von[i + B]) * 2 + von[i - B - 1] + von[i - B + 1] + von[i + B - 1] + von[i + B + 1]) / 16; von = zu; }
      const groesse = new Array(KANTONE.length).fill(0), mitte = [], nahe = KANTONE.map(() => new Uint8Array(KANTONE.length)); let land = 0;
      for (let i = 0; i < N; i += 1) if (kanton[i] !== AUSSEN) { land += 1; groesse[kanton[i]] += 1; for (const d of [1, B]) { const q = kanton[i + d]; if (q !== AUSSEN && q !== kanton[i]) nahe[q][kanton[i]] = nahe[kanton[i]][q] = 1; } }
      // Die Mitte: die Zelle, die am weitesten von jeder Kantonsgrenze weg ist.
      for (let i = 0; i < N; i += 1) weit[i] = kanton[i] === AUSSEN ? 0 : kanton[i] !== kanton[i + 1] || kanton[i] !== kanton[i - 1] || kanton[i] !== kanton[i + B] || kanton[i] !== kanton[i - B] ? 1 : 999;
      for (let i = B + 1; i < N; i += 1) if (weit[i] > 1) weit[i] = Math.min(weit[i], weit[i - 1] + 1, weit[i - B] + 1, weit[i - B - 1] + S2, weit[i - B + 1] + S2);
      for (let i = N - B - 2; i > 0; i -= 1) if (weit[i] > 1) weit[i] = Math.min(weit[i], weit[i + 1] + 1, weit[i + B] + 1, weit[i + B + 1] + S2, weit[i + B - 1] + S2);
      KANTONE.forEach((q, k) => { let b = 0, w = 0; for (let i = 0; i < N; i += 1) if (kanton[i] === k && weit[i] > w) { w = weit[i]; b = i; } mitte.push({ x: (b % B + 0.5) * Z, y: (Math.floor(b / B) + 0.5) * Z, r: w * Z }); });
      karte = { kanton, rand, groesse, mitte, land, nahe }; return karte;
    }
    const zelle = (x, y) => Math.floor(y / Z) * B + Math.floor(x / Z);
    // Abstand zur Landesgrenze an einer Stelle, zwischen den Zellen gemischt
    function randBei(x, y) {
      const r = karte.rand, u = clamp(x / Z - 0.5, 0, B - 2), v = clamp(y / Z - 0.5, 0, H - 2), c = Math.floor(u), q = Math.floor(v), a = u - c, b = v - q, i = q * B + c;
      return ((r[i] * (1 - a) + r[i + 1] * a) * (1 - b) + (r[i + B] * (1 - a) + r[i + B + 1] * a) * b) * Z;
    }

    // Nah an der Landesgrenze: Zeigt soll hinaus, geht es ihr entlang (auf der
    // Seite, die näher liegt; halb quer bleibt es bei der bisherigen).
    const nach = { soll: 0, seite: 0, x: 0, y: 0 }, E = 0.14;
    function entlang(x, y, soll, seite) {
      nach.soll = soll; nach.seite = 0; if (karte.rand[zelle(x, y)] * Z > K.RAND + 0.4 || randBei(x, y) >= K.RAND + 0.3) return nach;
      const gx = randBei(x + E, y) - randBei(x - E, y), gy = randBei(x, y + E) - randBei(x, y - E), l = laenge(gx, gy); if (l < 0.02) return nach;
      const nx = gx / l, ny = gy / l; if (cosinus(soll) * nx + sinus(soll) * ny >= -0.02) return nach;
      const t = winkel(nx, -ny), d = dreh(soll, t); nach.seite = d < PI / 2 && d > -PI / 2 ? 1 : -1; if (seite && Math.abs(Math.abs(d) - PI / 2) < 0.35) nach.seite = seite;
      nach.soll = nach.seite > 0 ? t : t + PI; return nach;
    }
    // Und wer doch zu nah kommt, wird sanft zurückgeschoben.
    function herein(x, y) {
      nach.x = x; nach.y = y; if (karte.rand[zelle(x, y)] * Z > K.RAND + 0.25) return nach;
      for (let n = 0; n < 2; n += 1) { const r = randBei(nach.x, nach.y); if (r >= K.RAND) break; const gx = randBei(nach.x + E, nach.y) - randBei(nach.x - E, nach.y), gy = randBei(nach.x, nach.y + E) - randBei(nach.x, nach.y - E), l = laenge(gx, gy); if (l < 0.02) break; const k = Math.min(0.12, K.RAND - r); nach.x += gx / l * k; nach.y += gy / l * k; }
      return nach;
    }

    // Wer welche Art hat: mut (jagt), gier (will dein Land), weit (grosse
    // Schlaufen), flink (Tempo). Man merkt es, bevor man es liest.
    const ARTEN = [
      { name: "bauer", mut: 0.55, gier: 0.4, weit: 0.85, flink: 0.96 },
      { name: "jaeger", mut: 1.35, gier: 0.7, weit: 0.8, flink: 1.03 },
      { name: "nimmersatt", mut: 0.5, gier: 0.9, weit: 1.4, flink: 0.98 },
      { name: "flink", mut: 0.9, gier: 0.6, weit: 1, flink: 1.1 },
    ];
    const ERSTE = ["ZH", "GR", "TI", "SG", "VS"], nr = (kuerzel) => KANTONE.findIndex((q) => q[0] === kuerzel);

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { karteBauen(); return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    const neuerMensch = (id) => ({ id, k: -1, da: false, x: 0, y: 0, px: 0, py: 0, w: 0, soll: null, seite: 0, draussen: false, sx: [], sy: [], sz: [], kommt: 0, art: 0, v: 0, box: [B, H, 0, 0], ziele: [], heim: false, wut: false, mut: false, ring: false, hx: 0, hy: 0, land: 0, schlaf: 0 });
    function neuerLauf(W) {
      karteBauen();
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", wer: -1, ereignis: [],
        besitz: new Uint8Array(N), spur: new Uint8Array(N), spurNr: new Uint16Array(N), hilf: new Uint8Array(N), hatte: new Uint8Array(N), stapel: new Int32Array(N),
        // zahl[id][kanton]: wie viele Zellen jemand in einem Kanton hat
        zahl: [], leute: [], stufe: 1, seit: 0, kantone: 0, tod: null, genommen: 0, bonus: 0, raus: 0, ganz: new Uint8Array(KANTONE.length), belohnt: new Uint8Array(KANTONE.length),
        ding: null, dingAb: Math.round(K.DING_AB * HZ), klebt: 0, foehn: 0, hock: 0, ringAb: 0,
      };
      karteAuf(S); return S;
    }
    // Die Karte, wie sie zu Beginn jeder Stufe daliegt: Bern gehört dir, ein
    // paar Kantone den anderen, der Rest wartet.
    function karteAuf(S) {
      const { kanton, mitte } = karte; S.zahl = []; for (let i = 0; i <= K.LEUTE; i += 1) S.zahl.push(new Array(KANTONE.length).fill(0));
      for (let i = 0; i < N; i += 1) { S.besitz[i] = kanton[i] === AUSSEN ? AUSSEN : 0; S.spur[i] = 0; if (kanton[i] !== AUSSEN) S.zahl[0][kanton[i]] += 1; }
      S.leute = [null]; for (let i = 1; i <= K.LEUTE; i += 1) S.leute.push(neuerMensch(i));
      S.ganz.fill(0); S.belohnt.fill(0); for (let i = 0; i < N; i += 1) S.hatte[i] = kanton[i] === 0 ? 1 : 0; S.ding = null; S.klebt = 0; S.foehn = 0; S.hock = 0; S.seit = S.tick;
      einziehen(S, S.leute[1], 0); const p = S.leute[1]; p.x = p.px = mitte[0].x - 0.4; p.y = p.py = mitte[0].y; p.w = -PI / 2 + 0.5; S.ganz[0] = S.belohnt[0] = 1;
      const erste = ERSTE.map(nr).concat(S.stufe > 1 ? ["VD", "LU", "JU"].slice(0, S.stufe).map(nr) : []);
      erste.forEach((k, i) => { const q = S.leute[i + 2]; q.art = i === 0 ? 3 : i === 1 ? 2 : Math.floor(S.z() * 4); einziehen(S, q, k); q.schlaf = Math.round((3 + i * 1.5) / S.stufe * HZ); });
      for (let i = erste.length + 2; i <= K.LEUTE; i += 1) S.leute[i].kommt = Math.round((i - erste.length - 2) * 19 * HZ + 17 * HZ);
    }
    function gib(S, i, id) { const k = karte.kanton[i], alt = S.besitz[i]; if (alt === id) return; S.zahl[alt][k] -= 1; S.zahl[id][k] += 1; if (alt) S.leute[alt].land -= 1; if (id) S.leute[id].land += 1; S.besitz[i] = id; }
    const boxe = (p, i) => { const c = i % B, r = Math.floor(i / B), b = p.box; if (c < b[0]) b[0] = c; if (r < b[1]) b[1] = r; if (c > b[2]) b[2] = c; if (r > b[3]) b[3] = r; };
    // Jemand zieht in einen Kanton ein: Der gehört ihm, ausser was du davon hast.
    function einziehen(S, p, k) {
      const m = karte.mitte[k]; p.k = k; p.da = true; p.x = p.px = m.x; p.y = p.py = m.y; p.w = S.z() * TAU - PI; p.soll = null; p.draussen = false; p.sx.length = p.sy.length = p.sz.length = 0; p.box = [B, H, 0, 0]; p.ziele = []; p.heim = false; p.wut = false; p.mut = false; p.ring = false; p.schlaf = Math.round(0.8 * HZ);
      for (let i = 0; i < N; i += 1) if (karte.kanton[i] === k && (S.besitz[i] !== 1 || p.id === 1)) { gib(S, i, p.id); boxe(p, i); }
      S.ereignis.push({ art: "einzug", wer: p.id, k });
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund, wer = -1) { if (S.aus) return; S.aus = true; S.grund = grund; S.wer = wer; S.ereignis.push({ art: "ende", grund, wer }); }

    // Wie weit der Streit ist: 0 am Anfang, 1 nach gut anderthalb Minuten.
    const streit = (S) => clamp(((S.tick - S.seit) / HZ - 6) / 92 + (S.stufe - 1) * 0.45, 0, 2.2);
    const tempoVon = (S, p) => (p.id === 1 ? K.TEMPO * (S.foehn > 0 ? 1.4 : 1) : S.klebt > 0 ? 0 : K.TEMPO * Math.min(1.12, 0.72 + 0.23 * streit(S)) * ARTEN[p.art].flink);

    function punkteNeu(S) { S.punkte = Math.floor(S.genommen * 250 / karte.land) + S.bonus; }
    // Neues Land zählt ganz (4 Viertel), schon einmal gehabtes nur ein Viertel.
    function zaehle(S, i) { S.genommen += S.hatte[i] ? 1 : 4; S.hatte[i] = 1; }
    function linieWeg(S, p) { for (const i of p.sz) if (S.spur[i] === p.id) S.spur[i] = 0; p.sx.length = p.sy.length = p.sz.length = 0; p.draussen = false; }
    // Jemand ist draussen: Seine Linie reisst, sein Land wird frei.
    function raus(S, p, durch, wie) {
      if (!p.da) return;
      if (p.id === 1) { S.tod = { x: p.x, y: p.y, durch }; ende(S, wie === "schnitt" ? (durch === 1 ? "selbst" : "linie") : "land", durch > 1 ? S.leute[durch].k : -1); return; }
      const wo = { x: p.x, y: p.y }, hatte = p.land; linieWeg(S, p); p.da = false; p.wut = false;
      for (let i = 0; i < N; i += 1) if (S.besitz[i] === p.id) gib(S, i, 0);
      const punkte = durch === 1 ? K.PUNKT_RAUS : 0, D = streit(S); p.kommt = Math.round((7 - 2.6 * Math.min(1.5, D) + S.z() * 2) * HZ);
      if (durch === 1) { S.bonus += punkte; S.raus += 1; punkteNeu(S); }
      S.ereignis.push({ art: "raus", wer: p.id, k: p.k, durch, x: wo.x, y: wo.y, hatte, punkte });
    }

    // Zurück im eigenen Land: Was die Linie einschliesst, gehört jetzt ihm –
    // und was sie vom Rest des Landes abschneidet (ein Zipfel an der Grenze) auch.
    function schliessen(S, p) {
      const id = p.id, { besitz, spur, hilf, stapel } = S, kanton = karte.kanton, neu = [];
      for (const i of p.sz) { if (spur[i] === id) spur[i] = 0; boxe(p, i); }
      if (p.sz.length <= 3) { for (const i of p.sz) if (besitz[i] !== id) neu.push(i); }
      else {
        // 1 = Linie. Von aussen fluten: Was trocken bleibt, ist umschlossen.
        const [x0, y0, x1, y1] = [Math.max(0, p.box[0] - 1), Math.max(0, p.box[1] - 1), Math.min(B - 1, p.box[2] + 1), Math.min(H - 1, p.box[3] + 1)];
        for (let r = y0; r <= y1; r += 1) hilf.fill(0, r * B + x0, r * B + x1 + 1);
        for (const i of p.sz) hilf[i] = 1;
        let n = 0; const rein = (i) => { if (!hilf[i] && besitz[i] !== id) { hilf[i] = 2; stapel[n] = i; n += 1; } };
        for (let c = x0; c <= x1; c += 1) { rein(y0 * B + c); rein(y1 * B + c); } for (let r = y0; r <= y1; r += 1) { rein(r * B + x0); rein(r * B + x1); }
        while (n) { n -= 1; const i = stapel[n], c = i % B, r = (i - c) / B; if (c > x0) rein(i - 1); if (c < x1) rein(i + 1); if (r > y0) rein(i - B); if (r < y1) rein(i + B); }
        for (let r = y0; r <= y1; r += 1) for (let i = r * B + x0; i <= r * B + x1; i += 1) if (hilf[i] !== 2 && besitz[i] !== id && kanton[i] !== AUSSEN) neu.push(i);
        abgeschnitten(S, p, neu);
      }
      let von = 0, plus = 0; const wen = []; for (const i of neu) { const alt = besitz[i]; if (alt === 1) von += 1; if (alt && !wen.includes(alt)) wen.push(alt); gib(S, i, id); boxe(p, i); }
      const sx = p.sx.slice(), sy = p.sy.slice(); p.sx.length = p.sy.length = p.sz.length = 0; p.draussen = false;
      if (id === 1 && neu.length) { const vor = S.punkte; for (const i of neu) zaehle(S, i); punkteNeu(S); plus = S.punkte - vor; if (plus >= 3) S.hock = 0; }
      if (neu.length) S.ereignis.push({ art: "nimm", wer: id, n: neu.length, x: p.x, y: p.y, von, sx, sy, punkte: plus, gross: neu.length / karte.land });
      if (id === 1) kantoneZaehlen(S);
      for (const j of wen) { const q = S.leute[j]; if (q.da && q.land <= 0) raus(S, q, id, "land"); }
    }
    function abgeschnitten(S, p, neu) {
      const { besitz, hilf, stapel } = S, id = p.id, kanton = karte.kanton, grenze = Math.round(karte.land * K.ABSCHNITT), stuecke = []; hilf.fill(0);
      for (const i of p.sz) hilf[i] = 1; for (const i of neu) hilf[i] = 1;
      for (const s of p.sz) for (const d of [1, -1, B, -B]) {
        const a = s + d; if (hilf[a] || besitz[a] === id || kanton[a] === AUSSEN) continue;
        // 2 = klein und gezählt, 3 = gehört zum grossen Rest
        let n = 0, gross = false; const liste = [a]; hilf[a] = 2; stapel[0] = a; n = 1;
        while (n && !gross) { n -= 1; const i = stapel[n]; for (const e of [1, -1, B, -B]) { const j = i + e; if (hilf[j] === 3) { gross = true; break; } if (hilf[j] || besitz[j] === id || kanton[j] === AUSSEN) continue; hilf[j] = 2; stapel[n] = j; n += 1; liste.push(j); if (liste.length > grenze) { gross = true; break; } } }
        if (gross) for (const i of liste) hilf[i] = 3; else stuecke.push(liste);
      }
      // Gibt es keinen grossen Rest mehr, bleibt das grösste Stück stehen.
      let rest = null; for (const s of p.sz) { for (const d of [1, -1, B, -B]) if (hilf[s + d] === 3) rest = false; }
      if (rest === null && stuecke.length > 1) rest = stuecke.reduce((a, b) => (b.length > a.length ? b : a)); else if (rest === null) return;
      for (const l of stuecke) if (l !== rest) for (const i of l) neu.push(i);
    }
    // Hast du fast den ganzen Kanton, ist er deiner: Den Rest gibt es dazu.
    function kantoneZaehlen(S) {
      const { groesse } = karte, p = S.leute[1];
      for (let k = 0; k < KANTONE.length; k += 1) {
        const n = S.zahl[1][k];
        if (S.ganz[k]) { if (n < groesse[k] * 0.6) { S.ganz[k] = 0; S.ereignis.push({ art: "verloren", k }); } continue; }
        if (n < groesse[k] * K.GANZ) continue;
        S.ganz[k] = 1; if (n < groesse[k]) for (let i = 0; i < N; i += 1) if (karte.kanton[i] === k && S.besitz[i] !== 1) { gib(S, i, 1); boxe(p, i); zaehle(S, i); }
        const punkte = S.belohnt[k] ? 0 : K.PUNKT_KANTON; S.belohnt[k] = 1; if (punkte) S.kantone += 1; S.bonus += punkte; punkteNeu(S);
        S.ereignis.push({ art: "kanton", k, punkte });
      }
    }
    const anteil = (S) => S.leute[1].land / karte.land;

    // Wohin es heimgeht: von hier in 20 Richtungen schauen, wo das eigene Land am nächsten ist.
    const STRAHL = []; for (let i = 0; i < 20; i += 1) STRAHL.push([cosinus(i * TAU / 20), sinus(i * TAU / 20)]);
    // Führt der Weg über die eigene Linie, zählt er nur, wenn es keinen anderen gibt.
    function heimweg(S, id, x, y, weit = 26) {
      let best = weit, bx = x, by = y, wertBest = 1e9; const n = S.leute[id].sz.length;
      for (const [c, s] of STRAHL) { let quer = 0; for (let d = 0.2; d < weit && d + quer < wertBest; d += 0.2) { const u = x + c * d, v = y + s * d; if (u < 0 || v < 0 || u >= B * Z || v >= H * Z) break; const i = zelle(u, v); if (S.besitz[i] === id) { wertBest = d + quer; best = d; bx = x + c * (d + 0.5); by = y + s * (d + 0.5); break; } if (S.spur[i] === id && n - S.spurNr[i] > 12) quer = 40; else if (S.besitz[i] === AUSSEN) quer += 0.4; } }
      return { d: best, x: bx, y: by };
    }
    // Der nächste Punkt einer Linie (jeder dritte zählt)
    function naechster(p, x, y, bis = 1e9) {
      let d = bis * bis, n = -1; for (let i = 0; i < p.sx.length; i += 3) { const a = p.sx[i] - x, b = p.sy[i] - y, q = a * a + b * b; if (q < d) { d = q; n = i; } }
      return n < 0 ? null : { d: Math.sqrt(d), n, x: p.sx[n], y: p.sy[n] };
    }

    // ---- Die anderen ----
    // Wer daheim hockt und nichts mehr dazugewinnt, dessen Land wird begehrt.
    const hocken = (S) => 1 + clamp((S.hock / HZ - 8) / 7, 0, 2.5);
    // Eine Schlaufe aussuchen: ein paar Vorschläge, der beste gilt.
    function schlaufe(S, p, wild, D, z) {
      const A = ARTEN[p.art] || ARTEN[0], ich = S.leute[1]; let gut = -1e9, best = null;
      for (let n = 0; n < 9; n += 1) {
        const w = p.w + (z() - 0.5) * TAU * (n < 3 ? 0.5 : 1), c = cosinus(w), s = sinus(w), tief = (1.6 + z() * (1.8 + 2.4 * D)) * A.weit, breit = (1.6 + z() * (1.8 + 2.4 * D)) * A.weit, seite = z() < 0.5 ? -1 : 1;
        let d = 0; while (d < 14) { const u = p.x + c * d, v = p.y + s * d; if (u < 0 || v < 0 || u >= B * Z || v >= H * Z) { d = 99; break; } const i = zelle(u, v); if (S.besitz[i] === AUSSEN) { d = 99; break; } if (S.besitz[i] !== p.id) break; d += 0.4; } if (d >= 14) continue;
        const x1 = p.x + c * (d + tief), y1 = p.y + s * (d + tief), x2 = x1 - s * breit * seite, y2 = y1 + c * breit * seite, x3 = p.x + c * d - s * breit * seite, y3 = p.y + s * d + c * breit * seite; let wert = -d * 0.12;
        for (let a = 0; a < 3; a += 1) for (let b = 0; b < 3; b += 1) { const u = p.x + c * (d + tief * (a + 0.5) / 3) - s * breit * seite * (b + 0.5) / 3, v = p.y + s * (d + tief * (a + 0.5) / 3) + c * breit * seite * (b + 0.5) / 3, i = u > 0 && v > 0 && u < B * Z && v < H * Z ? zelle(u, v) : 0, q = S.besitz[i]; wert += q === AUSSEN ? -0.6 : q === p.id ? -0.3 : q === 1 ? 0.1 + A.gier * (0.25 + 0.6 * D) * hocken(S) : q === 0 ? 0.8 : 0.45; }
        // Am Anfang gehen sie dir aus dem Weg.
        const nah = Math.min(laenge(x1 - ich.x, y1 - ich.y), laenge(x2 - ich.x, y2 - ich.y), laenge((p.x + x1) / 2 - ich.x, (p.y + y1) / 2 - ich.y)); if (nah < 7) wert -= (7 - nah) * Math.max(0.15, 0.55 - 0.3 * Math.max(0, D - 0.8), 0.9 - D * 1.4);
        if (wert > gut) { gut = wert; best = [x1, y1, x2, y2, x3, y3]; }
      }
      return best;
    }
    // Ein Punkt gilt auch als erreicht, wenn er so nah neben einem liegt, dass man nur noch um ihn kreisen würde.
    function angekommen(p, dx, dy) { const d = dx * dx + dy * dy; if (d < 0.8) return true; if (d > 2.6) return false; const a = dreh(winkel(dy, dx), p.w); return a > 1.2 || a < -1.2; }
    // Einkreisen: Wer hockt und nur noch wenig hat, um dessen Rest zieht einer
    // in weitem Bogen sein Band. Kommt er damit heim, ist alles weg – wer
    // hinausgeht und das Band kreuzt, ist ihn los.
    function einkreisen(S, p) {
      const ich = S.leute[1], anteilIch = ich.land / karte.land; if (S.tick < S.ringAb || !(S.hock > (anteilIch < 0.05 ? 4 : anteilIch < 0.1 ? 7 : 13) * HZ && anteilIch < 0.16)) return null;
      S.ringAb = S.tick + Math.round(3 * HZ); let n = 0, mx = 0, my = 0, weit = 0; const b = S.besitz; for (let i = 0; i < N; i += 1) if (b[i] === 1) { n += 1; mx += i % B; my += Math.floor(i / B); } if (!n) return null; mx = (mx / n + 0.5) * Z; my = (my / n + 0.5) * Z;
      for (let i = 0; i < N; i += 1) if (b[i] === 1) { const c = i % B, d = laenge((c + 0.5) * Z - mx, ((i - c) / B + 0.5) * Z - my); if (d > weit) weit = d; }
      const r = Math.max(weit, laenge(ich.x - mx, ich.y - my)) + 1.2; if (r > 7.5 || laenge(p.x - mx, p.y - my) > r + 9) return null;
      const w0 = winkel(p.y - my, p.x - mx), um = S.z() < 0.5 ? -1 : 1, l = []; for (let k = 0; k <= 9; k += 1) { const w = w0 + um * k * TAU / 9, x = clamp(mx + cosinus(w) * r, 0.6, B * Z - 0.6), y = clamp(my + sinus(w) * r, 0.6, H * Z - 0.6); l.push(x, y); }
      S.ringAb = S.tick + Math.round(9 * HZ); return l;
    }
    function denken(S, p, D) {
      const A = ARTEN[p.art], ich = S.leute[1]; p.wut = false;
      // Deine Linie liegt offen: Wer Mut hat, geht darauf los. Je länger sie
      // ist, desto mehr werden es und von desto weiter her kommen sie.
      if (ich.draussen && ich.sz.length > K.NACHSICHT && !p.ring) {
        const lang = Math.max(0, ich.sx.length * 0.12 - 11) * Math.min(1, 0.3 + (S.tick - S.seit) / HZ / 24);
        if (!p.mut) p.mut = S.z() < (0.035 * D + 0.0045 * lang) * A.mut;
        if (p.mut) { const q = naechster(ich, p.x, p.y, 3.6 + 4.6 * D + 0.25 * lang); if (q) { const n = Math.max(0, q.n - 3), x = ich.sx[n], y = ich.sy[n], l = Math.max(0.01, laenge(x - p.x, y - p.y)); p.wut = true; p.hx = x + (x - p.x) / l * 0.8; p.hy = y + (y - p.y) / l * 0.8; p.soll = winkel(p.hy - p.y, p.hx - p.x); p.ziele = []; return; } }
      } else p.mut = false;
      if (!p.draussen) {
        p.heim = false; if (!p.ring) { const l = einkreisen(S, p); if (l) { p.ziele = l; p.ring = true; } } if (!p.ziele.length) p.ring = false; if (!p.ziele.length || !p.ring && S.z() < 0.01) { const l = schlaufe(S, p, true, Math.min(1.3, D), S.z); if (l) p.ziele = l; else { p.soll = p.w + (S.z() - 0.5) * 2; return; } }
      } else {
        // Zu lange draussen, oder jemand ist nah an der eigenen Linie: heim.
        if (p.ring) { if (p.sx.length > 460) p.heim = true; } else if (p.sx.length * 0.12 > 9 + 7 * D) p.heim = true;
        else if (!p.heim) { const q = naechster(p, ich.x, ich.y, 3.2 + 1.4 * Math.min(1, D)); if (q && S.z() < 0.1 + 0.4 * D) p.heim = true; }
        if (!p.ziele.length) p.heim = true;
      }
      if (p.heim) { const h = heimweg(S, p.id, p.x, p.y); if (h.d >= 26) p.soll = p.w; else p.soll = winkel(h.y - p.y, h.x - p.x); return; }
      const dx = p.ziele[0] - p.x, dy = p.ziele[1] - p.y; if (angekommen(p, dx, dy) || randBei(p.ziele[0], p.ziele[1]) < 0.3 && dx * dx + dy * dy < (p.ring ? 20 : 9)) { p.ziele.splice(0, 2); if (!p.ziele.length) return; }
      p.soll = winkel(p.ziele[1] - p.y, p.ziele[0] - p.x);
    }
    // Nicht über die eigene Linie laufen (und nicht aus Versehen über andere):
    // den Bogen bis zur neuen Richtung vorausgehen und schauen, wie weit er frei ist.
    const AUSWEG = [0, 0.45, -0.45, 0.95, -0.95, 1.5, -1.5, 2.2, -2.2, 3];
    function freiBis(S, p, soll, weit, eng) {
      let x = p.x, y = p.y, w = p.w, seite = p.seite; const achtet = p.id > 1 && !p.wut && streit(S) < 0.9, n = p.sz.length;
      for (let d = 0.11; d <= weit; d += 0.11) {
        entlang(x, y, soll, seite); seite = nach.seite; let q = dreh(nach.soll, w); if (q > eng) q = eng; else if (q < -eng) q = -eng; w += q; herein(x + cosinus(w) * 0.11, y + sinus(w) * 0.11); x = nach.x; y = nach.y; const i = zelle(x, y), s = S.spur[i];
        if (s ? s === p.id ? n - S.spurNr[i] > K.NACHSICHT - 5 : s > 1 ? p.id > 1 : achtet : false) return d;
        if (S.besitz[i] === p.id && p.draussen) return weit;
      }
      return weit;
    }
    function ausweichen(S, p, soll, weit) {
      const eng = 0.11 * (p.id === 1 ? K.WENDIG : 5.6) / Math.max(1, p.v || K.TEMPO); let lang = -1, best = soll;
      for (const a of AUSWEG) { const d = freiBis(S, p, soll + a, weit, eng); if (d >= weit) return soll + a; if (d > lang) { lang = d; best = soll + a; } } return best;
    }

    // ---- Bewegung ----
    function gehen(S, p, v, rate) {
      p.px = p.x; p.py = p.y; if (v <= 0) return true;
      let soll = p.soll === null ? p.w : p.soll;
      // An der Landesgrenze: nicht hinaus, sondern ihr entlang.
      entlang(p.x, p.y, soll, p.seite); soll = nach.soll; p.seite = nach.seite;
      let d = dreh(soll, p.w); const m = rate * DT; if (d > m) d = m; else if (d < -m) d = -m; p.w = dreh(p.w + d, 0);
      herein(p.x + cosinus(p.w) * v * DT, p.y + sinus(p.w) * v * DT); let x = nach.x, y = nach.y;
      if (S.besitz[zelle(x, y)] === AUSSEN) { x = p.x; y = p.y; }
      const von = zelle(p.x, p.y), zu = zelle(x, y), yAlt = p.y; p.x = x; p.y = y;
      if (von === zu) { if (p.draussen) punktDazu(p); return true; }
      // Schräg über eine Ecke: die Zelle dazwischen gehört auch zur Linie, sonst hätte sie ein Loch.
      const eck = zelle(x, yAlt); if (eck !== von && eck !== zu && !betreten(S, p, eck)) return false;
      return betreten(S, p, zu);
    }
    function punktDazu(p) { const n = p.sx.length; if (!n || laenge(p.x - p.sx[n - 1], p.y - p.sy[n - 1]) >= 0.12) { p.sx.push(p.x); p.sy.push(p.y); } }
    // Eine neue Zelle betreten: Linien schneiden, die eigene ziehen, heimkommen.
    function betreten(S, p, i) {
      if (S.besitz[i] === AUSSEN) return true;
      const s = S.spur[i];
      if (s === p.id) { if (p.sz.length - S.spurNr[i] > K.NACHSICHT) { raus(S, p, p.id, "schnitt"); return false; } return true; }
      if (s && S.leute[s].sz.length > K.NACHSICHT) { const q = S.leute[s]; S.ereignis.push({ art: "schnitt", wer: s, durch: p.id, x: p.x, y: p.y }); raus(S, q, p.id, "schnitt"); if (S.aus) { S.tod = { x: p.x, y: p.y, durch: p.id }; return false; } }
      if (S.besitz[i] === p.id) { if (p.draussen) schliessen(S, p); return !S.aus; }
      if (!p.draussen) { p.draussen = true; p.sx.length = p.sy.length = p.sz.length = 0; p.sx.push(p.px); p.sy.push(p.py); S.ereignis.push({ art: "hinaus", wer: p.id }); }
      p.sz.push(i); if (!S.spur[i]) { S.spur[i] = p.id; S.spurNr[i] = p.sz.length; } punktDazu(p); return true;
    }

    // Wer draussen ist, kommt wieder: aus einem Kanton, der dir nicht gehört und wo du gerade nicht bist.
    function nachruecken(S, p, D) {
      if (p.kommt > 0) { p.kommt -= 1; if (p.kommt === Math.round(1.7 * HZ)) { const k = platzFuer(S); if (k < 0) p.kommt += Math.round(1.5 * HZ); else { p.k = k; p.art = Math.floor(S.z() * 4); if (D > 0.45 && S.z() < 0.4) p.art = 1; S.ereignis.push({ art: "ruf", wer: p.id, k }); } } if (p.kommt > 0) return; }
      if (p.k < 0 || !gutFuer(S, p.k, p.id)) { p.kommt = Math.round(3 * HZ); return; }
      einziehen(S, p, p.k); if (!p.land) { p.da = false; p.kommt = Math.round(3 * HZ); }
    }
    function gutFuer(S, k, id) {
      const m = karte.mitte[k], ich = S.leute[1]; if (S.zahl[1][k] > karte.groesse[k] * 0.35 || S.besitz[zelle(m.x, m.y)] === 1) return false; if (laenge(ich.x - m.x, ich.y - m.y) < 5) return false;
      if (naechster(ich, m.x, m.y, 4)) return false; for (let i = 2; i <= K.LEUTE; i += 1) { const q = S.leute[i]; if (q.id !== id && (q.da || q.kommt > 0 && q.kommt < 1.7 * HZ) && (q.k === k || S.zahl[i][k] > karte.groesse[k] * 0.5)) return false; } return true;
    }
    function platzFuer(S) { const l = []; for (let k = 1; k < KANTONE.length; k += 1) if (karte.groesse[k] > 100 && gutFuer(S, k, 0)) l.push(k); return l.length ? l[Math.floor(S.z() * l.length)] : -1; }

    // Unterwegs liegt manchmal etwas: ein Fondue (die anderen bleiben kleben)
    // oder der Föhn (du bist schneller).
    function dinge(S) {
      const p = S.leute[1];
      if (S.ding) { const d = S.ding; if (laenge(p.x - d.x, p.y - d.y) < 0.75) { if (d.art === "fondue") S.klebt = Math.round(K.FONDUE * HZ); else S.foehn = Math.round(K.FOEHN * HZ); S.ereignis.push({ art: d.art, x: d.x, y: d.y }); S.ding = null; S.dingAb = S.tick + Math.round(K.DING_ALLE * HZ); } else if (S.tick > d.bis) { S.ding = null; S.dingAb = S.tick + Math.round(5 * HZ); } return; }
      if (S.tick < S.dingAb) return; S.dingAb = S.tick + 30;
      for (let n = 0; n < 8; n += 1) { const w = S.z() * TAU, d = 3.5 + S.z() * 4, x = p.x + cosinus(w) * d, y = p.y + sinus(w) * d; if (x < 0 || y < 0 || x >= B * Z || y >= H * Z || randBei(x, y) < 0.7 || S.besitz[zelle(x, y)] === 1) continue; S.ding = { art: S.z() < 0.5 ? "fondue" : "foehn", x, y, bis: S.tick + Math.round(K.DING_LANG * HZ) }; S.ereignis.push({ art: "ding", x, y }); return; }
    }

    function schritt(S, Hd) {
      if (S.aus) return; S.tick += 1; const D = streit(S), ich = S.leute[1];
      S.hock += 1; if (S.klebt > 0) S.klebt -= 1; if (S.foehn > 0) S.foehn -= 1;
      if (Hd.a > 0 && Hd.a <= K.STUFEN) ich.soll = (Hd.a - 1) * TAU / K.STUFEN;
      ich.v = tempoVon(S, ich); if (!gehen(S, ich, ich.v, K.WENDIG * (S.foehn > 0 ? 1.3 : 1)) || S.aus) return;
      for (let i = 2; i <= K.LEUTE; i += 1) {
        const p = S.leute[i]; if (!p.da) { p.px = p.x; p.py = p.y; nachruecken(S, p, D); continue; }
        if (p.schlaf > 0) { p.schlaf -= 1; p.px = p.x; p.py = p.y; p.v = 0; continue; }
        if ((S.tick + i * 5) % 6 === 0) denken(S, p, D);
        p.v = tempoVon(S, p); if (p.v > 0 && S.tick % 2 === 0) p.soll = ausweichen(S, p, p.soll === null ? p.w : p.soll, 1.9);
        gehen(S, p, p.v, 5.6 + 0.8 * Math.min(1, D)); if (S.aus) return;
      }
      if (ich.land <= 0) { ende(S, "land", -1); return; }
      dinge(S);
      if (S.tick % 30 === 0) kantoneZaehlen(S);
      // Fast alles ist Bern: Die Karte wird neu verteilt, und alle sind wacher.
      if (anteil(S) >= K.ZIEL) { S.stufe += 1; S.bonus += K.PUNKT_LAND; punkteNeu(S); S.ereignis.push({ art: "stufe", stufe: S.stufe, punkte: K.PUNKT_LAND }); karteAuf(S); S.dingAb = S.tick + Math.round(K.DING_ALLE * HZ); }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      const p = S.leute[1]; let s = 7; for (let i = 0; i < N; i += 1) s = Math.imul(s, 31) + S.besitz[i] * 7 + S.spur[i] | 0;
      const l = [S.tick, S.punkte, Math.round(p.x * 1e6), Math.round(p.y * 1e6), p.land, S.stufe, s]; for (let i = 2; i <= K.LEUTE; i += 1) { const q = S.leute[i]; l.push(q.da ? Math.round(q.x * 1e5) + q.land : -1); } return l;
    }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. Er sieht die anderen erst
    // verzug Schritte später, prüft nur alle blick Schritte, ob es eng wird,
    // und hält reserve Sekunden Abstand zur Gefahr (der Neuling überschätzt sich).
    const GUETE = {
      neuling: { plan: 0, wahl: 3, traut: 1.8, verzug: 36, blick: 75, fehler: 0.8, reserve: -0.4, gross: 1.2, wach: 0.5, jagd: 0 },
      geuebt: { plan: 0.2, wahl: 4, traut: 1.25, verzug: 16, blick: 19, fehler: 0.2, reserve: 0.2, gross: 1.1, wach: 0.88, jagd: 0.2 },
      koenner: { plan: 0.6, wahl: 9, traut: 1.05, verzug: 14, blick: 12, fehler: 0.16, reserve: 0.25, gross: 1.1, wach: 0.97, jagd: 0.5 },
      perfekt: { plan: 1, wahl: 14, traut: 0.9, verzug: 1, blick: 6, fehler: 0, reserve: 0.15, gross: 1.1, wach: 1, jagd: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), sicht: [], ziele: [], heim: false, jag: 0, soll: 0, zitter: 0, n: 0, stufe: 1, H: { a: 0, b: 0, c: 0 } }; }
    // Wie lange braucht jemand bis zu deiner Linie? Wer dich schon jagt, zählt doppelt.
    function gefahr(S, P, alt) {
      const ich = S.leute[1]; let t = 99; for (const q of alt) { if (laenge(q.x - ich.x, q.y - ich.y) > 9.5 && !q.wut) continue; const n = naechster(ich, q.x, q.y, 12), k = laenge(q.x - ich.x, q.y - ich.y); const d = Math.min(n ? n.d : 99, k); if (q.v > 0) t = Math.min(t, d / q.v * (q.wut ? 0.9 : P.traut)); } return t;
    }
    // Wie viel von einer Schlaufe man noch nie hatte (in etwa Quadrateinheiten, gedämpft)
    function neuesLand(S, l) {
      let n = 0; const ex = l[0] - l[2] + l[4], ey = l[1] - l[3] + l[5], ux = l[0] - ex, uy = l[1] - ey, vx = l[4] - ex, vy = l[5] - ey;
      for (let a = 0; a < 4; a += 1) for (let b = 0; b < 4; b += 1) { const x = ex + ux * (a + 0.5) / 4 + vx * (b + 0.5) / 4, y = ey + uy * (a + 0.5) / 4 + vy * (b + 0.5) / 4; if (x > 0 && y > 0 && x < B * Z && y < H * Z) { const i = zelle(x, y); if (karte.kanton[i] !== AUSSEN && !S.hatte[i]) n += 1; } }
      return n / 16 * Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)) * 0.35;
    }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const ich = S.leute[1], D = Math.min(1.3, streit(S)); P.n += 1;
      if (P.stufe !== S.stufe) { P.stufe = S.stufe; P.ziele = []; P.heim = false; }
      if (P.n % 3 === 1) { P.sicht.push({ t: S.tick, leute: S.leute.filter((q) => q && q.id > 1 && q.da).map((q) => ({ id: q.id, x: q.x, y: q.y, v: q.v, wut: q.wut, draussen: q.draussen })) }); while (P.sicht.length > 1 && P.sicht[1].t <= S.tick - P.verzug) P.sicht.shift(); }
      const alt = P.sicht[0].leute;
      if (P.n % 20 === 1) P.zitter = (P.z() - 0.5) * 2 * P.fehler;
      if (P.n % 3 !== 1) return P.H;
      // Eine fremde Linie liegt nah: durchschneiden
      if (P.n % 9 === 1 && P.jagd) {
        P.jag = 0; let bd = 2.4 + 2.8 * P.jagd; for (const q of alt) { const p = S.leute[q.id]; if (!q.draussen || !p.draussen || p.sx.length < 9) continue; const n = naechster(p, ich.x, ich.y, bd); if (n && P.z() < 0.4 + 0.6 * P.jagd) { bd = n.d; P.jag = q.id; } }
      }
      const spaet = Math.max(1, Math.round(P.blick / 6)) * 3;
      if (ich.draussen && !P.heim && P.n % spaet === 1 && P.z() < P.wach) {
        const h = heimweg(S, 1, ich.x, ich.y), braucht = h.d / K.TEMPO + 0.1 + 0.15 * Math.abs(dreh(winkel(h.y - ich.y, h.x - ich.x), ich.w)); if (gefahr(S, P, alt) - braucht < P.reserve + 0.25) P.heim = true;
      }
      let soll = null;
      if (P.heim && !ich.draussen) { P.heim = false; P.ziele = []; }
      if (P.heim) { const h = heimweg(S, 1, ich.x, ich.y); soll = winkel(h.y - ich.y, h.x - ich.x); }
      else if (P.jag && S.leute[P.jag].draussen) { const n = naechster(S.leute[P.jag], ich.x, ich.y, 7); if (n) soll = winkel(n.y - ich.y, n.x - ich.x); else P.jag = 0; }
      if (soll === null) {
        if (!P.ziele.length) {
          if (ich.draussen) { P.heim = true; return P.H; }
          let gut = -1e9; const art = 0; const luft = alt.reduce((m, q) => Math.min(m, laenge(q.x - ich.x, q.y - ich.y)), 12), gr = P.gross * 0.8 * (P.plan ? clamp(luft / 6, 0.6, 1 + 0.7 * P.plan) : 1);
          for (let n = 0; n < P.wahl; n += 1) { const q = { x: ich.x, y: ich.y, w: ich.w, id: 1, art }, l = schlaufe(S, q, false, gr, P.z); if (!l) continue; let w = P.z() * 0.6; for (const g of alt) w -= Math.max(0, 5 - laenge(g.x - l[0], g.y - l[1])) * (0.2 + P.wach * 0.5) * (0.6 + D); if (P.plan) w += P.plan * neuesLand(S, l); if (S.ding && P.wach > 0.8) w += Math.max(0, 4 - laenge(S.ding.x - l[0], S.ding.y - l[1])) * 0.5; if (w > gut) { gut = w; P.ziele = l; } }
          if (!P.ziele.length) { P.H.a = 1 + Math.floor(P.z() * K.STUFEN); return P.H; }
        }
        const dx = P.ziele[0] - ich.x, dy = P.ziele[1] - ich.y; if (angekommen(ich, dx, dy) || randBei(P.ziele[0], P.ziele[1]) < 0.3 && dx * dx + dy * dy < 9) { P.ziele = P.ziele.slice(2); if (!P.ziele.length) return P.H; }
        soll = winkel(P.ziele[1] - ich.y, P.ziele[0] - ich.x);
      }
      // Steht gleich hinter der eigenen Grenze jemand, wartet man lieber noch.
      if (!ich.draussen && P.wach > 0.7) { const u = ich.x + cosinus(soll) * 0.8, v = ich.y + sinus(soll) * 0.8, i = u > 0 && v > 0 && u < B * Z && v < H * Z ? zelle(u, v) : 0; if (S.besitz[i] !== 1) for (const q of alt) if (laenge(q.x - u, q.y - v) < 1.2 + 1.6 * P.jagd + 0.8 * D && !(P.jag === q.id)) { soll += dreh(winkel(q.y - ich.y, q.x - ich.x), soll) > 0 ? -1.9 : 1.9; P.ziele = []; break; } }
      soll = ausweichen(S, ich, soll + P.zitter, 3);
      P.H.a = 1 + ((Math.round(soll / TAU * K.STUFEN) % K.STUFEN) + K.STUFEN) % K.STUFEN; return P.H;
    }

    return { K, DT, HZ, GUETE, ARTEN, KANTONE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot, karteBauen, zelle, randBei, streit, anteil, naechster, heimweg, gib, einziehen, raus, nachruecken };
  })();
  // KERN-ENDE

  const host = document.getElementById("kge-stage");
  if (document.body.dataset.page !== "kantoenligeist" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, KANTONE } = kern, KARTE = kern.karteBauen(), { B, H, Z, AUSSEN } = K, N = B * H, BREIT = B * Z, HOCH = H * Z;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("cantonClaim");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kantoenligeist", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit in s; angesparte Schritte (0 bis 1: wie weit zum nächsten)
    ms: 0,                  // Spielzeit in ms (Uhr der Aufzeichnung)
    halt: 0, ruck: 0, blitz: 0, neuling: false,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let kulissen = [], wind = null;
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Der Föhn bläst, solange er trägt; das Band schleift leise, solange du draussen bist.
  function kulissenAn() { kulissenAus(); wind = klang()?.kulisse?.("kantoenligeist.wind", { laut: 0 }) || null; kulissen = [wind].filter(Boolean); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; wind = null; }
  function kulissenTakt(S) { if (!S) return; wind?.laut?.(!S.aus && S.foehn > 0 ? 0.7 : 0); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt (10 km); ox, oy: wo ihr Nullpunkt
  // liegt. basis: s ohne Zoom. oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, basis: 30, ox: 0, oy: 0, oben: 56, quer: false, mx: 0, my: 0 };
  const SICHT = 12.6;
  function buildPlatz() {
    const platz = shell.el("div", "kge-platz"); feld = shell.el("div", "kge-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "kge-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen(); if (lauf()) kameraSetzen(lauf());
  }
  // In der kürzeren Richtung sieht man überall gleich weit: gut 60 km zu jeder Seite.
  function planen() { view.basis = Math.min(view.cssW, view.cssH - view.oben) / SICHT; view.mx = view.cssW / 2; view.my = view.oben + (view.cssH - view.oben) * (view.quer ? 0.5 : 0.47); kamera(); }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];

  // Die Kamera folgt dir, schaut etwas voraus und geht zurück, wenn dein Band
  // lang wird: Du sollst sehen, wo jemand es kreuzen könnte. Am Rand der
  // Schweiz bleibt sie etwas zurück, statt leeren Tisch zu zeigen.
  const kam = { x: 15, y: 11, z: 1 };
  function kamera() { view.s = view.basis * kam.z; view.ox = view.mx - kam.x * view.s; view.oy = view.my - kam.y * view.s; }
  function kameraZiel(S) {
    const p = S.leute[1], hw = view.cssW / 2 / view.basis, hh = (view.cssH - view.oben) / 2 / view.basis; let z = 1, x = p.x + Math.cos(p.w) * 1.1, y = p.y + Math.sin(p.w) * 1.1;
    if (S.aus && S.tod) { const q = S.tod.durch > 1 ? S.leute[S.tod.durch] : p; x = (S.tod.x + (p.x + q.x) / 2) / 2; y = (S.tod.y + (p.y + q.y) / 2) / 2; const dx = Math.max(Math.abs(p.x - x), Math.abs(S.tod.x - x)) + 1.4, dy = Math.max(Math.abs(p.y - y), Math.abs(S.tod.y - y)) + 1.8; return { x, y, z: clamp(Math.min(hw / dx, hh / dy), 0.5, 1.25) }; }
    if (p.draussen) { let dx = 0, dy = 0; for (let i = 0; i < p.sx.length; i += 6) { dx = Math.max(dx, Math.abs(p.sx[i] - x)); dy = Math.max(dy, Math.abs(p.sy[i] - y)); } z = clamp(Math.min(hw / (dx + 1.6), hh / (dy + 1.6)), 0.66, 1); }
    const rx = Math.min(hw / z * 0.7, BREIT / 2), ry = Math.min(hh / z * 0.55, HOCH / 2); return { x: clamp(x, rx, BREIT - rx), y: clamp(y, ry, HOCH - ry), z };
  }
  function kameraSetzen(S) { Object.assign(kam, kameraZiel(S)); kamera(); }
  function kameraTakt(S, dt) { const q = kameraZiel(S), a = 1 - Math.exp(-dt * (S.aus ? 3.2 : 4.2)), b = 1 - Math.exp(-dt * (q.z < kam.z ? 2.2 : 1.1)); kam.x += (q.x - kam.x) * a; kam.y += (q.y - kam.y) * a; kam.z += (q.z - kam.z) * b; kamera(); }

  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Farben: Jeder Kanton hat seine eigene; Rot gehört nur dir.
  const FARBE = { BE: "#d8362c", VD: "#6fa83a", VS: "#9a4fa6", FR: "#474c5e", NE: "#c39a3f", GE: "#e3ac14", JU: "#bb74b3", BL: "#7d8f3b", SO: "#a9713a", BS: "#333842", AG: "#2aa9cd", LU: "#4a62c6", ZG: "#5aaee2", ZH: "#2d74c0", SH: "#cdb011", TG: "#7dbb45", SG: "#35954c", AR: "#7a5c43", AI: "#5d554c", GL: "#a85596", SZ: "#8b5d3d", OW: "#6586ab", NW: "#7a69cd", GR: "#46597c", UR: "#dfb20c", TI: "#149c9c" };
  const FARBEN = KANTONE.map((q) => FARBE[q[0]]);
  const misch = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
  const DUNKEL = FARBEN.map((f) => misch(f, "#1d1420", 0.42)), HELL = FARBEN.map((f) => misch(f, "#ffffff", 0.3));
  const PAPIER = ["#f3ead3", "#eee2c4", "#f6eede", "#e9dfc9"];

  // ---------------------------------------------------------------------------
  // Umrisse: aus Zellen werden runde Formen (in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  // Die Zellen werden etwas verwischt; die Linie läuft da, wo es genau halb ist
  // (Marching Squares), und wird mit Bögen durch die Mitten der Stücke gezogen.
  const dunst = new Float32Array(N), dunst2 = new Float32Array(N), folge = new Int32Array(2 * N), kanten = [];
  const FAELLE = [[], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], []];
  function umriss(ist, c0 = 1, r0 = 1, c1 = B - 2, r1 = H - 2) {
    c0 = Math.max(3, c0 - 3); r0 = Math.max(3, r0 - 3); c1 = Math.min(B - 4, c1 + 3); r1 = Math.min(H - 4, r1 + 3); const pfad = new Path2D(); if (c1 < c0 || r1 < r0) return pfad;
    for (let r = r0 - 3; r <= r1 + 3; r += 1) for (let i = r * B + c0 - 3, e = r * B + c1 + 3; i <= e; i += 1) { dunst2[i] = ist(i) ? 1 : 0; dunst[i] = 0; }
    for (let r = r0 - 2; r <= r1 + 2; r += 1) for (let i = r * B + c0 - 2, e = r * B + c1 + 2; i <= e; i += 1) dunst[i] = (dunst2[i] * 4 + (dunst2[i - 1] + dunst2[i + 1] + dunst2[i - B] + dunst2[i + B]) * 2 + dunst2[i - B - 1] + dunst2[i - B + 1] + dunst2[i + B - 1] + dunst2[i + B + 1]) / 16;
    for (let r = r0 - 1; r <= r1 + 1; r += 1) for (let i = r * B + c0 - 1, e = r * B + c1 + 1; i <= e; i += 1) dunst2[i] = (dunst[i] * 4 + (dunst[i - 1] + dunst[i + 1] + dunst[i - B] + dunst[i + B]) * 2 + dunst[i - B - 1] + dunst[i - B + 1] + dunst[i + B - 1] + dunst[i + B + 1]) / 16;
    const F = dunst2; kanten.length = 0;
    for (let r = r0 - 1; r <= r1; r += 1) for (let c = c0 - 1; c <= c1; c += 1) {
      const i = r * B + c, w = (F[i] > 0.5 ? 1 : 0) + (F[i + 1] > 0.5 ? 2 : 0) + (F[i + B + 1] > 0.5 ? 4 : 0) + (F[i + B] > 0.5 ? 8 : 0); if (!w || w === 15) continue;
      const k = [2 * i, 2 * (i + 1) + 1, 2 * (i + B), 2 * i + 1], l = FAELLE[w]; for (let n = 0; n < l.length; n += 2) { folge[k[l[n]]] = k[l[n + 1]] + 1; kanten.push(k[l[n]]); }
    }
    const ort = (e) => { const i = e >> 1, a = F[i], quer = e & 1, b = F[quer ? i + B : i + 1], t = (0.5 - a) / (b - a), c = i % B, r = (i - c) / B; return quer ? [(c + 0.5) * Z, (r + 0.5 + t) * Z] : [(c + 0.5 + t) * Z, (r + 0.5) * Z]; };
    for (const start of kanten) {
      if (!folge[start]) continue; let e = start, n = 0; const P = [];
      while (folge[e]) { const f = folge[e] - 1; folge[e] = 0; if (n % 2 === 0) P.push(ort(e)); n += 1; e = f; }
      if (P.length < 4) continue; let [ax, ay] = P[P.length - 1]; pfad.moveTo((ax + P[0][0]) / 2, (ay + P[0][1]) / 2);
      for (let q = 0; q < P.length; q += 1) { const [x, y] = P[q], [u, v] = P[(q + 1) % P.length]; pfad.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); } pfad.closePath();
    }
    return pfad;
  }
  let LANDPFAD = null, KANTONPFAD = null;
  function stillePfade() {
    if (LANDPFAD) return; LANDPFAD = umriss((i) => KARTE.kanton[i] !== AUSSEN);
    KANTONPFAD = KANTONE.map((_, k) => umriss((i) => KARTE.kanton[i] === k));
  }

  // ---------------------------------------------------------------------------
  // Die Karte: einmal ganz gemalt, danach nur dort, wo sich etwas ändert
  // ---------------------------------------------------------------------------
  // boden: Papier, Land, Kantone. karte: dazu, wem was gehört.
  let boden = null, karte = null, kg = null, q = 40; const PFAD = new Array(K.LEUTE + 1).fill(null), alt = new Uint8Array(N); let altGilt = null; const WELLEN = [];
  let korn = null;
  function papierkorn() { if (korn) return korn; korn = leinwand(160, 160); const c = korn.getContext("2d"); for (let i = 0; i < 1100; i += 1) { c.fillStyle = Math.random() < 0.5 ? "rgba(90,60,20,.05)" : "rgba(255,255,255,.09)"; const l = 1 + Math.random() * 5; c.save(); c.translate(Math.random() * 160, Math.random() * 160); c.rotate(Math.random() * 3); c.fillRect(0, 0, l, 0.8); c.restore(); } return korn; }
  function vormalen() {
    ueber = null; stillePfade(); q = Math.min(view.basis * view.dpr, 2600 / BREIT); boden = leinwand(BREIT * q, HOCH * q); karte = leinwand(BREIT * q, HOCH * q); kg = karte.getContext("2d");
    const c = boden.getContext("2d"); c.scale(q, q); c.lineJoin = "round";
    // Der Schatten auf dem Tisch, die Kante des dicken Papiers, dann die Fläche
    c.save(); c.translate(0.1, 0.42); c.fillStyle = "rgba(24,38,44,.10)"; for (const w of [0.7, 0.45, 0.22]) { c.lineWidth = w; c.strokeStyle = "rgba(24,38,44,.10)"; c.stroke(LANDPFAD); } c.fill(LANDPFAD); c.restore();
    c.save(); c.translate(0, 0.2); c.fillStyle = "#b39a6c"; c.fill(LANDPFAD); c.restore(); c.save(); c.translate(0, 0.1); c.fillStyle = "#cbb385"; c.fill(LANDPFAD); c.restore();
    c.fillStyle = PAPIER[0]; c.fill(LANDPFAD); KANTONPFAD.forEach((p, k) => { c.fillStyle = PAPIER[k % 4]; c.fill(p); });
    c.save(); c.clip(LANDPFAD); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c.createPattern(papierkorn(), "repeat"); c.fillRect(0, 0, boden.width, boden.height); c.restore();
    altGilt = null; if (lauf()) karteFrisch(lauf());
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  // Ein Stück der Karte neu malen: Papier, dann das Land der Geister als dicke
  // Auflage, zuoberst Kantonsgrenzen und Kürzel.
  function maleKarte(S, x0, y0, x1, y1) {
    const X0 = Math.max(0, Math.floor(x0 * q)), Y0 = Math.max(0, Math.floor(y0 * q)), X1 = Math.min(karte.width, Math.ceil(x1 * q)), Y1 = Math.min(karte.height, Math.ceil(y1 * q)); if (X1 <= X0 || Y1 <= Y0) return;
    const c = kg; c.setTransform(1, 0, 0, 1, 0, 0); c.save(); c.beginPath(); c.rect(X0, Y0, X1 - X0, Y1 - Y0); c.clip(); c.clearRect(X0, Y0, X1 - X0, Y1 - Y0); c.drawImage(boden, X0, Y0, X1 - X0, Y1 - Y0, X0, Y0, X1 - X0, Y1 - Y0);
    c.scale(q, q); c.lineJoin = "round"; const da = []; for (let i = 1; i <= K.LEUTE; i += 1) if (PFAD[i] && S.leute[i].land > 0) da.push(i);
    for (const i of da) { const k = S.leute[i].k; c.save(); c.translate(0, 0.17); c.fillStyle = "rgba(40,24,16,.22)"; c.fill(PFAD[i]); c.restore(); c.save(); c.translate(0, 0.1); c.fillStyle = DUNKEL[k]; c.fill(PFAD[i]); c.restore(); }
    for (const i of da) { const k = S.leute[i].k; c.fillStyle = FARBEN[k]; c.fill(PFAD[i]); c.lineWidth = 0.07; c.strokeStyle = HELL[k]; c.stroke(PFAD[i]); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c.createPattern(papierkorn(), "repeat"); c.setTransform(q, 0, 0, q, 0, 0); for (const i of da) { c.save(); c.clip(PFAD[i]); c.setTransform(1, 0, 0, 1, 0, 0); c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); c.restore(); } c.restore();
    c.setLineDash([0.16, 0.12]); c.lineWidth = 0.045; c.strokeStyle = "rgba(70,48,28,.55)"; for (const p of KANTONPFAD) c.stroke(p); c.setLineDash([]);
    c.textAlign = "center"; c.textBaseline = "middle";
    KANTONE.forEach((w, k) => { const m = KARTE.mitte[k], gr = clamp(m.r * 1.05, 0.52, 1.7); if (m.x + gr * 2 < x0 || m.x - gr * 2 > x1 || m.y + gr < y0 || m.y - gr > y1) return; const wem = S.besitz[Math.floor(m.y / Z) * B + Math.floor(m.x / Z)]; c.font = `800 ${gr}px ${schriftArt()}`; c.fillStyle = wem ? "rgba(255,255,255,.30)" : "rgba(92,66,38,.30)"; c.fillText(w[0], m.x, m.y); });
    c.restore();
  }
  function pfadNeu(S, id) { const p = S.leute[id]; if (!p.land) { PFAD[id] = null; return; } PFAD[id] = umriss((i) => S.besitz[i] === id, p.box[0], p.box[1], p.box[2], p.box[3]); }
  function karteFrisch(S) { if (!karte) return; WELLEN.length = 0; for (let i = 1; i <= K.LEUTE; i += 1) pfadNeu(S, i); alt.set(S.besitz); altGilt = S; maleKarte(S, 0, 0, BREIT, HOCH); uebersicht = 0; }
  // Etwas hat den Besitzer gewechselt: nur diese Ecke neu malen. Das alte Bild
  // bleibt liegen, bis die Welle von (x, y) aus darüber gelaufen ist.
  function karteNach(S, x, y) {
    if (!karte) return; if (altGilt !== S) { karteFrisch(S); return; }
    let c0 = B, r0 = H, c1 = -1, r1 = -1; const wer = new Set(), neu = new Array(K.LEUTE + 1).fill(0), b = S.besitz;
    for (let r = 0, i = 0; r < H; r += 1) for (let c = 0; c < B; c += 1, i += 1) if (b[i] !== alt[i]) { wer.add(b[i]); wer.add(alt[i]); if (b[i] !== AUSSEN) neu[b[i]] += 1; alt[i] = b[i]; if (c < c0) c0 = c; if (c > c1) c1 = c; if (r < r0) r0 = r; if (r > r1) r1 = r; }
    if (c1 < 0) return; for (const id of wer) if (id && id !== AUSSEN) pfadNeu(S, id);
    const x0 = Math.max(0, c0 * Z - 0.5), y0 = Math.max(0, r0 * Z - 0.5), x1 = Math.min(BREIT, (c1 + 1) * Z + 0.5), y1 = Math.min(HOCH, (r1 + 1) * Z + 0.6), [ax, ay] = zuBild(x0, y0), [bx, by] = zuBild(x1, y1);
    if (!state.stumm && !ruhig() && WELLEN.length < 5 && bx > 0 && by > 0 && ax < view.cssW && ay < view.cssH && (c1 - c0) * (r1 - r0) > 60) {
      const X0 = Math.floor(x0 * q), Y0 = Math.floor(y0 * q), w = Math.ceil(x1 * q) - X0, h = Math.ceil(y1 * q) - Y0, c = leinwand(w, h); c.getContext("2d").drawImage(karte, X0, Y0, w, h, 0, 0, w, h);
      WELLEN.push({ c, wem: neu.indexOf(Math.max(...neu)), x0: X0 / q, y0: Y0 / q, w: w / q, h: h / q, x, y, t: 0, r: Math.max(Math.hypot(x - x0, y - y0), Math.hypot(x - x1, y - y0), Math.hypot(x - x0, y - y1), Math.hypot(x - x1, y - y1)), S });
    }
    maleKarte(S, x0, y0, x1, y1);
  }
  function maleWellen() {
    for (const w of WELLEN) {
      const [x, y] = zuBild(w.x, w.y), [ax, ay] = zuBild(w.x0, w.y0), r = weich(w.t / w.dauer) * w.r * view.s, bw = w.w * view.s, bh = w.h * view.s;
      g.save(); g.beginPath(); g.rect(ax, ay, bw, bh); g.clip(); g.save(); g.beginPath(); g.rect(ax - 1, ay - 1, bw + 2, bh + 2); g.arc(x, y, Math.max(0.1, r), 0, TAU, true); g.clip("evenodd"); g.drawImage(w.c, ax, ay, bw, bh); g.restore();
      // Der helle Kamm läuft nur über das Land, das gerade die Farbe wechselt.
      if (!w.wem || !PFAD[w.wem]) { g.restore(); continue; } const m = g.getTransform(); g.translate(view.ox, view.oy); g.scale(view.s, view.s); g.clip(PFAD[w.wem]); g.setTransform(m);
      g.lineWidth = view.s * 0.34; g.strokeStyle = "rgba(255,255,255,.30)"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = view.s * 0.1; g.strokeStyle = "rgba(255,255,255,.65)"; g.stroke(); g.restore();
    }
  }
  const wellenTakt = (dt) => { for (let i = WELLEN.length - 1; i >= 0; i -= 1) { const w = WELLEN[i]; w.dauer ||= clamp(0.2 + w.r * 0.035, 0.25, 0.7); w.t += dt; if (w.t >= w.dauer) WELLEN.splice(i, 1); } };

  // Die Übersicht unten links: die ganze Schweiz, sechsmal in der Sekunde neu
  let uebersicht = 0, ueber = null, ueberBoden = null; const UB = 104;
  function maleUebersicht(S, f) {
    const b = Math.min(UB, view.cssW * 0.3), h = b * HOCH / BREIT, x = 14, y = view.cssH - h - 24, m = b / BREIT;
    if (!ueber || ueber.width !== Math.round(b * view.dpr)) { ueber = leinwand(b * view.dpr, h * view.dpr); ueberBoden = leinwand(ueber.width, ueber.height); const c = ueberBoden.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(boden, 0, 0, ueber.width, ueber.height); uebersicht = 0; }
    if (state.zeit >= uebersicht || uebersicht - state.zeit > 1) { uebersicht = state.zeit + 0.16; const c = ueber.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, ueber.width, ueber.height); c.drawImage(ueberBoden, 0, 0); c.setTransform(ueber.width / BREIT, 0, 0, ueber.height / HOCH, 0, 0); for (let i = 1; i <= K.LEUTE; i += 1) if (PFAD[i] && S.leute[i].land) { c.fillStyle = FARBEN[S.leute[i].k]; c.fill(PFAD[i]); } }
    g.fillStyle = "rgba(38,52,58,.42)"; rund(x - 5, y - 4, b + 10, h + 8, 9); g.fill(); g.drawImage(ueber, x, y, b, h);
    const [wx, wy] = zuWelt(0, view.oben), [ux, uy] = zuWelt(view.cssW, view.cssH); g.save(); rund(x - 5, y - 4, b + 10, h + 8, 9); g.clip(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1; g.strokeRect(x + wx * m, y + wy * m, (ux - wx) * m, (uy - wy) * m); g.restore();
    for (const p of S.leute) if (p && p.da && p.id > 1) { g.beginPath(); g.arc(x + p.x * m, y + p.y * m, p.wut ? 2.6 + Math.sin(state.zeit * 14) : 2, 0, TAU); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(x + p.x * m, y + p.y * m, 1.4, 0, TAU); g.fillStyle = DUNKEL[p.k]; g.fill(); }
    const p = S.leute[1]; if (p.draussen && p.sx.length > 2) { g.beginPath(); for (let i = 0; i < p.sx.length; i += 4) g.lineTo(x + p.sx[i] * m, y + p.sy[i] * m); g.lineTo(x + p.x * m, y + p.y * m); g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.stroke(); g.strokeStyle = FARBEN[0]; g.lineWidth = 1.2; g.stroke(); }
    g.beginPath(); g.arc(x + lerp(p.px, p.x, f) * m, y + lerp(p.py, p.y, f) * m, 3.4, 0, TAU); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(x + p.x * m, y + p.y * m, 2.3, 0, TAU); g.fillStyle = FARBEN[0]; g.fill();
    // Wie viel dir gehört, und wie viele ganze Kantone
    const n = S.ganz.reduce((a, v) => a + v, 0), ty = y - 13; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = `800 19px ${schriftArt()}`; const text = `${Math.round(kern.anteil(S) * 100)} %`; g.lineWidth = 4; g.lineJoin = "round"; g.strokeStyle = "rgba(38,52,58,.6)"; g.strokeText(text, x, ty); g.fillStyle = "#fff"; g.fillText(text, x, ty);
    const w = g.measureText(text).width; g.font = `700 12px ${schriftArt()}`; const t2 = n === 1 ? "1 Kanton" : `${n} Kantone`; g.lineWidth = 3; g.strokeText(t2, x + w + 7, ty); g.fillText(t2, x + w + 7, ty);
    if (meldung.t < 2.2) { g.globalAlpha = clamp(Math.min(meldung.t * 6, (2.2 - meldung.t) * 3), 0, 1); g.font = `700 13px ${schriftArt()}`; g.lineWidth = 3.4; g.strokeText(meldung.text, x, ty - 22); g.fillStyle = meldung.farbe; g.fillText(meldung.text, x, ty - 22); g.globalAlpha = 1; }
  }
  const meldung = { text: "", farbe: "#fff", t: 9 }; const melde = (text, farbe = "#fff") => { if (!state.stumm) { meldung.text = text; meldung.farbe = farbe; meldung.t = 0; } };
  function rund(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------------------------------------------------------------------------
  // Die Kantönligeister
  // ---------------------------------------------------------------------------
  // Jeder Kanton hat seinen Geist: dasselbe Leintuch, dazu, was man bei ihm
  // trägt. (x, y) ist sein Platz am Boden, u die Bildpunkte je Einheit.
  const TRACHT = { BE: "baer", VD: "beret", VS: "stroh", FR: "kaeppi", NE: "beret", GE: "beret", JU: "beret", BL: "melone", SO: "melone", BS: "melone", AG: "stroh", LU: "helm", ZG: "melone", ZH: "krawatte", SH: "stroh", TG: "stroh", SG: "kaeppi", AR: "kaeppi", AI: "kaeppi", GL: "kaeppi", SZ: "helm", OW: "helm", NW: "helm", GR: "steinbock", UR: "stier", TI: "brille" };
  const TRACHTEN = {
    baer(u, w) { g.fillStyle = "#6b4226"; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.25 * u, -0.9 * u, 0.12 * u, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(-0.37 * u, -0.62 * u); g.bezierCurveTo(-0.36 * u, -1.06 * u, 0.36 * u, -1.06 * u, 0.37 * u, -0.62 * u); g.quadraticCurveTo(0, -0.84 * u, -0.37 * u, -0.62 * u); g.fill(); g.fillStyle = "#c99a6b"; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.25 * u, -0.9 * u, 0.055 * u, 0, TAU); g.fill(); } },
    beret(u, w, f) { g.fillStyle = f; g.beginPath(); g.ellipse(0.05 * u, -0.9 * u, 0.36 * u, 0.13 * u, -0.16, 0, TAU); g.fill(); g.fillRect(0.02 * u, -1.09 * u, 0.045 * u, 0.1 * u); },
    stroh(u) { g.fillStyle = "#d8b45e"; g.beginPath(); g.ellipse(0, -0.82 * u, 0.5 * u, 0.12 * u, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, -0.93 * u, 0.25 * u, 0.15 * u, 0, 0, TAU); g.fill(); g.strokeStyle = "#8c3b2a"; g.lineWidth = 0.05 * u; g.beginPath(); g.ellipse(0, -0.87 * u, 0.25 * u, 0.06 * u, 0, 0, Math.PI); g.stroke(); },
    kaeppi(u, w, f) { g.fillStyle = "#2a2530"; g.beginPath(); g.ellipse(0, -0.84 * u, 0.27 * u, 0.17 * u, 0, Math.PI, TAU); g.fill(); g.strokeStyle = f; g.lineWidth = 0.06 * u; g.beginPath(); g.ellipse(0, -0.84 * u, 0.27 * u, 0.05 * u, 0, 0, Math.PI); g.stroke(); },
    melone(u) { g.fillStyle = "#2c2830"; g.beginPath(); g.ellipse(0, -0.85 * u, 0.36 * u, 0.075 * u, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, -0.87 * u, 0.22 * u, 0.22 * u, 0, Math.PI, TAU); g.fill(); g.strokeStyle = "#7c7484"; g.lineWidth = 0.04 * u; g.beginPath(); g.ellipse(0, -0.88 * u, 0.22 * u, 0.04 * u, 0, 0, Math.PI); g.stroke(); },
    helm(u) { g.fillStyle = "#b9c0c6"; g.beginPath(); g.ellipse(0, -0.82 * u, 0.42 * u, 0.1 * u, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-0.27 * u, -0.83 * u); g.quadraticCurveTo(-0.2 * u, -1.16 * u, 0, -1.16 * u); g.quadraticCurveTo(0.2 * u, -1.16 * u, 0.27 * u, -0.83 * u); g.fill(); g.strokeStyle = "#7e878e"; g.lineWidth = 0.035 * u; g.beginPath(); g.moveTo(0, -1.15 * u); g.lineTo(0, -0.76 * u); g.stroke(); },
    krawatte(u) { g.fillStyle = "#23405f"; g.beginPath(); g.moveTo(-0.06 * u, -0.33 * u); g.lineTo(0.06 * u, -0.33 * u); g.lineTo(0.03 * u, -0.27 * u); g.lineTo(0.08 * u, -0.06 * u); g.lineTo(0, 0.01 * u); g.lineTo(-0.08 * u, -0.06 * u); g.lineTo(-0.03 * u, -0.27 * u); g.closePath(); g.fill(); g.strokeStyle = "#3b3030"; g.lineWidth = 0.05 * u; g.beginPath(); g.moveTo(-0.2 * u, -0.85 * u); g.quadraticCurveTo(0.02 * u, -1 * u, 0.24 * u, -0.8 * u); g.stroke(); },
    brille() { /* sitzt auf den Augen, siehe maleGeist */ },
    steinbock(u) { g.strokeStyle = "#6d5b46"; g.lineCap = "round"; for (const s of [-1, 1]) { g.lineWidth = 0.1 * u; g.beginPath(); g.moveTo(s * 0.13 * u, -0.86 * u); g.quadraticCurveTo(s * 0.2 * u, -1.25 * u, s * 0.5 * u, -1.12 * u); g.stroke(); g.lineWidth = 0.03 * u; g.strokeStyle = "#a08a6c"; for (let i = 0; i < 3; i += 1) { g.beginPath(); g.moveTo(s * (0.13 + i * 0.05) * u, (-1 - i * 0.06) * u); g.lineTo(s * (0.22 + i * 0.06) * u, (-0.97 - i * 0.07) * u); g.stroke(); } g.strokeStyle = "#6d5b46"; } g.lineCap = "butt"; },
    stier(u) { g.fillStyle = "#e9dcc0"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.17 * u, -0.82 * u); g.quadraticCurveTo(s * 0.5 * u, -0.8 * u, s * 0.45 * u, -1.14 * u); g.quadraticCurveTo(s * 0.36 * u, -0.95 * u, s * 0.14 * u, -0.94 * u); g.closePath(); g.fill(); } g.strokeStyle = "#caa41a"; g.lineWidth = 0.045 * u; g.beginPath(); g.arc(0, -0.3 * u, 0.07 * u, 0, TAU); g.stroke(); },
  };
  // o: k (Kanton), w (Blickrichtung), t (Zeit), wut, klebt, schlaf, wind,
  // platt (0…1: es ist aus, die Luft geht raus)
  function maleGeist(x, y, u, o) {
    const farbe = FARBEN[o.k], dunkel = DUNKEL[o.k], ich = o.k === 0, c = Math.cos(o.w), s = Math.sin(o.w), platt = o.platt || 0, seite = c >= 0 ? -1 : 1, ph = o.k * 1.7;
    g.save(); g.translate(x, y); g.fillStyle = "rgba(24,20,30,.28)"; g.beginPath(); g.ellipse(0, 0.06 * u, (0.38 + 0.12 * platt) * u, 0.14 * u, 0, 0, TAU); g.fill();
    const wipp = o.schlaf ? Math.sin(o.t * 2.2 + ph) * 0.02 : Math.sin(o.t * 9 + ph) * 0.035; g.translate(0, (-0.09 + wipp * (1 - platt)) * u); g.lineJoin = "round";
    // Die Fahne: weht nach hinten, das Kürzel darauf
    g.save(); g.translate(seite * 0.36 * u, -0.16 * u); g.rotate(seite * (0.16 + 0.9 * platt) + (o.wut ? seite * 0.25 : 0)); g.strokeStyle = "#5c4430"; g.lineWidth = 0.055 * u; g.beginPath(); g.moveTo(0, 0.16 * u); g.lineTo(0, -1.02 * u); g.stroke(); g.fillStyle = "#e2c15a"; g.beginPath(); g.arc(0, -1.05 * u, 0.05 * u, 0, TAU); g.fill();
    const fl = 0.66 * u, fh = 0.44 * u, wz = (n) => Math.sin(o.t * 8 + ph - n * 2.4) * 0.045 * u * n * (o.schlaf ? 0.4 : 1); g.beginPath(); g.moveTo(0, -1 * u); for (let i = 1; i <= 4; i += 1) g.lineTo(seite * fl * i / 4, -1 * u + wz(i / 4)); for (let i = 4; i >= 0; i -= 1) g.lineTo(seite * fl * i / 4, -1 * u + fh + wz(i / 4)); g.closePath(); g.fillStyle = farbe; g.fill(); g.lineWidth = Math.max(1, 0.035 * u); g.strokeStyle = "rgba(255,255,255,.85)"; g.stroke();
    if (u > 17) { g.fillStyle = "#fff"; g.font = `800 ${0.31 * u}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(KANTONE[o.k][0], seite * fl * 0.52, -1 * u + fh * 0.54 + wz(0.5)); } g.restore();
    // Das Leintuch: neigt sich in die Richtung, der Saum schwingt
    g.rotate(c * (o.wut ? 0.26 : 0.13) * (1 - platt)); g.scale(1 + 0.35 * platt, 1 - 0.72 * platt); const saum = (n) => Math.sin(o.t * 11 + n * 2 + ph) * 0.035 * u;
    const tuch = new Path2D(); tuch.moveTo(-0.37 * u, -0.02 * u); tuch.bezierCurveTo(-0.42 * u, -0.6 * u, -0.32 * u, -0.95 * u, 0, -0.95 * u); tuch.bezierCurveTo(0.32 * u, -0.95 * u, 0.42 * u, -0.6 * u, 0.37 * u, -0.02 * u);
    for (let i = 0; i < 3; i += 1) { const a = 0.37 - i * 0.2467, b = a - 0.2467; tuch.quadraticCurveTo((a + b) / 2 * u, (0.13 * u) + saum(i), b * u, -0.02 * u + (i < 2 ? saum(i + 4) * 0.5 : 0)); } tuch.closePath();
    g.fillStyle = ich ? "#ffffff" : misch("#ffffff", farbe, 0.1); g.fill(tuch); g.save(); g.clip(tuch); g.fillStyle = misch("#dfe3ee", farbe, ich ? 0.12 : 0.35); g.globalAlpha = 0.75; g.beginPath(); g.ellipse(seite * 0.42 * u, -0.25 * u, 0.24 * u, 0.7 * u, 0, 0, TAU); g.fill(); g.restore(); g.globalAlpha = 1; g.lineWidth = Math.max(1.2, 0.045 * u); g.strokeStyle = ich ? "#7d211c" : dunkel; g.stroke(tuch);
    // Gesicht
    const ex = c * 0.1 * u, ey = (-0.55 + s * 0.06) * u, brille = TRACHT[KANTONE[o.k][0]] === "brille";
    if (brille && !o.schlaf) { g.fillStyle = "#20202a"; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(ex + d * 0.13 * u, ey, 0.12 * u, 0.09 * u, 0, 0, TAU); g.fill(); } g.fillRect(ex - 0.06 * u, ey - 0.05 * u, 0.12 * u, 0.035 * u); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(ex + 0.08 * u, ey - 0.05 * u, 0.06 * u, 0.03 * u); }
    else for (const d of [-1, 1]) {
      if (o.schlaf || platt > 0.4) { g.strokeStyle = "#241c28"; g.lineWidth = 0.05 * u; g.beginPath(); if (platt > 0.4) { const r = 0.06 * u, mx = ex + d * 0.13 * u; g.moveTo(mx - r, ey - r); g.lineTo(mx + r, ey + r); g.moveTo(mx + r, ey - r); g.lineTo(mx - r, ey + r); } else g.arc(ex + d * 0.13 * u, ey, 0.065 * u, 0.2, Math.PI - 0.2); g.stroke(); continue; }
      const gross = o.schreck ? 1.45 : 1; g.fillStyle = "#241c28"; g.beginPath(); g.ellipse(ex + d * 0.13 * u, ey, 0.068 * u * gross, 0.1 * u * gross, 0, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(ex + d * 0.13 * u + c * 0.025 * u - 0.01 * u, ey - 0.035 * u, 0.026 * u * gross, 0, TAU); g.fill();
      if (o.wut) { g.strokeStyle = "#241c28"; g.lineWidth = 0.055 * u; g.beginPath(); g.moveTo(ex + d * 0.23 * u, ey - 0.2 * u); g.lineTo(ex + d * 0.05 * u, ey - 0.1 * u); g.stroke(); }
    }
    g.strokeStyle = "#241c28"; g.lineWidth = 0.045 * u; g.beginPath(); const my = ey + 0.2 * u; if (o.schreck) { g.fillStyle = "#241c28"; g.ellipse(ex, my + 0.02 * u, 0.06 * u, 0.085 * u, 0, 0, TAU); g.fill(); } else if (o.klebt) { g.fillStyle = "#241c28"; g.arc(ex, my - 0.02 * u, 0.08 * u, 0, Math.PI); g.fill(); g.fillStyle = "#f0b93a"; g.fillRect(ex - 0.02 * u, my + 0.03 * u, 0.045 * u, 0.2 * u); } else if (o.wut) { g.moveTo(ex - 0.08 * u, my + 0.02 * u); g.lineTo(ex - 0.03 * u, my - 0.03 * u); g.lineTo(ex + 0.03 * u, my + 0.02 * u); g.lineTo(ex + 0.08 * u, my - 0.03 * u); g.stroke(); } else { g.arc(ex, my - 0.05 * u, 0.07 * u, 0.35, Math.PI - 0.35); g.stroke(); }
    TRACHTEN[TRACHT[KANTONE[o.k][0]]](u, o.w, farbe); g.restore();
    if (o.schlaf) { g.fillStyle = "rgba(60,46,40,.75)"; g.textAlign = "center"; g.textBaseline = "middle"; for (let i = 0; i < 2; i += 1) { const t = (o.t * 0.5 + i * 0.5 + ph) % 1; g.globalAlpha = Math.sin(t * Math.PI); g.font = `800 ${(0.24 + t * 0.16) * u}px ${schriftArt()}`; g.fillText("z", x + (0.35 + t * 0.3) * u, y - (0.9 + t * 0.7) * u); } g.globalAlpha = 1; }
  }
  // Das Caquelon, aus dem alle essen wollen
  function maleFondue(x, y, u, t) {
    g.save(); g.translate(x, y); g.fillStyle = "rgba(24,20,30,.25)"; g.beginPath(); g.ellipse(0, 0.12 * u, 0.42 * u, 0.13 * u, 0, 0, TAU); g.fill();
    g.fillStyle = "#4b4450"; g.fillRect(-0.24 * u, -0.04 * u, 0.48 * u, 0.13 * u); g.fillStyle = "#ffb52e"; g.beginPath(); g.ellipse(0, -0.02 * u, 0.07 * u, (0.1 + Math.sin(t * 17) * 0.02) * u, 0, 0, TAU); g.fill();
    g.strokeStyle = "#8f3a22"; g.lineWidth = 0.1 * u; g.lineCap = "round"; g.beginPath(); g.moveTo(0.3 * u, -0.26 * u); g.lineTo(0.56 * u, -0.34 * u); g.stroke(); g.lineCap = "butt"; g.fillStyle = "#a8472a"; g.beginPath(); g.moveTo(-0.37 * u, -0.36 * u); g.quadraticCurveTo(-0.36 * u, -0.06 * u, -0.16 * u, -0.06 * u); g.lineTo(0.16 * u, -0.06 * u); g.quadraticCurveTo(0.36 * u, -0.06 * u, 0.37 * u, -0.36 * u); g.closePath(); g.fill();
    g.fillStyle = "#f3c14b"; g.beginPath(); g.ellipse(0, -0.37 * u, 0.36 * u, 0.12 * u, 0, 0, TAU); g.fill(); g.strokeStyle = "#7c3019"; g.lineWidth = 0.05 * u; g.stroke(); g.fillStyle = "#fbe08d"; for (let i = 0; i < 3; i += 1) { const b = (t * 0.9 + i * 0.37) % 1; g.globalAlpha = 1 - b; g.beginPath(); g.arc((-0.16 + i * 0.16) * u, -0.38 * u, 0.05 * u * (0.5 + b), 0, TAU); g.fill(); } g.globalAlpha = 1;
    g.strokeStyle = "#6b4a30"; g.lineWidth = 0.04 * u; g.beginPath(); g.moveTo(-0.08 * u, -0.4 * u); g.lineTo(-0.34 * u, -0.86 * u); g.stroke(); g.fillStyle = "#c2352b"; g.beginPath(); g.arc(-0.35 * u, -0.88 * u, 0.05 * u, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 0.05 * u; for (const d of [-0.1, 0.12]) { g.beginPath(); for (let i = 0; i < 6; i += 1) g.lineTo((d + Math.sin(t * 3 + i * 0.9 + d * 20) * 0.05) * u, (-0.52 - i * 0.09) * u); g.stroke(); } g.restore();
  }
  // Der Föhn: ein Wirbel, der ein Blatt mitnimmt
  function maleFoehn(x, y, u, t) {
    g.save(); g.translate(x, y); g.fillStyle = "rgba(24,20,30,.2)"; g.beginPath(); g.ellipse(0, 0.12 * u, 0.3 * u, 0.1 * u, 0, 0, TAU); g.fill(); g.lineCap = "round";
    for (let i = 0; i < 5; i += 1) { const r = (0.14 + i * 0.085) * u, yy = (0.05 - i * 0.2) * u, w = t * 7 + i * 0.9; g.lineWidth = 0.17 * u; g.strokeStyle = "#3f86a6"; g.beginPath(); g.ellipse(0, yy, r, r * 0.34, 0, w, w + 4.6); g.stroke(); g.lineWidth = 0.1 * u; g.strokeStyle = "#e9fbff"; g.beginPath(); g.ellipse(0, yy, r, r * 0.34, 0, w + 0.05, w + 4.5); g.stroke(); }
    g.lineCap = "butt"; const w = t * 5; g.translate(Math.cos(w) * 0.5 * u, (-0.45 + Math.sin(w) * 0.16) * u); g.rotate(w * 1.4); g.fillStyle = "#d98a2b"; g.beginPath(); g.ellipse(0, 0, 0.13 * u, 0.06 * u, 0, 0, TAU); g.fill(); g.restore();
  }
  // Eine Fahne steckt in jedem Kanton, der ganz dir gehört.
  function maleFahne(x, y, u, t, k) {
    const auf = clamp((state.zeit - (GESTECKT[k] ?? -9)) * 4, 0, 1); g.save(); g.translate(x, y + 0.1 * u - (1 - weich(auf)) * 1.4 * u); g.fillStyle = "rgba(24,20,30,.25)"; g.beginPath(); g.ellipse(0.05 * u, 0, 0.16 * u, 0.06 * u, 0, 0, TAU); g.fill(); g.strokeStyle = "#4c3828"; g.lineWidth = 0.06 * u; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.95 * u); g.stroke();
    g.beginPath(); g.moveTo(0, -0.95 * u); for (let i = 1; i <= 4; i += 1) g.lineTo(i * 0.14 * u, -0.95 * u + Math.sin(t * 6 + k - i) * 0.02 * i * u); for (let i = 4; i >= 0; i -= 1) g.lineTo(i * 0.14 * u, -0.6 * u + Math.sin(t * 6 + k - i) * 0.02 * i * u); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 0.05 * u; g.strokeStyle = "#8e1f18"; g.stroke(); g.fillStyle = FARBEN[0]; g.beginPath(); g.arc(0.29 * u, -0.775 * u + Math.sin(t * 6 + k - 2) * 0.04 * u, 0.1 * u, 0, TAU); g.fill(); g.restore();
  }

  // ---------------------------------------------------------------------------
  // Das Band
  // ---------------------------------------------------------------------------
  // von, bis: welcher Teil (Punkte); dx, dy: verschoben (wenn es reisst)
  function bandPfad(p, kopf, von, bis, dx = 0, dy = 0) {
    const s = view.s, ox = view.ox + dx, oy = view.oy + dy, sx = p.sx, sy = p.sy; g.beginPath(); g.moveTo(ox + sx[von] * s, oy + sy[von] * s);
    for (let i = von + 2; i < bis; i += 2) { const j = Math.min(bis - 1, i + 2); g.quadraticCurveTo(ox + sx[i] * s, oy + sy[i] * s, ox + (sx[i] + sx[j]) / 2 * s, oy + (sy[i] + sy[j]) / 2 * s); } if (kopf) g.lineTo(ox + kopf[0] * s, oy + kopf[1] * s);
  }
  function bandMalen(k, reif) {
    const u = view.s; g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = 0.22 * reif; g.strokeStyle = "#1c1420"; g.lineWidth = 0.42 * u; g.translate(0, 0.09 * u); g.stroke(); g.translate(0, -0.09 * u); g.globalAlpha = reif;
    g.strokeStyle = "#fffaf0"; g.lineWidth = 0.38 * u; g.stroke(); g.strokeStyle = FARBEN[k]; g.lineWidth = 0.26 * u; g.stroke(); g.strokeStyle = HELL[k]; g.lineWidth = 0.05 * u; g.setLineDash([0.16 * u, 0.2 * u]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.lineCap = "butt";
  }
  function maleBand(p, f) {
    if (!p.draussen || p.sx.length < 2) return; const kopf = [lerp(p.px, p.x, f), lerp(p.py, p.y, f)]; bandPfad(p, kopf, 0, p.sx.length); bandMalen(p.k, p.sz.length > K.NACHSICHT ? 1 : 0.55);
  }
  // Durchschnitten: zwei lose Enden, die auseinanderfahren
  function maleRiss(S, t) {
    const p = S.leute[1], n = p.sx.length; if (n < 2) return; let c = 0, d = 1e9; for (let i = 0; i < n; i += 1) { const e = (p.sx[i] - S.tod.x) ** 2 + (p.sy[i] - S.tod.y) ** 2; if (e < d && !(S.grund === "selbst" && i > n - 14)) { d = e; c = i; } }
    const weg = weich(t * 2.4), luecke = Math.round(1 + weg * 5), wo = (i) => Math.max(0, Math.min(n - 1, i)); g.save();
    if (c - luecke > 1) { bandPfad(p, null, 0, wo(c - luecke) + 1); bandMalen(0, 1); } if (c + luecke < n - 2) { bandPfad(p, [p.x, p.y], wo(c + luecke), n); bandMalen(0, 1); }
    // Die Enden rollen sich ein.
    for (const [i, r] of [[c - luecke, -1], [c + luecke, 1]]) if (i > 1 && i < n - 2) { const [x, y] = zuBild(p.sx[wo(i)], p.sy[wo(i)]), w = Math.atan2(p.sy[wo(i - r * 3)] - p.sy[wo(i)], p.sx[wo(i - r * 3)] - p.sx[wo(i)]); g.beginPath(); for (let a = 0; a < 9; a += 1) { const ra = (0.3 - a * 0.028) * view.s * weg, wi = w + Math.PI / 2 * r - a * 0.75 * r; g.lineTo(x + Math.cos(wi) * ra - Math.cos(w + Math.PI / 2 * r) * 0.3 * view.s * weg, y + Math.sin(wi) * ra - Math.sin(w + Math.PI / 2 * r) * 0.3 * view.s * weg); } bandMalen(0, weg); }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), Array.isArray(farbe) ? farbe[i % farbe.length] : farbe, { ...o, w: Math.random() * 6, wd: zufallig(-9, 9) }); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7, lang = 0.9) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, lang, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  // Geister, denen gerade die Luft ausgeht
  const TOTE = [], GESTECKT = {};
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > ZAHLEN[i].lang) ZAHLEN.splice(i, 1); }
    for (let i = TOTE.length - 1; i >= 0; i -= 1) { TOTE[i].t += dt; if (TOTE[i].t > 1.1) TOTE.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4); meldung.t += dt; wellenTakt(dt);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const z of ZAHLEN) { const [x0, y0] = zuBild(z.x, z.y - weich(z.t * 1.6) * 0.9), k = z.t < 0.12 ? 0.6 + z.t * 3.4 : 1, gr = z.gr * view.basis * k; g.globalAlpha = clamp((z.lang - z.t) * 4, 0, 1); g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; const b = g.measureText(z.text).width / 2 + 8, x = clamp(x0, b, Math.max(b, view.cssW - b)), y = clamp(y0, view.oben + 20, view.cssH - 20); g.lineWidth = Math.max(3, gr * 0.2); g.strokeStyle = "rgba(30,18,16,.8)"; g.strokeText(z.text, x, y); g.fillStyle = z.farbe; g.fillText(z.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return; if (altGilt !== S) karteFrisch(S);
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1);
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#9db7b4"; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    maleWelt(S, f); maleTeile(); maleZahlen(); if (state.phase !== "bereit") maleUebersicht(S, f);
  }
  // Der Tisch ringsum: Kartennetz und die Nachbarn, damit man weiss, wo oben ist
  const NACHBARN = [["FRANKREICH", 1.2, 6.2, -0.95], ["DEUTSCHLAND", 23.5, -1.7, 0], ["ÖSTERREICH", 33.2, 4.2, 0.5], ["ITALIEN", 24.2, 21.2, 0], ["ITALIEN", 13.2, 22.9, -0.12], ["FRANKREICH", 3.1, 19.4, 0.25], ["FRANKREICH", 7.5, 0.3, -0.35]];
  function maleTisch() {
    const u = view.s, [x0, y0] = zuWelt(0, 0), [x1, y1] = zuWelt(view.cssW, view.cssH); g.strokeStyle = "rgba(255,255,255,.17)"; g.lineWidth = 1; g.beginPath(); for (let x = Math.ceil(x0 / 5) * 5; x < x1; x += 5) { const a = view.ox + x * u; g.moveTo(a, 0); g.lineTo(a, view.cssH); } for (let y = Math.ceil(y0 / 5) * 5; y < y1; y += 5) { const b = view.oy + y * u; g.moveTo(0, b); g.lineTo(view.cssW, b); } g.stroke();
    g.fillStyle = "rgba(255,255,255,.34)"; g.textAlign = "center"; g.textBaseline = "middle"; for (const [t, x, y, w] of NACHBARN) { const [a, b] = zuBild(x, y); if (a < -260 || a > view.cssW + 260 || b < -60 || b > view.cssH + 60) continue; g.save(); g.translate(a, b); g.rotate(w); g.font = `700 ${0.62 * u}px ${schriftArt()}`; if ("letterSpacing" in g) g.letterSpacing = `${0.22 * u}px`; g.fillText(t, 0, 0); g.restore(); }
    // Massstab und Windrose, wie es sich gehört
    const [mx, my] = zuBild(27.2, 21.9); if (mx < view.cssW + 200 && my < view.cssH + 60 && mx > -300) { g.fillStyle = "rgba(255,255,255,.55)"; for (let i = 0; i < 5; i += 1) if (i % 2 === 0) g.fillRect(mx + i * u, my, u, 0.14 * u); g.strokeStyle = "rgba(255,255,255,.55)"; g.strokeRect(mx, my, 5 * u, 0.14 * u); g.font = `600 ${0.42 * u}px ${schriftArt()}`; g.textAlign = "left"; g.fillText("50 km", mx + 5.25 * u, my + 0.08 * u); }
  }
  // Das sichtbare Stück der fertigen Karte auflegen. Ohne Zoom liegen ihre
  // Bildpunkte genau auf denen der Fläche: Dann ist es eine reine Kopie.
  function maleLand() {
    const d = view.dpr, m = view.s * d / q, eins = Math.abs(m - 1) < 0.002, k = eins ? 1 : m, t = g.getTransform(), ox = Math.round(view.ox * d + (eins ? t.e : 0)), oy = Math.round(view.oy * d + (eins ? t.f : 0));
    const x0 = Math.max(0, Math.floor(-ox / k)), y0 = Math.max(0, Math.floor(-oy / k)), x1 = Math.min(karte.width, Math.ceil((canvas.width - ox) / k)), y1 = Math.min(karte.height, Math.ceil((canvas.height - oy) / k)); if (x1 <= x0 || y1 <= y0) return;
    g.save(); g.setTransform(1, 0, 0, 1, eins ? 0 : t.e, eins ? 0 : t.f); g.imageSmoothingEnabled = !eins; g.imageSmoothingQuality = "low"; g.drawImage(karte, x0, y0, x1 - x0, y1 - y0, ox + x0 * k, oy + y0 * k, (x1 - x0) * k, (y1 - y0) * k); g.restore();
  }
  function maleWelt(S, f) {
    const u = view.s, t = state.zeit; maleTisch(); maleLand();
    maleWellen();
    // Ein Geist rückt nach: Sein Kanton pocht, bevor er da ist.
    for (const p of S.leute) if (p && !p.da && p.k >= 0 && p.kommt > 0 && p.kommt < 1.7 * kern.HZ) { const w = 0.5 + 0.5 * Math.sin(t * 11); g.save(); g.translate(view.ox, view.oy); g.scale(u, u); g.globalAlpha = 0.16 + 0.2 * w; g.fillStyle = FARBEN[p.k]; g.fill(KANTONPFAD[p.k]); g.globalAlpha = 0.9; g.lineWidth = 0.1 + 0.05 * w; g.strokeStyle = FARBEN[p.k]; g.stroke(KANTONPFAD[p.k]); g.restore(); g.globalAlpha = 1; }
    for (let k = 1; k < KANTONE.length; k += 1) if (S.ganz[k]) { const m = KARTE.mitte[k], [x, y] = zuBild(m.x, m.y); if (x > -u && y > -u && x < view.cssW + u && y < view.cssH + 2 * u) maleFahne(x, y - 0.1 * u, u, t, k); }
    if (S.ding) { const [x, y] = zuBild(S.ding.x, S.ding.y), auf = S.ding.bis - S.tick < 120 ? 0.75 + 0.25 * Math.sin(t * 16) : 1; g.globalAlpha = auf; (S.ding.art === "fondue" ? maleFondue : maleFoehn)(x, y, u * 1.15, t); g.globalAlpha = 1; }
    const ich = S.leute[1], tot = S.aus ? state.zeit - state.endet : 0, zerrissen = S.aus && (S.grund === "linie" || S.grund === "selbst");
    for (const p of S.leute) if (p && p.da && p.id > 1) maleBand(p, f); if (zerrissen) maleRiss(S, tot); else maleBand(ich, f);
    // Wer weiter unten steht, steht davor; am Ende steht der eigene Geist zuvorderst.
    const vorn = (p) => p.y + (S.aus && p.id === 1 ? 99 : 0), reihe = S.leute.filter((p) => p && p.da).sort((p, r) => vorn(p) - vorn(r));
    for (const p of reihe) {
      const [x, y] = zuBild(lerp(p.px, p.x, f), lerp(p.py, p.y, f)), ist = p.id === 1; if (!ist && (x < -2 * u || y < -u || x > view.cssW + 2 * u || y > view.cssH + 2.4 * u)) continue;
      if (ist && S.foehn > 0 && !S.aus) windStriche(x, y, u, p.w, t);
      const gr = ist ? 1.22 : 1.08; maleGeist(x, y + 0.2 * u, u * gr, { k: p.k, w: p.w, t: S.aus && !ist ? state.endet : t, wut: p.wut && !S.aus, klebt: !ist && S.klebt > 0, schlaf: !ist && p.schlaf > 45, schreck: ist && S.aus && tot < 0.75, platt: ist && S.aus ? weich((tot - 0.7) * 1.9) : 0 });
      if (!ist && S.klebt > 0) maleFondue(x + 0.7 * u, y + 0.3 * u, u * 0.62, t + p.id);
      if (p.wut && !S.aus) { const w = t * 9 + p.id; g.fillStyle = "#c9281f"; g.strokeStyle = "#fff"; g.lineWidth = 0.09 * u; g.font = `900 ${0.62 * u}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; const yy = y - (1.32 + Math.abs(Math.sin(w)) * 0.12) * u; g.strokeText("!", x + 0.12 * u, yy); g.fillText("!", x + 0.12 * u, yy); }
    }
    for (const p of TOTE) { const [x, y] = zuBild(p.x + Math.sin(p.t * 9) * 0.25 * (1 - p.t), p.y); g.globalAlpha = clamp((1.1 - p.t) * 3, 0, 1); maleGeist(x, y + 0.2 * u, u * 1.05, { k: p.k, w: p.w + p.t * 9 * (p.t < 0.6 ? 1 : 0), t, schreck: p.t < 0.3, platt: weich((p.t - 0.25) * 2) }); g.globalAlpha = 1; }
    if (zerrissen) maleSchnitt(S, tot); if (!S.aus && state.phase !== "bereit") maleRand(S);
  }
  function windStriche(x, y, u, w, t) { g.save(); g.translate(x, y - 0.3 * u); g.rotate(w); g.strokeStyle = "rgba(235,250,255,.8)"; g.lineWidth = 0.07 * u; g.lineCap = "round"; for (let i = 0; i < 6; i += 1) { const l = (t * 3.4 + i * 0.39) % 1, yy = (((i * 37) % 11) / 11 - 0.5) * 1.5 * u; g.globalAlpha = 1 - l; g.beginPath(); g.moveTo((-0.5 - l * 1.7) * u, yy); g.lineTo((-1.1 - l * 1.9) * u, yy); g.stroke(); } g.restore(); g.globalAlpha = 1; }
  // Wo es passiert ist: ein Sternriss, der stehen bleibt
  function maleSchnitt(S, t) { const [x, y] = zuBild(S.tod.x, S.tod.y), u = view.s, r = (0.35 + 0.65 * weich(t * 5)) * u; g.save(); g.translate(x, y); g.beginPath(); for (let i = 0; i < 16; i += 1) { const w = i / 16 * TAU + 0.2, l = r * (i % 2 ? 0.42 : i % 4 ? 0.8 : 1); g.lineTo(Math.cos(w) * l, Math.sin(w) * l); } g.closePath(); g.globalAlpha = clamp(1.25 - t * 1.6, 0, 1); g.fillStyle = "#fff6d8"; g.strokeStyle = "#c9281f"; g.lineWidth = 0.08 * u; g.fill(); g.stroke(); g.restore(); g.globalAlpha = 1; }
  // Wer dich jagt und noch nicht im Bild ist, zeigt sich am Rand mit seiner Farbe.
  function maleRand(S) {
    for (const p of S.leute) { if (!p || !p.da || !p.wut) continue; const [x, y] = zuBild(p.x, p.y), m = 22, o = view.oben + m; if (x > 0 && x < view.cssW && y > view.oben && y < view.cssH) continue; const cx = clamp(x, m, view.cssW - m), cy = clamp(y, o, view.cssH - m), w = Math.atan2(y - cy, x - cx), r = 13 + Math.sin(state.zeit * 13);
      g.save(); g.translate(cx, cy); g.rotate(w); g.beginPath(); g.moveTo(r + 8, 0); g.lineTo(r - 4, -8); g.lineTo(r - 4, 8); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.rotate(-w); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.beginPath(); g.arc(0, 0, r - 2.5, 0, TAU); g.fillStyle = FARBEN[p.k]; g.fill(); g.fillStyle = "#fff"; g.font = `800 11px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(KANTONE[p.k][0], 0, 0.5); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const imBild = (x, y, rand = 1) => { const [a, b] = zuBild(x, y), r = rand * view.s; return a > -r && b > -r && a < view.cssW + r && b < view.cssH + r; };
  let jagdVor = 0;
  function ereignisse(S) {
    const jagd = S.leute.reduce((n, p) => n + (p && p.wut ? 1 : 0), 0); if (jagd > jagdVor) ton("kantoenligeist.wut", { hoehe: zufallig(0.9, 1.08) }, 1400); jagdVor = jagd;
    if (!S.ereignis.length) return; let wo = null, neu = false;
    for (const e of S.ereignis) {
      if (e.art === "nimm") {
        wo = e.wer === 1 || !wo ? e : wo;
        if (e.wer === 1 && e.n > 12) { const g1 = clamp(e.gross * 26, 0, 1); ton("kantoenligeist.nimm", { hoehe: 1.25 - 0.5 * g1, laut: 0.55 + 0.45 * g1 }, 90); if (e.punkte > 1) zahl(`+${e.punkte}`, e.x, e.y - 1.3, "#fff", 0.55 + 0.6 * g1); zittern(g1 > 0.4 ? 26 : 10); if (g1 > 0.5) ruck(0.35 + 0.3 * g1); for (let i = 0; i < 10 + 26 * g1; i += 1) { const n = Math.floor(Math.random() * e.sx.length); teil(e.sx[n], e.sy[n], zufallig(-1, 1), zufallig(-2.4, -0.6), zufallig(0.4, 0.9), zufallig(0.05, 0.11), i % 3 ? FARBEN[0] : "#fff", { fall: 5, eckig: true, w: Math.random() * 6, wd: zufallig(-9, 9) }); } }
      } else if (e.art === "raus") {
        if (!wo) wo = e; TOTE.push({ x: e.x, y: e.y, k: e.k, w: 0, t: 0 }); if (TOTE.length > 5) TOTE.shift(); if (imBild(e.x, e.y)) { funken(e.x, e.y - 0.4, 18, 3.4, [FARBEN[e.k], "#fff", HELL[e.k]], { eckig: true, r: 0.09, leben: 0.8 }); }
        if (e.durch === 1) { ton("kantoenligeist.raus", {}, 120); zahl(`${KANTONE[e.k][1]} raus +${e.punkte}`, e.x, e.y - 1.2, "#ffe39a", 0.72, 1.3); ruck(0.5); zittern([20, 30, 30]); } else if (imBild(e.x, e.y, 0)) ton("kantoenligeist.raus", { laut: 0.35 }, 400);
      } else if (e.art === "einzug") { if (!neu && !wo) wo = { x: KARTE.mitte[e.k].x, y: KARTE.mitte[e.k].y }; }
      else if (e.art === "ruf") { melde(`${KANTONE[e.k][1]} rückt aus`, HELL[e.k]); ton("kantoenligeist.ruf", {}, 700); }
      else if (e.art === "kanton") { GESTECKT[e.k] = state.zeit; const m = KARTE.mitte[e.k]; if (!wo) wo = m; zahl(e.punkte ? `${KANTONE[e.k][1]} +${e.punkte}` : KANTONE[e.k][1], m.x, m.y - 1.1, "#ffe39a", 0.8, 1.5); ton("kantoenligeist.kanton", {}, 200); zittern([14, 40, 24]); funken(m.x, m.y - 0.6, 16, 2.6, ["#ffe39a", "#fff", FARBEN[0]], { eckig: true, r: 0.08, leben: 0.9, fall: 3 }); }
      else if (e.art === "hinaus" && e.wer === 1) ton("kantoenligeist.hinaus", {}, 260);
      else if (e.art === "fondue") { zahl("Fondue! Alle kleben fest", e.x, e.y - 0.8, "#ffd76a", 0.66, 1.6); ton("kantoenligeist.fondue"); funken(e.x, e.y - 0.4, 16, 2.4, ["#f3c14b", "#fbe08d"], { r: 0.1, fall: 4 }); }
      else if (e.art === "foehn") { zahl("Föhn! Du bist schneller", e.x, e.y - 0.8, "#dff6ff", 0.66, 1.6); ton("kantoenligeist.foehn"); funken(e.x, e.y - 0.4, 14, 3, ["#e9fbff", "#d98a2b"], { r: 0.08 }); }
      else if (e.art === "stufe") { neu = true; const p = S.leute[1]; zahl(`Die Schweiz ist bernisch! +${e.punkte}`, p.x, p.y - 2.4, "#ffe39a", 0.78, 2.6); ton("kantoenligeist.stufe"); ruck(0.7); zittern([40, 40, 60]); funken(p.x, p.y, 50, 6, ["#ffe39a", "#fff", FARBEN[0]], { eckig: true, r: 0.12, leben: 1.4 }); melde("Neue Karte, wachere Geister"); }
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0; if (state.stumm) return; if (neu) { karteFrisch(S); kameraSetzen(S); } else if (wo) karteNach(S, wo.x, wo.y);
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, land: 1.7 }, ENDE_SONST = 2.1;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    if (e.grund !== "zeit") { ruck(0.9); if (S.tod) funken(S.tod.x, S.tod.y, 24, 3.6, [FARBEN[0], "#fff", HELL[0]], { eckig: true, r: 0.09, leben: 0.9, fall: 3 }); ton(e.grund === "land" ? "kantoenligeist.land" : "kantoenligeist.ende"); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Finger oder Maus, irgendwo aufs Bild: Wo er aufsetzt, ist der Anker, und
  // vom Anker zum Finger zeigt die Richtung. Zieht er weiter weg als ANKER,
  // kommt der Anker nach – so malt man die Kurven einfach mit. Loslassen heisst
  // geradeaus. Pfeile und WASD gehen auch, zwei zugleich schräg.
  const ANKER = 24, TOT = 7, finger = { id: null, x: 0, y: 0, ax: 0, ay: 0, zieht: false }, tasten = { links: false, rechts: false, hoch: false, runter: false };
  const allesLos = () => { finger.id = null; finger.zieht = false; tasten.links = tasten.rechts = tasten.hoch = tasten.runter = false; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y) { finger.id = id; finger.x = finger.ax = x; finger.y = finger.ay = y; finger.zieht = false; }
  function fingerZug(id, x, y) {
    if (finger.id !== id) return; finger.x = x; finger.y = y; const dx = x - finger.ax, dy = y - finger.ay, l = Math.hypot(dx, dy); if (l > TOT) finger.zieht = true;
    if (l > ANKER) { finger.ax = x - dx / l * ANKER; finger.ay = y - dy / l * ANKER; }
  }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; finger.zieht = false; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => fingerZug(event.pointerId, ...ortIm(event)));
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const TASTEN = { ArrowLeft: "links", ArrowRight: "rechts", ArrowUp: "hoch", ArrowDown: "runter", KeyA: "links", KeyD: "rechts", KeyW: "hoch", KeyS: "runter" };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const wohin = TASTEN[event.code];
    if (!wohin && event.code !== "Space" && event.code !== "Enter") return; if (wohin) event.preventDefault(); if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
    if (wohin && state.phase === "spiel" && !state.endet) tasten[wohin] = true;
  });
  document.addEventListener("keyup", (event) => { const wohin = TASTEN[event.code]; if (wohin) tasten[wohin] = false; });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung. a: Richtung in 64 Stufen
  // (0: weiter wie bisher). Eine Stufe wechselt erst, wenn es deutlich ist.
  const hand = { a: 0, b: 0, c: 0 };
  function handLesen(Hd) {
    const tx = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0), ty = (tasten.runter ? 1 : 0) - (tasten.hoch ? 1 : 0); let dx = tx, dy = ty;
    if (!tx && !ty) { if (finger.id === null || !finger.zieht) { Hd.a = 0; return; } dx = finger.x - finger.ax; dy = finger.y - finger.ay; if (Math.hypot(dx, dy) < TOT * 0.6) return; }
    const n = Math.atan2(dy, dx) / TAU * K.STUFEN, ist = Hd.a - 1; let d = n - ist; d -= K.STUFEN * Math.round(d / K.STUFEN); if (Hd.a && Math.abs(d) < 0.8) return; Hd.a = 1 + ((Math.round(n) % K.STUFEN) + K.STUFEN) % K.STUFEN;
  }
  const probe = { a: 0, b: 0, c: 0 };
  // Aufgezeichnet wird am Ende der zwei Schritte: c mal 2, dazu 1, wenn hier Schluss war.
  function meldeHand(aus) { probe.a = hand.a; probe.b = hand.b; probe.c = hand.c * 2 + (aus ? 1 : 0); gegner?.takt(state.punkte, probe); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * 1000 / K.TAKT_MS, 14);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1;
      if (S.tick % K.EIN === 0) { if (state.autopilot) { const H = kern.pilot(S, state.autopilot); hand.a = H.a; hand.b = H.b; hand.c = H.c; } else handLesen(hand); }
      kern.schritt(S, hand); nachSchritt(S);
      if (S.aus || S.tick % K.EIN === 0) { state.ms = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(S.aus); }
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst wenn ihm schon drei Kantone gehören.
  const DEMO_SAATEN = [20, 21, 10], DEMO_S = 35, demoDa = (S) => S.kantone >= 3 && S.punkte > 300;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "koenner", saat }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = TOTE.length = 0; meldung.t = 9; jagdVor = 0; if (S && view.cssW) { S.ereignis.length = 0; karteFrisch(S); kameraSetzen(S); } }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    teileTakt(dt); if (!state.demo) kulissenTakt(state.S); if (view.cssW && !state.stumm && lauf()) kameraTakt(lauf(), dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Der Lauf entsteht Schritt für Schritt neu: aus der Saat und der Hand, die in der Aufzeichnung steht.
  function zuschauSchritt(auf) {
    const S = state.S, i = S.tick % K.EIN, P = K.EIN * K.TAKT_MS;
    if (i === 0) { const o = auf.ort(Math.min((S.tick / K.EIN + 1) * P, auf.dauer)); if (o) { hand.a = Math.round(Number(o.a) || 0); hand.b = Math.round(Number(o.b) || 0); const c = Math.round(Number(o.c) || 0); hand.c = Math.floor(c / 2); hand.aus = c % 2 === 1; } }
    kern.schritt(S, hand);
    // Damals war hier Schluss, auch wenn es hier noch weiterginge (eine sehr lange Aufzeichnung ist dünner, oder die Zeit war um).
    if (!S.aus && i === K.EIN - 1 && hand.aus) kern.ende(S, "zeit");
    nachSchritt(S);
  }
  function zuschauenTakt() {
    const auf = zuschauer?.lauf; if (!auf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), auf.dauer) / K.TAKT_MS, ziel = Math.floor(t + 1e-6);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(auf); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt(auf);
    state.rest = clamp(t - ziel, 0, 1); if (zuschauer.weiter() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    hand.a = hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt kge-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh Schlaufen ins Umland: Was dein Band umschliesst, gehört dir. Kreuzt es jemand, ist es aus.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", linie: "Dein Band wurde durchschnitten", selbst: "Über das eigene Band gestolpert", land: "Kein Fleck Bern mehr übrig" };
  const grundText = (S) => (S.grund === "linie" && S.wer >= 0 ? `${KANTONE[S.wer][1]} hat dein Band durchschnitten` : GRUND[S.grund] || "");
  // Wie die Zahl zustande kam, Zeile um Zeile
  function kasse(S) { const n = S.kantone, r = S.raus, s = S.stufe - 1, land = S.punkte - S.bonus; return S.bonus ? [{ was: "Land geholt", punkte: land }, n ? { was: n === 1 ? "1 ganzer Kanton" : `${n} ganze Kantone`, punkte: n * K.PUNKT_KANTON } : null, r ? { was: r === 1 ? "1 Geist hinausgeworfen" : `${r} Geister hinausgeworfen`, punkte: r * K.PUNKT_RAUS } : null, s ? { was: s === 1 ? "Die Schweiz war bernisch" : `${s} Mal die Schweiz`, punkte: s * K.PUNKT_LAND } : null].filter(Boolean) : null; }
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel") {
      if (!state.S.aus) { kern.ende(state.S, "zeit"); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; state.ms = Math.ceil(state.S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(true); }
      // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss stockte.
      state.ms = Math.max(state.ms, (state.dauer + endeDauer(state.grund)) * 1000); meldeHand(true);
    }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: kasse(S),
      detail: [grundText(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Kantönligeist", area: "geschwindigkeit", accent: "#D7342B", accentDark: "#4a1418", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "cantonClaim", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "cantonClaim", host, art: "tempo", fassung: "h1", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: wer in den ersten Sekunden wohin läuft – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = [], nichts = { a: 0, b: 0, c: 0 }; for (let i = 0; i < 360 && !S.aus; i += 1) { kern.schritt(S, nichts); S.ereignis.length = 0; if (i % 60 === 59) l.push(S.leute.slice(2, 7).map((p) => `${KANTONE[p.k][0]}${p.art}:${p.x.toFixed(2)}/${p.y.toFixed(2)}`).join(" ")); } const z = kern.wuerfel(state.S.W.saat); for (let i = l.length; i < n; i += 1) l.push(z().toFixed(4)); return l.join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKantoenligeist = {
    K, kern, state, view, kam, tasten, hand, handLesen, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, umriss, karteFrisch, maleGeist, kasse, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
