/*
 * regeln-spielrunde.mjs – Die Regeln der Spielrunde (database.rules.json).
 * ---------------------------------------------------------------------------
 * Ein Teil von test-rules.mjs, in einer eigenen Datei, weil hier mehr auf dem
 * Spiel steht als die Form eines Eintrags: Die Leitung einer Spielrunde hat
 * kein Konto. Was sie darf, hängt allein am Geheimnis in ihrem Link, und das
 * prüft nur die Datenbank. Darum steht hier zu jedem «darf» der Leitung ein
 * «darf nicht» für alle, die nur den Link der Spieler haben.
 */
export async function pruefeSpielrunde({ darf, darfNicht, gast, admin, fremder }) {
  const ID = "ABCDEFGHJK";
  const GEHEIM = "aB3dE5fG7hJ9kL2mN4pQ6rS8";
  const B = `bereich/${ID}`;
  const LENA = "mini_lenalenalena";
  const MAX = "mini_maxmaxmaxmax";
  const MIA = "mini_miamiamiamia";
  const info = (mehr = {}) => ({ name: "Kartenabend", text: "", erstellt: 1, max: 12, spiele: "tiefstapler,zwoelferturm", aufnahme: true, tische: "alle", offen: true, rangAb: 0, ...mehr });
  let n = 0;
  // So schreibt die Leitung: Der Beweis ändert sich im selben Zug.
  const leitung = (was, geheim = GEHEIM) => gast().ref().update({ [`bereichBeweis/${ID}`]: `${geheim}|${(n += 1)}`, ...was });
  const person = (name, mehr = {}) => ({ name, online: true, seit: 1, ...mehr });

  await darfNicht("Gast legt eine Spielrunde an", () => gast().ref(`${B}/info`).set(info()));
  await darfNicht("Fremder mit Konto legt eine Spielrunde an", () => fremder().ref(`${B}/info`).set(info()));
  await darf("Admin legt eine Spielrunde an, mit Geheimnis", () => admin().ref().update({ [`${B}/info`]: info(), [`bereichGeheim/${ID}`]: GEHEIM }));
  await darfNicht("Ein Geheimnis, das zu kurz ist", () => admin().ref(`bereichGeheim/${ID}`).set("kurz"));
  await darf("Admin listet die Spielrunden", () => admin().ref("bereich").get());
  await darf("Admin liest die Geheimnisse", () => admin().ref("bereichGeheim").get());
  await darfNicht("Gast listet die Spielrunden", () => gast().ref("bereich").get());
  await darfNicht("Fremder mit Konto listet die Spielrunden", () => fremder().ref("bereich").get());
  await darfNicht("Gast liest das Geheimnis", () => gast().ref(`bereichGeheim/${ID}`).get());
  await darfNicht("Gast liest den Beweis", () => gast().ref(`bereichBeweis/${ID}`).get());
  await darfNicht("Gast listet die Beweise", () => gast().ref("bereichBeweis").get());
  await darf("Gast mit dem Link liest die Spielrunde", () => gast().ref(B).get());

  // Der Beweis: nur mit dem richtigen Geheimnis.
  await darf("Die Leitung beweist sich", () => leitung({}));
  await darfNicht("Ein falsches Geheimnis", () => leitung({}, "xB3dE5fG7hJ9kL2mN4pQ6rS8"));
  await darfNicht("Ein Geheimnis, dem das Ende fehlt", () => leitung({}, GEHEIM.slice(0, 20)));
  await darfNicht("Ein leerer Beweis", () => gast().ref(`bereichBeweis/${ID}`).set("|1"));
  await darfNicht("Ein Beweis für eine Spielrunde, die es nicht gibt", () => gast().ref("bereichBeweis/ZZZZZZZZZZ").set("null|1"));
  await darfNicht("Gast löscht den Beweis", () => gast().ref(`bereichBeweis/${ID}`).remove());

  // Einstellungen: nur die Leitung (und der Admin).
  await darf("Die Leitung ändert den Namen", () => leitung({ [`${B}/info/name`]: "Hüttenabend" }));
  await darfNicht("Gast ändert den Namen", () => gast().ref(`${B}/info/name`).set("Gekapert"));
  await darfNicht("Gast ändert den Namen und schickt ein falsches Geheimnis mit", () => leitung({ [`${B}/info/name`]: "Gekapert" }, "falsch"));
  await darfNicht("Gast setzt alle Einstellungen neu", () => gast().ref(`${B}/info`).set(info({ name: "Gekapert" })));
  await darfNicht("Die Leitung löscht die Einstellungen", () => leitung({ [`${B}/info`]: null }));
  await darfNicht("Die Leitung löscht die ganze Spielrunde", () => leitung({ [B]: null }));
  await darfNicht("Die Leitung schreibt das Geheimnis um", () => leitung({ [`bereichGeheim/${ID}`]: "zZ3dE5fG7hJ9kL2mN4pQ6rS8" }));
  await darfNicht("Die Leitung setzt unmöglich viele Leute", () => leitung({ [`${B}/info/max`]: 1000 }));
  await darfNicht("Die Leitung schmuggelt ein Feld hinein", () => leitung({ [`${B}/info/mehr`]: 1 }));
  await darf("Admin ändert die Einstellungen", () => admin().ref(`${B}/info/text`).set("Samstag, 20 Uhr"));
  await darfNicht("Die Leitung legt selbst eine Spielrunde an", () => leitung({ "bereich/MNPQRSTUVW/info": info() }));

  // Leute: wer den Link hat, trägt sich ein – solange die Aufnahme offen ist.
  await darf("Lena kommt dazu", () => gast().ref(`${B}/leute/${LENA}`).set(person("Lena")));
  await darf("Lena geht an einen Tisch", () => gast().ref(`${B}/leute/${LENA}/tisch`).set("K7QMX2PA9Z"));
  await darfNicht("Eine Person ohne Namen", () => gast().ref(`${B}/leute/${MAX}`).set(person("")));
  await darfNicht("Eine Person mit unmöglicher Kennung", () => gast().ref(`${B}/leute/max`).set(person("Max")));
  await darfNicht("Gast wirft Lena hinaus", () => gast().ref(`${B}/leute/${LENA}`).remove());
  await darfNicht("Jemand kommt in eine Spielrunde, die es nicht gibt", () => gast().ref(`bereich/ZZZZZZZZZZ/leute/${LENA}`).set(person("Lena")));
  await darf("Die Leitung schliesst die Aufnahme", () => leitung({ [`${B}/info/aufnahme`]: false }));
  await darfNicht("Max kommt zu spät", () => gast().ref(`${B}/leute/${MAX}`).set(person("Max")));
  await darf("Lena ist schon da und bleibt", () => gast().ref(`${B}/leute/${LENA}`).set(person("Lena", { online: false })));
  await darf("Die Leitung öffnet die Aufnahme wieder", () => leitung({ [`${B}/info/aufnahme`]: true }));
  await darf("Max kommt dazu", () => gast().ref(`${B}/leute/${MAX}`).set(person("Max")));
  await darf("Die Leitung entfernt und sperrt Max", () => leitung({ [`${B}/leute/${MAX}`]: null, [`${B}/gesperrt/${MAX}`]: "Max" }));
  await darfNicht("Max kommt wieder", () => gast().ref(`${B}/leute/${MAX}`).set(person("Max")));
  await darfNicht("Max hebt seine Sperre auf", () => gast().ref(`${B}/gesperrt/${MAX}`).remove());
  await darfNicht("Gast sperrt Lena", () => gast().ref(`${B}/gesperrt/${LENA}`).set("Lena"));
  await darf("Die Leitung lässt Max wieder zu", () => leitung({ [`${B}/gesperrt/${MAX}`]: null }));
  await darf("Max ist wieder da", () => gast().ref(`${B}/leute/${MAX}`).set(person("Max")));

  // Tische: wer darf, steht in den Einstellungen.
  const R1 = "K7QMX2PA9Z";
  const tisch = (mehr = {}) => ({ spiel: "tiefstapler", erstellt: 1, bereich: ID, name: "Enzian", ...mehr });
  await darf("Lena eröffnet einen Tisch", () => gast().ref(`tisch/${R1}`).update({ info: tisch(), wahl: { regel: "100", bots: 0 }, [`spieler/${LENA}`]: person("Lena") }));
  await darfNicht("Ein Tisch ohne Spielrunde", () => gast().ref("tisch/ZZZZZZZZZZ/info").set(tisch({ bereich: "ZZZZZZZZZZ" })));
  await darfNicht("Jemand schreibt den Tisch um", () => gast().ref(`tisch/${R1}/info/spiel`).set("zwoelferturm"));
  await darfNicht("Jemand setzt sich an einen Tisch, den es nicht gibt", () => gast().ref(`tisch/ZZZZZZZZZZ/spieler/${MAX}`).set(person("Max")));
  await darfNicht("Gast listet alle Tische", () => gast().ref("tisch").get());
  await darf("Gast liest den Tisch", () => gast().ref(`tisch/${R1}`).get());
  await darf("Max setzt sich dazu", () => gast().ref(`tisch/${R1}/spieler/${MAX}`).set(person("Max")));
  await darf("Am Tisch wird umgestellt", () => gast().ref(`tisch/${R1}/wahl`).set({ regel: "50", bots: 2 }));
  await darfNicht("Zehn Computer", () => gast().ref(`tisch/${R1}/wahl`).set({ regel: "50", bots: 10 }));
  const stand = { spiel: "tiefstapler", name: "Enzian", da: 2, leute: "Lena, Max", laeuft: false, seit: 1 };
  await darf("Der Tisch steht in der Spielrunde", () => gast().ref(`${B}/tische/${R1}`).set(stand));
  await darfNicht("Ein Tisch, der nicht hierher gehört", () => gast().ref(`${B}/tische/ZZZZZZZZZZ`).set(stand));
  await darf("Tisch weg von der Liste", () => gast().ref(`${B}/tische/${R1}`).remove());

  // Die Partie: eine nach der anderen, Züge nur anhängen.
  const partie = (nr, mehr = {}) => ({ nr, saat: 7, regel: "100", ms: 1, sitze: { 0: { k: LENA, n: "Lena" }, 1: { k: MAX, n: "Max" }, 2: { k: "bot1", n: "Uhu" } }, ...mehr });
  const P = `tisch/${R1}/partie`;
  await darfNicht("Die erste Partie ist nicht die zweite", () => gast().ref(P).set(partie(2)));
  await darfNicht("Eine Partie für eine Person", () => gast().ref(P).set(partie(1, { sitze: { 0: { k: LENA, n: "Lena" } } })));
  await darfNicht("Ein Zug ohne Partie", () => gast().ref(`tisch/${R1}/zuege/1/0`).set("aO1"));
  await darf("Die Partie beginnt", () => gast().ref(P).set(partie(1)));
  await darfNicht("Dieselbe Partie mit neuer Saat", () => gast().ref(P).set(partie(1, { saat: 8 })));
  await darfNicht("Die Saat der laufenden Partie ändern", () => gast().ref(`${P}/saat`).set(8));
  await darf("Ein Zug", () => gast().ref(`tisch/${R1}/zuege/1/0`).set("aO1"));
  await darf("Die Marke, dass der Computer übernimmt", () => gast().ref(`tisch/${R1}/zuege/1/1`).set("b*1"));
  await darfNicht("Ein Zug, der schon gemacht ist", () => gast().ref(`tisch/${R1}/zuege/1/0`).set("aO2"));
  await darfNicht("Ein Zug wird zurückgenommen", () => gast().ref(`tisch/${R1}/zuege/1/0`).remove());
  await darfNicht("Alle Züge löschen", () => gast().ref(`tisch/${R1}/zuege`).remove());
  await darfNicht("Ein Zug in einer Partie, die nicht läuft", () => gast().ref(`tisch/${R1}/zuege/2/0`).set("aO1"));
  await darfNicht("Ein Zug, der kein Zug ist", () => gast().ref(`tisch/${R1}/zuege/1/2`).set("<script>"));
  await darf("Die nächste Partie", () => gast().ref(P).set(partie(2)));
  await darfNicht("Ein Zug in der alten Partie", () => gast().ref(`tisch/${R1}/zuege/1/2`).set("aO3"));
  await darf("Jemanden erinnern, dass er dran ist", () => gast().ref(`tisch/${R1}/erinnern/${LENA}`).set({ t: 1, an: MAX }));
  await darfNicht("Eine Erinnerung mit Text", () => gast().ref(`tisch/${R1}/erinnern/${LENA}`).set({ t: 1, an: MAX, text: "x" }));

  // Ergebnisse: einmal, und nur von einem Tisch dieser Spielrunde.
  const ergebnis = (mehr = {}) => ({ raum: R1, spiel: "tiefstapler", ms: Date.now(), liste: [{ k: LENA, n: "Lena", p: 1, z: 42 }, { k: MAX, n: "Max", p: 2, z: 101 }], ...mehr });
  await darf("Das Ergebnis der Partie", () => gast().ref(`${B}/ergebnis/${R1}-1`).set(ergebnis()));
  await darfNicht("Dasselbe Ergebnis noch einmal", () => gast().ref(`${B}/ergebnis/${R1}-1`).set(ergebnis()));
  await darfNicht("Ein Ergebnis von einem fremden Tisch", () => gast().ref(`${B}/ergebnis/ZZZZZZZZZZ-1`).set(ergebnis({ raum: "ZZZZZZZZZZ" })));
  await darfNicht("Gast löscht ein Ergebnis", () => gast().ref(`${B}/ergebnis/${R1}-1`).remove());
  await darf("Die Leitung löscht ein Ergebnis", () => leitung({ [`${B}/ergebnis/${R1}-1`]: null }));

  // Nur die Leitung eröffnet: dann nicht mehr jeder.
  await darf("Die Leitung behält sich die Tische vor", () => leitung({ [`${B}/info/tische`]: "leitung" }));
  await darfNicht("Lena eröffnet trotzdem einen Tisch", () => gast().ref("tisch/MNPQRSTUVW/info").set(tisch()));
  // Die Runde: Partien auf mehreren Tischen, in einem einzigen Zug.
  const R2 = "RUNDETISCH";
  const R3 = "RUNDEZWEIX";
  const los = () => ({
    [`${B}/runde`]: { nr: 1, spiel: "zwoelferturm", regel: "15", ms: 1, sitze: { [LENA]: R2, [MAX]: R2, [MIA]: R3 } },
    [`tisch/${R2}/info`]: tisch({ spiel: "zwoelferturm", name: "Murmeltier" }),
    [`tisch/${R2}/wahl`]: { regel: "15", bots: 0 },
    [`tisch/${R2}/spieler/${LENA}`]: person("Lena", { online: false }),
    [`tisch/${R2}/spieler/${MAX}`]: person("Max", { online: false }),
    [`tisch/${R2}/partie`]: partie(1),
    [`${B}/tische/${R2}`]: { ...stand, spiel: "zwoelferturm", name: "Murmeltier", laeuft: true },
    [`tisch/${R3}/info`]: tisch({ spiel: "zwoelferturm", name: "Steinbock" }),
  });
  await darfNicht("Lena startet eine Runde", () => gast().ref().update(los()));
  await darfNicht("Lena startet eine Runde mit falschem Geheimnis", () => gast().ref().update({ [`bereichBeweis/${ID}`]: "falsch|1", ...los() }));
  await darf("Die Leitung startet eine Runde an zwei Tischen", () => leitung(los()));
  await darfNicht("Gast ändert, wer wo sitzt", () => gast().ref(`${B}/runde/sitze/${LENA}`).set(R3));
  await darf("Die Leitung schliesst die Spielrunde", () => leitung({ [`${B}/info/offen`]: false, [`${B}/info/tische`]: "alle" }));
  await darfNicht("In einer geschlossenen Spielrunde entsteht kein Tisch", () => gast().ref("tisch/MNPQRSTUVW/info").set(tisch()));
  await darf("Am Tisch wird noch fertig gespielt", () => gast().ref(`tisch/${R2}/zuege/1/0`).set("aE00"));

  // Ein neuer Leitungs-Link: Der alte gilt nicht mehr.
  const NEU = "zZ3dE5fG7hJ9kL2mN4pQ6rS8";
  await darf("Admin gibt einen neuen Leitungs-Link aus", () => admin().ref(`bereichGeheim/${ID}`).set(NEU));
  await darfNicht("Der alte Leitungs-Link gilt nicht mehr", () => leitung({ [`${B}/info/offen`]: true }));
  await darf("Der neue Leitungs-Link gilt", () => leitung({ [`${B}/info/offen`]: true }, NEU));
  await darf("Admin liest alle Tische («Wer spielt»)", () => admin().ref("tisch").get());
  await darf("Admin findet die Tische einer Spielrunde", () => admin().ref("tisch").orderByChild("info/bereich").equalTo(ID).get());
  await darf("Admin löscht die Spielrunde samt Tischen", () => admin().ref().update({ [B]: null, [`bereichGeheim/${ID}`]: null, [`bereichBeweis/${ID}`]: null, [`tisch/${R1}`]: null, [`tisch/${R2}`]: null, [`tisch/${R3}`]: null }));
  await darfNicht("Danach gilt auch der Leitungs-Link nicht mehr", () => leitung({ [`${B}/info`]: info() }, NEU));
}
