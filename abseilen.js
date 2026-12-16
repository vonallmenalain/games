/*
 * abseilen.js – Abseilen (bis zum 16.12.2026 «Seilschaft», unter
 * /seilschaft, und damals ging es hinauf).
 * ---------------------------------------------------------------------------
 * Ein Granitpfeiler im ersten Morgenlicht. Oben auf dem Gipfel steht das
 * Kreuz, tief unten liegt das Wolkenmeer, hinten glühen die Gipfel. Zwei
 * Bergsteiger hängen am selben Seil und steigen die Wand hinunter: Der eine
 * ist am Haken eingeklinkt (der Anker), der andere schwingt am gespannten
 * Seil um ihn herum – im Kreis, gleichmässig, rundherum.
 *
 * Ein Tipp: Der Schwingende klinkt sich am Haken ein, an dem er gerade ist,
 * und der andere lässt los und schwingt nun um ihn – in derselben Richtung
 * weiter. Ist kein Haken in Greifweite, hält niemand mehr: Sturz. Der nächste
 * Haken (er leuchtet) sitzt immer genau eine Seillänge vom Anker entfernt,
 * immer tiefer, und das helle Stück der Kreisbahn ist die Greifweite.
 *
 * Ein Haken hält nur eine Weile – er bröckelt, der Ring um ihn wird kürzer.
 * Anfangs reicht er für gut zwei Umläufe: Wer einen Durchgang verpasst, darf
 * den nächsten nehmen. Später reicht er nur noch für einen. Und es wird
 * schneller: Die Umläufe werden kürzer (UMLAUF), die Greifweite kleiner
 * (FENSTER), und die nächsten Haken liegen mal fast gleich nebenan, mal
 * fast eine ganze Runde weiter.
 *
 * Was dazukommt, kommt einzeln und zuerst für sich, danach im festen Takt
 * oder sichtbar voraus:
 *
 *   Edelweiss   jeder achte Anker (ab dem sechsten) ist ein solider Haken:
 *               Er hält eine Runde länger. Hinter dem nächsten Haken blüht
 *               ein Edelweiss auf der Kreisbahn – wer den Haken einmal
 *               vorbeiziehen lässt, pflückt es (+10) und greift in der
 *               zweiten Runde. Das ist die einzige Wahl im Spiel: sicher
 *               weiter oder eine Runde riskieren.
 *   Felsnase    ab dem zehnten Haken ragt manchmal Fels knapp hinter dem
 *               Haken in die Bahn: Wer zu spät ist, schlägt an. Sie kürzt
 *               die Greifweite hinten – und nimmt die zweite Runde.
 *   Rost        ab dem 13. Haken ist mancher alt und rostig: Er hält nur,
 *               wer ihn genau trifft (kleinere Greifweite), und als Anker
 *               bröckelt er sofort – der nächste kommt gleich danach.
 *   Umlenkung   ab dem 18. Haken jeder achte (18, 26, 34 …): ein Haken mit
 *               Pfeil. Wer dort einklinkt, schwingt danach andersherum.
 *
 * Gezählt werden die Meter, die der tiefste Anker unter dem ersten Haken
 * liegt, dazu 10 je Edelweiss.
 *
 * Die Wand (die Haken, die Felsnasen, wo es Rost gibt) kommt aus dem Zufall
 * (zufall.js; im Turnier für alle dieselbe). Gerechnet wird in festen
 * Schritten (TAKT); ein Tipp gilt zu seiner Zeit, nicht erst im nächsten
 * Bild. Die Gegner (geist.js) seilen sich als Seilschaft aus Licht mit ab
 * (a: der Winkel des Schwingenden, b: die Höhe des Ankers, c: Lage, Anker-Nummer und
 * Ort quer), und die besten Läufe lassen sich anschauen (?zuschauen=): mit
 * derselben Saat dieselbe Wand.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "abseilen") return;

  const host = document.querySelector("#ssf-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Wand – wo die Haken sitzen, welche rosten, wo Fels
  // in die Bahn ragt. Wolken, Staub und Dohlen nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("ropeTeam") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Wand und die Seilschaft, ohne Bild und ohne Ton.
  function kernBauen() {
    const TAU = Math.PI * 2;
    const K = {
      TAKT: 1 / 240,
      L: 4.5,               // die Seillänge (m): so weit liegt der nächste Haken
      KOERPER: 0.4,         // so breit ist der Schwingende (Fels, Edelweiss)
      FELS_R: 0.45,         // so weit ragt eine Felsnase
      U0: 2.8,              // so lange dauert ein Umlauf am Anfang (s) …
      UMIN: 1.42,           // … und so kurz würde er zuletzt …
      U_K: 20,              // … und so schnell geht es dorthin (Haken)
      F0: 0.215,            // die halbe Greifweite am Anfang (s) …
      FMIN: 0.096,          // … zuletzt …
      F_K: 5.5,             // … und wie schnell
      EXTRA0: 1.8,          // so viele Runden hält ein Haken anfangs über den ersten Durchgang hinaus …
      EXTRAMIN: 0.35,       // … und zuletzt …
      EXTRA_K: 18,          // … und wie schnell das weniger wird
      SANFT: 4,             // so viele Anker zu Beginn: nur Haken, fast gerade hinunter
      ALLE: 8,              // Edelweiss, Pendel, Umlenkung und Doppelhaken kommen jeden achten Haken …
      EDEL_REST: 6,         // … das Edelweiss am 6., 14., 22. Anker …
      PENDEL_AB: 9,         // … der Pendelhaken als 9., 17., 25. …
      UMLENK_AB: 10,        // … der Umlenkhaken als 10., 18., 26. …
      DOPPEL_AB: 11,        // … und die zwei Haken eines Doppels als 11. und 12., 19. und 20. …
      EDEL_PUNKTE: 10,
      FELS_AB: 5,           // die erste Felsnase
      ROST_AB: 7,           // der erste rostige Haken
      ROST_FENSTER: 0.65,   // so viel Greifweite hat ein rostiger
      PENDEL_L: 2.6,        // so lang ist die Schlinge eines Pendelhakens (m) …
      PENDEL_AUS: 1.35,     // … so weit schwingt er aus, gesehen vom Anker (Greifweiten) …
      PENDEL_P: [2.0, 2.6], // … und so lange dauert ein Hin und Her (s)
      DOPPEL_ZEIT: [0.32, 0.42], // so lange (s) fliegt er vom ersten Haken eines Doppels zum zweiten …
      DOPPEL_MIN: 0.12,     // … und mindestens so weit (Runden)
      FELS_SPAET: 0.45,     // so viel der Greifweite bleibt hinter dem Haken, wo Fels ist
      VORAUS: 12,           // so weit voraus steht die Wand (Haken)
      FELS_NACH: 6,         // so viele Haken später wird über eine Felsnase entschieden
    };

    const wrap = (a) => {
      let x = (a + Math.PI) % TAU;
      if (x < 0) x += TAU;
      return x - Math.PI;
    };
    const exp = (k, a, b, kk) => b + (a - b) * Math.exp(-k / kk);
    const umlauf = (k) => exp(k, K.U0, K.UMIN, K.U_K);
    const fenster = (k) => exp(k, K.F0, K.FMIN, K.F_K);
    const extra = (k) => exp(k, K.EXTRA0, K.EXTRAMIN, K.EXTRA_K);
    // Wie weit (in Runden) der nächste Haken um den Anker herum liegt.
    function bogen(k) {
      if (k < K.SANFT) return [0.42, 0.58];
      const f = 1 - Math.exp(-(k - K.SANFT) / 15);
      return [0.38 - 0.2 * f, 0.62 + 0.26 * f];
    }
    // Wie oft Fels und Rost vorkommen, sobald es sie gibt.
    const felsOft = (k) => 0.3 + 0.4 * (1 - Math.exp(-(k - K.FELS_AB) / 25));
    const rostOft = (k) => 0.2 + 0.3 * (1 - Math.exp(-(k - K.ROST_AB) / 20));

    // Wo die Wand ist: Die Haken bleiben in einem Band um die Mitte, die
    // langsam hin und her wandert; der Pfeiler ist breiter als jede Bahn.
    const mitte = (R, y) => 1.6 * Math.sin(y / 41 + R.ph[0]) + 0.9 * Math.sin(y / 17 + R.ph[1]);
    const BAND = 0.5;       // so weit (in Seillängen) darf ein Haken von der Mitte weg
    // Die Kanten des Pfeilers (seite −1 links, 1 rechts): Er ist schmaler
    // als eine Kreisbahn – wer schwingt, fliegt auch über den Abgrund hinaus.
    // Oben schliesst ihn der Gipfel ab (im Bild, gipfelY).
    function kante(R, y, seite) {
      const w = 0.95 * K.L + 0.5 * Math.sin(y / 9 + R.ph[2] + seite * 2.1) + 0.35 * Math.sin(y / 3.7 + R.ph[3] + seite);
      return mitte(R, y) + seite * w;
    }
    // Liegt (x, y) auf dem Fels, mit rand Metern Abstand zur Kante?
    const aufFels = (R, x, y, rand) => x > kante(R, y, -1) + rand && x < kante(R, y, 1) - rand;

    function neueRoute(zahl) {
      const R = { H: [], zahl, ph: [zahl() * TAU, zahl() * TAU, zahl() * TAU, zahl() * TAU], fels: 0 };
      // Der erste Haken eine Seillänge unter dem Gipfel; sie steht oben darüber.
      R.H.push({ i: 0, x: 0, y: -K.L, art: "n", d: 1, sigma: Math.PI / 2 });
      return R;
    }

    // Welcher Art der Haken j ist: n normal, e Edelweiss-Anker, r Rost, u
    // Umlenkung, p Pendel, d und z die zwei Haken eines Doppels. Alles ausser
    // Rost kommt im festen Takt.
    function festeArt(j) {
      const im = (ab) => j >= ab && j % K.ALLE === ab % K.ALLE;
      if (im(K.EDEL_REST)) return "e";
      if (im(K.PENDEL_AB)) return "p";
      if (im(K.UMLENK_AB)) return "u";
      if (im(K.DOPPEL_AB)) return "d";
      if (im(K.DOPPEL_AB + 1)) return "z";
      if (j === K.ROST_AB) return "r";
      return "n";
    }
    // Rost nie zweimal hintereinander und nie vor einem Pendel- oder
    // Doppelhaken: Ein rostiger Anker hält dafür nicht lange genug.
    function artVon(R, j) {
      const art = festeArt(j);
      if (art !== "n") return art;
      const naechste = festeArt(j + 1);
      if (j > K.ROST_AB + 1 && R.H[j - 1]?.art !== "r" && naechste !== "p" && naechste !== "d" && R.zahl() < rostOft(j)) return "r";
      return "n";
    }

    const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

    // Ob ein neuer Haken an (x, y) gut liegt: im Band, nicht zu nah an den
    // letzten und nicht auf der Kreisbahn des vorletzten Ankers.
    // Der zweite Haken eines Doppels liegt zwangsläufig nahe der Bahn um den
    // vorletzten Anker (locker): Dort zählt nur der Abstand.
    function passt(R, j, x, y, band = BAND * K.L, locker = false) {
      const H = R.H;
      if (Math.abs(x - mitte(R, y)) > band) return false;
      for (let i = Math.max(0, j - 4); i < j - 1; i += 1) {
        const d = dist(x, y, H[i].x, H[i].y);
        if (d < 2.2) return false;
        if (i === j - 2 && !locker && Math.abs(d - K.L) < 1.1) return false;
      }
      return true;
    }

    // Der Pendelhaken hängt an einer Schlinge, die an der Wand über ihm
    // festgemacht ist, und schwingt hin und her – nach der Uhr des Laufs (tau
    // in s), also bei jedem Lauf durch dieselbe Wand gleich. Ruhe ist (x, y).
    function hakenOrt(B, tau) {
      const P = B.pendel;
      if (!P) return { x: B.x, y: B.y, phi: 0 };
      const phi = P.amp * Math.sin(P.om * tau + P.ph);
      return { x: P.qx + P.l * Math.sin(phi), y: P.qy - P.l * Math.cos(phi), phi };
    }
    // Unter welchem Winkel um den Anker A der nächste Haken B zur Zeit tau ist.
    function zielWinkel(A, B, tau) {
      if (!B?.pendel) return A.beta;
      const h = hakenOrt(B, tau);
      return Math.atan2(h.y - A.y, h.x - A.x);
    }
    // Wann (s nach tk, dem Einklinken am Anker j) der Schwingende in der
    // Runde runde um um (Bogenmass, + dahinter) am Haken j+1 vorbei ist. Der
    // Pendelhaken ist um den Anker langsamer als der Schwingende: Es gibt
    // genau einen Zeitpunkt, die Halbierung findet ihn.
    function bisHaken(R, j, tk, runde = 0, um = 0) {
      const A = R.H[j];
      const B = R.H[j + 1];
      const weg = (A.s + runde) * TAU + um;
      if (!B?.pendel) return weg / A.w;
      const rest = (t) => A.w * t - weg - A.d * wrap(zielWinkel(A, B, tk + t) - A.beta);
      let lo = (weg - 0.8) / A.w;
      let hi = (weg + 0.8) / A.w;
      for (let n = 0; n < 40; n += 1) {
        const m = (lo + hi) / 2;
        if (rest(m) < 0) lo = m; else hi = m;
      }
      return (lo + hi) / 2;
    }
    // Wie spät der Weg zum Pendelhaken B schlimmstenfalls hinter der ganzen
    // Greifweite endet: über alle Lagen der Schlinge beim Einklinken.
    function pendelSpaetestens(R, j) {
      const P = R.H[j + 1].pendel;
      let max = 0;
      for (let n = 0; n < 48; n += 1) max = Math.max(max, bisHaken(R, j, (n / 48) * (TAU / P.om), 0, R.H[j].spaet));
      return max;
    }

    // Baut Haken j+1 vom Anker j aus – und legt fest, wie es am Anker j
    // zugeht: Drehsinn, Weg, Tempo, Greifweite, wie lange er hält.
    function anhaengen(R) {
      const H = R.H;
      const j = H.length - 1;
      const A = H[j];
      const art = artVon(R, j + 1);
      const U = umlauf(j);
      const w = TAU / U;
      const dNeu = art === "u" ? -A.d : A.d;
      let [lo, hi] = bogen(j);
      if (A.art === "r") hi = Math.min(hi, 0.5);
      if (A.art === "e") { lo = Math.max(lo, 0.3); hi = Math.min(hi, 0.62); }
      // Jeder Haken liegt tiefer als der Anker, mindestens 20° unter der Waagrechten.
      const sinMin = Math.sin(20 * Math.PI / 180);
      const versuche = (s) => {
        const beta = wrap(A.sigma + A.d * s * TAU);
        const x = A.x + K.L * Math.cos(beta);
        const y = A.y + K.L * Math.sin(beta);
        if (Math.sin(beta) > -sinMin) return null;
        return { s, beta, x, y };
      };
      // Der Haken unter dem Winkel beta – wie weit er auf der Bahn liegt.
      const bei = (beta) => versuche((((A.d * (beta - A.sigma)) % TAU) + TAU) % TAU / TAU);
      // Wo der erste Haken eines Doppels von hier aus läge (e Grad mehr als
      // die 20°): knapp unter der Waagrechten, wo der Schwingende wieder steigt.
      const doppelWinkel = (d, e) => {
        const b = (20 + e) * Math.PI / 180;
        return d > 0 ? -b : b - Math.PI;
      };
      // Am Edelweiss-Anker muss hinter dem Haken Platz für die Blume sein;
      // vor einem Doppel muss der erste Haken davon noch im Band liegen.
      const mitBlume = (v) => A.art !== "e" || Boolean(edelOrt(R, j, v));
      // Der erste Haken eines Doppels liegt weit draussen: Er darf über das
      // Band hinaus, muss aber gut auf dem Fels sitzen.
      const doppelGut = (x, y, rand) => Math.abs(x - mitte(R, y)) <= BAND * K.L + 1 && aufFels(R, x, y, rand);
      // Vor einem Pendelhaken liegt der Anker nah der Mitte: Der Pendelhaken
      // hängt fast senkrecht darunter.
      const vor = (v) => {
        const nach = festeArt(j + 2);
        // Ein rostiger Haken hat nur einen kurzen Weg zum nächsten: Er
        // sitzt darum nah der Mitte.
        if (nach === "p" || art === "r") return Math.abs(v.x - mitte(R, v.y)) <= 1.6;
        if (nach !== "d") return true;
        const b = doppelWinkel(dNeu, 10);
        const x = v.x + K.L * Math.cos(b);
        const y = v.y + K.L * Math.sin(b);
        return doppelGut(x, y, 0.9) && passt(R, j + 2, x, y, BAND * K.L + 1);
      };
      // Der Pendelhaken bleibt auch ganz ausgeschwungen über dem Fels.
      const pendelGut = (v) => art !== "p" || (aufFels(R, v.x - 1.9, v.y + 0.6, 0) && aufFels(R, v.x + 1.9, v.y + 0.6, 0));
      const gut = (v) => mitBlume(v) && vor(v) && pendelGut(v) && (art !== "d" || doppelGut(v.x, v.y, 0.7));
      // Wie gewürfelt wird: der Weg auf dem Bogen – beim Pendelhaken nah unter
      // dem Anker (die Bahn läuft dort waagrecht), beim Doppel knapp unter der
      // Waagrechten und dann ein kurzes Stück weiter.
      let wurf = () => versuche(lo + R.zahl() * (hi - lo));
      let band = BAND * K.L;
      let locker = false;
      let raster = [lo, hi];
      if (art === "p") {
        wurf = () => bei(-Math.PI / 2 + (R.zahl() - 0.5) * 0.76);
        band = BAND * K.L - 0.3;
        raster = null;
      } else if (art === "d") {
        wurf = () => bei(doppelWinkel(A.d, R.zahl() * 20));
        band = BAND * K.L + 1;
        raster = null;
      } else if (art === "z") {
        // Der Schwingende fängt knapp über der Waagrechten an und fällt: Nach
        // einem kurzen Stück ist er wieder 20° darunter (versuche prüft das).
        const [z0, z1] = K.DOPPEL_ZEIT.map((t) => Math.max(K.DOPPEL_MIN, t / U));
        wurf = () => versuche(z0 + R.zahl() * (z1 - z0));
        locker = true;
        raster = [K.DOPPEL_MIN, 0.32];
      }
      let wahl = null;
      for (let n = 0; n < 24 && !wahl; n += 1) {
        const v = wurf();
        if (v && passt(R, j + 1, v.x, v.y, band, locker) && gut(v)) wahl = v;
      }
      // Kein Wurf passt: der beste Weg auf einem Raster. Am schwersten wiegt,
      // wenn der Haken aus dem Band (und bald vom Fels) liefe, dann ein zu
      // kleiner Abstand, dann die übrigen Wünsche – und ein Weg ausserhalb
      // des Bogens nur, wenn es nicht anders geht.
      if (!wahl) {
        let best = null;
        const pruefe = (v, aussen = 0) => {
          if (!v) return;
          const m = Math.abs(v.x - mitte(R, v.y));
          const note = 40 * Math.max(0, m - band) + (passt(R, j + 1, v.x, v.y, Infinity, locker) ? 0 : 30) + (gut(v) ? 0 : 20) + aussen + m;
          if (!best || note < best.note) best = { ...v, note };
        };
        if (art === "p") for (let b = -0.38; b <= 0.38 + 1e-9; b += 0.02) pruefe(bei(-Math.PI / 2 + b));
        else if (art === "d") for (let e = 0; e <= 20; e += 1) pruefe(bei(doppelWinkel(A.d, e)));
        else if (art === "z") for (let s = raster[0]; s <= raster[1] + 1e-9; s += 0.01) pruefe(versuche(s));
        else for (let s = 0.1; s <= 0.95 + 1e-9; s += 0.01) pruefe(versuche(s), s >= raster[0] - 1e-9 && s <= raster[1] + 1e-9 ? 0 : 60);
        wahl = best || versuche(0.5) || { s: 0.5, beta: -Math.PI / 2, x: A.x, y: A.y - K.L };
      }
      const F = fenster(j) * (art === "r" ? K.ROST_FENSTER : 1);
      Object.assign(A, {
        beta: wahl.beta, s: wahl.s, U, w, F, W: w * F, spaet: w * F,
        T: wahl.s * U + F + extra(j) * U,
        edel: null, fels: null,
      });
      if (A.art === "r") A.T = wahl.s * U + F + 0.15;
      if (A.art === "e") {
        A.T = Math.max(A.T, (wahl.s + 1.28) * U + F);
        A.edel = edelOrt(R, j, wahl);
      }
      const B = { i: j + 1, x: wahl.x, y: wahl.y, art, d: dNeu, sigma: wahl.beta + Math.PI };
      H.push(B);
      if (art === "p") {
        // Die Schlinge hängt senkrecht über dem Haken; wie schnell und in
        // welcher Lage sie schwingt, kommt aus dem Zufall der Wand.
        const P = K.PENDEL_P[0] + R.zahl() * (K.PENDEL_P[1] - K.PENDEL_P[0]);
        B.pendel = { qx: B.x, qy: B.y + K.PENDEL_L, l: K.PENDEL_L, amp: 0, om: TAU / P, ph: R.zahl() * TAU };
        // So weit ausschwingen, dass er – vom Anker aus gesehen – nach
        // beiden Seiten gut eine Greifweite neben der Ruhe hängt: Wer dort
        // tippt, wo er ruht, greift ins Leere.
        let a0 = 0.1;
        let a1 = 1.4;
        for (let n = 0; n < 30; n += 1) {
          B.pendel.amp = (a0 + a1) / 2;
          const um = (phi) => Math.abs(wrap(Math.atan2(B.pendel.qy - B.pendel.l * Math.cos(phi) - A.y, B.pendel.qx + B.pendel.l * Math.sin(phi) - A.x) - A.beta));
          if (Math.min(um(B.pendel.amp), um(-B.pendel.amp)) < K.PENDEL_AUS * A.W) a0 = B.pendel.amp; else a1 = B.pendel.amp;
        }
        // Der Anker hält, bis auch der späteste Weg durch die Greifweite ist.
        A.T = pendelSpaetestens(R, j) + extra(j) * U;
      }
      // Über die Felsnase am Anker j+1−FELS_NACH entscheiden: Jetzt stehen
      // alle Haken, deren Bahnen sie kreuzen könnte.
      const f = j + 1 - K.FELS_NACH;
      if (f >= K.FELS_AB) felsSetzen(R, f);
    }

    // Wo am Anker j das Edelweiss blüht, wenn der nächste Haken bei wahl
    // liegt: auf der Bahn hinter dem Haken, auf Fels, wo nichts anderes ist.
    function edelOrt(R, j, wahl) {
      const H = R.H;
      const A = H[j];
      for (const dr of [0.5, 0.42, 0.58, 0.34, 0.66, 0.28, 0.74, 0.8]) {
        const ang = wahl.beta + A.d * dr * TAU;
        const ex = A.x + K.L * Math.cos(ang);
        const ey = A.y + K.L * Math.sin(ang);
        let frei = aufFels(R, ex, ey, 0.5);
        for (let i = Math.max(0, j - 3); i <= j + 1 && frei; i += 1) {
          const h = i === j + 1 ? wahl : H[i];
          if (i !== j && dist(ex, ey, h.x, h.y) < 1.6) frei = false;
        }
        if (frei) return { ang, x: ex, y: ey };
      }
      return null;
    }

    function felsSetzen(R, f) {
      const H = R.H;
      const A = H[f];
      if (A.art === "e" || !A.beta) return;
      // Vor einem Pendel- oder Doppelhaken bleibt die Bahn frei.
      if (["p", "d", "z"].includes(H[f + 1]?.art)) return;
      if (f > K.FELS_AB && R.zahl() >= felsOft(f)) return;
      // Wie weit (als Winkel) Fels und Kletterer einander berühren.
      const rand = 2 * Math.asin((K.KOERPER + K.FELS_R) / (2 * K.L)) + 0.01;
      const ab = A.W * K.FELS_SPAET + rand;
      // Hinter dem Haken muss Platz sein, bis die Bahn wieder an den Anker
      // davor kommt – sonst ragte der Fels in den Weg vor dem Haken.
      if (ab + rand > (1 - A.s) * TAU - 0.15) return;
      const ang = A.beta + A.d * ab;
      const x = A.x + K.L * Math.cos(ang);
      const y = A.y + K.L * Math.sin(ang);
      for (let i = Math.max(0, f - 5); i < H.length; i += 1) {
        if (i === f) continue;
        const d = dist(x, y, H[i].x, H[i].y);
        if (d < 1.3 || Math.abs(d - K.L) < K.KOERPER + K.FELS_R + 0.25) return;
      }
      if (y + K.FELS_R > -1 || !aufFels(R, x, y, 0.2)) return;
      A.fels = { ang, x, y, r: K.FELS_R };
      A.spaet = A.W * K.FELS_SPAET;
      R.fels += 1;
    }

    function routeBis(R, n) {
      while (R.H.length <= n + K.FELS_NACH + 1) anhaengen(R);
    }

    function neuerLauf(R) {
      routeBis(R, K.VORAUS);
      const A = R.H[0];
      return {
        R,
        uhr: 0,
        tick: 0,
        laeuft: false,
        aus: false,
        grund: "",
        k: 0,               // der Anker
        tk: 0,              // seit wann er Anker ist
        theta: A.sigma,     // wo der Schwingende ist (um den Anker)
        tief: 0,            // so viele Meter liegt der tiefste Anker unter dem ersten
        edel: 0,            // gepflückte Edelweiss
        punkte: 0,
        genommen: new Set(),
        ereignis: [],
      };
    }

    const lage = (S, theta = S.theta) => {
      const A = S.R.H[S.k];
      return { x: A.x + K.L * Math.cos(theta), y: A.y + K.L * Math.sin(theta) };
    };

    function starten(S) {
      if (S.laeuft || S.aus) return;
      S.laeuft = true;
      S.tk = S.uhr;
      S.ereignis.push({ art: "los" });
    }

    function fallen(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.ereignis.push({ art: "sturz", grund, k: S.k });
    }

    // Der Tipp: einklinken – oder ins Leere.
    function tippen(S) {
      if (S.aus) return false;
      if (!S.laeuft) { starten(S); return true; }
      const A = S.R.H[S.k];
      const fehl = A.d * wrap(S.theta - zielWinkel(A, S.R.H[S.k + 1], S.uhr));
      if (fehl >= -A.W && fehl <= A.spaet) {
        const von = S.k;
        S.k += 1;
        S.tk = S.uhr;
        routeBis(S.R, S.k + K.VORAUS);
        const B = S.R.H[S.k];
        S.theta = B.sigma;
        const tief = Math.max(S.tief, Math.floor(S.R.H[0].y - B.y + 1e-9));
        S.ereignis.push({ art: "greift", k: S.k, von, fehl: fehl / A.w });
        if (tief > S.tief) { S.tief = tief; S.punkte = S.tief + S.edel * K.EDEL_PUNKTE; S.ereignis.push({ art: "punkte" }); }
        return true;
      }
      fallen(S, "fehlgriff");
      return false;
    }

    function schritt(S) {
      S.ereignis.length = 0;
      S.tick += 1;
      S.uhr = S.tick * K.TAKT;
      if (!S.laeuft || S.aus) return;
      const A = S.R.H[S.k];
      const t = S.uhr - S.tk;
      S.theta = A.sigma + A.d * A.w * t;
      const p = lage(S);
      // Das Edelweiss am Anker, wenn er eines trägt.
      if (A.edel && !S.genommen.has(S.k) && dist(p.x, p.y, A.edel.x, A.edel.y) < K.KOERPER + 0.35) {
        S.genommen.add(S.k);
        S.edel += 1;
        S.punkte = S.tief + S.edel * K.EDEL_PUNKTE;
        S.ereignis.push({ art: "edelweiss", k: S.k }, { art: "punkte" });
      }
      // Fels in der Bahn?
      for (let i = Math.max(0, S.k - 5); i <= S.k + K.VORAUS; i += 1) {
        const F = S.R.H[i]?.fels;
        if (F && dist(p.x, p.y, F.x, F.y) < K.KOERPER + F.r) { fallen(S, "fels"); return; }
      }
      // Der Haken bricht aus.
      if (t > A.T) fallen(S, "haken");
    }

    // Wie lange der Anker noch hält (0 … 1).
    const haelt = (S) => {
      const A = S.R.H[S.k];
      if (!S.laeuft) return 1;
      return Math.max(0, 1 - (S.uhr - S.tk) / A.T);
    };

    // Der eingebaute Pilot: klinkt ein, sobald der Haken erreicht ist – am
    // Edelweiss-Anker erst in der zweiten Runde, wenn die Blume gepflückt ist.
    function pilot(S) {
      if (S.aus) return false;
      if (!S.laeuft) return true;
      const A = S.R.H[S.k];
      if (A.edel && !S.genommen.has(S.k)) return false;
      const fehl = A.d * wrap(S.theta - zielWinkel(A, S.R.H[S.k + 1], S.uhr));
      return fehl >= 0 && fehl <= A.spaet;
    }

    // Ob die Wand bis n die Regeln hält, nach denen sie gebaut ist: jeder
    // Haken hinunter, eine Seillänge vom Anker, erreichbar, bevor der Anker
    // bricht, und keine Felsnase vor einem Haken auf irgendeiner Bahn.
    function gueltig(R, n) {
      routeBis(R, n + 1);
      const H = R.H;
      for (let j = 0; j < n; j += 1) {
        const A = H[j];
        const B = H[j + 1];
        if (Math.abs(dist(A.x, A.y, B.x, B.y) - K.L) > 1e-6) return false;
        if (B.y >= A.y) return false;
        if (A.T < A.s * A.U + A.F) return false;
        if (A.edel && A.T < (A.s + 1) * A.U + A.F) return false;
        if (j < K.SANFT && (A.art !== "n" || A.fels)) return false;
        // Der Pendelhaken: Wie die Schlinge auch liegt, wenn der Anker
        // eingeklinkt wird – der Weg durch die ganze Greifweite endet, bevor
        // der Anker bricht; er hängt dicht unter dem Anker, und kein Fels ist
        // vor dem Haken. Ein Doppel: der zweite Haken nach einem kurzen Stück.
        if ((B.art === "p") !== Boolean(B.pendel)) return false;
        if (B.pendel && (A.T < pendelSpaetestens(R, j) + 0.2 || Math.cos(A.beta) ** 2 > Math.sin(0.4) ** 2 || A.fels)) return false;
        if (B.art === "z" && (A.art !== "d" || A.s < K.DOPPEL_MIN - 1e-9 || A.s > 0.32 + 1e-9)) return false;
        // Die Felsnasen: auf dem Weg vom Start der Bahn bis zum Haken (und
        // durch die ganze Greifweite) ist keine im Weg.
        for (let i = Math.max(0, j - 5); i <= j + 6 && i < H.length; i += 1) {
          const F = H[i].fels;
          if (!F) continue;
          for (let a = 0; a <= A.s * TAU + A.spaet + (B.pendel ? 0.5 : 0); a += 0.02) {
            const th = A.sigma + A.d * a;
            if (dist(A.x + K.L * Math.cos(th), A.y + K.L * Math.sin(th), F.x, F.y) < K.KOERPER + F.r - 1e-6) return false;
          }
        }
      }
      return true;
    }

    return {
      K, TAU, wrap, umlauf, fenster, extra, bogen, mitte, kante, aufFels, neueRoute, routeBis, neuerLauf,
      starten, tippen, schritt, lage, haelt, pilot, gueltig, festeArt, hakenOrt, zielWinkel, bisHaken,
      // Wann (s nach dem Einklinken) der Schwingende am nächsten Haken ist.
      ankunft: (S, runde = 0, um = 0) => bisHaken(S.R, S.k, S.tk, runde, um),
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K, TAU, wrap } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;

  const TOP_COUNT = 5;
  const STURZ_MS = 1300;          // so lange sieht man sie fallen, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.seilschaft", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die zwei: rot (sie steht am Anfang unten) und türkis (er hängt am Haken).
  const FARBEN = [
    { jacke: [236, 64, 42], schatten: [138, 26, 30], helm: [255, 210, 58], hose: [46, 52, 70], sack: [36, 54, 88] },
    { jacke: [26, 170, 200], schatten: [10, 86, 120], helm: [248, 246, 240], hose: [52, 50, 60], sack: [222, 122, 36] },
  ];
  const SEIL = [250, 198, 40];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns: Wand und Seilschaft
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der sie stürzten
    dauer: 0,
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    kam: { x: 0, y: 0 },    // worauf die Kamera schaut (m)
    wickel: 0,              // was zum Winkel kommt, damit a beim Umklinken nicht springt
    koerper: [null, null],  // wie die beiden gerade im Bild sind (Ort, Lage), weich nachgeführt
    griff: null,            // das letzte Einklinken: { t0, k, von: {x, y} }
    nachPendel: null,       // am Pendelhaken eingeklinkt: { k, t0, phi, dphi, om } – er schwingt aus
    teile: [],              // Staub, Schnee, Funken, Blüten
    schilder: [],           // «+10» am Edelweiss
    fetzen: [],             // Wolkenfetzen vor der Wand
    dohlen: [],
    fall: null,             // wie sie stürzen
    ausgebrochen: -1,       // welcher Haken ausbrach
    schau: { k: 0, los: false, punkte: 0 },
    unten: 0,               // für das Rauschen im tiefsten Punkt
    neuling: false,
    hinweise: 0,
    autopilot: false,
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let tippZeichen = null;
  let frame = null;
  let last = 0;
  let voraus = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  let klBroeckeln = null;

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
    if (!klWind) klWind = klang()?.kulisse?.("seilschaft.wind", { laut: 0.3 }) || null;
    if (!klBroeckeln) klBroeckeln = klang()?.kulisse?.("seilschaft.broeckeln", { laut: 0 }) || null;
  }

  function kulissenAus() {
    klWind?.stop();
    klWind = null;
    klBroeckeln?.stop();
    klBroeckeln = null;
  }

  // ---------------------------------------------------------------------------
  // Wer wo ist
  // ---------------------------------------------------------------------------
  const anker = () => state.S.R.H[state.S.k];
  // Wer schwingt: am Anfang sie (0), nach jedem Einklinken der andere.
  const schwinger = () => state.S.k & 1;
  // Wo (als Winkel um den Anker) der nächste Haken gerade ist.
  const ziel = () => kern.zielWinkel(anker(), state.S.R.H[state.S.k + 1], state.S.uhr);
  // Wo der Anker im Bild ist: Am Pendelhaken eingeklinkt, schwingt die
  // Schlinge gedämpft in die Ruhe zurück – der Kern rechnet schon mit der Ruhe.
  function ankerBild() {
    const A = anker();
    const n = state.nachPendel;
    if (!A.pendel || !n || n.k !== state.S.k) return { x: A.x, y: A.y, phi: 0 };
    const t = Math.max(0, state.zeit - n.t0);
    const daempf = 2.6;
    const phi = Math.exp(-daempf * t) * (n.phi * Math.cos(n.om * t) + ((n.dphi + daempf * n.phi) / n.om) * Math.sin(n.om * t));
    const P = A.pendel;
    return { x: P.qx + P.l * Math.sin(phi), y: P.qy - P.l * Math.cos(phi), phi };
  }
  // Wo Haken i im Bild hängt: Ein Pendelhaken schwingt, bis er Anker ist.
  function hakenBild(i) {
    const S = state.S;
    const B = S.R.H[i];
    if (!B.pendel || i < S.k) return { x: B.x, y: B.y, phi: 0 };
    if (i === S.k) return ankerBild();
    return kern.hakenOrt(B, S.uhr);
  }
  const u = (w) => ({ x: Math.cos(w), y: Math.sin(w) });

  // Was die Aufzeichnung festhält: a der Winkel ohne Sprung (in Tausendsteln),
  // b die Höhe des Ankers (cm), c die Lage (0 bereit, 1 unterwegs, 2
  // gestürzt), der Grund (4 ×: 1 daneben, 2 Haken, 3 Fels), der Anker (16 ×)
  // und wo er quer steht (65536 ×, in Dezimetern um 2048).
  const GRUENDE = ["", "fehlgriff", "haken", "fels"];
  function ort(wie = 1, grund = "") {
    const S = state.S;
    const A = anker();
    const phi = S.theta + state.wickel - Math.PI * S.k;
    const xq = clamp(Math.round(A.x * 10) + 2048, 0, 4095);
    return {
      a: Math.round(phi * 1000),
      b: Math.round(A.y * 100),
      c: wie + 4 * Math.max(0, GRUENDE.indexOf(grund)) + 16 * Math.min(4095, S.k) + 65536 * xq,
    };
  }
  const ortLesen = (c) => ({
    wie: c & 3,
    grund: GRUENDE[(c >> 2) & 3] || "",
    k: Math.floor(c / 16) & 4095,
    x: (Math.floor(c / 65536) - 2048) / 10,
  });

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Staub, Zahl
  // ---------------------------------------------------------------------------
  function ereignisse(S, vorTheta) {
    for (const e of S.ereignis) {
      if (e.art === "los") abheben();
      else if (e.art === "greift") eingeklinkt(e.von, vorTheta);
      else if (e.art === "edelweiss") gepflueckt(e.k);
      else if (e.art === "punkte") {
        state.punkte = S.punkte;
        shell.setCount(state.punkte);
      } else if (e.art === "sturz") sturz();
    }
  }

  // Sie verlässt das Band unten: Schnee stiebt.
  function abheben() {
    const S = state.S;
    const p = kern.lage(S);
    staub(p.x, p.y - 0.85, 16, "schnee", 1.6);
    ton("seilschaft.los", { laut: 0.6 }, 0);
    kids()?.vibrate?.(8);
  }

  // Eingeklinkt: Der Schwingende hängt jetzt am Haken, der andere fliegt.
  function eingeklinkt(von, vorTheta) {
    const S = state.S;
    const alt = S.R.H[von];
    const neu = anker();
    // Der Winkel ohne Sprung: Der neue Schwinger beginnt eine halbe Drehung
    // weiter – was darüber hinaus an Runden zusammenkam, nimmt wickel.
    const vorPhi = vorTheta + state.wickel - Math.PI * von;
    const roh = S.theta - Math.PI * S.k;
    state.wickel = Math.round((vorPhi - roh) / TAU) * TAU;
    const p = { x: alt.x + K.L * Math.cos(vorTheta), y: alt.y + K.L * Math.sin(vorTheta) };
    state.griff = { t0: state.zeit, k: S.k, von: p };
    // Am Pendelhaken: Er schwingt mit, wie er gerade war, und kommt zur Ruhe.
    if (neu.pendel) {
      const P = neu.pendel;
      const w = P.om * S.uhr + P.ph;
      state.nachPendel = { k: S.k, t0: state.zeit, phi: P.amp * Math.sin(w), dphi: P.amp * P.om * Math.cos(w), om: P.om };
      ton("seilschaft.umlenk", { laut: 0.4, hoehe: 1.25 }, 30);
    }
    staub(neu.x, neu.y, 7, "kreide", 0.9);
    funken(neu.x, neu.y, 6);
    // Der alte Haken bröckelt hinter ihnen weg.
    staub(alt.x, alt.y, 5, "fels", 0.6);
    ton("seilschaft.greifen", { laut: 0.85, hoehe: 0.94 + Math.random() * 0.12 }, 30);
    if (neu.art === "u") ton("seilschaft.umlenk", { laut: 0.55 }, 30);
    kids()?.vibrate?.(10);
    if (state.neuling) state.hinweise += 1;
  }

  function gepflueckt(k) {
    const A = state.S.R.H[k];
    if (!A?.edel) return;
    for (let i = 0; i < (ruhig() ? 5 : 14); i += 1) {
      const w = Math.random() * TAU;
      teil({ x: A.edel.x, y: A.edel.y, vx: Math.cos(w) * 1.6, vy: Math.sin(w) * 1.6 + 1, leben: 0.9 + Math.random() * 0.5, art: "bluete" });
    }
    state.schilder.push({ x: A.edel.x, y: A.edel.y + 0.6, t0: state.zeit, text: `+${K.EDEL_PUNKTE}` });
    ton("seilschaft.edelweiss", { laut: 0.7 }, 0);
    kids()?.vibrate?.(14);
  }

  // Sie stürzen: daneben gegriffen, der Haken brach, oder an den Fels.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    const grund = S.grund || "fehlgriff";
    if (state.phase === "spiel") gegner?.takt(state.punkte, ort(2, grund));
    state.endet = state.zeit || 1e-3;
    state.dauer = S.uhr;
    state.grund = grund;
    const A = anker();
    const ab = ankerBild();
    const p = kern.lage(S);
    const w = A.w * A.d;
    // Der Schwingende fliegt in der Richtung weiter, in der er war; der Anker
    // fällt vom Haken.
    const tang = { x: -Math.sin(S.theta) * w * K.L, y: Math.cos(S.theta) * w * K.L };
    const stopp = grund === "fels" ? 0.25 : 1;
    state.fall = {
      t0: state.zeit,
      grund,
      k: S.k,
      a: { x: p.x, y: p.y, vx: tang.x * stopp, vy: tang.y * stopp, w: (Math.random() - 0.5) * 5 },
      b: { x: ab.x, y: ab.y - 0.3, vx: tang.x * 0.15, vy: 0.6, w: (Math.random() - 0.5) * 4 },
    };
    if (grund === "haken") {
      state.ausgebrochen = S.k;
      staub(A.x, A.y, 18, "fels", 1.4);
      ton("seilschaft.ausbruch", { laut: 1 }, 0);
    } else if (grund === "fels") {
      staub(p.x, p.y, 16, "fels", 1.6);
      ton("seilschaft.fels", { laut: 1 }, 0);
    } else {
      staub(A.x, A.y, 6, "kreide", 0.8);
      ton("seilschaft.fehlgriff", { laut: 0.9 }, 0);
    }
    window.setTimeout(() => { if (state.fall) ton("seilschaft.fall", { laut: 0.9 }, 0); }, 120);
    kids()?.vibrate?.([30, 40, 70]);
    klBroeckeln?.laut(0);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Teilchen
  // ---------------------------------------------------------------------------
  function teil(t) {
    if (state.teile.length > 160) state.teile.shift();
    state.teile.push({ max: t.leben, r: 0.06, w: Math.random() * TAU, ...t });
  }

  function staub(x, y, n, art, kraft = 1) {
    if (ruhig()) n = Math.min(n, 4);
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU;
      const v = (0.4 + Math.random()) * kraft;
      teil({
        x: x + (Math.random() - 0.5) * 0.3, y: y + (Math.random() - 0.5) * 0.3,
        vx: Math.cos(w) * v, vy: Math.sin(w) * v + (art === "fels" ? 0.4 : 0.6),
        leben: 0.5 + Math.random() * 0.7, art,
        r: art === "fels" ? 0.04 + Math.random() * 0.07 : 0.05 + Math.random() * 0.1,
      });
    }
  }

  function funken(x, y, n) {
    if (ruhig()) n = Math.min(n, 2);
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU;
      const v = 2 + Math.random() * 2.5;
      teil({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v + 1, leben: 0.18 + Math.random() * 0.2, art: "funke", r: 0.03 });
    }
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      const vorTheta = S.theta;
      kern.schritt(S);
      ereignisse(S, vorTheta);
      if (state.autopilot && !S.aus && kern.pilot(S)) {
        const vor = S.theta;
        S.ereignis.length = 0;
        kern.tippen(S);
        ereignisse(S, vor);
      }
    }
    if (S.aus) state.rest = 0;
  }

  // Was sich nebenher bewegt: Teilchen, Fetzen, Dohlen, die zwei Körper.
  function nebenbei(dt) {
    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.leben -= dt;
      if (t.leben <= 0) { state.teile.splice(i, 1); continue; }
      const schwer = t.art === "fels" ? 9 : t.art === "funke" ? 6 : t.art === "bluete" ? 1.2 : 1.6;
      t.vy -= schwer * dt;
      const zaeh = t.art === "funke" || t.art === "fels" ? 0.2 : 1.6;
      t.vx *= Math.exp(-zaeh * dt);
      t.vy *= Math.exp(-zaeh * dt * 0.5);
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.w += dt * 4;
    }
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) {
      if (state.zeit - state.schilder[i].t0 > 1.3) state.schilder.splice(i, 1);
    }
    // Wolkenfetzen ziehen vor der Wand vorbei.
    if (!ruhig() && state.fetzen.length < 4 && Math.random() < dt * 0.35) {
      const rechts = Math.random() < 0.5;
      state.fetzen.push({
        x: rechts ? 1.25 : -0.25, y: 0.15 + Math.random() * 0.75, v: (0.025 + Math.random() * 0.03) * (rechts ? -1 : 1),
        art: Math.floor(Math.random() * 3), gross: 0.7 + Math.random() * 0.6, alpha: 0.35 + Math.random() * 0.3,
      });
    }
    for (let i = state.fetzen.length - 1; i >= 0; i -= 1) {
      const f = state.fetzen[i];
      f.x += f.v * dt;
      if (f.x < -0.4 || f.x > 1.4) state.fetzen.splice(i, 1);
    }
    // Dohlen kreisen in der Ferne – ab und zu ruft eine.
    if (state.dohlen.length < 3 && Math.random() < dt * 0.08) {
      state.dohlen.push({ cx: 0.15 + Math.random() * 0.7, cy: 0.12 + Math.random() * 0.4, r: 0.04 + Math.random() * 0.07, w: Math.random() * TAU, v: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), leben: 9 + Math.random() * 8 });
      if (state.phase !== "bereit" && !state.endet && Math.random() < 0.4) ton("seilschaft.dohle", { laut: 0.18, hoehe: 1.15 + Math.random() * 0.3 }, 3000);
    }
    for (let i = state.dohlen.length - 1; i >= 0; i -= 1) {
      const d = state.dohlen[i];
      d.w += d.v * dt;
      d.leben -= dt;
      if (d.leben <= 0) state.dohlen.splice(i, 1);
    }
  }

  // Wie die zwei gerade im Bild sind – der Kern kennt nur den Winkel. Am
  // Haken hängt einer kopfoben, wer schwingt, liegt mit dem Kopf zum Anker.
  function koerperTakt(dt, sofort = false) {
    const S = state.S;
    if (!S || state.fall) return;
    const p = kern.lage(S);
    const i = schwinger();
    const steht = !S.laeuft;
    const ziel = [];
    ziel[i] = { x: p.x, y: p.y, w: steht ? Math.PI / 2 : S.theta + Math.PI };
    // Am Anker: Er hängt unter dem Haken und lehnt sich gegen den Zug.
    const zug = Math.cos(S.theta);
    const ab = ankerBild();
    ziel[1 - i] = { x: ab.x - zug * 0.12, y: ab.y - 0.32, w: Math.PI / 2 - zug * 0.22 * (steht ? 0 : 1) + ab.phi * 0.5 };
    for (const j of [0, 1]) {
      const k = state.koerper[j];
      const z = ziel[j];
      if (!k || sofort) { state.koerper[j] = { ...z }; continue; }
      // Wer eben eingeklinkt hat, schnappt kurz an den Haken; die Drehung
      // des Körpers folgt weich.
      const f = 1 - Math.exp(-dt * (j === i ? 40 : 18));
      k.x += (z.x - k.x) * f;
      k.y += (z.y - k.y) * f;
      k.w += wrap(z.w - k.w) * (1 - Math.exp(-dt * 16));
    }
  }

  function fallTakt(dt) {
    const f = state.fall;
    if (!f) return;
    for (const k of [f.a, f.b]) {
      k.vy -= 9.81 * dt;
      k.vx *= Math.exp(-0.4 * dt);
      k.x += k.vx * dt;
      k.y += k.vy * dt;
    }
    // Das Seil zwischen ihnen: Mehr als eine Seillänge geht es nicht auseinander.
    const dx = f.b.x - f.a.x;
    const dy = f.b.y - f.a.y;
    const d = Math.hypot(dx, dy);
    if (d > K.L) {
      const n = { x: dx / d, y: dy / d };
      const zu = (d - K.L) / 2;
      f.a.x += n.x * zu; f.a.y += n.y * zu;
      f.b.x -= n.x * zu; f.b.y -= n.y * zu;
      const rel = (f.b.vx - f.a.vx) * n.x + (f.b.vy - f.a.vy) * n.y;
      if (rel > 0) {
        f.a.vx += n.x * rel / 2; f.a.vy += n.y * rel / 2;
        f.b.vx -= n.x * rel / 2; f.b.vy -= n.y * rel / 2;
      }
    }
  }

  // Die Kamera folgt dem Anker – im Sturz bleibt sie stehen. Vor dem Start
  // schaut sie zwischen den Gipfel und den ersten Haken, und solange der
  // erste Haken der Anker ist, bleiben Gipfel und Kreuz im Bild.
  function kameraTakt(dt, sofort = false) {
    const S = state.S;
    if (!S || state.fall) return;
    const A = anker();
    const ziel = { x: A.x, y: A.y + (!S.laeuft ? 2.2 : S.k === 0 ? 1.6 : -0.4) };
    const f = sofort ? 1 : 1 - Math.exp(-dt * 4.5);
    state.kam.x += (ziel.x - state.kam.x) * f;
    state.kam.y += (ziel.y - state.kam.y) * f;
  }

  function klangTakt() {
    const S = state.S;
    if (!S || state.endet || !S.laeuft) { klBroeckeln?.laut(0); return; }
    const h = kern.haelt(S);
    klBroeckeln?.laut(h < 0.4 ? (0.4 - h) * 1.6 : 0);
    // Oben am Gipfel pfeift der Wind, weiter unten wird es ruhiger.
    klWind?.laut(0.25 + clamp(0.25 + state.kam.y / 400, 0, 0.25));
    // Ganz unten in der Bahn, wo er am schnellsten ist: ein Rauschen.
    const unten = Math.sin(S.theta) < -0.97;
    if (unten && !state.unten) ton("seilschaft.schwung", { laut: 0.3, hoehe: 0.9 + Math.random() * 0.2 }, 300);
    state.unten = unten;
  }

  function takt(dt, strecke = dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(strecke);
    // Während sie fallen, läuft die Uhr weiter: So sieht man den Sturz beim
    // Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.uhr += dt;
    nebenbei(dt);
    koerperTakt(dt);
    fallTakt(dt);
    kameraTakt(dt);
    klangTakt();
    if (state.phase === "spiel" && !state.endet && state.S.laeuft) gegner?.takt(state.punkte, ort(1));
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const strecke = Math.max(0, dt - voraus);
    voraus = 0;
    messen();
    takt(dt, strecke);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "ssf-platz");
    feld = shell.el("div", "ssf-feld");
    canvas = document.createElement("canvas");
    canvas.className = "ssf-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");

    // Der Hinweis vor dem ersten Tipp: zwei Ringe, die aufgehen – tippen.
    tippZeichen = shell.el("span", "ssf-tipp");
    tippZeichen.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    ["ssf-tipp-ring", "ssf-tipp-ring is-spaet"].forEach((klasse) => {
      const kreis = document.createElementNS(ns, "circle");
      kreis.setAttribute("class", klasse);
      kreis.setAttribute("cx", "32");
      kreis.setAttribute("cy", "32");
      kreis.setAttribute("r", "14");
      kreis.setAttribute("fill", "none");
      kreis.setAttribute("stroke", "#ffffff");
      kreis.setAttribute("stroke-width", "4");
      svg.append(kreis);
    });
    const punkt = document.createElementNS(ns, "circle");
    punkt.setAttribute("cx", "32");
    punkt.setAttribute("cy", "32");
    punkt.setAttribute("r", "8");
    punkt.setAttribute("fill", "#ffffff");
    svg.append(punkt);
    tippZeichen.append(svg);
    feld.append(tippZeichen);
    platz.append(feld);
    return platz;
  }

  // view.s: Bildpunkte je Meter. Hochkant passt eine Kreisbahn samt Beinen
  // in die Breite, quer reicht die Höhe für den Anker, seine Bahn und den
  // nächsten Haken darüber.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, s: 30, cx: 0, cy: 0, hochkant: true };
  let lager = {};               // was vorgemalt ist (Himmel, Berge, Wolkenmeer, Sprites)
  let wand = new Map();         // vorgemalte Stücke der Wand (je SEG Meter)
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
    view.hochkant = cssH >= cssW;
    const hoch = cssH - frei;
    const sCss = Math.min((0.92 * cssW) / (2 * K.L + 2.2), hoch / ((view.hochkant ? 4.3 : 2.8) * K.L));
    view.s = sCss * dpr;
    view.cx = view.W / 2;
    // Es geht hinunter: Der Anker steht im oberen Teil, darunter ist mehr Platz.
    view.cy = (frei + hoch * 0.4) * dpr;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    lager = {};
    wand = new Map();
    tippStellen();
  }

  // Ein Punkt der Welt (m) im Bild (Bildpunkte).
  const X = (x) => view.cx + (x - state.kam.x) * view.s;
  const Y = (y) => view.cy - (y - state.kam.y) * view.s;

  // Der Tipp-Hinweis sitzt vor dem Start über ihr.
  function tippStellen() {
    if (!tippZeichen || !state.S) return;
    const p = kern.lage(state.S);
    tippZeichen.style.left = `${(X(p.x + 1.5) / view.dpr).toFixed(1)}px`;
    tippZeichen.style.top = `${(Y(p.y + 0.2) / view.dpr).toFixed(1)}px`;
  }

  // ---------------------------------------------------------------------------
  // Farben
  // ---------------------------------------------------------------------------
  const rgb = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const misch = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  // Ein Zufall für das Bild, der für dieselbe Zahl immer dasselbe gibt.
  function wurf(n) {
    let s = (n * 2654435761) >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const leinwand = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  // Wie hoch die Sonne steht: Mit jedem Meter hinunter vergeht Zeit – es wird
  // heller und wärmer.
  const tag = () => clamp(-state.kam.y / 260, 0, 1);

  // ---------------------------------------------------------------------------
  // Vorgemalt: der Himmel – neu gemalt, wenn es merklich heller wurde
  // ---------------------------------------------------------------------------
  const HIMMEL_STUFEN = 24;
  function himmelMalen(stufe) {
    const k = stufe / HIMMEL_STUFEN;
    const c = leinwand(view.W, view.H);
    const h = c.getContext("2d");
    const H = view.H;
    const oben = misch([22, 30, 78], [52, 104, 170], k);
    const mitte = misch([116, 84, 140], [128, 168, 214], k);
    const tief = misch([238, 140, 120], [246, 196, 160], k);
    const saum = misch([255, 206, 150], [255, 236, 196], k);
    const verlauf = h.createLinearGradient(0, 0, 0, H);
    verlauf.addColorStop(0, rgb(oben));
    verlauf.addColorStop(0.42, rgb(mitte));
    verlauf.addColorStop(0.72, rgb(tief));
    verlauf.addColorStop(0.86, rgb(saum));
    verlauf.addColorStop(1, rgb(misch(saum, [255, 255, 255], 0.3)));
    h.fillStyle = verlauf;
    h.fillRect(0, 0, view.W, H);
    // Die Sonne geht rechts hinter den Gipfeln auf – sie steigt, während die
    // zwei hinuntersteigen.
    const sx = view.W * (view.hochkant ? 0.84 : 0.8);
    const sy = H * (0.74 - 0.2 * k);
    const r = Math.max(view.W, H) * 0.55;
    const glut = h.createRadialGradient(sx, sy, 0, sx, sy, r);
    glut.addColorStop(0, "rgba(255,246,214,0.95)");
    glut.addColorStop(0.06, "rgba(255,226,170,0.75)");
    glut.addColorStop(0.25, "rgba(255,180,130,0.32)");
    glut.addColorStop(1, "rgba(255,160,120,0)");
    h.fillStyle = glut;
    h.fillRect(0, 0, view.W, H);
    h.fillStyle = "rgba(255,252,236,1)";
    h.beginPath();
    h.arc(sx, sy, Math.max(view.W, H) * 0.018, 0, TAU);
    h.fill();
    // Strahlen, die von der Sonne aus über den Himmel fächern.
    const zs = wurf(3);
    h.save();
    h.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i += 1) {
      const w = Math.PI + 0.25 + zs() * 1.1;
      const breite = 0.03 + zs() * 0.05;
      const lang = r * (1.2 + zs());
      const strahl = h.createLinearGradient(sx, sy, sx + Math.cos(w) * lang, sy + Math.sin(w) * lang);
      strahl.addColorStop(0, `rgba(255,220,170,${(0.1 + zs() * 0.08).toFixed(3)})`);
      strahl.addColorStop(1, "rgba(255,200,160,0)");
      h.fillStyle = strahl;
      h.beginPath();
      h.moveTo(sx, sy);
      h.lineTo(sx + Math.cos(w - breite) * lang, sy + Math.sin(w - breite) * lang);
      h.lineTo(sx + Math.cos(w + breite) * lang, sy + Math.sin(w + breite) * lang);
      h.closePath();
      h.fill();
    }
    h.restore();
    // Ein paar letzte Sterne oben, solange es noch dämmert.
    if (k < 0.6) {
      const z = wurf(7);
      for (let i = 0; i < 60; i += 1) {
        const y = z() * H * 0.35;
        h.fillStyle = `rgba(255,255,255,${((1 - y / (H * 0.35)) * (0.6 - k) * z()).toFixed(3)})`;
        h.fillRect(z() * view.W, y, view.dpr * 1.2, view.dpr * 1.2);
      }
    }
    return c;
  }

  // Die fernen Gipfel im Alpenglühen: zwei Ketten, die hintere blasser.
  function bergeMalen() {
    const W = view.W;
    const Hh = Math.round(view.H * 0.5);
    const c = leinwand(W, Hh);
    const h = c.getContext("2d");
    const kette = (seed, basis, hoehe, zacken, licht, schatten, schnee, dunst) => {
      const z = wurf(seed);
      const pts = [];
      let x = -W * 0.05;
      let y = basis - hoehe * (0.3 + z() * 0.4);
      pts.push([x, y]);
      while (x < W * 1.05) {
        x += W * (0.025 + z() * 0.05) / zacken;
        const gipfel = z() < 0.18;
        y = clamp(y + (z() - 0.5) * hoehe * (gipfel ? 0.9 : 0.45), basis - hoehe, basis - hoehe * 0.15);
        pts.push([x, y]);
      }
      // Der Körper: Licht von rechts, die Flanken nach links im Schatten.
      h.beginPath();
      h.moveTo(-W * 0.05, Hh);
      pts.forEach(([px, py]) => h.lineTo(px, py));
      h.lineTo(W * 1.05, Hh);
      h.closePath();
      const v = h.createLinearGradient(0, basis - hoehe, 0, Hh);
      v.addColorStop(0, rgb(schatten));
      v.addColorStop(1, rgb(misch(schatten, dunst, 0.75)));
      h.fillStyle = v;
      h.fill();
      // Die Flanken, die zur Sonne schauen, glühen; oben liegt Schnee.
      for (let i = 1; i < pts.length; i += 1) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        if (y1 < y0) continue;   // hinauf nach rechts: Schattenseite
        const tiefe = hoehe * (0.25 + z() * 0.3);
        h.beginPath();
        h.moveTo(x0, y0);
        h.lineTo(x1, y1);
        h.lineTo(x1 - (x1 - x0) * 0.2, y1 + tiefe);
        h.lineTo(x0 + (x1 - x0) * 0.15, y0 + tiefe * 1.1);
        h.closePath();
        const g2 = h.createLinearGradient(0, y0, 0, y0 + tiefe);
        g2.addColorStop(0, rgb(schnee));
        g2.addColorStop(0.35, rgb(licht, 0.9));
        g2.addColorStop(1, rgb(licht, 0));
        h.fillStyle = g2;
        h.fill();
      }
      // Ein feiner, heller Grat.
      h.strokeStyle = rgb(schnee, 0.55);
      h.lineWidth = view.dpr;
      h.beginPath();
      pts.forEach(([px, py], i) => (i ? h.lineTo(px, py) : h.moveTo(px, py)));
      h.stroke();
    };
    kette(11, Hh * 0.78, Hh * 0.62, 0.8, [246, 150, 150], [128, 104, 150], [255, 214, 206], [214, 160, 170]);
    kette(23, Hh * 0.98, Hh * 0.5, 1.2, [255, 140, 110], [86, 70, 116], [255, 196, 176], [190, 140, 160]);
    return c;
  }

  // Das Wolkenmeer, angeleuchtet von der Seite – breiter als das Bild, es zieht.
  function meerMalen() {
    const W = Math.round(view.W * 1.5);
    const Hh = Math.round(view.H * 0.42);
    const c = leinwand(W, Hh);
    const h = c.getContext("2d");
    const z = wurf(31);
    const grund = h.createLinearGradient(0, 0, 0, Hh);
    grund.addColorStop(0, "rgba(238,190,196,0)");
    grund.addColorStop(0.18, "rgba(236,196,204,0.9)");
    grund.addColorStop(1, "rgba(214,190,222,1)");
    h.fillStyle = grund;
    h.fillRect(0, Hh * 0.12, W, Hh);
    const r0 = view.H * 0.05;
    for (let reihe = 0; reihe < 4; reihe += 1) {
      const y = Hh * (0.12 + reihe * 0.13);
      for (let x = -r0; x < W + r0; x += r0 * (0.7 + z() * 0.8)) {
        const r = r0 * (0.7 + z() * 0.9) * (1 + reihe * 0.25);
        // Gekachelt: was rechts hinausragt, kommt links wieder herein.
        for (const dx of [0, -W, W]) {
          const cx = x + dx;
          if (cx < -r * 2 || cx > W + r * 2) continue;
          const v = h.createRadialGradient(cx + r * 0.3, y - r * 0.35, r * 0.1, cx, y, r);
          v.addColorStop(0, `rgba(255,238,226,${0.95 - reihe * 0.12})`);
          v.addColorStop(0.55, `rgba(246,200,206,${0.85 - reihe * 0.12})`);
          v.addColorStop(1, "rgba(220,186,214,0)");
          h.fillStyle = v;
          h.beginPath();
          h.arc(cx, y, r, 0, TAU);
          h.fill();
        }
      }
    }
    return c;
  }

  // Kleine Bilder, die oft vorkommen: Glanz, Wolkenfetzen, Edelweiss, Fels.
  function glanzMalen(farbe) {
    const n = 64;
    const c = leinwand(n * 2, n * 2);
    const h = c.getContext("2d");
    const v = h.createRadialGradient(n, n, 0, n, n, n);
    v.addColorStop(0, rgb(farbe, 0.95));
    v.addColorStop(0.25, rgb(farbe, 0.45));
    v.addColorStop(1, rgb(farbe, 0));
    h.fillStyle = v;
    h.fillRect(0, 0, n * 2, n * 2);
    return c;
  }

  function fetzenMalen(art) {
    const w = 320;
    const hh = 120;
    const c = leinwand(w, hh);
    const h = c.getContext("2d");
    const z = wurf(50 + art);
    for (let i = 0; i < 9; i += 1) {
      const x = w * (0.15 + z() * 0.7);
      const y = hh * (0.4 + z() * 0.25);
      const r = hh * (0.18 + z() * 0.22);
      const v = h.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
      v.addColorStop(0, "rgba(255,240,236,0.7)");
      v.addColorStop(1, "rgba(250,220,226,0)");
      h.fillStyle = v;
      h.beginPath();
      h.arc(x, y, r, 0, TAU);
      h.fill();
    }
    return c;
  }

  function edelweissMalen() {
    const n = 96;
    const c = leinwand(n, n);
    const h = c.getContext("2d");
    h.translate(n / 2, n / 2);
    // Ein Polster aus Grün darunter.
    h.fillStyle = "rgba(92,128,70,0.9)";
    for (let i = 0; i < 5; i += 1) {
      const w = -Math.PI / 2 + (i - 2) * 0.5;
      h.beginPath();
      h.ellipse(Math.cos(w) * n * 0.16, Math.sin(w) * -n * 0.12 + n * 0.12, n * 0.07, n * 0.16, w + Math.PI / 2, 0, TAU);
      h.fill();
    }
    // Die wolligen Hochblätter, ein Stern.
    for (let i = 0; i < 9; i += 1) {
      const w = (i / 9) * TAU;
      h.save();
      h.rotate(w);
      const v = h.createLinearGradient(0, 0, 0, -n * 0.38);
      v.addColorStop(0, "#fbfaf2");
      v.addColorStop(1, "#d9dccb");
      h.fillStyle = v;
      h.beginPath();
      h.moveTo(-n * 0.06, 0);
      h.quadraticCurveTo(-n * 0.08, -n * 0.25, 0, -n * 0.38);
      h.quadraticCurveTo(n * 0.08, -n * 0.25, n * 0.06, 0);
      h.closePath();
      h.fill();
      h.restore();
    }
    // Die gelben Köpfchen in der Mitte.
    h.fillStyle = "#e8c23c";
    for (let i = 0; i < 6; i += 1) {
      const w = (i / 6) * TAU;
      h.beginPath();
      h.arc(Math.cos(w) * n * 0.06, Math.sin(w) * n * 0.06, n * 0.045, 0, TAU);
      h.fill();
    }
    h.fillStyle = "#c99a20";
    h.beginPath();
    h.arc(0, 0, n * 0.045, 0, TAU);
    h.fill();
    return c;
  }

  // Eine Felsnase: ein Klotz, der aus der Wand ragt, Licht von rechts oben.
  function felsMalen(art) {
    const n = 128;
    const c = leinwand(n, n);
    const h = c.getContext("2d");
    const z = wurf(70 + art);
    h.translate(n / 2, n / 2);
    const pts = [];
    const ecken = 7 + Math.floor(z() * 3);
    for (let i = 0; i < ecken; i += 1) {
      const w = (i / ecken) * TAU + z() * 0.3;
      const r = n * (0.36 + z() * 0.1);
      pts.push([Math.cos(w) * r, Math.sin(w) * r]);
    }
    const pfad = (dx = 0, dy = 0, k = 1) => {
      h.beginPath();
      pts.forEach(([x, y], i) => (i ? h.lineTo(x * k + dx, y * k + dy) : h.moveTo(x * k + dx, y * k + dy)));
      h.closePath();
    };
    // Der Schatten, den sie nach links unten wirft.
    h.fillStyle = "rgba(30,16,40,0.45)";
    pfad(-n * 0.1, n * 0.12, 1.02);
    h.fill();
    const v = h.createLinearGradient(n * 0.3, -n * 0.35, -n * 0.3, n * 0.35);
    v.addColorStop(0, "#f2c7a6");
    v.addColorStop(0.45, "#b08a8c");
    v.addColorStop(1, "#4e3e58");
    h.fillStyle = v;
    pfad();
    h.fill();
    // Kanten und eine helle Fläche oben rechts.
    h.fillStyle = "rgba(255,226,196,0.45)";
    pfad(n * 0.05, -n * 0.06, 0.55);
    h.fill();
    h.strokeStyle = "rgba(40,24,48,0.7)";
    h.lineWidth = n * 0.025;
    pfad();
    h.stroke();
    h.strokeStyle = "rgba(60,36,60,0.5)";
    h.lineWidth = n * 0.015;
    h.beginPath();
    h.moveTo(-n * 0.2, -n * 0.05);
    h.lineTo(n * 0.05, n * 0.08);
    h.lineTo(n * 0.12, n * 0.3);
    h.stroke();
    return c;
  }

  const SPRITE_W = 64;
  function sprite(name, malen) {
    if (!lager[name]) lager[name] = malen();
    return lager[name];
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt: die Wand, Stück für Stück (SEG Meter hoch)
  // ---------------------------------------------------------------------------
  const SEG = 10;
  const WAND_X = 12;         // so breit (± m) ist ein Stück Wand
  const SOCKEL = -0.85;      // hier steht sie am Anfang, zuoberst auf dem Gipfel

  // Der Gipfel: eine Kuppe, die zu beiden Seiten abfällt – darüber nur Himmel.
  const gipfelY = (x) => SOCKEL - 0.03 * x * x - 0.00004 * x * x * x * x;
  // Die Kuppe als Pfad (für Clip und Schnee): von links unten über den Gipfel
  // nach rechts unten.
  function kuppe(h, cx, cy, breitX, unten) {
    h.beginPath();
    h.moveTo(cx(-breitX), cy(unten));
    for (let x = -breitX; x <= breitX + 1e-9; x += 0.25) h.lineTo(cx(x), cy(gipfelY(x)));
    h.lineTo(cx(breitX), cy(unten));
    h.closePath();
  }

  function wandStueck(i) {
    if (wand.has(i)) return wand.get(i);
    const R = state.S.R;
    const s = view.s;
    const breitX = WAND_X;
    const y0 = i * SEG;
    const y1 = y0 + SEG;
    // Reicht das Stück an den Gipfel, schneidet ihn die Kuppe oben ab.
    const gipfel = y1 > gipfelY(breitX);
    // Zwei Bildpunkte mehr als das Stück hoch ist, und auch die voll gemalt:
    // Die Stücke überlappen, sonst bliebe zwischen ihnen eine helle Naht.
    const c = leinwand(breitX * 2 * s, Math.ceil(SEG * s) + 2);
    const h = c.getContext("2d");
    const cx = (x) => (x + breitX) * s;
    const cy = (y) => (y1 - y) * s;
    const hoch = clamp(-y1 / 260, 0, 1);

    // Die Umrisse des Pfeilers in diesem Stück.
    const schritt = 0.25;
    const links = [];
    const rechts = [];
    for (let y = y0 - schritt; y <= y1 + schritt; y += schritt) {
      links.push([kern.kante(R, y, -1), y]);
      rechts.push([kern.kante(R, y, 1), y]);
    }
    h.save();
    h.beginPath();
    links.forEach(([x, y], k) => (k ? h.lineTo(cx(x), cy(y)) : h.moveTo(cx(x), cy(y))));
    for (let k = rechts.length - 1; k >= 0; k -= 1) h.lineTo(cx(rechts[k][0]), cy(rechts[k][1]));
    h.closePath();
    h.clip();
    if (gipfel) { kuppe(h, cx, cy, breitX, y0 - 1); h.clip(); }

    // Der Fels in Streifen: links im Schatten (kühl), rechts im Morgenlicht.
    const schattenF = misch([70, 62, 98], [92, 80, 104], hoch);
    const mitteF = misch([132, 112, 132], [156, 132, 128], hoch);
    const lichtF = misch([214, 150, 132], [236, 180, 128], hoch);
    const saumF = misch([255, 198, 160], [255, 226, 170], hoch);
    const STREIF = 0.2;
    for (let y = y0 - 2 * STREIF; y < y1; y += STREIF) {
      const xl = kern.kante(R, y + STREIF / 2, -1);
      const xr = kern.kante(R, y + STREIF / 2, 1);
      const v = h.createLinearGradient(cx(xl), 0, cx(xr), 0);
      v.addColorStop(0, rgb(misch(schattenF, [30, 24, 50], 0.35)));
      v.addColorStop(0.12, rgb(schattenF));
      v.addColorStop(0.45, rgb(mitteF));
      v.addColorStop(0.82, rgb(lichtF));
      v.addColorStop(0.95, rgb(saumF));
      v.addColorStop(1, rgb(misch(saumF, lichtF, 0.6)));
      h.fillStyle = v;
      h.fillRect(cx(xl) - 2, cy(y + STREIF) - 1, cx(xr) - cx(xl) + 4, STREIF * s + 2);
    }

    // Flecken, Platten und Risse – auch die der Nachbarstücke, soweit sie
    // hereinragen: So gibt es keine Naht.
    const breit = 1.15 * K.L;
    for (let j = i - 1; j <= i + 1; j += 1) {
      const z = wurf(9001 + j * 131 + Math.round(R.ph[0] * 1000));
      const ya = j * SEG;
      // Grosse, weiche Flecken: mal heller, mal dunkler Granit.
      for (let n = 0; n < 6; n += 1) {
        const py = ya + z() * SEG;
        const px = kern.mitte(R, py) + (z() - 0.5) * 2 * breit;
        const r = (1.5 + z() * 2.5) * s;
        const hell = z() < 0.5;
        const v = h.createRadialGradient(cx(px), cy(py), 0, cx(px), cy(py), r);
        v.addColorStop(0, hell ? "rgba(255,232,214,0.12)" : "rgba(34,20,52,0.14)");
        v.addColorStop(1, hell ? "rgba(255,232,214,0)" : "rgba(34,20,52,0)");
        h.fillStyle = v;
        h.fillRect(cx(px) - r, cy(py) - r, r * 2, r * 2);
      }
      // Platten: unregelmässige Vielecke. Kanten, die zur Sonne schauen
      // (rechts oben), haben Licht; die unteren werfen einen Schatten.
      for (let n = 0; n < 16; n += 1) {
        const py = ya + z() * SEG;
        const px = kern.mitte(R, py) + (z() - 0.5) * 2 * breit;
        const r0 = 0.45 + z() * 1.2;
        const ecken = 5 + Math.floor(z() * 3);
        const dreh = z() * TAU;
        const pts = [];
        for (let e = 0; e < ecken; e += 1) {
          const w = dreh + (e / ecken) * TAU + (z() - 0.5) * 0.5;
          const r = r0 * (0.65 + z() * 0.45);
          pts.push([px + Math.cos(w) * r * 1.25, py + Math.sin(w) * r * 0.8]);
        }
        h.beginPath();
        pts.forEach(([x, y], k) => (k ? h.lineTo(cx(x), cy(y)) : h.moveTo(cx(x), cy(y))));
        h.closePath();
        const ton = z();
        h.fillStyle = ton < 0.45 ? `rgba(255,236,222,${(0.05 + z() * 0.07).toFixed(3)})` : `rgba(36,22,52,${(0.06 + z() * 0.08).toFixed(3)})`;
        h.fill();
        for (let e = 0; e < ecken; e += 1) {
          const [x0, y0] = pts[e];
          const [x1, y1] = pts[(e + 1) % ecken];
          // Die Normale der Kante nach aussen (die Ecken laufen gegen den Uhrzeiger).
          const l = Math.hypot(x1 - x0, y1 - y0) || 1;
          const nx = (y1 - y0) / l;
          const ny = -(x1 - x0) / l;
          const licht = nx * 0.6 + ny * 0.8;
          if (licht > 0.3) {
            h.strokeStyle = `rgba(255,228,204,${(0.1 + licht * 0.22).toFixed(3)})`;
            h.lineWidth = Math.max(1, 0.035 * s);
          } else if (licht < -0.3) {
            h.strokeStyle = `rgba(24,12,38,${(0.08 - licht * 0.22).toFixed(3)})`;
            h.lineWidth = Math.max(1, 0.055 * s);
          } else continue;
          h.beginPath();
          h.moveTo(cx(x0), cy(y0));
          h.lineTo(cx(x1), cy(y1));
          h.stroke();
        }
      }
      // Risse: lang, meist senkrecht, manchmal verzweigt, mit hellem Rand.
      h.lineCap = "round";
      h.lineJoin = "round";
      for (let n = 0; n < 6; n += 1) {
        let x = kern.mitte(R, ya) + (z() - 0.5) * 2 * breit;
        let y = ya + z() * SEG;
        const laenge = 2 + z() * 5;
        const neig = (z() - 0.5) * 0.5;
        const pts = [[x, y]];
        for (let l = 0; l < laenge; l += 0.35) {
          x += neig * 0.35 + (z() - 0.5) * 0.28;
          y -= 0.35;
          pts.push([x, y]);
        }
        const breite = (0.035 + z() * 0.05) * s;
        const zug = (dx) => {
          h.beginPath();
          pts.forEach(([px, py], k) => (k ? h.lineTo(cx(px + dx), cy(py)) : h.moveTo(cx(px + dx), cy(py))));
          h.stroke();
        };
        h.strokeStyle = "rgba(255,222,198,0.3)";
        h.lineWidth = Math.max(1, breite * 0.6);
        zug(0.05);
        h.strokeStyle = "rgba(22,10,34,0.7)";
        h.lineWidth = Math.max(1, breite);
        zug(0);
      }
      // Bänder mit Schnee darauf – wenige.
      for (let n = 0; n < 2; n += 1) {
        const py = ya + z() * SEG;
        const px = kern.mitte(R, py) + (z() - 0.5) * 2 * breit;
        const w = 0.5 + z() * 1.3;
        h.fillStyle = "rgba(26,14,40,0.45)";
        h.beginPath();
        h.ellipse(cx(px), cy(py - 0.06), (w / 2) * s, 0.08 * s, 0, 0, TAU);
        h.fill();
        h.fillStyle = "rgba(250,248,255,0.95)";
        h.beginPath();
        h.moveTo(cx(px - w / 2), cy(py));
        h.quadraticCurveTo(cx(px), cy(py + 0.18 + z() * 0.08), cx(px + w / 2), cy(py));
        h.quadraticCurveTo(cx(px), cy(py - 0.05), cx(px - w / 2), cy(py));
        h.fill();
      }
      // Flechten: wenige gelbgrüne Flecken.
      for (let n = 0; n < 3; n += 1) {
        const py = ya + z() * SEG;
        const px = kern.mitte(R, py) + (z() - 0.5) * 2 * breit;
        h.fillStyle = z() < 0.6 ? "rgba(186,184,86,0.26)" : "rgba(222,150,72,0.24)";
        for (let m = 0; m < 5; m += 1) {
          h.beginPath();
          h.arc(cx(px + (z() - 0.5) * 0.4), cy(py + (z() - 0.5) * 0.3), (0.03 + z() * 0.07) * s, 0, TAU);
          h.fill();
        }
      }
    }
    // Körnung: Feldspat und Glimmer.
    const zk = wurf(4242 + i * 17);
    const viele = Math.round(SEG * 2 * WAND_X * 6);
    for (let n = 0; n < viele; n += 1) {
      const px = (zk() - 0.5) * 2 * WAND_X;
      const py = y0 + zk() * SEG;
      const gr = (0.025 + zk() * 0.04) * s;
      h.fillStyle = zk() < 0.55 ? `rgba(255,240,230,${(0.12 + zk() * 0.2).toFixed(3)})` : `rgba(30,18,44,${(0.12 + zk() * 0.2).toFixed(3)})`;
      h.fillRect(cx(px), cy(py), gr, gr);
    }
    h.restore();

    // Die Kanten: rechts ein heller Saum (Sonne), links eine dunkle Linie –
    // am Gipfel nur bis zur Kuppe.
    h.save();
    if (gipfel) { kuppe(h, cx, cy, breitX, y0 - 1); h.clip(); }
    h.lineJoin = "round";
    h.strokeStyle = rgb(misch(saumF, [255, 255, 255], 0.3), 0.85);
    h.lineWidth = Math.max(1.5, 0.08 * s);
    h.beginPath();
    rechts.forEach(([x, y], k) => (k ? h.lineTo(cx(x), cy(y)) : h.moveTo(cx(x), cy(y))));
    h.stroke();
    h.strokeStyle = "rgba(26,16,44,0.7)";
    h.lineWidth = Math.max(1, 0.06 * s);
    h.beginPath();
    links.forEach(([x, y], k) => (k ? h.lineTo(cx(x), cy(y)) : h.moveTo(cx(x), cy(y))));
    h.stroke();
    h.restore();

    // Zuoberst: der Schnee auf der Kuppe, auf dem sie steht.
    if (gipfel) gipfelMalen(h, cx, cy, s, breitX, y0, links, rechts);
    const stueck = { c, y1, breitX };
    wand.set(i, stueck);
    return stueck;
  }

  // Der Gipfel: Schnee auf der Kuppe, so weit der Pfeiler reicht – auf der
  // Sonnenseite (rechts) warm, links bläulich im Schatten, oben eine helle
  // Wächte. Darunter ein paar Flecken Schnee in den Absätzen.
  function gipfelMalen(h, cx, cy, s, breitX, y0, links, rechts) {
    const z = wurf(777);
    h.save();
    h.beginPath();
    links.forEach(([x, y], k) => (k ? h.lineTo(cx(x), cy(y)) : h.moveTo(cx(x), cy(y))));
    for (let k = rechts.length - 1; k >= 0; k -= 1) h.lineTo(cx(rechts[k][0]), cy(rechts[k][1]));
    h.closePath();
    h.clip();
    kuppe(h, cx, cy, breitX, y0 - 1);
    h.clip();
    // Die Schneehaube: oben dick, zu den Kanten hin dünner.
    const dicke = (x) => 0.42 * Math.exp(-(x * x) / 30) + 0.12;
    h.beginPath();
    for (let x = -breitX; x <= breitX + 1e-9; x += 0.25) h.lineTo(cx(x), cy(gipfelY(x) + 0.05));
    for (let x = breitX; x >= -breitX - 1e-9; x -= 0.25) {
      const wellig = 0.05 * Math.sin(x * 3.1) + 0.04 * Math.sin(x * 7.3);
      h.lineTo(cx(x), cy(gipfelY(x) - dicke(x) - wellig));
    }
    h.closePath();
    const quer = h.createLinearGradient(cx(-5), 0, cx(5), 0);
    quer.addColorStop(0, "#c9cdec");
    quer.addColorStop(0.45, "#f1eefb");
    quer.addColorStop(0.8, "#fff3ea");
    quer.addColorStop(1, "#ffe1cc");
    h.fillStyle = quer;
    h.fill();
    // Unter der Haube ein Schatten auf dem Fels.
    h.strokeStyle = "rgba(40,24,64,0.35)";
    h.lineWidth = Math.max(1, 0.07 * s);
    h.beginPath();
    for (let x = -breitX; x <= breitX + 1e-9; x += 0.25) {
      const wellig = 0.05 * Math.sin(x * 3.1) + 0.04 * Math.sin(x * 7.3);
      const py = cy(gipfelY(x) - dicke(x) - wellig - 0.04);
      if (x === -breitX) h.moveTo(cx(x), py); else h.lineTo(cx(x), py);
    }
    h.stroke();
    // Flecken Schnee in den Absätzen gleich unter dem Gipfel.
    for (let n = 0; n < 9; n += 1) {
      const x = (z() - 0.5) * 9;
      const y = gipfelY(x) - 0.8 - z() * 4.5;
      const w = 0.4 + z() * 1.1;
      h.fillStyle = "rgba(244,242,255,0.9)";
      h.beginPath();
      h.moveTo(cx(x - w / 2), cy(y));
      h.quadraticCurveTo(cx(x), cy(y + 0.16 + z() * 0.08), cx(x + w / 2), cy(y));
      h.quadraticCurveTo(cx(x), cy(y - 0.05), cx(x - w / 2), cy(y));
      h.fill();
    }
    h.restore();
    // Die Wächte: ein heller Grat, wo die Sonne hinscheint.
    h.save();
    h.beginPath();
    links.forEach(([x, y], k) => (k ? h.lineTo(cx(x), cy(y)) : h.moveTo(cx(x), cy(y))));
    for (let k = rechts.length - 1; k >= 0; k -= 1) h.lineTo(cx(rechts[k][0]), cy(rechts[k][1]));
    h.closePath();
    h.clip();
    h.lineCap = "round";
    h.strokeStyle = "rgba(255,250,240,0.95)";
    h.lineWidth = Math.max(1.5, 0.07 * s);
    h.beginPath();
    for (let x = -breitX; x <= breitX + 1e-9; x += 0.25) {
      if (x === -breitX) h.moveTo(cx(x), cy(gipfelY(x) + 0.02)); else h.lineTo(cx(x), cy(gipfelY(x) + 0.02));
    }
    h.stroke();
    h.restore();
  }

  // Das Gipfelkreuz neben ihr – Holz, die Sonnenseite golden. Es ragt über
  // das Stück Wand hinaus und wird darum jedes Bild gemalt (wenige Striche).
  let kreuzX = null;
  function kreuzOrt() {
    if (kreuzX !== null) return kreuzX;
    const R = state.S.R;
    kreuzX = [-2.3, 2.3, -1.7, 1.7].find((x) => {
      const y = gipfelY(x);
      return x > kern.kante(R, y, -1) + 0.7 && x < kern.kante(R, y, 1) - 0.7;
    }) ?? 2.3;
    return kreuzX;
  }
  // Das Gipfelkreuz: Lärchenbalken, die Sonnenseite glüht, in der Mitte ein
  // Strahlenkranz aus Messing, der im Morgenlicht blinkt.
  function zeichneKreuz(t) {
    const s = view.s;
    const x = kreuzOrt();
    const fuss = gipfelY(x);
    if (Y(fuss + 2.6) > view.H || Y(fuss) < 0) return;
    const pb = 0.16, bb = 0.14, oben = fuss + 2.45, quer = fuss + 1.8, arm = 0.64;
    const kante = Math.max(1, 0.04 * s);
    // Der Schatten auf dem Schnee, nach links weg von der Sonne.
    g.fillStyle = "rgba(70,60,110,0.28)";
    g.beginPath();
    g.ellipse(X(x - 0.35), Y(fuss + 0.02), 0.55 * s, 0.07 * s, 0, 0, TAU);
    g.fill();
    const balken = (x0, y0, w, h) => {
      const v = g.createLinearGradient(X(x0), 0, X(x0 + w), 0);
      v.addColorStop(0, "#2a1c27");
      v.addColorStop(0.55, "#4a3036");
      v.addColorStop(1, "#7a4c3e");
      g.fillStyle = v;
      g.fillRect(X(x0), Y(y0), w * s, h * s);
    };
    balken(x - pb / 2, oben, pb, 2.5);
    balken(x - arm, quer, arm * 2, bb);
    // Die Sonnenseite (rechts) und die Oberkanten.
    g.fillStyle = "rgba(255,190,120,0.9)";
    g.fillRect(X(x + pb / 2) - kante, Y(oben), kante, 2.5 * s);
    g.fillRect(X(x + arm) - kante, Y(quer), kante, bb * s);
    g.fillStyle = "rgba(255,214,160,0.75)";
    g.fillRect(X(x - pb / 2), Y(oben), pb * s, kante);
    g.fillRect(X(x - arm), Y(quer), arm * 2 * s, kante);
    // Der Strahlenkranz.
    const cx = X(x), cy = Y(quer - bb / 2);
    const r = 0.36 * s;
    const blink = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.3)) ** 6;
    g.save();
    g.strokeStyle = `rgba(255,214,130,${0.85 * blink + 0.15})`;
    g.lineWidth = Math.max(1, 0.035 * s);
    g.lineCap = "round";
    g.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const w = (i / 16) * TAU + Math.PI / 16;
      const l = i % 2 ? 0.72 : 1;
      g.moveTo(cx + Math.cos(w) * r * 0.42, cy + Math.sin(w) * r * 0.42);
      g.lineTo(cx + Math.cos(w) * r * l, cy + Math.sin(w) * r * l);
    }
    g.stroke();
    g.fillStyle = "#e9b766";
    g.beginPath();
    g.arc(cx, cy, r * 0.36, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255,246,214,0.9)";
    g.beginPath();
    g.arc(cx + r * 0.1, cy - r * 0.1, r * 0.13, 0, TAU);
    g.fill();
    // Ab und zu ein Glanzstern, wo die Sonne das Messing trifft.
    if (blink > 0.7) {
      const a = (blink - 0.7) / 0.3;
      g.globalCompositeOperation = "lighter";
      const glanz = g.createRadialGradient(cx, cy, 0, cx, cy, r * 1.6);
      glanz.addColorStop(0, `rgba(255,236,190,${0.5 * a})`);
      glanz.addColorStop(1, "rgba(255,236,190,0)");
      g.fillStyle = glanz;
      g.fillRect(cx - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2);
    }
    g.restore();
    // Ein Hauch Schnee am Fuss.
    g.fillStyle = "rgba(250,246,255,0.95)";
    g.beginPath();
    g.ellipse(X(x), Y(fuss + 0.04), 0.32 * s, 0.09 * s, 0, 0, TAU);
    g.fill();
  }

  // Die Stücke, die gleich ins Bild kommen, malt jedes Bild eines vor – so
  // ruckelt nichts, wenn eines gebraucht wird. Es geht hinunter: das Stück
  // unter dem Bild.
  function wandVormalen() {
    if (!state.S) return;
    const unten = state.kam.y - (view.H - view.cy) / view.s - SEG;
    const i = Math.floor(unten / SEG);
    if (i <= 0 && !wand.has(i)) wandStueck(i);
    // Was weit über dem Bild liegt, braucht niemand mehr – ausser dem Gipfel.
    for (const j of wand.keys()) if (j > Math.floor((state.kam.y + view.H / view.s) / SEG) + 1 && j < -1) wand.delete(j);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Himmel, Ferne, Wand
  // ---------------------------------------------------------------------------
  function zeichneFerne(t) {
    const k = tag();
    const stufe = Math.round(k * HIMMEL_STUFEN);
    if (!lager.himmel || lager.himmelStufe !== stufe) {
      lager.himmel = himmelMalen(stufe);
      lager.himmelStufe = stufe;
    }
    g.drawImage(lager.himmel, 0, 0);
    // Die Dohlen: kleine schwarze Striche, die in der Ferne kreisen.
    if (state.dohlen.length) {
      g.strokeStyle = "rgba(30,20,40,0.75)";
      g.lineWidth = Math.max(1, view.dpr * 1.3);
      g.lineCap = "round";
      for (const d of state.dohlen) {
        const x = (d.cx + Math.cos(d.w) * d.r) * view.W;
        const y = (d.cy + Math.sin(d.w) * d.r * 0.4) * view.H;
        const f = Math.sin(t * 9 + d.cx * 20) * 0.6;
        const b = 4 * view.dpr;
        g.beginPath();
        g.moveTo(x - b, y - b * (0.4 + f));
        g.lineTo(x, y);
        g.lineTo(x + b, y - b * (0.4 + f));
        g.stroke();
      }
    }
    // Oben am Gipfel liegen die fernen Gipfel tief und das Wolkenmeer weit
    // unten am Rand; je tiefer sie sich abseilen, desto höher ragen die
    // Gipfel, und das Wolkenmeer kommt herauf.
    const tief = Math.max(0, -state.kam.y);
    if (!lager.berge) lager.berge = bergeMalen();
    const yb = view.H * (0.62 - 0.26 * (1 - Math.exp(-tief / 160)));
    g.drawImage(lager.berge, 0, yb);
    if (!lager.meer) lager.meer = meerMalen();
    const meer = lager.meer;
    const ym = view.H * (0.93 - 0.27 * (1 - Math.exp(-tief / 110)));
    if (ym < view.H) {
      const dx = -((t * 6 * view.dpr) % meer.width);
      g.drawImage(meer, dx, ym);
      g.drawImage(meer, dx + meer.width, ym);
    }
  }

  function zeichneWand(t) {
    const s = view.s;
    const oben = state.kam.y + view.cy / s;
    const unten = state.kam.y - (view.H - view.cy) / s;
    for (let i = Math.floor(unten / SEG); i <= Math.floor(oben / SEG); i += 1) {
      // Über dem Gipfel ist nur Himmel.
      if (i > -1) continue;
      const st = wandStueck(i);
      g.drawImage(st.c, Math.round(X(-st.breitX)), Math.round(Y(st.y1)));
    }
    zeichneKreuz(t);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Bahn, Haken, Fels, Edelweiss
  // ---------------------------------------------------------------------------
  function bogenPfad(A, von, bis) {
    g.beginPath();
    // Im Bild läuft y nach unten: Winkel der Welt werden negativ.
    g.arc(X(A.x), Y(A.y), K.L * view.s, -von, -bis, bis > von);
  }

  function zeichneBahn(t) {
    const S = state.S;
    if (state.fall) return;
    const A = anker();
    const s = view.s;
    g.save();
    g.lineCap = "round";
    // Die ganze Kreisbahn, ganz leise.
    g.setLineDash([0.04 * s, 0.32 * s]);
    g.lineWidth = Math.max(1, 0.07 * s);
    g.strokeStyle = "rgba(255,255,255,0.22)";
    g.beginPath();
    g.arc(X(A.x), Y(A.y), K.L * s, 0, TAU);
    g.stroke();
    // Der Weg bis zum Haken, deutlicher.
    const zw = ziel();
    const bisHaken = A.d * kern.wrap(zw - S.theta);
    const weg = bisHaken > -A.W ? bisHaken : bisHaken + TAU;
    if (weg > 0.05) {
      g.strokeStyle = "rgba(255,250,236,0.6)";
      g.lineWidth = Math.max(1.2, 0.09 * s);
      bogenPfad(A, S.theta, S.theta + A.d * (weg - A.W));
      g.stroke();
    }
    g.setLineDash([]);
    // Die Greifweite: das helle Stück um den Haken.
    const a0 = zw - A.d * A.W;
    const a1 = zw + A.d * A.spaet;
    const puls = ruhig() ? 1 : 0.85 + 0.15 * Math.sin(t * 5);
    g.strokeStyle = `rgba(255,214,120,${(0.28 * puls).toFixed(3)})`;
    g.lineWidth = 0.42 * s;
    bogenPfad(A, a0, a1);
    g.stroke();
    g.strokeStyle = `rgba(255,236,170,${(0.9 * puls).toFixed(3)})`;
    g.lineWidth = Math.max(2, 0.13 * s);
    bogenPfad(A, a0, a1);
    g.stroke();
    g.restore();
  }

  // Ein Haken: eine Lasche mit Ring. art n, e (solide), r (Rost), u
  // (Umlenkung), d und z (die zwei eines Doppels, rot), p (ein Karabiner an
  // der Pendelschlinge, um dreh gedreht).
  function haken(x, y, art, licht, alpha = 1, wackel = 0, dreh = 0) {
    const s = view.s;
    const px = X(x) + wackel;
    const py = Y(y);
    if (art === "p") { karabiner(px, py, licht, alpha, dreh); return; }
    g.save();
    g.globalAlpha = alpha;
    const r = (art === "e" ? 0.26 : 0.21) * s;
    if (art === "d" || art === "z") {
      // Rot umrandet: Hier geht es zweimal schnell hintereinander.
      g.strokeStyle = "rgba(20,12,30,0.55)";
      g.lineWidth = Math.max(2.4, 0.13 * s);
      g.beginPath();
      g.arc(px, py, r * 1.6, 0, TAU);
      g.stroke();
      g.strokeStyle = "#e8453c";
      g.lineWidth = Math.max(1.6, 0.08 * s);
      g.stroke();
    }
    // Die Lasche, an die Wand geschraubt.
    g.fillStyle = art === "r" ? "#5c3a26" : "#5a5e6e";
    g.beginPath();
    g.ellipse(px, py - r * 0.9, r * 0.55, r * 0.75, 0, 0, TAU);
    g.fill();
    g.fillStyle = art === "r" ? "#8a4f2c" : "#c4c8d4";
    g.beginPath();
    g.arc(px, py - r * 1.05, r * 0.22, 0, TAU);
    g.fill();
    // Der Ring.
    const ring = art === "r" ? "#b8622e" : art === "e" ? "#f0f2f8" : licht ? "#ffe39a" : art === "d" || art === "z" ? "#ffb4a8" : "#d8dce6";
    g.lineWidth = Math.max(1.6, r * 0.42);
    g.strokeStyle = "rgba(20,12,30,0.6)";
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.stroke();
    g.lineWidth = Math.max(1.2, r * 0.26);
    g.strokeStyle = ring;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.stroke();
    if (art === "e") {
      g.strokeStyle = "#9aa2b6";
      g.lineWidth = Math.max(1, r * 0.12);
      g.beginPath();
      g.arc(px, py, r * 0.62, 0, TAU);
      g.stroke();
    }
    if (art === "r") {
      // Rostspuren laufen die Wand hinab.
      g.strokeStyle = "rgba(150,70,30,0.45)";
      g.lineWidth = Math.max(1, 0.06 * s);
      g.beginPath();
      g.moveTo(px - r * 0.3, py + r);
      g.lineTo(px - r * 0.4, py + r + 0.6 * s);
      g.moveTo(px + r * 0.25, py + r);
      g.lineTo(px + r * 0.3, py + r + 0.4 * s);
      g.stroke();
    }
    // Ein Glanzpunkt oben rechts.
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.arc(px + r * 0.55, py - r * 0.55, Math.max(1, r * 0.16), 0, TAU);
    g.fill();
    g.restore();
  }

  // Der Karabiner am Ende einer Pendelschlinge: ein ovaler Ring mit Schnapper,
  // längs der Schlinge.
  function karabiner(px, py, licht, alpha, dreh) {
    const s = view.s;
    g.save();
    g.globalAlpha = alpha;
    g.translate(px, py);
    g.rotate(-dreh);
    const rx = 0.17 * s;
    const ry = 0.27 * s;
    g.lineWidth = Math.max(2, 0.1 * s);
    g.strokeStyle = "rgba(20,12,30,0.6)";
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.stroke();
    g.lineWidth = Math.max(1.4, 0.065 * s);
    g.strokeStyle = licht ? "#ffe39a" : "#e2e5ee";
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.stroke();
    // Der Schnapper auf der einen Seite, ein Glanz auf der anderen.
    g.strokeStyle = licht ? "#c89a3a" : "#8c92a6";
    g.lineWidth = Math.max(1, 0.04 * s);
    g.beginPath();
    g.moveTo(rx * 0.95, -ry * 0.45);
    g.lineTo(rx * 0.55, ry * 0.5);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.arc(-rx * 0.55, -ry * 0.5, Math.max(1, 0.04 * s), 0, TAU);
    g.fill();
    g.restore();
  }

  // Der Pfeil eines Umlenkhakens: Wer hier einklinkt, schwingt danach so herum.
  function umlenkPfeil(x, y, d) {
    const s = view.s;
    const r = 0.62 * s;
    const a0 = -0.6;
    const a1 = a0 + 2.2;
    g.save();
    g.strokeStyle = "rgba(255,255,255,0.88)";
    g.fillStyle = "rgba(255,255,255,0.88)";
    g.lineWidth = Math.max(1.5, 0.08 * s);
    g.lineCap = "round";
    g.beginPath();
    // d > 0: gegen den Uhrzeiger (im Bild links herum).
    if (d > 0) g.arc(X(x), Y(y), r, -a0, -a1, true);
    else g.arc(X(x), Y(y), r, Math.PI + a0, Math.PI + a1, false);
    g.stroke();
    const ende = d > 0 ? -a1 : Math.PI + a1;
    const ex = X(x) + Math.cos(ende) * r;
    const ey = Y(y) + Math.sin(ende) * r;
    const tang = ende + (d > 0 ? -Math.PI / 2 : Math.PI / 2);
    const k = 0.22 * s;
    g.beginPath();
    g.moveTo(ex + Math.cos(tang) * k, ey + Math.sin(tang) * k);
    g.lineTo(ex + Math.cos(tang + 2.5) * k, ey + Math.sin(tang + 2.5) * k);
    g.lineTo(ex + Math.cos(tang - 2.5) * k, ey + Math.sin(tang - 2.5) * k);
    g.closePath();
    g.fill();
    g.restore();
  }

  function zeichneHaken(t) {
    const S = state.S;
    const H = S.R.H;
    const s = view.s;
    const unten = state.kam.y - (view.H - view.cy) / s - 1;
    const oben = state.kam.y + view.cy / s + 1;
    const von = Math.max(0, S.k - 6);
    const bis = Math.min(H.length - 1, S.k + K.VORAUS);
    // Felsnasen und Edelweiss zuerst – die Haken liegen darüber.
    for (let i = von; i <= bis; i += 1) {
      const A = H[i];
      if (A.fels && A.fels.y > unten && A.fels.y < oben) {
        const sp = sprite(`fels${i % 3}`, () => felsMalen(i % 3));
        const gr = A.fels.r * 2.5 * s;
        g.drawImage(sp, X(A.fels.x) - gr / 2, Y(A.fels.y) - gr / 2, gr, gr);
      }
      if (A.edel && !S.genommen.has(i) && i >= S.k && A.edel.y > unten && A.edel.y < oben) {
        const sp = sprite("edelweiss", edelweissMalen);
        const gl = sprite("glanzWeiss", () => glanzMalen([255, 250, 230]));
        const gr = 0.75 * s;
        const puls = ruhig() ? 1 : 1 + 0.08 * Math.sin(t * 3 + i);
        g.globalAlpha = 0.55;
        g.drawImage(gl, X(A.edel.x) - gr * 1.3, Y(A.edel.y) - gr * 1.3, gr * 2.6, gr * 2.6);
        g.globalAlpha = 1;
        g.drawImage(sp, X(A.edel.x) - gr * puls / 2, Y(A.edel.y) - gr * puls / 2, gr * puls, gr * puls);
      }
    }
    // Ein Doppel: Die zwei Haken verbindet eine rote Schlinge – erst den
    // oberen, gleich danach den unteren.
    for (let i = Math.max(von, S.k); i < bis; i += 1) {
      if (H[i].art !== "d" || H[i + 1].art !== "z" || H[i].y < unten || H[i + 1].y > oben) continue;
      doppelSchlinge(H[i], H[i + 1], i > S.k ? 1 : 0.55, t);
    }
    for (let i = von; i <= bis; i += 1) {
      const A = H[i];
      if (A.y < unten - 1 || A.y > oben + 3) continue;
      if (i === state.ausgebrochen) continue;
      if (i < S.k) {
        // Verlassene Haken: nur noch ein Bohrloch und die Lasche – eine
        // Pendelschlinge hängt leer.
        if (A.pendel) schlinge(A, { x: A.x, y: A.y + 0.25 }, 0.5);
        g.fillStyle = "rgba(30,18,40,0.55)";
        g.beginPath();
        g.arc(X(A.x), Y(A.y + 0.18), 0.08 * s, 0, TAU);
        g.fill();
        continue;
      }
      const ort = hakenBild(i);
      const naechster = i === S.k + 1 && !state.fall;
      if (naechster) {
        const gl = sprite("glanzGold", () => glanzMalen([255, 220, 140]));
        const puls = ruhig() ? 1 : 0.8 + 0.2 * Math.sin(t * 6);
        const gr = 1.9 * s * puls;
        g.drawImage(gl, X(ort.x) - gr / 2, Y(ort.y) - gr / 2, gr, gr);
      }
      let wackel = 0;
      if (i === S.k && S.laeuft && !state.fall) {
        const h = kern.haelt(S);
        if (h < 0.35 && !ruhig()) wackel = Math.sin(t * 60) * (0.35 - h) * 0.25 * s;
      }
      const alpha = i > S.k + 1 ? 0.85 : 1;
      if (A.pendel) pendel(A, ort, i > S.k, alpha);
      if (A.art === "u") umlenkPfeil(A.x, A.y, A.d);
      haken(ort.x, ort.y, A.art, naechster, alpha, wackel, ort.phi);
    }
    zeichneHalt(t);
  }

  // Die Schlinge eines Pendelhakens: ein Bandschlingenstück vom Bohrhaken an
  // der Wand (q) zum Karabiner (h), violett mit heller Naht.
  function schlinge(B, h, alpha = 1) {
    const s = view.s;
    const P = B.pendel;
    const qx = X(P.qx);
    const qy = Y(P.qy);
    g.save();
    g.globalAlpha = alpha;
    g.lineCap = "round";
    // Der Bohrhaken, an dem sie hängt.
    g.fillStyle = "#4a4e5e";
    g.beginPath();
    g.ellipse(qx, qy, 0.13 * s, 0.17 * s, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#c4c8d4";
    g.beginPath();
    g.arc(qx, qy - 0.03 * s, 0.05 * s, 0, TAU);
    g.fill();
    // Schatten auf dem Fels, dann das Band.
    g.strokeStyle = "rgba(24,10,36,0.3)";
    g.lineWidth = Math.max(2, 0.13 * s);
    g.beginPath();
    g.moveTo(qx - 0.2 * s, qy + 0.3 * s);
    g.lineTo(X(h.x) - 0.2 * s, Y(h.y) + 0.3 * s);
    g.stroke();
    g.strokeStyle = "#3b2a78";
    g.lineWidth = Math.max(2.4, 0.15 * s);
    g.beginPath();
    g.moveTo(qx, qy);
    g.lineTo(X(h.x), Y(h.y));
    g.stroke();
    g.strokeStyle = "#7b62e0";
    g.lineWidth = Math.max(1.6, 0.1 * s);
    g.stroke();
    g.setLineDash([0.07 * s, 0.09 * s]);
    g.strokeStyle = "rgba(230,224,255,0.75)";
    g.lineWidth = Math.max(1, 0.025 * s);
    g.stroke();
    g.restore();
  }

  // Ein Pendelhaken, solange er schwingt: der Weg, den er nimmt (eine feine
  // Bogenlinie), ein Schleier hinter dem Karabiner, wenn er schnell ist, die
  // Schlinge.
  function pendel(B, h, frei, alpha) {
    const S = state.S;
    const s = view.s;
    const P = B.pendel;
    if (frei) {
      g.save();
      g.globalAlpha = alpha;
      g.lineCap = "round";
      g.setLineDash([0.1 * s, 0.16 * s]);
      g.strokeStyle = "rgba(214,204,255,0.55)";
      g.lineWidth = Math.max(1.2, 0.07 * s);
      g.beginPath();
      // Die Welt dreht im Bild andersherum: unten am Bohrhaken ist +π/2.
      g.arc(X(P.qx), Y(P.qy), P.l * s, Math.PI / 2 - P.amp, Math.PI / 2 + P.amp);
      g.stroke();
      g.restore();
      if (!ruhig()) {
        // Der Schleier: wo er eben noch war, blasser.
        for (let n = 3; n >= 1; n -= 1) {
          const v = kern.hakenOrt(B, S.uhr - n * 0.035);
          const schnell = Math.abs(v.x - h.x) * s;
          if (schnell < 2) continue;
          g.save();
          g.globalAlpha = alpha * (0.32 - n * 0.08);
          g.strokeStyle = "#e8eaf2";
          g.lineWidth = Math.max(1.2, 0.07 * s);
          g.beginPath();
          g.ellipse(X(v.x), Y(v.y), 0.15 * s, 0.24 * s, -v.phi, 0, TAU);
          g.stroke();
          g.restore();
        }
      }
    }
    schlinge(B, h, alpha);
  }

  // Die rote Schlinge zwischen den zwei Haken eines Doppels, leicht
  // durchhängend, mit zwei Pfeilspitzen in der Reihenfolge.
  function doppelSchlinge(A, B, alpha, t) {
    const s = view.s;
    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2 - 0.5;
    g.save();
    g.globalAlpha = alpha;
    g.lineCap = "round";
    g.strokeStyle = "rgba(24,10,36,0.35)";
    g.lineWidth = Math.max(2, 0.12 * s);
    g.beginPath();
    g.moveTo(X(A.x), Y(A.y));
    g.quadraticCurveTo(X(mx), Y(my), X(B.x), Y(B.y));
    g.stroke();
    const puls = ruhig() ? 0 : (t * 0.9) % 1;
    g.setLineDash([0.2 * s, 0.12 * s]);
    g.lineDashOffset = -puls * 0.32 * s;
    g.strokeStyle = "#e8453c";
    g.lineWidth = Math.max(1.6, 0.08 * s);
    g.stroke();
    g.setLineDash([]);
    // Pfeilspitzen auf halbem Weg: von oben nach unten.
    const pm = { x: 0.25 * A.x + 0.5 * mx + 0.25 * B.x, y: 0.25 * A.y + 0.5 * my + 0.25 * B.y };
    const rx = B.x - A.x;
    const ry = B.y - A.y;
    const w = Math.atan2(-ry, rx);
    const k = 0.24 * s;
    g.fillStyle = "#ff6a5a";
    for (const off of [-0.18, 0.18]) {
      const px = X(pm.x) + Math.cos(w) * off * s;
      const py = Y(pm.y) + Math.sin(w) * off * s;
      g.beginPath();
      g.moveTo(px + Math.cos(w) * k * 0.6, py + Math.sin(w) * k * 0.6);
      g.lineTo(px + Math.cos(w + 2.4) * k * 0.6, py + Math.sin(w + 2.4) * k * 0.6);
      g.lineTo(px + Math.cos(w - 2.4) * k * 0.6, py + Math.sin(w - 2.4) * k * 0.6);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  // Wie lange der Anker noch hält: ein Ring um den Haken, der kürzer wird.
  function zeichneHalt(t) {
    const S = state.S;
    if (!S.laeuft || state.fall) return;
    const A = ankerBild();
    const h = kern.haelt(S);
    const s = view.s;
    const r = 0.5 * s;
    g.save();
    g.lineCap = "round";
    g.lineWidth = Math.max(2, 0.1 * s);
    g.strokeStyle = "rgba(20,12,30,0.4)";
    g.beginPath();
    g.arc(X(A.x), Y(A.y), r, 0, TAU);
    g.stroke();
    const farbe = h > 0.5 ? [255, 255, 255] : h > 0.25 ? misch([255, 150, 60], [255, 255, 255], (h - 0.25) / 0.25) : misch([235, 50, 40], [255, 150, 60], h / 0.25);
    const blink = h < 0.2 && !ruhig() ? 0.6 + 0.4 * Math.sin(t * 22) : 1;
    g.strokeStyle = rgb(farbe, 0.95 * blink);
    g.beginPath();
    g.arc(X(A.x), Y(A.y), r, -Math.PI / 2, -Math.PI / 2 + h * TAU);
    g.stroke();
    g.restore();
    // Bröckelt er schon, rieselt Gestein.
    if (h < 0.4 && !ruhig() && Math.random() < 0.25) {
      teil({ x: A.x + (Math.random() - 0.5) * 0.4, y: A.y - 0.1, vx: (Math.random() - 0.5) * 0.4, vy: -0.2, leben: 0.6, art: "fels", r: 0.03 + Math.random() * 0.04 });
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Seilschaft
  // ---------------------------------------------------------------------------
  // Ein Kletterer, von hinten: x, y wo der Gurt ist, w wohin der Kopf zeigt.
  // pose: steht | schwingt | haengt | faellt; greif 0 … 1, wie weit die Hand
  // zum Haken reicht; d die Richtung, in der er fliegt (für die Hand).
  function figur(x, y, w, f, pose, greif = 0, d = 1, t = 0) {
    const s = view.s;
    g.save();
    g.translate(X(x), Y(y));
    g.rotate(-(w - Math.PI / 2));
    g.scale(s, -s);
    g.lineCap = "round";
    g.lineJoin = "round";
    // Das Licht kommt von rechts oben (Welt) – hier im Körper gesehen.
    const lx = 0.8 * Math.sin(w) - 0.6 * Math.cos(w);
    const ly = 0.8 * Math.cos(w) + 0.6 * Math.sin(w);
    const glied = (pts, breite, farbe) => {
      g.strokeStyle = farbe;
      g.lineWidth = breite;
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    };
    const wipp = Math.sin(t * 7) * 0.05;
    // Beine
    let fussL = [-0.13, -0.8];
    let fussR = [0.13, -0.78];
    let knieL = [-0.16, -0.4];
    let knieR = [0.16, -0.4];
    if (pose === "schwingt") {
      const nach = -d * 0.16;
      fussL = [-0.1 + nach, -0.76];
      fussR = [0.16 + nach, -0.7];
      knieL = [-0.15 + nach * 0.4, -0.38];
      knieR = [0.2 + nach * 0.3, -0.34];
    } else if (pose === "faellt") {
      fussL = [-0.35, -0.65 + wipp];
      fussR = [0.3, -0.72 - wipp];
      knieL = [-0.25, -0.35];
      knieR = [0.22, -0.38];
    } else if (pose === "haengt") {
      fussL = [-0.18, -0.78];
      fussR = [0.2, -0.74];
      knieL = [-0.17, -0.38];
      knieR = [0.22, -0.36];
    }
    const hose = rgb(f.hose);
    glied([[-0.09, 0.02], knieL, fussL], 0.15, hose);
    glied([[0.09, 0.02], knieR, fussR], 0.15, hose);
    g.fillStyle = "#1c1820";
    for (const fu of [fussL, fussR]) {
      g.beginPath();
      g.ellipse(fu[0], fu[1] - 0.02, 0.085, 0.065, 0, 0, TAU);
      g.fill();
    }
    // Arme: wohin die Hände gehen.
    let handL = [-0.12, 0.92];
    let handR = [0.08, 0.98];
    if (pose === "schwingt") {
      handL = [-0.04, 0.95];
      const ziel = [d * (0.32 + 0.3 * greif), 0.42 + 0.45 * greif];
      if (d > 0) handR = ziel; else handL = ziel;
      if (d < 0) handR = [0.06, 0.96];
    } else if (pose === "haengt") {
      handL = [-0.46, 0.3];
      handR = [0.02, 0.98];
    } else if (pose === "steht") {
      handL = [-0.1, 0.82];
      handR = [0.14, 0.62];
    } else if (pose === "faellt") {
      handL = [-0.55, 0.7 + wipp * 2];
      handR = [0.55, 0.75 - wipp * 2];
    }
    const schulterL = [-0.19, 0.5];
    const schulterR = [0.19, 0.5];
    const ellbogen = (sch, ha, aussen) => [(sch[0] + ha[0]) / 2 + aussen * 0.08, (sch[1] + ha[1]) / 2 - 0.04];
    const jacke = rgb(f.jacke);
    const jackeDunkel = rgb(f.schatten);
    glied([schulterL, ellbogen(schulterL, handL, -1), handL], 0.12, lx < 0 ? jacke : jackeDunkel);
    glied([schulterR, ellbogen(schulterR, handR, 1), handR], 0.12, lx >= 0 ? jacke : jackeDunkel);
    g.fillStyle = "#26222c";
    for (const ha of [handL, handR]) {
      g.beginPath();
      g.arc(ha[0], ha[1], 0.055, 0, TAU);
      g.fill();
    }
    // Rumpf: die Jacke, im Licht hell, im Schatten dunkel.
    const v = g.createLinearGradient(-lx * 0.3, -ly * 0.3, lx * 0.3, ly * 0.3);
    v.addColorStop(0, jackeDunkel);
    v.addColorStop(0.55, jacke);
    v.addColorStop(1, rgb(misch(f.jacke, [255, 240, 220], 0.35)));
    g.fillStyle = v;
    g.beginPath();
    g.moveTo(-0.17, -0.02);
    g.lineTo(0.17, -0.02);
    g.quadraticCurveTo(0.24, 0.3, 0.22, 0.54);
    g.quadraticCurveTo(0, 0.62, -0.22, 0.54);
    g.quadraticCurveTo(-0.24, 0.3, -0.17, -0.02);
    g.closePath();
    g.fill();
    // Der Rucksack.
    g.fillStyle = rgb(f.sack);
    g.beginPath();
    if (g.roundRect) g.roundRect(-0.14, 0.1, 0.28, 0.4, 0.07);
    else g.rect(-0.14, 0.1, 0.28, 0.4);
    g.fill();
    g.fillStyle = rgb(misch(f.sack, [255, 255, 255], 0.25));
    g.beginPath();
    if (g.roundRect) g.roundRect(-0.13, 0.38, 0.26, 0.12, 0.05);
    else g.rect(-0.13, 0.38, 0.26, 0.12);
    g.fill();
    // Das aufgerollte Seil oben auf dem Rucksack.
    g.strokeStyle = rgb(SEIL);
    g.lineWidth = 0.035;
    g.beginPath();
    g.ellipse(0, 0.5, 0.11, 0.045, 0, 0, TAU);
    g.stroke();
    // Der Gurt mit Karabinern.
    g.fillStyle = "#24222a";
    g.fillRect(-0.18, -0.04, 0.36, 0.08);
    g.fillStyle = "#e7c34a";
    g.fillRect(-0.15, -0.09, 0.035, 0.06);
    g.fillStyle = "#cfd3dc";
    g.fillRect(0.1, -0.1, 0.035, 0.07);
    g.fillStyle = "#e0503c";
    g.fillRect(-0.05, -0.1, 0.03, 0.06);
    // Kopf mit Helm.
    g.fillStyle = "#e9b9a0";
    g.beginPath();
    g.arc(0, 0.66, 0.1, 0, TAU);
    g.fill();
    g.fillStyle = rgb(f.helm);
    g.beginPath();
    g.arc(0, 0.69, 0.135, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.75)";
    g.beginPath();
    g.ellipse(lx * 0.05, 0.69 + ly * 0.05, 0.05, 0.035, 0, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(30,24,40,0.55)";
    g.lineWidth = 0.025;
    g.beginPath();
    g.arc(0, 0.69, 0.135, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
    g.restore();
  }

  // Ein Schatten an der Wand, nach links unten versetzt.
  function schatten(x, y, w) {
    const s = view.s;
    const sx = X(x - 0.28);
    const sy = Y(y - 0.38);
    g.save();
    g.translate(sx, sy);
    g.rotate(-(w - Math.PI / 2));
    g.fillStyle = "rgba(24,10,36,0.26)";
    g.beginPath();
    g.ellipse(0, -0.05 * s, 0.24 * s, 0.62 * s, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(0, -0.68 * s, 0.15 * s, 0, TAU);
    g.fill();
    g.restore();
  }

  function seil(ax, ay, bx, by, alpha = 1, schlaff = 0) {
    const s = view.s;
    g.save();
    g.lineCap = "round";
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2 - schlaff;
    // Schatten
    g.strokeStyle = `rgba(24,10,36,${(0.22 * alpha).toFixed(3)})`;
    g.lineWidth = Math.max(1.5, 0.08 * s);
    g.beginPath();
    g.moveTo(X(ax - 0.28), Y(ay - 0.38));
    g.quadraticCurveTo(X(mx - 0.28), Y(my - 0.38), X(bx - 0.28), Y(by - 0.38));
    g.stroke();
    g.strokeStyle = `rgba(90,52,10,${(0.9 * alpha).toFixed(3)})`;
    g.lineWidth = Math.max(2, 0.095 * s);
    g.beginPath();
    g.moveTo(X(ax), Y(ay));
    g.quadraticCurveTo(X(mx), Y(my), X(bx), Y(by));
    g.stroke();
    g.strokeStyle = rgb(SEIL, alpha);
    g.lineWidth = Math.max(1.2, 0.06 * s);
    g.stroke();
    // Das Muster des Mantels.
    g.setLineDash([0.08 * s, 0.14 * s]);
    g.strokeStyle = `rgba(200,60,40,${(0.7 * alpha).toFixed(3)})`;
    g.lineWidth = Math.max(1, 0.035 * s);
    g.stroke();
    g.restore();
  }

  function zeichneSeilschaft(t) {
    const S = state.S;
    if (state.fall) { zeichneSturz(t); return; }
    const A = anker();
    const i = schwinger();
    const kw = state.koerper[i];
    const ka = state.koerper[1 - i];
    if (!kw || !ka) return;
    // Wie weit er nach dem Haken greift: im Anflug auf die Greifweite.
    const bis = A.d * kern.wrap(ziel() - S.theta);
    const greif = S.laeuft ? clamp(1 - (bis - A.W) / 1.2, 0, 1) * (bis > -A.spaet - 0.3 ? 1 : 0) : 0;
    schatten(ka.x, ka.y, ka.w);
    schatten(kw.x, kw.y, kw.w);
    // Das Seil: vom Schwingenden zum Karabiner am Haken, von dort zum Anker.
    const ab = ankerBild();
    seil(kw.x, kw.y, ab.x, ab.y);
    seil(ab.x, ab.y, ka.x, ka.y + 0.02, 1, 0.08);
    // Wer eben einklinkte, holt mit dem Arm noch zum Haken.
    figur(ka.x, ka.y, ka.w, FARBEN[1 - i], "haengt", 0, A.d, t);
    figur(kw.x, kw.y, kw.w, FARBEN[i], S.laeuft ? "schwingt" : "steht", greif, A.d, t);
    // Der Karabiner, frisch eingehängt, blitzt kurz.
    if (state.griff && state.zeit - state.griff.t0 < 0.25) {
      const k = (state.zeit - state.griff.t0) / 0.25;
      const gl = sprite("glanzWeiss", () => glanzMalen([255, 250, 230]));
      const gr = (0.6 + k * 1.4) * view.s;
      g.globalAlpha = 1 - k;
      g.drawImage(gl, X(ab.x) - gr / 2, Y(ab.y) - gr / 2, gr, gr);
      g.globalAlpha = 1;
    }
  }

  function zeichneSturz(t) {
    const f = state.fall;
    const dt = state.zeit - f.t0;
    const i = state.S.k & 1;
    seil(f.a.x, f.a.y, f.b.x, f.b.y, 1, Math.max(0, K.L - Math.hypot(f.a.x - f.b.x, f.a.y - f.b.y)) * 0.4);
    figur(f.b.x, f.b.y, Math.PI / 2 + f.b.w * dt, FARBEN[1 - i], "faellt", 0, 1, t);
    figur(f.a.x, f.a.y, state.koerper[i] ? state.koerper[i].w + f.a.w * dt : Math.PI / 2, FARBEN[i], "faellt", 0, 1, t);
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    const namen = [];
    const s = view.s;
    orte.forEach((o) => {
      if (o.ziel) return;
      const c = Math.round(o.c) || 0;
      const l = ortLesen(c);
      const ay = o.b / 100;
      const ax = l.x;
      const th = o.a / 1000 + Math.PI * l.k;
      const px = ax + K.L * Math.cos(th);
      const py = ay + K.L * Math.sin(th);
      const unten = l.wie === 2 ? 1.5 : 0;
      if (Math.abs(ay - state.kam.y) > view.H / s + K.L) {
        namen.push({ ...o, sx: X(ax) / view.dpr, sy: clamp(Y(ay), 0, view.H) / view.dpr, weit: `${ay < state.kam.y ? "+" : ""}${Math.round(anker().y - ay)} m` });
        return;
      }
      g.save();
      g.globalAlpha = 0.5 * o.blass;
      g.strokeStyle = o.farbe;
      g.fillStyle = o.farbe;
      g.lineCap = "round";
      g.lineWidth = Math.max(1, 0.06 * s);
      g.beginPath();
      g.moveTo(X(ax), Y(ay - unten));
      g.lineTo(X(px), Y(py - unten));
      g.stroke();
      for (const [x, y, w] of [[ax, ay - 0.35 - unten, Math.PI / 2], [px, py - unten, th + Math.PI]]) {
        g.save();
        g.translate(X(x), Y(y));
        g.rotate(-(w - Math.PI / 2));
        g.beginPath();
        g.ellipse(0, -0.12 * s, 0.2 * s, 0.5 * s, 0, 0, TAU);
        g.fill();
        g.beginPath();
        g.arc(0, -0.72 * s, 0.14 * s, 0, TAU);
        g.fill();
        g.restore();
      }
      g.restore();
      namen.push({ ...o, sx: X(ax) / view.dpr, sy: (Y(ay + 0.6) - 4) / view.dpr });
    });
    return namen;
  }

  function zeichneTeile() {
    const s = view.s;
    for (const t of state.teile) {
      const a = clamp(t.leben / t.max, 0, 1);
      const x = X(t.x);
      const y = Y(t.y);
      const r = Math.max(1, t.r * s);
      if (t.art === "fels") {
        g.fillStyle = `rgba(70,52,64,${a.toFixed(3)})`;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      } else if (t.art === "funke") {
        g.strokeStyle = `rgba(255,236,150,${a.toFixed(3)})`;
        g.lineWidth = Math.max(1, 0.03 * s);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - t.vx * 0.03 * s, y + t.vy * 0.03 * s);
        g.stroke();
      } else if (t.art === "bluete") {
        g.fillStyle = `rgba(252,250,240,${a.toFixed(3)})`;
        g.beginPath();
        g.ellipse(x, y, r * 1.4, r * 0.6, t.w, 0, TAU);
        g.fill();
      } else {
        g.fillStyle = t.art === "kreide" ? `rgba(255,255,255,${(a * 0.6).toFixed(3)})` : `rgba(250,252,255,${(a * 0.9).toFixed(3)})`;
        g.beginPath();
        g.arc(x, y, r * (t.art === "kreide" ? 1 + (1 - a) * 1.5 : 1), 0, TAU);
        g.fill();
      }
    }
    // «+10» steigt am Edelweiss auf.
    if (state.schilder.length) {
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `900 ${Math.round(0.62 * s)}px system-ui, sans-serif`;
      g.lineWidth = Math.max(2, 0.1 * s);
      g.lineJoin = "round";
      for (const sc of state.schilder) {
        const k = (state.zeit - sc.t0) / 1.3;
        g.globalAlpha = clamp(1.6 - k * 1.6, 0, 1);
        const y = Y(sc.y + k * 1.2);
        g.strokeStyle = "rgba(30,20,50,0.7)";
        g.strokeText(sc.text, X(sc.x), y);
        g.fillStyle = "#ffffff";
        g.fillText(sc.text, X(sc.x), y);
      }
      g.restore();
    }
  }

  function zeichneFetzen() {
    for (const f of state.fetzen) {
      const sp = sprite(`fetzen${f.art}`, () => fetzenMalen(f.art));
      const w = view.W * 0.6 * f.gross;
      const h = w * (sp.height / sp.width);
      g.globalAlpha = f.alpha;
      g.drawImage(sp, f.x * view.W - w / 2, f.y * view.H - h / 2, w, h);
    }
    g.globalAlpha = 1;
  }

  // Wer neu ist, sieht an den ersten Haken, wann: Ein Ring geht auf, solange
  // er in der Greifweite ist.
  function zeichneHinweis(t) {
    const S = state.S;
    if (!state.neuling || state.hinweise >= 3 || !S.laeuft || state.fall || state.phase !== "spiel") return;
    const A = anker();
    const fehl = A.d * kern.wrap(S.theta - ziel());
    if (fehl < -A.W || fehl > A.spaet) return;
    const B = hakenBild(S.k + 1);
    const k = (t * 2.4) % 1;
    g.save();
    g.strokeStyle = `rgba(255,255,255,${(1 - k).toFixed(3)})`;
    g.lineWidth = Math.max(2, 0.1 * view.s);
    g.beginPath();
    g.arc(X(B.x), Y(B.y), (0.4 + k * 0.9) * view.s, 0, TAU);
    g.stroke();
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S) return;
    const t = state.zeit;
    g.setTransform(1, 0, 0, 1, 0, 0);
    zeichneFerne(t);
    zeichneWand(t);
    zeichneBahn(t);
    zeichneHaken(t);
    const namen = zeichneGeister();
    zeichneSeilschaft(t);
    zeichneTeile();
    zeichneHinweis(t);
    zeichneFetzen();
    if (namen.length) {
      g.save();
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
      g.restore();
    }
    wandVormalen();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf an seiner eigenen Wand: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Wand, und die
  // Seilschaft ist Bild für Bild dort, wo sie war.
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
    // Ort): Bis die zweite da ist, steht sie am Einstieg.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const sc = state.schau;
    const l = ortLesen(Math.round(s.c) || 0);
    S.uhr = s.t / 1000;
    if (l.wie >= 1 && !S.laeuft) {
      S.laeuft = true;
      S.tk = S.uhr;
      abheben();
    }
    // Eingeklinkt (die Nummer des Ankers wächst): für jeden Haken Klang und Staub.
    while (S.laeuft && S.k < l.k) {
      const vor = S.theta;
      const von = S.k;
      S.k += 1;
      S.tk = S.uhr;
      kern.routeBis(S.R, S.k + K.VORAUS);
      S.theta = S.R.H[S.k].sigma;
      S.tief = Math.max(S.tief, Math.floor(S.R.H[0].y - S.R.H[S.k].y + 1e-9));
      eingeklinkt(von, vor);
    }
    if (S.laeuft) {
      const th = s.a / 1000 + Math.PI * S.k - state.wickel;
      S.theta = th;
    }
    // Die Punkte der Probe – Lage und Anker (c) kommen aber aus der nächsten
    // Probe, die auch eine spätere sein kann: Was der Anker an Höhe bringt,
    // zählt darum schon, sobald er da ist. Sonst fehlte, wer im selben
    // Augenblick einklinkt und stürzt, der letzte Haken.
    const gemessen = Math.max(0, Math.round(s.punkte));
    // Ein Sprung um mehr, als ein Haken an Höhe bringt: das Edelweiss.
    const A = anker();
    if (A.edel && !S.genommen.has(S.k) && gemessen - state.punkte >= K.EDEL_PUNKTE) {
      S.genommen.add(S.k);
      S.edel += 1;
      gepflueckt(S.k);
    }
    const punkte = Math.max(gemessen, S.tief + S.edel * K.EDEL_PUNKTE);
    if (punkte > state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    // Hier stürzten sie (c, Lage 2): Die Tafel kommt danach (geist.js).
    if (l.wie === 2) {
      S.grund = l.grund || "fehlgriff";
      S.aus = true;
      sturz(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Der Finger
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los): Dann schwingt sie los.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    const S = state.S;
    S.ereignis.length = 0;
    kern.starten(S);
    ereignisse(S, S.theta);
  }

  // Ein Tipp – zu der Zeit, zu der er geschah (jetzt, wie performance.now).
  function tippen(jetzt) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (shell.live) return;
      losGehts();
      return;
    }
    if (state.endet) return;
    const S = state.S;
    // Was seit dem letzten Bild verging, rechnet der Kern noch nach: Der Tipp
    // gilt dort, wo die Seilschaft da wirklich war.
    if (Number.isFinite(jetzt) && last) {
      const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
      if (mehr > 0) {
        spielTakt(mehr);
        voraus += mehr;
      }
      if (S.aus) return;
    }
    const vor = S.theta;
    S.ereignis.length = 0;
    kern.tippen(S);
    ereignisse(S, vor);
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
    state.S = kern.neuerLauf(kern.neueRoute(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.wickel = 0;
    state.koerper = [null, null];
    state.griff = null;
    state.nachPendel = null;
    state.teile = [];
    state.schilder = [];
    state.fall = null;
    state.ausgebrochen = -1;
    state.schau = { k: 0, los: false, punkte: 0 };
    state.unten = false;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.hinweise = 0;
    voraus = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt ssf-prompt", "Tippen, wenn sie am leuchtenden Haken ist: Sie klinkt ein, und der andere schwingt weiter. Daneben getippt heisst Sturz.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    wand = new Map();
    kreuzX = null;
    koerperTakt(0, true);
    kameraTakt(0, true);
    messen();
    tippStellen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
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
    fehlgriff: "Ins Leere geklinkt",
    haken: "Der Haken ist ausgebrochen",
    fels: "An der Felsnase angeschlagen",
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
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const edel = S.edel ? `${S.edel} Edelweiss` : "";
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", `${S.tief} m`, edel].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Abseilen",
    area: "geschwindigkeit",
    accent: "#E8553A",
    accentDark: "#a8361f",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "ropeTeam", fassung: "t3", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "ropeTeam", host, art: "tempo", fassung: "t3", alle: true, zufall, uhr: () => (state.S ? state.S.uhr * 1000 : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Tipp irgendwo aufs Bild: einklinken. Nur Knöpfe bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const t = Math.abs(performance.now() - event.timeStamp) < 250 ? event.timeStamp : performance.now();
    tippen(t);
  });

  const TASTEN = new Set([" ", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    tippen(performance.now());
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Wand als Text – je Haken die Art (n, e, r, u), F für eine Felsnase
  // und der Ort in Dezimetern: für die Prüfung «dieselbe Welt».
  function kursText(n = 40) {
    const R = state.S.R;
    kern.routeBis(R, n);
    return R.H.slice(0, n).map((h) => `${h.art}${h.fels ? "F" : ""}${Math.round(h.x * 10)},${Math.round(h.y * 10)}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappAbseilen = {
    K, kern, state, view, takt, zeichnen, tippen, losGehts, kursText, X, Y, ortLesen,
    // Der eingebaute Pilot spielt (true) oder der Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
