import { kernBauen, saatZahl } from "./laden.mjs";
const kern = kernBauen(), K = kern.K;
for (const [n, muster] of Object.entries({ "tipp 100": [["r", 3], ["", 20]], "halten 200": [["r", 6], ["", 20]], "hin/her 200": [["r", 6], ["l", 6], ["", 20]], "her/hin 100/250": [["l", 3], ["r", 8], ["", 20]], "wechsel 170": [["r", 5], ["l", 5], ["r", 5], ["l", 5], ["r", 5], ["l", 5]], "ecke": [["r", 5], ["u", 5], ["", 20]], "halten 700": [["r", 21], ["", 15]] }))
  for (const W of [5, 9]) {
    const S = kern.neuerLauf({ liste: [], reicheBis() {} }); let spitze = 0, schnell = 0, x0 = S.x, y0 = S.y; const V = [];
    for (const [r, k] of muster) for (let i = 0; i < k; i += 1) {
      const d = { r: [1, 0], l: [-1, 0], u: [0, 1], "": [0, 0] }[r];
      kern.schritt(S, kern.eingabe(r ? S.x + d[0] * W : S.zx, r ? S.y + d[1] * W : S.zy)); if (!r && i === 0) kern.schritt(S, kern.eingabe(S.x, S.y));
      const v = kern.tempo(S); spitze = Math.max(spitze, v); if (v >= K.SCHNELL) schnell += 1; V.push(Math.round(v));
    }
    console.log(n.padEnd(18), "Schritt", W, "Spitze", spitze.toFixed(0), "schnell ms", schnell * 33, "Weg", (S.x - x0).toFixed(0), (S.y - y0).toFixed(0), V.slice(0, 22).join(" "));
  }
