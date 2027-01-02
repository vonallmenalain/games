/*
 * admin.js – Der Adminbereich: anmelden, aufräumen, Turniere ausrichten.
 * ---------------------------------------------------------------------------
 * Drei Dinge kann er, und alle darf sonst niemand: die Spiele verwalten –
 * suchen, einstufen, auf die Startseite stellen –, Einträge aus der
 * Bestenliste löschen oder zusammenführen – und Turniere anlegen, anhalten,
 * beenden und wieder wegräumen. Dazu zeigt er, was in der Bestenliste steckt: je Spiel, je
 * Spieler (mit einer eigenen Auswertung), nach Tier, Startseite oder
 * Turnier gefiltert – und bei den Spielern nach Zeitraum, aus den einzelnen
 * Runden (miniRunden). Dieselben Runden zeigt der Spielverlauf eines
 * Spielers einzeln, mit Uhrzeit und woher – in seiner Auswertung alle, im
 * Turnier nur die darin.
 *
 * Wozu das gut ist: Eine Liste, in die jeder ohne Konto schreiben darf, ist
 * irgendwann eine Liste, in der ein Name steht, den man dort nicht haben will.
 * Dann braucht es jemanden, der ihn wegnehmen kann. Genau dafür – und für
 * nichts anderes – gibt es hier überhaupt eine Anmeldung.
 *
 * Drei Wege hinein, alle drei in Firebase eingeschaltet:
 *
 *   Google        ein Klick, Adresse von sich aus bestätigt
 *   E-Mail-Link   Link kommt per Mail, kein Passwort im Kopf
 *   Passwort      klassisch; die Adresse muss bestätigt sein, sonst gilt sie
 *                 den Regeln nicht (firestore.rules, istAdmin)
 *
 * In einer Deploy Preview von Netlify meldet Google über die Live-Adresse an
 * (siehe Anmeldung in einer Netlify-Vorschau weiter unten).
 *
 * Wer Admin ist, entscheidet nicht diese Datei, sondern firestore.rules.
 * Hier steht dieselbe Adresse noch einmal – aber nur, um dem Angemeldeten
 * sagen zu können, woran es liegt. Wer sie hier hineinschriebe, käme trotzdem
 * an keinen Eintrag: Die Datenbank fragt nicht den Browser.
 */
(() => {
  "use strict";

  if (document.body?.dataset?.page !== "admin") return;

  const ADMINS = ["alain.sc2@gmail.com"];
  const MAIL_KEY = "mini.admin.mail";
  // Dass hier ein Admin angemeldet ist – für den Knopf auf der Startseite
  // (mini-games.js, adminKnopf). Die Spielseiten können die Anmeldung nicht
  // selbst lesen: Sie laden firebase-auth gar nicht erst.
  const ADMIN_KEY = "mini.admin";
  const MAX_EINTRAEGE = 2000;

  const cloud = () => window.MiniCloud || null;
  const hs = () => window.LernappHighscore || null;
  const mini = () => window.LernappMini || null;
  const tn = () => window.LernappTurnier || null;

  const wirt = document.querySelector("[data-admin]");
  if (!wirt) return;

  // Solange diese Arbeit an der Datenbank läuft, lädt eine neue Version nicht
  // dazwischen (admin-version.js). Was über cloud.js geht, zählt dort schon.
  const ungestoert = (arbeit) => window.AdminVersion?.waehrend(arbeit) ?? arbeit;

  // ---------------------------------------------------------------------------
  // Bausteine
  // ---------------------------------------------------------------------------
  function el(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }

  function knopf(text, klasse, beiKlick) {
    const node = el("button", `adm-knopf ${klasse || ""}`.trim(), text);
    node.type = "button";
    node.addEventListener("click", beiKlick);
    return node;
  }

  // Ein Link, der wie ein Knopf aussieht – «Öffnen», «Zu den Spielen». Er
  // braucht dieselbe Grundklasse adm-knopf wie jeder Knopf: Mit der Farbe
  // allein (adm-knopf-klein, -hell, -voll) stand er als unterstrichener Text
  // auf einem Farbfleck da.
  function knopfLink(text, klasse, href) {
    const node = el("a", `adm-knopf ${klasse || ""}`.trim(), text);
    node.href = href;
    return node;
  }

  function feld(art, platzhalter, autocomplete) {
    const node = el("input", "adm-feld");
    node.type = art;
    node.placeholder = platzhalter;
    if (autocomplete) node.autocomplete = autocomplete;
    return node;
  }

  // Das offene Turnierformular, falls eines offen ist – für den Zurück-Knopf
  // des Browsers (baueTurniere, schliesse). Wohin danach gerollt wird,
  // entscheidet schliesse selbst; der Browser soll dabei nicht dazwischen
  // rollen.
  let formularZu = null;
  window.addEventListener("popstate", () => formularZu?.());
  try { history.scrollRestoration = "manual"; } catch { /* dann eben nicht */ }

  // Alles weg, was gerade dasteht – auch ein offenes Turnierformular samt
  // seiner Ansicht für sich allein.
  function leere() {
    wirt.innerHTML = "";
    wirt.classList.remove("ist-formular");
    formularZu = null;
    dashboard?.zu({ still: true });
    aktivAus();
  }

  // Die Spiele zu zweit und die eigenen kennt highscore.js nicht (keine
  // Bestenliste) – ihren Namen sagt mini-games.js (ZWEI_SPIELER,
  // EIGENE_SPIELE).
  const titel = (id) => [...(mini()?.ZWEI_SPIELER || []), ...(mini()?.EIGENE_SPIELE || [])].find((s) => s.id === id)?.titel || hs()?.titel?.(id) || id;
  // Ein Spiel aus dem Archiv gibt es in der App nicht mehr (mini-games.js,
  // ARCHIV). In alten Runden und Turnieren steht sein Titel noch, ohne Zusatz;
  // von einem Spiel, das niemand mehr kennt, bleibt nur die Kennung.
  const archiviert = (id) => (mini()?.ARCHIV || []).some((s) => s.id === id);
  const titelOderRest = (id, bekannt) => (bekannt || archiviert(id) ? titel(id) : `${id} (kein Spiel mehr)`);
  const zahlWort = (anzahl, eins, viele) => `${anzahl} ${anzahl === 1 ? eins : viele}`;
  const einheit = (id) => hs()?.spiel?.(id)?.einheit || "Punkte";

  function wann(ms) {
    const zahl = Number(ms) || 0;
    if (!zahl) return "–";
    try {
      return new Date(zahl).toLocaleString("de-CH", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
      });
    } catch { return new Date(zahl).toISOString().slice(0, 16).replace("T", " "); }
  }

  // Kürzer für die Tabellen: ohne Jahr, solange es dieses Jahr ist.
  function wannKurz(ms) {
    const zahl = Number(ms) || 0;
    if (!zahl) return "–";
    const datum = new Date(zahl);
    const diesesJahr = datum.getFullYear() === new Date().getFullYear();
    try {
      return datum.toLocaleString("de-CH", diesesJahr
        ? { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }
        : { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch { return wann(zahl); }
  }

  // ---------------------------------------------------------------------------
  // Anmeldung
  // ---------------------------------------------------------------------------
  const istAdmin = (nutzer) => Boolean(nutzer?.email)
    && nutzer.emailVerified
    && ADMINS.includes(String(nutzer.email).toLowerCase());

  function auth() {
    const app = cloud()?.app?.();
    if (!app || !window.firebase?.auth) return null;
    return window.firebase.auth(app);
  }

  // Wohin der E-Mail-Link zurückführt: genau auf diese Seite. Ohne Suchteil –
  // Firebase hängt seinen eigenen an, und zwei Fragezeichen vertragen sich
  // nicht.
  const hierher = () => `${window.location.origin}${window.location.pathname}`;

  function merkeMail(adresse) {
    try { localStorage.setItem(MAIL_KEY, adresse); } catch { /* privater Modus */ }
  }

  // Gesetzt, solange Firebase einen Admin meldet; weg, sobald nicht mehr –
  // beim Abmelden, bei einem fremden Konto, bei einer abgelaufenen Anmeldung.
  function merkeAdmin(angemeldet) {
    try {
      if (angemeldet) localStorage.setItem(ADMIN_KEY, "ja");
      else localStorage.removeItem(ADMIN_KEY);
    } catch { /* privater Modus – dann eben ohne Knopf */ }
  }
  function gemerkteMail() {
    try { return localStorage.getItem(MAIL_KEY) || ""; } catch { return ""; }
  }

  function fehlerText(fehler) {
    const code = String(fehler?.code || "");
    if (code === "auth/invalid-email") return "Diese Adresse sieht nicht wie eine Adresse aus.";
    if (code === "auth/missing-password") return "Ohne Passwort geht es nicht.";
    if (code === "auth/weak-password") return "Das Passwort ist zu kurz – mindestens sechs Zeichen.";
    if (code === "auth/email-already-in-use") return "Für diese Adresse gibt es schon ein Konto. Melde dich damit an.";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
      return "Adresse oder Passwort stimmen nicht.";
    }
    if (code === "auth/too-many-requests") return "Zu viele Versuche. Warte einen Moment.";
    if (code === "auth/popup-closed-by-user") return "Das Fenster wurde geschlossen, bevor die Anmeldung durch war.";
    if (code === "auth/unauthorized-domain") {
      return `Diese Adresse (${window.location.hostname}) ist in Firebase nicht freigegeben. Authentication → Settings → Authorized domains.`;
    }
    if (code === "auth/operation-not-allowed") return "Diese Anmeldeart ist in Firebase nicht eingeschaltet.";
    return fehler?.message ? String(fehler.message) : "Das hat nicht geklappt.";
  }

  // ---------------------------------------------------------------------------
  // Anmeldung in einer Netlify-Vorschau
  // ---------------------------------------------------------------------------
  /*
   * Firebase lässt «Mit Google anmelden» nur auf freigegebenen Adressen zu
   * (Authorized domains) und kennt dort keine Platzhalter – jede Deploy
   * Preview hat aber ihre eigene Adresse. Deshalb holt sich die Vorschau das
   * Google-Token über die Live-Adresse: Dort öffnet sich ein Fenster
   * (/admin?vorschau=<Adresse der Vorschau>), das bei Google anmeldet und das
   * Token per postMessage zurückschickt. Damit meldet sich die Vorschau bei
   * Firebase an – signInWithCredential fragt nicht nach der Domain. Dasselbe
   * wie im Entdecker.
   *
   * Das Token geht nur an Vorschauen dieses Netlify-Projekts, und nur an
   * solche aus diesem Repository selbst: an die Deploy Preview eines eigenen
   * Pull Requests (deploy-preview-<n>--…) und an einen einzelnen Deploy
   * (<kennung>--…), wenn er aus main gebaut ist – so zeigt Netlify den Stand,
   * der noch nicht veröffentlicht ist – oder zu einem eigenen Pull Request
   * gehört. Das Repository ist öffentlich: Einen Pull Request aus einem Fork
   * kann jeder öffnen, und seine Vorschau führt fremden Code aus. Woher ein
   * Pull Request kommt, sagt die GitHub-API, woraus ein Deploy gebaut ist,
   * die Netlify-API (beide ohne Anmeldung).
   *
   * Das Fenster auf der Live-Adresse braucht diese Fassung von admin.js –
   * erst wenn sie dort veröffentlicht ist, geht die Anmeldung in Vorschauen.
   */
  const LIVE = "https://games.alae.app";
  const REPO = "vonallmenalain/games";
  // Die Seite dieses Projekts bei Netlify (gamesrepo).
  const NETLIFY_SEITE = "f509e792-125f-4e61-aade-64425bb5dde2";
  const VORSCHAU = /^https:\/\/(?:deploy-preview-(\d+)|([0-9a-f]{24}))--gamesrepo\.netlify\.app$/;
  const VORSCHAU_NACHRICHT = "mini:vorschau-anmeldung";
  const inVorschau = () => VORSCHAU.test(window.location.origin);
  const authFehler = (code) => Object.assign(new Error(code), { code });

  // In der Vorschau: das Fenster auf der Live-Adresse öffnen und auf das
  // Token warten.
  function googleUeberLive() {
    const fenster = window.open(`${LIVE}/admin?vorschau=${encodeURIComponent(window.location.origin)}`,
      "mini-vorschau-anmeldung", "popup,width=480,height=680");
    if (!fenster) return Promise.reject(authFehler("auth/popup-blocked"));
    return new Promise((fertig, scheitert) => {
      function bote(ereignis) {
        if (ereignis.source !== fenster || ereignis.origin !== LIVE) return;
        const d = ereignis.data;
        if (d?.type !== VORSCHAU_NACHRICHT) return;
        const idToken = typeof d.idToken === "string" ? d.idToken : null;
        const accessToken = typeof d.accessToken === "string" ? d.accessToken : null;
        if (!idToken && !accessToken) return;
        stop();
        fertig(window.firebase.auth.GoogleAuthProvider.credential(idToken, accessToken));
      }
      // Fenster ohne Anmeldung geschlossen: wie bei signInWithPopup.
      const uhr = window.setInterval(() => {
        if (!fenster.closed) return;
        stop();
        scheitert(authFehler("auth/popup-closed-by-user"));
      }, 500);
      function stop() {
        window.removeEventListener("message", bote);
        window.clearInterval(uhr);
      }
      window.addEventListener("message", bote);
    });
  }

  // Stammt der Pull Request aus diesem Repository (und nicht aus einem Fork)?
  async function eigenerPullRequest(nummer) {
    try {
      const antwort = await fetch(`https://api.github.com/repos/${REPO}/pulls/${nummer}`, { headers: { Accept: "application/vnd.github+json" } });
      if (!antwort.ok) return false;
      const pr = await antwort.json();
      return pr?.head?.repo?.full_name === REPO && pr?.base?.repo?.full_name === REPO;
    } catch { return false; }
  }

  // Ein einzelner Deploy: Woraus ist er gebaut? Vertraut wird dem Stand von
  // main und der Vorschau eines eigenen Pull Requests – zurück kommt, was es
  // ist, sonst null.
  async function eigenerDeploy(kennung) {
    try {
      const antwort = await fetch(`https://api.netlify.com/api/v1/deploys/${kennung}`, { headers: { Accept: "application/json" } });
      if (!antwort.ok) return null;
      const d = await antwort.json();
      if (d?.id !== kennung || d?.site_id !== NETLIFY_SEITE) return null;
      if (d.context === "production" && d.branch === "main") return `Stand von main, ${String(d.commit_ref || "").slice(0, 7)}`;
      const nummer = String(d.review_id ?? "");
      if (d.context === "deploy-preview" && /^\d+$/.test(nummer) && await eigenerPullRequest(nummer)) return `Pull Request #${nummer}`;
      return null;
    } catch { return null; }
  }

  // Auf der Live-Adresse, im Fenster, das eine Vorschau geöffnet hat: bei
  // Google anmelden – mit einer zweiten Anwendung ohne Speicher (cloud.js,
  // vorschauApp), die eigene Anmeldung hier bleibt, wie sie ist – und das
  // Token an die Vorschau schicken.
  async function zeigeVorschauAnmeldung(ziel) {
    leere();
    const karte = el("section", "adm-karte adm-anmeldung");
    const logo = mini()?.marke?.("ar-marke-klein");
    if (logo) karte.append(logo);
    karte.append(el("h1", "adm-titel", "Anmeldung für die Vorschau"));
    wirt.append(karte);
    const opener = window.opener;
    const treffer = VORSCHAU.exec(ziel);
    const zurueck = el("a", "adm-klein-link", "Zum Adminbereich");
    zurueck.href = "/admin";
    if (!opener || !treffer) {
      karte.append(el("p", "adm-lead", "Diese Seite öffnet sich aus einer Vorschau des Adminbereichs."), zurueck);
      return;
    }
    const [, nummer, kennung] = treffer;
    const lead = el("p", "adm-lead", `Die Vorschau ${new URL(ziel).host} möchte dich mit deinem Google-Konto anmelden.`);
    const meldung = el("p", "adm-meldung", "Die Vorschau wird geprüft...");
    karte.append(lead, meldung);
    const sage = (text, art = "") => {
      meldung.textContent = text;
      meldung.className = `adm-meldung ${art}`.trim();
    };
    const woher = nummer
      ? ((await eigenerPullRequest(nummer)) ? `Pull Request #${nummer}` : null)
      : await eigenerDeploy(kennung);
    if (!woher) {
      sage(`Diese Vorschau stammt weder aus main noch aus einem Pull Request von ${REPO} – oder GitHub und Netlify antworten gerade nicht. Angemeldet wird nur in eigenen Vorschauen.`, "ist-fehler");
      karte.append(zurueck);
      return;
    }
    lead.textContent = `Die Vorschau ${new URL(ziel).host} (${woher}) möchte dich mit deinem Google-Konto anmelden.`;
    sage("");
    const google = knopf("Mit Google anmelden", "adm-knopf-voll", async () => {
      const app = cloud()?.vorschauApp?.();
      if (!app || !window.firebase?.auth) { sage("Firebase ist nicht geladen.", "ist-fehler"); return; }
      const a = window.firebase.auth(app);
      sage("Fenster öffnet sich...");
      try {
        await a.setPersistence(window.firebase.auth.Auth.Persistence.NONE);
        const anbieter = new window.firebase.auth.GoogleAuthProvider();
        anbieter.setCustomParameters({ prompt: "select_account" });
        const ergebnis = await a.signInWithPopup(anbieter);
        const nachweis = ergebnis?.credential || null;
        await a.signOut();
        if (!nachweis?.idToken && !nachweis?.accessToken) { sage("Google hat kein Token geschickt.", "ist-fehler"); return; }
        opener.postMessage({ type: VORSCHAU_NACHRICHT, idToken: nachweis.idToken || null, accessToken: nachweis.accessToken || null }, ziel);
        google.remove();
        sage("Angemeldet. Dieses Fenster schliesst sich gleich.", "ist-gut");
        window.setTimeout(() => window.close(), 1200);
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
      }
    });
    karte.append(google);
  }

  function zeigeAnmeldung(hinweis) {
    leere();
    const karte = el("section", "adm-karte adm-anmeldung");
    const logo = mini()?.marke?.("ar-marke-klein");
    if (logo) karte.append(logo);
    karte.append(el("h1", "adm-titel", "Adminbereich"));
    karte.append(el("p", "adm-lead", "Die Bestenlisten der arcade – ansehen und aufräumen."));

    const meldung = el("p", "adm-meldung");
    if (hinweis) meldung.textContent = hinweis;
    karte.append(meldung);
    const sage = (text, art = "") => {
      meldung.textContent = text;
      meldung.className = `adm-meldung ${art}`.trim();
    };

    // --- Google ---------------------------------------------------------------
    const google = knopf("Mit Google anmelden", "adm-knopf-voll", async () => {
      const a = auth();
      if (!a) { sage("Firebase ist nicht geladen.", "ist-fehler"); return; }
      sage("Fenster öffnet sich...");
      // In einer Netlify-Vorschau: über die Live-Adresse.
      if (inVorschau()) {
        try {
          await a.signInWithCredential(await googleUeberLive());
        } catch (fehler) {
          sage(fehlerText(fehler), "ist-fehler");
        }
        return;
      }
      const anbieter = new window.firebase.auth.GoogleAuthProvider();
      try {
        await a.signInWithPopup(anbieter);
      } catch (fehler) {
        // Ein blockiertes Fenster ist kein Fehler des Nutzers – dann eben
        // über eine Weiterleitung.
        if (["auth/popup-blocked", "auth/cancelled-popup-request", "auth/operation-not-supported-in-this-environment"].includes(fehler?.code)) {
          try { await a.signInWithRedirect(anbieter); return; } catch (zweiter) { sage(fehlerText(zweiter), "ist-fehler"); return; }
        }
        sage(fehlerText(fehler), "ist-fehler");
      }
    });
    karte.append(google);

    karte.append(el("p", "adm-trenner", "oder"));

    // --- E-Mail: Link oder Passwort ---------------------------------------
    // Eine Adresse für beide Wege. Mit Passwort meldet «Anmelden» an, ohne
    // schickt «Link per E-Mail» einen Link, der anmeldet.
    const mailForm = el("form", "adm-form adm-form-mail");
    const mailFeld = feld("email", "deine@adresse.ch", "email");
    mailFeld.value = gemerkteMail();
    mailFeld.required = true;
    const pwFeld = feld("password", "Passwort", "current-password");
    const pwKnopf = el("button", "adm-knopf adm-knopf-hell", "Anmelden");
    pwKnopf.type = "submit";
    const mailKnopf = el("button", "adm-knopf adm-knopf-hell", "Link per E-Mail");
    mailKnopf.type = "button";
    const mailKnoepfe = el("div", "adm-form-knoepfe");
    mailKnoepfe.append(pwKnopf, mailKnopf);
    mailForm.append(mailFeld, pwFeld, mailKnoepfe);
    mailKnopf.addEventListener("click", async () => {
      const a = auth();
      const adresse = mailFeld.value.trim();
      if (!a || !mailFeld.reportValidity() || !adresse) return;
      sage("Link wird verschickt...");
      try {
        await a.sendSignInLinkToEmail(adresse, { url: hierher(), handleCodeInApp: true });
        merkeMail(adresse);
        sage(`Der Link ist unterwegs an ${adresse}. Öffne ihn auf diesem Gerät.`, "ist-gut");
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
      }
    });
    mailForm.addEventListener("submit", async (ereignis) => {
      ereignis.preventDefault();
      const a = auth();
      if (!a) return;
      if (!pwFeld.value) { sage("Passwort eingeben – oder «Link per E-Mail».", "ist-fehler"); pwFeld.focus(); return; }
      sage("Wird angemeldet...");
      try {
        await a.signInWithEmailAndPassword(mailFeld.value.trim(), pwFeld.value);
        merkeMail(mailFeld.value.trim());
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
      }
    });
    karte.append(mailForm);

    // Beim allerersten Mal gibt es das Konto noch nicht. Das Anlegen steht
    // klein daneben statt als eigener Weg: Wer hier landet, meldet sich in
    // aller Regel an und legt nichts an.
    const nebenbei = el("p", "adm-klein");
    nebenbei.append(document.createTextNode("Noch kein Konto mit Passwort? "));
    nebenbei.append(knopf("Anlegen", "adm-knopf-text", async () => {
      const a = auth();
      if (!a) return;
      const adresse = mailFeld.value.trim();
      if (!adresse || !pwFeld.value) { sage("Adresse und Passwort ausfüllen, dann anlegen.", "ist-fehler"); return; }
      sage("Konto wird angelegt...");
      try {
        const { user } = await a.createUserWithEmailAndPassword(adresse, pwFeld.value);
        merkeMail(adresse);
        await user.sendEmailVerification({ url: hierher() });
        sage("Konto angelegt. Bestätige die Adresse über den Link in der Mail – vorher gilt sie den Regeln nicht.", "ist-gut");
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
      }
    }));
    karte.append(nebenbei);

    const zurueck = el("a", "adm-klein-link", "Zurück zur arcade");
    zurueck.href = "/";
    karte.append(zurueck);

    wirt.append(karte);
  }

  function zeigeKeinAdmin(nutzer) {
    leere();
    const karte = el("section", "adm-karte adm-anmeldung");
    const logo = mini()?.marke?.("ar-marke-klein");
    if (logo) karte.append(logo);
    karte.append(el("h1", "adm-titel", "Adminbereich"));
    karte.append(el("p", "adm-meldung ist-fehler", nutzer.emailVerified
      ? `Angemeldet als ${nutzer.email} – aber das ist kein Admin dieser Site.`
      : `Angemeldet als ${nutzer.email}, aber die Adresse ist noch nicht bestätigt. Ohne Bestätigung gilt sie den Regeln nicht.`));
    if (!nutzer.emailVerified) {
      karte.append(knopf("Bestätigungsmail noch einmal schicken", "adm-knopf-voll", async () => {
        try {
          await nutzer.sendEmailVerification({ url: hierher() });
          karte.querySelector(".adm-meldung").textContent = "Die Mail ist unterwegs. Nach dem Klick auf den Link diese Seite neu laden.";
        } catch (fehler) {
          karte.querySelector(".adm-meldung").textContent = fehlerText(fehler);
        }
      }));
    }
    karte.append(knopf("Abmelden", "adm-knopf-hell", () => auth()?.signOut()));
    wirt.append(karte);
  }

  // ---------------------------------------------------------------------------
  // Der Adminbereich selbst
  // ---------------------------------------------------------------------------
  // Gelesen wird die ganze Sammlung, nicht Spiel für Spiel: Hier sollen auch
  // die Einträge auftauchen, deren Spiel es gar nicht mehr gibt – die sieht
  // sonst niemand, und aufräumen kann man nur, was man sieht.
  //
  // Ganz beim ersten Aufbau auf einem Gerät und mit «Neu laden» (siehe
  // unten). Nach einer Aktion (neuLaden) nur, was seither geschrieben wurde
  // (cloud.js, eintraegeSeit) – und was diese Seite selbst gelöscht hat,
  // fällt hier weg (geloeschtHier): Bis November 2026 las jede Aktion die
  // ganze Sammlung und alle Turniere neu. Was ein anderes Gerät inzwischen
  // gelöscht hat, zeigt «Neu laden».
  //
  // Und über die Seite hinaus (Dezember 2026): Bis dahin las jeder Aufruf
  // des Adminbereichs die ganze Sammlung, gut 600 Dokumente – wer ihn ein
  // paarmal am Tag öffnet, um zu sehen, wer spielt, las Tausende. Jetzt
  // merkt sich das Gerät die Einträge (EINTRAEGE_SPEICHER) mit dem Stand des
  // Servers und liest beim nächsten Aufbau nur, was seither geschrieben
  // wurde – wie die Startseite (cloud.js, ergebnisse). Ganz wird gelesen:
  // mit «Neu laden», nach EINTRAEGE_VOLL_MS, und wenn ein anderes Gerät
  // seit dem letzten Mal gelöscht oder zusammengeführt hat (der Stempel in
  // config/miniGames, cloud.js listenStand – das eigene Löschen führt den
  // Speicher selbst nach).
  //
  //   mini.admin.eintraege  { v: 1, stand, vollMs, stempel, eintraege }
  let eintraegeStand = null;           // { nachId: Map, stand: Uhr des Servers, vollMs }
  const geloeschtHier = new Set();
  const EINTRAEGE_SPEICHER = "mini.admin.eintraege";
  const EINTRAEGE_VOLL_MS = 24 * 60 * 60 * 1000;
  function eintraegeGemerkt() {
    try {
      const roh = JSON.parse(localStorage.getItem(EINTRAEGE_SPEICHER) || "null");
      if (roh?.v !== 1 || !Array.isArray(roh.eintraege) || !(roh.stand > 0) || !(roh.vollMs > 0)) return null;
      const alter = Date.now() - roh.vollMs;
      if (alter < 0 || alter >= EINTRAEGE_VOLL_MS) return null;
      // Gelöscht oder zusammengeführt, seit die Liste ganz gelesen wurde –
      // von einem anderen Gerät: Das sagt nur der Stempel.
      if ((Number(cloud()?.listenStand?.()) || 0) > (Number(roh.stempel) || 0)) return null;
      return { nachId: new Map(roh.eintraege.filter((e) => e?.id).map((e) => [e.id, e])), stand: roh.stand, vollMs: roh.vollMs };
    } catch { return null; }
  }
  function eintraegeMerken() {
    try {
      if (!eintraegeStand) { localStorage.removeItem(EINTRAEGE_SPEICHER); return; }
      localStorage.setItem(EINTRAEGE_SPEICHER, JSON.stringify({
        v: 1,
        stand: eintraegeStand.stand,
        vollMs: eintraegeStand.vollMs,
        stempel: Number(cloud()?.listenStand?.()) || 0,
        eintraege: [...eintraegeStand.nachId.values()],
      }));
    } catch { /* voll oder privat – dann liest der nächste Aufbau eben alles */ }
  }
  async function alleEintraege({ voll = false } = {}) {
    const db = cloud()?.db?.();
    if (!db) throw new Error("Firestore ist nicht bereit.");
    if (!voll && !eintraegeStand && cloud()?.eintraegeSeit && cloud()?.listenStand) {
      // Erst das Dokument mit dem Stempel (einmal je Seite gelesen, der
      // Aufbau braucht es ohnehin): Ohne es wüsste das Gerät nicht, ob
      // seither anderswo gelöscht wurde.
      await Promise.resolve(cloud().offeneSpiele?.()).catch(() => null);
      eintraegeStand = eintraegeGemerkt();
    }
    let geaendert = null;
    if (!voll && eintraegeStand && cloud()?.eintraegeSeit) {
      try {
        geaendert = await cloud().eintraegeSeit(Math.max(1, eintraegeStand.stand - 2 * MINUTE));
      } catch (fehler) {
        // Dann eben ganz, wie vorher.
        console.warn("Nach den geänderten Einträgen liess sich nicht fragen", fehler);
        geaendert = null;
      }
    }
    if (Array.isArray(geaendert?.liste)) {
      const { liste, bis } = geaendert;
      liste.forEach((e) => eintraegeStand.nachId.set(e.id, e));
      geloeschtHier.forEach((id) => eintraegeStand.nachId.delete(id));
      geloeschtHier.clear();
      eintraegeStand.stand = Math.max(eintraegeStand.stand, bis);
      eintraegeMerken();
      return [...eintraegeStand.nachId.values()];
    }
    const schnappschuss = await db.collection("miniScores").limit(MAX_EINTRAEGE).get();
    const liste = [];
    schnappschuss.forEach((doc) => {
      const eintrag = cloud().lies(doc);
      if (eintrag) liste.push(eintrag);
    });
    const stand = liste.reduce((m, e) => Math.max(m, Number(e.stempelMs) || 0), 0);
    geloeschtHier.clear();
    eintraegeStand = stand > 0 ? { nachId: new Map(liste.map((e) => [e.id, e])), stand, vollMs: Date.now() } : null;
    eintraegeMerken();
    return liste;
  }

  // Ein Eintrag geht mit seinem Geist: Er heisst gleich (<spiel>_<spieler>).
  // Bliebe die Aufzeichnung stehen, könnte der Spieler sie nie ersetzen –
  // ein schwächerer Lauf überschreibt keinen besseren –, und neben ihm liefe
  // nie wieder sein eigener Geist.
  //
  // Und mit seinen Runden (miniRunden, cloud.js loescheRunden): Wer aus der
  // Liste genommen wurde, taucht auch in keinem Zeitraum mehr auf. Nur beim
  // Zusammenführen bleiben sie – dort sind sie schon umgezogen (runden:
  // false).
  //
  // Und mit dem Stempel in config/miniGames (cloud.js, setzeListenStand): Die
  // Listen auf den Geräten fragen sonst nur nach Geändertem – und ein
  // gelöschter Eintrag ändert sich nicht mehr. Mit dem Stempel liest jede
  // Startseite einmal alles, und der Gelöschte ist auch dort weg.
  async function loesche(eintraege, { runden = true } = {}) {
    const db = cloud()?.db?.();
    if (!db) throw new Error("Firestore ist nicht bereit.");
    const liste = (Array.isArray(eintraege) ? eintraege : [eintraege]).filter((e) => e?.id);
    for (const e of liste) {
      await db.collection("miniScores").doc(e.id).delete();
      geloeschtHier.add(e.id);
      try { await db.collection("miniGeister").doc(e.id).delete(); } catch (fehler) {
        console.warn("Der Geist zum Eintrag ist geblieben", fehler);
      }
    }
    if (liste.length) {
      try {
        await cloud().setzeListenStand?.({ weg: liste.map((e) => e.id), offen: mini()?.alleSpiele?.() || [] });
      } catch (fehler) {
        // Dann sehen es die Geräte spätestens nach einem Tag (cloud.js,
        // LISTEN_VOLL_MS).
        console.warn("Der Stempel für die Listen ist nicht gesetzt", fehler);
      }
    }
    if (!runden || !liste.length) return;
    try { await cloud().loescheRunden?.(liste); } catch (fehler) {
      console.warn("Die Runden zum Eintrag sind geblieben", fehler);
    }
  }

  // ---------------------------------------------------------------------------
  // Ein Name auf mehreren Geräten
  // ---------------------------------------------------------------------------
  /*
   * Wer denselben Namen auf zwei Geräten eingetragen hat, ist ein Spieler und
   * steht in jeder Liste einmal da (mini-games.js, verdichte) – in der
   * Datenbank aber zweimal, je Gerät ein Eintrag je Spiel. Neue Runden
   * landen inzwischen unter einer Kennung (mini-games.js, stammKennung); was
   * davor unter den anderen entstand, führt das hier zusammen:
   *
   *   je Spiel ein Eintrag   unter der Kennung, unter der am meisten gespielt
   *                          wurde: die beste Zahl, alle Runden zusammen,
   *                          das früheste erste Mal
   *   der beste Lauf         zieht mit um, wenn er besser ist als der, der
   *                          dort schon liegt
   *   die anderen            werden gelöscht, samt ihren Läufen
   *
   * Alles innerhalb der Regeln, die für jeden gelten: Punkte fallen nicht,
   * Runden steigen. Nur das Löschen braucht den Admin. Ein neuer Eintrag
   * beginnt mit einer Runde (firestore.rules) – fehlt er unter der Kennung,
   * wird er erst so angelegt und dann auf die Summe gesetzt.
   *
   * Turniere bleiben, wie sie sind: Dort hängen die Versuche an der Kennung,
   * und ein Turnier ist bald vorbei.
   *
   * Bevor etwas gelöscht wird, steht für jede andere Kennung fest, wohin es
   * weitergeht (cloud.js, setzeUmzuege): Ein Gerät, das noch unter einer
   * davon spielt, zieht beim nächsten Öffnen mit um (mini-games.js,
   * folgeUmzug), statt unter ihr neu anzufangen. umzug: false, wenn das
   * schon geschehen ist (fuehreNamenZusammen).
   */
  async function fuehreZusammen(person, { umzug = true } = {}) {
    const db = cloud()?.db?.();
    if (!db) throw new Error("Firestore ist nicht bereit.");
    const stamm = mini()?.stammVon?.(person.eintraege);
    if (!stamm) return 0;
    const jetzt = () => ({
      updatedAtMs: Date.now(),
      updatedAt: window.firebase?.firestore?.FieldValue?.serverTimestamp?.() || null,
    });
    const nameVomStamm = person.eintraege.find((e) => e.spieler === stamm)?.name || person.name;
    if (umzug) {
      try {
        await cloud().setzeUmzuege?.(person.eintraege.map((e) => e.spieler), { nach: stamm, name: nameVomStamm });
      } catch (fehler) {
        // Derselbe Name findet seine Kennung auch so wieder (stammKennung).
        console.warn("Der Umzug ist nicht vermerkt", fehler);
      }
    }
    const nachSpiel = new Map();
    person.eintraege.forEach((e) => {
      if (!nachSpiel.has(e.game)) nachSpiel.set(e.game, []);
      nachSpiel.get(e.game).push(e);
    });

    let geloescht = 0;
    for (const [spiel, eintraege] of nachSpiel) {
      const andere = eintraege.filter((e) => e.spieler !== stamm);
      if (!andere.length) continue;
      const ziel = eintraege.find((e) => e.spieler === stamm) || null;
      const name = ziel?.name || nameVomStamm;
      const punkte = Math.max(...eintraege.map((e) => e.punkte));
      const versuche = eintraege.reduce((summe, e) => summe + Math.max(1, e.versuche), 0);
      const erste = eintraege.map((e) => e.erstesMs).filter((ms) => ms > 0);
      const seit = erste.length ? { erstesMs: Math.min(...erste) } : {};
      // Die Spielzeit aller Geräte zusammen – mehr als eine Runde auf
      // einmal, das darf nur der Admin (firestore.rules).
      const spielMs = eintraege.reduce((summe, e) => summe + (Number(e.spielMs) || 0), 0);
      const zeit = spielMs > 0 ? { spielMs } : {};

      const ref = db.collection("miniScores").doc(`${spiel}_${stamm}`);
      if (!ziel) await ref.set({ game: spiel, spieler: stamm, name, punkte, versuche: 1, ...seit, ...jetzt() });
      if (ziel || versuche > 1 || spielMs > 0) await ref.set({ name, punkte, versuche, ...seit, ...zeit, ...jetzt() }, { merge: true });

      // Lässt sich ein Lauf nicht lesen, bricht das Zusammenführen hier ab –
      // sonst würde gleich darauf mit seinem Eintrag auch der Lauf gelöscht,
      // der nirgends hin umgezogen ist.
      const laeufe = await Promise.all(eintraege.map((e) => db.collection("miniGeister").doc(`${spiel}_${e.spieler}`).get()
        .then((doc) => (doc.exists && doc.data()?.bahn ? { spieler: e.spieler, ...doc.data() } : null))));
      const besterLauf = laeufe.filter(Boolean).sort((a, b) => (Number(b.punkte) || 0) - (Number(a.punkte) || 0))[0] || null;
      const stammLauf = laeufe.find((l) => l?.spieler === stamm) || null;
      if (besterLauf && besterLauf.spieler !== stamm && (Number(besterLauf.punkte) || 0) > (Number(stammLauf?.punkte) || 0)) {
        await db.collection("miniGeister").doc(`${spiel}_${stamm}`).set({
          game: spiel,
          spieler: stamm,
          name,
          punkte: Math.max(0, Math.round(Number(besterLauf.punkte) || 0)),
          level: String(besterLauf.level || ""),
          bahn: String(besterLauf.bahn),
          ...jetzt(),
        });
      }

      // Die Runden der anderen Geräte ziehen mit um (cloud.js,
      // zieheRundenUm) – hinter die, die der Eintrag hier schon hatte. Geht
      // das nicht, bleiben sie, wo sie sind: lieber eine Runde unter einer
      // alten Kennung als gar keine.
      try {
        await cloud().zieheRundenUm?.({
          game: spiel,
          nach: stamm,
          name,
          basis: ziel ? Math.max(1, ziel.versuche) : 0,
          von: andere.map((e) => ({ spieler: e.spieler, versuche: e.versuche })),
        });
      } catch (fehler) {
        console.warn("Die Runden sind nicht mit umgezogen", fehler);
      }

      await loesche(andere, { runden: false });
      geloescht += andere.length;
    }
    return geloescht;
  }

  const kennungen = (person) => new Set(person.eintraege.map((e) => e.spieler)).size;

  // Nur der Name: Die Uhr daneben sagt, wann zuletzt gespielt wurde – und
  // ordnet Gleichstände. Umbenennen ist nicht spielen.
  // Mit der Uhr des Servers (updatedAt): An ihr sehen die Listen auf den
  // Geräten, dass sich der Eintrag geändert hat (cloud.js, ergebnisse).
  async function benenneUm(id, name) {
    const db = cloud()?.db?.();
    if (!db) throw new Error("Firestore ist nicht bereit.");
    const zeit = window.firebase?.firestore?.FieldValue?.serverTimestamp?.() || null;
    await db.collection("miniScores").doc(id).set({ name, ...(zeit ? { updatedAt: zeit } : {}) }, { merge: true });
  }

  /*
   * Ein neuer Name in den Turnieren (fuehreNamenZusammen, «Namen ändern»):
   * Die Gesamtwertung fasst dort nach Namen zusammen (turnier.js,
   * gesamtwertung) – stünde jemand in einem Turnier noch unter dem alten,
   * wäre er dort zwei. Gemeint ist jeder Eintrag unter einer der Kennungen
   * oder einem der Namen, dazu der Endstand der Multiplayer, die zu einem
   * Turnier gehören. Die Versuche bleiben, wo sie sind: Sie hängen an der
   * Kennung (firestore.rules).
   */
  async function benenneInTurnieren(stand, { namen, kennungen: wer, name }) {
    await stand.turniereBereit;
    const schluessel = new Set(namen.map(schluesselVon));
    const kennung = new Set(wer);
    const gemeint = (e) => e && e.name !== name && (kennung.has(e.spieler) || schluessel.has(schluesselVon(e.name)));
    let geaendert = 0;
    // Was der Bereich «Turniere» gemerkt hat, stimmt danach nicht mehr – er
    // liest es beim nächsten Aufbau neu (turnierSpeicher).
    turnierSpeicher?.staende.clear();
    for (const t of stand.turniere) {
      const [eintraege, abende] = await Promise.all([
        cloud().turnierErgebnisse(t.id),
        Promise.resolve(cloud().turnierLive?.(t.id)).catch(() => []),
      ]);
      const ids = (eintraege || []).filter(gemeint).map((e) => e.id);
      if (ids.length) geaendert += await cloud().turnierEintraegeBenennen(t.id, ids, name);
      for (const abend of abende || []) {
        if (!abend.endstand.some(gemeint)) continue;
        await cloud().speichereTurnierLive(t.id, abend.id, {
          ...abend,
          endstand: abend.endstand.map((e) => (gemeint(e) ? { ...e, name } : e)),
        });
        geaendert += 1;
      }
    }
    return geaendert;
  }

  // Ein Spieler bekommt einen neuen Namen: in allen Spielen und Turnieren.
  // Seine Geräte übernehmen ihn beim nächsten Öffnen (mini-games.js,
  // uebernimmName). eintraege sind die in miniScores; auchIn die Einträge
  // eines Turniers (wer nur dort gespielt hat) – sie zählen nur für die
  // Turniere, denn benenneUm schriebe einen Eintrag in miniScores, wo keiner
  // war.
  async function benenneUmUeberall(stand, eintraege, name, { auchIn = [] } = {}) {
    for (const e of eintraege) if (e.name !== name) await benenneUm(e.id, name);
    const alle = [...eintraege, ...auchIn];
    await benenneInTurnieren(stand, {
      namen: [...new Set(alle.map((e) => e.name))],
      kennungen: alle.map((e) => e.spieler),
      name,
    });
  }

  // ---------------------------------------------------------------------------
  // Zwei Namen, ein Spieler
  // ---------------------------------------------------------------------------
  /*
   * «Efu» und «Efraim» sind derselbe Mensch: Im Adminbereich werden beide
   * ausgewählt, einer bleibt (zeigeZusammenfuehren). Danach steht
   * nur noch er da – mit allem, was beide gespielt haben:
   *
   *   1. wohin es weitergeht   für jede Kennung ausser der, die bleibt
   *                            (cloud.js, setzeUmzuege). Zuerst, damit kein
   *                            Gerät seinen Weg verliert, falls danach etwas
   *                            schiefgeht.
   *   2. ein Name überall      in allen Spielen und Turnieren
   *                            (benenneUmUeberall)
   *   3. je Spiel ein Eintrag  wie bei einem Namen auf mehreren Geräten
   *                            (fuehreZusammen): die beste Zahl, alle Runden
   *                            und die Spielzeit zusammen, der beste Lauf
   *
   * Bleiben wird die Kennung, unter der am meisten gespielt wurde – egal,
   * welcher Name bleibt. Die Geräte unter dem anderen Namen spielen ab ihrem
   * nächsten Öffnen unter ihr und dem bleibenden Namen weiter
   * (mini-games.js, folgeUmzug, uebernimmName).
   *
   * Lässt die Datenbank Schritt 1 nicht zu (die Regeln für miniUmzuege sind
   * noch nicht veröffentlicht), bleibt es bei Schritt 2: Die Namen sind
   * dann schon einer, die Einträge liegen aber noch je Gerät da – zu sehen
   * an «auf 2 Geräten» und mit «Zusammenführen» später nachzuholen. Ohne den
   * Zettel fände ein Gerät unter dem alten Namen sonst nichts mehr von sich.
   */
  async function fuehreNamenZusammen(stand, personen, bleibt) {
    const alle = personen.flatMap((p) => p.eintraege);
    const stamm = mini()?.stammVon?.(alle);
    if (!stamm || personen.length < 2) throw new Error("Es gibt nichts zusammenzuführen.");
    let umgezogen = true;
    try {
      await cloud().setzeUmzuege(alle.map((e) => e.spieler), { nach: stamm, name: bleibt });
    } catch (fehler) {
      if (fehler?.code !== "permission-denied") throw fehler;
      console.warn("Der Umzug ist nicht vermerkt – zusammengeführt wird nur der Name", fehler);
      umgezogen = false;
    }
    await benenneUmUeberall(stand, alle, bleibt);
    if (umgezogen && new Set(alle.map((e) => e.spieler)).size > 1) {
      await fuehreZusammen({ name: bleibt, eintraege: alle.map((e) => ({ ...e, name: bleibt })) }, { umzug: false });
    }
    return { umgezogen, geraete: new Set(alle.map((e) => e.spieler)).size };
  }

  // ---------------------------------------------------------------------------
  // Ein Spiel spielen, aus dem Adminbereich
  // ---------------------------------------------------------------------------
  // Der kleine Knopf neben jedem Haken startet das Spiel in einem Fenster,
  // das das ganze Browserfenster füllt – über dem Adminbereich, damit ein
  // halb ausgefülltes Turnier darunter bleibt, wie es war. Ins Vollbild geht
  // es nicht von selbst: Dafür steht im Spiel oben rechts der Knopf, und das
  // Vollbild bleibt dann auch nach dem Spiel, bis man es beendet
  // (vollbild.js).
  //
  // Die Runde zählt wie jede andere: Sie geht unter dem Namen dieses Geräts
  // in die Hall of Fame, und der beste Versuch bleibt dort stehen. Hat das
  // Gerät noch keinen Namen, fragt das Spiel nach der Runde danach.
  //
  // Mit ?von=admin in der Adresse führt der Weg oben links im Spiel hierher
  // zurück (mini-games.js, ausAdmin).
  //
  // Mit zuschauen läuft im selben Fenster kein neues Spiel, sondern der
  // beste Lauf dieser Kennung (geist.js, zuschauer) – «Beenden» und «Zurück»
  // machen das Fenster wieder zu. Das ist keine Runde: Es zählt nichts.
  //
  // Mit test läuft die Testrunde eines Spiels, das eine hat (TESTRUNDE):
  // jede Aufgabe einmal, nacheinander – sie zählt nicht.
  const spielAdresse = (spiel, zuschauen = "", test = false) => {
    const weg = mini()?.spielLink?.(spiel) || "/";
    if (test) return `${weg}?alle&von=admin`;
    return zuschauen ? `${weg}?zuschauen=${encodeURIComponent(zuschauen)}&von=admin` : `${weg}?von=admin`;
  };
  // Die Spiele mit einer Testrunde, und was auf ihrem Knopf steht.
  const TESTRUNDE = { mindsEye: "▶ Alle Aufgaben", freeHand: "▶ Alle Aufgaben", timeSense: "▶ Alle Aufgaben", eyeMeasure: "▶ Alle Aufgaben" };
  let spielZu = null;

  // Im Fenster meldet das Spiel den Weg zurück, statt den Adminbereich ein
  // zweites Mal hineinzuladen.
  window.addEventListener("message", (ereignis) => {
    if (ereignis.origin === window.location.origin && ereignis.data?.miniAdmin === "zu") spielZu?.();
  });

  function zeigeSpiel(spiel, { zuschauen = "", wer = "", test = false } = {}) {
    spielZu?.();
    const was = zuschauen ? `${titel(spiel)}: der Lauf von ${wer || zuschauen}` : test ? `${titel(spiel)}: Testrunde` : titel(spiel);
    const huelle = el("div", "adm-spiel");
    huelle.setAttribute("role", "dialog");
    huelle.setAttribute("aria-modal", "true");
    huelle.setAttribute("aria-label", was);
    const fenster = el("iframe", "adm-spiel-fenster");
    fenster.src = spielAdresse(spiel, zuschauen, test);
    fenster.title = was;
    fenster.allow = "autoplay; fullscreen";
    fenster.setAttribute("allowfullscreen", "");
    // Die Spiele hören auf Tasten. Ohne Fokus im Fenster gingen die an den
    // Adminbereich, und beim Signal liesse sich keine Runde starten.
    fenster.addEventListener("load", () => { try { fenster.contentWindow?.focus(); } catch { /* egal */ } });
    huelle.append(fenster);

    const vorher = document.activeElement;
    const taste = (ereignis) => { if (ereignis.key === "Escape") schliessen(); };
    function schliessen() {
      document.removeEventListener("keydown", taste);
      huelle.remove();
      document.body.classList.remove("adm-spiel-offen");
      if (spielZu === schliessen) spielZu = null;
      vorher?.focus?.({ preventScroll: true });
    }
    document.addEventListener("keydown", taste);
    document.body.classList.add("adm-spiel-offen");
    document.body.append(huelle);
    spielZu = schliessen;
  }

  // Das Dreieck in ▶ Spielen und ▶ beim Bestwert. Als SVG und nicht als
  // Zeichen: Ein "▶" sitzt je nach Schrift anders im Kreis.
  function dreieck() {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const pfad = document.createElementNS(NS, "path");
    pfad.setAttribute("d", "M8 5.5v13l10.5-6.5z");
    pfad.setAttribute("fill", "currentColor");
    svg.append(pfad);
    return svg;
  }

  /*
   * ▶ beim Bestwert – den besten Lauf eines Eintrags abspielen, im selben
   * Fenster wie ▶ Spielen. Aufgezeichnet ist je Eintrag (Spiel und Gerät)
   * nur ein Lauf, der beste (miniGeister, geist.js) – die übrigen Runden
   * stehen im Spielverlauf nur als Zahl. lauf ist, was mini-games.js darüber
   * weiss (abspielbareLaeufe: spieler, name, punkte); bestwert die Zahl
   * daneben.
   *
   * In den Tabellen rund und klein, in einer eigenen schmalen Spalte neben
   * der Zahl: Für einen Knopf mit Wort neben «Namen ändern» und «Löschen»
   * reicht die Breite des Fensters nicht. Mit text ein Knopf mit Wort (oben
   * im Fenster eines Spiels, «▶ Rekord ansehen»).
   *
   * Liegt dort nur ein früherer, schwächerer Lauf – der Rekord ist nie
   * hinaufgekommen –, ist der Kreis nur gestrichelt, und er sagt es, statt
   * so zu tun, als wäre es der Rekord.
   */
  function ansehenKnopf(spiel, lauf, { bestwert = 0, text = "" } = {}) {
    const frueher = (Number(bestwert) || 0) > lauf.punkte;
    const zahl = `${lauf.punkte} ${einheit(spiel)}`;
    const oeffne = () => zeigeSpiel(spiel, { zuschauen: lauf.spieler, wer: lauf.name });
    const node = text
      ? knopf(text, "adm-knopf-klein adm-ansehen", oeffne)
      : knopf("", `adm-ansehen adm-ansehen-rund${frueher ? " ist-frueher" : ""}`, oeffne);
    if (!text) node.append(dreieck());
    const sagt = frueher
      ? `Den früheren Lauf von ${lauf.name} ansehen: ${zahl} – vom Bestwert gibt es keine Aufzeichnung`
      : `Den Lauf von ${lauf.name} ansehen: ${zahl}`;
    node.title = sagt;
    node.setAttribute("aria-label", sagt);
    return node;
  }

  function spielenKnopf(spiel) {
    const node = knopf("", "adm-spielen-knopf", () => zeigeSpiel(spiel));
    node.title = `${titel(spiel)} spielen`;
    node.setAttribute("aria-label", `${titel(spiel)} spielen`);
    node.append(dreieck());
    return node;
  }

  /*
   * Ein Spiel zum Anhaken, mit dem Knopf zum Spielen daneben. Der Knopf
   * liegt neben dem Haken und nicht in seinem label: Ein Tipp auf "spielen"
   * soll nie zugleich den Haken umlegen – auf der Startseite wäre das sofort
   * gespeichert.
   *
   * Im Turnierformular und beim Wochencup ist die ganze Zeile der Haken.
   * unter ist die kleine Zeile unter dem Namen.
   */
  function wahlZeile(spiel, an, beiAenderung, { unter = "" } = {}) {
    const zeile = el("div", "adm-wahl");
    zeile.dataset.spiel = spiel;
    const haken = el("label", "adm-wahl-haken");
    const box = el("input");
    box.type = "checkbox";
    box.value = spiel;
    box.checked = an;
    box.dataset.rolle = "haken";
    zeile.classList.toggle("ist-an", an);
    box.addEventListener("change", () => {
      zeile.classList.toggle("ist-an", box.checked);
      beiAenderung(box.checked);
    });
    const name = el("span", "adm-wahl-name", titel(spiel));
    if (unter) {
      const texte = el("span", "adm-wahl-texte");
      texte.append(name, el("span", "adm-wahl-zahl", unter));
      haken.append(box, texte);
    } else haken.append(box, name);
    const spielen = spielenKnopf(spiel);
    spielen.dataset.rolle = "spielen";
    zeile.append(haken, spielen);
    return { zeile, box };
  }

  /*
   * Die Spiele zu zweit (mini-games.js, ZWEI_SPIELER): unter den anderen ein
   * eigener Bereich «2 Spieler» – im Bereich «Spiele» (auf der Startseite,
   * ohne Bestenliste) und im Turnierformular. Eine Zeile mit Haken und ▶,
   * aber mit eigenen Klassen: adm-wahl und adm-tier-titel sind die Spiele mit
   * Bestenliste, und als solche werden sie gezählt und gewählt.
   */
  const zweiSpieler = () => (mini()?.ZWEI_SPIELER || []).filter((s) => !s.vier).map((s) => s.id);
  // Die zu viert an zwei Tablets (vier.js) stehen für sich darunter.
  const vierSpieler = () => (mini()?.ZWEI_SPIELER || []).filter((s) => s.vier).map((s) => s.id);
  // Gleich unter der Liste, vor denen zu zweit: die eigenen Spiele
  // (EIGENE_SPIELE), allein gespielt. Dieselbe Zeile, dasselbe Feld in der
  // Datenbank (zweiSpieler).
  const eigeneSpiele = () => (mini()?.EIGENE_SPIELE || []).map((s) => s.id);

  function zweiZeile(spiel, an, beiAenderung, { unter = "ohne Bestenliste", hakenTitel = "" } = {}) {
    const zeile = el("div", "adm-zwei-wahl");
    zeile.dataset.zwei = spiel;
    const haken = el("label", "adm-wahl-haken");
    const box = el("input");
    box.type = "checkbox";
    box.value = spiel;
    box.checked = an;
    box.dataset.rolle = "zwei";
    if (hakenTitel) box.title = hakenTitel;
    zeile.classList.toggle("ist-an", an);
    box.addEventListener("change", () => {
      zeile.classList.toggle("ist-an", box.checked);
      beiAenderung(box.checked);
    });
    const text = el("span", "adm-zwei-text");
    text.append(el("span", "adm-wahl-name", titel(spiel)), el("span", "adm-wahl-zahl", unter));
    haken.append(box, text);
    const spielen = spielenKnopf(spiel);
    spielen.dataset.rolle = "spielen";
    zeile.append(haken, spielen);
    return { zeile, box };
  }

  const zweiZahlText = (anzahl) => `${anzahl} ${anzahl === 1 ? "Spiel" : "Spiele"} · ohne Bestenliste`;
  function zweiTitel(anzahl, marke = "2 Spieler") {
    const kopf = el("h3", "adm-zwei-titel");
    kopf.append(el("span", "adm-tier-marke", marke), el("span", "adm-tier-zahl", zweiZahlText(anzahl)));
    return kopf;
  }

  /*
   * Die Reihenfolge der Spiele eines Turniers oder einer Woche des
   * Wochencups – so stehen sie auf der Turnierseite, auf der Startseite und
   * in der Wertung (turnier.js nimmt t.spiele, wie es ist).
   *
   * Je Spiel eine Zeile: am Griff ziehen (Maus, Finger, Stift), oder mit ↑
   * und ↓ einen Platz weiter – das geht auch mit der Tastatur, und der Fokus
   * bleibt beim Spiel, das gerade wandert.
   *
   *   reihenListe(ids, { beiAenderung })
   *     → { knoten, liste(), setze(ids), dazu(id), weg(id) }
   */
  function reihenListe(anfang, { beiAenderung = () => {} } = {}) {
    let reihe = [...new Set(anfang)];
    const knoten = el("ol", "adm-reihe");
    const melde = () => beiAenderung([...reihe]);

    function zeile(spiel, i) {
      const li = el("li", "adm-reihe-zeile");
      li.dataset.spiel = spiel;
      const griff = el("span", "adm-reihe-griff", "⠿");
      griff.title = "Ziehen, um das Spiel zu verschieben";
      griff.setAttribute("aria-hidden", "true");
      griff.addEventListener("pointerdown", (ereignis) => ziehen(ereignis, li));
      const bild = el("img", "adm-reihe-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.src = mini()?.bildPfad?.(spiel, "klein") || "";
      const hoch = knopf("↑", "adm-knopf-klein adm-reihe-hoch", () => schiebe(spiel, -1));
      hoch.setAttribute("aria-label", `${titel(spiel)} einen Platz nach oben`);
      hoch.disabled = i === 0;
      const runter = knopf("↓", "adm-knopf-klein adm-reihe-runter", () => schiebe(spiel, 1));
      runter.setAttribute("aria-label", `${titel(spiel)} einen Platz nach unten`);
      runter.disabled = i === reihe.length - 1;
      li.append(griff, el("span", "adm-reihe-nr", `${i + 1}.`), bild, el("span", "adm-reihe-name", titel(spiel)), hoch, runter);
      return li;
    }

    function zeichne() {
      knoten.replaceChildren(...reihe.map(zeile));
    }

    function schiebe(spiel, um) {
      const i = reihe.indexOf(spiel);
      const j = i + um;
      if (i < 0 || j < 0 || j >= reihe.length) return;
      [reihe[i], reihe[j]] = [reihe[j], reihe[i]];
      zeichne();
      // Der Fokus wandert mit: auf denselben Pfeil – oder, wenn es damit
      // nicht weitergeht (ganz oben, ganz unten), auf den anderen.
      const neu = knoten.querySelector(`[data-spiel="${CSS.escape(spiel)}"]`);
      const gleich = neu?.querySelector(um < 0 ? ".adm-reihe-hoch" : ".adm-reihe-runter");
      (gleich && !gleich.disabled ? gleich : neu?.querySelector(um < 0 ? ".adm-reihe-runter" : ".adm-reihe-hoch"))?.focus();
      melde();
    }

    // Ziehen am Griff: Die Zeile wandert mit, sobald der Zeiger über die Mitte
    // einer anderen kommt. Gespeichert wird die neue Reihe beim Loslassen.
    // Gehorcht wird am Fenster, nicht am Griff: Die Zeile zieht im Baum um,
    // und damit verlöre der Griff einen festgehaltenen Zeiger.
    function ziehen(start, li) {
      if (start.button !== undefined && start.button !== 0) return;
      start.preventDefault();
      li.classList.add("ist-gezogen");
      let bewegt = false;
      const weiter = (ereignis) => {
        if (ereignis.pointerId !== start.pointerId) return;
        const zeilen = [...knoten.children];
        const von = zeilen.indexOf(li);
        let nach = zeilen.findIndex((z) => {
          const r = z.getBoundingClientRect();
          return ereignis.clientY < r.top + r.height / 2;
        });
        if (nach < 0) nach = zeilen.length;
        if (nach === von || nach === von + 1) return;
        knoten.insertBefore(li, zeilen[nach] || null);
        bewegt = true;
      };
      const ende = (ereignis) => {
        if (ereignis.pointerId !== start.pointerId) return;
        window.removeEventListener("pointermove", weiter);
        window.removeEventListener("pointerup", ende);
        window.removeEventListener("pointercancel", ende);
        li.classList.remove("ist-gezogen");
        if (!bewegt) return;
        reihe = [...knoten.children].map((z) => z.dataset.spiel);
        zeichne();
        melde();
      };
      window.addEventListener("pointermove", weiter);
      window.addEventListener("pointerup", ende);
      window.addEventListener("pointercancel", ende);
    }

    zeichne();
    return {
      knoten,
      liste: () => [...reihe],
      setze(ids) { reihe = [...new Set(ids)]; zeichne(); },
      dazu(id) { if (!reihe.includes(id)) { reihe.push(id); zeichne(); } },
      weg(id) { if (reihe.includes(id)) { reihe = reihe.filter((s) => s !== id); zeichne(); } },
    };
  }

  // ---------------------------------------------------------------------------
  // Tier, Stand und Wochencup
  // ---------------------------------------------------------------------------
  /*
   * Drei Angaben je Spiel (mini-games.js, TIERS – dort steht auch, warum es
   * bis Ende 2026 vierzehn Tiers waren):
   *
   *   Tier       wie gut es ist: Top, 1 bis 5 oder noch keines. Der Admin
   *              vergibt es; nach ihm stehen die Spiele beim Anlegen eines
   *              Turniers und im Wochencup gruppiert.
   *   Stand      was noch zu tun ist: Neu, Testen, Überarbeiten, Fertig,
   *              Löschen? – auch das sagt der Admin. Der Wochencup schlägt von
   *              selbst nur vor, was fertig ist.
   *   Wochencup  in welchen Wochen es dran war, dran ist oder dran kommt, und
   *              ob als Bonusspiel. Das steht in den Wochen selbst (cupVon);
   *              zuweisen lässt es sich hier wie dort (cupPlan).
   *
   * Gespeichert in config/miniGames: tiers (eine Zahl je Spiel) und stand
   * (cloud.js, setzeTiers). Nie eingeteilt: die Vorgabe (mini-games.js,
   * TIERS_VORGABE).
   */
  const TIER_LISTE = () => mini()?.TIER_STUFEN || [8, 1, 2, 3, 4, 5, 0];
  const STAND_LISTE = () => mini()?.STAENDE || ["neu", "testen", "arbeit", "fertig", "weg"];
  // Wie ein Tier heisst: «Tier 3» und «T3», «Tier Top» und «Top», «Ohne Tier».
  const tierName = (n) => mini()?.tierName?.(n) || `Tier ${n}`;
  const tierKurz = (n) => mini()?.tierKurz?.(n) || `T${n}`;
  const standName = (s) => mini()?.STAND_NAMEN?.[s] || s;
  // Wo ein Tier in der Reihenfolge steht (Top zuoberst) – nicht seine Zahl.
  const tierRang = (n) => {
    const liste = TIER_LISTE();
    return liste.includes(n) ? liste.indexOf(n) : liste.length;
  };
  // Tier (8, 1 bis 5, 0) und Stand eines Spiels aus dem Gespeicherten.
  const tierStufe = (spiel, einteilung) => mini()?.tierStufe?.(spiel, einteilung) ?? 0;
  const standVon = (spiel, einteilung, staende) => mini()?.standVon?.(spiel, einteilung, staende) || "fertig";

  // Beim Wählen für ein Turnier oder eine Woche steht unter dem Namen, was an
  // einem Spiel noch zu tun ist – bei einem fertigen nichts.
  const standHinweis = (spiel, einteilung, staende) => {
    const s = standVon(spiel, einteilung, staende);
    return s === "fertig" ? "" : standName(s);
  };

  // In welchen Wochen des Wochencups ein Spiel steht: Spiel → Wochen, die
  // früheste zuerst, je { id, kurz: "KW 51", lage: "war" | "laeuft" |
  // "geplant", bonus: als Bonusspiel?, startMs }. Die Wochen sind Turniere und
  // kommen mit diesen (baueTurniere) – das kostet keinen Lesevorgang dazu.
  // ohne: eine Woche, die nicht zählt (die, die gerade geplant wird).
  function cupVon(stand, { ohne = "" } = {}) {
    const jetzt = Date.now();
    const wochen = (stand.turniere || []).filter((t) => tn()?.woche?.ist?.(t) && t.id !== ohne)
      .sort((a, b) => a.startMs - b.startMs);
    const jeSpiel = new Map();
    wochen.forEach((t) => {
      const woche = {
        id: t.id,
        kurz: tn().woche.aus?.(t.id)?.kurz || t.name,
        lage: jetzt >= t.endeMs ? "war" : jetzt < t.startMs ? "geplant" : "laeuft",
        bonus: false,
        startMs: t.startMs,
      };
      const bonus = tn().woche.bonus?.(t)?.spiel || "";
      t.spiele.forEach((s) => {
        const hier = s === bonus ? { ...woche, bonus: true } : woche;
        if (jeSpiel.has(s)) jeSpiel.get(s).push(hier);
        else jeSpiel.set(s, [hier]);
      });
    });
    return jeSpiel;
  }
  const CUP_LAGE = { war: "", laeuft: " läuft", geplant: " geplant" };
  const cupText = (wochen) => (wochen || []).map((w) => `${w.kurz}${CUP_LAGE[w.lage]}${w.bonus ? " (Bonus)" : ""}`).join(", ");

  /*
   * Ein Spiel im Bereich «Spiele» einer Woche zuweisen – als Spiel der Woche
   * oder als ihr Bonusspiel. Eine Woche darf dabei beliebig wenige Spiele
   * haben; eine leere gibt es nicht (sie ist dann einfach nicht geplant).
   *
   * cupPlan ist, was zur Wahl steht: die laufende Woche und die nächsten acht,
   * je
   *   w, k       die Woche (turnier.js, wocheVon) und ihr Abstand zu heute
   *   t          ihr Turnier, oder null
   *   spiele     ihre Spiele ohne das Bonusspiel
   *   bonus      ihr Bonusspiel { spiel, abMs }, oder null
   *   fest       Es wurde schon gespielt: Ihre Spiele bleiben (baueWochencup).
   *   bonusFest  Ihr Bonusspiel wurde schon gespielt: Auch das bleibt.
   * stempel ändert sich, sobald in einer Auswahl etwas anderes stehen muss.
   *
   * Was gewählt ist, heisst überall gleich: "n:woche-2027-04" als Spiel der
   * Woche, "b:woche-2027-04" als Bonusspiel, "" gar nicht.
   */
  function cupWoche(w, k, t, eintraege) {
    const bonus = tn().woche.bonus(t) || null;
    return {
      w, k, t, bonus,
      spiele: wochenSpiele(t),
      fest: !eintraege || eintraege.length > 0,
      bonusFest: Boolean(bonus) && (!eintraege || eintraege.some((e) => e.game === bonus.spiel)),
    };
  }
  function cupPlan(stand) {
    const W = tn()?.woche;
    const wochen = [];
    for (let k = 0; W && k <= WOCHEN_VORAUS; k += 1) {
      const w = W.von(W.von(Date.now()).startMs + (k * 7 + 3.5) * TAG);
      const t = (stand.turniere || []).find((x) => x.id === w.id) || null;
      // Nur in der laufenden Woche kann schon gespielt sein. Ihre Einträge
      // liest der Bereich «Turniere»; sind sie nicht da, gilt sie als gespielt.
      const eintraege = k || !t ? [] : (stand.turnierStaende || []).find((s) => s.t.id === w.id)?.eintraege;
      wochen.push(cupWoche(w, k, t, eintraege));
    }
    return { wochen, stempel: JSON.stringify(wochen.map((p) => [p.w.id, p.spiele.length, p.bonus?.spiel, p.fest, p.bonusFest])) };
  }

  // Wo ein Spiel gerade steht, soweit es sich noch ändern lässt: die früheste
  // solche Woche – oder null.
  function cupSitz({ wochen }, spiel) {
    for (const p of wochen) {
      if (p.bonus?.spiel === spiel) {
        if (!p.bonusFest) return { p, bonus: true, wert: `b:${p.w.id}` };
      } else if (!p.fest && p.spiele.includes(spiel)) return { p, bonus: false, wert: `n:${p.w.id}` };
    }
    return null;
  }

  /*
   * Was die Wahl ziel für diese Spiele an den Wochen ändert: { wochen: [[Kennung,
   * neues Turnier oder null]], text } – oder { fehler }, wenn es nicht geht.
   * Ein Spiel zieht um: Es geht dort weg, wo es noch stand (cupSitz), und
   * kommt in der neuen Woche hinter die anderen. Ein neues Bonusspiel löst das
   * bisherige ab und beginnt zur selben Zeit wie dieses, sonst am Freitag um
   * 18 Uhr. Die neue Woche steht zuerst: Geht das Speichern dazwischen schief,
   * steht das Spiel eher zweimal da als gar nicht.
   */
  function cupUmbau(plan, ids, ziel) {
    const alsBonus = ziel.startsWith("b:");
    const z = ziel ? plan.wochen.find((p) => p.w.id === ziel.slice(2)) : null;
    if (ziel && !z) return { fehler: "Diese Woche steht nicht mehr im Plan." };
    if (z && (alsBonus ? z.bonusFest : z.fest)) return { fehler: `In ${z.w.kurz} wurde schon gespielt – das bleibt, wie es ist.` };
    const neu = new Map();
    const baue = (p) => {
      if (!neu.has(p)) neu.set(p, { spiele: [...p.spiele], bonus: p.bonus });
      return neu.get(p);
    };
    const nimm = (p, id) => {
      const x = baue(p);
      x.spiele = x.spiele.filter((s) => s !== id);
      if (x.bonus?.spiel === id) x.bonus = null;
    };
    let statt = "";
    for (const id of ids) {
      const sitz = cupSitz(plan, id);
      if ((sitz?.wert || "") === ziel) continue;
      const drin = !z ? "" : z.bonus?.spiel === id ? "b" : z.spiele.includes(id) ? "n" : "";
      if (drin && drin !== ziel[0] && (drin === "b" ? z.bonusFest : z.fest)) return { fehler: `${titel(id)} wurde in ${z.w.kurz} schon gespielt – das bleibt, wie es ist.` };
      if (sitz) nimm(sitz.p, id);
      if (!z || drin === ziel[0]) continue;
      if (drin) nimm(z, id);
      const dort = baue(z);
      if (alsBonus) {
        statt = dort.bonus?.spiel || "";
        dort.bonus = { spiel: id, abMs: z.bonus?.abMs || z.w.bonusMs };
      } else dort.spiele.push(id);
    }
    const wochen = [];
    for (const [p, { spiele, bonus }] of neu) {
      if (!spiele.length && bonus) {
        return { fehler: p === z ? `${p.w.kurz} braucht neben dem Bonusspiel noch ein anderes Spiel. Weise zuerst dieses zu.`
          : `${p.w.kurz} hätte dann nur noch ihr Bonusspiel (${titel(bonus.spiel)}). Nimm zuerst dieses heraus.` };
      }
      if (!spiele.length && !p.k) return { fehler: `${p.w.kurz} läuft – ganz ohne Spiel geht es nicht.` };
      wochen.push([p.w.id, spiele.length ? { ...wochenTurnier(p.w, spiele, { bonus, vorher: p.t }), id: p.w.id } : null]);
    }
    wochen.sort(([a], [b]) => Number(b === z?.w.id) - Number(a === z?.w.id));

    const wer = ids.length === 1 ? titel(ids[0]) : `${ids.length} Spiele`;
    const vorher = ids.length === 1 ? cupSitz(plan, ids[0]) : null;
    const weg = vorher && vorher.p !== z ? `, nicht mehr in ${vorher.p.w.kurz}` : "";
    const text = !z ? `${wer}: ${vorher ? `nicht mehr in ${vorher.p.w.kurz}` : "aus dem Wochencup genommen"}.`
      : alsBonus ? `${wer}: Bonusspiel in ${z.w.kurz}${weg}.${statt ? ` ${titel(statt)} ist es nicht mehr.` : ""}`
      : `${wer}: in ${z.w.kurz}${weg}${vorher?.p === z ? ", nicht mehr als Bonusspiel" : ""}.`;
    return { wochen, text };
  }

  // Die Auswahl dazu: je Woche, wie viele Spiele sie schon hat, und darunter
  // dasselbe für das Bonusspiel. Was gewählt ist (wert), steht kurz da – so
  // liest man es in der Liste.
  function cupOptionen({ wochen }, { wert = "", leer = "–", bonus = true } = {}) {
    const option = (w, text, zu = false) => {
      const o = el("option", "", text);
      o.value = w;
      o.disabled = zu;
      return o;
    };
    const gruppe = (name, optionen) => {
      if (!optionen.length) return [];
      const g = el("optgroup");
      g.label = name;
      g.append(...optionen);
      return [g];
    };
    return [
      option("", leer),
      ...gruppe("Spiel der Woche", wochen.filter((p) => !p.fest).map((p) => {
        const w = `n:${p.w.id}`;
        return option(w, w === wert ? p.w.kurz : `${p.w.kurz} · ${p.spiele.length ? zahlWort(p.spiele.length, "Spiel", "Spiele") : "noch leer"}`);
      })),
      ...(bonus ? gruppe("Bonusspiel", wochen.filter((p) => !p.bonusFest).map((p) => {
        const w = `b:${p.w.id}`;
        return option(w, `Bonus ${p.w.kurz}${w === wert ? "" : p.bonus ? ` · statt ${titel(p.bonus.spiel)}` : p.spiele.length ? "" : " · zuerst ein Spiel"}`, !p.spiele.length);
      })) : []),
    ];
  }
  // Die Auswahl eines Spiels nachführen. Neu gebaut wird sie nur, wenn etwas
  // anderes darin stehen muss: Eine offene ginge sonst zu.
  const cupGezeichnet = new WeakMap();
  function stelleCupWahl(wahl, stand, plan, spiel) {
    const wert = cupSitz(plan, spiel)?.wert || "";
    const stempel = stand.turniereGeladen ? `${wert}|${plan.stempel}` : "";
    if (cupGezeichnet.get(wahl) !== stempel) {
      cupGezeichnet.set(wahl, stempel);
      wahl.replaceChildren(...cupOptionen(stempel ? plan : { wochen: [] }, { wert, leer: !stempel ? "…" : wert ? "– herausnehmen" : "–" }));
    }
    wahl.value = stempel ? wert : "";
    wahl.disabled = !stempel;
    wahl.classList.toggle("ist-ohne", !wahl.value);
    wahl.classList.toggle("ist-bonus", wahl.value.startsWith("b:"));
  }
  // Eine Woche ist angelegt, geändert oder weg (t: null): Alle Bereiche
  // wissen es, ohne neu zu lesen.
  function legeWoche(stand, id, t) {
    const i = stand.turniere.findIndex((x) => x.id === id);
    if (!t) { if (i >= 0) stand.turniere.splice(i, 1); }
    else if (i >= 0) stand.turniere[i] = t;
    else stand.turniere.push(t);
  }

  // Für jedes Spiel seine Zahl – aus dem Gespeicherten, sonst aus der Vorgabe.
  function vollstaendig(gespeichert) {
    const einteilung = {};
    (mini()?.SPIELE || []).forEach((s) => { einteilung[s.id] = mini()?.tierVon?.(s.id, gespeichert) ?? 3; });
    return einteilung;
  }

  // Die Spiele je Tier, in der Reihenfolge der Liste (mini-games.js, SPIELE).
  function nachTier(einteilung) {
    const gruppen = new Map(TIER_LISTE().map((n) => [n, []]));
    (mini()?.SPIELE || []).forEach((s) => gruppen.get(tierStufe(s.id, einteilung))?.push(s.id));
    return gruppen;
  }

  function tierTitel(n, anzahl) {
    const kopf = el("h3", "adm-tier-titel");
    kopf.append(el("span", "adm-tier-marke", tierName(n)), el("span", "adm-tier-zahl", `${anzahl} ${anzahl === 1 ? "Spiel" : "Spiele"}`));
    return kopf;
  }

  // ---------------------------------------------------------------------------
  // Übersicht: Bereiche zum Aufklappen, Tabellen zum Sortieren, ein Filter
  // ---------------------------------------------------------------------------
  /*
   * Der Adminbereich ist lang geworden. Damit er auf einen Blick lesbar
   * bleibt, steht jeder Bereich zuerst zugeklappt da: nur sein Titel und eine
   * Zahl, die sagt, was drin ist. Was offen ist, wonach sortiert und wie
   * gefiltert, merkt sich der Tab (sessionStorage) – nach "Neu laden" oder
   * einem Löschen steht alles wieder so da, wie es war.
   */
  const ANSICHT_KEY = "mini.admin.ansicht";
  // Die Zeiträume (zeitLeiste): «alle» ist alle Zeit, wie immer.
  const ZEIT_WAHL = [
    ["alle", "Alle Zeit"],
    ["heute", "Heute"],
    ["gestern", "Gestern"],
    ["woche", "Letzte 7 Tage"],
    ["tag", "Ein Tag …"],
    ["frei", "Von – bis …"],
  ];
  // Der Bereich «Spiele» (baueSpiele): wie die Spiele dastehen, wonach sie
  // sortiert und wonach sie gruppiert sind. «seit-» heisst absteigend nach
  // dem Tag, an dem das Spiel dazukam.
  const SP_ARTEN = [["liste", "Liste"], ["bilder", "Bilder"], ["tafel", "Tafel"], ["stufen", "Einstufen"]];
  const SP_SORT = [
    ["seit-", "Neueste zuerst"],
    ["seit+", "Älteste zuerst"],
    ["runden-", "Meistgespielt"],
    ["runden+", "Am wenigsten gespielt"],
    ["tempo-", "Meiste Runden pro Tag"],
    ["zeit-", "Meiste Spielzeit"],
    ["spieler-", "Meiste Spieler"],
    ["zuletzt-", "Zuletzt gespielt"],
    ["zuletzt+", "Am längsten nicht gespielt"],
    ["name+", "Name A bis Z"],
    ["tier+", "Bestes Tier zuerst"],
  ];
  const SP_GRUPPEN = [["", "Keine Gruppen"], ["stand", "Nach Stand"], ["tier", "Nach Tier"], ["seit", "Nach Monat"], ["cup", "Nach Wochencup"]];
  // Ohne Filter: alle Spiele, das neueste zuerst.
  const SP_OFFEN = { ansicht: "alle", q: "", tier: "", stand: "", start: "", cup: "" };
  const SP_ANFANG = { art: "liste", ...SP_OFFEN, sort: "seit-", gruppe: "", zu: [] };
  // Im Filter der Spieler und der Auswertung heisst 0 «alle Tiers» – «ohne
  // Tier» ist dort -1.
  const OHNE_TIER = -1;
  // Wie die Spieler in der Aktivität unter «Zuletzt gespielt» stehen – und
  // was beim Effizienz-Quotienten als Aufwand zählt (aktivEffizienz).
  const LEUTE_ORDNUNG = [["zuletzt", "Zuletzt"], ["runden", "Runden"], ["zeit", "Spielzeit"]];
  const EQ_AUFWAND = [["beides", "Beides"], ["runden", "Versuche"], ["zeit", "Spielzeit"]];
  const ansicht = (() => {
    let gemerkt = null;
    try { gemerkt = JSON.parse(sessionStorage.getItem(ANSICHT_KEY) || "null"); } catch { gemerkt = null; }
    const roh = gemerkt && typeof gemerkt === "object" ? gemerkt : {};
    const text = (wert) => (typeof wert === "string" ? wert : "");
    return {
      // «auswahl» (Welche Spiele gespielt werden) ist seit November 2026 im
      // Bereich «spiele» aufgegangen.
      offen: Array.isArray(roh.offen) ? [...new Set(roh.offen.map((id) => (String(id) === "auswahl" ? "spiele" : String(id))))] : [],
      sortiert: roh.sortiert && typeof roh.sortiert === "object" ? roh.sortiert : {},
      filter: {
        // Die Zahlen der alten vierzehn Tiers (9 bis 14, 6, 7) gibt es hier
        // nicht mehr.
        tier: [8, 1, 2, 3, 4, 5, OHNE_TIER].includes(roh.filter?.tier) ? roh.filter.tier : 0,
        wahl: typeof roh.filter?.wahl === "string" ? roh.filter.wahl : "alle",
      },
      // Der Zeitraum bei den Spielern und in der Auswertung: welche Art, und
      // für «Ein Tag» und «Von – bis» die Felder, so wie sie dastehen.
      zeit: {
        art: ZEIT_WAHL.some(([art]) => art === roh.zeit?.art) ? roh.zeit.art : "alle",
        tag: text(roh.zeit?.tag),
        von: text(roh.zeit?.von),
        bis: text(roh.zeit?.bis),
      },
      // Was im Bereich «Spiele» gesucht, gefiltert und wie es gezeigt wird.
      spiele: {
        ...SP_ANFANG,
        ...Object.fromEntries(Object.entries(roh.spiele && typeof roh.spiele === "object" ? roh.spiele : {})
          .filter(([was, wert]) => was !== "zu" && was in SP_ANFANG && typeof wert === "string")),
        zu: Array.isArray(roh.spiele?.zu) ? roh.spiele.zu.map(String) : [],
      },
      leute: LEUTE_ORDNUNG.some(([art]) => art === roh.leute) ? roh.leute : "zuletzt",
      aufwand: EQ_AUFWAND.some(([art]) => art === roh.aufwand) ? roh.aufwand : "beides",
    };
  })();

  function merkeAnsicht() {
    try { sessionStorage.setItem(ANSICHT_KEY, JSON.stringify(ansicht)); } catch { /* dann nur bis zum Neuladen */ }
  }

  // Ein Bereich zum Auf- und Zuklappen. Der Kopf ist ein einziger Knopf:
  // Titel und Zahl. Was der Bereich kann – Knöpfe, Tabellen, Filter –, steht
  // erst im aufgeklappten Teil; zugeklappt soll nichts ablenken. beimOeffnen
  // läuft nach jedem Aufklappen – für einen Bereich, der sich erst dann
  // zeichnet (baueSpiele).
  function klappBlock(id, ueberschrift, klasse = "", { beimOeffnen = () => {} } = {}) {
    const block = el("section", `adm-block adm-klapp ${klasse}`.trim());
    block.id = `adm-${id}`;
    const kopf = el("header", "adm-block-kopf");
    const titelZeile = el("h2", "adm-klapp-titel");
    const schalter = el("button", "adm-klapp-knopf");
    schalter.type = "button";
    schalter.setAttribute("aria-controls", `adm-${id}-inhalt`);
    const zahl = el("span", "adm-block-zahl");
    schalter.append(el("span", "adm-klapp-name", ueberschrift), zahl);
    titelZeile.append(schalter);
    kopf.append(titelZeile);
    const inhalt = el("div", "adm-klapp-inhalt");
    inhalt.id = `adm-${id}-inhalt`;
    block.append(kopf, inhalt);

    function setze(offen) {
      block.classList.toggle("ist-offen", offen);
      schalter.setAttribute("aria-expanded", String(offen));
      inhalt.hidden = !offen;
      const liste = new Set(ansicht.offen);
      if (offen) liste.add(id);
      else liste.delete(id);
      ansicht.offen = [...liste];
      merkeAnsicht();
    }
    schalter.addEventListener("click", () => {
      setze(inhalt.hidden);
      if (!inhalt.hidden) beimOeffnen();
    });
    setze(ansicht.offen.includes(id));
    return { block, inhalt, zahl, oeffne() { if (inhalt.hidden) schalter.click(); } };
  }

  /*
   * Eine Tabelle, die sich nach ihren Spalten sortieren lässt: Ein Tipp auf
   * die Überschrift sortiert danach, ein zweiter dreht die Richtung um.
   *
   *   key     wie die Spalte in der gemerkten Sortierung heisst
   *   wert    wonach sortiert wird (Zahl oder Text); ohne wert ist die
   *           Spalte nicht sortierbar
   *   zelle   was in der Zelle steht (Knoten oder Text); sonst der wert
   *   ab      beim ersten Tipp absteigend (für "die meisten zuerst")
   *
   * leer ist der Satz für eine leere Tabelle – oder eine Funktion, die ihn
   * erst beim Zeichnen sagt (der Zeitraum: «wird geladen» oder «niemand»).
   *
   * Bei Gleichstand bleibt die Reihenfolge, in der die Zeilen kamen – die
   * Spiele also in der Reihenfolge der Liste.
   */
  function sortierTabelle(name, spalten, { standard, leer = "Nichts zu zeigen.", zeile = null, klasse = "" } = {}) {
    const tabelle = el("table", `adm-tabelle adm-sortierbar ${klasse}`.trim());
    const kopfZeile = el("tr");
    const body = el("tbody");
    let daten = [];
    const jetzt = () => {
      const gemerkt = ansicht.sortiert[name];
      return gemerkt && spalten.some((s) => s.key === gemerkt.key && s.wert) ? gemerkt : standard;
    };

    spalten.forEach((spalte) => {
      const th = el("th", [spalte.zahl ? "zahl" : "", spalte.klasse || ""].join(" ").trim());
      if (spalte.wert) {
        th.dataset.key = spalte.key;
        const b = el("button", "adm-sortier", spalte.titel);
        b.type = "button";
        b.addEventListener("click", () => {
          const bisher = jetzt();
          ansicht.sortiert[name] = { key: spalte.key, ab: bisher.key === spalte.key ? !bisher.ab : Boolean(spalte.ab) };
          merkeAnsicht();
          zeichne();
        });
        th.append(b);
      } else if (spalte.titel) {
        th.textContent = spalte.titel;
      }
      kopfZeile.append(th);
    });
    const thead = el("thead");
    thead.append(kopfZeile);
    tabelle.append(thead, body);

    function zeichne() {
      const { key, ab } = jetzt();
      const spalte = spalten.find((s) => s.key === key) || spalten.find((s) => s.wert);
      kopfZeile.querySelectorAll("th").forEach((th) => {
        if (th.dataset.key === spalte.key) th.setAttribute("aria-sort", ab ? "descending" : "ascending");
        else th.removeAttribute("aria-sort");
      });
      const sortiert = daten.slice().sort((a, b) => {
        const x = spalte.wert(a);
        const y = spalte.wert(b);
        const unterschied = typeof x === "string" || typeof y === "string"
          ? String(x).localeCompare(String(y), "de")
          : (Number(x) || 0) - (Number(y) || 0);
        return ab ? -unterschied : unterschied;
      });
      body.replaceChildren();
      if (!sortiert.length) {
        const tr = el("tr", "adm-leer");
        const td = el("td", "", typeof leer === "function" ? leer() : leer);
        td.colSpan = spalten.length;
        tr.append(td);
        body.append(tr);
      }
      sortiert.forEach((daten) => {
        const tr = el("tr");
        spalten.forEach((s) => {
          const td = el("td", [s.zahl ? "zahl" : "", s.klasse || ""].join(" ").trim());
          const inhalt = s.zelle ? s.zelle(daten) : s.wert(daten);
          if (inhalt instanceof Node) td.append(inhalt);
          else td.textContent = String(inhalt ?? "");
          tr.append(td);
        });
        body.append(tr);
        zeile?.(daten, tr, body);
      });
    }

    // Am Handy rollt die Tabelle für sich, nicht der ganze Bereich.
    const wirt = el("div", "adm-tabelle-wirt");
    wirt.append(tabelle);
    return {
      tabelle,
      wirt,
      zeige(neu) { daten = neu; zeichne(); },
      zeichne,
    };
  }

  /*
   * Welche Spiele gezählt werden: ein Tier, was auf der Startseite steht
   * (oder nicht) oder die Spiele eines Turniers. Der Filter steht bei den
   * Spielern und in der Auswertung eines Spielers, und wer ihn an einer
   * Stelle ändert, ändert ihn überall (stand.melde). Der Bereich «Spiele»
   * hat seinen eigenen (ansicht.spiele) – nur das Turnier teilt er mit
   * diesem: Es sagt, woher die Zahlen kommen.
   */
  function passt(stand, spiel) {
    const { tier, wahl } = ansicht.filter;
    const bekannt = stand.bekannte.includes(spiel);
    if (tier && (!bekannt || tierStufe(spiel, stand.einteilung) !== (tier === OHNE_TIER ? 0 : tier))) return false;
    if (wahl === "an") return stand.offen.has(spiel);
    if (wahl === "aus") return !stand.offen.has(spiel);
    if (wahl.startsWith("t:")) return Boolean(stand.turniere.find((t) => t.id === wahl.slice(2))?.spiele?.includes(spiel));
    return true;
  }
  const istGefiltert = () => Boolean(ansicht.filter.tier) || ansicht.filter.wahl !== "alle";

  /*
   * Ein Turnier im Filter heisst seit November 2026: nur, was in diesem
   * Turnier gespielt wurde. Vorher hiess es nur «die Spiele dieses
   * Turniers» – gezählt wurde aus miniScores, und so standen alle da, die
   * eines dieser Spiele je in der App gespielt hatten, mit ihren Zahlen von
   * dort. Jetzt rechnen Spieler, Spiele und Auswertung aus den Einträgen des
   * Turniers selbst (imTurnierEintraege, stand.turnierFilter).
   *
   * turnierGewaehlt sagt, ob ein Turnier gewählt ist – auch solange die
   * Turniere noch laden; turnierImFilter gibt es, sobald es gelesen ist.
   */
  const turnierGewaehlt = () => ansicht.filter.wahl.startsWith("t:");
  const turnierImFilter = (stand) => (turnierGewaehlt()
    ? stand.turniere.find((t) => t.id === ansicht.filter.wahl.slice(2)) || null
    : null);

  // Die Spiele, die es gibt, in der Reihenfolge der Liste – dahinter, was
  // von Spielen übrig ist, die es nicht mehr gibt. Was im Archiv liegt
  // (mini-games.js, ARCHIV), gehört nicht dazu: Diese Spiele sind mit Absicht
  // weg und sollen auch hier nicht mehr stehen.
  function alleSpiele(stand) {
    const gespielt = [...stand.alle, ...(stand.zeit?.eintraege || [])].map((e) => e.game);
    const verwaist = [...new Set(gespielt)].filter((id) => !stand.bekannte.includes(id) && !archiviert(id)).sort();
    return [...stand.bekannte, ...verwaist];
  }

  function filterLeiste(stand) {
    const leiste = el("div", "adm-filter");
    const tiers = el("div", "adm-filter-tiers");
    tiers.setAttribute("role", "group");
    tiers.setAttribute("aria-label", "Nach Tier filtern");
    const tierKnoepfe = [0, ...TIER_LISTE().filter(Boolean), OHNE_TIER].map((n) => {
      const b = knopf(n === OHNE_TIER ? tierName(0) : n ? tierName(n) : "Alle Tiers", "adm-chip", () => {
        ansicht.filter.tier = n;
        stand.melde();
      });
      b.dataset.tier = String(n);
      tiers.append(b);
      return b;
    });

    const wahl = el("select", "adm-feld adm-filter-wahl");
    wahl.setAttribute("aria-label", "Welche Spiele");
    wahl.addEventListener("change", () => {
      ansicht.filter.wahl = wahl.value;
      stand.melde();
    });
    const aufheben = knopf("Filter aufheben", "adm-knopf-text adm-filter-weg", () => {
      ansicht.filter = { tier: 0, wahl: "alle" };
      stand.melde();
    });
    leiste.append(tiers, wahl, aufheben);

    function zeichne() {
      tierKnoepfe.forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.tier) === ansicht.filter.tier)));
      const option = (wert, text) => {
        const o = el("option", "", text);
        o.value = wert;
        return o;
      };
      wahl.replaceChildren(option("alle", "Alle Spiele"), option("an", "Auf der Startseite"), option("aus", "Nicht auf der Startseite"));
      if (stand.turniere.length) {
        const gruppe = el("optgroup");
        gruppe.label = "Im Turnier";
        stand.turniere.forEach((t) => gruppe.append(option(`t:${t.id}`, t.name)));
        wahl.append(gruppe);
      }
      // Ein gemerktes Turnier, solange die Turniere noch laden – und keines
      // mehr, wenn es das Turnier nicht mehr gibt.
      if (![...wahl.options].some((o) => o.value === ansicht.filter.wahl)) {
        if (stand.turniereGeladen) ansicht.filter.wahl = "alle";
        else wahl.append(option(ansicht.filter.wahl, "Turnier..."));
      }
      wahl.value = ansicht.filter.wahl;
      aufheben.hidden = !istGefiltert();
    }
    stand.hoerer.add(zeichne);
    zeichne();
    return { leiste, weg: () => stand.hoerer.delete(zeichne) };
  }

  // ---------------------------------------------------------------------------
  // Der Zeitraum: bei den Spielern und in der Auswertung eines Spielers
  // ---------------------------------------------------------------------------
  /*
   * Wer hat gestern Abend was gespielt? miniScores weiss das nicht – dort
   * stehen Summen. Seit es das Rundenprotokoll gibt (miniRunden, cloud.js
   * speichere), steht jede Runde mit ihrer Uhrzeit da, und daraus rechnet
   * der Adminbereich, sobald ein Zeitraum gewählt ist:
   *
   *   Alle Zeit       wie immer: die Summen aus miniScores
   *   Heute, Gestern  ganze Tage in Ortszeit
   *   Letzte 7 Tage   heute und die sechs Tage davor
   *   Ein Tag …       ein Datum, 00:00 bis 23:59
   *   Von – bis …     zwei Zeitpunkte mit Uhrzeit, beide eingeschlossen
   *
   * Mit einem Zeitraum zählt nur, wer darin gespielt hat, und von ihm nur
   * die Runden darin: Runden ist ihre Zahl, Spielzeit ihre Dauer zusammen,
   * Bestwert der beste Wert darin, Zuerst und Zuletzt die erste und die
   * letzte Runde darin. Der Platz ist der Rang unter allen, die im Zeitraum
   * dasselbe Spiel gespielt haben, nach ihrem Bestwert dort – daraus auch
   * Ø Platz, 1. Plätze und Podestplätze. Die übrigen Filter (Tier, Spiele,
   * Name) gelten weiter.
   *
   * Der Zeitraum gilt für die Liste und die Auswertung zugleich (stand.zeit):
   * Wer aus der gefilterten Liste eine Auswertung öffnet, sieht denselben,
   * und wer ihn dort ändert, ändert ihn auch in der Liste. Gelesen wird nur,
   * was im Zeitraum liegt (cloud.js, runden), und erst, wenn einer gewählt
   * ist – «Alle Zeit» braucht keine einzige Runde.
   */
  const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  // Kein Ende: das Ende aller Daten in JavaScript. So bleibt der Schlüssel
  // des Zeitraums stehen und wird nicht bei jedem Zeichnen ein neuer.
  const OFFEN_BIS = 8.64e15;

  function tagesAnfang(ms) {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  function tagesEnde(ms) {
    const d = new Date(ms);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }
  // Für <input type="date">. new Date("2026-10-26") wäre Mitternacht in UTC,
  // nicht hier – deshalb von Hand.
  function fuerTag(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  }
  function ausTag(wert) {
    const teile = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(wert || ""));
    return teile ? new Date(Number(teile[1]), Number(teile[2]) - 1, Number(teile[3])).getTime() : NaN;
  }
  const datumText = (ms) => {
    const d = new Date(ms);
    return `${WOCHENTAG[d.getDay()]} ${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.${d.getFullYear()}`;
  };
  const uhrText = (ms) => {
    const d = new Date(ms);
    return `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
  };

  // Der gewählte Zeitraum in Millisekunden, oder null für alle Zeit (und für
  // ein Feld, das noch leer ist).
  function zeitraum() {
    const { art, tag, von, bis } = ansicht.zeit;
    const heute = tagesAnfang(Date.now());
    const tageZurueck = (n) => {
      const d = new Date(heute);
      d.setDate(d.getDate() - n);
      return d.getTime();
    };
    if (art === "heute") return { vonMs: heute, bisMs: tagesEnde(heute) };
    if (art === "gestern") return { vonMs: tageZurueck(1), bisMs: tagesEnde(tageZurueck(1)) };
    if (art === "woche") return { vonMs: tageZurueck(6), bisMs: tagesEnde(heute) };
    if (art === "tag") {
      const t = ausTag(tag);
      return Number.isFinite(t) ? { vonMs: t, bisMs: tagesEnde(t) } : null;
    }
    if (art === "frei") {
      let a = ausFeld(von);
      let b = ausFeld(bis);
      if (!Number.isFinite(a) && !Number.isFinite(b)) return null;
      if (Number.isFinite(a) && Number.isFinite(b) && a > b) [a, b] = [b, a];
      return {
        vonMs: Number.isFinite(a) ? a : 0,
        // «bis 14:30» heisst: diese Minute noch ganz dazu.
        bisMs: Number.isFinite(b) ? b + MINUTE - 1 : OFFEN_BIS,
        ohneAnfang: !Number.isFinite(a),
        ohneEnde: !Number.isFinite(b),
      };
    }
    return null;
  }

  function zeitText(raum, art = "") {
    const { vonMs, bisMs, ohneAnfang, ohneEnde } = raum;
    const vorne = { heute: "Heute, ", gestern: "Gestern, ", woche: "Letzte 7 Tage, " }[art] || "";
    if (ohneAnfang) return `bis ${datumText(bisMs)}, ${uhrText(bisMs)}`;
    if (ohneEnde) return `ab ${datumText(vonMs)}, ${uhrText(vonMs)}`;
    const einTag = tagesAnfang(vonMs) === tagesAnfang(bisMs);
    if (vonMs === tagesAnfang(vonMs) && bisMs === tagesEnde(bisMs)) {
      return `${vorne}${einTag ? datumText(vonMs) : `${datumText(vonMs)} bis ${datumText(bisMs)}`}`;
    }
    if (einTag) return `${vorne}${datumText(vonMs)}, ${uhrText(vonMs)} bis ${uhrText(bisMs)}`;
    return `${vorne}${datumText(vonMs)}, ${uhrText(vonMs)} bis ${datumText(bisMs)}, ${uhrText(bisMs)}`;
  }

  // Was im Adminbereich zum Zeitraum gehört (stand.zeit): die Runden darin,
  // zu Einträgen verdichtet, und wann die erste Runde überhaupt war.
  const neueZeit = () => ({ raum: null, schluessel: "", laedt: false, fehler: "", runden: 0, eintraege: [], ersteMs: null, voll: false });

  /*
   * Aus den Runden eines Zeitraums Einträge wie die aus miniScores – je
   * Spiel und Gerät einer: der beste Wert darin, die Zahl der Runden, ihre
   * Dauer zusammen, die erste und die letzte. So rechnet danach alles wie
   * bei allen Zeit (nachPerson, rangliste, auswertung). Der Name ist der,
   * unter dem der Eintrag heute steht: Umbenannt wird nur miniScores.
   *
   * Für die Runden eines Turniers (imTurnierEintraege) kommt der Name aus
   * seinen Einträgen (namen), und zählt das Turnier alle Versuche zusammen
   * (summe), sind die Punkte die Summe statt des besten Werts.
   */
  function ausRunden(stand, runden, { namen = stand.alle, summe = false } = {}) {
    const echt = new Map(namen.map((e) => [e.id, e]));
    const je = new Map();
    runden.forEach((r) => {
      const id = `${r.game}_${r.spieler}`;
      let e = je.get(id);
      if (!e) {
        e = { id, game: r.game, spieler: r.spieler, name: echt.get(id)?.name || r.name, punkte: 0, versuche: 0, spielMs: 0, erstesMs: 0, updatedAtMs: 0 };
        je.set(id, e);
      }
      e.punkte = summe ? e.punkte + (Number(r.punkte) || 0) : Math.max(e.punkte, Number(r.punkte) || 0);
      e.versuche += 1;
      e.spielMs += Number(r.ms) || 0;
      e.erstesMs = e.erstesMs ? Math.min(e.erstesMs, r.zeitMs) : r.zeitMs;
      e.updatedAtMs = Math.max(e.updatedAtMs, r.zeitMs);
    });
    return [...je.values()].filter((e) => e.name);
  }

  // Die Einträge, aus denen gerade gerechnet wird: die eines Turniers, wenn
  // eines im Filter steht, sonst die aus miniScores oder dem Zeitraum.
  function eintraegeFuer(stand) {
    if (turnierGewaehlt()) return imTurnierEintraege(stand);
    return stand.zeit?.raum ? stand.zeit.eintraege : stand.alle;
  }

  // ---------------------------------------------------------------------------
  // Was im Turnier des Filters gespielt wurde
  // ---------------------------------------------------------------------------
  /*
   * Was der Filter «Im Turnier» braucht (stand.turnierFilter):
   *
   *   eintraege  die Einträge des Turniers, wie der Bereich «Turniere» sie
   *              gelesen hat – je Spiel und Gerät einer, mit dem Bestwert
   *              (oder der Summe) und den Versuchen, wie das Turnier zählt
   *   abende     seine Multiplayer
   *   runden     die Runden aus dem Rundenprotokoll, die zu diesem Turnier
   *              gehören (turnierZuordnung): seine Versuche und die Runden
   *              seiner Multiplayer. Gelesen wird nur das Zeitfenster des
   *              Turniers – ein Tag sind ein paar Dutzend Runden.
   *
   * Die Spielzeit steht in den Einträgen eines Turniers nicht; sie kommt aus
   * diesen Runden. Mit einem Zeitraum rechnet alles aus den Runden darin.
   * Die Multiplayer zählen hier nicht mit – sie haben keine Spiele, nur
   * einen Endstand; den zeigt der Stand im Bereich «Turniere».
   */
  const neuerTurnierFilter = () => ({ id: "", laedt: false, fehler: "", eintraege: [], abende: [], runden: [] });

  // Ein Versuch, der begonnen hat und nie ein Ergebnis brachte, ist kein
  // gespieltes Spiel, und 0 Punkte sind im Turnier keines – wie in der
  // Rangliste (mini-games.js, ohneErgebnis).
  const ohneErgebnis = (e) => !((Number(e?.punkte) || 0) > 0);

  // Die Runden im Zeitfenster eines Turniers, wie turnierZuordnung es
  // nimmt – je Stand einmal gelesen, auch wenn der Filter dazwischen ein
  // anderes Turnier zeigte. Eines, das noch nicht begonnen hat, hat keine.
  function turnierRunden(stand, t) {
    const von = t.startMs - VORLAUF_MS;
    const bis = Math.min(Date.now(), t.endeMs + NACHLAUF_MS);
    if (bis < von) return Promise.resolve([]);
    if (!stand.turnierRunden.has(t.id)) {
      const frage = Promise.resolve(cloud()?.runden?.({ vonMs: von, bisMs: bis })).then((liste) => (Array.isArray(liste) ? liste : []));
      // Ging es schief, fragt das nächste Mal noch einmal.
      frage.catch(() => stand.turnierRunden.delete(t.id));
      stand.turnierRunden.set(t.id, frage);
    }
    return stand.turnierRunden.get(t.id);
  }

  // Das Turnier im Filter lesen, falls es nicht schon gelesen ist. Wie beim
  // Zeitraum: Kommt eine Antwort zu einem Turnier, das nicht mehr gewählt
  // ist, fällt sie weg.
  function ladeTurnierFilter(stand) {
    const f = stand.turnierFilter;
    const t = turnierImFilter(stand);
    if (!t) {
      // Ein Turnier ist gewählt, aber noch nicht da: Es lädt.
      if (f.id) Object.assign(f, neuerTurnierFilter());
      f.laedt = turnierGewaehlt() && !stand.turniereGeladen;
      return;
    }
    if (f.id === t.id) return;
    const id = t.id;
    Object.assign(f, { ...neuerTurnierFilter(), id, laedt: true });
    Promise.all([stand.turnierStand?.(id), turnierRunden(stand, t)])
      .then(([s, runden]) => {
        if (f.id !== id) return;
        if (!s || !Array.isArray(s.eintraege)) throw new Error("Die Einträge des Turniers sind gerade nicht zu haben.");
        // Nur Turniere, deren Einträge gelesen sind: Eines ohne nähme sonst
        // jede Runde zur selben Zeit im selben Spiel, von wem auch immer.
        const zuordnung = turnierZuordnung((stand.turnierStaende || []).filter((x) => Array.isArray(x.eintraege)));
        Object.assign(f, {
          laedt: false,
          eintraege: s.eintraege,
          abende: s.abende || [],
          runden: runden.map((r) => ({ ...r, zu: zuordnung(r, r.name) })).filter((r) => r.zu?.t.id === id),
        });
        stand.melde();
      })
      .catch((fehler) => {
        if (f.id !== id) return;
        Object.assign(f, { laedt: false, fehler: fehlerText(fehler) });
        stand.melde();
      });
  }

  /*
   * Die Einträge im Turnier des Filters, gebaut wie die aus miniScores – so
   * rechnet danach alles wie sonst (nachPerson, rangliste, auswertung):
   *
   *   alle Zeit   die Einträge des Turniers, mit der Spielzeit aus seinen
   *               Runden
   *   Zeitraum    aus den Versuchen darin (ausRunden)
   *
   * zeit: false lässt den Zeitraum weg (der Bereich «Spiele» hat keinen).
   * Solange das Turnier lädt, ist die Liste leer.
   */
  function imTurnierEintraege(stand, { zeit = true } = {}) {
    const f = stand.turnierFilter;
    const t = turnierImFilter(stand);
    if (!t || f.id !== t.id || f.laedt) return [];
    const versuche = f.runden.filter((r) => r.quelle === "turnier");
    const raum = zeit ? stand.zeit.raum : null;
    if (raum) {
      return ausRunden(stand, versuche.filter((r) => r.zeitMs >= raum.vonMs && r.zeitMs <= raum.bisMs),
        { namen: f.eintraege, summe: t.zaehlt === "summe" });
    }
    const ms = new Map();
    versuche.forEach((r) => {
      const id = `${r.game}_${r.spieler}`;
      ms.set(id, (ms.get(id) || 0) + (Number(r.ms) || 0));
    });
    return f.eintraege.filter((e) => !ohneErgebnis(e)).map((e) => ({ ...e, spielMs: ms.get(e.id) || 0 }));
  }

  // Lädt gerade, was gezählt wird – der Zeitraum oder das Turnier?
  const laedtGerade = (stand) => (turnierGewaehlt() ? stand.turnierFilter.laedt : Boolean(stand.zeit.raum && stand.zeit.laedt));

  // Den gewählten Zeitraum lesen, falls er nicht schon gelesen ist. Kommt
  // eine Antwort zu einem Zeitraum, der inzwischen nicht mehr gilt, fällt
  // sie weg. Steht ein Turnier im Filter, kommen die Runden aus dessen
  // Zeitfenster (ladeTurnierFilter) – dann wird hier nichts gelesen.
  function ladeZeit(stand) {
    const z = stand.zeit;
    const raum = zeitraum();
    z.raum = raum;
    if (!raum) {
      Object.assign(z, { schluessel: "", laedt: false, fehler: "" });
      return;
    }
    if (turnierImFilter(stand) || (turnierGewaehlt() && !stand.turniereGeladen)) return;
    const schluessel = `${raum.vonMs}-${raum.bisMs}`;
    if (z.schluessel === schluessel) return;
    Object.assign(z, { schluessel, laedt: true, fehler: "", runden: 0, eintraege: [], voll: false });
    const erste = z.ersteMs === null
      ? Promise.resolve(cloud()?.ersteRunde?.()).then((ms) => Number(ms) || 0).catch(() => null)
      : Promise.resolve(z.ersteMs);
    Promise.all([Promise.resolve(cloud()?.runden?.({ vonMs: raum.vonMs, bisMs: raum.bisMs })), erste])
      .then(([runden, ersteMs]) => {
        if (z.schluessel !== schluessel) return;
        const liste = Array.isArray(runden) ? runden : [];
        Object.assign(z, {
          laedt: false,
          ersteMs,
          runden: liste.length,
          voll: liste.length >= (cloud()?.MAX_RUNDEN || Infinity),
          eintraege: ausRunden(stand, liste),
        });
        stand.melde();
      })
      .catch((fehler) => {
        if (z.schluessel !== schluessel) return;
        Object.assign(z, { laedt: false, fehler: fehlerText(fehler) });
        stand.melde();
      });
  }

  /*
   * Die Leiste dazu: Schalter wie die Tiers, darunter die Felder für einen
   * Tag oder von – bis, und solange ein Zeitraum gilt, ein Streifen, der es
   * sagt, mit dem Weg zurück zu «Alle Zeit». Dazu, wenn der Zeitraum vor der
   * ersten festgehaltenen Runde beginnt, ein Satz dazu.
   */
  function zeitLeiste(stand) {
    const leiste = el("div", "adm-zeit");
    const wahl = el("div", "adm-filter-tiers adm-zeit-wahl");
    wahl.setAttribute("role", "group");
    wahl.setAttribute("aria-label", "Zeitraum");
    const schalter = ZEIT_WAHL.map(([art, text]) => {
      const b = knopf(text, "adm-chip", () => waehle(art));
      b.dataset.zeit = art;
      wahl.append(b);
      return b;
    });

    const felder = el("div", "adm-zeit-felder");
    const mitWort = (wort, eingabe) => {
      const box = el("label", "adm-zeit-feld");
      box.append(el("span", "adm-zeit-wort", wort), eingabe);
      return box;
    };
    const tag = feld("date", "");
    const von = feld("datetime-local", "");
    const bis = feld("datetime-local", "");
    const tagBox = mitWort("Tag", tag);
    const vonBox = mitWort("Von", von);
    const bisBox = mitWort("Bis", bis);
    felder.append(tagBox, vonBox, bisBox);
    [[tag, "tag"], [von, "von"], [bis, "bis"]].forEach(([eingabe, schluessel]) => {
      eingabe.addEventListener("change", () => {
        ansicht.zeit[schluessel] = eingabe.value;
        stand.melde();
      });
    });

    const streifen = el("div", "adm-zeit-streifen");
    streifen.setAttribute("role", "status");
    const was = el("span", "adm-zeit-text");
    const alleZeit = knopf("× Alle Zeit", "adm-knopf-klein adm-zeit-weg", () => waehle("alle"));
    alleZeit.title = "Zeitraum aufheben – wieder alles, was je gespielt wurde";
    streifen.append(was, alleZeit);
    const hinweis = el("p", "adm-hinweis adm-zeit-hinweis");
    leiste.append(wahl, felder, streifen, hinweis);

    // Wer zum ersten Mal «Ein Tag» oder «Von – bis» wählt, findet darin, was
    // eben galt – aus «Gestern» wird so mit einem Tipp gestern ab 18 Uhr.
    function waehle(art) {
      const bisher = zeitraum();
      const z = ansicht.zeit;
      const jetzt = Date.now();
      if (art === "tag" && !z.tag) z.tag = fuerTag(bisher && !bisher.ohneAnfang ? bisher.vonMs : jetzt);
      if (art === "frei" && !z.von && !z.bis) {
        z.von = fuerFeld(bisher && !bisher.ohneAnfang ? bisher.vonMs : tagesAnfang(jetzt));
        z.bis = fuerFeld(bisher && !bisher.ohneEnde ? bisher.bisMs : jetzt);
      }
      z.art = art;
      stand.melde();
    }

    // Mit einem Turnier im Filter: seine Versuche im Zeitraum, nicht alle
    // Runden darin.
    function lageJetzt() {
      if (!turnierGewaehlt()) return stand.zeit;
      const f = stand.turnierFilter;
      const raum = stand.zeit.raum;
      const runden = raum ? f.runden.filter((r) => r.quelle === "turnier" && r.zeitMs >= raum.vonMs && r.zeitMs <= raum.bisMs).length : 0;
      return { raum, laedt: f.laedt, fehler: f.fehler, runden, ersteMs: null, voll: false };
    }

    function zeichne() {
      const z = ansicht.zeit;
      const lage = lageJetzt();
      const raum = lage.raum;
      schalter.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.zeit === z.art)));
      tagBox.hidden = z.art !== "tag";
      vonBox.hidden = z.art !== "frei";
      bisBox.hidden = z.art !== "frei";
      felder.hidden = tagBox.hidden && vonBox.hidden;
      // Was jemand gerade eintippt, bleibt stehen.
      [[tag, z.tag], [von, z.von], [bis, z.bis]].forEach(([eingabe, wert]) => {
        if (document.activeElement !== eingabe && eingabe.value !== wert) eingabe.value = wert;
      });

      leiste.classList.toggle("ist-gefiltert", Boolean(raum));
      streifen.hidden = !raum;
      if (raum) {
        was.replaceChildren(el("strong", "", "Nur "), document.createTextNode(zeitText(raum, z.art)));
        if (lage.laedt) was.append(el("span", "adm-zeit-zahl", " · Runden werden geladen …"));
        else if (!lage.fehler) was.append(el("span", "adm-zeit-zahl", ` · ${zahlWort(lage.runden, "Runde", "Runden")}${turnierGewaehlt() ? " im Turnier" : ""}`));
      }

      let text = "";
      if (z.art !== "alle" && !raum) {
        text = z.art === "tag" ? "Wähle einen Tag – bis dahin zählt alle Zeit." : "Wähle «Von» oder «Bis» – bis dahin zählt alle Zeit.";
      } else if (raum && lage.fehler) {
        text = `Die Runden sind nicht zu haben: ${lage.fehler}`;
      } else if (raum && !lage.laedt && lage.ersteMs !== null) {
        if (!lage.ersteMs) text = "Einzelne Runden werden erst mit dieser Fassung festgehalten – bisher gibt es noch keine.";
        else if (raum.vonMs < lage.ersteMs) text = `Einzelne Runden gibt es erst seit ${wann(lage.ersteMs)}. Was davor gespielt wurde, steht nur in den Summen («Alle Zeit»).`;
      }
      if (raum && !lage.laedt && lage.voll) text = `${text} Mehr als ${lage.runden} Runden – gezählt sind die ersten ${lage.runden}.`.trim();
      hinweis.textContent = text;
      hinweis.classList.toggle("ist-fehler", Boolean(raum && lage.fehler));
      hinweis.hidden = !text;
    }
    stand.hoerer.add(zeichne);
    zeichne();
    return { leiste, weg: () => stand.hoerer.delete(zeichne) };
  }

  // ---------------------------------------------------------------------------
  // Turniere
  // ---------------------------------------------------------------------------
  // Ein Turnier ist eine eigene Bestenliste mit Anfang und Ende. Hier wird es
  // eingestellt, gespielt wird es auf der Turnierseite (turnier.js). Die
  // Regeln der Datenbank prüfen jedes Feld noch einmal; was hier geprüft
  // wird, ist nur dafür da, dass eine verständliche Meldung kommt statt
  // "permission-denied".
  const MINUTE = 60 * 1000;
  const STUNDE = 60 * MINUTE;
  const TAG = 24 * STUNDE;
  const DAUERN = [
    ["30 Minuten", 30 * MINUTE],
    ["1 Stunde", STUNDE],
    ["2 Stunden", 2 * STUNDE],
    ["3 Stunden", 3 * STUNDE],
    ["1 Tag", TAG],
    ["2 Tage", 2 * TAG],
    ["3 Tage", 3 * TAG],
    ["1 Woche", 7 * TAG],
    ["2 Wochen", 14 * TAG],
    ["1 Monat", 30 * TAG],
  ];
  // So viele Versuche je Spiel lassen die Regeln zu (firestore.rules,
  // istTurnier).
  const VERSUCHE_MAX = 100;
  // Das Ende, das nie kommt – siehe turnier.js.
  const OHNE_ENDE = () => tn()?.OHNE_ENDE || Date.UTC(9999, 11, 31);
  const istOhneEnde = (t) => (Number(t?.endeMs) || 0) >= OHNE_ENDE();

  const zwei = (n) => String(n).padStart(2, "0");
  // Für <input type="datetime-local">: Ortszeit, ohne Sekunden.
  function fuerFeld(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
  }
  function ausFeld(wert) {
    const ms = new Date(String(wert || "")).getTime();
    return Number.isFinite(ms) ? ms : NaN;
  }

  // Ein Stück Text als Teil eines Links: klein, ohne Umlaute und Akzente,
  // alles andere als ein Bindestrich, keiner vorne oder hinten.
  function alsLinkTeil(text, max) {
    return String(text || "").toLocaleLowerCase("de")
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+/, "")
      .slice(0, max)
      .replace(/-+$/, "");
  }

  // Der Name eines Turniers ist zugleich sein Link. Vorne ein Stück vom
  // Namen, damit man ihn wiedererkennt; hinten acht Zeichen Zufall – bei
  // einem Turnier "nur mit Link" ist genau dieser Teil der Schlüssel. Ohne l,
  // o, 0 und 1: Wer einen Link abtippt, verwechselt sie. An genau diesem
  // Schwanz erkennt turnier.js (eigenerLink) einen automatischen Link.
  function zufallsSchwanz() {
    const zeichen = "abcdefghijkmnpqrstuvwxyz23456789";
    const zufall = new Uint8Array(8);
    window.crypto.getRandomValues(zufall);
    return [...zufall].map((n) => zeichen[n % zeichen.length]).join("");
  }
  function neueTurnierId(name, schwanz = zufallsSchwanz()) {
    return `${alsLinkTeil(name, 24) || "turnier"}-${schwanz}`;
  }

  /*
   * Ein eigener Link: games.alae.app/hotdog statt
   * games.alae.app/turnier?t=hotdog-party-3cuwrdn6. Er ist zugleich die
   * Kennung des Turniers, also gilt, was die Regeln von jeder verlangen
   * (firestore.rules, istTurnier): 6 bis 48 Zeichen aus a–z, 0–9 und dem
   * Bindestrich. Unter dieser kurzen Adresse findet Netlify keine Datei und
   * zeigt 404.html, die zum Turnier weiterleitet (scripts/seiten-bauen.mjs,
   * weiterSeite).
   *
   * Deshalb darf er nicht heissen wie etwas, das es schon gibt: Unter
   * /turmbau liefert Netlify das Spiel aus, die Weiterleitung käme nie dran.
   */
  const EIGENER_LINK_MIN = 6;
  const EIGENER_LINK_MAX = 48;
  const belegteLinks = () => new Set([
    "index", "admin", "turnier", "live", "404",
    "icons", "bilder", "filme", "klang",
    ...(mini()?.SPIELE || []).map((s) => s.seite),
    // Auch ein Spiel aus dem Archiv: Sein alter Link führt auf die Startseite.
    ...(mini()?.ARCHIV || []).map((s) => s.seite),
  ]);
  // Was mit dem getippten Link nicht stimmt – leer, wenn er taugt.
  function linkProblem(link) {
    if (!link) return "Wie soll der Link heissen? Zum Beispiel «hotdog».";
    if (link.length < EIGENER_LINK_MIN) return `«${link}» ist zu kurz – ein eigener Link braucht mindestens ${EIGENER_LINK_MIN} Zeichen.`;
    if (belegteLinks().has(link)) return `${window.location.host}/${link} ist schon eine Seite der arcade.`;
    return "";
  }
  // Wie die Adresse aussieht, ohne https:// davor.
  const ohneProtokoll = (adresse) => String(adresse || "").replace(/^https?:\/\//, "");
  const turnierAdresse = (id) => tn()?.volleAdresse?.(id) || `${window.location.origin}/turnier?t=${id}`;

  async function kopiere(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { window.prompt("Der Link zum Kopieren:", text); return false; }
  }

  let formularNummer = 0;

  /*
   * Presets: ein Turnier, wie es eingestellt war – Name, Beschreibung,
   * Spiele, Dauer, Versuche, Wertung und alle Haken –, unter einem eigenen
   * Namen gespeichert. Beim nächsten neuen Turnier steht es oben in der
   * Auswahl, und ein Tipp stellt alles wieder so ein. Nur der Beginn kommt
   * nicht mit: Er ist jedes Mal jetzt – und der Link auch nicht: Den hat
   * jedes Turnier für sich.
   *
   * In der Datenbank (cloud.js, miniPresets), damit sie auf jedem Gerät
   * dastehen, auf dem der Admin angemeldet ist – am Handy dieselben wie am
   * Laptop. Bis November 2026 lagen sie im Browser (PRESETS_KEY): Was dort
   * noch liegt, zieht beim nächsten Besuch des Adminbereichs in die
   * Datenbank um (zieheAltePresetsUm) und ist danach überall.
   *
   * presetStand hält die zuletzt geladene Liste: Das Formular zeigt sie
   * sofort und fragt im Hintergrund nach, ob sich seither etwas geändert hat.
   */
  const PRESETS_KEY = "mini.admin.presets";
  const PRESETS_MAX = 50;
  let presetStand = null;
  let presetsUnterwegs = null;
  const gueltigesPreset = (p) => Boolean(p && typeof p.name === "string" && p.name && p.turnier && typeof p.turnier === "object");
  function liesAltePresets() {
    try {
      const liste = JSON.parse(localStorage.getItem(PRESETS_KEY) || "[]");
      return Array.isArray(liste) ? liste.filter(gueltigesPreset) : [];
    } catch { return []; }
  }
  // Was noch im Browser liegt, kommt in die Datenbank – ausser, dort steht
  // unter demselben Namen schon ein neueres. Erst wenn alle oben sind,
  // verschwinden sie hier; geht etwas schief, versucht es der nächste Besuch.
  async function zieheAltePresetsUm(dort) {
    const alte = liesAltePresets();
    if (!alte.length) return false;
    for (const p of alte) {
      const da = dort.find((x) => x.name === p.name);
      if (!da || (Number(p.gespeichertMs) || 0) > da.gespeichertMs) await cloud().speicherePreset(p);
    }
    try { localStorage.removeItem(PRESETS_KEY); } catch { /* bleibt eben, schadet nicht */ }
    return true;
  }
  // Die Presets aus der Datenbank, nach einem Umzug der alten. Wer zugleich
  // fragt, bekommt dieselbe Antwort.
  function ladePresets() {
    if (presetsUnterwegs) return presetsUnterwegs;
    presetsUnterwegs = (async () => {
      if (!cloud()?.presets) throw new Error("Die Datenbank ist nicht bereit.");
      let liste = await cloud().presets();
      if (await zieheAltePresetsUm(liste)) liste = await cloud().presets();
      presetStand = liste.filter(gueltigesPreset).slice(0, PRESETS_MAX);
      return presetStand;
    })().finally(() => { presetsUnterwegs = null; });
    return presetsUnterwegs;
  }

  /*
   * Das Formular für ein Turnier – neu oder zum Ändern.
   *
   * Die Dauer ist eine Auswahl und kein zweites Datumsfeld: "ein Tag", "eine
   * Woche" ist das, was man sagen will. Wer ein krummes Ende braucht, wählt
   * "eigenes Ende" und bekommt das Feld dazu.
   */
  function turnierFormular(vorlage, { offen, sichern, abbrechen, einteilung = vollstaendig(null), staende = {} }) {
    const nr = (formularNummer += 1);
    const jetzt = Date.now();
    // Auf die nächsten fünf Minuten gerundet: 14:35 statt 14:32:17.
    const start = Math.ceil(jetzt / (5 * MINUTE)) * 5 * MINUTE;
    const t = vorlage || {
      name: "",
      beschreibung: "",
      spiele: offen,
      startMs: start,
      endeMs: start + TAG,
      versuche: 3,
      zaehlt: "bester",
      wertung: "platz",
      aufgaben: "gleich",
      sichtbar: "alle",
      verdeckt: false,
      ohneGeist: false,
      ohneReplay: false,
      ohneLive: false,
      viererreihe: false,
      zweiSpieler: [],
      aktiv: true,
      spitzeWartet: false,
    };

    const form = el("form", "adm-turnier-form");
    // Geprüft wird beim Speichern hier unten, mit einem Satz, der sagt, was
    // fehlt – nicht vom Browser. Der hielte sonst auch eine Zahl im Feld der
    // Versuche für falsch, wenn gar nicht die Zahl, sondern "unbegrenzt"
    // gewählt ist.
    form.noValidate = true;
    // Das Formular steht allein da und ist lang: Der Weg zurück steht deshalb
    // auch oben, nicht nur unter dem letzten Feld.
    const formKopf = el("header", "adm-turnier-form-kopf");
    formKopf.append(el("h3", "", vorlage ? `«${vorlage.name}» ändern` : "Neues Turnier"));
    // Daneben, bei einem neuen Turnier: die gespeicherten Presets. Wer eines
    // wählt, hat alles so eingestellt, wie es gespeichert wurde
    // (presetLaden, weiter unten).
    const kopfRechts = el("div", "adm-turnier-form-werkzeug");
    const presetWahl = el("select", "adm-feld adm-preset-wahl");
    presetWahl.setAttribute("aria-label", "Gespeichertes Preset laden");
    const presetWeg = knopf("Preset löschen", "adm-knopf-klein", () => presetLoeschen());
    presetWeg.hidden = true;
    if (!vorlage) kopfRechts.append(presetWahl, presetWeg);
    kopfRechts.append(knopf("Zurück zur Übersicht", "adm-knopf-klein", abbrechen));
    formKopf.append(kopfRechts);
    form.append(formKopf);

    // --- Name und Beschreibung ------------------------------------------------
    const nameFeld = feld("text", "Name, z. B. Herbstcup");
    nameFeld.maxLength = cloud()?.TURNIER_NAME_MAX || 60;
    nameFeld.value = t.name;
    nameFeld.required = true;
    const nameZeile = el("label", "adm-zeile");
    nameZeile.append(el("span", "adm-zeile-wort", "Name"), nameFeld);
    form.append(nameZeile);

    const beschreibung = el("textarea", "adm-feld adm-textfeld");
    beschreibung.rows = 3;
    beschreibung.maxLength = cloud()?.BESCHREIBUNG_MAX || 600;
    beschreibung.placeholder = "Freiwillig: was es zu gewinnen gibt, eigene Regeln, wer eingeladen ist …";
    beschreibung.value = t.beschreibung || "";
    const beschreibungZeile = el("label", "adm-zeile");
    beschreibungZeile.append(el("span", "adm-zeile-wort", "Beschreibung"), beschreibung);
    form.append(beschreibungZeile);

    // --- Link --------------------------------------------------------------------
    // Bei einem neuen Turnier: automatisch – ein Stück vom Namen und acht
    // Zeichen Zufall, der Schwanz einmal je Formular gewürfelt, damit der
    // Link, der hier steht, auch der ist, der angelegt wird – oder ein
    // eigener, kurzer (linkProblem, oben). Wer ins Feld tippt, meint den
    // eigenen; der Punkt davor springt von selbst mit, wie bei den Versuchen.
    //
    // Beim Ändern bleibt der Link, wie er ist: Er ist schon verschickt, und
    // die Einträge hängen an dieser Kennung.
    const schwanz = zufallsSchwanz();
    const linkGruppe = el("fieldset", "adm-gruppe adm-link");
    linkGruppe.append(el("legend", "", "Link"));
    const linkFeld = feld("text", "hotdog");
    linkFeld.className = "adm-feld adm-link-feld";
    linkFeld.maxLength = EIGENER_LINK_MAX + 12;
    linkFeld.autocapitalize = "none";
    linkFeld.spellcheck = false;
    linkFeld.setAttribute("autocorrect", "off");
    linkFeld.setAttribute("aria-label", "Eigener Link");
    const linkText = el("p", "adm-klein adm-link-stand");
    const linkRadio = (wert) => linkGruppe.querySelector(`input[value="${wert}"]`);
    const eigenerLinkGewaehlt = () => Boolean(linkRadio("eigen")?.checked);
    const getippterLink = () => alsLinkTeil(linkFeld.value, EIGENER_LINK_MAX);
    // Die Kennung, unter der das Turnier angelegt wird.
    const neueId = () => (eigenerLinkGewaehlt() ? getippterLink() : neueTurnierId(nameFeld.value, schwanz));
    let linkPruefung = 0;
    let linkUhr = 0;
    function zeigeLink() {
      if (vorlage) return;
      const autoZeile = linkRadio("auto")?.closest(".adm-option")?.querySelector("small");
      if (autoZeile) autoZeile.textContent = ohneProtokoll(turnierAdresse(neueTurnierId(nameFeld.value, schwanz)));
      window.clearTimeout(linkUhr);
      linkPruefung += 1;
      linkText.className = "adm-klein adm-link-stand";
      if (!eigenerLinkGewaehlt()) { linkText.textContent = ""; return; }
      const link = getippterLink();
      const problem = linkFeld.value.trim() ? linkProblem(link) : "";
      if (!linkFeld.value.trim()) { linkText.textContent = "Tippe den Teil nach dem Schrägstrich, zum Beispiel «hotdog»."; return; }
      if (problem) { linkText.textContent = problem; linkText.classList.add("ist-fehler"); return; }
      const adresse = ohneProtokoll(turnierAdresse(link));
      linkText.textContent = `${adresse} – wird nachgesehen …`;
      // Ob es den Link schon gibt, fragt erst nach einer kleinen Pause: nicht
      // bei jedem Buchstaben die Datenbank.
      const nummer = linkPruefung;
      linkUhr = window.setTimeout(async () => {
        let da;
        try { da = await cloud()?.turnier?.(link); } catch { da = undefined; }
        if (nummer !== linkPruefung) return;
        if (da) {
          linkText.textContent = `${adresse} gibt es schon: «${da.name}».`;
          linkText.classList.add("ist-fehler");
        } else {
          linkText.textContent = da === null ? `${adresse} ist frei.` : adresse;
          if (da === null) linkText.classList.add("ist-gut");
        }
      }, 350);
    }
    if (vorlage) {
      linkGruppe.append(el("p", "adm-klein", `${ohneProtokoll(turnierAdresse(vorlage.id))} – der Link bleibt, wie er ist.`));
    } else {
      wahl("Link", "link", [
        // Die Adresse darunter schreibt zeigeLink, sobald es einen Namen gibt.
        ["auto", "Automatisch", "…"],
        ["eigen", "Eigener Link", "Kurz und zum Weitersagen: 6 bis 48 Zeichen aus Kleinbuchstaben, Ziffern und Bindestrichen. Aber auch leicht zu erraten – bei einem Turnier «nur mit Link» heisst das: Wer den Namen errät, ist dabei."],
      ], "auto").querySelectorAll(".adm-option").forEach((o) => linkGruppe.append(o));
      // Das Feld steht in der Zeile seiner Wahl, gleich hinter dem Wort – mit
      // der Adresse davor, damit klar ist, welcher Teil getippt wird.
      const eigenTitel = linkRadio("eigen").closest(".adm-option").querySelector("strong");
      const linkReihe = el("span", "adm-option-reihe");
      eigenTitel.replaceWith(linkReihe);
      const vorne = el("span", "adm-link-vorne", `${window.location.host}/`);
      const linkEingabe = el("span", "adm-link-eingabe");
      linkEingabe.append(vorne, linkFeld);
      linkReihe.append(eigenTitel, linkEingabe);
      const waehleEigen = () => { if (!eigenerLinkGewaehlt()) linkRadio("eigen").checked = true; };
      linkFeld.addEventListener("focus", waehleEigen);
      linkFeld.addEventListener("input", () => { waehleEigen(); zeigeLink(); });
      // Beim Verlassen steht im Feld, was daraus wird: «Hot Dog!» → hot-dog.
      linkFeld.addEventListener("blur", () => { if (linkFeld.value.trim()) linkFeld.value = getippterLink(); zeigeLink(); });
      linkGruppe.addEventListener("change", zeigeLink);
      nameFeld.addEventListener("input", zeigeLink);
      linkGruppe.append(linkText);
      zeigeLink();
    }
    form.append(linkGruppe);

    // --- Spiele ----------------------------------------------------------------
    const spieleGruppe = el("fieldset", "adm-gruppe");
    const spieleTitel = el("legend", "");
    spieleGruppe.append(spieleTitel);
    const gewaehlt = new Set(t.spiele);
    // Die Haken der Spiele zu zweit (unten, «2 Spieler»).
    const zweiBoxen = [];
    const zweiGewaehlt = () => zweiBoxen.filter((b) => b.checked).map((b) => b.value);
    const zaehle = () => {
      const zwei = zweiGewaehlt().map(titel);
      spieleTitel.textContent = `Spiele – ${gewaehlt.size} gewählt${zwei.length ? ` · ${zwei.join(", ")}` : ""}`;
    };
    const haken = [];
    // Die Reihenfolge (reihenListe, unten): Neu angehakte kommen ans Ende,
    // abgehakte fallen weg.
    let spielReihe = null;
    // Nach Tier gruppiert, so wie im Bereich «Spiele» eingeteilt. Was noch
    // nicht fertig ist, sagt das unter dem Namen (standHinweis).
    const gruppen = nachTier(einteilung);
    gruppen.forEach((ids, n) => {
      if (!ids.length) return;
      spieleGruppe.append(tierTitel(n, ids.length));
      const gitter = el("div", "adm-auswahl");
      ids.forEach((id) => {
        const { zeile, box } = wahlZeile(id, gewaehlt.has(id), (an) => {
          if (an) gewaehlt.add(id);
          else gewaehlt.delete(id);
          if (an) spielReihe?.dazu(id);
          else spielReihe?.weg(id);
          zaehle();
          zeigeReihe();
        }, { unter: standHinweis(id, einteilung, staende) });
        gitter.append(zeile);
        haken.push(box);
      });
      spieleGruppe.append(gitter);
    });
    // Die Reihenfolge, in der die Spiele auf der Turnierseite stehen. Beim
    // Ändern die gespeicherte; bei einem neuen Turnier zuerst die der Tiers,
    // wie bisher.
    const angehakt = () => haken.filter((b) => b.checked).map((b) => b.value);
    spielReihe = reihenListe(vorlage ? (t.spiele || []).filter((id) => angehakt().includes(id)) : angehakt(), { beiAenderung: () => zeigeReihe() });
    angehakt().forEach((id) => spielReihe.dazu(id));
    const reiheTeil = el("details", "adm-reihe-teil");
    const reiheKopf = el("summary", "adm-reihe-kopf");
    reiheTeil.append(reiheKopf, el("p", "adm-klein", "So stehen die Spiele auf der Turnierseite und in der Wertung. Am Griff ⠿ ziehen oder mit ↑ ↓ verschieben – neu angehakte kommen ans Ende."), spielReihe.knoten);
    // Wenige Spiele: offen. Viele (anfangs alle offenen): zu – die Liste wäre
    // länger als das ganze Formular. Das folgt den Haken, bis jemand selbst
    // auf- oder zuklappt.
    let vonHand = false;
    reiheKopf.addEventListener("click", () => { vonHand = true; });
    function zeigeReihe() {
      if (!spielReihe) return;
      const l = spielReihe.liste();
      reiheKopf.replaceChildren(el("span", "adm-reihe-wort", "Reihenfolge"), el("span", "adm-reihe-vorschau", l.length ? `${l.slice(0, 3).map(titel).join(", ")}${l.length > 3 ? ` … (${l.length})` : ""}` : "noch kein Spiel gewählt"));
      if (!vonHand) reiheTeil.open = l.length > 0 && l.length <= 10;
    }
    zeigeReihe();
    spieleGruppe.append(reiheTeil);
    // Unter den Tiers: die eigenen Spiele und die zu zweit (zweiSpieler im
    // Turnier; das Feld viererreihe von vorher zählt mit).
    const zweiVorher = new Set([...(t.zweiSpieler || []), ...(t.viererreihe ? ["viererreihe"] : [])]);
    const ohneListe = (ids, marke, unter) => {
      if (!ids.length) return;
      const zweiGitter = el("div", "adm-auswahl");
      ids.forEach((id) => {
        const { zeile, box } = zweiZeile(id, zweiVorher.has(id), () => zaehle(), { unter, hakenTitel: `${titel(id)} im Turnier` });
        zweiBoxen.push(box);
        zweiGitter.append(zeile);
      });
      spieleGruppe.append(zweiTitel(ids.length, marke), zweiGitter);
    };
    ohneListe(eigeneSpiele(), "Eigene Spiele", "selbst erfunden");
    ohneListe(zweiSpieler(), "2 Spieler", "zu zweit");
    ohneListe(vierSpieler(), "4 Spieler", "zu viert an zwei Tablets");
    zaehle();
    const setze = (ids) => haken.forEach((box) => {
      const soll = ids.includes(box.value);
      if (box.checked !== soll) box.click();
    });
    // Ein Tier dazu – oder, wenn es schon ganz gewählt ist, wieder weg.
    const tierKnopf = (n) => knopf(tierName(n), "adm-knopf-klein", () => {
      const ids = gruppen.get(n) || [];
      const ganz = ids.length > 0 && ids.every((id) => gewaehlt.has(id));
      setze(ganz ? [...gewaehlt].filter((id) => !ids.includes(id)) : [...new Set([...gewaehlt, ...ids])]);
    });
    const auswahlKnoepfe = el("div", "adm-kopf-aktionen");
    auswahlKnoepfe.append(
      knopf("Alle abwählen", "adm-knopf-klein", () => setze([])),
      knopf("Alle wählen", "adm-knopf-klein", () => setze(haken.map((b) => b.value))),
      ...TIER_LISTE().filter((n) => (gruppen.get(n) || []).length).map(tierKnopf),
      knopf("Nur die offenen", "adm-knopf-klein", () => setze(offen)),
      // Ein Überraschungsturnier: drei Spiele, die niemand vorher kennt.
      knopf("3 zufällige", "adm-knopf-klein", () => {
        const topf = offen.length >= 3 ? [...offen] : haken.map((b) => b.value);
        for (let i = topf.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [topf[i], topf[j]] = [topf[j], topf[i]];
        }
        setze(topf.slice(0, 3));
      }),
    );
    // Gleich unter dem Titel, nicht unter dem letzten Spiel: Die Liste ist
    // lang, und wer neu wählt, fängt mit «Alle abwählen» an.
    spieleTitel.after(auswahlKnoepfe);
    form.append(spieleGruppe);

    // --- Wann ------------------------------------------------------------------
    const wann = el("fieldset", "adm-gruppe");
    wann.append(el("legend", "", "Wann"));
    const beginn = feld("datetime-local", "");
    beginn.value = fuerFeld(t.startMs);
    const dauer = el("select", "adm-feld");
    DAUERN.forEach(([wort, ms]) => {
      const option = el("option", "", wort);
      option.value = String(ms);
      dauer.append(option);
    });
    // Ohne Zeitlimite: Das Turnier läuft, bis es angehalten, beendet oder
    // gelöscht wird (turnier.js, OHNE_ENDE).
    const ohne = el("option", "", "ohne Zeitlimite");
    ohne.value = "ohne";
    dauer.append(ohne);
    const eigen = el("option", "", "eigenes Ende …");
    eigen.value = "eigen";
    dauer.append(eigen);
    const passend = DAUERN.find(([, ms]) => ms === t.endeMs - t.startMs);
    dauer.value = istOhneEnde(t) ? "ohne" : passend ? String(passend[1]) : "eigen";
    const ende = feld("datetime-local", "");
    // Ein Turnier ohne Zeitlimite hat sein Ende im Jahr 9999 – das soll
    // nicht im Feld stehen, falls jemand doch ein eigenes Ende wählt.
    ende.value = fuerFeld(istOhneEnde(t) ? t.startMs + TAG : t.endeMs);
    const endeZeile = el("label", "adm-zeile");
    endeZeile.append(el("span", "adm-zeile-wort", "Ende"), ende);
    const endeText = el("p", "adm-klein");

    const beginnZeile = el("label", "adm-zeile");
    beginnZeile.append(el("span", "adm-zeile-wort", "Beginn"), beginn);
    const jetztKnopf = knopf("jetzt", "adm-knopf-klein", () => { beginn.value = fuerFeld(Date.now()); nachziehen(); });
    beginnZeile.append(jetztKnopf);
    const dauerZeile = el("label", "adm-zeile");
    dauerZeile.append(el("span", "adm-zeile-wort", "Dauer"), dauer);

    function endeMs() {
      if (dauer.value === "ohne") return OHNE_ENDE();
      if (dauer.value === "eigen") return ausFeld(ende.value);
      return ausFeld(beginn.value) + Number(dauer.value);
    }
    function nachziehen() {
      const eigenesEnde = dauer.value === "eigen";
      endeZeile.hidden = !eigenesEnde;
      const bis = endeMs();
      if (dauer.value === "ohne") endeText.textContent = "Läuft, bis du es anhältst, beendest oder löschst.";
      else endeText.textContent = !eigenesEnde && Number.isFinite(bis) ? `Endet ${tn()?.datum?.(bis) || new Date(bis).toLocaleString("de-CH")}.` : "";
    }
    beginn.addEventListener("input", nachziehen);
    dauer.addEventListener("change", () => {
      if (dauer.value === "eigen" && !Number.isFinite(ausFeld(ende.value))) ende.value = fuerFeld(ausFeld(beginn.value) + TAG);
      nachziehen();
    });
    ende.addEventListener("input", nachziehen);
    nachziehen();
    wann.append(beginnZeile, dauerZeile, endeZeile, endeText);
    form.append(wann);

    // --- Regeln ----------------------------------------------------------------
    function wahl(titelText, name, optionen, wert) {
      const gruppe = el("fieldset", "adm-gruppe");
      gruppe.append(el("legend", "", titelText));
      optionen.forEach(([w, wort, erklaerung]) => {
        const zeile = el("label", "adm-option");
        const radio = el("input");
        radio.type = "radio";
        radio.name = `${name}-${nr}`;
        radio.value = w;
        radio.checked = w === wert;
        const texte = el("span", "adm-option-text");
        texte.append(el("strong", "", wort));
        if (erklaerung) texte.append(el("small", "", erklaerung));
        zeile.append(radio, texte);
        gruppe.append(zeile);
      });
      return gruppe;
    }
    const gewaehlterWert = (name) => form.querySelector(`input[name="${name}-${nr}"]:checked`)?.value || "";

    // Die Versuche: unbegrenzt, eine feste Zahl – oder unbegrenzt für alle
    // ausser dem, der vorne liegt (turnier.js, alleinVorne). Die Zahl wird
    // getippt, nicht aus einer Liste gewählt – vier Versuche sind so gut wie
    // drei oder fünf. Wer in das Zahlfeld tippt, meint die feste Zahl; der
    // Punkt davor springt von selbst mit.
    const versuche = wahl("Versuche je Spiel", "versuchsart", [
      ["frei", "Unbegrenzt", "So oft, wie jemand will, solange das Turnier läuft."],
      ["zahl", "Eine feste Zahl", "Ein Versuch zählt, sobald er beginnt – wer mittendrin neu lädt, hat ihn trotzdem gebraucht."],
      ["spitze", "Nur wer nicht vorne liegt", "Unbegrenzt – ausser für den, der in einem Spiel allein auf Platz 1 steht: Er wartet dort, bis ihn jemand einholt oder überholt. Wer überall vorne liegt, kann gar nicht mehr spielen, bis die anderen nachziehen."],
    ], t.spitzeWartet ? "spitze" : t.versuche ? "zahl" : "frei");
    const anzahl = feld("number", "3");
    anzahl.className = "adm-feld adm-feld-zahl";
    anzahl.min = "1";
    anzahl.max = String(VERSUCHE_MAX);
    anzahl.step = "1";
    anzahl.inputMode = "numeric";
    anzahl.value = String(t.versuche || 3);
    anzahl.setAttribute("aria-label", "Anzahl Versuche je Spiel");
    // Das Feld steht in der Zeile seiner Wahl, gleich hinter dem Wort.
    const zahlTitel = versuche.querySelector('input[value="zahl"]').closest(".adm-option").querySelector("strong");
    const reihe = el("span", "adm-option-reihe");
    zahlTitel.replaceWith(reihe);
    reihe.append(zahlTitel, anzahl);
    const waehleZahl = () => {
      const radio = versuche.querySelector('input[value="zahl"]');
      if (radio.checked) return;
      radio.checked = true;
      pruefeSumme();
    };
    anzahl.addEventListener("focus", waehleZahl);
    anzahl.addEventListener("input", waehleZahl);
    form.append(versuche);
    const unbegrenzt = () => gewaehlterWert("versuchsart") !== "zahl";
    // Die Zahl, wie sie im Feld steht – NaN, wenn dort keine ganze steht.
    const getippt = () => (/^\s*\d+\s*$/.test(anzahl.value) ? Number(anzahl.value) : NaN);

    const zaehlt = wahl("Was in einem Spiel zählt", "zaehlt", [
      ["bester", "Der beste Versuch", "Wer es dreimal probiert, dem zählt die beste Runde."],
      ["summe", "Alle Versuche zusammen", "Jede Runde zählt dazu – geht nur mit einer festen Zahl von Versuchen."],
    ], t.zaehlt);
    form.append(zaehlt);
    // Zusammenzählen ohne Grenze hiesse: Es gewinnt, wer am längsten spielt.
    const summeRadio = zaehlt.querySelector('input[value="summe"]');
    const besterRadio = zaehlt.querySelector('input[value="bester"]');
    function pruefeSumme() {
      const ohneGrenze = unbegrenzt();
      summeRadio.disabled = ohneGrenze;
      if (ohneGrenze && summeRadio.checked) besterRadio.checked = true;
    }
    versuche.addEventListener("change", pruefeSumme);
    pruefeSumme();

    form.append(wahl("Gesamtwertung über alle Spiele", "wertung", [
      ["platz", "Platz im Schnitt", "Der Durchschnitt der Plätze aus den Spielen, die jemand gespielt hat – der kleinste gewinnt. Wer weniger Spiele gespielt hat, hat keinen Nachteil; bei Gleichstand liegt vorne, wer mehr gespielt hat."],
      ["prozent", "Prozent vom Besten", "Der Beste eines Spiels bekommt 100, alle anderen ihren Anteil an seiner Zahl – es zählt der Schnitt über die gespielten Spiele, der höchste gewinnt. Hier zählt, wie knapp jemand dran war."],
    ], t.wertung));

    form.append(wahl("Aufgaben", "aufgaben", [
      ["gleich", "Für alle gleich", "Der erste Versuch ist für alle derselbe Lauf, der zweite auch – aber ein anderer als der erste. Kein Glück mit dem Würfel."],
      ["wieErster", "Gleiches Level wie der 1. Platzierte", "Jeder Versuch ist derselbe Lauf, für alle – genau der, auf dem Platz 1 vorne liegt."],
      ["zufall", "Jedes Mal neu gewürfelt", "Wie ausserhalb des Turniers."],
    ], t.aufgaben));

    form.append(wahl("Wer es sieht", "sichtbar", [
      ["alle", "Für alle in der App", "Steht auf der Startseite, solange es läuft, und noch zwölf Stunden danach."],
      ["link", "Nur mit Link", "Steht nirgends. Mitspielen kann, wem du den Link schickst."],
    ], t.sichtbar));

    const schalter = el("fieldset", "adm-gruppe");
    schalter.append(el("legend", "", "Und"));
    const verdeckt = el("input");
    verdeckt.type = "checkbox";
    verdeckt.checked = t.verdeckt;
    const verdecktZeile = el("label", "adm-option");
    const verdecktText = el("span", "adm-option-text");
    verdecktText.append(el("strong", "", "Rangliste bis zum Schluss verdecken"), el("small", "", "Für die Spannung, nicht zur Geheimhaltung: Wer will, liest die Zahlen trotzdem aus der Datenbank."));
    verdecktZeile.append(verdeckt, verdecktText);
    // Die Gegner beim Spielen (geist.js): Platz 1 und die eigene Bestmarke,
    // die als Zahl, Linie oder Geist mitlaufen. Angehakt heisst: Sie sind
    // da, und jeder kann sie vor dem Spiel für sich ausblenden.
    const gegner = el("input");
    gegner.type = "checkbox";
    gegner.checked = !t.ohneGeist;
    const gegnerZeile = el("label", "adm-option");
    const gegnerText = el("span", "adm-option-text");
    gegnerText.append(el("strong", "", "Gegner beim Spielen zeigen"), el("small", "", "Platz 1 und die eigene Bestmarke laufen mit – als Zahl, als Linie oder als Geist im Bild. Jeder kann sie vor dem Spiel für sich ausblenden. Bei einer verdeckten Rangliste bleibt Platz 1 verborgen."));
    gegnerZeile.append(gegner, gegnerText);
    // Die Replays (geist.js, zuschauer): der ▶ neben jedem Spieler in den
    // Listen des Turniers. Ohne Haken lässt sich kein Lauf anschauen.
    const replay = el("input");
    replay.type = "checkbox";
    replay.checked = !t.ohneReplay;
    const replayZeile = el("label", "adm-option");
    const replayText = el("span", "adm-option-text");
    replayText.append(el("strong", "", "Replays anschauen lassen"), el("small", "", "Neben jedem Spieler steht ein ▶: Damit lässt sich sein bester Lauf in diesem Turnier ganz anschauen. Ohne Haken lässt sich kein Lauf anschauen. Bei einer verdeckten Rangliste erst am Schluss."));
    replayZeile.append(replay, replayText);
    // Live (geist.js, turnier.js): wer gerade spielt, mit seinen Punkten,
    // oben im Knopf «live», und das Zuschauen. Ohne Haken geht während einer
    // Runde nichts hinaus ausser dem Ergebnis – das Ruhigste für einen Abend
    // mit vielen Geräten in einem schwachen WLAN.
    const live = el("input");
    live.type = "checkbox";
    live.checked = !t.ohneLive;
    const liveZeile = el("label", "adm-option");
    const liveText = el("span", "adm-option-text");
    liveText.append(el("strong", "", "Live und Zuschauen"), el("small", "", "Oben steht, wer gerade spielt, mit seinen Punkten – ein Tipp darauf, und man schaut zu. Ohne Haken gibt es das nicht, und die Geräte schicken während einer Runde nichts ausser dem Ergebnis. Das schont ein schwaches WLAN, wenn viele zugleich spielen."));
    liveZeile.append(live, liveText);
    // Nur im Multiplayer (live.js): keine Versuche dazwischen, gezählt werden
    // nur die Multiplayer, die zum Turnier gehören.
    const nurLive = el("input");
    nurLive.type = "checkbox";
    nurLive.checked = Boolean(t.nurLive);
    const nurLiveZeile = el("label", "adm-option");
    const nurLiveText = el("span", "adm-option-text");
    nurLiveText.append(el("strong", "", "Nur im Multiplayer spielen"), el("small", "", "Gespielt wird nur in Multiplayern, die zu diesem Turnier gehören (Knopf «Multiplayer» beim Turnier). Dazwischen gibt es keine Versuche; die Gesamtwertung zählt nur die Multiplayer."));
    nurLiveZeile.append(nurLive, nurLiveText);
    const aktiv = el("input");
    aktiv.type = "checkbox";
    aktiv.checked = t.aktiv;
    const aktivZeile = el("label", "adm-option");
    const aktivText = el("span", "adm-option-text");
    aktivText.append(el("strong", "", "Aktiv"), el("small", "", "Ohne Haken ist das Turnier angehalten: Es steht nirgends, und niemand kann spielen, bis du es fortsetzt."));
    aktivZeile.append(aktiv, aktivText);
    schalter.append(verdecktZeile, gegnerZeile, replayZeile, liveZeile, nurLiveZeile, aktivZeile);
    form.append(schalter);

    // --- Speichern ---------------------------------------------------------------
    const meldung = el("p", "adm-meldung");
    const knoepfe = el("div", "adm-kopf-aktionen");
    const speichern = el("button", "adm-knopf adm-knopf-voll", vorlage ? "Speichern" : "Turnier anlegen");
    speichern.type = "submit";
    // Statt anzulegen: alles, wie es jetzt eingestellt ist, als Preset
    // merken (presetSpeichern).
    const alsPreset = knopf("Als Preset speichern", "adm-knopf-hell", () => presetSpeichern());
    knoepfe.append(speichern, alsPreset, knopf("Abbrechen", "adm-knopf-hell", abbrechen));
    form.append(meldung, knoepfe);

    const sage = (text, art = "") => {
      meldung.textContent = text;
      meldung.className = `adm-meldung ${art}`.trim();
    };

    // Was im Formular steht – fürs Turnier und fürs Preset.
    const ausDemFormular = () => ({
      name: nameFeld.value.replace(/\s+/g, " ").trim(),
      beschreibung: beschreibung.value.trim(),
      // In der Reihenfolge, die oben eingestellt ist (reihenListe).
      spiele: [...spielReihe.liste().filter((id) => angehakt().includes(id)), ...angehakt().filter((id) => !spielReihe.liste().includes(id))],
      startMs: ausFeld(beginn.value),
      endeMs: endeMs(),
      versuche: unbegrenzt() ? 0 : getippt(),
      zaehlt: gewaehlterWert("zaehlt") || "bester",
      wertung: gewaehlterWert("wertung") || "platz",
      aufgaben: gewaehlterWert("aufgaben") || "gleich",
      sichtbar: gewaehlterWert("sichtbar") || "alle",
      verdeckt: verdeckt.checked,
      ohneGeist: !gegner.checked,
      ohneReplay: !replay.checked,
      ohneLive: !live.checked,
      nurLive: nurLive.checked,
      viererreihe: zweiGewaehlt().includes("viererreihe"),
      zweiSpieler: zweiGewaehlt(),
      aktiv: aktiv.checked,
      spitzeWartet: gewaehlterWert("versuchsart") === "spitze",
    });

    // --- Presets -------------------------------------------------------------------
    // Ins Preset kommt alles ausser dem Beginn: statt des Endes die gewählte
    // Dauer (bei «eigenes Ende» die Zeit vom Beginn bis dorthin), statt der
    // Zahl der Versuche auch, welche Art gewählt war – und die getippte Zahl,
    // selbst wenn gerade «unbegrenzt» gilt.
    function presetAusDemFormular() {
      const wie = ausDemFormular();
      const lang = wie.endeMs - wie.startMs;
      ["startMs", "endeMs", "versuche"].forEach((feldName) => delete wie[feldName]);
      return {
        ...wie,
        dauer: dauer.value,
        dauerMs: Number.isFinite(lang) && lang > 0 ? lang : TAG,
        versuchsart: gewaehlterWert("versuchsart") || "zahl",
        anzahl: anzahl.value,
      };
    }
    const waehleWert = (name, wert) => {
      const radio = [...form.querySelectorAll(`input[name="${name}-${nr}"]`)].find((r) => r.value === wert);
      if (radio && !radio.disabled) radio.checked = true;
    };
    function presetLaden(p) {
      const w = p.turnier || {};
      if (typeof w.name === "string") nameFeld.value = w.name;
      if (typeof w.beschreibung === "string") beschreibung.value = w.beschreibung;
      if (Array.isArray(w.spiele)) {
        setze(w.spiele);
        spielReihe.setze([...w.spiele.filter((id) => angehakt().includes(id)), ...angehakt().filter((id) => !w.spiele.includes(id))]);
        zeigeReihe();
      }
      const dauern = [...dauer.options].map((o) => o.value);
      if (dauern.includes(String(w.dauer))) dauer.value = String(w.dauer);
      if (dauer.value === "eigen") ende.value = fuerFeld(ausFeld(beginn.value) + (Number(w.dauerMs) || TAG));
      nachziehen();
      if (w.anzahl !== undefined) anzahl.value = String(w.anzahl);
      waehleWert("versuchsart", w.versuchsart);
      pruefeSumme();
      ["zaehlt", "wertung", "aufgaben", "sichtbar"].forEach((name) => waehleWert(name, w[name]));
      verdeckt.checked = Boolean(w.verdeckt);
      gegner.checked = !w.ohneGeist;
      replay.checked = !w.ohneReplay;
      live.checked = !w.ohneLive;
      nurLive.checked = Boolean(w.nurLive);
      const zweiSoll = new Set([...(Array.isArray(w.zweiSpieler) ? w.zweiSpieler : []), ...(w.viererreihe ? ["viererreihe"] : [])]);
      zweiBoxen.forEach((box) => { if (box.checked !== zweiSoll.has(box.value)) box.click(); });
      aktiv.checked = w.aktiv !== false;
      sage(`Preset «${p.name}» geladen – Beginn ist jetzt.`, "ist-gut");
    }
    // Die Auswahl, aus presetStand. Noch nichts geladen: «werden geladen»;
    // nicht zu haben: das sagt sie, und gewählt wird nichts.
    function presetListe(gewaehlt = presetWahl.value, { fehler = false } = {}) {
      const presets = presetStand || [];
      presetWahl.innerHTML = "";
      const wort = presetStand === null
        ? (fehler ? "Presets nicht erreichbar" : "Presets werden geladen …")
        : presets.length ? "Preset laden …" : "Keine Presets gespeichert";
      const leer = el("option", "", wort);
      leer.value = "";
      presetWahl.append(leer, ...presets.map((p) => {
        const option = el("option", "", p.name);
        option.value = p.name;
        return option;
      }));
      presetWahl.disabled = !presets.length;
      presetWahl.value = presets.some((p) => p.name === gewaehlt) ? gewaehlt : "";
      presetWeg.hidden = !presetWahl.value;
    }
    presetWahl.addEventListener("change", () => {
      const p = (presetStand || []).find((x) => x.name === presetWahl.value);
      presetWeg.hidden = !p;
      if (p) presetLaden(p);
    });
    async function presetSpeichern() {
      const vorschlag = presetWahl.value || nameFeld.value.replace(/\s+/g, " ").trim();
      const eingabe = window.prompt("Unter welchem Namen soll das Preset gespeichert werden?", vorschlag);
      if (eingabe === null) return;
      const name = eingabe.replace(/\s+/g, " ").trim().slice(0, cloud()?.PRESET_NAME_MAX || 60);
      if (!name) { sage("Ein Preset braucht einen Namen.", "ist-fehler"); return; }
      const presets = presetStand || [];
      const da = presets.some((p) => p.name === name);
      if (da && !window.confirm(`Das Preset «${name}» gibt es schon. Überschreiben?`)) return;
      if (!da && presets.length >= PRESETS_MAX) {
        sage(`Es sind schon ${PRESETS_MAX} Presets gespeichert. Lösche zuerst eines, das du nicht mehr brauchst.`, "ist-fehler");
        return;
      }
      sage("Das Preset wird gespeichert...");
      try {
        const neu = await cloud().speicherePreset({ name, turnier: presetAusDemFormular(), gespeichertMs: Date.now() });
        presetStand = [neu, ...(presetStand || []).filter((p) => p.name !== name)];
      } catch (fehler) {
        sage(`Das Preset liess sich nicht speichern: ${fehlerText(fehler)}`, "ist-fehler");
        return;
      }
      presetListe(name);
      sage(`Preset «${name}» ${da ? "überschrieben" : "gespeichert"}. Beim nächsten neuen Turnier steht es oben in der Auswahl – auf jedem Gerät.`, "ist-gut");
    }
    async function presetLoeschen() {
      const name = presetWahl.value;
      if (!name || !window.confirm(`Das Preset «${name}» löschen? Es verschwindet auf allen Geräten.`)) return;
      sage("Das Preset wird gelöscht...");
      try {
        await cloud().loeschePreset(name);
      } catch (fehler) {
        sage(`Das Preset liess sich nicht löschen: ${fehlerText(fehler)}`, "ist-fehler");
        return;
      }
      presetStand = (presetStand || []).filter((p) => p.name !== name);
      presetListe("");
      sage(`Preset «${name}» gelöscht.`, "ist-gut");
    }
    // Sofort, was zuletzt geladen war – und dann, was jetzt in der Datenbank
    // steht (ein Preset von einem anderen Gerät kommt so dazu).
    if (!vorlage) {
      presetListe("");
      ladePresets().then(() => presetListe(), () => presetListe(undefined, { fehler: true }));
    }

    form.addEventListener("submit", async (ereignis) => {
      ereignis.preventDefault();
      const daten = { ...ausDemFormular(), erstelltMs: vorlage?.erstelltMs || Date.now() };
      if (!daten.name) { sage("Ohne Namen gibt es kein Turnier.", "ist-fehler"); nameFeld.focus(); return; }
      if (!daten.spiele.length && !daten.zweiSpieler.length) { sage("Mindestens ein Spiel muss dabei sein.", "ist-fehler"); return; }
      if (!Number.isFinite(daten.startMs) || !Number.isFinite(daten.endeMs)) { sage("Beginn und Ende brauchen ein Datum und eine Uhrzeit.", "ist-fehler"); return; }
      if (daten.endeMs <= daten.startMs) { sage("Das Ende muss nach dem Beginn liegen.", "ist-fehler"); return; }
      if (!vorlage && daten.endeMs <= Date.now()) { sage("Dieses Turnier wäre schon vorbei, bevor es jemand sieht.", "ist-fehler"); return; }
      if (!unbegrenzt() && !(daten.versuche >= 1 && daten.versuche <= VERSUCHE_MAX)) {
        sage(`Die Zahl der Versuche ist eine ganze Zahl von 1 bis ${VERSUCHE_MAX}.`, "ist-fehler");
        anzahl.focus();
        return;
      }
      if (daten.zaehlt === "summe" && !daten.versuche) { sage("Alle Versuche zusammenzählen geht nur mit einer festen Zahl von Versuchen.", "ist-fehler"); return; }
      const id = vorlage ? vorlage.id : neueId();
      const eigen = !vorlage && eigenerLinkGewaehlt();
      if (eigen && linkProblem(id)) {
        sage(linkProblem(id), "ist-fehler");
        linkFeld.focus();
        return;
      }
      speichern.disabled = true;
      try {
        // Ein Turnier wird mit set geschrieben – ganz, auch über ein anderes
        // mit derselben Kennung. Beim eigenen Link sieht deshalb vorher nach,
        // ob es ihn schon gibt; beim automatischen macht das der Zufall.
        if (eigen) {
          sage("Der Link wird nachgesehen...");
          const da = await cloud().turnier(id);
          if (da) {
            sage(`${ohneProtokoll(turnierAdresse(id))} gibt es schon: «${da.name}». Wähle einen anderen Link.`, "ist-fehler");
            speichern.disabled = false;
            linkFeld.focus();
            return;
          }
        }
        sage("Wird gespeichert...");
        await sichern(daten, id);
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
        speichern.disabled = false;
      }
    });

    window.setTimeout(() => nameFeld.focus(), 0);
    return form;
  }

  // Wie ein Turnier gerade steht, in einem Wort und einer Farbe.
  const LAGE_WORT = { laeuft: "läuft", geplant: "geplant", angehalten: "angehalten", beendet: "beendet" };

  // Wer in einem Turnier steht, unter welchem Namen – so, wie die Rangliste
  // Namen zusammenfasst (mini-games.js, verdichte).
  const namensSchluessel = (name) => String(name || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("de");

  /*
   * Ein Turnier in der Liste. Zugeklappt eine Zeile: Name, wie es steht, wann
   * es läuft, wer vorne liegt. Ein Tipp darauf wählt es aus und klappt auf,
   * was sich damit tun lässt – öffnen, Link, umbenennen, bearbeiten,
   * anhalten, beenden, löschen – und den ganzen Stand, aus dem sich einzelne
   * Spieler entfernen lassen. Ein zweiter Tipp klappt es wieder zu.
   */
  function turnierZeile(t, eintraege, aktion) {
    const lage = tn()?.lage?.(t) || "laeuft";
    const offen = Boolean(aktion.offen);
    const karte = el("article", `adm-turnier ist-${lage}${offen ? " ist-offen" : ""}`);

    const wahl = el("button", "adm-turnier-wahl");
    wahl.type = "button";
    wahl.setAttribute("aria-expanded", String(offen));
    const kopf = el("span", "adm-turnier-kopf");
    kopf.append(el("strong", "adm-turnier-name", t.name));
    kopf.append(el("span", `adm-marke ist-${lage}`, tn()?.statusText?.(t) || LAGE_WORT[lage]));
    kopf.append(el("span", "adm-marke", t.sichtbar === "alle" ? "öffentlich" : "nur mit Link"));
    if (t.verdeckt) kopf.append(el("span", "adm-marke", "verdeckt"));
    wahl.append(kopf);

    // Wer vorne liegt – auch bei einem verdeckten Turnier: Der Admin muss die
    // Siegerehrung vorbereiten können.
    const wertung = Array.isArray(eintraege) ? tn()?.gesamtwertung?.(t, eintraege, aktion.abende || []) : null;
    const personen = wertung?.personen || [];
    let stand = eintraege === undefined ? "Der Stand kommt beim Aufklappen." : "Der Stand ist gerade nicht zu haben.";
    if (Array.isArray(eintraege)) {
      stand = personen.length
        ? `${zahlWort(personen.length, "Spieler", "Spieler")} · vorne: ${personen.slice(0, 3).map((p) => `${p.platz}. ${p.name}`).join(", ")}`
        : "Noch hat niemand gespielt.";
    }
    wahl.append(el("span", "adm-turnier-stand", `${tn()?.zeitraum?.(t) || ""} · ${stand}`));
    wahl.addEventListener("click", () => aktion.waehle(offen ? null : t.id));
    karte.append(wahl);
    if (!offen) return karte;

    const detail = el("div", "adm-turnier-detail");
    const eckdaten = [
      t.spiele.map(titel).join(", ") || "nur Spiele ohne Bestenliste",
      t.spitzeWartet ? "Platz 1 wartet" : t.versuche ? `${t.versuche} ${t.versuche === 1 ? "Versuch" : "Versuche"}` : "unbegrenzt",
      t.zaehlt === "summe" ? "Versuche zusammen" : "bester Versuch",
      t.spiele.length > 1 ? (t.wertung === "prozent" ? "Prozent vom Besten" : "Platz im Schnitt") : "",
      { gleich: "gleiche Aufgaben", wieErster: "Level wie Platz 1" }[t.aufgaben] || "gewürfelt",
      t.ohneGeist ? "ohne Gegner" : "",
      t.ohneReplay ? "ohne Replays" : "",
      t.ohneLive ? "ohne Live" : "",
      t.nurLive ? "nur Multiplayer" : "",
      (t.zweiSpieler || []).length ? `mit ${t.zweiSpieler.map(titel).join(", ")}` : "",
      aktion.abende?.length ? `${aktion.abende.length} Multiplayer` : "",
    ].filter(Boolean);
    detail.append(el("p", "adm-klein", eckdaten.join(" · ")));

    const adresse = turnierAdresse(t.id);
    const aktionen = el("div", "adm-kopf-aktionen");
    const oeffnen = knopfLink("Öffnen", "adm-knopf-klein", tn()?.seitenLink?.(t.id) || `/turnier?t=${t.id}`);
    aktionen.append(oeffnen);
    const kopieren = knopf("Link kopieren", "adm-knopf-klein", async () => {
      if (await kopiere(adresse)) {
        kopieren.textContent = "Kopiert";
        window.setTimeout(() => { kopieren.textContent = "Link kopieren"; }, 2000);
      }
    });
    aktionen.append(kopieren);
    // Umbenennen ohne das ganze Formular. Der Link bleibt, wie er ist: Er ist
    // schon verschickt, und ein neuer Name soll ihn nicht ins Leere laufen
    // lassen.
    aktionen.append(knopf("Umbenennen", "adm-knopf-klein", () => {
      const max = cloud()?.TURNIER_NAME_MAX || 60;
      const neu = window.prompt(`Neuer Name (höchstens ${max} Zeichen). Der Link bleibt derselbe.`, t.name);
      if (neu === null) return;
      const sauber = String(neu).replace(/\s+/g, " ").trim().slice(0, max);
      if (!sauber || sauber === t.name) return;
      aktion.speichere({ ...t, name: sauber });
    }));
    aktionen.append(knopf("Bearbeiten", "adm-knopf-klein", () => aktion.bearbeiten(t)));
    // Einen Multiplayer zu diesem Turnier anlegen (live.js): Er zählt dann in
    // der Gesamtwertung mit.
    const live = knopfLink("Multiplayer", "adm-knopf-klein", `/live?neu&turnier=${encodeURIComponent(t.id)}`);
    aktionen.append(live);

    // Bei Bedarf aktivieren: Ein vorbereitetes Turnier startet mit einem Klick,
    // ein laufendes lässt sich anhalten, ein angehaltenes fortsetzen.
    if (lage === "geplant") {
      aktionen.append(knopf("Jetzt starten", "adm-knopf-klein", () => aktion.speichere({ ...t, startMs: Date.now() })));
    }
    if (lage === "laeuft" || lage === "geplant") {
      aktionen.append(knopf("Anhalten", "adm-knopf-klein", () => aktion.speichere({ ...t, aktiv: false })));
    }
    if (lage === "angehalten") {
      aktionen.append(knopf("Fortsetzen", "adm-knopf-klein", () => aktion.speichere({ ...t, aktiv: true })));
    }
    if (lage === "laeuft" || (lage === "angehalten" && Date.now() > t.startMs)) {
      aktionen.append(knopf("Jetzt beenden", "adm-knopf-klein", () => {
        if (!window.confirm(`«${t.name}» jetzt beenden? Danach zählt keine Runde mehr.`)) return;
        aktion.speichere({ ...t, endeMs: Date.now() });
      }));
    }
    aktionen.append(knopf("Löschen", "adm-knopf-weg", () => {
      if (!window.confirm(`«${t.name}» löschen – mitsamt ${Array.isArray(eintraege) ? zahlWort(eintraege.length, "Eintrag", "Einträgen") : "allen Einträgen"}? Das lässt sich nicht rückgängig machen.`)) return;
      aktion.loesche(t);
    }));
    detail.append(aktionen);

    // Der ganze Stand, und für jeden Namen ein Weg hinaus – für den Tag, an
    // dem in einem Turnier ein Name steht, den man dort nicht haben will.
    if (Array.isArray(eintraege) && personen.length) {
      const tabelle = el("table", "adm-tabelle adm-turnier-tabelle");
      const kopfZeile = el("tr");
      [["Name", ""], ["Spiele", "zahl"], [t.wertung === "prozent" ? "Ø von 100" : "Ø Platz", "zahl"], ["", ""]]
        .forEach(([wort, klasse]) => kopfZeile.append(el("th", klasse, wort)));
      const thead = el("thead");
      thead.append(kopfZeile);
      tabelle.append(thead);
      const body = el("tbody");
      personen.forEach((person) => {
        const zeile = el("tr");
        // Der Name ist ein Knopf: Er öffnet, was er in diesem Turnier
        // gespielt hat (zeigeTurnierSpieler) – nur das, nichts aus der App.
        const nameZelle = el("td", "adm-name");
        nameZelle.append(`${person.platz}. `);
        const wer = el("button", "adm-person", person.name);
        wer.type = "button";
        wer.title = `Was ${person.name} in «${t.name}» gespielt hat`;
        wer.addEventListener("click", () => aktion.zeigeSpieler?.(person.name));
        nameZelle.append(wer);
        zeile.append(nameZelle);
        // Gezählt wird, was zählt: die Spiele und die Live-Abende des Turniers.
        zeile.append(el("td", "zahl", `${person.gespielt}/${wertung?.teile ?? t.spiele.length}`));
        zeile.append(el("td", "zahl", person.wertText ?? String(person.wert)));
        const zelle = el("td", "adm-aktionen");
        const seine = eintraege.filter((e) => namensSchluessel(e.name) === namensSchluessel(person.name));
        // Wie bei den Spielern: Am Handy reicht der Name.
        zelle.append(knopf("Auswertung", "adm-knopf-klein adm-breit", () => aktion.zeigeSpieler?.(person.name)));
        zelle.append(knopf("Entfernen", "adm-knopf-weg", () => {
          if (!window.confirm(`«${person.name}» aus «${t.name}» entfernen – mit ${zahlWort(seine.length, "Eintrag", "Einträgen")}? Das lässt sich nicht rückgängig machen.`)) return;
          aktion.entferne(t, person.name, seine.map((e) => e.id));
        }));
        zeile.append(zelle);
        body.append(zeile);
      });
      tabelle.append(body);
      detail.append(tabelle);
    }

    // Die Bestenliste eines Spiels im Turnier leeren – alle Einträge dieses
    // Spiels samt ihren Läufen, die anderen Spiele bleiben. Für den Tag, an
    // dem ein Spiel mitten im Turnier anders zählt (Wo hält der Zug? im
    // November 2026: bis 1000 statt bis 100) und die alten Zahlen neben den
    // neuen nichts mehr sagen. «Bestenliste leeren» im Bereich «Spiele»
    // leert nur die Hall of Fame; ein Turnier führt seine eigene Liste
    // (cloud.js, miniTurniere/<id>/eintraege).
    if (Array.isArray(eintraege) && eintraege.length) {
      const spiele = [...new Set([...t.spiele, ...eintraege.map((e) => e.game)])].filter(Boolean);
      const tabelle = el("table", "adm-tabelle adm-turnier-spiele");
      const kopfZeile = el("tr");
      [["Bestenliste im Turnier", ""], ["Einträge", "zahl"], ["", ""]]
        .forEach(([wort, klasse]) => kopfZeile.append(el("th", klasse, wort)));
      const thead = el("thead");
      thead.append(kopfZeile);
      tabelle.append(thead);
      const body = el("tbody");
      spiele.forEach((spiel) => {
        const darin = eintraege.filter((e) => e.game === spiel);
        const zeile = el("tr");
        zeile.dataset.spiel = spiel;
        zeile.append(el("td", "adm-name", titel(spiel)));
        zeile.append(el("td", "zahl", String(darin.length)));
        const zelle = el("td", "adm-aktionen");
        if (darin.length) {
          zelle.append(knopf("Bestenliste leeren", "adm-knopf-weg", () => {
            const versuche = t.versuche ? " Wer dort gespielt hat, hat danach wieder alle Versuche." : "";
            if (!window.confirm(`Die Bestenliste von ${titel(spiel)} in «${t.name}» leeren – ${zahlWort(darin.length, "Eintrag", "Einträge")} samt Läufen?${versuche} Die anderen Spiele bleiben. Das lässt sich nicht rückgängig machen.`)) return;
            aktion.leere?.(t, spiel, darin.map((e) => e.id));
          }));
        }
        zeile.append(zelle);
        body.append(zeile);
      });
      tabelle.append(body);
      detail.append(tabelle);
    }
    karte.append(detail);
    return karte;
  }

  // Die Gruppen der Liste, in dieser Reihenfolge. Die laufenden stehen immer
  // da, auch wenn gerade keines läuft; die anderen nur, wenn es welche gibt.
  const GRUPPEN = [
    ["laeuft", "Laufende Turniere"],
    ["geplant", "Geplant"],
    ["angehalten", "Angehalten"],
    ["beendet", "Beendet"],
  ];

  /*
   * Die Multiplayer, die auf diesem Gerät angelegt wurden (live.js merkt sie
   * sich) und die es noch gibt – mit dem Weg zurück in die Lobby und dem
   * Link. Einer nur mit Link steht sonst nirgends; ohne diese Liste wäre er
   * mit dem Tab verloren. Was es nicht mehr gibt, fällt heraus.
   */
  const MEINE_KEY = "mini.live.meine";
  const PHASE = { lobby: "Lobby", runde: "läuft", pause: "zwischen zwei Runden", ende: "am Podest" };

  function meineMultiplayer() {
    const box = el("div", "adm-multiplayer");
    box.hidden = true;
    let gemerkt = [];
    try { gemerkt = JSON.parse(localStorage.getItem(MEINE_KEY) || "[]"); } catch { gemerkt = []; }
    if (!Array.isArray(gemerkt) || !gemerkt.length || !cloud()?.multiplayer) return box;
    Promise.all(gemerkt.slice(0, 10).map((m) => Promise.resolve(cloud().multiplayer(m?.code)).catch(() => undefined))).then((stand) => {
      // undefined: nicht zu erreichen – der bleibt gemerkt. null: gibt es nicht mehr.
      const bleiben = gemerkt.filter((_, i) => stand[i] !== null);
      try { localStorage.setItem(MEINE_KEY, JSON.stringify(bleiben)); } catch { /* privater Modus */ }
      const da = stand.filter(Boolean);
      if (!da.length) return;
      box.append(el("h3", "", da.length === 1 ? "Dein Multiplayer" : "Deine Multiplayer"));
      da.forEach((m) => {
        const zeile = el("div", "adm-multiplayer-zeile");
        const text = el("div", "adm-multiplayer-text");
        text.append(el("strong", "", m.name), el("small", "", `${PHASE[m.phase] || m.phase} · ${m.sichtbar === "alle" ? "für alle offen" : "nur mit Link"}`));
        const aktionen = el("div", "adm-kopf-aktionen");
        const oeffnen = knopfLink("Öffnen", "adm-knopf-klein", `/live?code=${encodeURIComponent(m.code)}`);
        const adresse = `${window.location.origin}/live?code=${m.code}`;
        const kopieren = knopf("Link kopieren", "adm-knopf-klein", async () => {
          if (await kopiere(adresse)) {
            kopieren.textContent = "Kopiert";
            window.setTimeout(() => { kopieren.textContent = "Link kopieren"; }, 2000);
          }
        });
        aktionen.append(oeffnen, kopieren);
        zeile.append(text, aktionen);
        box.append(zeile);
      });
      box.hidden = false;
    });
    return box;
  }

  /*
   * Die Turniere, wie der Adminbereich sie zuletzt gelesen hat – über
   * neuLaden hinweg, denn zeigeAdmin baut die Bereiche nach jeder Aktion neu.
   * Bis November 2026 las jeder Aufbau alle Turniere mit allen Einträgen und
   * Multiplayern, auch die längst vorbei sind, und jede Aktion noch einmal.
   *
   *   ganz gelesen     beim ersten Aufbau und mit «Neu laden» – die Liste der
   *                    Turniere, und die Einträge der Turniere, die nicht
   *                    vorbei sind
   *   beim Aufklappen  die Einträge eines Turniers, das vorbei ist (und wenn
   *                    die Auswertung eines Spielers sie braucht:
   *                    alleTurnierStaende)
   *   nach Aktionen    nachgeführt, was die Aktion geändert hat; und von den
   *                    laufenden Turnieren nur, was sich seither geändert hat
   *                    (cloud.js, turnierGeaendert)
   */
  // ---------------------------------------------------------------------------
  // Der Wochencup
  // ---------------------------------------------------------------------------
  /*
   * Die Einträge eines Turniers, sparsam – für den Wochencup (jede Woche,
   * die vorbei ist, für ihren Sieger im Plan) und die Turniere (die
   * laufenden, für die Zahlen). Bis Dezember 2026 las jeder Aufbau des
   * Adminbereichs sie ganz: die laufende Woche des Wochencups zweimal (hier
   * und bei den Turnieren), dazu jede vergangene Woche – je hundert und mehr,
   * jede Woche eine mehr. Jetzt merkt sich das Gerät sie
   * (TURNIERE_SPEICHER) und fragt beim nächsten Mal nur, was sich seither
   * geändert hat (cloud.js, turnierGeaendert) – wie die Turnierseite
   * (turnier.js, nachGeaendertem). Jede Runde und jedes Umbenennen schreibt
   * die Uhr ihres Eintrags neu; ein Löschen die des Turniers. Ganz gelesen
   * wird deshalb, wenn das Turnier neuer ist als beim Merken – und bei einem,
   * das noch läuft, nach TURNIER_VOLL_MS: das Sicherheitsnetz.
   *
   *   mini.admin.turniere   { <turnier>: { tStand, stand, vollMs, ms, eintraege } }
   */
  const TURNIERE_SPEICHER = "mini.admin.turniere";
  const TURNIERE_GEMERKT = 24;
  const TURNIER_VOLL_MS = 24 * 60 * 60 * 1000;
  function turniereGemerkt() {
    try {
      const roh = JSON.parse(localStorage.getItem(TURNIERE_SPEICHER) || "{}");
      return roh && typeof roh === "object" && !Array.isArray(roh) ? roh : {};
    } catch { return {}; }
  }
  function turnierMerken(t, eintraege, { stand = 0, vollMs = Date.now() } = {}) {
    const alle = turniereGemerkt();
    alle[t.id] = {
      tStand: Number(t.updatedAtMs) || 0,
      stand: Math.max(Number(stand) || 0, eintraege.reduce((m, e) => Math.max(m, Number(e.stempelMs) || 0), 0)),
      vollMs,
      ms: Date.now(),
      eintraege,
    };
    // Die zuletzt gebrauchten – mehr zeigt der Adminbereich kaum je.
    Object.keys(alle)
      .sort((x, y) => (Number(alle[y]?.ms) || 0) - (Number(alle[x]?.ms) || 0))
      .slice(TURNIERE_GEMERKT)
      .forEach((id) => { delete alle[id]; });
    try { localStorage.setItem(TURNIERE_SPEICHER, JSON.stringify(alle)); } catch { /* voll: dann nächstes Mal ganz */ }
  }
  async function turnierEintraegeSparsam(t) {
    const c = cloud();
    const g = c?.turnierGeaendert ? turniereGemerkt()[t.id] : null;
    const laeuft = (tn()?.lage?.(t) || "laeuft") !== "beendet";
    const alter = Date.now() - (Number(g?.vollMs) || 0);
    const gilt = g && Array.isArray(g.eintraege) && g.stand > 0
      && g.tStand === (Number(t.updatedAtMs) || 0)
      && !(laeuft && (alter < 0 || alter >= TURNIER_VOLL_MS));
    if (gilt) {
      try {
        const { liste, bis } = await c.turnierGeaendert(t.id, Math.max(1, g.stand - 2 * MINUTE));
        const nachId = new Map(g.eintraege.map((e) => [e.id || `${e.game}_${e.spieler}`, e]));
        liste.forEach((e) => nachId.set(e.id || `${e.game}_${e.spieler}`, e));
        const eintraege = [...nachId.values()];
        turnierMerken(t, eintraege, { stand: Math.max(g.stand, Number(bis) || 0), vollMs: g.vollMs });
        return eintraege;
      } catch (fehler) {
        console.warn("Nach dem Geänderten im Turnier liess sich nicht fragen", fehler);
      }
    }
    const eintraege = await c.turnierErgebnisse(t.id);
    if (Array.isArray(eintraege)) turnierMerken(t, eintraege);
    return eintraege;
  }
  /*
   * Jede Woche ein Turnier (turnier.js, wocheVon): Montag 0:00 bis Sonntag
   * 23:59, Schweizer Zeit, gewertet mit Wochenpunkten, unbegrenzt viele
   * Versuche, für alle dieselben Aufgaben. Es trägt die Kennung seiner Woche
   * (woche-2026-49) und ist «nur mit Link»: Die Startseite findet es über
   * die Kennung, und die Liste der öffentlichen Turniere, die jede Startseite
   * liest, wächst nicht Woche für Woche.
   *
   * Hier steht der Plan: die laufende Woche und die nächsten acht, darunter
   * die vergangenen mit ihrem Sieger. Fehlt eine der nächsten vier Wochen,
   * legt der Adminbereich sie beim Öffnen selbst an, mit einem Vorschlag
   * (wochenVorschlag) – so gibt es keine Woche ohne Wochencup, solange hier
   * alle paar Wochen jemand vorbeischaut.
   *
   * Die Spiele einer Woche lassen sich ändern, bis jemand darin gespielt hat:
   * Sonst hingen Einträge an Spielen, die nicht mehr dazugehören. Das
   * Bonusspiel lässt sich auch danach noch dazunehmen und verschieben –
   * wegnehmen, solange es noch niemand gespielt hat.
   *
   * Die Reihenfolge der Spiele («Reihenfolge», reihenListe) lässt sich
   * ändern, bis die Woche vorbei ist – auch wenn schon gespielt wurde: Es
   * bleiben dieselben Spiele, nur stehen sie anders. Das Bonusspiel kommt
   * immer zuletzt.
   */
  const WOCHEN_VORAUS = 8;     // so viele Wochen nach der laufenden im Plan
  const WOCHEN_SELBST = 4;     // so viele legt der Adminbereich selbst an
  const WOCHEN_ZURUECK = 8;    // so viele vergangene stehen darunter
  const WOCHEN_PAUSE = 4;      // so lange kommt ein Spiel nicht wieder
  const WOCHE_NEU_TAGE = 14;   // so lange ist ein Spiel neu (wie im Regal)
  const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

  // Das Turnier einer Woche, so wie setzeTurnier es braucht. vorher: das
  // Turnier, das es schon gibt – was dort sonst steht, bleibt.
  function wochenTurnier(w, spiele, { bonus = null, vorher = null } = {}) {
    const alle = [...spiele];
    if (bonus && !alle.includes(bonus.spiel)) alle.push(bonus.spiel);
    return {
      ...(vorher || {}),
      name: `Wochencup ${w.kurz}`,
      // Für die Vorschau eines Links (/woche in WhatsApp): die Spiele.
      beschreibung: `${spiele.map(titel).join(", ")}${bonus ? ` · Bonus: ${titel(bonus.spiel)}` : ""} – bis Sonntag 23:59.`,
      spiele: alle,
      startMs: w.startMs,
      endeMs: w.endeMs,
      versuche: 0,
      zaehlt: "bester",
      wertung: "punkte",
      aufgaben: "gleich",
      sichtbar: "link",
      verdeckt: false,
      aktiv: vorher ? vorher.aktiv !== false : true,
      woche: true,
      bonus: bonus || null,
      spitzeWartet: false,
      nurLive: false,
      zweiSpieler: [],
      viererreihe: false,
      erstelltMs: vorher?.erstelltMs || Date.now(),
    };
  }

  // Die Spiele einer Woche ohne ihr Bonusspiel.
  const wochenSpiele = (t) => (t?.spiele || []).filter((s) => s !== t?.bonus?.spiel);

  // Im Wochencup darf auch ein Spiel stehen, das im Bereich «Spiele» (noch)
  // nicht angehakt ist: In dieser Woche spielen es alle, unter «Alle Spiele» und
  // in der Hall of Fame fehlt es weiter. Beim Wählen steht das dabei.
  const NICHT_FREI = "nicht freigeschaltet";

  /*
   * Ein Vorschlag für eine Woche: anzahl Spiele, keines aus den Wochen
   * rundherum (gesperrt), ein neues dabei, wenn es eines gibt (SEIT in
   * mini-games.js), dann zuerst, was noch in keiner Woche war (dabei) – die
   * besten Tiers voran, und was noch keines hat, gleich nach Top. Erst danach
   * die, die schon einmal dran waren, und zuletzt Tier 4 und 5. Jeder Bereich
   * (Geschwindigkeit, Konzentration, …) kommt zuerst einmal, bevor einer
   * doppelt kommt. Innerhalb davon der Zufall: «Neu würfeln» gibt einen
   * anderen.
   * Vorgeschlagen wird nur, was fertig ist (Stand) – auch nicht als neues
   * Spiel, und ebenso wenig, was für die App noch nicht freigeschaltet ist
   * (offen). Von Hand («Spiele ändern», «Bonusspiel») lässt sich beides
   * wählen (NICHT_FREI).
   */
  const VORSCHLAG_TIERS = [8, 0, 1, 2, 3];
  function wochenVorschlag(anzahl, { offen, einteilung, staende = {}, gesperrt = new Set(), dabei = new Set() }) {
    const seit = mini()?.SEIT || {};
    const neu = (s) => Boolean(seit[s]) && Date.now() - new Date(`${seit[s]}T00:00:00`).getTime() < WOCHE_NEU_TAGE * TAG;
    const bereich = (s) => hs()?.spiel?.(s)?.bereich || "";
    const mische = (liste) => liste.map((s) => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
    const moeglich = offen.filter((s) => standVon(s, einteilung, staende) === "fertig");
    let frei = moeglich.filter((s) => !gesperrt.has(s));
    // Zu wenige Spiele übrig: dann dürfen auch die von neulich wieder.
    if (frei.length < anzahl) frei = [...moeglich];
    const wahl = [];
    const nimm = (s) => { if (s && !wahl.includes(s) && wahl.length < anzahl) wahl.push(s); };
    nimm(mische(frei.filter((s) => neu(s) && !dabei.has(s)))[0]);
    const stufe = (s) => tierStufe(s, einteilung);
    const toepfe = [
      ...VORSCHLAG_TIERS.map((n) => frei.filter((s) => stufe(s) === n && !dabei.has(s))),
      ...VORSCHLAG_TIERS.map((n) => frei.filter((s) => stufe(s) === n && dabei.has(s))),
      ...[4, 5].map((n) => frei.filter((s) => stufe(s) === n)),
    ];
    for (const topf of toepfe) {
      let pool = mische(topf.filter((s) => !wahl.includes(s)));
      while (pool.length && wahl.length < anzahl) {
        const fehlt = pool.find((s) => !wahl.some((w) => bereich(w) === bereich(s))) || pool[0];
        nimm(fehlt);
        pool = pool.filter((s) => s !== fehlt);
      }
    }
    return wahl;
  }

  function baueWochencup(stand, neuLaden) {
    const bereich = klappBlock("wochencup", "Wochencup", "adm-wochencup");
    const { inhalt } = bereich;
    const W = () => tn()?.woche;
    const meldung = el("p", "adm-meldung");
    const sage = (text, art = "") => {
      meldung.textContent = text;
      meldung.className = `adm-meldung ${art}`.trim();
    };

    // --- Die Vorgaben ------------------------------------------------------------
    const vorgaben = el("div", "adm-woche-vorgaben");
    const anzahlWahl = el("select", "adm-tier-wahl adm-woche-anzahl");
    for (let n = 1; n <= 10; n += 1) {
      const o = el("option", "", String(n));
      o.value = String(n);
      anzahlWahl.append(o);
    }
    const anzahlLabel = el("label", "adm-woche-feld");
    anzahlLabel.append(el("span", "", "Spiele im Vorschlag"), anzahlWahl);
    vorgaben.append(anzahlLabel, el("p", "adm-klein", "Montag 0:00 bis Sonntag 23:59 (Schweizer Zeit) · Wochenpunkte · Versuche unbegrenzt · für alle dieselben Aufgaben. Eine Woche darf auch weniger oder mehr Spiele haben; zuweisen geht hier und unter «Spiele». Nur eine ganz leere unter den nächsten vier Wochen wird hier mit einem Vorschlag angelegt."));
    let anzahl = 5;
    anzahlWahl.addEventListener("change", async () => {
      const neu = Number(anzahlWahl.value);
      sage("Wird gespeichert...");
      try {
        ({ anzahl } = await cloud().setzeWochencupVorgaben({ anzahl: neu }, [...stand.offen]));
        sage(`Ab jetzt hat ein Vorschlag ${zahlWort(anzahl, "Spiel", "Spiele")}. Was schon geplant ist, bleibt – «Neu würfeln» nimmt die neue Zahl.`, "ist-gut");
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
        anzahlWahl.value = String(anzahl);
      }
    });

    const liste = el("div", "adm-woche-liste");
    inhalt.append(vorgaben, meldung, liste);

    // --- Laden ------------------------------------------------------------------
    // Die Wochen rund um heute, je ihr Turnier (oder null) und – bei der
    // laufenden und den vergangenen – ihre Einträge.
    let wochen = [];
    async function laden() {
      const w = W();
      if (!w) { liste.replaceChildren(el("p", "adm-hinweis ist-fehler", "turnier.js fehlt – ohne die Wochen kein Wochencup.")); return; }
      liste.replaceChildren(el("p", "adm-hinweis", "Die Wochen werden geladen..."));
      const heute = w.von(Date.now());
      const mitte = heute.startMs + 3.5 * TAG;
      const plan = [];
      for (let k = -WOCHEN_ZURUECK; k <= WOCHEN_VORAUS; k += 1) plan.push({ k, w: w.von(mitte + k * 7 * TAG) });
      try {
        const [gelesen, vorgabe] = await Promise.all([
          Promise.all(plan.map(async (p) => {
            const t = await cloud().turnier(p.w.id);
            const eintraege = t && p.k <= 0 ? await turnierEintraegeSparsam(t) : [];
            return { ...p, t, eintraege };
          })),
          cloud().wochencupVorgaben(),
        ]);
        wochen = gelesen;
        anzahl = vorgabe.anzahl;
        anzahlWahl.value = String(anzahl);
      } catch (fehler) {
        liste.replaceChildren(el("p", "adm-hinweis ist-fehler", `Die Wochen sind nicht zu haben: ${fehlerText(fehler)}`));
        return;
      }
      await selbstAnlegen();
      zeichne();
    }

    // Die Spiele der Wochen rundherum: Sie kommen nicht gleich wieder.
    function gesperrtUm(k) {
      const raus = new Set();
      wochen.forEach((x) => {
        if (x.k !== k && Math.abs(x.k - k) <= WOCHEN_PAUSE && x.t) x.t.spiele.forEach((s) => raus.add(s));
      });
      return raus;
    }
    // Was schon in einer anderen Woche steht: aus allen Turnieren (cupVon) und
    // aus den Wochen hier, die eben erst angelegt wurden.
    function schonDabei(k) {
      const eigene = wochen.find((x) => x.k === k)?.w.id || "";
      const raus = new Set(cupVon(stand, { ohne: eigene }).keys());
      wochen.forEach((x) => { if (x.k !== k && x.t) x.t.spiele.forEach((s) => raus.add(s)); });
      return raus;
    }
    const vorschlagFuer = (k, zahl = anzahl) => wochenVorschlag(zahl, {
      offen: [...stand.offen], einteilung: stand.einteilung, staende: stand.staende, gesperrt: gesperrtUm(k), dabei: schonDabei(k),
    });

    // Eine Woche ist angelegt oder geändert: Auch der Bereich «Spiele» weiss
    // es gleich (cupVon), ohne neu zu lesen.
    function merkeWoche(t) {
      if (!t) return;
      stand.turniereBereit.then(() => {
        legeWoche(stand, t.id, t);
        stand.melde();
      });
    }
    // Und umgekehrt: Im Bereich «Spiele» zugewiesen (spieleAendern), zeigt es
    // die Karte der Woche gleich. Nur diese eine – in einer anderen wird
    // vielleicht gerade gewählt.
    stand.wocheZeigen = (id) => {
      const x = wochen.find((p) => p.w.id === id);
      if (!x) return;
      x.t = stand.turniere.find((t) => t.id === id) || null;
      if (offen.endsWith(id)) offen = "";
      liste.querySelector(`[data-woche="${CSS.escape(id)}"]`)?.replaceWith(wochenKarte(x, Date.now()));
    };

    // Was fehlt, anlegen: die laufende Woche und die nächsten drei.
    async function selbstAnlegen() {
      const fehlen = wochen.filter((x) => x.k >= 0 && x.k < WOCHEN_SELBST && !x.t);
      if (!fehlen.length || !stand.offen.size) return;
      // Welche Spiele schon dran waren, steht in den Turnieren.
      await stand.turniereBereit;
      const neu = [];
      for (const x of fehlen) {
        const spiele = vorschlagFuer(x.k);
        if (!spiele.length) continue;
        try {
          x.t = await cloud().setzeTurnier(x.w.id, wochenTurnier(x.w, spiele));
          merkeWoche(x.t);
          neu.push(x.w.kurz);
        } catch (fehler) {
          sage(`${x.w.kurz} liess sich nicht anlegen: ${fehlerText(fehler)}`, "ist-fehler");
          return;
        }
      }
      if (neu.length) sage(`${neu.join(", ")} ${neu.length === 1 ? "ist" : "sind"} mit einem Vorschlag angelegt – ändern geht, bis jemand spielt.`, "ist-gut");
    }

    async function speichere(x, daten, satz) {
      sage("Wird gespeichert...");
      try {
        x.t = await cloud().setzeTurnier(x.w.id, daten);
        merkeWoche(x.t);
        sage(satz, "ist-gut");
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
      }
      offen = "";
      zeichne();
    }

    // --- Zeichnen -----------------------------------------------------------------
    let offen = "";   // die Woche, deren Spiele gerade geändert werden
    function zeichne() {
      liste.innerHTML = "";
      const jetzt = Date.now();
      const laufend = wochen.find((x) => x.k === 0);
      const wertung = laufend?.t ? tn().gesamtwertung(laufend.t, laufend.eintraege) : null;
      bereich.zahl.textContent = laufend?.t
        ? `${laufend.w.kurz} läuft · ${zahlWort(wertung?.personen.length || 0, "Spieler", "Spieler")}`
        : "diese Woche keiner";
      const kommend = wochen.filter((x) => x.k >= 0);
      const vorbei = wochen.filter((x) => x.k < 0 && x.t).reverse();
      liste.append(el("h3", "adm-woche-gruppe", "Plan"));
      kommend.forEach((x) => liste.append(wochenKarte(x, jetzt)));
      if (vorbei.length) {
        liste.append(el("h3", "adm-woche-gruppe", "Frühere Wochen"));
        vorbei.forEach((x) => liste.append(wochenKarte(x, jetzt)));
      }
    }

    function bildchen(spiel, { bonus = false } = {}) {
      const b = el("span", `adm-woche-spiel${bonus ? " ist-bonus" : ""}`);
      const img = el("img");
      img.alt = "";
      img.loading = "lazy";
      img.src = mini()?.bildPfad?.(spiel, "klein") || "";
      b.append(img, el("span", "adm-woche-spiel-name", bonus ? `Bonus · ${titel(spiel)}` : titel(spiel)));
      b.title = titel(spiel);
      return b;
    }

    function wochenKarte(x, jetzt) {
      const { w, t, k } = x;
      const lage = t ? tn().lage(t, jetzt) : "fehlt";
      const karte = el("section", `adm-woche ist-${lage}`);
      karte.dataset.woche = w.id;
      const kopf = el("div", "adm-woche-kopf");
      kopf.append(el("strong", "adm-woche-name", `${w.kurz} · ${w.tage}`));
      const marke = (text, art = "") => kopf.append(el("span", `adm-marke ${art}`.trim(), text));
      if (!t) marke("nicht geplant", "ist-warnung");
      else if (lage === "laeuft") marke(`läuft · ${tn().statusText(t, jetzt).replace(/^läuft /, "")}`, "ist-laeuft");
      else if (lage === "angehalten") marke("ausgesetzt");
      else if (lage === "geplant") marke(k === 1 ? "nächste Woche" : "geplant");
      else marke("vorbei");
      karte.append(kopf);
      if (!t) {
        const zeile = el("div", "adm-kopf-aktionen adm-woche-aktionen");
        zeile.append(knopf("Jetzt planen", "adm-knopf-voll adm-knopf-klein", () => {
          const spiele = vorschlagFuer(k);
          speichere(x, wochenTurnier(w, spiele), `${w.kurz} ist geplant.`);
        }));
        karte.append(el("p", "adm-klein", `Noch ohne Spiele. «Jetzt planen» schlägt ${anzahl} vor; einzelne weist du unter «Spiele» zu.`), zeile);
        return karte;
      }
      const spiele = el("div", "adm-woche-spiele");
      wochenSpiele(t).forEach((s) => spiele.append(bildchen(s)));
      const bonus = W().bonus(t);
      if (bonus) spiele.append(bildchen(bonus.spiel, { bonus: true }));
      karte.append(spiele);
      if (bonus) karte.append(el("p", "adm-klein", `Bonusspiel ab ${W().zuerichKurz(bonus.abMs)}`));

      // Wer vorne liegt (laufend) oder gewonnen hat (vorbei).
      if (k <= 0 && x.eintraege?.length) {
        const { personen } = tn().gesamtwertung(t, x.eintraege);
        const vorne = personen.filter((p) => p.platz === 1);
        if (vorne.length) {
          karte.append(el("p", "adm-woche-sieger", `${lage === "beendet" ? "👑 Gewonnen" : "Vorne"}: ${vorne.map((p) => p.name).join(", ")} · ${vorne[0].wertText} Punkte · ${zahlWort(personen.length, "Spieler", "Spieler")}`));
        }
      } else if (k <= 0 && lage === "beendet") {
        karte.append(el("p", "adm-klein", "Niemand hat gespielt."));
      }

      const gesperrt = k < 0 || lage === "beendet" || (k === 0 && (x.eintraege || []).length > 0);
      const aktionen = el("div", "adm-kopf-aktionen adm-woche-aktionen");
      aktionen.append(knopfLink("Öffnen", "adm-knopf-hell adm-knopf-klein", tn().seitenLink(w.id)));
      if (lage !== "beendet") {
        if (!gesperrt) {
          aktionen.append(knopf("Spiele ändern", "adm-knopf-hell adm-knopf-klein", () => { offen = offen === w.id ? "" : w.id; zeichne(); }));
          aktionen.append(knopf("Neu würfeln", "adm-knopf-hell adm-knopf-klein", () => {
            const neu = vorschlagFuer(k);
            speichere(x, wochenTurnier(w, neu, { bonus, vorher: t }), `${w.kurz}: neu gewürfelt.`);
          }));
        }
        if (wochenSpiele(t).length > 1) {
          aktionen.append(knopf("Reihenfolge", "adm-knopf-hell adm-knopf-klein adm-woche-reihe-knopf", () => { offen = offen === `reihe:${w.id}` ? "" : `reihe:${w.id}`; zeichne(); }));
        }
        aktionen.append(knopf(bonus ? "Bonus ändern" : "Bonusspiel", "adm-knopf-hell adm-knopf-klein", () => { offen = offen === `bonus:${w.id}` ? "" : `bonus:${w.id}`; zeichne(); }));
        aktionen.append(knopf(t.aktiv ? "Aussetzen" : "Wieder aufnehmen", "adm-knopf-still adm-knopf-klein", () => {
          speichere(x, { ...t, aktiv: !t.aktiv }, t.aktiv ? `${w.kurz} ist ausgesetzt – die Startseite zeigt dann alle Spiele wie früher.` : `${w.kurz} läuft wieder.`);
        }));
      }
      karte.append(aktionen);
      if (gesperrt && k === 0 && lage !== "beendet") karte.append(el("p", "adm-klein", "Die Spiele bleiben, wie sie sind: Es wurde schon gespielt. Die Reihenfolge und das Bonusspiel gehen noch."));
      if (offen === w.id) karte.append(spielEditor(x));
      if (offen === `bonus:${w.id}`) karte.append(bonusEditor(x));
      if (offen === `reihe:${w.id}`) karte.append(reihenEditor(x));
      return karte;
    }

    // Die Reihenfolge der Spiele einer Woche – so stehen sie auf der
    // Startseite und auf /woche. Geht auch, wenn schon gespielt wurde.
    function reihenEditor(x) {
      const { w, t } = x;
      const box = el("div", "adm-woche-editor");
      const bonus = W().bonus(t);
      box.append(el("p", "adm-klein", `So stehen die Spiele auf der Startseite und auf /woche. Am Griff ⠿ ziehen oder mit ↑ ↓ verschieben.${bonus ? ` Das Bonusspiel (${titel(bonus.spiel)}) kommt immer zuletzt.` : ""}`));
      const reihe = reihenListe(wochenSpiele(t));
      box.append(reihe.knoten);
      const knoepfe = el("div", "adm-kopf-aktionen");
      knoepfe.append(
        knopf("Speichern", "adm-knopf-voll", () => {
          speichere(x, wochenTurnier(w, reihe.liste(), { bonus, vorher: t }), `${w.kurz}: Reihenfolge gespeichert – ${reihe.liste().map(titel).join(", ")}.`);
        }),
        knopf("Abbrechen", "adm-knopf-still", () => { offen = ""; zeichne(); }),
      );
      box.append(knoepfe);
      return box;
    }

    // Die Spiele einer Woche wählen – nach Tier, wie im Turnierformular. Alle,
    // auch die noch nicht freigeschalteten (NICHT_FREI) und die, an denen noch
    // etwas zu tun ist (standHinweis): Das steht dabei.
    function spielEditor(x) {
      const { w, t } = x;
      const box = el("div", "adm-woche-editor");
      const gewaehlt = new Set(wochenSpiele(t));
      const zahl = el("p", "adm-klein");
      const zaehle = () => { zahl.textContent = `${gewaehlt.size} gewählt. Wie viele es sind, ist frei – mindestens eines.`; };
      nachTier(stand.einteilung).forEach((ids, n) => {
        if (!ids.length) return;
        box.append(tierTitel(n, ids.length));
        const gitter = el("div", "adm-auswahl");
        ids.forEach((id) => {
          const { zeile } = wahlZeile(id, gewaehlt.has(id), (an) => {
            if (an) gewaehlt.add(id);
            else gewaehlt.delete(id);
            zaehle();
          }, { unter: [stand.offen.has(id) ? "" : NICHT_FREI, standHinweis(id, stand.einteilung, stand.staende)].filter(Boolean).join(" · ") });
          gitter.append(zeile);
        });
        box.append(gitter);
      });
      zaehle();
      const knoepfe = el("div", "adm-kopf-aktionen");
      knoepfe.append(
        knopf("Speichern", "adm-knopf-voll", () => {
          if (!gewaehlt.size) { sage("Mindestens ein Spiel – sonst gibt es nichts zu spielen.", "ist-fehler"); return; }
          // Die eingestellte Reihenfolge bleibt; was neu dazukommt, steht
          // dahinter (in der Reihenfolge des Regals).
          const bisher = wochenSpiele(t).filter((id) => gewaehlt.has(id));
          const spiele = [...bisher, ...(mini()?.SPIELE || []).map((s) => s.id).filter((id) => gewaehlt.has(id) && !bisher.includes(id))];
          speichere(x, wochenTurnier(w, spiele, { bonus: W().bonus(t), vorher: t }), `${w.kurz}: ${zahlWort(spiele.length, "Spiel", "Spiele")} gespeichert.`);
        }),
        knopf("Abbrechen", "adm-knopf-still", () => { offen = ""; zeichne(); }),
      );
      box.prepend(zahl);
      box.append(knoepfe);
      return box;
    }

    // Das Bonusspiel: ein Spiel mehr, das erst später aufgeht – von selbst
    // am Freitag um 18 Uhr.
    function bonusEditor(x) {
      const { w, t } = x;
      const W2 = W();
      const jetzt = W2.bonus(t);
      const box = el("div", "adm-woche-editor");
      box.append(el("p", "adm-klein", "Ein Spiel mehr für das Wochenende – es zählt wie jedes Spiel der Woche (bis 100 Punkte) und ist erst ab dem gewählten Zeitpunkt offen."));
      const spielWahl = el("select", "adm-tier-wahl");
      const leer = el("option", "", "– Spiel wählen –");
      leer.value = "";
      spielWahl.append(leer);
      const normal = new Set(wochenSpiele(t));
      (mini()?.SPIELE || []).map((s) => s.id).filter((id) => !normal.has(id))
        .sort((a, b) => titel(a).localeCompare(titel(b), "de"))
        .forEach((id) => {
          const o = el("option", "", stand.offen.has(id) ? titel(id) : `${titel(id)} (${NICHT_FREI})`);
          o.value = id;
          spielWahl.append(o);
        });
      spielWahl.value = jetzt?.spiel || "";
      // Wann: Tag der Woche und Uhrzeit, nach Schweizer Zeit.
      const tagWahl = el("select", "adm-tier-wahl");
      WOCHENTAGE.forEach((name, i) => {
        const o = el("option", "", name);
        o.value = String(i);
        tagWahl.append(o);
      });
      const zeit = el("input", "adm-feld adm-woche-zeit");
      zeit.type = "time";
      // Der Tag und die Uhrzeit von ab, in Zürich: die Minuten seit Mitternacht
      // jenes Tages (an den Tagen der Umstellung stimmt das ebenso).
      const ab = jetzt?.abMs || w.bonusMs;
      const tagVon = Math.max(0, Math.min(6, Math.floor((ab - w.startMs + STUNDE) / TAG)));
      tagWahl.value = String(tagVon);
      const minuten = Math.round((ab - W2.zuerich(...zuerichDatum(w.startMs + tagVon * TAG + 12 * STUNDE))) / MINUTE);
      zeit.value = `${String(Math.floor(minuten / 60)).padStart(2, "0")}:${String(minuten % 60).padStart(2, "0")}`;
      const zeile = el("div", "adm-woche-bonus");
      const feldMit = (wort, knoten) => {
        const l = el("label", "adm-woche-feld");
        l.append(el("span", "", wort), knoten);
        return l;
      };
      zeile.append(feldMit("Spiel", spielWahl), feldMit("Ab", tagWahl), feldMit("Uhrzeit", zeit));
      box.append(zeile);
      const bonusGespielt = Boolean(jetzt && (x.eintraege || []).some((e) => e.game === jetzt.spiel));
      const knoepfe = el("div", "adm-kopf-aktionen");
      knoepfe.append(knopf("Speichern", "adm-knopf-voll", () => {
        const spiel = spielWahl.value;
        if (!spiel) { sage("Welches Spiel? Ohne Spiel kein Bonus.", "ist-fehler"); return; }
        if (bonusGespielt && spiel !== jetzt.spiel) { sage("Das Bonusspiel wurde schon gespielt – es bleibt dasselbe, nur die Zeit lässt sich ändern.", "ist-fehler"); return; }
        const [hh, mm] = String(zeit.value || "18:00").split(":").map(Number);
        const tag = Number(tagWahl.value);
        const datum = zuerichDatum(w.startMs + tag * TAG + 12 * STUNDE);
        const abMs = W2.zuerich(datum[0], datum[1], datum[2], hh || 0, mm || 0);
        if (abMs < w.startMs || abMs >= w.endeMs) { sage("Der Bonus muss innerhalb der Woche beginnen.", "ist-fehler"); return; }
        speichere(x, wochenTurnier(w, wochenSpiele(t), { bonus: { spiel, abMs }, vorher: t }), `${w.kurz}: Bonusspiel ${titel(spiel)} ab ${W2.zuerichKurz(abMs)}.`);
      }));
      if (jetzt && !bonusGespielt) {
        knoepfe.append(knopf("Bonus wegnehmen", "adm-knopf-still", () => speichere(x, wochenTurnier(w, wochenSpiele(t), { bonus: null, vorher: { ...t, bonus: null } }), `${w.kurz}: ohne Bonusspiel.`)));
      }
      knoepfe.append(knopf("Abbrechen", "adm-knopf-still", () => { offen = ""; zeichne(); }));
      box.append(knoepfe);
      return box;
    }

    // Jahr, Monat, Tag in Zürich zu einem Zeitpunkt (für zuerich()).
    function zuerichDatum(ms) {
      const teile = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(ms));
      const wert = (typ) => Number(teile.find((p) => p.type === typ)?.value);
      return [wert("year"), wert("month"), wert("day")];
    }

    laden();
    return bereich;
  }

  let turnierSpeicher = null;          // { turniere: [t], staende: Map(id → { eintraege, abende, stand }) }

  function baueTurniere(stand, neuLaden) {
    const bereich = klappBlock("turniere", "Turniere", "adm-turniere");
    const { block, inhalt } = bereich;
    const neuKnopf = knopf("Neues Turnier", "adm-knopf-voll", () => oeffne(null));
    // Daneben einen Multiplayer: alle spielen zur selben Zeit, angelegt und
    // geleitet auf /live (live.js) – die Anmeldung hier gilt dort auch.
    const neuerMultiplayer = knopfLink("Neuer Multiplayer", "adm-knopf-voll", "/live?neu");
    const neuKnoepfe = el("div", "adm-kopf-aktionen adm-werkzeug");
    neuKnoepfe.append(neuKnopf, neuerMultiplayer);
    inhalt.append(neuKnoepfe);
    inhalt.append(meineMultiplayer());

    const formWirt = el("div", "adm-turnier-formwirt");
    const meldung = el("p", "adm-meldung");
    const liste = el("div", "adm-turnier-liste");
    inhalt.append(formWirt, meldung, liste);

    const sage = (text, art = "") => {
      meldung.textContent = text;
      meldung.className = `adm-meldung ${art}`.trim();
    };

    /*
     * Ein offenes Formular steht allein da (.ist-formular): kein Streifen,
     * keine Liste der Turniere, keine Spieler darunter – nur das Turnier, das
     * gerade entsteht. Wer abbricht, steht wieder dort, wo er war; wer
     * speichert, bei der Liste mit der Meldung und dem Link.
     *
     * Und weil es aussieht wie eine eigene Seite, schliesst es auch der
     * Zurück-Knopf des Browsers (oder die Wischgeste am Handy), statt den
     * Adminbereich ganz zu verlassen.
     */
    let vorherY = 0;
    function schliesse({ gespeichert = false } = {}) {
      if (formularZu === schliesse) formularZu = null;
      formWirt.innerHTML = "";
      neuKnoepfe.hidden = false;
      wirt.classList.remove("ist-formular");
      if (history.state?.admFormular) history.back();
      if (gespeichert) block.scrollIntoView?.({ block: "start" });
      else window.scrollTo(0, vorherY);
    }

    function oeffne(vorlage) {
      formWirt.innerHTML = "";
      neuKnoepfe.hidden = true;
      sage("");
      formWirt.append(turnierFormular(vorlage, {
        offen: [...stand.offen],
        einteilung: stand.einteilung,
        staende: stand.staende,
        abbrechen: () => schliesse(),
        sichern: async (daten, neueId) => {
          const id = vorlage?.id || neueId || neueTurnierId(daten.name);
          await cloud().setzeTurnier(id, daten);
          gewaehlt = id;
          schliesse({ gespeichert: true });
          const adresse = turnierAdresse(id);
          sage(vorlage ? `«${daten.name}» ist gespeichert.` : `«${daten.name}» ist angelegt. Der Link: ${adresse}`, "ist-gut");
          await laden();
        },
      }));
      if (!wirt.classList.contains("ist-formular")) vorherY = window.scrollY;
      wirt.classList.add("ist-formular");
      if (!history.state?.admFormular) history.pushState({ admFormular: true }, "");
      formularZu = schliesse;
      window.scrollTo(0, 0);
    }

    // Nach einer Aktion: nachführen, was sie geändert hat – statt alles neu
    // zu lesen (turnierSpeicher). Was danach fehlt, holt laden() nach.
    async function speichere(t) {
      sage("Wird gespeichert...");
      try {
        const neu = await cloud().setzeTurnier(t.id, t);
        if (turnierSpeicher && neu) {
          const i = turnierSpeicher.turniere.findIndex((x) => x.id === neu.id);
          if (i >= 0) turnierSpeicher.turniere[i] = neu;
          else turnierSpeicher.turniere.push(neu);
          if (i < 0) turnierSpeicher.staende.set(neu.id, { eintraege: [], abende: [], stand: 0 });
        }
        sage(`«${t.name}» ist gespeichert.`, "ist-gut");
      } catch (fehler) {
        sage(fehlerText(fehler), "ist-fehler");
      }
      await laden();
    }

    async function loesche(t) {
      sage("Wird gelöscht...");
      try {
        await cloud().loescheTurnier(t.id);
        if (turnierSpeicher) {
          turnierSpeicher.turniere = turnierSpeicher.turniere.filter((x) => x.id !== t.id);
          turnierSpeicher.staende.delete(t.id);
        }
        sage(`«${t.name}» ist gelöscht.`, "ist-gut");
      } catch (fehler) {
        sage(`Das ging nicht: ${fehlerText(fehler)}`, "ist-fehler");
      }
      await laden();
    }

    // Einträge eines Turniers sind weg: hier auch. Das Turnier bekommt dabei
    // eine neue Uhr (cloud.js, loescheTurnierEintraege) – hier nachgeführt.
    function ohneEintraege(t, ids) {
      const s = turnierSpeicher?.staende.get(t.id);
      if (s && Array.isArray(s.eintraege)) s.eintraege = s.eintraege.filter((e) => !ids.includes(e.id));
    }

    async function leere(t, spiel, ids) {
      sage("Wird geleert...");
      try {
        await cloud().loescheTurnierEintraege(t.id, ids);
        ohneEintraege(t, ids);
        sage(`Die Bestenliste von ${titel(spiel)} in «${t.name}» ist leer.`, "ist-gut");
      } catch (fehler) {
        sage(`Das ging nicht: ${fehlerText(fehler)}`, "ist-fehler");
      }
      await laden();
    }

    // Für die Auswertung eines Spielers (loeschWahl): seine Einträge in einem
    // Turnier entfernen wie «Entfernen» hier – ohne Meldung und ohne neu zu
    // lesen, das tut danach neuLaden.
    stand.entferneAusTurnier = async (t, ids) => {
      await cloud().loescheTurnierEintraege(t.id, ids);
      ohneEintraege(t, ids);
    };

    async function entferne(t, name, ids) {
      sage("Wird entfernt...");
      try {
        await cloud().loescheTurnierEintraege(t.id, ids);
        ohneEintraege(t, ids);
        sage(`«${name}» ist aus «${t.name}» entfernt.`, "ist-gut");
      } catch (fehler) {
        sage(`Das ging nicht: ${fehlerText(fehler)}`, "ist-fehler");
      }
      await laden();
    }

    // Welches Turnier aufgeklappt ist. Es bleibt aufgeklappt, wenn die Liste
    // nach einer Änderung neu gelesen wird – wer es eben angehalten hat, will
    // sehen, dass es jetzt angehalten ist.
    let gewaehlt = null;
    let geladen = [];
    function waehle(id) {
      gewaehlt = id;
      zeichne();
      // Ein Turnier, das vorbei ist: seine Einträge erst jetzt.
      const t = turnierSpeicher?.turniere.find((x) => x.id === id);
      if (t && !turnierSpeicher.staende.has(id)) {
        standLaden(t).then(() => {
          geladen = staendeJetzt();
          stand.turnierStaende = geladen;
          zeichne();
        });
      }
    }

    // Die Einträge und Multiplayer eines Turniers lesen, in den Speicher.
    function standLaden(t) {
      return Promise.all([
        turnierEintraegeSparsam(t),
        Promise.resolve(cloud().turnierLive?.(t.id)).catch(() => []),
      ]).then(([eintraege, abende]) => {
        turnierSpeicher?.staende.set(t.id, { eintraege, abende: abende || [], stand: eintraege.reduce((m, e) => Math.max(m, Number(e.stempelMs) || 0), 0) });
      }, () => {
        turnierSpeicher?.staende.set(t.id, { eintraege: null, abende: [], stand: 0 });
      });
    }

    // Was ein laufendes Turnier seit dem letzten Lesen dazubekam – ein
    // Dokument, wenn nichts. Geht das nicht, eben ganz.
    async function standNachfuehren(t) {
      const s = turnierSpeicher?.staende.get(t.id);
      if (!s || !Array.isArray(s.eintraege) || !(s.stand > 0) || !cloud()?.turnierGeaendert) { await standLaden(t); return; }
      try {
        const { liste, bis } = await cloud().turnierGeaendert(t.id, Math.max(1, s.stand - 2 * MINUTE));
        const nach = new Map(s.eintraege.map((e) => [e.id, e]));
        liste.forEach((e) => nach.set(e.id, e));
        s.eintraege = [...nach.values()];
        s.stand = Math.max(s.stand, bis);
      } catch {
        await standLaden(t);
      }
    }

    // Die Liste für zeichne(): je Turnier, was der Speicher hat. Ein Turnier,
    // dessen Einträge noch nicht gelesen sind, hat eintraege undefined.
    function staendeJetzt() {
      return (turnierSpeicher?.turniere || []).map((t) => {
        const s = turnierSpeicher.staende.get(t.id);
        return { t, eintraege: s ? s.eintraege : undefined, abende: s?.abende || [] };
      });
    }

    // Für die Auswertung eines Spielers: alle Turniere mit ihren Einträgen.
    stand.alleTurnierStaende = async () => {
      await stand.turniereBereit;
      const fehlen = (turnierSpeicher?.turniere || []).filter((t) => !turnierSpeicher.staende.has(t.id));
      if (fehlen.length) {
        await Promise.all(fehlen.map(standLaden));
        geladen = staendeJetzt();
        stand.turnierStaende = geladen;
      }
      return stand.turnierStaende;
    };

    // Für den Filter «Im Turnier» und den der Aktivität: ein Turnier mit
    // seinen Einträgen – die eines Turniers, das vorbei ist, erst jetzt
    // gelesen. Ging es beim letzten Mal schief, noch einmal.
    stand.turnierStand = async (id) => {
      await stand.turniereBereit;
      const t = turnierSpeicher?.turniere.find((x) => x.id === id);
      if (!t) return null;
      if (!Array.isArray(turnierSpeicher.staende.get(id)?.eintraege)) {
        await standLaden(t);
        geladen = staendeJetzt();
        stand.turnierStaende = geladen;
        zeichne();
      }
      return geladen.find((s) => s.t.id === id) || null;
    };

    // Laufende zuerst, dann geplante, angehaltene und zuletzt die vorbei sind –
    // die neuesten davon oben.
    function zeichne() {
      liste.innerHTML = "";
      const jetzt = Date.now();
      const lage = (t) => tn()?.lage?.(t, jetzt) || "laeuft";
      // Die Wochen des Wochencups stehen in ihrem eigenen Bereich.
      const keineWoche = ({ t }) => !tn()?.woche?.ist?.(t);
      GRUPPEN.forEach(([art, ueberschrift]) => {
        const darin = geladen.filter(keineWoche).filter(({ t }) => lage(t) === art)
          .sort((a, b) => (art === "beendet" ? b.t.endeMs - a.t.endeMs : a.t.startMs - b.t.startMs));
        if (!darin.length && art !== "laeuft") return;
        const gruppe = el("section", `adm-turnier-gruppe ist-${art}`);
        gruppe.append(el("h3", "adm-turnier-gruppe-titel", darin.length ? `${ueberschrift} (${darin.length})` : ueberschrift));
        if (!darin.length) gruppe.append(el("p", "adm-hinweis", "Gerade läuft kein Turnier."));
        darin.forEach((s) => gruppe.append(turnierZeile(s.t, s.eintraege, {
          offen: s.t.id === gewaehlt, waehle, bearbeiten: oeffne, speichere, loesche, entferne, leere, abende: s.abende,
          // Ein Tipp auf einen Namen im Stand: was er in diesem Turnier
          // gespielt hat, Runde für Runde.
          zeigeSpieler: (name) => zeigeTurnierSpieler(stand, s, name, neuLaden),
        })));
        liste.append(gruppe);
      });
    }

    // Die Liste der Turniere selbst wird jedes Mal gelesen – ein Dokument je
    // Turnier, und so steht ein neues oder geändertes gleich da. Die Einträge
    // je Turnier: für die Zahl der Spieler, wer vorne liegt und den ganzen
    // Stand des aufgeklappten; dazu die Live-Abende, die zum Turnier gehören:
    // Sie zählen in der Gesamtwertung mit. Von den Turnieren, die vorbei
    // sind, erst beim Aufklappen (waehle); von den laufenden, die schon
    // gelesen sind, nur, was sich geändert hat.
    async function laden() {
      const lageVon = (t) => tn()?.lage?.(t) || "laeuft";
      if (!turnierSpeicher) {
        liste.innerHTML = "";
        liste.append(el("p", "adm-hinweis", "Die Turniere werden geladen..."));
      }
      let turniere = [];
      try {
        turniere = await cloud().alleTurniere();
      } catch (fehler) {
        if (!turnierSpeicher) {
          liste.innerHTML = "";
          liste.append(el("p", "adm-hinweis ist-fehler", `Die Turniere sind nicht zu haben: ${fehlerText(fehler)}`));
          geladenMelden([]);
          return;
        }
        turniere = turnierSpeicher.turniere;
      }
      if (!turnierSpeicher) turnierSpeicher = { turniere, staende: new Map() };
      turnierSpeicher.turniere = turniere;
      const { staende } = turnierSpeicher;
      await Promise.all(turniere.map((t) => {
        // Die geplanten Wochen des Wochencups haben noch keine Einträge.
        if (tn()?.woche?.ist?.(t) && lageVon(t) === "geplant") return null;
        if (staende.has(t.id)) return lageVon(t) === "laeuft" ? standNachfuehren(t) : null;
        return lageVon(t) !== "beendet" || t.id === gewaehlt ? standLaden(t) : null;
      }));
      // Dieselben Stände braucht die Auswertung eines Spielers: für seine
      // Plätze in den Turnieren und um jeder Runde ihr Turnier zu geben
      // (alleTurnierStaende liest die fehlenden nach).
      geladen = staendeJetzt();
      stand.turnierStaende = geladen;
      zeichne();
      geladenMelden(turnierSpeicher.turniere);
    }

    // Die Turniere gehen auch an die anderen Bereiche: für die Kachel oben
    // und den Filter "Im Turnier".
    function geladenMelden(turniere) {
      const ohneWochen = turniere.filter((t) => !tn()?.woche?.ist?.(t));
      const laufend = ohneWochen.filter((t) => (tn()?.lage?.(t) || "laeuft") === "laeuft").length;
      bereich.zahl.textContent = `${zahlWort(ohneWochen.length, "Turnier", "Turniere")}${laufend ? ` · ${laufend} ${laufend === 1 ? "läuft" : "laufen"}` : ""}`;
      stand.turniere = turniere;
      stand.turniereGeladen = true;
      stand.turniereDa();
      stand.melde();
    }

    laden();
    return bereich;
  }

  // ---------------------------------------------------------------------------
  // Die Aktivität oben
  // ---------------------------------------------------------------------------
  /*
   * Was man im Adminbereich am häufigsten wissen will: Wer hat vor kurzem
   * gespielt, welche Runden, wie lange – und ist dabei ein Rekord gefallen?
   * Bis Dezember 2026 standen hier fünf Kacheln mit Summen über alle Zeit
   * (Turniere, offene Spiele, Spieler, Einträge, Runden). Ihre Zahlen stehen
   * weiter in den Köpfen der Bereiche darunter und als leise Zeile hier.
   *
   * Gerechnet wird aus dem Rundenprotokoll (miniRunden), unabhängig vom
   * Filter der Bereiche darunter. Was zählt, sagen zwei Dinge, und beide
   * gelten für alles, was hier steht:
   *
   *   Filter         woher die Runden kamen (aktivSicht.quelle): alles, nur
   *                  die App, der Wochencup (alle Wochen oder eine), andere
   *                  Turniere (alle oder eines), Multiplayer. Mit einem
   *                  einzelnen Turnier zeigen die Balken seine Tage
   *   Zeitraum       die Balken der Spielzeit (aktivSicht.art): 14 Tage, 12
   *                  Wochen oder die letzten Monate – und davon die gewählten
   *                  (aktivSicht.wahl; leer: alle). Gewählt wird mit einem
   *                  Tipp auf einen Balken, mit Ctrl/⌘ (oder «Mehrere …»)
   *                  mehrere, mit Shift von–bis, oder über die Schalter im
   *                  Filter («Heute», «7 Tage»)
   *
   * Daraus:
   *
   *   Zahlen         Spieler, Runden, Spielzeit – und wer
   *   Spielzeit      je Tag, je Woche oder je Monat ein Balken
   *   Zuletzt        je Name ein Bereich, zusammengezählt: Runden,
   *                  Spielzeit, an welchen Tagen, welche Spiele –
   *                  aufgeklappt jede Runde für sich, nach Tagen. Zuerst,
   *                  wer zuletzt spielte, oder nach Runden oder Spielzeit
   *                  (ansicht.leute)
   *   Effizienz      wer mit wenig Aufwand viel holt: eine Zahl je Name, die
   *                  besten auf der Kachel, alle im Fenster (aktivEffizienz).
   *                  Gibt es nur hier – kein Spieler sieht sie
   *   Rekorde        Runden, die einen Rekord oder einen Bestwert brachten –
   *                  ein Schalter zeigt das eine oder das andere, zuerst
   *                  die Rekorde
   *   Neu dabei      wer in dieser Zeit zum ersten Mal gespielt hat
   *   Meistgespielt  die Spiele nach Runden
   *
   * (Bis zum 31. Dezember 2026 standen oben zwei Kacheln, «Heute» und
   * «Letzte 7 Tage», Balken gab es nur je Tag, und ein gewählter Tag galt nur
   * für «Zuletzt gespielt» und «Meistgespielt».)
   *
   * Vom Filter nicht berührt ist, was jetzt ist: «Jetzt live» – wer gerade
   * was spielt, mit seinen Punkten, nicht aus dem Protokoll, sondern live
   * (aktivLive) – und die Datenbank heute.
   *
   * Ein Name zählt auf allen Geräten zusammen. Eine Sitzung sind seine
   * Runden, zwischen denen höchstens AKTIV_PAUSE_MS liegt – sie sagt, seit
   * wann jemand spielt, der gerade dran ist. Ein Bestwert ist die erste Runde
   * in den Balken, die den heutigen Bestwert eines Namens in einem Spiel
   * erreichte – nicht seine allererste Runde dort, die ist immer einer. Ein
   * Rekord ist ein Bestwert, der heute vorne steht. Mit einem einzelnen
   * Turnier im Filter gilt beides nur darin: wer dort vorne liegt, und das
   * Beste jedes Namens dort.
   */
  const AKTIV_TAGE = 14;
  // Was ein Balken ist, und die Wörter dazu. anzahl: so viele Balken;
  // mindestens: so viele bleiben stehen, auch wenn es am Anfang noch keine
  // Runden gab; letzte: der Schalter «7 Tage» im Filter.
  const AKTIV_ARTEN = {
    tage: {
      anzahl: AKTIV_TAGE, letzte: 7, wort: "Tage", je: "Tag", dativ: "Tagen", alle: "Alle Tage", mehrere: "Mehrere Tage",
      jetzt: "Heute", davor: "Gestern", diesem: "An diesem Tag", diesen: "An diesen Tagen", an: "an", einer: "ein Tag",
    },
    wochen: {
      anzahl: 12, letzte: 4, wort: "Wochen", je: "Woche", dativ: "Wochen", alle: "Alle Wochen", mehrere: "Mehrere Wochen",
      jetzt: "Diese Woche", davor: "Letzte Woche", diesem: "In dieser Woche", diesen: "In diesen Wochen", an: "in", einer: "eine Woche",
    },
    monate: {
      anzahl: 12, mindestens: 6, letzte: 3, wort: "Monate", je: "Monat", dativ: "Monaten", alle: "Alle Monate", mehrere: "Mehrere Monate",
      jetzt: "Dieser Monat", davor: "Letzter Monat", diesem: "In diesem Monat", diesen: "In diesen Monaten", an: "in", einer: "ein Monat",
    },
  };
  // Woher die Runden kamen: die Auswahl im Filter, wie es kurz daneben steht
  // («nur Wochencup») und in einem Satz («hat im Wochencup niemand
  // gespielt»). Ein einzelnes Turnier heisst t:<kennung>.
  const AKTIV_QUELLEN = [
    ["alle", "Alles", "", ""],
    ["app", "Nur App, ohne Turniere", "nur App", "in der App "],
    ["cup", "Wochencup, alle Wochen", "nur Wochencup", "im Wochencup "],
    ["turniere", "Andere Turniere, alle", "nur andere Turniere", "in einem anderen Turnier "],
    ["live", "Nur Multiplayer", "nur Multiplayer", "im Multiplayer "],
    ["ohne", "Ohne Bestenliste: eigene, zu zweit, zu viert", "ohne Bestenliste", "in einem Spiel ohne Bestenliste "],
  ];
  const AKTIV_PAUSE_MS = 20 * MINUTE;
  // So oft schaut «Jetzt live» nach, wer nichts mehr von sich hören liess.
  const AKTIV_LIVE_MS = 5000;
  // So viele stehen im Kopf mit ihrem Spiel, darüber nur noch die Namen.
  const AKTIV_LIVE_KOPF = 3;
  // Spieler auf einmal; «Weitere» holt die nächsten.
  const AKTIV_SEITE = 8;
  // Runden eines Spielers auf einmal – über Monate sind es Tausende.
  const AKTIV_RUNDEN = 200;
  // Rekorde und Bestwerte, bevor «Alle zeigen» kommt.
  const AKTIV_HOCH = 6;
  // Köpfe unter den Zahlen.
  const AKTIV_LEUTE = 10;
  // Bis so viele neue Runden werden einzeln gelesen, darüber mit einer
  // Abfrage – und sind es auch dann noch zehnmal so viele, alles neu.
  const AKTIV_EINZELN = 40;
  const AKTIV_SPEICHER = "mini.admin.aktiv";
  // So lange bleibt eine Runde auf dem Gerät: die zwölf Monate der Balken.
  const AKTIV_ARCHIV_TAGE = 400;
  const WOCHENTAG_LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const MONAT = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const MONAT_KURZ = ["Jan.", "Feb.", "März", "April", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];
  const AKTIV_ICON = {
    rekord: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 8.4l4.6 3.9L12 5.2l4.2 7.1 4.6-3.9-1.9 10.1H5.1z" fill="currentColor"/></svg>',
    bestwert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="currentColor"/></svg>',
  };

  /*
   * Gelesen wird sparsam. Nur das erste Mal auf einem Gerät alle Runden der
   * letzten AKTIV_TAGE Tage – und was davor liegt, erst, wenn es jemand
   * sehen will (Wochen, Monate, ein früheres Turnier), auch das nur einmal
   * (aktivAelter). Danach merkt sich das Gerät, was es hat, und je Eintrag,
   * wie viele Runden er damals zählte und seit wann es ihn gibt
   * (versuche). Was seither dazukam, sind genau die
   * Runden mit den Nummern danach (cloud.js, speichere: Die Runde heisst
   * <spiel>_<spieler>_<nr>) – einzeln gelesen, oder, sind es viele, mit
   * einer Abfrage ab dem letzten Mal. So kommt auch eine Runde ohne Netz
   * dazu, die zu ihrer alten Uhrzeit im Protokoll steht. Was gelöscht oder
   * umgezogen ist, fällt weg: Sein Eintrag ist weg, neu angelegt, oder er
   * zählt die Nummer nicht mehr. Auch «Neu laden» liest nur, was dazukam:
   * Eine Runde wird einmal geschrieben und danach nie mehr geändert.
   *
   * Gemerkt wird in der IndexedDB (aktivLager): Über Monate sind es
   * Zehntausende Runden, mehr, als der localStorage fasst. Bis zum
   * 31. Dezember 2026 lag alles dort – was ein Gerät von damals hat, gilt
   * weiter. Gibt es keine IndexedDB, bleiben dort wie früher die letzten
   * AKTIV_TAGE Tage.
   *
   * Solange die Seite offen ist, kommt jede neue Runde als Strom dazu
   * (cloud.js, rundenHoeren) – ein Lesevorgang je Runde.
   */
  let aktivGelesen = null;
  // Die Aktivität, die gerade dasteht: Baut der Adminbereich sich neu auf
  // (leere, neuLaden), hört die alte auf – Strom und Uhr.
  let aktivZug = null;
  let aktivAus = () => {};
  // Was gewählt und aufgeklappt ist, bleibt über «Neu laden» und jede
  // Änderung hinweg (neuLaden baut alles neu): was ein Balken ist (art),
  // woher die Runden kommen (quelle), die gewählten Balken (wahl, je der
  // Zeitpunkt, an dem er beginnt; leer: alle), der, von dem Shift aus zählt
  // (anker), ob jeder Tipp dazuwählt, wie viele Spieler dastehen, ob Rekorde
  // oder Bestwerte (hochArt) und alle davon, wessen Karte unter «Zuletzt
  // gespielt» aufgeklappt ist (offen), wessen Runden darin offen sind (auf)
  // und wie viele (rundenBis).
  const aktivSicht = {
    art: "tage", quelle: "alle", wahl: new Set(), anker: 0, mehrfach: false,
    mehr: AKTIV_SEITE, hochArt: "rekord", alleHoch: false, offen: new Set(), auf: new Set(), rundenBis: new Map(),
  };

  function vorTagen(tage, jetzt = Date.now()) {
    const d = new Date(tagesAnfang(jetzt));
    d.setDate(d.getDate() - tage);
    return d.getTime();
  }
  const aktivAb = (jetzt = Date.now()) => vorTagen(AKTIV_TAGE - 1, jetzt);

  // Eine einzige Ablage in der IndexedDB. Antwortet sie nicht (gesperrt, im
  // privaten Fenster, oder sie hängt), gibt es null – dann geht es ohne.
  const aktivLager = (() => {
    const ABLAGE = "aktiv";
    let offen = null;
    const db = () => {
      offen = offen || new Promise((ja) => {
        window.setTimeout(() => ja(null), 3000);
        try {
          const anfrage = window.indexedDB.open("arcade-admin", 1);
          anfrage.onupgradeneeded = () => anfrage.result.createObjectStore(ABLAGE);
          anfrage.onsuccess = () => ja(anfrage.result);
          anfrage.onerror = () => ja(null);
          anfrage.onblocked = () => ja(null);
        } catch { ja(null); }
      });
      return offen;
    };
    return {
      async hole() {
        const d = await db();
        if (!d) return null;
        return new Promise((ja) => {
          try {
            const anfrage = d.transaction(ABLAGE, "readonly").objectStore(ABLAGE).get("stand");
            anfrage.onsuccess = () => ja(anfrage.result || null);
            anfrage.onerror = () => ja(null);
          } catch { ja(null); }
        });
      },
      // true, wenn es wirklich liegt.
      async lege(wert) {
        const d = await db();
        if (!d) return false;
        return new Promise((ja) => {
          try {
            const zug = d.transaction(ABLAGE, "readwrite");
            zug.objectStore(ABLAGE).put(wert, "stand");
            zug.oncomplete = () => ja(true);
            zug.onerror = () => ja(false);
            zug.onabort = () => ja(false);
          } catch { ja(false); }
        });
      },
    };
  })();

  async function aktivGemerkt() {
    if (aktivGelesen) return aktivGelesen;
    try {
      const roh = await aktivLager.hole() || JSON.parse(localStorage.getItem(AKTIV_SPEICHER) || "null");
      if (roh?.v !== 1 || !Array.isArray(roh.runden)) return null;
      const runden = new Map();
      roh.runden.forEach(([game, spieler, name, nr, punkte, ms, zeitMs, quelle]) => {
        if (!game || !spieler || !(nr > 0) || !(zeitMs > 0)) return;
        const id = `${game}_${spieler}_${nr}`;
        runden.set(id, { id, game, spieler, name: String(name || ""), nr, punkte: Number(punkte) || 0, ms: Number(ms) || 0, zeitMs, quelle: quelle || "" });
      });
      const versuche = roh.versuche && typeof roh.versuche === "object" ? roh.versuche : {};
      return { ab: Number(roh.ab) || 0, bis: Number(roh.bis) || 0, versuche, runden };
    } catch { return null; }
  }

  // Kommt Runde um Runde, wird höchstens alle AKTIV_MERKEN_MS geschrieben –
  // die erste gleich, die übrigen zusammen.
  const AKTIV_MERKEN_MS = 1500;
  let aktivMerkt = 0;
  let aktivMerktNoch = false;
  function aktivMerken(gelesen) {
    aktivGelesen = gelesen;
    if (aktivMerkt) { aktivMerktNoch = true; return; }
    aktivMerkt = window.setTimeout(() => {
      aktivMerkt = 0;
      if (!aktivMerktNoch) return;
      aktivMerktNoch = false;
      aktivMerken(aktivGelesen);
    }, AKTIV_MERKEN_MS);
    aktivAblegen(gelesen);
  }
  async function aktivAblegen({ ab, bis, versuche, runden }) {
    const wert = (von) => ({
      v: 1,
      ab: von,
      bis,
      versuche,
      runden: [...runden.values()].filter((r) => r.zeitMs >= von).map((r) => [r.game, r.spieler, r.name, r.nr, r.punkte, r.ms, r.zeitMs, r.quelle || ""]),
    });
    try {
      if (await aktivLager.lege(wert(ab))) localStorage.removeItem(AKTIV_SPEICHER);
      else localStorage.setItem(AKTIV_SPEICHER, JSON.stringify(wert(Math.max(ab, aktivAb()))));
    } catch { /* voll oder gesperrt: dann eben nur für diese Seite */ }
  }

  async function aktivLaden(stand) {
    const c = cloud();
    if (!c?.rundenAb) throw new Error("Firestore ist nicht bereit.");
    const jetzt = Date.now();
    const vorher = await aktivGemerkt();
    // Was das Gerät von früher hat, behält es – ausser es war länger weg als
    // die AKTIV_TAGE: Dann fehlte dazwischen etwas, und es beginnt von vorn.
    const neuAb = aktivAb(jetzt);
    let ab = vorher && vorher.bis >= neuAb ? Math.max(Math.min(vorher.ab, neuAb), vorTagen(AKTIV_ARCHIV_TAGE, jetzt)) : neuAb;
    const eintrag = new Map(stand.alle.map((e) => [e.id, e]));
    const versuche = {};
    stand.alle.forEach((e) => { versuche[e.id] = [Number(e.versuche) || 0, Number(e.erstesMs) || 0]; });
    // Gelöscht und wieder gespielt: Die Nummern beginnen von vorn.
    const neuAngelegt = (e) => {
      const erst = Number(vorher?.versuche?.[e.id]?.[1]) || 0;
      return Boolean(erst && e.erstesMs && erst !== e.erstesMs);
    };
    const gilt = (r) => {
      const e = eintrag.get(`${r.game}_${r.spieler}`);
      return Boolean(e) && r.zeitMs >= ab && r.nr <= e.versuche;
    };
    let runden = null;
    if (vorher && vorher.ab <= ab && c.rundenNach) {
      runden = new Map([...vorher.runden].filter(([, r]) => gilt(r) && !neuAngelegt(eintrag.get(`${r.game}_${r.spieler}`))));
      const fehlen = () => {
        const liste = [];
        stand.alle.forEach((e) => {
          if ((Number(e.updatedAtMs) || 0) < ab) return;
          const seit = neuAngelegt(e) ? 0 : Number(vorher.versuche[e.id]?.[0]) || 0;
          for (let nr = seit + 1; nr <= e.versuche; nr += 1) {
            if (!runden.has(`${e.id}_${nr}`)) liste.push(`${e.id}_${nr}`);
          }
        });
        return liste;
      };
      let fehlt = fehlen();
      if (fehlt.length > AKTIV_EINZELN) {
        (await c.rundenAb(Math.max(ab, vorher.bis - 2 * MINUTE))).forEach((r) => { if (gilt(r)) runden.set(r.id, r); });
        fehlt = fehlen();
      }
      if (fehlt.length > 10 * AKTIV_EINZELN) runden = null;
      else if (fehlt.length) (await c.rundenNach(fehlt)).forEach((r) => { if (gilt(r)) runden.set(r.id, r); });
    }
    if (!runden) {
      ab = neuAb;
      runden = new Map((await c.rundenAb(ab)).filter(gilt).map((r) => [r.id, r]));
    }
    aktivMerken({ ab, bis: jetzt, versuche, runden });
    return aktivGelesen;
  }

  // Ältere Runden dazu, ab vonMs: gelesen wird nur, was noch fehlt – von
  // vonMs bis dorthin, wo das Gerät schon alles hat. So viele, wie es sind:
  // cloud.js gibt höchstens MAX_RUNDEN auf einmal.
  async function aktivAelter(stand, g, vonMs) {
    const c = cloud();
    if (!c?.runden) throw new Error("Firestore ist nicht bereit.");
    const versuche = new Map(stand.alle.map((e) => [e.id, Number(e.versuche) || 0]));
    const dazu = [];
    for (let von = vonMs; von < g.ab;) {
      const liste = await c.runden({ vonMs: von, bisMs: g.ab - 1 });
      dazu.push(...liste);
      if (!(liste.length >= (c.MAX_RUNDEN || Infinity))) break;
      von = Math.max(von + 1, liste[liste.length - 1].zeitMs);
    }
    dazu.forEach((r) => { if (r.nr <= (versuche.get(`${r.game}_${r.spieler}`) || 0)) g.runden.set(r.id, r); });
    g.ab = Math.min(g.ab, vonMs);
    if (aktivGelesen === g) aktivMerken(g);
  }

  // Neue Runden, solange die Seite offen ist. Die Zahl je Eintrag rückt nur
  // so weit vor, wie die Runden lückenlos da sind: Fehlt eine dazwischen
  // (ohne Netz gespielt, kommt später), holt das nächste Laden sie.
  function aktivHoeren(beiNeuen) {
    const c = cloud();
    const g = aktivGelesen;
    if (!c?.rundenHoeren || !g) return () => {};
    try {
      return c.rundenHoeren(g.bis - 30 * 1000, (neu) => {
        if (aktivGelesen !== g) return;
        let dazu = 0;
        neu.slice().sort((a, b) => a.nr - b.nr).forEach((r) => {
          if (g.runden.has(r.id) || r.zeitMs < g.ab) return;
          g.runden.set(r.id, r);
          dazu += 1;
          const id = `${r.game}_${r.spieler}`;
          const [n = 0, erst = 0] = g.versuche[id] || [];
          let bis = Number(n) || 0;
          while (g.runden.has(`${id}_${bis + 1}`)) bis += 1;
          g.versuche[id] = [bis, erst];
        });
        if (!dazu) return;
        aktivMerken(g);
        beiNeuen();
      }, () => {});
    } catch { return () => {}; }
  }

  /*
   * Wer gerade spielt, und was: aus denselben Zetteln wie auf der Startseite
   * und im Wochencup (cloud.js, amSpielen; mini-games.js, zettelLeser) – die
   * der App, die der laufenden Woche und die jedes Turniers, das läuft. Wer
   * eine Runde beginnt, steht eine Sekunde später da; wer eine beendet hat,
   * noch eine Minute («Pause», zwischen zwei Runden); wer mitten drin
   * weggeht, ist weg, spätestens nach 45 Sekunden.
   *
   * Bis zum 25. Dezember 2026 riet der Adminbereich: «spielt gerade» hiess,
   * die letzte fertige Runde ist weniger als zehn Minuten her. Wer aufhörte,
   * stand noch zehn Minuten da – im Wochencup war er längst weg –, und wer
   * anfing, erst nach seiner ersten Runde.
   *
   * Zettel gibt es nicht im Multiplayer und nicht in einem Turnier ohne Live
   * (ohneLive): Wer dort spielt, steht erst mit seinen Runden da. Wer ein
   * Spiel ohne Bestenliste spielt, hat auch keinen, aber einen Eintrag, den
   * nur der Admin liest (besucheHoeren) – auch in einem Turnier ohne Live.
   *
   * beiWechsel bekommt bei jeder Änderung die ganze Liste, nach Namen:
   * { schluessel, name, kennung, spiel, punkte, pause, wo } – wo ist leer
   * (App), «Wochencup» oder der Name des Turniers. In einem Spiel ohne
   * Bestenliste dazu ohne: true, ms, art und mit (besuchRunde). beiBesuchen
   * meldet, wenn einer davon dazukam oder zu Ende ist: Dann ändern sich auch
   * die Runden.
   */
  function aktivLive(stand, beiWechsel, beiBesuchen = () => {}) {
    const c = cloud();
    const leser = mini()?.zettelLeser;
    if (!c?.amSpielenHoeren || !leser) return () => {};
    const quellen = new Map();
    const besucheJetzt = besuchLeser(stand);
    let zuvor = "[]";
    const rechne = () => {
      const je = new Map();
      const dazu = (s, wo) => {
        const schluessel = schluesselVon(s.name);
        je.set(schluessel, [...(je.get(schluessel) || []), { ...s, schluessel, wo }]);
      };
      quellen.forEach((q) => q.lesen(q.knoten).spielen.forEach((s) => dazu(s, q.wo)));
      besucheJetzt().forEach((s) => dazu(s, s.wo));
      // Wer vom Wochencup in ein Spiel der App wechselt, hat noch eine Minute
      // zwei Zettel. Es gilt, was läuft – sonst der jüngere.
      const liste = [...je.values()].flatMap((z) => {
        const laeuft = z.filter((s) => !s.pause);
        return laeuft.length ? laeuft : [z.reduce((a, b) => (b.lebt > a.lebt ? b : a))];
      });
      liste.sort((a, b) => a.name.localeCompare(b.name, "de") || a.spiel.localeCompare(b.spiel) || a.kennung.localeCompare(b.kennung));
      const neu = JSON.stringify(liste.map((s) => [s.name, s.kennung, s.spiel, s.punkte, s.pause, s.wo, s.ohne ? dauerText(s.ms) : ""]));
      if (neu === zuvor) return;
      zuvor = neu;
      beiWechsel(liste);
    };
    // Wem zuzuhören ist: gleich der App und der Woche, den übrigen Turnieren,
    // sobald sie gelesen sind – und jede Minute neu, denn eines kann beginnen
    // oder enden. Höchstens sechs, wie auf der Startseite.
    const schau = () => {
      const gelten = new Map([["", ""]]);
      const woche = tn()?.woche?.von?.()?.id;
      if (woche) gelten.set(woche, "Wochencup");
      stand.turniere
        .filter((t) => !tn()?.woche?.ist?.(t) && tn()?.lage?.(t) === "laeuft" && tn()?.liveErlaubt?.(t) !== false)
        .slice(0, 6)
        .forEach((t) => gelten.set(t.id, t.name));
      quellen.forEach((q, id) => {
        if (gelten.has(id)) return;
        q.aus();
        quellen.delete(id);
      });
      gelten.forEach((wo, id) => {
        if (quellen.has(id)) return;
        const q = { wo, knoten: null, lesen: leser({ mitMir: true }), aus: () => {} };
        quellen.set(id, q);
        q.aus = c.amSpielenHoeren((knoten) => { q.knoten = knoten; rechne(); }, id);
      });
      rechne();
    };
    let zu = false;
    schau();
    stand.turniereBereit.then(() => { if (!zu) schau(); });
    const besucheAus = besucheHoeren((anders) => {
      if (zu) return;
      rechne();
      if (anders) beiBesuchen();
    });
    const takt = window.setInterval(rechne, AKTIV_LIVE_MS);
    const minute = window.setInterval(schau, MINUTE);
    return () => {
      zu = true;
      besucheAus();
      window.clearInterval(takt);
      window.clearInterval(minute);
      quellen.forEach((q) => q.aus());
      quellen.clear();
    };
  }

  /*
   * Die Spiele ohne Bestenliste: die eigenen, die zu zweit und die zu viert.
   * Sie schreiben keine Runde, aber je Partie oder Besuch einen Eintrag mit
   * Name, Spielzeit, Turnier und Gegenüber (spielzeit.js). Lesen kann ihn nur
   * der Admin – auf der Startseite, im Wochencup und im Turnier steht nichts
   * davon. Hier zählt jeder als eine Runde ohne Punkte (ohne: true): in den
   * Zahlen, den Balken und «Zuletzt gespielt», nicht bei den Rekorden und
   * nicht im Effizienz-Quotienten.
   *
   * Der Strom bringt die letzten AKTIV_TAGE Tage (strom); was davor liegt,
   * liest besucheAelter, wenn es jemand sehen will (frueher). ab sagt, wie
   * weit zurück alles da ist – Infinity, solange noch nichts kam. Firestore
   * liest dafür nichts.
   */
  const aktivBesuche = { ab: Infinity, strom: {}, frueher: {}, je: new Map() };
  // So lange ohne Nachricht gilt einer als spielend (er meldet sich alle 20
  // Sekunden, spielzeit.js) – und so lange steht er danach noch als «Pause» da.
  const BESUCH_LEBT_MS = 50 * 1000;
  const BESUCH_NACHLAUF_MS = MINUTE;
  // Das Token des Admins: Mit der Anmeldung gesetzt (baueAktivitaet).
  let holeToken = async () => "";

  function besuchRunde(id, z) {
    return {
      id, game: String(z.spiel), spieler: String(z.kennung || ""), name: String(z.name || ""), nr: 0, punkte: 0,
      ms: Number(z.ms) || 0, zeitMs: Number(z.lebt) || 0, quelle: z.turnier ? "turnier" : "",
      ohne: true, art: String(z.art || ""), mit: String(z.mit || ""), turnier: String(z.turnier || ""), offen: !z.fertig,
    };
  }
  // «mit Leo», «Computer», «allein» – steht, wo sonst die Punkte stehen.
  const besuchWie = (r) => (r.art === "duell" ? `mit ${r.mit || "?"}` : r.art === "computer" ? "Computer" : "allein");
  const besuchTurnier = (stand, r) => (r.turnier && stand.turniere.find((t) => t.id === r.turnier)) || null;

  function besucheOrdnen() {
    const gibt = new Set([...eigeneSpiele(), ...zweiSpieler(), ...vierSpieler()]);
    aktivBesuche.je = new Map(Object.entries({ ...aktivBesuche.frueher, ...aktivBesuche.strom })
      .filter(([, z]) => z && gibt.has(z.spiel) && z.lebt > 0)
      .map(([id, z]) => [id, besuchRunde(id, z)]));
  }

  // beiStand(anders) bei jeder Nachricht; anders: Einer kam dazu oder ist zu
  // Ende – nicht nur, dass einer eine Weile weiterspielt.
  function besucheHoeren(beiStand) {
    const c = cloud();
    if (!c?.spielzeitHoeren) return () => {};
    const ab = aktivAb();
    let zuvor = "";
    return c.spielzeitHoeren(() => holeToken(), ab, (knoten) => {
      aktivBesuche.strom = knoten || {};
      aktivBesuche.ab = Math.min(aktivBesuche.ab, ab);
      besucheOrdnen();
      const neu = [...aktivBesuche.je.values()].map((r) => `${r.id}${r.offen ? "+" : ""}`).sort().join(" ");
      const anders = neu !== zuvor;
      zuvor = neu;
      beiStand(anders);
    });
  }
  const besucheFehlen = (vonMs) => Number.isFinite(aktivBesuche.ab) && vonMs < aktivBesuche.ab && Boolean(cloud()?.spielzeitVon);
  async function besucheAelter(vonMs) {
    try {
      Object.assign(aktivBesuche.frueher, await cloud().spielzeitVon(() => holeToken(), vonMs, aktivBesuche.ab - 1));
      besucheOrdnen();
    } catch (fehler) {
      // Die Runden mit Bestenliste sollen trotzdem dastehen.
      console.warn("Die früheren Spiele ohne Bestenliste sind nicht zu haben", fehler);
    }
    aktivBesuche.ab = vonMs;
  }
  // Wer gelöscht ist, soll auch hier nicht mehr stehen.
  async function besucheLoeschen(kennungen) {
    await cloud()?.spielzeitLoeschen?.(() => holeToken(), kennungen);
    const weg = new Set(kennungen);
    [aktivBesuche.frueher, aktivBesuche.strom].forEach((liste) => Object.entries(liste).forEach(([id, z]) => { if (weg.has(z?.kennung)) delete liste[id]; }));
    besucheOrdnen();
  }

  // Unter welchem Namen eine Kennung heute in der Bestenliste steht: Wer
  // umbenannt wurde, heisst auch hier so.
  function namenJeKennung(stand) {
    const je = new Map();
    stand.alle.forEach((e) => { if (!(je.get(e.spieler)?.updatedAtMs >= (Number(e.updatedAtMs) || 0))) je.set(e.spieler, e); });
    return je;
  }

  /*
   * Wer gerade eines davon spielt, in der Form von zettelLeser (mini-games.js)
   * und mit derselben Uhr: Es zählt, wann dieses Gerät die Nachricht gesehen
   * hat, nur beim ersten Blick die Zeit darin.
   */
  function besuchLeser(stand) {
    const gesehen = new Map();
    let erster = true;
    return (jetzt = Date.now()) => {
      const liste = [];
      let namen = null;
      aktivBesuche.je.forEach((r) => {
        const alt = gesehen.get(r.id);
        if (!alt || alt.lebt !== r.zeitMs) {
          const ebenErst = alt || (!erster && jetzt - r.zeitMs < 10 * MINUTE);
          gesehen.set(r.id, { lebt: r.zeitMs, seit: ebenErst ? jetzt : Math.min(jetzt, r.zeitMs) });
        }
        if (jetzt - gesehen.get(r.id).seit > (r.offen ? BESUCH_LEBT_MS : BESUCH_NACHLAUF_MS)) return;
        namen = namen || namenJeKennung(stand);
        const t = besuchTurnier(stand, r);
        liste.push({
          ohne: true, kennung: r.spieler, name: namen.get(r.spieler)?.name || r.name, spiel: r.game, punkte: null, lebt: r.zeitMs, pause: !r.offen,
          ms: r.ms, art: r.art, mit: r.mit, wo: t ? (istWochencup(t) ? "Wochencup" : t.name) : r.turnier ? "Turnier" : "",
        });
      });
      if (aktivBesuche.je.size) erster = false;
      return liste;
    };
  }

  // ---------------------------------------------------------------------------
  // Der Filter der Aktivität: woher, und welche Zeit
  // ---------------------------------------------------------------------------
  const istWochencup = (t) => Boolean(tn()?.woche?.ist?.(t));
  // Das einzelne Turnier im Filter – null, wenn keines gewählt ist oder die
  // Turniere noch laden.
  const aktivTurnier = (stand) => (aktivSicht.quelle.startsWith("t:")
    ? stand.turniere.find((t) => t.id === aktivSicht.quelle.slice(2)) || null
    : null);
  // Ob der Filter wissen muss, zu welchem Turnier eine Runde gehört. Das
  // Protokoll sagt nur «turnier» oder «live» (turnierZuordnung).
  const aktivBrauchtTurniere = () => ["cup", "turniere"].includes(aktivSicht.quelle) || aktivSicht.quelle.startsWith("t:");
  const aktivGefiltert = () => aktivSicht.quelle !== "alle" || aktivSicht.wahl.size > 0;

  // Zählt diese Runde? r.zu ist ihr Turnier (aktivRechnen).
  function aktivPasst(r) {
    const { quelle } = aktivSicht;
    if (quelle === "ohne") return Boolean(r.ohne);
    if (quelle === "app") return !r.quelle;
    if (quelle === "live") return r.quelle === "live";
    if (quelle === "cup") return istWochencup(r.zu?.t);
    // Auch eine aus einem Turnier, das es nicht mehr gibt.
    if (quelle === "turniere") return !istWochencup(r.zu?.t) && (r.quelle === "turnier" || Boolean(r.zu));
    if (quelle.startsWith("t:")) return r.zu?.t.id === quelle.slice(2);
    return true;
  }
  // Und wer gerade spielt (aktivLive)? wo ist leer (App), «Wochencup» oder
  // der Name eines Turniers.
  function aktivPasstLive(s, t) {
    const { quelle } = aktivSicht;
    if (quelle === "alle") return true;
    if (quelle === "ohne") return Boolean(s.ohne);
    if (quelle === "app") return !s.wo;
    if (quelle === "cup") return s.wo === "Wochencup";
    if (quelle === "turniere") return Boolean(s.wo) && s.wo !== "Wochencup";
    if (!t) return false;
    return istWochencup(t) ? s.wo === "Wochencup" && tn()?.lage?.(t) === "laeuft" : s.wo === t.name;
  }

  // Wo ein Balken beginnt: der Tag, der Montag seiner Woche (wie der
  // Wochencup) oder der Erste seines Monats – und n Balken weiter.
  function balkenAnfang(art, ms) {
    const d = new Date(tagesAnfang(ms));
    if (art === "wochen") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    if (art === "monate") d.setDate(1);
    return d.getTime();
  }
  function balkenWeiter(art, vonMs, n) {
    const d = new Date(vonMs);
    if (art === "monate") d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + n * (art === "wochen" ? 7 : 1));
    return d.getTime();
  }

  /*
   * Welche Balken dastehen: die letzten 14 Tage, 12 Wochen oder Monate, die
   * laufenden ganz rechts. Von den Monaten fallen die weg, in denen es noch
   * keine Runden gab (mindestens sechs bleiben).
   *
   * Mit einem einzelnen Turnier seine Zeit: Dauert es höchstens 14 Tage, wie
   * jeder Wochencup, stehen alle seine Tage da, auch die, die noch kommen –
   * und nur Tage (fest): Als Wochen wäre es ein einziger Balken. Sonst seine
   * letzten 14 Tage, 12 Wochen oder Monate.
   *
   * vonMs und bisMs: welche Runden dafür da sein müssen. Ein Ergebnis im
   * Turnier darf kurz nach dem Ende kommen (NACHLAUF_MS).
   */
  function aktivFenster(stand, gelesen, jetzt = Date.now()) {
    const t = aktivTurnier(stand);
    const wartet = !t && aktivSicht.quelle.startsWith("t:");
    let { art } = aktivSicht;
    let letzter = tagesAnfang(jetzt);
    let erster = 0;
    let fest = false;
    if (t) {
      erster = tagesAnfang(t.startMs);
      const ende = tagesAnfang(Math.max(t.startMs, t.endeMs - 1));
      fest = balkenWeiter("tage", erster, AKTIV_TAGE) > ende;
      if (fest) art = "tage";
      letzter = fest ? ende : Math.max(erster, Math.min(letzter, ende));
    }
    let balken = [];
    for (let von = balkenAnfang(art, letzter), i = 0; i < AKTIV_ARTEN[art].anzahl && balkenWeiter(art, von, 1) > erster; i += 1, von = balkenWeiter(art, von, -1)) {
      balken.unshift({ vonMs: von, bisMs: balkenWeiter(art, von, 1) });
    }
    const vonMs = t && balken[0].vonMs <= t.startMs ? t.startMs - VORLAUF_MS : balken[0].vonMs;
    const mindestens = AKTIV_ARTEN[art].mindestens || Infinity;
    if (!t && balken.length > mindestens && gelesen.ab <= vonMs) {
      let erste = jetzt;
      gelesen.runden.forEach((r) => { erste = Math.min(erste, r.zeitMs); });
      const leer = balken.filter((b) => b.bisMs <= erste).length;
      balken = balken.slice(Math.min(leer, balken.length - mindestens));
    }
    return { art, t, wartet, fest, balken, vonMs, bisMs: t ? Math.min(t.endeMs + NACHLAUF_MS, OFFEN_BIS) : OFFEN_BIS };
  }

  // Die Turniere mit ihren Einträgen, die in diese Zeit fallen – auch die,
  // die vorbei sind (stand.turnierStand liest sie, sparsam). Das gewählte
  // muss dabei sein.
  async function aktivStaende(stand, { t, vonMs, bisMs }) {
    await stand.turniereBereit;
    const welche = stand.turniere.filter((x) => tn()?.lage?.(x) !== "geplant" && x.startMs - VORLAUF_MS <= bisMs && x.endeMs + NACHLAUF_MS >= vonMs);
    if (!stand.turniere.length) throw new Error("Es sind keine Turniere zu haben.");
    const staende = (await Promise.all(welche.map((x) => stand.turnierStand(x.id)))).filter(Boolean);
    if (t && !staende.some((s) => s.t.id === t.id && Array.isArray(s.eintraege))) throw new Error("Die Einträge des Turniers sind nicht zu haben.");
    return staende;
  }
  // Zu welchem Turnier eine Runde gehört, sagen dessen Einträge. Wer erst
  // zum ersten Mal mitspielt, seit sie gelesen wurden (seitMs), steht dort
  // noch nicht: Für so neue Runden genügen Spiel und Zeit.
  function aktivZuordnung(staende, seitMs) {
    const genau = turnierZuordnung(staende);
    const grob = turnierZuordnung(staende.map(({ t, abende }) => ({ t, eintraege: null, abende })));
    return (r, name) => genau(r, name) || (r.quelle === "turnier" && r.zeitMs >= seitMs ? grob(r, name) : null);
  }

  // Eine Runde, wie die Aktivität sie braucht. Der Name ist der, unter dem
  // der Eintrag heute steht (umbenannt wird nur miniScores) – sonst der der
  // Runde.
  const aktivRunde = (r, eintrag) => {
    const wer = eintrag?.name || r.name;
    return { ...r, wer, schluessel: schluesselVon(wer), zu: null, balken: 0, rekord: false, bestwert: false };
  };
  // Wer zuletzt was gespielt hat, in den letzten AKTIV_TAGE Tagen – für den
  // Kopf, was immer im Filter steht.
  function aktivZuletzt(stand, gelesen, jetzt = Date.now()) {
    const ab = aktivAb(jetzt);
    let r = null;
    [gelesen.runden, aktivBesuche.je].forEach((liste) => liste.forEach((x) => { if (x.zeitMs >= ab && x.name && !(r?.zeitMs >= x.zeitMs)) r = x; }));
    return r && aktivRunde(r, r.ohne ? namenJeKennung(stand).get(r.spieler) : stand.alle.find((e) => e.id === `${r.game}_${r.spieler}`));
  }

  /*
   * Aus den Runden, was dasteht. f ist das Fenster (aktivFenster), zuordnung
   * gibt einer Runde ihr Turnier (aktivZuordnung; nur mit einem Filter, der
   * es braucht).
   *
   *   alle      die Runden in den Balken, die zum Filter passen
   *   runden    davon die in den gewählten Balken (keiner gewählt: alle)
   *   balken    je Balken Runden, Spielzeit, wer – ohne die Wahl
   *   zahlen    dasselbe über die gewählten zusammen
   *   rekordVon das Beste, das es in einem Spiel gibt – mit einem einzelnen
   *             Turnier im Filter das Beste dort
   */
  function aktivRechnen(stand, gelesen, f, { zuordnung = null, jetzt = Date.now() } = {}) {
    const ab = Math.min(f.vonMs, aktivAb(jetzt));
    const eintrag = new Map(stand.alle.map((e) => [e.id, e]));
    const namen = namenJeKennung(stand);
    const gespielt = [...gelesen.runden.values(), ...aktivBesuche.je.values()]
      .filter((r) => r.zeitMs >= ab)
      .map((r) => aktivRunde(r, r.ohne ? namen.get(r.spieler) : eintrag.get(`${r.game}_${r.spieler}`)))
      .filter((r) => r.schluessel)
      .sort((a, b) => a.zeitMs - b.zeitMs);

    const balken = f.balken.map((b) => ({ ...b, runden: 0, ms: 0, wer: new Set() }));
    const jeBalken = new Map(balken.map((b) => [b.vonMs, b]));
    // Was knapp danebenliegt – eine Uhr, die vorgeht, ein Ergebnis kurz nach
    // dem Ende des Turniers –, zählt zum ersten oder letzten Balken.
    const balkenVon = (ms) => jeBalken.get(balkenAnfang(f.art, ms)) || (ms < balken[0].vonMs ? balken[0] : balken[balken.length - 1]);
    const imFenster = gespielt.filter((r) => r.zeitMs >= f.vonMs && r.zeitMs <= f.bisMs);
    imFenster.forEach((r) => {
      // Ein Spiel ohne Bestenliste sagt selbst, aus welchem Turnier.
      if (r.ohne) { const t = besuchTurnier(stand, r); r.zu = t && { t, abend: null }; } else if (zuordnung && r.quelle) r.zu = zuordnung(r, r.wer);
      r.balken = balkenVon(r.zeitMs).vonMs;
    });
    const alle = imFenster.filter(aktivPasst);
    const gewaehlt = (vonMs) => !aktivSicht.wahl.size || aktivSicht.wahl.has(vonMs);
    const runden = alle.filter((r) => gewaehlt(r.balken));
    alle.forEach((r) => {
      const b = jeBalken.get(r.balken);
      b.runden += 1;
      b.ms += r.ms || 0;
      b.wer.add(r.schluessel);
    });

    // Der Bestwert je Spiel und Name: aus miniScores, und was seither als
    // Runde dazukam (der Strom), kann darüber liegen. Mit einem einzelnen
    // Turnier im Filter der dort – aus seinen Einträgen (zählen sie den
    // besten Versuch) und seinen Runden.
    const besterJe = new Map();
    const merke = (spiel, schluessel, punkte) => {
      if (!besterJe.has(spiel)) besterJe.set(spiel, new Map());
      const je = besterJe.get(spiel);
      if (!(je.get(schluessel) >= punkte)) je.set(schluessel, punkte);
    };
    const imTurnier = f.t ? stand.turnierStaende.find((s) => s.t.id === f.t.id)?.eintraege || [] : [];
    if (!f.t) stand.alle.forEach((e) => merke(e.game, schluesselVon(e.name), Number(e.punkte) || 0));
    else if (f.t.zaehlt !== "summe") imTurnier.forEach((e) => merke(e.game, schluesselVon(e.name), Number(e.punkte) || 0));
    const basis = f.t ? alle : gespielt;
    basis.forEach((r) => { if (!r.ohne) merke(r.game, r.schluessel, r.punkte); });
    const rekordVon = (spiel) => Math.max(0, ...(besterJe.get(spiel)?.values() || []));
    const platzVon = (spiel, punkte) => 1 + [...(besterJe.get(spiel)?.values() || [])].filter((p) => p > punkte).length;

    const hoehepunkte = [];
    const schon = new Set();
    const dort = new Set();
    (f.t ? alle : imFenster).forEach((r) => {
      const best = besterJe.get(r.game)?.get(r.schluessel) || 0;
      const k = `${r.game}\n${r.schluessel}`;
      // Die erste überhaupt – oder die erste in diesem Turnier.
      const erste = f.t ? !dort.has(k) : r.nr === 1;
      dort.add(k);
      if (!best || r.punkte !== best || schon.has(k)) return;
      schon.add(k);
      const rekord = best === rekordVon(r.game);
      if (erste && !rekord) return;
      r.bestwert = true;
      r.rekord = rekord;
      if (aktivPasst(r) && gewaehlt(r.balken)) hoehepunkte.push({ r, platz: platzVon(r.game, best) });
    });
    hoehepunkte.reverse();

    // Die letzte Sitzung je Name: seine Runden, solange keine Pause länger
    // ist – für «seit», wenn er gerade spielt.
    const sitzung = new Map();
    gespielt.forEach((r) => {
      const beginn = r.zeitMs - (r.ms || 0);
      const s = sitzung.get(r.schluessel);
      if (!s || beginn - s.bisMs > AKTIV_PAUSE_MS) {
        sitzung.set(r.schluessel, { vonMs: beginn, bisMs: r.zeitMs });
        return;
      }
      s.vonMs = Math.min(s.vonMs, beginn);
      s.bisMs = Math.max(s.bisMs, r.zeitMs);
    });

    // Wer zuletzt wann, für die Köpfe unter den Zahlen.
    const leute = new Map();
    runden.forEach((r) => leute.set(r.schluessel, { schluessel: r.schluessel, name: r.wer, zuletzt: r.zeitMs }));
    const zahlen = {
      runden: runden.length,
      ms: runden.reduce((n, r) => n + (r.ms || 0), 0),
      spieler: leute.size,
      leute: [...leute.values()].sort((a, b) => b.zuletzt - a.zuletzt),
    };

    // Neu dabei: wessen erster Eintrag in die gewählten Balken fällt. Mit
    // einem Filter nur, wer darin auch gespielt hat.
    const personen = new Map();
    const person = (schluessel, name) => {
      if (!personen.has(schluessel)) personen.set(schluessel, { schluessel, name, erstesMs: Infinity, spiele: new Set(), runden: 0 });
      return personen.get(schluessel);
    };
    stand.alle.forEach((e) => {
      const p = person(schluesselVon(e.name), e.name);
      p.erstesMs = Math.min(p.erstesMs, Number(e.erstesMs) || 0);
      p.spiele.add(e.game);
      p.runden += Math.max(1, Number(e.versuche) || 0);
    });
    gespielt.forEach((r) => {
      // Wann jemand sein erstes Spiel ohne Bestenliste spielte, weiss hier
      // niemand: Gelesen sind nur die letzten Tage.
      if (r.ohne || eintrag.has(`${r.game}_${r.spieler}`)) return;
      const p = person(r.schluessel, r.wer);
      p.erstesMs = Math.min(p.erstesMs, r.zeitMs);
      p.spiele.add(r.game);
      p.runden += 1;
    });
    const neu = [...personen.values()]
      .filter((p) => p.erstesMs >= f.vonMs && p.erstesMs <= f.bisMs && gewaehlt(balkenVon(p.erstesMs).vonMs)
        && (aktivSicht.quelle === "alle" || leute.has(p.schluessel)))
      .sort((a, b) => b.erstesMs - a.erstesMs);

    return { f, balken, alle, runden, zahlen, hoehepunkte, neu, sitzung, rekordVon };
  }

  // Ob zu dem, was gezählt wird, auch jetzt gehört: Sonst spielt in der
  // Liste niemand «gerade».
  function aktivJetztDabei(f, jetzt = Date.now()) {
    const hier = f.balken.find((b) => b.vonMs <= jetzt && jetzt < b.bisMs);
    return Boolean(hier) && (!aktivSicht.wahl.size || aktivSicht.wahl.has(hier.vonMs));
  }

  /*
   * «Zuletzt gespielt»: je Name ein Bereich, über das zusammengezählt, was im
   * Filter steht. Wer gerade spielt (live, aktivLive), kommt zuerst, dann,
   * wer zuletzt spielte – oder, anders sortiert (ansicht.leute), die meisten
   * Runden oder die meiste Spielzeit, ob jemand gerade spielt oder nicht.
   * Die Spielzeit je Balken (jeBalken) zählt alle Balken – das Streifchen auf
   * der Karte zeigt, wann jemand spielte, auch ausserhalb der Wahl. Je Tag
   * (jeTag) steht sie über den Runden.
   */
  function aktivJeSpieler(a, live = [], jetzt = Date.now()) {
    const plus = (karte, schluessel, r) => {
      const t = karte.get(schluessel) || { ms: 0, runden: 0 };
      t.ms += r.ms || 0;
      t.runden += 1;
      karte.set(schluessel, t);
    };
    const balkenJe = new Map();
    a.alle.forEach((r) => {
      if (!balkenJe.has(r.schluessel)) balkenJe.set(r.schluessel, new Map());
      plus(balkenJe.get(r.schluessel), r.balken, r);
    });
    const je = new Map();
    a.runden.forEach((r) => {
      let p = je.get(r.schluessel);
      if (!p) {
        p = { schluessel: r.schluessel, name: r.wer, runden: [], ms: 0, vonMs: Infinity, bisMs: 0, jeTag: new Map(), spiele: new Map() };
        je.set(r.schluessel, p);
      }
      p.runden.push(r);
      p.name = r.wer;
      p.ms += r.ms || 0;
      p.vonMs = Math.min(p.vonMs, r.zeitMs - (r.ms || 0));
      p.bisMs = Math.max(p.bisMs, r.zeitMs);
      plus(p.jeTag, tagesAnfang(r.zeitMs), r);
      if (!p.spiele.has(r.game)) p.spiele.set(r.game, { spiel: r.game, runden: 0, bester: 0, ms: 0, rekord: false, bestwert: false, ohne: Boolean(r.ohne) });
      const g = p.spiele.get(r.game);
      g.runden += 1;
      g.bester = Math.max(g.bester, r.punkte);
      g.ms += r.ms || 0;
      g.rekord = g.rekord || r.rekord;
      g.bestwert = g.bestwert || r.bestwert;
    });
    const jetztDabei = aktivJetztDabei(a.f, jetzt);
    const nach = {
      zuletzt: (x, y) => Number(Boolean(y.gerade)) - Number(Boolean(x.gerade)),
      runden: (x, y) => y.runden.length - x.runden.length || y.ms - x.ms,
      zeit: (x, y) => y.ms - x.ms || y.runden.length - x.runden.length,
    }[ansicht.leute];
    return [...je.values()].map((p) => {
      const gerade = (jetztDabei && live.find((s) => s.schluessel === p.schluessel && aktivPasstLive(s, a.f.t))) || null;
      // Läuft seine erste Runde nach einer langen Pause, gibt es noch kein
      // «seit» – dann steht da, wann er zuletzt spielte.
      const s = gerade ? a.sitzung.get(p.schluessel) : null;
      return {
        ...p,
        spiele: [...p.spiele.values()].sort((x, y) => y.runden - x.runden || y.ms - x.ms),
        jeBalken: balkenJe.get(p.schluessel),
        gerade,
        seitMs: s && jetzt - s.bisMs < AKTIV_PAUSE_MS ? Math.max(s.vonMs, p.vonMs) : 0,
      };
    }).sort((x, y) => nach(x, y) || y.bisMs - x.bisMs);
  }

  /*
   * Der Effizienz-Quotient (EQ): wer mit am wenigsten Spielen die besten
   * Ergebnisse holt. Gerechnet aus den Runden im Filter (a.runden), je Spiel
   * und Name:
   *
   *   Ergebnis   sein bester Wert im Verhältnis zum Besten, das es gibt
   *              (rekordVon) – im Turnier zum Besten dort, sonst zum Rekord
   *              in der App. Der Beste hat 100
   *   Aufwand    wie viele Versuche er dafür brauchte und wie lange er
   *              spielte. Ein Versuch, so lange wie eine übliche Runde
   *              dieses Spiels (der Median), zählt voll; jede Verdoppelung
   *              kostet 10 % (EQ_ABZUG): zwei Versuche 90 %, vier 81 %, acht
   *              73 %. So schlägt ein gutes Ergebnis mit wenigen Versuchen
   *              ein etwas besseres mit vielen – aber wer einmal schlecht
   *              spielt und aufhört, gewinnt damit nicht
   *   EQ         Ergebnis mal Aufwand, 0 bis 100
   *
   * aufwand sagt, was zählt: die Versuche ("runden"), die Spielzeit ("zeit")
   * oder beides, je zur Hälfte. Von wem keine Spielzeit bekannt ist (vor dem
   * 25. Oktober 2026 wurde sie nicht erfasst), bei dem zählen die Versuche.
   *
   * Je Name zählt der Schnitt über die Spiele. In einem einzelnen Turnier
   * sind das alle, die dort gespielt wurden – ein ausgelassenes zählt 0, wie
   * bei den Punkten des Wochencups. Sonst sind es die, die er gespielt hat;
   * damit nicht gewinnt, wer nur sein bestes Spiel einmal spielt, braucht es
   * dafür eine Mindestzahl: EQ_SPIELE – oder halb so viele, wie der hat, der
   * am meisten verschiedene spielte, wenn das weniger ist (an einem Tag).
   *
   *   liste       wer gewertet ist, mit platz, der Beste zuerst
   *   zuWenig     wer die Mindestzahl nicht hat
   *   mindestens  die Mindestzahl
   *   teile       wie viele Spiele im Filter gespielt wurden
   */
  const EQ_ABZUG = 0.9;
  const EQ_SPIELE = 5;
  // So viele stehen auf der Kachel, alle im Fenster.
  const EQ_KACHEL = 5;
  const eqText = (n) => n.toFixed(1).replace(".", ",");
  function aktivEffizienz(a, aufwand = ansicht.aufwand) {
    const jeSpiel = new Map();
    a.runden.forEach((r) => {
      if (r.ohne) return;
      if (!jeSpiel.has(r.game)) jeSpiel.set(r.game, { dauern: [], wer: new Map() });
      const g = jeSpiel.get(r.game);
      if (!g.wer.has(r.schluessel)) g.wer.set(r.schluessel, { name: r.wer, runden: 0, ms: 0, mitZeit: 0, punkte: 0 });
      const p = g.wer.get(r.schluessel);
      p.name = r.wer;
      p.runden += 1;
      p.punkte = Math.max(p.punkte, r.punkte);
      if (r.ms > 0) {
        p.ms += r.ms;
        p.mitZeit += 1;
        g.dauern.push(r.ms);
      }
    });

    const verdoppelt = (mal) => Math.max(0, Math.log2(mal));
    const leute = new Map();
    jeSpiel.forEach(({ dauern, wer }, spiel) => {
      const bester = a.rekordVon(spiel);
      dauern.sort((x, y) => x - y);
      const ueblich = dauern[Math.floor(dauern.length / 2)] || 0;
      wer.forEach((p, schluessel) => {
        const versuche = verdoppelt(p.runden);
        // Fehlt die Zeit einzelner Runden, waren sie so lang wie seine anderen.
        const zeit = p.mitZeit ? verdoppelt((p.ms / p.mitZeit) * p.runden / ueblich) : versuche;
        const mal = { runden: versuche, zeit, beides: (versuche + zeit) / 2 }[aufwand];
        const ergebnis = bester > 0 ? Math.min(100, (p.punkte / bester) * 100) : 0;
        if (!leute.has(schluessel)) leute.set(schluessel, { schluessel, name: p.name, spiele: [], runden: 0, ms: 0 });
        const l = leute.get(schluessel);
        l.runden += p.runden;
        l.ms += p.ms;
        l.spiele.push({ spiel, punkte: p.punkte, runden: p.runden, ms: p.ms, ergebnis, eq: ergebnis * EQ_ABZUG ** mal });
      });
    });

    const imTurnier = Boolean(a.f.t);
    const meiste = Math.max(0, ...[...leute.values()].map((l) => l.spiele.length));
    const mindestens = imTurnier ? 1 : Math.min(EQ_SPIELE, Math.max(1, Math.ceil(meiste / 2)));
    const alle = [...leute.values()].map((l) => {
      const teile = imTurnier ? jeSpiel.size : l.spiele.length;
      const schnitt = (feld) => l.spiele.reduce((n, s) => n + s[feld], 0) / teile;
      // Auf eine Stelle, wie es dasteht: Was gleich aussieht, ist gleich.
      return {
        ...l, platz: 0, ergebnis: schnitt("ergebnis"), eq: Math.round(schnitt("eq") * 10) / 10,
        spiele: l.spiele.sort((x, y) => y.eq - x.eq || x.runden - y.runden),
      };
    }).sort((x, y) => y.eq - x.eq || y.ergebnis - x.ergebnis || x.runden - y.runden || x.name.localeCompare(y.name, "de"));
    const liste = alle.filter((l) => l.spiele.length >= mindestens);
    liste.forEach((l, i) => { l.platz = i && l.eq === liste[i - 1].eq ? liste[i - 1].platz : i + 1; });
    return { liste, zuWenig: alle.filter((l) => l.spiele.length < mindestens), mindestens, teile: jeSpiel.size, spiele: [...jeSpiel.keys()] };
  }

  // Meistgespielt: die Spiele nach Runden.
  function aktivMeist(a) {
    const jeSpiel = new Map();
    a.runden.forEach((r) => {
      if (!jeSpiel.has(r.game)) jeSpiel.set(r.game, { spiel: r.game, runden: 0, ms: 0, wer: new Set() });
      const g = jeSpiel.get(r.game);
      g.runden += 1;
      g.ms += r.ms || 0;
      g.wer.add(r.schluessel);
    });
    return [...jeSpiel.values()].sort((x, y) => y.runden - x.runden || y.ms - x.ms);
  }

  // Ein Tag kurz: «Sa 05.12.».
  const tagKurz = (ms) => { const d = new Date(ms); return `${WOCHENTAG[d.getDay()]} ${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.`; };

  // Ein Balken kurz: «Sa 05.12.», «KW 52», «Dez. 2026» – und ausgeschrieben:
  // «Sa 05.12.2026», «KW 52 · 21.12. – 27.12.2026», «Dezember 2026».
  const ohneTag = (ms) => tagKurz(ms).slice(3);
  const wochenNummer = (b) => tn()?.woche?.von?.(b.vonMs + 3 * TAG)?.kw || "";
  function balkenKurz(art, b) {
    const d = new Date(b.vonMs);
    if (art === "wochen") return `KW ${wochenNummer(b)}`;
    if (art === "monate") return `${MONAT_KURZ[d.getMonth()]} ${d.getFullYear()}`;
    return tagKurz(b.vonMs);
  }
  // Von wann bis wann eine Woche geht: «21.12. – 27.12.2026».
  const wochenSpanne = (b) => `${ohneTag(b.vonMs)} – ${datumText(b.bisMs - 1).slice(3)}`;
  function balkenLang(art, b) {
    const d = new Date(b.vonMs);
    if (art === "wochen") return `KW ${wochenNummer(b)} · ${wochenSpanne(b)}`;
    if (art === "monate") return `${MONAT[d.getMonth()]} ${d.getFullYear()}`;
    return datumText(b.vonMs);
  }

  // Die gewählten kurz, aneinander hängende zusammen: «Mo 30.11. – Mi 02.12.,
  // Sa 05.12.».
  function balkenText(f, gewaehlt) {
    const stuecke = [];
    f.balken.forEach((b, i) => {
      if (!gewaehlt.includes(b)) return;
      const letztes = stuecke[stuecke.length - 1];
      if (letztes && letztes.bis === i - 1) letztes.bis = i;
      else stuecke.push({ von: i, bis: i });
    });
    const kurz = (i) => balkenKurz(f.art, f.balken[i]);
    return stuecke.map(({ von, bis }) => (von === bis ? kurz(von) : `${kurz(von)} – ${kurz(bis)}`)).join(", ");
  }

  /*
   * Wie heisst, was gerade zählt? Überall dieselben Wörter:
   *
   *   titel     über den Zahlen: «Letzte 14 Tage», «Heute», «KW 52», der
   *             Name des Turniers
   *   dazu      klein darunter: die Daten dazu, und der Filter
   *   gespielt  über den Spielern: «Zuletzt gespielt», «Gespielt am …»
   *   wo        in der Zeile darunter: die Tage (wenn sie nicht schon im
   *             Titel stehen) und der Filter
   *   kurz      hinter einem Titel: «14 Tage», «Mo 29.12.», «nur Wochencup»
   *   satz      der Anfang eines Satzes, das Verb kommt dazu: «In den letzten
   *             14 Tagen hat im Wochencup niemand gespielt.»
   */
  function aktivWorte(f, jetzt = Date.now()) {
    const w = AKTIV_ARTEN[f.art];
    const { t, balken } = f;
    const gewaehlt = balken.filter((b) => aktivSicht.wahl.has(b.vonMs));
    const imTurnier = !t ? "" : istWochencup(t) ? `im ${t.name}` : `im Turnier «${t.name}»`;
    const [, , quelle, imSatz] = AKTIV_QUELLEN.find(([art]) => art === aktivSicht.quelle) || ["", "", t?.name || "", t ? `${imTurnier} ` : ""];
    const hier = balken.findIndex((b) => b.vonMs <= jetzt && jetzt < b.bisMs);
    const i = balken.indexOf(gewaehlt[0]);
    const n = gewaehlt.length;
    const mit = (...teile) => teile.filter(Boolean).join(" · ");
    let titelText = `Letzte ${balken.length} ${w.wort}`;
    let daten = balkenText(f, balken);
    let gespielt = "Zuletzt gespielt";
    let wo = titelText;
    let kurz = `${balken.length} ${w.wort}`;
    let vorne = `In den letzten ${balken.length} ${w.dativ}`;
    if (!n && t) {
      titelText = t.name;
      wo = "";
      kurz = "";
      vorne = `I${imTurnier.slice(1)}`;
    } else if (n === 1) {
      const b = gewaehlt[0];
      const lang = balkenLang(f.art, b);
      const benannt = i === hier ? w.jetzt : hier > 0 && i === hier - 1 ? w.davor : "";
      kurz = balkenKurz(f.art, b);
      titelText = benannt || (f.art === "wochen" ? kurz : lang);
      daten = benannt ? lang : f.art === "wochen" ? wochenSpanne(b) : "";
      gespielt = f.art === "tage" ? `Gespielt am ${lang}` : f.art === "wochen" ? `Gespielt in ${kurz}` : `Gespielt im ${lang}`;
      wo = f.art === "wochen" ? wochenSpanne(b) : "";
      vorne = w.diesem;
    } else if (n) {
      kurz = `${n} ${w.wort}`;
      titelText = hier >= 0 && i + n - 1 === hier && gewaehlt[n - 1] === balken[hier] ? `Letzte ${kurz}` : kurz;
      daten = balkenText(f, gewaehlt);
      gespielt = `Gespielt ${w.an} ${n} ${w.dativ}`;
      wo = daten;
      vorne = w.diesen;
    }
    // Der Name des Turniers steht schon da.
    const satzWer = !n && t ? "" : imSatz;
    return {
      titel: titelText,
      dazu: mit(daten, !n && t ? "" : quelle),
      gespielt,
      wo: mit(wo, quelle),
      kurz: mit(kurz, quelle),
      satz: (verb, rest) => `${vorne} ${verb} ${satzWer}${rest}`,
      // «Keine neuen Rekorde im Wochencup in den letzten 14 Tagen.»
      ende: `${satzWer}${vorne[0].toLocaleLowerCase("de")}${vorne.slice(1)}`,
    };
  }

  // «vor 3 min», «heute 20:14», «gestern 20:14», «Mi 02.12., 20:14».
  function vorText(ms, jetzt = Date.now()) {
    const her = jetzt - ms;
    if (her < MINUTE) return "gerade eben";
    if (her < STUNDE) return `vor ${Math.floor(her / MINUTE)} min`;
    return tagUndZeit(ms, jetzt);
  }
  function tagUndZeit(ms, jetzt = Date.now()) {
    const tag = tagesAnfang(ms);
    const heute = tagesAnfang(jetzt);
    if (tag === heute) return `heute ${uhrText(ms)}`;
    if (tag === aktivTagDavor(heute)) return `gestern ${uhrText(ms)}`;
    const d = new Date(ms);
    return `${WOCHENTAG[d.getDay()]} ${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}., ${uhrText(ms)}`;
  }
  function aktivTagDavor(tag) {
    const d = new Date(tag);
    d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  // Die Überschrift eines Tages in der Liste.
  function tagName(tag, jetzt = Date.now()) {
    const heute = tagesAnfang(jetzt);
    if (tag === heute) return "Heute";
    if (tag === aktivTagDavor(heute)) return "Gestern";
    const d = new Date(tag);
    return `${WOCHENTAG_LANG[d.getDay()]}, ${d.getDate()}. ${MONAT[d.getMonth()]}`;
  }

  // Ein Kreis mit dem Anfang des Namens, je Name immer in derselben Farbe.
  function aktivBild(schluessel, name) {
    let h = 0;
    for (const zeichen of schluessel) h = (h * 31 + zeichen.codePointAt(0)) % 360;
    const teile = String(name || "?").trim().split(/\s+/).filter(Boolean);
    const kurz = teile.length > 1 ? `${[...teile[0]][0]}${[...teile[1]][0]}` : [...(teile[0] || "?")][0];
    const bild = el("span", "adm-aktiv-bild", kurz.toLocaleUpperCase("de"));
    bild.style.setProperty("--adm-farbe", `hsl(${h} 42% 40%)`);
    bild.setAttribute("aria-hidden", "true");
    return bild;
  }

  function aktivMarke(r) {
    if (!r.rekord && !r.bestwert) return null;
    const art = r.rekord ? "rekord" : "bestwert";
    const marke = el("span", `adm-aktiv-marke ist-${art}`, r.rekord ? "Rekord" : "Bestwert");
    return marke;
  }

  // Ein Spiel ohne Bestenliste hat kein Bild aus einer Runde: seine Kachel,
  // wo es eine gibt (mini-games.js, zweiBild) – sonst sein erster Buchstabe.
  function aktivSpielBild(spiel, klasse) {
    const ohne = mini()?.zweiBild?.(spiel) ?? null;
    if (ohne === "") {
      const flaeche = el("span", `${klasse} ist-ohne-bild`, titel(spiel).slice(0, 1));
      flaeche.setAttribute("aria-hidden", "true");
      return flaeche;
    }
    const bild = el("img", klasse);
    bild.alt = "";
    bild.loading = "lazy";
    bild.decoding = "async";
    bild.addEventListener("error", () => bild.remove(), { once: true });
    bild.src = ohne || mini()?.bildPfad?.(spiel, "klein") || "";
    return bild;
  }

  const punkteText = (spiel, punkte) => `${punkte} ${einheit(spiel)}`;

  // Eine Dauer als grosse Zahl, die Einheiten klein dahinter: 41 min, 4 h 12 min.
  function dauerGross(ms) {
    const stark = el("strong");
    dauerText(ms).split(" ").forEach((teil, i) => {
      if (/^\d+$/.test(teil)) stark.append(i ? " " : "", teil);
      else if (teil === "–") stark.append(teil);
      else stark.append(el("small", "", teil));
    });
    return stark;
  }

  /*
   * Die Nutzung der Datenbank (netlify/functions/nutzung.mjs): Lese-,
   * Schreib- und Löschvorgänge je Tag, wie in der Firebase-Konsole. Gefragt
   * wird beim Aufbau, wenn die Zahlen älter als NUTZUNG_ALT sind, und mit
   * «Neu laden»; dazwischen merkt sich der Tab sie (sessionStorage). Das
   * kostet keinen einzigen Lesevorgang in Firestore – die Zahlen kommen aus
   * Cloud Monitoring.
   */
  const NUTZUNG_ADRESSE = "/api/nutzung";
  const NUTZUNG_ALT = 10 * MINUTE;
  const NUTZUNG_SPEICHER = "mini.admin.nutzung";
  const NUTZUNG_ARTEN = [["lesen", "Lesen", "gelesen"], ["schreiben", "Schreiben", "geschrieben"], ["loeschen", "Löschen", "gelöscht"]];
  // { zeitMs, daten } – oder statt daten: fehlt (keine Function, etwa
  // lokal), fehler (mit einrichten, wenn in Netlify etwas fehlt).
  let nutzungStand = null;

  function nutzungGemerkt() {
    if (nutzungStand) return nutzungStand;
    try {
      const roh = JSON.parse(sessionStorage.getItem(NUTZUNG_SPEICHER) || "null");
      if (roh?.zeitMs > 0 && Array.isArray(roh.daten?.tage)) return roh;
    } catch { /* dann eben neu */ }
    return null;
  }

  // Fragen zwei Bereiche zugleich (Aktivität, Anti-Cheat), geht eine Frage.
  let nutzungUnterwegs = null;
  function nutzungLaden(nutzer, mehr = {}) {
    if (!nutzungUnterwegs) nutzungUnterwegs = nutzungHolen(nutzer, mehr).finally(() => { nutzungUnterwegs = null; });
    return nutzungUnterwegs;
  }

  async function nutzungHolen(nutzer, { ganz = false } = {}) {
    const vorher = nutzungGemerkt();
    if (!ganz && vorher?.daten && Date.now() - vorher.zeitMs < NUTZUNG_ALT) {
      nutzungStand = vorher;
      return vorher;
    }
    let neu;
    try {
      const token = await nutzer?.getIdToken?.();
      if (!token) throw new Error("Ohne Anmeldung gibt es keine Zahlen.");
      const antwort = await fetch(NUTZUNG_ADRESSE, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      let daten = null;
      try { daten = JSON.parse(await antwort.text()); } catch { daten = null; }
      if (antwort.ok && Array.isArray(daten?.tage)) neu = { zeitMs: Date.now(), daten };
      // Keine Function (lokal, ein Deploy von vorher): eine Seite statt JSON.
      else if (antwort.status === 404 || !daten) neu = { zeitMs: Date.now(), fehlt: true };
      else neu = { zeitMs: Date.now(), fehler: String(daten.fehler || `Antwort ${antwort.status}`), einrichten: Boolean(daten.einrichten) };
    } catch (fehler) {
      neu = { zeitMs: Date.now(), fehler: fehlerText(fehler) };
    }
    // Ging es diesmal nicht, bleiben die letzten Zahlen stehen – mit Hinweis.
    if (!neu.daten && vorher?.daten && !neu.fehlt) neu = { ...vorher, nichtNeu: neu.fehler || "" };
    nutzungStand = neu;
    if (neu.daten && !neu.nichtNeu) {
      try { sessionStorage.setItem(NUTZUNG_SPEICHER, JSON.stringify(neu)); } catch { /* nur für diese Seite */ }
    }
    return neu;
  }

  // 27’461 – das Schweizer Tausenderzeichen, in jedem Browser dasselbe
  // (toLocaleString gibt je nach Browser ’ oder ').
  const zahlText = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "’");

  // Der Tag des Kontingents («2026-12-06», pazifische Zeit) als «So 6.12.».
  function kontingentTag(tag) {
    const [j, m, t] = String(tag).split("-").map(Number);
    const d = new Date(Date.UTC(j, m - 1, t));
    return `${WOCHENTAG[d.getUTCDay()]} ${t}.${m}.`;
  }

  // Wann der Tag des Kontingents begann und wann der nächste beginnt – in
  // unserer Zeit. Die Zeitzonen wechseln zur vollen Stunde.
  function kontingentGrenzen(zone, jetzt = Date.now()) {
    let format;
    try {
      format = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
    } catch { return null; }
    const heute = format.format(new Date(jetzt));
    let seit = Math.floor(jetzt / STUNDE) * STUNDE;
    for (let i = 0; i < 26 && format.format(new Date(seit - STUNDE)) === heute; i += 1) seit -= STUNDE;
    let neu = Math.ceil((jetzt + 1) / STUNDE) * STUNDE;
    for (let i = 0; i < 26 && format.format(new Date(neu)) === heute; i += 1) neu += STUNDE;
    return { seit, neu };
  }

  function baueAktivitaet(stand, neuLaden, { nutzer = null, ganz = false } = {}) {
    aktivAus();
    holeToken = async () => (await nutzer?.getIdToken?.()) || "";
    // Eine Auswertung hat nur, wer in einer Bestenliste steht.
    const hatAuswertung = (schluessel) => stand.alle.some((e) => schluesselVon(e.name) === schluessel);
    // Ein Bereich zum Aufklappen wie Wochencup, Turniere, Spiele und Spieler
    // (klappBlock), zuerst zugeklappt. Im Kopf steht an der Stelle der Zahl,
    // wer gerade was spielt oder wer zuletzt – auch zugeklappt. (Bis zum
    // 10. Dezember 2026 stand die Aktivität immer offen da.)
    const bereich = klappBlock("aktivitaet", "Aktivität", "adm-aktiv");
    const { block: box, zahl: lage } = bereich;
    lage.classList.add("adm-aktiv-lage");
    const leute = new Set(stand.alle.map((e) => schluesselVon(e.name))).size;
    const gesamt = el("p", "adm-aktiv-gesamt",
      `Insgesamt ${zahlWort(leute, "Spieler", "Spieler")} · ${zahlWort(stand.alle.length, "Eintrag", "Einträge")} · ${zahlWort(rundenVon(stand.alle), "Runde", "Runden")}`);
    const inhalt = el("div", "adm-aktiv-inhalt");
    inhalt.append(el("p", "adm-hinweis", "Die Runden der letzten Tage werden geladen..."));
    const live = el("section", "adm-aktiv-kasten adm-live");
    live.hidden = true;
    const liveUeber = el("h3", "adm-aktiv-ueber adm-live-ueber");
    liveUeber.append(el("span", "adm-aktiv-puls"), "Jetzt live");
    const liveListe = el("ul", "adm-live-liste");
    live.append(liveUeber, liveListe);
    bereich.inhalt.append(gesamt, live, inhalt);

    let gelesen = null;
    // Die letzte Runde (aktivZuletzt), für den Kopf – und wer gerade spielt
    // (aktivLive).
    let zuletzt = null;
    let liveJetzt = [];
    let fehler = "";
    let uhr = 0;
    let aus = () => {};
    let liveAus = () => {};
    let turniereAus = () => {};
    const mein = {};
    aktivZug = mein;
    const meins = () => aktivZug === mein;
    aktivAus = () => {
      window.clearInterval(uhr);
      aus();
      aus = () => {};
      liveAus();
      turniereAus();
      if (meins()) aktivZug = null;
      aktivAus = () => {};
    };

    // Der Filter wird einmal gebaut und bleibt stehen; alles andere baut
    // zeichne() neu.
    const filter = baueFilter();
    const oben = el("div", "adm-aktiv-oben");
    const raster = el("div", "adm-aktiv-raster");
    oben.append(filter.kasten);

    // Was neu gebaut wird, nimmt den Fokus nicht mit: Er kehrt dorthin zurück,
    // wo er war (data-fokus) – oder geht dahin, wo ihn einer haben will.
    const fokusHier = () => (inhalt.contains(document.activeElement) ? document.activeElement.dataset.fokus || "" : "");
    function zeichne(fokus = fokusHier()) {
      if (fehler) {
        zeichneLage();
        inhalt.replaceChildren(el("p", "adm-hinweis ist-fehler", `Die Runden der letzten Tage sind nicht zu haben: ${fehler}`));
        return;
      }
      if (!gelesen) return;
      const jetzt = Date.now();
      // Das gewählte Turnier gibt es nicht mehr.
      if (aktivSicht.quelle.startsWith("t:") && stand.turniereGeladen && !aktivTurnier(stand)) {
        aktivSicht.quelle = "alle";
        aktivSicht.wahl.clear();
      }
      const f = aktivFenster(stand, gelesen, jetzt);
      // Nach Mitternacht fällt der älteste Tag weg – auch aus der Wahl.
      if (!f.wartet) {
        const gibt = new Set(f.balken.map((b) => b.vonMs));
        [...aktivSicht.wahl].forEach((b) => { if (!gibt.has(b)) aktivSicht.wahl.delete(b); });
      }
      const da = f.wartet ? { laedt: "Die Turniere werden geladen..." } : vorrat(f);
      const a = da.laedt || da.fehler ? null : aktivRechnen(stand, gelesen, f, { zuordnung: da.zuordnung, jetzt });
      const worte = aktivWorte(f, jetzt);
      zuletzt = aktivZuletzt(stand, gelesen, jetzt);
      zeichneLage();
      filter.zeige(f, jetzt);
      while (filter.kasten.nextSibling) filter.kasten.nextSibling.remove();
      oben.append(zahlenTeil(a, worte, da), balkenTeil(f, a, da, jetzt));
      const seite = el("div", "adm-aktiv-seite");
      seite.append(nutzungTeil(jetzt));
      if (a) seite.append(effizienzTeil(a, worte), hoehepunkteTeil(a, worte, jetzt), neuTeil(a, worte, jetzt), meistTeil(a, worte));
      raster.replaceChildren(spielerTeil(a, worte, da, jetzt), seite);
      if (oben.parentNode !== inhalt) inhalt.replaceChildren(oben, raster);
      if (fokus) inhalt.querySelector(`[data-fokus="${fokus}"]`)?.focus({ preventScroll: true });
    }

    // Etwas anderes im Filter oder andere Balken: Die Listen beginnen wieder
    // vorn, und was vorhin nicht zu lesen war, wird noch einmal versucht.
    function aendere(fokus) {
      aktivSicht.mehr = AKTIV_SEITE;
      aktivSicht.rundenBis.clear();
      vorratFehler = "";
      zeichne(fokus);
    }

    /*
     * Was der Filter braucht und noch fehlt: ältere Runden (aktivAelter) und
     * die Einträge der Turniere (aktivStaende). Bis es da ist, steht das an
     * Stelle der Zahlen; danach zeichnet es sich neu – und schaut wieder
     * hier nach, falls inzwischen etwas anderes gewählt ist.
     */
    let vorratFehler = "";
    let vorratHolt = false;
    let zugeordnet = null;
    // Neuer als das kann ein Eintrag in einem Turnier noch fehlen
    // (aktivZuordnung).
    const gebautMs = Date.now() - 5 * MINUTE;
    function vorrat(f) {
      const aelter = f.vonMs < gelesen.ab || besucheFehlen(f.vonMs);
      const mitTurnieren = aktivBrauchtTurniere();
      const z = zugeordnet;
      const passt = z && z.liste === stand.turniere && z.vonMs <= f.vonMs && z.bisMs >= f.bisMs;
      if (!aelter && (!mitTurnieren || passt)) return { zuordnung: mitTurnieren ? z.zuordnung : null };
      if (vorratFehler) return { fehler: vorratFehler };
      if (!vorratHolt) {
        vorratHolt = true;
        holeVorrat(f, aelter, mitTurnieren)
          .catch((e) => { vorratFehler = fehlerText(e); })
          .then(() => {
            vorratHolt = false;
            if (meins()) zeichne();
          });
      }
      return { laedt: aelter ? "Die früheren Runden werden geladen..." : "Die Einträge der Turniere werden geladen..." };
    }
    async function holeVorrat(f, aelter, mitTurnieren) {
      if (aelter && f.vonMs < gelesen.ab) await aktivAelter(stand, gelesen, f.vonMs);
      if (aelter && besucheFehlen(f.vonMs)) await besucheAelter(f.vonMs);
      if (!mitTurnieren) return;
      const staende = await aktivStaende(stand, f);
      zugeordnet = { liste: stand.turniere, vonMs: f.vonMs, bisMs: f.bisMs, zuordnung: aktivZuordnung(staende, gebautMs) };
    }
    // Steht an Stelle der Zahlen, der Balken und der Spieler, solange etwas
    // fehlt.
    const fehlt = (da) => el("p", `adm-hinweis${da.fehler ? " ist-fehler" : ""}`, da.fehler ? `Das ist gerade nicht zu haben: ${da.fehler}` : da.laedt);

    // Neu zeichnen, ohne jemandem den Fokus unter den Fingern wegzunehmen:
    // Steht er gerade in der Aktivität, wartet es, bis er sie verlässt. Der
    // Knopf im Kopf und der Filter zählen nicht – sie bleiben stehen.
    let wartet = false;
    const imWeg = () => inhalt.contains(document.activeElement) && !filter.kasten.contains(document.activeElement);
    function zeichneBald() {
      if (imWeg()) {
        if (wartet) return;
        wartet = true;
        inhalt.addEventListener("focusout", function weiter() {
          window.setTimeout(() => {
            if (imWeg()) return;
            inhalt.removeEventListener("focusout", weiter);
            wartet = false;
            zeichne();
          }, 0);
        });
        return;
      }
      zeichne();
    }

    /*
     * Der Filter: woher die Runden kommen, und die Schalter für die Zeit. Sie
     * wählen dieselben Balken wie ein Tipp auf einen Balken – «Heute» ist der
     * von heute. «Aufheben» zeigt wieder alles; ob die Balken Tage, Wochen
     * oder Monate sind, bleibt.
     */
    function baueFilter() {
      const kasten = el("section", "adm-aktiv-kasten adm-aktiv-filter");
      const kopf = el("div", "adm-aktiv-teilkopf");
      const quelle = el("select", "adm-feld adm-aktiv-quelle");
      quelle.setAttribute("aria-label", "Welche Runden");
      const weg = knopf("Aufheben", "adm-knopf-text adm-filter-weg", () => {
        aktivSicht.quelle = "alle";
        aktivSicht.wahl.clear();
        aktivSicht.anker = 0;
        aendere();
        quelle.focus({ preventScroll: true });
      });
      kopf.append(el("h3", "adm-aktiv-ueber", "Filter"), weg);
      quelle.addEventListener("change", () => {
        // Ein einzelnes Turnier hat seine eigenen Balken.
        if (quelle.value.startsWith("t:") || aktivSicht.quelle.startsWith("t:")) {
          aktivSicht.wahl.clear();
          aktivSicht.anker = 0;
        }
        aktivSicht.quelle = quelle.value;
        aendere();
      });
      const zeit = el("div", "adm-filter-tiers adm-aktiv-zeit");
      zeit.setAttribute("role", "group");
      zeit.setAttribute("aria-label", "Welche Zeit");
      kasten.append(kopf, quelle, zeit);

      // Die Turniere, die schon begonnen haben, die neuesten zuerst.
      let stehen = "";
      function auswahl(jetzt) {
        const lage = (t) => tn()?.lage?.(t, jetzt) || "laeuft";
        const da = stand.turniere.filter((t) => lage(t) !== "geplant").sort((a, b) => b.startMs - a.startMs);
        const text = (t) => {
          const w = istWochencup(t) ? tn()?.woche?.aus?.(t.id) : null;
          return `${w ? `${w.kurz} · ${w.tage}` : t.name}${lage(t) === "laeuft" ? " · läuft" : ""}`;
        };
        const gruppen = [
          ["", AKTIV_QUELLEN.map(([wert, wort]) => [wert, wort])],
          ["Eine Woche des Wochencups", da.filter(istWochencup).map((t) => [`t:${t.id}`, text(t)])],
          ["Ein Turnier", da.filter((t) => !istWochencup(t)).map((t) => [`t:${t.id}`, text(t)])],
        ];
        // Von vorhin gewählt, aber noch nicht geladen.
        if (!gruppen.some(([, liste]) => liste.some(([wert]) => wert === aktivSicht.quelle))) gruppen[0][1].push([aktivSicht.quelle, "Wird geladen..."]);
        const neu = JSON.stringify(gruppen);
        if (neu !== stehen) {
          stehen = neu;
          quelle.replaceChildren(...gruppen.filter(([, liste]) => liste.length).flatMap(([wort, liste]) => {
            const optionen = liste.map(([wert, name]) => new Option(name, wert));
            if (!wort) return optionen;
            const gruppe = el("optgroup");
            gruppe.label = wort;
            gruppe.append(...optionen);
            return [gruppe];
          }));
        }
        quelle.value = aktivSicht.quelle;
      }

      // Welche Schalter es gibt: der laufende Balken, der davor, die letzten
      // paar – und alle, die dastehen.
      function zeiten(f, jetzt) {
        const w = AKTIV_ARTEN[f.art];
        const hier = f.balken.findIndex((b) => b.vonMs <= jetzt && jetzt < b.bisMs);
        const von = (i, bis) => f.balken.slice(i, bis).map((b) => b.vonMs);
        const liste = [];
        if (hier >= 0) liste.push([w.jetzt, von(hier, hier + 1)]);
        if (hier > 0) liste.push([w.davor, von(hier - 1, hier)]);
        if (hier >= w.letzte) liste.push([`${w.letzte} ${w.wort}`, von(hier - w.letzte + 1, hier + 1)]);
        const alle = !f.fest ? `${f.balken.length} ${w.wort}` : istWochencup(f.t) ? "Ganze Woche" : "Ganzes Turnier";
        return [...liste, [alle, []]];
      }
      function zeige(f, jetzt) {
        kasten.classList.toggle("ist-gefiltert", aktivGefiltert());
        weg.hidden = !aktivGefiltert();
        auswahl(jetzt);
        zeit.hidden = f.wartet;
        if (f.wartet) return;
        const schalter = zeiten(f, jetzt);
        // Die Schalter selbst bleiben stehen – mit dem Fokus darin.
        while (zeit.childElementCount > schalter.length) zeit.lastChild.remove();
        while (zeit.childElementCount < schalter.length) zeit.append(knopf("", "adm-chip", () => {}));
        schalter.forEach(([wort, wahl], i) => {
          const b = zeit.children[i];
          b.textContent = wort;
          b.setAttribute("aria-pressed", String(wahl.length === aktivSicht.wahl.size && wahl.every((v) => aktivSicht.wahl.has(v))));
          b.onclick = () => {
            aktivSicht.wahl = new Set(wahl);
            aktivSicht.anker = wahl[wahl.length - 1] || 0;
            aendere();
          };
        });
      }
      return { kasten, zeige };
    }

    // Der Kopf: «Mia spielt Liftboy», «Leo: Auge des Sturms · Mia: Liftboy» –
    // sind es viele, nur die Namen. Sonst, wer zuletzt was spielte.
    function zeichneLage() {
      const spielen = liveJetzt.length > 0;
      let satz = "";
      if (liveJetzt.length === 1) satz = `${liveJetzt[0].name} spielt ${titel(liveJetzt[0].spiel)}`;
      else if (spielen && liveJetzt.length <= AKTIV_LIVE_KOPF) satz = liveJetzt.map((s) => `${s.name}: ${titel(s.spiel)}`).join(" · ");
      else if (spielen) satz = mini().spielenSatz(liveJetzt.map((s) => s.name));
      else if (zuletzt) satz = `Zuletzt gespielt: ${zuletzt.wer} · ${titel(zuletzt.game)} · ${vorText(zuletzt.zeitMs)}`;
      else if (gelesen) satz = `In den letzten ${AKTIV_TAGE} Tagen hat niemand gespielt.`;
      if (lage.textContent === satz && lage.classList.contains("ist-jetzt") === spielen) return;
      lage.classList.toggle("ist-jetzt", spielen);
      lage.replaceChildren(...(spielen ? [el("span", "adm-aktiv-puls")] : []), el("span", "", satz));
    }

    // «Jetzt live»: je Spieler ein Feld – wer, was, wie viele Punkte, wo. Die
    // Felder bleiben stehen, es ändern sich nur die Punkte.
    const liveFelder = new Map();
    function liveFeld(s) {
      const feld = el("li", "adm-live-feld");
      feld.dataset.wer = s.schluessel;
      const text = el("div", "adm-live-text");
      const oben = el("div", "adm-live-zeile");
      const wo = el("span", `adm-marke adm-live-wo ist-${s.wo ? "turnier" : "app"}`, s.wo || "App");
      wo.title = s.wo === "Wochencup" ? "Spielt im Wochencup" : s.wo ? `Spielt im Turnier «${s.wo}»` : "Spielt in der App, ausserhalb des Wochencups";
      oben.append(el("strong", "adm-live-name", s.name), wo);
      const unten = el("div", "adm-live-zeile");
      const punkte = el("span", "adm-live-stand");
      unten.append(aktivSpielBild(s.spiel, "adm-live-bild"), el("span", "adm-live-spiel", titel(s.spiel)), punkte);
      text.append(oben, unten);
      feld.append(aktivBild(s.schluessel, s.name), text);
      return { feld, punkte };
    }
    function zeichneLive() {
      live.hidden = !liveJetzt.length;
      const da = new Map(liveJetzt.map((s) => [[s.wo, s.kennung, s.name, s.spiel].join("\n"), s]));
      [...liveFelder.keys()].forEach((k) => { if (!da.has(k)) liveFelder.delete(k); });
      const reihe = [...da].map(([k, s]) => {
        if (!liveFelder.has(k)) liveFelder.set(k, liveFeld(s));
        const { feld, punkte } = liveFelder.get(k);
        // Kurz, damit der Name des Spiels ganz dasteht.
        // In einem Spiel ohne Bestenliste gibt es keine Punkte: wie lange schon.
        punkte.textContent = s.pause ? "Pause" : s.ohne ? dauerText(s.ms) : s.punkte === null ? "" : punkteText(s.spiel, s.punkte);
        punkte.title = s.ohne ? `Spielt ${besuchWie(s).replace("Computer", "mit dem Computer")}, ohne Bestenliste – das steht nur hier` : s.pause ? "Zwischen zwei Runden" : "";
        return feld;
      });
      if (reihe.length !== liveListe.children.length || reihe.some((f, i) => f !== liveListe.children[i])) liveListe.replaceChildren(...reihe);
    }

    // Neue Punkte: nur das Feld. Beginnt oder endet jemand, oder wechselt er
    // das Spiel, auch die Karten unter «Zuletzt gespielt».
    function beiLive(liste) {
      if (!meins()) return;
      const werWas = (l) => JSON.stringify(l.map((s) => [s.schluessel, s.spiel]));
      const anders = werWas(liste) !== werWas(liveJetzt);
      liveJetzt = liste;
      zeichneLive();
      if (!anders) return;
      zeichneLage();
      if (gelesen) zeichneBald();
    }

    // Die Zahlen über das, was im Filter steht – darüber, was das ist.
    function zahlenTeil(a, worte, da) {
      const gruppe = el("section", `adm-aktiv-kasten adm-aktiv-gruppe${aktivGefiltert() ? " ist-gefiltert" : ""}`);
      gruppe.append(el("h3", "adm-aktiv-ueber", worte.titel));
      if (worte.dazu) gruppe.append(el("p", "adm-aktiv-dazu", worte.dazu));
      if (!a) {
        gruppe.append(fehlt(da));
        if (da.fehler) gruppe.append(knopf("Noch einmal", "adm-knopf-klein adm-knopf-hell", () => aendere()));
        return gruppe;
      }
      const z = a.zahlen;
      const reihe = el("div", "adm-aktiv-zahlen");
      [
        [el("strong", "", String(z.spieler)), "Spieler"],
        [el("strong", "", String(z.runden)), z.runden === 1 ? "Runde" : "Runden"],
        [dauerGross(z.ms), "Spielzeit"],
      ].forEach(([wert, wort]) => {
        const zahl = el("div", "adm-aktiv-zahl");
        zahl.append(wert, el("span", "", wort));
        reihe.append(zahl);
      });
      gruppe.append(reihe);
      // Wer gespielt hat, die zuletzt zuerst – ein Tipp öffnet die Auswertung.
      if (z.leute.length) {
        const leute = el("div", "adm-aktiv-leute");
        z.leute.slice(0, AKTIV_LEUTE).forEach((p) => {
          const b = el("button", "adm-aktiv-kopfknopf");
          b.type = "button";
          b.title = `${p.name} · ${vorText(p.zuletzt)}`;
          b.setAttribute("aria-label", `Auswertung von ${p.name}`);
          b.disabled = !hatAuswertung(p.schluessel);
          b.append(aktivBild(p.schluessel, p.name));
          b.addEventListener("click", () => zeigeAuswertung(stand, p.schluessel, neuLaden));
          leute.append(b);
        });
        if (z.leute.length > AKTIV_LEUTE) leute.append(el("span", "adm-aktiv-leute-mehr", `+${z.leute.length - AKTIV_LEUTE}`));
        gruppe.append(leute);
      }
      return gruppe;
    }

    // Die Spielzeit: ein Balken je Tag, je Woche oder je Monat – der Schalter
    // oben rechts –, der laufende ganz rechts. Beschriftet sind nur er und
    // der längste; alles andere sagt der Hinweis über dem Balken (Zeiger oder
    // Fokus) und sein Name für Vorleser.
    //
    // Ein Tipp wählt einen Balken, und die ganze Aktivität zeigt nur noch ihn
    // (noch einmal: alle). Mehrere: mit Ctrl oder ⌘ dazu oder ab, mit Shift
    // von–bis – und wo es keine Tasten gibt, schaltet «Mehrere Tage» jeden
    // Tipp aufs Dazuwählen.
    // Kommt nach dem Ctrl+Klick am Mac (Kontextmenü) doch noch ein Klick,
    // zählt er nicht. Jeder neue Druck gibt wieder frei.
    let ohneKlick = false;
    // Über Wochen und Monate sind es viele Stunden: kurz genug für die Säule.
    const dauerKurz = (ms) => (ms < STUNDE ? dauerText(ms) : `${ms < 10 * STUNDE ? String(Math.round(ms / (STUNDE / 10)) / 10).replace(".", ",") : Math.round(ms / STUNDE)} h`);
    function balkenTeil(f, a, da, jetzt) {
      const { wahl } = aktivSicht;
      const w = AKTIV_ARTEN[f.art];
      const figur = el("figure", "adm-aktiv-kasten adm-aktiv-tage");
      const unter = el("figcaption", "adm-aktiv-ueber adm-tage-kopf");
      const arten = el("div", "adm-filter-tiers adm-tage-arten");
      arten.setAttribute("role", "group");
      arten.setAttribute("aria-label", "Ein Balken je Tag, Woche oder Monat");
      Object.entries(AKTIV_ARTEN).forEach(([art, { wort, je }]) => {
        const b = knopf(wort, "adm-chip", () => {
          if (f.art === art) return;
          aktivSicht.art = art;
          aktivSicht.wahl.clear();
          aktivSicht.anker = 0;
          aendere(`art-${art}`);
        });
        b.dataset.fokus = `art-${art}`;
        b.dataset.art = art;
        b.setAttribute("aria-pressed", String(f.art === art));
        b.disabled = f.fest && f.art !== art;
        b.title = b.disabled ? "Dieses Turnier ist kurz: Hier steht jeder seiner Tage." : `Ein Balken je ${je}`;
        arten.append(b);
      });
      unter.append(el("span", "", `Spielzeit je ${w.je}${f.art === "wochen" ? " (KW)" : ""}`), arten);
      figur.append(unter);
      if (!a) {
        const leer = fehlt(da);
        leer.classList.add("adm-tage-laedt");
        figur.append(leer);
        return figur;
      }
      const mehrfach = el("button", "adm-tage-mehrere", w.mehrere);
      mehrfach.type = "button";
      mehrfach.dataset.fokus = "mehrere";
      mehrfach.title = `Eingeschaltet wählt jeder Tipp ${f.art === "tage" ? "einen Tag" : f.art === "wochen" ? "eine Woche" : "einen Monat"} dazu oder ab – wie mit gedrückter Ctrl- oder ⌘-Taste.`;
      mehrfach.setAttribute("aria-pressed", String(aktivSicht.mehrfach));
      mehrfach.addEventListener("click", () => {
        aktivSicht.mehrfach = !aktivSicht.mehrfach;
        mehrfach.setAttribute("aria-pressed", String(aktivSicht.mehrfach));
      });
      const reihe = el("div", `adm-tage${wahl.size ? " hat-wahl" : ""} ist-${f.art}`);
      reihe.style.setProperty("--adm-n", a.balken.length);
      const frei = () => { ohneKlick = false; };
      reihe.addEventListener("pointerdown", frei, true);
      reihe.addEventListener("keydown", frei, true);
      reihe.setAttribute("role", "group");
      reihe.setAttribute("aria-label", `Spielzeit je ${w.je}. Ein Tipp auf einen Balken zeigt in der ganzen Aktivität nur ihn; mit Ctrl, ⌘ oder «${w.mehrere}» mehrere, mit Shift von bis.`);
      const waehle = (t, { mehr = false, spanne = false } = {}) => {
        const hier = a.balken.indexOf(t);
        const dort = spanne ? a.balken.findIndex((x) => x.vonMs === aktivSicht.anker) : -1;
        if (dort >= 0) {
          if (!mehr) wahl.clear();
          for (let i = Math.min(hier, dort); i <= Math.max(hier, dort); i += 1) wahl.add(a.balken[i].vonMs);
        } else {
          if (mehr) {
            if (wahl.has(t.vonMs)) wahl.delete(t.vonMs);
            else wahl.add(t.vonMs);
          } else if (wahl.size === 1 && wahl.has(t.vonMs)) wahl.clear();
          else {
            wahl.clear();
            wahl.add(t.vonMs);
          }
          aktivSicht.anker = t.vonMs;
        }
        aendere(`balken-${t.vonMs}`);
      };
      const tipp = el("div", "adm-tage-tipp");
      tipp.hidden = true;
      tipp.setAttribute("aria-hidden", "true");
      const tippWert = el("strong");
      const tippText = el("span");
      tipp.append(tippWert, tippText);
      const mitMs = a.balken.some((t) => t.ms > 0);
      const groesse = (t) => (mitMs ? t.ms : t.runden);
      const max = Math.max(1, ...a.balken.map(groesse));
      const zeige = (knopfHier, t) => {
        tippWert.textContent = t.runden ? dauerText(t.ms) : "nicht gespielt";
        tippText.textContent = `${balkenLang(f.art, t)}${t.runden ? ` · ${zahlWort(t.runden, "Runde", "Runden")} · ${zahlWort(t.wer.size, "Spieler", "Spieler")}` : ""}`;
        tipp.hidden = false;
        const breit = figur.clientWidth;
        const halb = tipp.offsetWidth / 2;
        const mitte = knopfHier.offsetLeft + knopfHier.offsetWidth / 2;
        tipp.style.left = `${Math.round(Math.min(Math.max(mitte, halb + 4), breit - halb - 4))}px`;
        const balkenHier = knopfHier.querySelector(".adm-tag-balken");
        const oben = balkenHier.getBoundingClientRect().top - figur.getBoundingClientRect().top;
        tipp.style.top = `${Math.round(Math.max(oben - 6, tipp.offsetHeight + 4))}px`;
      };
      const verstecke = () => { tipp.hidden = true; };
      // Unter der Säule zwei Zeilen: «Mo» und «29.», die Kalenderwoche «52»
      // und «21.12.», «Dez» und «2026». Am Handy bleibt die erste.
      const beschriftung = (t) => {
        const d = new Date(t.vonMs);
        const name = el("span", "adm-tag-name");
        const datum = el("span", "adm-tag-datum");
        if (f.art === "wochen") {
          name.textContent = String(wochenNummer(t));
          datum.textContent = `${d.getDate()}.${d.getMonth() + 1}.`;
        } else if (f.art === "monate") {
          name.textContent = MONAT[d.getMonth()].slice(0, 3);
          datum.textContent = String(d.getFullYear());
        } else {
          name.textContent = WOCHENTAG[d.getDay()];
          datum.textContent = `${d.getDate()}.`;
        }
        return [name, datum];
      };
      a.balken.forEach((t) => {
        const heute = t.vonMs <= jetzt && jetzt < t.bisMs;
        const spaeter = t.vonMs > jetzt;
        const gewaehlt = wahl.has(t.vonMs);
        const tag = el("button", `adm-tag${heute ? " ist-heute" : ""}${t.runden ? "" : " ist-leer"}`);
        tag.type = "button";
        tag.dataset.tag = String(t.vonMs);
        tag.dataset.fokus = `balken-${t.vonMs}`;
        // Ein Tag des Turniers, der noch kommt.
        tag.disabled = spaeter && !t.runden;
        tag.setAttribute("aria-pressed", String(gewaehlt));
        tag.setAttribute("aria-label", `${balkenLang(f.art, t)}: ${t.runden ? `${dauerText(t.ms)}, ${zahlWort(t.runden, "Runde", "Runden")}, ${zahlWort(t.wer.size, "Spieler", "Spieler")}` : spaeter ? "kommt noch" : "nicht gespielt"}`);
        const saeule = el("span", "adm-tag-saeule");
        const balken = el("span", "adm-tag-balken");
        const anteil = groesse(t) / max;
        // Der längste ist 78 % hoch (styles.css), darüber steht seine Zahl.
        balken.style.height = groesse(t) > 0 ? `max(3px, ${(anteil * 78).toFixed(1)}%)` : "0";
        if (t.runden && (heute || groesse(t) === max)) balken.append(el("span", "adm-tag-wert", !mitMs ? String(t.runden) : f.art === "tage" ? dauerText(t.ms) : dauerKurz(t.ms)));
        saeule.append(balken);
        tag.append(saeule, ...beschriftung(t));
        // Der Hinweis hilft mit der Maus und mit den Tasten. Nach einem Tipp
        // mit dem Finger steht dasselbe schon in den Zahlen darüber – er
        // bliebe nur über den Schaltern stehen.
        tag.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") zeige(tag, t); });
        tag.addEventListener("pointerleave", verstecke);
        tag.addEventListener("focus", () => { if (tag.matches(":focus-visible")) zeige(tag, t); });
        tag.addEventListener("blur", verstecke);
        tag.addEventListener("click", (e) => {
          if (ohneKlick) {
            ohneKlick = false;
            return;
          }
          waehle(t, { mehr: e.ctrlKey || e.metaKey || aktivSicht.mehrfach, spanne: e.shiftKey });
        });
        // Am Mac ist Ctrl+Klick das Kontextmenü – auch das wählt dazu.
        tag.addEventListener("contextmenu", (e) => {
          if (!e.ctrlKey) return;
          e.preventDefault();
          ohneKlick = true;
          waehle(t, { mehr: true });
        });
        reihe.append(tag);
      });
      const fuss = el("div", "adm-tage-fuss");
      const hinweis = el("p", "adm-tage-hinweis", `Klick: ${w.einer} · Ctrl/⌘: dazu · Shift: von–bis`);
      hinweis.setAttribute("aria-hidden", "true");
      fuss.append(hinweis, mehrfach);
      figur.append(reihe, fuss, tipp);
      return figur;
    }

    function teil(klasse, ueber, rechts = null) {
      const kasten = el("section", `adm-aktiv-kasten adm-aktiv-teil ${klasse}`);
      const k = el("div", "adm-aktiv-teilkopf");
      k.append(el("h3", "adm-aktiv-ueber", ueber));
      if (rechts) k.append(rechts);
      kasten.append(k);
      return kasten;
    }

    // Eine Schalterreihe für etwas, das sich der Tab merkt (ansicht[feld]):
    // wie sortiert ist, was als Aufwand zählt. Nach dem Tipp zeichnet sich
    // die Aktivität neu – oder was nachher sonst tut.
    function wahlSchalter(feld, liste, wort, vorher = () => {}, nachher = zeichne) {
      const reihe = el("div", "adm-filter-tiers adm-klein-wahl");
      reihe.setAttribute("role", "group");
      reihe.setAttribute("aria-label", wort);
      liste.forEach(([wert, text]) => {
        const b = knopf(text, "adm-chip", () => {
          if (ansicht[feld] === wert) return;
          ansicht[feld] = wert;
          merkeAnsicht();
          vorher();
          nachher(`${feld}-${wert}`);
        });
        b.dataset.art = wert;
        b.dataset.fokus = `${feld}-${wert}`;
        b.setAttribute("aria-pressed", String(ansicht[feld] === wert));
        reihe.append(b);
      });
      return reihe;
    }

    function spielerTeil(a, worte, da, jetzt) {
      const zurueck = aktivSicht.wahl.size
        ? knopf(AKTIV_ARTEN[a?.f.art || aktivSicht.art].alle, "adm-knopf-klein adm-knopf-hell adm-aktiv-alle", () => {
          aktivSicht.wahl.clear();
          aktivSicht.anker = 0;
          aendere();
        })
        : null;
      const kasten = teil("adm-aktiv-zuletzt", worte.gespielt, zurueck);
      if (!a) {
        kasten.append(fehlt(da));
        return kasten;
      }
      const leute = aktivJeSpieler(a, liveJetzt, jetzt);
      if (!leute.length) {
        kasten.append(el("p", "adm-hinweis", worte.satz("hat", "niemand gespielt.")));
        return kasten;
      }
      // Was über allen steht: die Tage und der Filter, und wie viel zusammen.
      const { runden, ms } = a.zahlen;
      kasten.append(el("p", "adm-aktiv-wahl",
        [worte.wo, zahlWort(leute.length, "Spieler", "Spieler"), zahlWort(runden, "Runde", "Runden"), dauerText(ms)].filter(Boolean).join(" · ")));
      if (leute.length > 1) {
        const sortieren = el("div", "adm-leute-ordnung");
        sortieren.append(el("span", "adm-leute-wort", "Sortieren"), wahlSchalter("leute", LEUTE_ORDNUNG, "Spieler sortieren nach", () => { aktivSicht.mehr = AKTIV_SEITE; }));
        kasten.append(sortieren);
      }
      const gezeigt = leute.slice(0, aktivSicht.mehr);
      const liste = el("div", "adm-spielerliste");
      gezeigt.forEach((p) => liste.append(spielerKarte(p, a, jetzt)));
      kasten.append(liste);
      const rest = leute.length - gezeigt.length;
      if (rest > 0) {
        kasten.append(knopf(`Weitere ${Math.min(rest, AKTIV_SEITE)} von ${rest}`, "adm-knopf-hell adm-aktiv-mehr", () => {
          aktivSicht.mehr += AKTIV_SEITE;
          zeichne();
        }));
      }
      return kasten;
    }

    // Wann: «seit 20:09», «gestern 21:36 – 23:25» – oder über mehrere Tage
    // «zuletzt heute 20:38 · an 3 Tagen».
    function spielerZeit(p, jetzt) {
      const tage = p.jeTag.size;
      const an = tage > 1 ? ` · an ${tage} Tagen` : "";
      if (p.seitMs) return `seit ${uhrText(p.seitMs)}${an}`;
      if (tage > 1) return `zuletzt ${vorText(p.bisMs, jetzt)}${an}`;
      const von = tagUndZeit(p.vonMs, jetzt);
      // Die Spanne bricht nicht am Strich um.
      return uhrText(p.vonMs) === uhrText(p.bisMs) ? von : `${von}\u00a0– ${uhrText(p.bisMs)}`;
    }

    // Die Balken klein, wie oben: wann dieser Name wie lange spielte.
    function spielerTage(p, a, jetzt) {
      const streifen = el("div", `adm-spieler-tage${aktivSicht.wahl.size ? " hat-wahl" : ""}`);
      streifen.style.setProperty("--adm-n", a.balken.length);
      streifen.setAttribute("aria-hidden", "true");
      const groesse = (d) => d.ms || d.runden * 1000;
      const max = Math.max(1, ...[...p.jeBalken.values()].map(groesse));
      a.balken.forEach((t) => {
        const d = p.jeBalken.get(t.vonMs);
        const tag = el("span", `adm-spieler-tag${t.vonMs <= jetzt && jetzt < t.bisMs ? " ist-heute" : ""}${aktivSicht.wahl.has(t.vonMs) ? " ist-gewaehlt" : ""}`);
        if (d) {
          const balken = el("span", "adm-spieler-tagbalken");
          balken.style.height = `max(3px, ${((groesse(d) / max) * 100).toFixed(1)}%)`;
          tag.append(balken);
          tag.title = `${balkenLang(a.f.art, t)}: ${dauerText(d.ms)}, ${zahlWort(d.runden, "Runde", "Runden")}`;
        } else tag.classList.add("ist-leer");
        streifen.append(tag);
      });
      return streifen;
    }

    // Zugeklappt: das letzte Spiel, mit der Uhrzeit seiner letzten Runde –
    // «Wasserläufer · 09:14». Der Tag steht schon in der Zeile darüber
    // (spielerZeit: «gestern 17:59 – 18:10», «zuletzt Mo 07.12., 20:38»).
    // Wer gerade spielt: das Spiel, in dem er ist – «Liftboy · jetzt».
    function spielerLetztes(p) {
      const r = p.runden[p.runden.length - 1];
      const spiel = p.gerade?.spiel || r.game;
      const z = el("span", "adm-spieler-letztes");
      z.append(aktivSpielBild(spiel, "adm-spieler-letztesbild"), el("span", "adm-spieler-letztesname", titel(spiel)), el("span", "adm-spieler-letzteszeit", p.gerade ? "jetzt" : uhrText(r.zeitMs)));
      return z;
    }

    /*
     * Eine Karte je Name, zugeklappt: nur der Kopf – Name, wann, das letzte
     * Spiel mit Uhrzeit, Runden und Spielzeit der gewählten Tage. Ein Tipp
     * auf den Kopf klappt auf, was dahinter steht: die Tage klein, die
     * gespielten Spiele mit Bestwert und Rekord, «… Runden zeigen» (das
     * zweite Aufklappen, jede Runde für sich) und der Weg zur Auswertung.
     * Was offen ist, bleibt offen, wenn die Liste neu gezeichnet wird
     * (aktivSicht.offen, aktivSicht.auf).
     */
    function spielerKarte(p, a, jetzt) {
      const offenKarte = aktivSicht.offen.has(p.schluessel);
      const karte = el("article", `adm-spieler${p.gerade ? " ist-jetzt" : ""}${offenKarte ? " ist-offen" : ""}`);
      karte.dataset.wer = p.schluessel;
      const kennung = p.schluessel.replace(/[^\w-]/g, "_");
      // Der Kopf ist der Knopf – darin nur Text, kein zweiter Knopf.
      const kopfS = el("button", "adm-spieler-kopf");
      kopfS.type = "button";
      const wer = el("span", "adm-spieler-wer");
      const zeile = el("span", "adm-spieler-namezeile");
      zeile.append(el("strong", "adm-spieler-name", p.name));
      if (p.gerade) zeile.append(el("span", "adm-spieler-jetzt", "spielt gerade"));
      wer.append(zeile, el("span", "adm-spieler-zeit", spielerZeit(p, jetzt)), spielerLetztes(p));
      const summe = el("span", "adm-spieler-summe");
      [[String(p.runden.length), p.runden.length === 1 ? "Runde" : "Runden"], [dauerText(p.ms), "Spielzeit"]].forEach(([wert, wort]) => {
        const z = el("span");
        z.append(el("strong", "", wert), el("span", "", wort));
        summe.append(z);
      });
      const pfeil = el("span", "adm-spieler-pfeil");
      pfeil.setAttribute("aria-hidden", "true");
      kopfS.append(aktivBild(p.schluessel, p.name), wer, summe, pfeil);
      const inhalt = el("div", "adm-spieler-inhalt");
      inhalt.id = `adm-spieler-inhalt-${kennung}`;
      kopfS.setAttribute("aria-controls", inhalt.id);
      const klappe = (an) => {
        kopfS.setAttribute("aria-expanded", String(an));
        kopfS.title = an ? `${p.name} zuklappen` : `${p.name} aufklappen: Spiele und Runden`;
        inhalt.hidden = !an;
        karte.classList.toggle("ist-offen", an);
        if (an) aktivSicht.offen.add(p.schluessel); else aktivSicht.offen.delete(p.schluessel);
      };
      kopfS.addEventListener("click", () => klappe(inhalt.hidden));

      const spiele = el("ul", "adm-spieler-spiele");
      p.spiele.forEach((g) => {
        const li = el("li");
        const b = el("button", "adm-spieler-spiel");
        b.type = "button";
        b.dataset.spiel = g.spiel;
        b.append(aktivSpielBild(g.spiel, "adm-spieler-spielbild"), el("span", "adm-spieler-spielname", titel(g.spiel)),
          el("span", "adm-spieler-mal", `${g.runden}×`), el("span", "adm-spieler-best", g.ohne ? dauerText(g.ms) : punkteText(g.spiel, g.bester)));
        const marke = aktivMarke(g);
        if (marke) b.append(marke);
        b.title = `${titel(g.spiel)}: ${zahlWort(g.runden, "Runde", "Runden")}, ${dauerText(g.ms)}, ${g.ohne ? "ohne Bestenliste" : `beste ${punkteText(g.spiel, g.bester)}`}`;
        if (alleSpiele(stand).includes(g.spiel)) b.addEventListener("click", () => zeigeSpielFenster(stand, g.spiel, neuLaden));
        else b.disabled = true;
        li.append(b);
        spiele.append(li);
      });

      // Jede Runde für sich, die neueste zuerst, über mehrere Tage nach
      // Tagen – erst beim Aufklappen gebaut.
      const offen = aktivSicht.auf.has(p.schluessel);
      const auf = el("button", "adm-spieler-auf");
      auf.type = "button";
      const runden = el("ol", "adm-spieler-runden");
      runden.id = `adm-runden-${kennung}`;
      auf.setAttribute("aria-controls", runden.id);
      // Höchstens AKTIV_RUNDEN auf einmal, «Weitere» holt die nächsten.
      const fuelle = () => {
        if (runden.childElementCount) return;
        const bis = aktivSicht.rundenBis.get(p.schluessel) || AKTIV_RUNDEN;
        let tagZuvor = 0;
        p.runden.slice(-bis).reverse().forEach((r) => {
          const tag = tagesAnfang(r.zeitMs);
          if (p.jeTag.size > 1 && tag !== tagZuvor) {
            const anTag = p.jeTag.get(tag);
            runden.append(el("li", "adm-runden-tag", `${tagName(tag, jetzt)} · ${zahlWort(anTag.runden, "Runde", "Runden")} · ${dauerText(anTag.ms)}`));
          }
          tagZuvor = tag;
          const li = el("li", "adm-runde");
          const wann = el("time", "", uhrGenau(r.zeitMs));
          wann.dateTime = new Date(r.zeitMs).toISOString();
          const spiel = el("span", "adm-runde-spiel");
          spiel.append(el("span", "adm-runde-spielname", titel(r.game)));
          const marke = aktivMarke(r);
          if (marke) spiel.append(marke);
          // Mit einem einzelnen Turnier im Filter ist jede daraus – dann
          // steht nur da, welche aus einem Multiplayer kam.
          if (r.quelle && !(a.f.t && r.quelle === "turnier")) spiel.append(woherMarke(r, Boolean(a.f.t)));
          li.append(wann, spiel, el("strong", `adm-runde-punkte${r.ohne ? " ist-ohne" : ""}`, r.ohne ? besuchWie(r) : punkteText(r.game, r.punkte)), el("span", "adm-runde-dauer", rundenDauer(r.ms)));
          runden.append(li);
        });
        const rest = p.runden.length - bis;
        if (rest > 0) {
          const li = el("li", "adm-runden-rest");
          li.append(knopf(`Weitere ${Math.min(rest, AKTIV_RUNDEN)} von ${rest}`, "adm-knopf-hell adm-aktiv-mehr", () => {
            aktivSicht.rundenBis.set(p.schluessel, bis + AKTIV_RUNDEN);
            runden.replaceChildren();
            fuelle();
          }));
          runden.append(li);
        }
      };
      const setze = (an) => {
        auf.setAttribute("aria-expanded", String(an));
        auf.textContent = an ? "Runden ausblenden" : `${zahlWort(p.runden.length, "Runde", "Runden")} zeigen`;
        runden.hidden = !an;
        if (an) { fuelle(); aktivSicht.auf.add(p.schluessel); } else aktivSicht.auf.delete(p.schluessel);
      };
      auf.addEventListener("click", () => setze(runden.hidden));
      setze(offen);
      // Unten rechts der Weg zur Auswertung – früher ein Tipp auf den Namen,
      // der jetzt die Karte auf- und zuklappt.
      const fuss = el("div", "adm-spieler-fuss");
      const auswertung = el("button", "adm-spieler-auswertung", "Auswertung");
      auswertung.type = "button";
      auswertung.title = `Auswertung von ${p.name}`;
      auswertung.addEventListener("click", () => zeigeAuswertung(stand, p.schluessel, neuLaden));
      fuss.append(auf);
      if (hatAuswertung(p.schluessel)) fuss.append(auswertung);
      inhalt.append(spielerTage(p, a, jetzt), spiele, fuss, runden);
      klappe(offenKarte);
      karte.append(kopfS, inhalt);
      return karte;
    }

    // Der Effizienz-Quotient (aktivEffizienz): die ersten EQ_KACHEL auf der
    // Kachel, ein Tipp auf einen Namen oder «Alle … zeigen» öffnet das
    // Fenster mit allen. «Über alles» stellt die ganze Aktivität auf alle
    // Monate ohne Filter.
    // Umgebrochen wird nur zwischen den Angaben, nicht in «7 min».
    const eqAufwandText = (p) => [zahlWort(p.runden, "Versuch", "Versuche"), dauerText(p.ms)].map((s) => s.replaceAll(" ", "\u00a0")).join(" · ");
    const prozentText = (n) => `${Math.round(n)}\u00a0%`;
    const eqFokus = (p) => `eq-${p.schluessel.replace(/[^\w-]/g, "_")}`;
    function effizienzTeil(a, worte) {
      const geheim = el("span", "adm-eq-geheim", "geheim");
      geheim.title = "Nur hier im Adminbereich – kein Spieler sieht das";
      const kasten = teil("adm-aktiv-eq", `Effizienz-Quotient · ${worte.kurz}`, geheim);
      const { liste, zuWenig } = aktivEffizienz(a);
      if (!liste.length) {
        kasten.append(el("p", "adm-hinweis", worte.satz("hat", "niemand gespielt.")));
        return kasten;
      }
      kasten.append(el("p", "adm-aktiv-dazu", "Viel geholt mit wenig Aufwand: 100 heisst, überall das Beste im ersten Versuch."),
        wahlSchalter("aufwand", EQ_AUFWAND, "Was als Aufwand zählt"));
      const reihen = el("ol", "adm-aktiv-liste adm-eq-liste");
      liste.slice(0, EQ_KACHEL).forEach((p) => {
        const li = el("li");
        const b = el("button", "adm-meist adm-eq");
        b.type = "button";
        b.dataset.wer = p.schluessel;
        b.dataset.fokus = eqFokus(p);
        const text = el("span", "adm-meist-name");
        const spur = el("span", "adm-meist-spur");
        const balken = el("span", "adm-meist-balken");
        balken.style.width = `${Math.max(2, p.eq)}%`;
        spur.append(balken);
        text.append(el("span", "adm-meist-titel", p.name), el("strong", "adm-eq-wert", eqText(p.eq)), spur,
          el("span", "adm-eq-unter", `Ergebnis\u00a0${prozentText(p.ergebnis)} · ${eqAufwandText(p)}`));
        b.append(platzMarke(p.platz), text);
        b.setAttribute("aria-label", `Platz ${p.platz}: ${p.name}, Effizienz-Quotient ${eqText(p.eq)}, Ergebnis ${prozentText(p.ergebnis)}, ${eqAufwandText(p)}`);
        b.addEventListener("click", () => zeigeEffizienz(a, worte, { wer: p.schluessel, fokus: eqFokus(p) }));
        li.append(b);
        reihen.append(li);
      });
      const zahl = liste.length + zuWenig.length;
      const alle = knopf(zahl > Math.min(liste.length, EQ_KACHEL) ? `Alle ${zahl} zeigen` : "Genauer ansehen", "adm-knopf-hell adm-aktiv-mehr adm-eq-alle", () => zeigeEffizienz(a, worte));
      alle.dataset.fokus = "eq-alle";
      const fuss = el("div", "adm-eq-fuss");
      fuss.append(alle);
      if (aktivGefiltert() || aktivSicht.art !== "monate") {
        const ganz = knopf("Über alles", "adm-knopf-hell adm-aktiv-mehr adm-eq-ganz", () => {
          aktivSicht.quelle = "alle";
          aktivSicht.art = "monate";
          aktivSicht.wahl.clear();
          aktivSicht.anker = 0;
          aendere("eq-alle");
        });
        ganz.title = "Die ganze Aktivität ohne Filter, über alle Monate";
        fuss.append(ganz);
      }
      kasten.append(reihen, fuss);
      return kasten;
    }

    /*
     * Alle, im Fenster: eine Tabelle zum Sortieren – so steht auch, wer das
     * beste Ergebnis hat, wer am wenigsten Versuche brauchte oder am
     * kürzesten spielte. Ein Tipp auf einen Namen zeigt darunter Spiel für
     * Spiel, woher seine Zahl kommt (wer: der ist schon offen). Darunter, wie
     * gerechnet wird.
     */
    function zeigeEffizienz(a, worte, { wer = "", fokus = "eq-alle" } = {}) {
      const { t } = a.f;
      const offen = new Set(wer ? [wer] : []);
      const fenster = dashFenster({
        titelText: "Effizienz-Quotient",
        unter: [worte.titel, worte.dazu].filter(Boolean).join(" · "),
        // Der Aufwand gilt auch auf der Kachel.
        beimSchliessen: () => { if (meins()) zeichne(fokus); },
      });
      const { karte } = fenster;
      const wahl = el("div", "adm-eq-wahl");
      const hinweis = el("p", "adm-klein");
      const rechnung = el("section", "adm-dash-teil adm-eq-rechnung");
      let stehen = null;

      const tabelle = sortierTabelle("effizienz", [
        { key: "platz", titel: "Platz", zahl: true, wert: (p) => p.platz || 9999, zelle: (p) => (p.platz ? platzMarke(p.platz) : "–") },
        {
          key: "name", titel: "Name", wert: (p) => p.name,
          zelle: (p) => {
            const b = knopf("", "adm-eq-name", () => {
              if (!offen.delete(p.schluessel)) offen.add(p.schluessel);
              tabelle.zeichne();
              karte.querySelector(`[data-fokus="${eqFokus(p)}"]`)?.focus({ preventScroll: true });
            });
            b.dataset.fokus = eqFokus(p);
            b.setAttribute("aria-expanded", String(offen.has(p.schluessel)));
            b.title = offen.has(p.schluessel) ? `${p.name} zuklappen` : `${p.name}: Spiel für Spiel`;
            b.append(el("span", "adm-eq-wer", p.name));
            // Am Handy fehlen die beiden Spalten – dann steht es hier.
            const text = el("span", "adm-eq-zelle");
            text.append(b, el("small", "adm-eq-schmal", eqAufwandText(p)));
            return text;
          },
        },
        { key: "eq", titel: "EQ", zahl: true, ab: true, wert: (p) => p.eq, zelle: (p) => el("strong", "adm-eq-wert", eqText(p.eq)) },
        { key: "ergebnis", titel: "Ergebnis", zahl: true, ab: true, wert: (p) => p.ergebnis, zelle: (p) => prozentText(p.ergebnis) },
        { key: "spiele", titel: "Spiele", zahl: true, ab: true, klasse: "adm-breit", wert: (p) => p.spiele.length, zelle: (p) => (t ? `${p.spiele.length} von ${stehen.teile}` : String(p.spiele.length)) },
        { key: "runden", titel: "Versuche", zahl: true, klasse: "adm-breit", wert: (p) => p.runden },
        { key: "zeit", titel: "Spielzeit", zahl: true, klasse: "adm-breit", wert: (p) => p.ms, zelle: (p) => dauerText(p.ms) },
      ], {
        standard: { key: "platz", ab: false },
        klasse: "adm-eq-tabelle",
        zeile: (p, tr, body) => {
          tr.dataset.wer = p.schluessel;
          tr.classList.toggle("ist-ohne", !p.platz);
          if (!offen.has(p.schluessel)) return;
          tr.classList.add("ist-offen");
          const dazu = el("tr", "adm-eq-mehr");
          const zelle = el("td");
          zelle.colSpan = 7;
          zelle.append(jeSpiel(p));
          dazu.append(zelle);
          body.append(dazu);
        },
      });

      // Spiel für Spiel: was er holte, womit – und im Turnier, was er
      // ausgelassen hat.
      function jeSpiel(p) {
        const box = el("div", "adm-eq-spiele");
        const liste = el("ul", "adm-eq-spielliste");
        const zeile = (spiel, wert, unter, eq) => {
          const li = el("li");
          li.dataset.spiel = spiel;
          const text = el("span", "adm-eq-spieltext");
          text.append(el("span", "adm-eq-spielname", titel(spiel)), el("span", "adm-eq-unter", unter));
          li.append(aktivSpielBild(spiel, "adm-spieler-spielbild"), text, el("span", "adm-eq-punkte", wert), el("strong", "adm-eq-wert", eq));
          liste.append(li);
        };
        p.spiele.forEach((s) => zeile(s.spiel, punkteText(s.spiel, s.punkte), `Ergebnis\u00a0${prozentText(s.ergebnis)} · ${eqAufwandText(s)}`, eqText(s.eq)));
        if (t) stehen.spiele.filter((id) => !p.spiele.some((s) => s.spiel === id)).forEach((id) => zeile(id, "–", "nicht gespielt", eqText(0)));
        box.append(liste, knopf(`Auswertung von ${p.name}`, "adm-knopf-klein adm-knopf-hell", () => zeigeAuswertung(stand, p.schluessel, neuLaden)));
        return box;
      }

      function fuelle(fokusWahl = "") {
        stehen = aktivEffizienz(a);
        const { liste, zuWenig, mindestens, teile } = stehen;
        wahl.replaceChildren(el("span", "adm-leute-wort", "Als Aufwand zählt"), wahlSchalter("aufwand", EQ_AUFWAND, "Was als Aufwand zählt", undefined, fuelle));
        if (fokusWahl) wahl.querySelector(`[data-fokus="${fokusWahl}"]`)?.focus({ preventScroll: true });
        tabelle.zeige([...liste, ...zuWenig]);
        hinweis.textContent = zuWenig.length
          ? `Ohne Platz: ${zahlWort(zuWenig.length, "Name hat", "Namen haben")} weniger als ${mindestens} verschiedene Spiele gespielt.`
          : "";
        hinweis.hidden = !zuWenig.length;
        const was = {
          beides: "Versuche und Spielzeit, je zur Hälfte. Ein Versuch, so lange wie eine übliche Runde, zählt voll, jede Verdoppelung kostet 10 %: 2 Versuche 90 %, 4 Versuche 81 %, 16 Versuche 66 %.",
          runden: "nur die Versuche. Einer zählt voll, jede Verdoppelung kostet 10 %: 2 Versuche 90 %, 4 Versuche 81 %, 16 Versuche 66 %.",
          zeit: "nur die Spielzeit. So lange wie eine übliche Runde zählt voll, jede Verdoppelung kostet 10 %: doppelt so lange 90 %, viermal so lange 81 %.",
        }[ansicht.aufwand];
        const schnitt = t ? `${teile === 1 ? "das eine Spiel, das" : `alle ${teile} Spiele, die`} hier gespielt ${teile === 1 ? "wurde" : "wurden"} – ein ausgelassenes zählt 0` : "die gespielten Spiele";
        const punkte = el("ul", "adm-eq-regeln");
        [
          ["Ergebnis:", `der beste Wert je Spiel, verglichen mit dem Besten ${t ? `in ${istWochencup(t) ? "diesem Wochencup" : "diesem Turnier"}` : "in der App"}. Gleich gut ist 100 %.`],
          ["Aufwand:", was],
          ["EQ:", `Ergebnis mal Aufwand, im Schnitt über ${schnitt}.`],
          ...(t || mindestens < 2 ? [] : [["Einen Platz", `gibt es ab ${mindestens} verschiedenen Spielen – ein einziger Glückstreffer reicht nicht.`]]),
        ].forEach(([wort, text]) => {
          const li = el("li");
          li.append(el("strong", "", wort), ` ${text.replaceAll(" %", "\u00a0%")}`);
          punkte.append(li);
        });
        rechnung.replaceChildren(el("h3", "", "So wird gerechnet"), punkte);
      }

      karte.append(wahl, tabelle.wirt, hinweis, rechnung);
      fuelle();
      fenster.zeige();
    }

    // Rekorde oder Bestwerte: ein Schalter, zuerst die Rekorde. Ein Bestwert
    // heisst hier einer, der kein Rekord ist.
    function hoehepunkteTeil(a, worte, jetzt) {
      const kasten = teil("adm-aktiv-hoch", `Rekorde und Bestwerte · ${worte.kurz}`);
      if (a.f.t) kasten.append(el("p", "adm-aktiv-dazu", `Es zählt nur, was in ${istWochencup(a.f.t) ? "diesem Wochencup" : "diesem Turnier"} gespielt wurde.`));
      if (!a.hoehepunkte.length) {
        kasten.append(el("p", "adm-hinweis", `Keine neuen Rekorde oder Bestwerte ${worte.ende}.`));
        return kasten;
      }
      const je = {
        rekord: a.hoehepunkte.filter(({ r }) => r.rekord),
        bestwert: a.hoehepunkte.filter(({ r }) => !r.rekord),
      };
      const art = je[aktivSicht.hochArt] ? aktivSicht.hochArt : "rekord";
      const schalter = el("div", "adm-filter-tiers adm-hoch-wahl");
      schalter.setAttribute("role", "group");
      schalter.setAttribute("aria-label", "Rekorde oder Bestwerte zeigen");
      [["rekord", "Rekorde"], ["bestwert", "Bestwerte"]].forEach(([wert, wort]) => {
        const b = knopf(wort, "adm-chip", () => {
          if (art === wert) return;
          aktivSicht.hochArt = wert;
          aktivSicht.alleHoch = false;
          zeichne(`hoch-${wert}`);
        });
        b.dataset.art = wert;
        b.dataset.fokus = `hoch-${wert}`;
        b.setAttribute("aria-pressed", String(art === wert));
        b.append(el("span", "adm-hoch-anzahl", String(je[wert].length)));
        schalter.append(b);
      });
      kasten.append(schalter);
      const alle = je[art];
      if (!alle.length) {
        kasten.append(el("p", "adm-hinweis", `Keine neuen ${art === "rekord" ? "Rekorde" : "Bestwerte"} ${worte.ende}.`));
        return kasten;
      }
      const liste = el("ul", "adm-aktiv-liste");
      const gezeigt = aktivSicht.alleHoch ? alle : alle.slice(0, AKTIV_HOCH);
      gezeigt.forEach(({ r, platz }) => {
        const li = el("li", `adm-hoch${r.rekord ? " ist-rekord" : ""}`);
        const zeichen = el("span", "adm-hoch-zeichen");
        zeichen.innerHTML = r.rekord ? AKTIV_ICON.rekord : AKTIV_ICON.bestwert;
        const text = el("div", "adm-hoch-text");
        const zeile = el("div", "adm-hoch-zeile");
        zeile.append(personKnopf(r.wer, () => zeigeAuswertung(stand, r.schluessel, neuLaden)), el("span", "adm-hoch-wert", punkteText(r.game, r.punkte)));
        text.append(zeile, el("span", "adm-hoch-unter",
          `${r.rekord ? "Rekord" : `Bestwert, Platz ${platz}`} in ${titel(r.game)} · ${vorText(r.zeitMs, jetzt)}`));
        li.append(zeichen, text);
        liste.append(li);
      });
      kasten.append(liste);
      if (alle.length > AKTIV_HOCH) {
        kasten.append(knopf(aktivSicht.alleHoch ? "Weniger zeigen" : `Alle ${alle.length} zeigen`, "adm-knopf-hell adm-aktiv-mehr", () => {
          aktivSicht.alleHoch = !aktivSicht.alleHoch;
          zeichne();
        }));
      }
      return kasten;
    }

    // Zum ersten Mal überhaupt gespielt – mit einem Filter nur, wer auch
    // darin gespielt hat.
    function neuTeil(a, worte, jetzt) {
      const kasten = teil("adm-aktiv-neu", `Neu dabei · ${worte.kurz}`);
      if (!a.neu.length) {
        kasten.append(el("p", "adm-hinweis", worte.satz("ist", "niemand neu dazugekommen.")));
        return kasten;
      }
      const liste = el("ul", "adm-aktiv-liste");
      a.neu.slice(0, AKTIV_HOCH).forEach((p) => {
        const li = el("li", "adm-neu");
        const text = el("div", "adm-hoch-text");
        text.append(personKnopf(p.name, () => zeigeAuswertung(stand, p.schluessel, neuLaden)),
          el("span", "adm-hoch-unter", `zum ersten Mal ${tagUndZeit(p.erstesMs, jetzt)} · ${zahlWort(p.spiele.size, "Spiel", "Spiele")} · ${zahlWort(p.runden, "Runde", "Runden")}`));
        li.append(aktivBild(p.schluessel, p.name), text);
        liste.append(li);
      });
      kasten.append(liste);
      if (a.neu.length > AKTIV_HOCH) kasten.append(el("p", "adm-aktiv-mehrzahl", `und ${a.neu.length - AKTIV_HOCH} weitere`));
      return kasten;
    }

    // Die Datenbank heute: je Art die Zahl und wie viel vom Gratiskontingent
    // sie braucht, darunter das Lesen der letzten 14 Tage mit der Grenze.
    function nutzungTeil(jetzt) {
      const n = nutzungStand;
      const kasten = teil("adm-aktiv-db", "Datenbank heute");
      if (!n) {
        kasten.append(el("p", "adm-hinweis", "Die Zahlen von Firebase werden geladen..."));
        return kasten;
      }
      if (!n.daten) {
        let text = `Die Zahlen von Firebase sind gerade nicht zu haben: ${n.fehler}`;
        if (n.fehlt) text = "Die Zahlen von Firebase gibt es nur auf der Site bei Netlify.";
        else if (n.einrichten) text = `Noch nicht eingerichtet – ${n.fehler} Wie es geht, steht in FIREBASE.md («Die Nutzung im Adminbereich»).`;
        kasten.append(el("p", `adm-hinweis${n.fehlt ? "" : " ist-fehler"}`, text));
        return kasten;
      }
      const d = n.daten;
      const tage = d.tage || [];
      const heute = tage.find((t) => t.tag === d.heute) || tage[tage.length - 1] || {};
      const reihen = el("div", "adm-db-reihen");
      NUTZUNG_ARTEN.forEach(([art, wort]) => {
        const wert = Number(heute[art]) || 0;
        const grenze = Number(d.kontingent?.[art]) || 1;
        const anteil = wert / grenze;
        const lage = anteil >= 1 ? " ist-drueber" : anteil >= 0.8 ? " ist-knapp" : "";
        const zeile = el("div", `adm-db-reihe${lage}`);
        const spur = el("span", "adm-db-spur");
        const balken = el("span", "adm-db-balken");
        balken.style.width = `${Math.min(100, anteil * 100).toFixed(1)}%`;
        spur.append(balken);
        zeile.append(el("span", "adm-db-wort", wort), el("strong", "adm-db-wert", zahlText(wert)), spur,
          el("span", "adm-db-anteil", `${Math.round(anteil * 100)} %`));
        zeile.title = `${wort}: ${zahlText(wert)} von ${zahlText(grenze)} am Tag gratis`;
        reihen.append(zeile);
      });
      kasten.append(reihen);
      const drueber = NUTZUNG_ARTEN.filter(([art]) => (Number(heute[art]) || 0) >= (Number(d.kontingent?.[art]) || Infinity)).map(([, wort]) => wort);
      if (drueber.length) kasten.append(el("p", "adm-db-warnung", `${drueber.join(" und ")} über dem Gratiskontingent – was darüber liegt, kostet.`));
      const grenzen = kontingentGrenzen(d.zone || "America/Los_Angeles", jetzt);
      const gratis = `Gratis am Tag: ${NUTZUNG_ARTEN.map(([art, wort]) => `${zahlText(d.kontingent?.[art])} ${wort.toLowerCase()}`).join(", ")}.`;
      kasten.append(el("p", "adm-db-klein", grenzen
        ? `${gratis} Gezählt seit ${tagUndZeit(grenzen.seit, jetzt)}, neu ab ${tagesAnfang(grenzen.neu) === tagesAnfang(jetzt) ? "" : "morgen "}${uhrText(grenzen.neu)}.`
        : gratis));

      // Gelesen je Tag: eine Säule je Tag, heute rechts, die Linie ist das
      // Gratiskontingent. Darunter steht, was der Zeiger oder Fokus trifft.
      const figur = el("figure", "adm-db-tage");
      figur.append(el("figcaption", "adm-aktiv-ueber", `Gelesen je Tag · ${tage.length} Tage`));
      const grenzeLesen = Number(d.kontingent?.lesen) || 0;
      const hoechst = Math.max(1, grenzeLesen, ...tage.map((t) => Number(t.lesen) || 0));
      const flaeche = el("div", "adm-db-flaeche");
      if (grenzeLesen) {
        const linie = el("span", "adm-db-linie");
        linie.style.bottom = `${((grenzeLesen / hoechst) * 100).toFixed(1)}%`;
        linie.append(el("span", "adm-db-linie-text", `${zahlText(grenzeLesen)} gratis`));
        flaeche.append(linie);
      }
      const tipp = el("p", "adm-db-tipp");
      const sage = (t) => {
        tipp.textContent = `${t.tag === d.heute ? "Heute" : kontingentTag(t.tag)}: ${NUTZUNG_ARTEN.map(([art, , getan]) => `${zahlText(t[art])} ${getan}`).join(" · ")}`;
      };
      tage.forEach((t) => {
        const wert = Number(t.lesen) || 0;
        const saeule = el("span", `adm-db-saeule${t.tag === d.heute ? " ist-heute" : ""}${grenzeLesen && wert > grenzeLesen ? " ist-drueber" : ""}`);
        saeule.tabIndex = 0;
        saeule.setAttribute("role", "img");
        saeule.setAttribute("aria-label", `${kontingentTag(t.tag)}: ${NUTZUNG_ARTEN.map(([art, , getan]) => `${zahlText(t[art])} ${getan}`).join(", ")}`);
        const balken = el("span", "adm-db-saeule-balken");
        balken.style.height = wert > 0 ? `max(2px, ${((wert / hoechst) * 100).toFixed(1)}%)` : "0";
        saeule.append(balken);
        saeule.addEventListener("pointerenter", () => sage(t));
        saeule.addEventListener("focus", () => sage(t));
        flaeche.append(saeule);
      });
      flaeche.addEventListener("pointerleave", () => sage(heute));
      const achse = el("div", "adm-db-achse");
      achse.append(el("span", "", tage.length ? kontingentTag(tage[0].tag) : ""), el("span", "", "heute"));
      sage(heute);
      figur.append(flaeche, achse, tipp);
      kasten.append(figur);
      const standText = `Stand ${uhrText(d.stand || n.zeitMs)}, die letzten Minuten zeigt Google verzögert.`;
      kasten.append(el("p", "adm-db-klein", n.nichtNeu ? `${standText} Neuer ging es nicht: ${n.nichtNeu}` : standText));
      return kasten;
    }

    function meistTeil(a, worte) {
      const kasten = teil("adm-aktiv-meist", `Meistgespielt · ${worte.kurz}`);
      const meist = aktivMeist(a);
      if (!meist.length) {
        kasten.append(el("p", "adm-hinweis", worte.satz("wurde", "nichts gespielt.")));
        return kasten;
      }
      const liste = el("ul", "adm-aktiv-liste");
      const max = meist[0].runden;
      meist.slice(0, AKTIV_HOCH).forEach((g) => {
        const li = el("li");
        const b = el("button", "adm-meist");
        b.type = "button";
        b.dataset.spiel = g.spiel;
        const name = el("span", "adm-meist-name");
        name.append(el("span", "adm-meist-titel", titel(g.spiel)), el("span", "adm-meist-zahl", `${zahlWort(g.runden, "Runde", "Runden")} · ${zahlWort(g.wer.size, "Spieler", "Spieler")}`));
        const spur = el("span", "adm-meist-spur");
        const balken = el("span", "adm-meist-balken");
        balken.style.width = `${Math.max(2, Math.round((g.runden / max) * 100))}%`;
        spur.append(balken);
        name.append(spur);
        b.append(aktivSpielBild(g.spiel, "adm-meist-bild"), name);
        b.setAttribute("aria-label", `${titel(g.spiel)}: ${zahlWort(g.runden, "Runde", "Runden")}, ${zahlWort(g.wer.size, "Spieler", "Spieler")}, ${dauerText(g.ms)}`);
        if (alleSpiele(stand).includes(g.spiel)) b.addEventListener("click", () => zeigeSpielFenster(stand, g.spiel, neuLaden));
        else b.disabled = true;
        li.append(b);
        liste.append(li);
      });
      kasten.append(liste);
      return kasten;
    }

    // Die Nutzung der Datenbank kommt für sich – sie hält die Runden nicht auf.
    const holeNutzung = (mehr = {}) => nutzungLaden(nutzer, mehr).then(() => { if (meins()) zeichneBald(); });
    if (nutzer) holeNutzung({ ganz });

    // Ebenso, wer gerade spielt.
    liveAus = aktivLive(stand, beiLive, () => { if (meins() && gelesen) zeichneBald(); });

    // Und die Turniere: Mit ihnen füllt sich der Filter, und ein gewähltes
    // zeigt seine Runden. Gemeldet wird auch vieles andere (stand.melde).
    let turniereVon = stand.turniere;
    const beiTurnieren = () => {
      if (stand.turniere === turniereVon) return;
      turniereVon = stand.turniere;
      if (meins()) zeichneBald();
    };
    stand.hoerer.add(beiTurnieren);
    turniereAus = () => stand.hoerer.delete(beiTurnieren);

    aktivLaden(stand)
      .then((g) => {
        if (!meins()) return;
        gelesen = g;
        zeichne();
        aus = aktivHoeren(zeichneBald);
        // Jede Minute: «vor 3 min» – ohne zu lesen. Die
        // Nutzung der Datenbank alle NUTZUNG_ALT neu.
        uhr = window.setInterval(() => {
          if (document.visibilityState === "hidden") return;
          if (nutzer && nutzungStand && Date.now() - nutzungStand.zeitMs >= NUTZUNG_ALT) holeNutzung();
          zeichneBald();
        }, MINUTE);
      })
      .catch((f) => {
        if (!meins()) return;
        fehler = fehlerText(f);
        zeichne();
      });
    return box;
  }

  // ---------------------------------------------------------------------------
  // Anti-Cheat
  // ---------------------------------------------------------------------------
  /*
   * Was die letzte Anti-Cheat-Analyse gefunden hat, und wie viele Läufe für
   * sie gespeichert sind (cloud.js, miniLaeufe: jeder Lauf jeder Runde).
   * Analysiert wird nicht hier, sondern in Claude Code
   * (scripts/anti-cheat.mjs) – von Hand, etwa einmal die Woche. Der Bericht
   * kommt über GitHub in die Datenbank (.github/workflows/anti-cheat.yml) und
   * wird gelesen, sobald der Bereich aufgeht: ein Lesevorgang, einmal je
   * Seite, mit «Neu laden» noch einmal.
   *
   * Wie viele Läufe es gerade sind, sagt Firestore nur, wer fragt – und jede
   * Frage kostet (ein Lesevorgang je 1000 Läufe). Deshalb steht hier die Zahl
   * der letzten Analyse, abzüglich dessen, was seither gelöscht wurde, und
   * daneben, wie viel Platz die ganze Datenbank belegt: aus Cloud Monitoring
   * (nutzungLaden), ohne einen Lesevorgang.
   *
   * Gelöscht wird von Hand, hier: alle Läufe bis zu einer Zeit. Jeder kostet
   * einen Lese- und einen Löschvorgang (cloud.js, loescheLaeufe). Eine Frist,
   * nach der sie von selbst gehen, gibt es nicht.
   *
   * Frühere Berichte bleiben im Archiv (antiCheatBerichte). Gelesen werden
   * sie erst, wenn der Admin «Frühere Berichte» aufmacht – je Bericht ein
   * Lesevorgang. Einer davon steht dann links an Stelle des neuesten, bis
   * «Zum neuesten» ihn zurückholt.
   */
  // Nachgeprüft: von Hand nachgesehen, nichts gefunden – zählt im Kopf nicht.
  const ANTI_STUFEN = [["bot", "Bot", "Bots"], ["verdacht", "Verdacht", "Verdachtsfälle"], ["hinweis", "Hinweis", "Hinweise"], ["geprueft", "Nachgeprüft", "Nachgeprüft"]];
  const ANTI_ALTER = [7, 14, 21];
  const ANTI_STUECK = 20;
  // { zeitMs, bericht } oder { zeitMs, fehler } – über «Neu laden» hinweg,
  // bis ganz neu gelesen wird. antiWahl: was zum Löschen gewählt wurde.
  let antiStand = null;
  let antiUnterwegs = null;
  let antiWahl = "";
  // Das Archiv: { liste, mehr } oder { liste, fehler } – erst auf Wunsch.
  // antiGezeigt: die zeitMs des früheren Berichts, der links steht (0: der
  // neueste).
  let antiAlte = null;
  let antiAlteUnterwegs = null;
  let antiGezeigt = 0;

  function antiLaden({ ganz = false } = {}) {
    if (antiUnterwegs) return antiUnterwegs;
    if (antiStand && !antiStand.fehler && !ganz) return Promise.resolve(antiStand);
    antiUnterwegs = Promise.resolve()
      .then(() => cloud().antiCheatBericht())
      .then((bericht) => ({ zeitMs: Date.now(), bericht: bericht && typeof bericht === "object" ? bericht : null }),
        (fehler) => ({ zeitMs: Date.now(), fehler: fehlerText(fehler) }))
      .then((neu) => { antiStand = neu; return neu; })
      .finally(() => { antiUnterwegs = null; });
    return antiUnterwegs;
  }

  // Die nächsten ANTI_STUECK Berichte aus dem Archiv, an die schon gelesenen
  // angehängt (mehr) – oder von vorn.
  function antiAlteLaden({ mehr = false } = {}) {
    if (antiAlteUnterwegs) return antiAlteUnterwegs;
    const bisher = mehr ? antiListe(antiAlte?.liste) : [];
    const vorMs = bisher.length ? antiZahl(bisher[bisher.length - 1].zeitMs) : 0;
    antiAlteUnterwegs = Promise.resolve()
      .then(() => cloud().antiCheatBerichte({ vorMs, anzahl: ANTI_STUECK }))
      .then((liste) => {
        const neu = antiListe(liste).filter((b) => b && typeof b === "object" && antiZahl(b.zeitMs) > 0);
        return { liste: [...bisher, ...neu], mehr: neu.length >= ANTI_STUECK };
      }, (fehler) => ({ liste: bisher, fehler: fehlerText(fehler) }))
      .then((neu) => { antiAlte = neu; return neu; })
      .finally(() => { antiAlteUnterwegs = null; });
    return antiAlteUnterwegs;
  }

  // 820 KB, 9.4 MB, 152 MB, 1.21 GB, 1 GB – wie die Firebase-Konsole in
  // Zweierpotenzen.
  function speicherText(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    const mb = b / 1024 / 1024;
    if (mb < 1) return `${Math.round(b / 1024)} KB`;
    if (mb < 10) return `${mb.toFixed(1)} MB`;
    if (mb < 1024) return `${zahlText(mb)} MB`;
    return `${Number((mb / 1024).toFixed(2))} GB`;
  }
  const antiTag = (ms) => {
    const d = new Date(ms);
    return `${d.getDate()}.${d.getMonth() + 1}.`;
  };
  const antiListe = (wert) => (Array.isArray(wert) ? wert : []);
  const antiText = (wert) => (typeof wert === "string" ? wert : "");
  const antiZahl = (wert) => (Number.isFinite(Number(wert)) ? Number(wert) : 0);

  // Was ein Bericht fand, in einer Zeile: «1 Bot · 2 Hinweise». Was nur
  // nachgeprüft wurde, zählt nicht.
  function antiFund(b) {
    const befunde = antiListe(b?.befunde);
    const teile = ANTI_STUFEN.filter(([stufe]) => stufe !== "geprueft").map(([stufe, eins, viele]) => {
      const n = befunde.filter((f) => f?.stufe === stufe).length;
      return n ? `${n} ${n === 1 ? eins : viele}` : "";
    }).filter(Boolean);
    return teile.length ? teile.join(" · ") : "nichts gefunden";
  }

  // Im Kopf, auch zugeklappt: wann, und was gefunden wurde.
  function antiKopf(s) {
    if (!s) return "";
    if (s.fehler) return "nicht zu haben";
    const b = s.bericht;
    if (!(antiZahl(b?.zeitMs) > 0)) return "noch keine Analyse";
    return `${antiTag(b.zeitMs)} · ${antiFund(b)}`;
  }

  function baueAntiCheat(stand, neuLaden, { nutzer = null, ganz = false } = {}) {
    const bereich = klappBlock("antiCheat", "Anti-Cheat", "adm-anti");
    const { block, inhalt, zahl } = bereich;
    let geoeffnet = false;
    let loescht = false;
    let meldung = "";

    const kasten = (klasse, ueber) => {
      const k = el("section", `adm-aktiv-kasten adm-anti-teil ${klasse}`);
      k.append(el("h3", "adm-aktiv-ueber", ueber));
      return k;
    };

    // Ein Bericht: wann, über welche Läufe, was er fand.
    function berichtZeigen(k, b) {
      const laeufe = b.laeufe && typeof b.laeufe === "object" ? b.laeufe : {};
      const ueber = [`${datumText(b.zeitMs)}, ${uhrText(b.zeitMs)}`];
      if (antiZahl(b.vonMs) > 0 && antiZahl(b.bisMs) > 0) ueber.push(`Läufe vom ${antiTag(b.vonMs)} bis ${antiTag(b.bisMs)}`);
      if (antiZahl(laeufe.geprueft) > 0) {
        ueber.push(`${zahlText(laeufe.geprueft)} Läufe${antiZahl(laeufe.spieler) > 0 ? ` von ${zahlWort(antiZahl(laeufe.spieler), "Spieler", "Spielern")}` : ""} geprüft`);
      }
      k.append(el("p", "adm-anti-wann", ueber.join(" · ")));
      if (antiText(b.zusammenfassung)) k.append(el("p", "adm-anti-fazit", antiText(b.zusammenfassung)));

      const befunde = antiListe(b.befunde).filter((f) => f && typeof f === "object");
      if (!befunde.length) k.append(el("p", "adm-hinweis", "Keine Befunde."));
      else {
        const liste = el("ul", "adm-anti-befunde");
        const hinweis = ANTI_STUFEN.find(([st]) => st === "hinweis");
        const stufeVon = (f) => ANTI_STUFEN.find(([st]) => st === f.stufe) || hinweis;
        const rang = (f) => ANTI_STUFEN.indexOf(stufeVon(f));
        befunde.sort((x, y) => rang(x) - rang(y)).forEach((f) => {
          const stufe = stufeVon(f);
          const li = el("li", `adm-anti-befund ist-${stufe[0]}`);
          const kopf = el("div", "adm-anti-befund-kopf");
          kopf.append(el("span", "adm-anti-stufe", stufe[1]), el("strong", "adm-anti-name", antiText(f.name) || "unbekannt"));
          const spiele = antiListe(f.spiele).filter((x) => typeof x === "string").map(titel);
          if (spiele.length) kopf.append(el("span", "adm-anti-spiele", spiele.join(", ")));
          li.append(kopf);
          if (antiText(f.titel)) li.append(el("p", "adm-anti-titel", antiText(f.titel)));
          if (antiText(f.text)) li.append(el("p", "adm-anti-text", antiText(f.text)));
          const belege = antiListe(f.belege).filter((x) => typeof x === "string" && x);
          if (belege.length) {
            const ul = el("ul", "adm-anti-belege");
            belege.forEach((beleg) => ul.append(el("li", "", beleg)));
            li.append(ul);
          }
          liste.append(li);
        });
        k.append(liste);
      }
      if (antiText(b.unauffaellig)) {
        k.append(el("h4", "adm-anti-unter", "Unauffällig"), el("p", "adm-anti-text", antiText(b.unauffaellig)));
      }
      const klein = [];
      if (antiListe(b.quellen).length) klein.push(`Geprüft: ${antiListe(b.quellen).filter((x) => typeof x === "string").join(", ")}.`);
      if (antiText(b.grenzen)) klein.push(`Grenzen: ${antiText(b.grenzen)}`);
      if (klein.length) k.append(el("p", "adm-db-klein", klein.join(" ")));
    }

    // Der frühere Bericht, der gerade links steht – oder null.
    const gezeigterAlter = () => (antiGezeigt
      ? antiListe(antiAlte?.liste).find((x) => antiZahl(x.zeitMs) === antiGezeigt) || null
      : null);

    // Links: die letzte Analyse – oder ein früherer Bericht, mit dem Weg
    // zurück zum neuesten.
    function analyseTeil() {
      const frueher = gezeigterAlter();
      if (frueher) {
        const k = kasten("adm-anti-analyse ist-frueher", "Früherer Bericht");
        const leiste = el("div", "adm-anti-zurueck");
        leiste.append(
          el("span", "adm-anti-zurueck-text", `Vom ${datumText(frueher.zeitMs)}, ${uhrText(frueher.zeitMs)} – nicht der neueste.`),
          knopf("Zum neuesten", "adm-knopf-klein adm-anti-neuester", () => zeigeBericht(0)),
        );
        k.append(leiste);
        berichtZeigen(k, frueher);
        return k;
      }
      const k = kasten("adm-anti-analyse", "Letzte Analyse");
      const s = antiStand;
      const b = s?.bericht;
      if (!s) {
        k.append(el("p", "adm-hinweis", "Der Bericht wird geladen..."));
        return k;
      }
      if (s.fehler) {
        k.append(el("p", "adm-hinweis ist-fehler", `Der Bericht ist gerade nicht zu haben: ${s.fehler}`));
        return k;
      }
      if (!(antiZahl(b?.zeitMs) > 0)) {
        k.append(el("p", "adm-hinweis", "Noch keine Analyse. Sie läuft in Claude Code (scripts/anti-cheat.mjs) und kommt über GitHub hierher."));
        return k;
      }
      berichtZeigen(k, b);
      return k;
    }

    // Einen Bericht links zeigen (0: den neuesten) – und dorthin blättern,
    // wenn er oben aus dem Blick ist (schmal steht die Liste darunter).
    function zeigeBericht(zeitMs) {
      antiGezeigt = zeitMs;
      zeichne();
      const links = inhalt.querySelector(".adm-anti-analyse");
      if (links && links.getBoundingClientRect().top < 0) links.scrollIntoView({ block: "start" });
    }

    // Alle Berichte: der neueste und die aus dem Archiv – erst auf Wunsch.
    function verlaufTeil() {
      const k = kasten("adm-anti-verlauf", "Alle Berichte");
      const neuester = antiZahl(antiStand?.bericht?.zeitMs) > 0 ? antiStand.bericht : null;
      if (!antiAlte && !antiAlteUnterwegs) {
        k.append(el("p", "adm-db-klein", "Jeder Bericht bleibt gespeichert. Die früheren werden erst geladen, wenn du sie ansehen willst – je Bericht ein Lesevorgang."));
        k.append(knopf("Frühere Berichte zeigen", "adm-knopf-klein adm-anti-alte", () => {
          antiAlteLaden().then(zeichne);
          zeichne();
        }));
        return k;
      }
      if (!antiAlte) {
        k.append(el("p", "adm-hinweis", "Die Berichte werden geladen..."));
        return k;
      }
      const eintraege = [];
      if (neuester) eintraege.push({ b: neuester, zeitMs: antiZahl(neuester.zeitMs), neu: true });
      antiListe(antiAlte.liste)
        .filter((b) => antiZahl(b.zeitMs) !== antiZahl(neuester?.zeitMs))
        .forEach((b) => eintraege.push({ b, zeitMs: antiZahl(b.zeitMs), neu: false }));
      if (eintraege.length) {
        const liste = el("ul", "adm-anti-liste");
        eintraege.forEach(({ b, zeitMs, neu }) => {
          const gezeigt = neu ? !gezeigterAlter() : antiGezeigt === zeitMs;
          const zeile = knopf("", `adm-anti-eintrag${gezeigt ? " ist-gezeigt" : ""}`, () => zeigeBericht(neu ? 0 : zeitMs));
          zeile.setAttribute("aria-pressed", gezeigt ? "true" : "false");
          const wann = el("span", "adm-anti-eintrag-wann", `${datumText(zeitMs)}, ${uhrText(zeitMs)}`);
          if (neu) wann.append(el("span", "adm-anti-marke", "neuester"));
          zeile.append(wann, el("span", "adm-anti-eintrag-fund", antiFund(b)));
          const li = el("li", "");
          li.append(zeile);
          liste.append(li);
        });
        k.append(liste);
      }
      if (!antiListe(antiAlte.liste).some((b) => antiZahl(b.zeitMs) !== antiZahl(neuester?.zeitMs)) && !antiAlte.fehler) {
        k.append(el("p", "adm-db-klein", "Noch keine früheren Berichte – das Archiv füllt sich mit jedem neuen."));
      }
      if (antiAlte.fehler) k.append(el("p", "adm-hinweis ist-fehler", `Die früheren Berichte sind gerade nicht zu haben: ${antiAlte.fehler}`));
      if (antiAlte.mehr || antiAlte.fehler) {
        const wort = antiAlteUnterwegs ? "Wird geladen..." : antiAlte.fehler ? "Noch einmal versuchen" : "Noch ältere";
        const mehr = knopf(wort, "adm-knopf-klein adm-anti-mehr", () => {
          antiAlteLaden({ mehr: !antiAlte?.fehler }).then(zeichne);
          zeichne();
        });
        mehr.disabled = Boolean(antiAlteUnterwegs);
        k.append(mehr);
      }
      return k;
    }

    // Das Controlling: wie viele Läufe, wie viel Platz.
    function laeufeTeil(jetzt) {
      const k = kasten("adm-anti-laeufe adm-aktiv-db", "Gespeicherte Läufe");
      const b = antiStand?.bericht;
      const laeufe = b?.laeufe && typeof b.laeufe === "object" ? b.laeufe : null;
      const geloescht = antiListe(b?.geloescht).filter((g) => g && antiZahl(g.zeitMs) > 0);
      const zeilen = el("dl", "adm-anti-zahlen");
      const zeile = (wort, wert) => zeilen.append(el("dt", "", wort), el("dd", "", wert));
      if (laeufe && antiZahl(b.zeitMs) > 0) {
        zeile(`Bei der Analyse (${antiTag(b.zeitMs)})`, `${zahlText(laeufe.anzahl)} Läufe`);
        if (antiZahl(laeufe.zeichen) > 0) zeile("Aufzeichnungen", speicherText(laeufe.zeichen));
        const seither = geloescht.filter((g) => g.zeitMs > b.zeitMs).reduce((n, g) => n + antiZahl(g.anzahl), 0);
        if (seither) zeile("Seither gelöscht", `${zahlText(seither)} Läufe`);
        if (antiZahl(laeufe.jeTag) > 0) zeile("Neu dazu", `etwa ${zahlText(laeufe.jeTag)} am Tag`);
      } else if (antiStand && !antiStand.fehler) {
        zeile("Läufe", "die Zahl kommt mit der ersten Analyse");
      }
      if (geloescht.length) {
        const g = geloescht[0];
        zeile("Zuletzt gelöscht", `${zahlText(g.anzahl)} Läufe, ${tagUndZeit(g.zeitMs, jetzt)}`);
      }
      if (zeilen.children.length) k.append(zeilen);

      // Der Platz der ganzen Datenbank, gegen das, was gratis ist.
      const n = nutzungStand;
      const sp = n?.daten?.speicher;
      if (sp && antiZahl(sp.bytes) > 0) {
        const gratis = antiZahl(sp.gratis) || 1024 ** 3;
        const anteil = sp.bytes / gratis;
        const reihe = el("div", `adm-db-reihe adm-anti-platz${anteil >= 1 ? " ist-drueber" : anteil >= 0.8 ? " ist-knapp" : ""}`);
        const spur = el("span", "adm-db-spur");
        const balken = el("span", "adm-db-balken");
        balken.style.width = `${Math.min(100, anteil * 100).toFixed(1)}%`;
        spur.append(balken);
        reihe.append(el("span", "adm-db-wort", "Datenbank"), el("strong", "adm-db-wert", speicherText(sp.bytes)), spur, el("span", "adm-db-anteil", `${Math.round(anteil * 100)} %`));
        reihe.title = `${speicherText(sp.bytes)} von ${speicherText(gratis)} gratis`;
        k.append(reihe);
        const tage = antiListe(sp.tage).filter((t) => antiZahl(t?.bytes) > 0);
        const erster = tage[0];
        const satz = [`Daten und Indexe der ganzen Datenbank, nicht nur der Läufe – ${speicherText(gratis)} sind gratis.`];
        if (erster && tage.length > 1) {
          const mehr = sp.bytes - erster.bytes;
          satz.push(`Seit ${kontingentTag(erster.tag)} ${mehr >= 0 ? "+" : "−"}${speicherText(Math.abs(mehr))}.`);
        }
        satz.push(`Stand ${tagUndZeit(antiZahl(sp.standMs) || n.zeitMs, jetzt)}, aus Cloud Monitoring – ohne Lesevorgang.`);
        k.append(el("p", "adm-db-klein", satz.join(" ")));
      } else if (!nutzer) {
        k.append(el("p", "adm-db-klein", "Wie viel Platz die Datenbank belegt, gibt es nur angemeldet."));
      } else if (!n) {
        k.append(el("p", "adm-db-klein", "Wie viel Platz die Datenbank belegt, wird geladen..."));
      } else {
        k.append(el("p", "adm-db-klein", n.fehlt ? "Wie viel Platz die Datenbank belegt, gibt es nur auf der Site bei Netlify."
          : n.daten ? "Wie viel Platz die Datenbank belegt, hat Google gerade nicht."
            : `Wie viel Platz die Datenbank belegt, ist gerade nicht zu haben: ${n.fehler}`));
      }
      k.append(el("p", "adm-db-klein", "Eine Zahl, die jetzt stimmt, gäbe es nur mit Lesevorgängen – deshalb steht hier die der letzten Analyse."));
      return k;
    }

    // Löschen, von Hand: bis zur Analyse, nach Alter oder alle.
    function loeschenTeil() {
      const k = kasten("adm-anti-loeschen", "Läufe löschen");
      const b = antiStand?.bericht;
      const wahlen = [];
      if (antiZahl(b?.bisMs) > 0) wahlen.push(["analyse", `Bis zur Analyse (${antiTag(b.bisMs)}, ${uhrText(b.bisMs)})`, b.bisMs]);
      ANTI_ALTER.forEach((tage) => wahlen.push([String(tage), `Älter als ${tage} Tage`, Date.now() - tage * TAG]));
      wahlen.push(["alle", "Alle", Number.MAX_SAFE_INTEGER]);
      // Was zuletzt gewählt war – sonst das Erste (bis zur Analyse, sobald
      // ihr Bericht da ist).
      const vorgewaehlt = wahlen.some(([w]) => w === antiWahl) ? antiWahl : wahlen[0][0];
      const zeile = el("div", "adm-anti-loeschzeile");
      const wahl = el("select", "adm-feld adm-anti-wahl");
      wahl.setAttribute("aria-label", "Welche Läufe gelöscht werden");
      wahlen.forEach(([wert, text]) => {
        const o = el("option", "", text);
        o.value = wert;
        wahl.append(o);
      });
      wahl.value = vorgewaehlt;
      wahl.disabled = loescht;
      wahl.addEventListener("change", () => { antiWahl = wahl.value; });
      const los = knopf(loescht ? "Wird gelöscht..." : "Löschen…", "adm-knopf-weg adm-anti-los", async () => {
        const gewaehlt = wahlen.find(([w]) => w === wahl.value);
        if (!gewaehlt || loescht) return;
        const [, text, bisMs] = gewaehlt;
        if (!window.confirm(`Läufe löschen: ${text}?\n\nDas lässt sich nicht rückgängig machen. Jeder Lauf kostet einen Lese- und einen Löschvorgang. Die Runden, Bestenlisten und besten Läufe bleiben.`)) return;
        loescht = true;
        meldung = "Wird gelöscht...";
        zeichne();
        try {
          const anzahl = await cloud().loescheLaeufe({
            bisMs,
            fortschritt: (bisher) => {
              meldung = `${zahlText(bisher)} gelöscht...`;
              const status = inhalt.querySelector(".adm-anti-meldung");
              if (status) status.textContent = meldung;
            },
          });
          meldung = anzahl ? `${zahlText(anzahl)} ${anzahl === 1 ? "Lauf" : "Läufe"} gelöscht.` : "Da war nichts zu löschen.";
          if (anzahl) {
            try {
              const liste = await cloud().merkeGeloescht({ bisMs, anzahl });
              if (antiStand && !antiStand.fehler) antiStand.bericht = { ...(antiStand.bericht || {}), geloescht: liste };
            } catch (fehler) {
              meldung += ` Vermerkt ist es nicht: ${fehlerText(fehler)}`;
            }
          }
        } catch (fehler) {
          meldung = `Das ging nicht: ${fehlerText(fehler)}`;
        }
        loescht = false;
        zeichne();
      });
      los.disabled = loescht;
      zeile.append(wahl, los);
      k.append(zeile);
      const status = el("p", "adm-anti-meldung", meldung);
      status.setAttribute("role", "status");
      k.append(status);
      k.append(el("p", "adm-db-klein", "Jeder Lauf kostet beim Löschen einen Lese- und einen Löschvorgang (gratis am Tag: 50’000 und 20’000). Gelöscht werden nur die Läufe für die Analyse – Runden, Bestenlisten und die besten Läufe bleiben."));
      return k;
    }

    function zeichne() {
      zahl.textContent = antiKopf(antiStand);
      if (!geoeffnet) return;
      const jetzt = Date.now();
      const raster = el("div", "adm-anti-raster");
      const seite = el("div", "adm-anti-seite");
      seite.append(verlaufTeil(), laeufeTeil(jetzt), loeschenTeil());
      raster.append(analyseTeil(), seite);
      inhalt.replaceChildren(raster);
    }

    function oeffnen() {
      if (geoeffnet) return;
      geoeffnet = true;
      if (ganz) {
        antiAlte = null;
        antiGezeigt = 0;
      }
      zeichne();
      antiLaden({ ganz }).then(zeichne);
      if (nutzer) nutzungLaden(nutzer).then(zeichne, zeichne);
    }

    zeichne();
    if (!inhalt.hidden) oeffnen();
    block.querySelector(".adm-klapp-knopf")?.addEventListener("click", () => { if (!inhalt.hidden) oeffnen(); });
    return bereich;
  }

  // ---------------------------------------------------------------------------
  // Bausteine für Spieler und Spiele
  // ---------------------------------------------------------------------------
  const schluesselVon = (name) => String(name || "").toLocaleLowerCase("de");
  const rundenVon = (eintraege) => eintraege.reduce((summe, e) => summe + Math.max(1, e.versuche), 0);
  const zeitVon = (eintraege) => eintraege.reduce((summe, e) => summe + (Number(e.spielMs) || 0), 0);

  // Wie lange gespielt wurde, so kurz wie möglich: 45 s, 12 min, 3 h 05 min.
  // Erfasst wird die Spielzeit erst seit Fassung 2026-10-25-6 (cloud.js,
  // speichere) – was davor gespielt wurde, zählt nicht mit.
  function dauerText(ms) {
    const sekunden = Math.round((Number(ms) || 0) / 1000);
    if (!sekunden) return "–";
    if (sekunden < 60) return `${sekunden} s`;
    const minuten = Math.round(sekunden / 60);
    if (minuten < 60) return `${minuten} min`;
    return `${Math.floor(minuten / 60)} h ${String(minuten % 60).padStart(2, "0")} min`;
  }
  const zuletztVon = (eintraege) => Math.max(0, ...eintraege.map((e) => Number(e.updatedAtMs) || 0));
  function zuerstVon(eintraege) {
    const erste = eintraege.map((e) => Number(e.erstesMs) || 0).filter((ms) => ms > 0);
    return erste.length ? Math.min(...erste) : 0;
  }

  // Ein Name ist hier, was er überall ist: gross oder klein geschrieben
  // derselbe, auf allen Geräten zusammen (mini-games.js, verdichte).
  function nachPerson(eintraege) {
    const personen = new Map();
    eintraege.forEach((e) => {
      const schluessel = schluesselVon(e.name);
      if (!personen.has(schluessel)) personen.set(schluessel, { schluessel, name: e.name, eintraege: [] });
      personen.get(schluessel).eintraege.push(e);
    });
    return [...personen.values()];
  }

  function spielName(spiel, bekannt) {
    const name = el("span", "adm-spielname");
    name.append(el("span", "", titelOderRest(spiel, bekannt)));
    return name;
  }

  const tierMarke = (tier) => (tier ? el("span", "adm-tier-marke", tierKurz(tier)) : "–");

  function platzMarke(platz, von) {
    const wrap = el("span", "adm-platz-wrap");
    wrap.append(el("span", `adm-platz${platz <= 3 ? ` ist-${platz}` : ""}`, `${platz}.`));
    if (von) wrap.append(el("small", "adm-von", `von ${von}`));
    return wrap;
  }

  function personKnopf(name, beiKlick) {
    const b = el("button", "adm-person", name);
    b.type = "button";
    b.title = `Auswertung von ${name}`;
    b.addEventListener("click", beiKlick);
    return b;
  }

  // Eine Handlung, die die Datenbank ändert, und danach alles neu gelesen.
  async function undNeu(arbeit, neuLaden) {
    try {
      await ungestoert(arbeit());
      await neuLaden();
    } catch (fehler) {
      window.alert(`Das ging nicht: ${fehlerText(fehler)}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Die Spieler
  // ---------------------------------------------------------------------------
  // Eine Zeile je Name: in wie vielen Spielen, wie viele Runden, welcher
  // Platz im Schnitt (wie in der Hall of Fame, mini-games.js, auswertung).
  // Ein Tipp auf den Namen öffnet seine ganze Auswertung. Gezählt wird, was
  // der Filter durchlässt – "Tier 1" heisst: der Schnitt in Tier 1 – und,
  // ist einer gewählt, im Zeitraum (zeitLeiste): nur wer darin gespielt hat,
  // mit den Runden darin.
  let gesucht = "";
  // Die Namen, die zum Zusammenführen gewählt sind (zeigeZusammenfuehren) –
  // über «Neu laden» und den Zeitraum hinweg, bis sie zusammengeführt sind.
  const gewaehlt = new Set();

  function baueSpieler(stand, neuLaden) {
    const bereich = klappBlock("spieler", "Spieler");
    const alleLeute = nachPerson(stand.alle);
    bereich.zahl.textContent = zahlWort(alleLeute.length, "Spieler", "Spieler");

    // Wer auf mehreren Geräten spielt, steht hier einmal – in der Datenbank
    // aber mehrmals (fuehreZusammen).
    const doppelt = alleLeute.filter((person) => kennungen(person) > 1);
    if (doppelt.length) {
      const hinweis = el("p", "adm-hinweis adm-doppelt",
        `${doppelt.length === 1 ? `"${doppelt[0].name}" hat` : `${doppelt.length} Namen haben`} auf mehreren Geräten gespielt und ${doppelt.length === 1 ? "steht" : "stehen"} deshalb mehrmals in der Datenbank. `
        + "Zusammengeführt bleibt je Spiel ein Eintrag: die beste Zahl, alle Runden zusammen. ");
      if (doppelt.length > 1) {
        hinweis.append(knopf("Alle zusammenführen", "adm-knopf-klein", async () => {
          const namen = doppelt.map((person) => `"${person.name}"`).join(", ");
          if (!window.confirm(`${namen} zusammenführen? Je Spiel bleibt ein Eintrag mit der besten Zahl und allen Runden; die übrigen Einträge werden gelöscht. Das lässt sich nicht rückgängig machen.`)) return;
          await undNeu(async () => { for (const person of doppelt) await fuehreZusammen(person); }, neuLaden);
        }));
      }
      bereich.inhalt.append(hinweis);
    }

    const filter = filterLeiste(stand);
    const suche = feld("search", "Name suchen");
    suche.classList.add("adm-suche");
    suche.setAttribute("aria-label", "Name suchen");
    suche.value = gesucht;
    suche.addEventListener("input", () => {
      gesucht = suche.value;
      zeichne();
    });
    filter.leiste.append(suche);
    const zeit = zeitLeiste(stand);
    const summe = el("p", "adm-klein adm-summe");

    // Zwei Namen, ein Spieler: Wer hier zwei (oder mehr) ankreuzt, kann sie
    // zusammenführen und wählt dabei, welcher bleibt.
    const merkLeiste = el("div", "adm-merk-leiste");
    function zeigeGewaehlt() {
      // Wer nicht mehr dasteht (gelöscht, umbenannt), ist auch nicht mehr gewählt.
      [...gewaehlt].forEach((k) => { if (!alleLeute.some((p) => p.schluessel === k)) gewaehlt.delete(k); });
      const personen = alleLeute.filter((p) => gewaehlt.has(p.schluessel));
      merkLeiste.replaceChildren();
      merkLeiste.hidden = !personen.length;
      if (!personen.length) return;
      const namen = personen.map((p) => `«${p.name}»`);
      merkLeiste.append(el("span", "adm-merk-text", personen.length === 1
        ? `${namen[0]} gewählt – wähle einen zweiten Namen, um beide zusammenzuführen.`
        : `${mini()?.namenListe?.(namen) || namen.join(", ")} gewählt`));
      const los = knopf("Zusammenführen …", "adm-knopf-klein adm-knopf-voll", () => zeigeZusammenfuehren(stand, personen, neuLaden));
      los.disabled = personen.length < 2;
      merkLeiste.append(los, knopf("Auswahl aufheben", "adm-knopf-klein", () => {
        gewaehlt.clear();
        zeigeGewaehlt();
        tabelle.zeichne();
      }));
    }

    // Der Haken steht vor dem Namen, in derselben Zelle.
    function merkHaken(p) {
      const haken = el("input", "adm-merk-haken");
      haken.type = "checkbox";
      haken.checked = gewaehlt.has(p.schluessel);
      haken.setAttribute("aria-label", `${p.name} zum Zusammenführen wählen`);
      haken.title = "Zum Zusammenführen wählen";
      haken.addEventListener("change", () => {
        if (haken.checked) gewaehlt.add(p.schluessel);
        else gewaehlt.delete(p.schluessel);
        haken.closest("tr")?.classList.toggle("ist-gemerkt", haken.checked);
        zeigeGewaehlt();
      });
      return haken;
    }

    const tabelle = sortierTabelle("spieler", [
      {
        key: "name", titel: "Name", klasse: "adm-name",
        wert: (p) => p.name,
        zelle: (p) => {
          const teile = document.createDocumentFragment();
          // Zusammenführen geht nur mit Einträgen in miniScores – wer nur im
          // Turnier gespielt hat, hat dort keine.
          if (p.alle.length) teile.append(merkHaken(p));
          teile.append(personKnopf(p.name, () => zeigeAuswertung(stand, p.schluessel, neuLaden)));
          if (p.geraete > 1) teile.append(el("small", "adm-kennung", `auf ${p.geraete} Geräten`));
          return teile;
        },
      },
      { key: "spiele", titel: "Spiele", zahl: true, ab: true, wert: (p) => p.spiele },
      { key: "runden", titel: "Runden", zahl: true, ab: true, wert: (p) => p.runden },
      { key: "zeit", titel: "Spielzeit", zahl: true, ab: true, klasse: "adm-breit", wert: (p) => p.zeit, zelle: (p) => dauerText(p.zeit) },
      { key: "schnitt", titel: "Ø Platz", zahl: true, wert: (p) => p.schnitt, zelle: (p) => p.schnitt.toFixed(1) },
      { key: "siege", titel: "1. Plätze", zahl: true, ab: true, klasse: "adm-breit", wert: (p) => p.siege },
      { key: "zuletzt", titel: "Zuletzt", zahl: true, ab: true, klasse: "adm-breit", wert: (p) => p.zuletzt, zelle: (p) => wannKurz(p.zuletzt) },
      {
        key: "aktionen", titel: "", klasse: "adm-aktionen",
        zelle: (p) => {
          const teile = document.createDocumentFragment();
          if (p.geraete > 1) {
            teile.append(knopf("Zusammenführen", "adm-knopf-klein", async () => {
              if (!window.confirm(`"${p.name}" von ${p.geraete} Geräten zusammenführen? Je Spiel bleibt ein Eintrag mit der besten Zahl und allen Runden; die übrigen Einträge werden gelöscht. Das lässt sich nicht rückgängig machen.`)) return;
              await undNeu(() => fuehreZusammen({ name: p.name, eintraege: p.alle }), neuLaden);
            }));
          }
          // Am Handy reicht der Name: Er öffnet dieselbe Auswertung.
          teile.append(knopf("Auswertung", "adm-knopf-klein adm-breit", () => zeigeAuswertung(stand, p.schluessel, neuLaden)));
          return teile;
        },
      },
    ], {
      standard: { key: "runden", ab: true },
      leer: () => {
        if (turnierGewaehlt()) {
          if (stand.turnierFilter.laedt) return "Das Turnier wird geladen …";
          if (stand.turnierFilter.fehler) return `Das Turnier ist nicht zu haben: ${stand.turnierFilter.fehler}`;
          return stand.zeit.raum ? "In diesem Zeitraum hat im Turnier niemand gespielt." : "In diesem Turnier hat noch niemand gespielt.";
        }
        if (!stand.zeit.raum) return "Hier hat noch niemand gespielt.";
        return stand.zeit.laedt ? "Die Runden werden geladen …" : "In diesem Zeitraum hat hier niemand gespielt.";
      },
      zeile: (p, tr) => tr.classList.toggle("ist-gemerkt", gewaehlt.has(p.schluessel)),
    });

    bereich.inhalt.append(filter.leiste, zeit.leiste, summe, merkLeiste, tabelle.wirt);
    zeigeGewaehlt();

    function zeichne() {
      const raum = stand.zeit.raum;
      const turnier = turnierImFilter(stand);
      const laedt = laedtGerade(stand);
      const spiele = alleSpiele(stand).filter((spiel) => passt(stand, spiel));
      const eintraege = eintraegeFuer(stand).filter((e) => spiele.includes(e.game));
      const wertung = new Map((mini()?.auswertung?.(eintraege, spiele) || []).map((p) => [schluesselVon(p.name), p]));
      const leute = nachPerson(eintraege).map((p) => {
        // Geräte und Zusammenführen gehören zu den Einträgen in miniScores,
        // nicht zu den Runden eines Zeitraums oder einem Turnier.
        const alle = alleLeute.find((a) => a.schluessel === p.schluessel)?.eintraege || (raum || turnier ? [] : p.eintraege);
        const w = wertung.get(p.schluessel);
        return {
          schluessel: p.schluessel,
          name: p.name,
          alle,
          geraete: new Set(alle.map((e) => e.spieler)).size,
          spiele: new Set(p.eintraege.map((e) => e.game)).size,
          runden: rundenVon(p.eintraege),
          zeit: zeitVon(p.eintraege),
          schnitt: w?.schnitt || 0,
          siege: w?.siege || 0,
          zuletzt: zuletztVon(p.eintraege),
        };
      });
      const such = schluesselVon(gesucht.trim());
      const gezeigt = such ? leute.filter((p) => p.schluessel.includes(such)) : leute;
      const imZeitraum = raum && !laedt
        ? ` · ${zahlWort(gezeigt.reduce((summe, p) => summe + p.runden, 0), "Runde", "Runden")} im Zeitraum`
        : "";
      // Mit einem Turnier im Filter zählen nur die, die darin gespielt
      // haben – «von 27 Spielern» hiesse dann nichts.
      summe.textContent = turnier
        ? `${such ? `${gezeigt.length} von ${zahlWort(leute.length, "Spieler", "Spielern")}` : zahlWort(leute.length, "Spieler", "Spieler")} im Turnier «${turnier.name}» · gezählt in ${zahlWort(spiele.length, "Spiel", "Spielen")}${imZeitraum}`
        : `${gezeigt.length} von ${zahlWort(alleLeute.length, "Spieler", "Spielern")} · gezählt in ${zahlWort(spiele.length, "Spiel", "Spielen")}${imZeitraum}`;
      // Auch zugeklappt soll man sehen, dass nur ein Zeitraum oder ein
      // Turnier zählt.
      let zahl = zahlWort(alleLeute.length, "Spieler", "Spieler");
      if (turnier) zahl += ` · ${laedt ? "Turnier" : `${leute.length} im Turnier`}`;
      else if (raum) zahl += ` · ${laedt ? "Zeitraum" : `${leute.length} im Zeitraum`}`;
      bereich.zahl.textContent = zahl;
      bereich.block.classList.toggle("ist-zeitraum", Boolean(raum || turnier));
      tabelle.zeige(gezeigt);
    }
    stand.hoerer.add(zeichne);
    zeichne();
    return bereich;
  }

  /*
   * Das Fenster dazu: Welcher Name bleibt? Je Name, was hinter ihm steht –
   * Spiele, Runden, wann zuletzt, auf wie vielen Geräten –, vorgewählt der
   * mit den meisten Runden. Darunter in einem Satz, was danach passiert.
   * Zusammengeführt wird erst nach einer Rückfrage (fuehreNamenZusammen).
   */
  function zeigeZusammenfuehren(stand, personen, neuLaden) {
    dashboard?.zu({ still: true });
    const huelle = el("div", "adm-dash-huelle");
    const karte = el("article", "adm-dash adm-zusammen");
    karte.setAttribute("role", "dialog");
    karte.setAttribute("aria-modal", "true");
    karte.setAttribute("aria-labelledby", "adm-zusammen-titel");
    karte.tabIndex = -1;

    const kopf = el("header", "adm-dash-kopf");
    const links = el("div");
    const ueberschrift = el("h2", "adm-dash-titel", "Namen zusammenführen");
    ueberschrift.id = "adm-zusammen-titel";
    links.append(ueberschrift, el("p", "adm-klein", `${zahlWort(personen.length, "Name", "Namen")}, ein Spieler`));
    kopf.append(links, knopf("Schliessen", "adm-knopf-hell adm-dash-zu", () => schliessen()));

    const teil = el("section", "adm-dash-teil");
    teil.append(el("h3", "", "Welcher Name bleibt?"));
    const liste = el("div", "adm-zusammen-liste");
    let bleibt = personen.slice().sort((a, b) => rundenVon(b.eintraege) - rundenVon(a.eintraege))[0];
    const erklaerung = el("p", "adm-hinweis");
    const erklaere = () => {
      const andere = personen.filter((p) => p !== bleibt).map((p) => `«${p.name}»`);
      const eins = andere.length === 1;
      erklaerung.textContent = `${mini()?.namenListe?.(andere) || andere.join(", ")} ${eins ? "verschwindet" : "verschwinden"}. `
        + `Danach steht nur noch «${bleibt.name}» da – je Spiel mit der besten Zahl, allen Runden und der ganzen Spielzeit, auch in den Turnieren. `
        + `Wer unter ${eins ? "dem anderen Namen" : "den anderen Namen"} spielt, spielt ab dem nächsten Öffnen als «${bleibt.name}» weiter.`;
    };
    personen.forEach((p) => {
      const zeile = el("label", "adm-zusammen-wahl");
      const knopfWahl = el("input");
      knopfWahl.type = "radio";
      knopfWahl.name = "adm-bleibt";
      knopfWahl.value = p.schluessel;
      knopfWahl.checked = p === bleibt;
      knopfWahl.addEventListener("change", () => {
        if (!knopfWahl.checked) return;
        bleibt = p;
        erklaere();
      });
      const geraete = kennungen(p);
      const text = el("span", "adm-zusammen-text");
      text.append(el("strong", "", p.name), el("small", "adm-klein", [
        zahlWort(new Set(p.eintraege.map((e) => e.game)).size, "Spiel", "Spiele"),
        zahlWort(rundenVon(p.eintraege), "Runde", "Runden"),
        `zuletzt ${wannKurz(zuletztVon(p.eintraege))}`,
        geraete > 1 ? `auf ${geraete} Geräten` : "",
      ].filter(Boolean).join(" · ")));
      zeile.append(knopfWahl, text);
      liste.append(zeile);
    });
    erklaere();

    const meldung = el("p", "adm-hinweis ist-fehler");
    meldung.hidden = true;
    const aktionen = el("div", "adm-kopf-aktionen");
    const los = knopf("Zusammenführen", "adm-knopf-voll", async () => {
      const andere = personen.filter((p) => p !== bleibt).map((p) => `"${p.name}"`).join(", ");
      if (!window.confirm(`${andere} mit "${bleibt.name}" zusammenführen? Danach gibt es nur noch "${bleibt.name}". Das lässt sich nicht rückgängig machen.`)) return;
      los.disabled = true;
      los.textContent = "Wird zusammengeführt …";
      meldung.hidden = true;
      try {
        const { umgezogen, geraete } = await ungestoert(fuehreNamenZusammen(stand, personen, bleibt.name));
        personen.forEach((p) => gewaehlt.delete(p.schluessel));
        schliessen({ still: true });
        if (!umgezogen && geraete > 1) {
          window.alert(`Die Namen sind jetzt einer: "${bleibt.name}". Die Einträge liegen aber noch je Gerät da, weil die Datenbank keine Umzüge annimmt (Regeln noch nicht veröffentlicht). «Zusammenführen» bei "${bleibt.name}" holt das später nach.`);
        }
        await neuLaden();
      } catch (fehler) {
        los.disabled = false;
        los.textContent = "Zusammenführen";
        meldung.textContent = `Das ging nicht: ${fehlerText(fehler)}`;
        meldung.hidden = false;
      }
    });
    aktionen.append(los, knopf("Abbrechen", "adm-knopf-hell", () => schliessen()));
    teil.append(liste, erklaerung, meldung, aktionen);
    karte.append(kopf, teil);
    huelle.append(karte);

    const vorher = document.activeElement;
    const taste = (ereignis) => { if (ereignis.key === "Escape" && !los.disabled) schliessen(); };
    huelle.addEventListener("click", (ereignis) => { if (ereignis.target === huelle && !los.disabled) schliessen(); });
    function schliessen({ still = false } = {}) {
      document.removeEventListener("keydown", taste);
      huelle.remove();
      document.body.classList.remove("adm-dash-offen");
      if (!still) vorher?.focus?.({ preventScroll: true });
    }
    document.addEventListener("keydown", taste);
    document.body.classList.add("adm-dash-offen");
    document.body.append(huelle);
    karte.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------------------
  // Die Spiele
  // ---------------------------------------------------------------------------
  // Mit einem Turnier im Filter: was im Turnier gespielt wurde (turnier),
  // nicht die Bestenliste in der App. vorher: die Einträge des Spiels, wenn
  // sie schon herausgesucht sind (baueSpiele, für alle Spiele auf einmal).
  function spielZahlen(stand, spiel, vorher = null) {
    const quelle = () => (turnierGewaehlt() ? imTurnierEintraege(stand, { zeit: false }) : stand.alle);
    const eintraege = vorher || quelle().filter((e) => e.game === spiel);
    const liste = mini()?.rangliste?.(eintraege) || [];
    return {
      id: spiel,
      turnier: turnierImFilter(stand),
      bekannt: stand.bekannte.includes(spiel),
      eintraege,
      liste,
      spieler: liste.length,
      runden: rundenVon(eintraege),
      zeit: zeitVon(eintraege),
      zuletzt: zuletztVon(eintraege),
    };
  }

  // Seit wann es ein Spiel gibt (mini-games.js, SEIT): der Tag, wie er
  // dasteht («14.12.26»), und wie viele Tage das her ist.
  const seitVon = (spiel) => mini()?.SEIT?.[spiel] || "";
  const seitText = (spiel) => {
    const [j, m, t] = seitVon(spiel).split("-").map(Number);
    return j ? `${t}.${m}.${String(j).slice(2)}` : "–";
  };
  const seitTage = (spiel) => {
    const tag = seitVon(spiel);
    return tag ? Math.max(0, Math.floor((Date.now() - new Date(`${tag}T00:00:00`).getTime()) / TAG)) : Infinity;
  };
  // Wann zuletzt gespielt wurde, als Abstand: Wer nach liegengebliebenen
  // Spielen schaut, will nicht rechnen.
  function zuletztText(ms) {
    if (!ms) return "nie";
    const mitternacht = new Date().setHours(0, 0, 0, 0);
    if (ms >= mitternacht) return "heute";
    const tage = Math.ceil((mitternacht - ms) / TAG);
    return tage === 1 ? "gestern" : `vor ${tage} Tagen`;
  }

  // Zum Suchen: klein geschrieben, ä wie ae, ohne Akzente.
  const platt = (wort) => String(wort || "").toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // Was in den Auswahlen steht: [Wert, Text].
  const TIER_WAHL = () => TIER_LISTE().map((n) => [n, n ? (n === 8 ? "Top" : tierName(n)) : "Ohne"]);
  const STAND_WAHL = () => STAND_LISTE().map((s) => [s, standName(s)]);
  function auswahlFeld(klasse, paare, wort = "") {
    const wahl = el("select", klasse);
    paare.forEach(([wert, text]) => {
      const o = el("option", "", text);
      o.value = String(wert);
      wahl.append(o);
    });
    if (wort) wahl.setAttribute("aria-label", wort);
    return wahl;
  }

  // Was eine Änderung tut, in einem Satz für die Meldung unten.
  function aenderText(ids, was) {
    const wer = ids.length === 1 ? titel(ids[0]) : `${ids.length} Spiele`;
    if ("tier" in was) return `${wer}: ${was.tier ? `${tierName(was.tier)}` : "ohne Tier"}.`;
    if ("stand" in was) return `${wer}: Stand «${standName(was.stand)}».`;
    if ("start" in was) return `${wer}: ${was.start ? "auf der Startseite" : "nicht mehr auf der Startseite"}.`;
    return `${wer}: Notiz ${was.notiz ? "gespeichert" : "entfernt"}.`;
  }

  /*
   * Was der Admin an den Spielen ändert – Tier, Stand, Startseite, Notiz und
   * die Woche im Wochencup –, geht von überall hier durch: aus der Liste, der
   * Tafel, dem Einstufen, der Leiste für mehrere und dem Fenster eines Spiels
   * (stand.spiele).
   *
   * Es gilt sofort, alle Bereiche zeichnen sich neu, und jede Änderung lässt
   * sich zurücknehmen. Gespeichert wird von selbst, eines nach dem andern:
   * Was dazukommt, während noch gespeichert wird, geht zusammen mit dem
   * Nächsten hinaus – wer schnell zehn Spiele einstuft, löst so nicht zehn
   * Schreibvorgänge aus. Geht es schief, steht wieder da, was zuletzt
   * gespeichert war, und die Meldung sagt es: Sonst sähe es aus, als hätte
   * der Klick einfach nichts getan.
   *
   * meldung: { sage(text, { rueck, fehler }), gespeichert() }
   */
  function spieleAendern(stand, meldung) {
    // Die Spiele ohne Bestenliste haben nur den Haken für die Startseite, in
    // einem eigenen Feld (zweiSpieler).
    const ohneListe = new Set([...eigeneSpiele(), ...zweiSpieler(), ...vierSpieler()]);
    const ersetze = (ziel, neu) => {
      Object.keys(ziel).forEach((k) => { if (!(k in neu)) delete ziel[k]; });
      Object.assign(ziel, neu);
    };
    const fuelle = (menge, liste) => { menge.clear(); liste.forEach((id) => menge.add(id)); };
    // Was für sich gespeichert wird. bild: wie es jetzt ist.
    const TEILE = {
      tiers: {
        bild: () => ({ einteilung: { ...stand.einteilung }, staende: { ...stand.staende } }),
        zurueck: (b) => { ersetze(stand.einteilung, b.einteilung); ersetze(stand.staende, b.staende); },
        sichern: (b) => cloud().setzeTiers(b.einteilung, [...stand.offen], b.staende),
      },
      offen: {
        bild: () => [...stand.offen],
        zurueck: (b) => fuelle(stand.offen, b),
        sichern: (b) => cloud().setzeOffeneSpiele(b),
      },
      zwei: {
        bild: () => [...stand.zweiOffen],
        zurueck: (b) => fuelle(stand.zweiOffen, b),
        sichern: (b) => cloud().setzeZweiSpieler(b, [...stand.offen]),
      },
      notizen: {
        bild: () => ({ ...stand.notizen }),
        zurueck: (b) => ersetze(stand.notizen, b),
        // Nur, was sich geändert hat.
        sichern: (b, alt) => cloud().setzeSpielNotizen(Object.fromEntries(
          [...new Set([...Object.keys(b), ...Object.keys(alt)])].filter((id) => b[id] !== alt[id]).map((id) => [id, b[id] || ""]),
        )),
      },
      // Die Wochen des Wochencups: jede ein Turnier für sich. Es geht nur um
      // die, die sich hier geändert haben (wocheAlt).
      wochen: {
        bild: () => new Map([...wocheAlt.keys()].map((id) => [id, wocheJetzt(id)])),
        zurueck: () => { wocheAlt.forEach((t, id) => lege(id, t)); wocheAlt.clear(); },
        sichern: async (b) => {
          for (const [id, neu] of b) {
            const da = await sichereWoche(id, neu);
            // Inzwischen schon wieder geändert: Das speichert der nächste Gang.
            if (wocheJetzt(id) !== neu) { wocheAlt.set(id, da); continue; }
            lege(id, da);
            wocheAlt.delete(id);
          }
        },
      },
    };
    // Kennung → die Woche, wie sie in der Datenbank steht (null: noch nicht
    // geplant), solange eine Änderung daran unterwegs ist.
    const wocheAlt = new Map();
    const wocheJetzt = (id) => stand.turniere.find((t) => t.id === id) || null;
    const lege = (id, t) => { legeWoche(stand, id, t); stand.wocheZeigen?.(id); };
    const gleicheWoche = (a, b) => JSON.stringify([a?.spiele, a?.bonus]) === JSON.stringify([b?.spiele, b?.bonus]);
    /*
     * Eine Woche speichern – oder löschen, wenn kein Spiel mehr darin ist
     * (neu: null; nur eine geplante, darin hat noch niemand gespielt). Vorher
     * nachgesehen, wie sie jetzt dasteht: Ein Turnier wird immer ganz
     * geschrieben, und der Tab kann seit gestern offen sein. Hat sie ein
     * anderes Gerät geändert, oder wurde inzwischen darin gespielt, bleibt
     * sie, wie sie ist.
     */
    async function sichereWoche(id, neu) {
      const alt = wocheAlt.get(id);
      const da = await cloud().turnier(id);
      const kurz = tn()?.woche?.aus?.(id)?.kurz || id;
      if (Boolean(da) !== Boolean(alt) || (Number(da?.updatedAtMs) || 0) !== (Number(alt?.updatedAtMs) || 0)) {
        wocheAlt.set(id, da);
        throw new Error(`${kurz} hat sich inzwischen anderswo geändert. Jetzt steht da, was gilt – bitte noch einmal.`);
      }
      if (da && Date.now() >= da.startMs) {
        const gespielt = await turnierEintraegeSparsam(da);
        const bonus = da.bonus?.spiel || "";
        if ((gespielt.length && JSON.stringify(wochenSpiele(da)) !== JSON.stringify(wochenSpiele(neu)))
          || (bonus && neu?.bonus?.spiel !== bonus && gespielt.some((e) => e.game === bonus))) {
          throw new Error(`In ${kurz} wurde inzwischen gespielt – ihre Spiele bleiben, wie sie sind.`);
        }
      }
      if (neu) return cloud().setzeTurnier(id, neu);
      if (da) await cloud().loescheTurnier(id);
      return null;
    }
    const gespeichert = Object.fromEntries(Object.entries(TEILE).map(([was, teil]) => [was, teil.bild()]));
    const wartet = new Set();
    const verlauf = [];
    // gescheitert: Das letzte Speichern ging schief. Das Fenster behält dann
    // die Notiz, die eben geschrieben wurde (spielAngaben).
    const lage = { gescheitert: false };
    let laeuft = false;

    async function sichere(teile) {
      lage.gescheitert = false;
      teile.forEach((was) => wartet.add(was));
      if (laeuft) return;
      laeuft = true;
      let gut = true;
      while (wartet.size) {
        const [was] = wartet;
        wartet.delete(was);
        const teil = TEILE[was];
        const bild = teil.bild();
        try {
          await teil.sichern(bild, gespeichert[was]);
          gespeichert[was] = bild;
        } catch (fehler) {
          gut = false;
          wartet.delete(was);
          teil.zurueck(gespeichert[was]);
          verlauf.length = 0;
          lage.gescheitert = true;
          meldung.sage(`Nicht gespeichert: ${fehlerText(fehler)}`, { fehler: true });
          stand.melde();
        }
      }
      laeuft = false;
      if (gut) meldung.gespeichert();
    }

    // Ein Spiel, wie es der Admin sieht …
    const von = (id) => ({
      tier: tierStufe(id, stand.einteilung),
      stand: standVon(id, stand.einteilung, stand.staende),
      start: (ohneListe.has(id) ? stand.zweiOffen : stand.offen).has(id),
      notiz: stand.notizen[id] || "",
    });
    // … und wie es gespeichert ist. Zum Zurücknehmen braucht es das: Ein
    // Spiel behält seine alte Zahl, bis jemand etwas an ihm ändert.
    const roh = (id) => ({ zahl: stand.einteilung[id], stand: stand.staende[id], start: von(id).start, notiz: von(id).notiz });
    function wende(id, neu) {
      const alt = roh(id);
      const teile = [];
      if (neu.zahl !== alt.zahl || neu.stand !== alt.stand) {
        stand.einteilung[id] = neu.zahl;
        // Nie wieder leer: Beim Speichern bliebe sonst der alte Stand stehen
        // (cloud.js, merge).
        stand.staende[id] = neu.stand || standVon(id, { [id]: neu.zahl }, null);
        teile.push("tiers");
      }
      if (neu.start !== alt.start) {
        (ohneListe.has(id) ? stand.zweiOffen : stand.offen)[neu.start ? "add" : "delete"](id);
        teile.push(ohneListe.has(id) ? "zwei" : "offen");
      }
      if (neu.notiz !== alt.notiz) {
        if (neu.notiz) stand.notizen[id] = neu.notiz;
        else delete stand.notizen[id];
        teile.push("notizen");
      }
      return teile;
    }

    // was: { tier }, { stand }, { start } oder { notiz } – für alle ids.
    function setze(ids, was) {
      const vorher = ids.map((id) => [id, roh(id)]);
      const teile = new Set();
      ids.forEach((id) => {
        const jetzt = von(id);
        const soll = { ...jetzt, ...was };
        const neu = roh(id);
        if (soll.tier !== jetzt.tier || soll.stand !== jetzt.stand) {
          neu.zahl = mini()?.tierZahl?.(soll.tier, soll.stand) ?? neu.zahl;
          neu.stand = soll.stand;
        }
        neu.start = soll.start;
        neu.notiz = soll.notiz;
        wende(id, neu).forEach((teil) => teile.add(teil));
      });
      if (!teile.size) return;
      verlauf.push(vorher);
      meldung.sage(aenderText(ids, was), { rueck: true });
      stand.melde();
      sichere(teile);
    }

    // wochen: [[Kennung, neues Turnier oder null]]
    function wendeWochen(wochen) {
      wochen.forEach(([id, neu]) => {
        if (!wocheAlt.has(id)) wocheAlt.set(id, wocheJetzt(id));
        lege(id, neu);
      });
    }

    // Diese Spiele einer Woche zuweisen, als Spiel der Woche oder Bonusspiel
    // (ziel: cupPlan), oder aus ihr herausnehmen ("").
    function cup(ids, ziel) {
      const { fehler, wochen = [], text } = cupUmbau(cupPlan(stand), ids, ziel);
      if (fehler || !wochen.length) {
        meldung.sage(fehler || (ziel ? "Da stehen sie schon." : "In einer Woche, die sich noch ändern lässt, steht keines davon."), { fehler: true });
        // Die Auswahl zeigt wieder, was gilt.
        stand.melde();
        return;
      }
      verlauf.push({ wochen: wochen.map(([id, neu]) => [id, wocheJetzt(id), neu]) });
      wendeWochen(wochen);
      meldung.sage(text, { rueck: true });
      stand.melde();
      sichere(["wochen"]);
    }

    function rueck() {
      const vorher = verlauf.pop();
      if (!vorher) return;
      const teile = new Set();
      if (vorher.wochen) {
        // Im Bereich «Wochencup» seither umgestellt: Das ginge sonst verloren.
        const anders = vorher.wochen.find(([id, , neu]) => !gleicheWoche(wocheJetzt(id), neu));
        if (anders) {
          meldung.sage(`${tn()?.woche?.aus?.(anders[0])?.kurz || anders[0]} hat sich seither geändert – das lässt sich nicht mehr zurücknehmen.`, { fehler: true, rueck: verlauf.length > 0 });
          return;
        }
        wendeWochen(vorher.wochen);
        teile.add("wochen");
      } else vorher.forEach(([id, alt]) => wende(id, alt).forEach((teil) => teile.add(teil)));
      meldung.sage("Rückgängig gemacht.", { rueck: verlauf.length > 0 });
      stand.melde();
      sichere(teile);
    }

    return { von, setze, cup, rueck, lage };
  }

  /*
   * Der Bereich «Spiele» – seit Januar 2027 eine Verwaltung und nicht mehr
   * eine lange Liste nach Tier: Mit 141 Spielen liess sich eines nur noch mit
   * der Suche des Browsers finden.
   *
   *   Suche      oben, und sie bleibt beim Scrollen stehen: Name und Notiz,
   *              ä wie ae. «/» springt hinein, Enter öffnet den ersten
   *              Treffer.
   *   Ansichten  die häufigsten Fragen als Knopf, je mit ihrer Zahl: «Neu
   *              seit 7 Tagen», «Fertig, ohne Tier», «Bereit für den
   *              Wochencup» … (ANSICHTEN)
   *   Filter     Tier, Stand, Startseite, Wochencup, Turnier – dazu Sortieren
   *              (auch mit einem Tipp auf die Überschrift einer Spalte) und
   *              Gruppieren. Was gewählt ist, gilt, bis das Fenster zugeht
   *              (ansicht.spiele).
   *
   * Und vier Darstellungen (SP_ARTEN), alle mit demselben Filter:
   *
   *   Liste      je Spiel eine Zeile, in der sich Tier, Stand, Startseite und
   *              die Woche im Wochencup (cupPlan) gleich ändern lassen. Die
   *              Kästchen vorne wählen mehrere, und unten steht die Leiste
   *              dafür.
   *   Bilder     zum Durchsehen.
   *   Tafel      je Stand eine Spalte (mit «Nach Tier» je Tier): Am Computer
   *              wird ein Spiel hinübergezogen.
   *   Einstufen  ein Spiel nach dem andern, gross, mit Knöpfen für das Tier –
   *              alles, was fertig ist und noch keines hat.
   *
   * Ein Tipp auf ein Spiel öffnet sein Fenster (zeigeSpielFenster). Was sich
   * ändert, geht durch spieleAendern.
   *
   * Startseite: Was angehakt ist, steht dort und in der Hall of Fame; was
   * nicht, verschwindet. Wer den Link zu einem abgewählten Spiel hat, kann es
   * weiter spielen – ein verschickter Link soll nicht ins Leere laufen.
   */
  // Was eine fertige Ansicht zeigt. z: die Zahlen eines Spiels, v: wie der
  // Admin es einteilt (spieleAendern, von), cup: seine Wochen im Wochencup.
  const ANSICHTEN = [
    ["alle", "Alle", () => true],
    ["frisch", "Neu seit 7 Tagen", (z) => z.tage <= 7],
    ["testen", "Zu testen", (z, v) => v.stand === "neu" || v.stand === "testen"],
    ["arbeit", "Zu überarbeiten", (z, v) => v.stand === "arbeit"],
    ["ohne", "Fertig, ohne Tier", (z, v) => v.stand === "fertig" && !v.tier],
    ["bereit", "Bereit für den Wochencup", (z, v, cup) => v.stand === "fertig" && !cup.length],
    ["start", "Auf der Startseite", (z, v) => v.start],
    ["kaum", "Startseite, unter 60 Runden", (z, v) => v.start && z.rundenApp < 60],
    ["weg", "Löschen?", (z, v) => v.stand === "weg"],
  ];
  // Die Spalten der Liste: wie sie heissen, und wie herum ein erster Tipp
  // darauf sortiert.
  const SP_SPALTEN = [
    ["name", "Spiel", "+"], ["tier", "Tier", "+"], ["stand", "Stand", "+"], ["start", "Startseite", "-"],
    ["cup", "Wochencup", "+"], ["seit", "Dazu seit", "-"], ["runden", "Runden", "-"], ["zeit", "Spielzeit", "-"], ["zuletzt", "Zuletzt", "-"],
  ];
  const SP_ZAHLEN = ["seit", "runden", "zeit", "zuletzt"];
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

  // «/» springt in die Suche, Ctrl+Z nimmt zurück, und beim Einstufen gibt es
  // die Zifferntasten. Ein einziger Zuhörer für die Seite; wer die Tasten
  // gerade bekommt, sagt baueSpiele.
  let spieleTasten = null;
  document.addEventListener("keydown", (ereignis) => spieleTasten?.(ereignis));

  function baueSpiele(stand, neuLaden) {
    const sicht = ansicht.spiele;
    // Ein gemerkter Wert, den es nicht mehr gibt, zeigte gar nichts.
    if (!SP_ARTEN.some(([art]) => art === sicht.art)) sicht.art = SP_ANFANG.art;
    if (!ANSICHTEN.some(([id]) => id === sicht.ansicht)) sicht.ansicht = SP_ANFANG.ansicht;
    if (!SP_GRUPPEN.some(([id]) => id === sicht.gruppe)) sicht.gruppe = SP_ANFANG.gruppe;
    if (!/^(name|tier|stand|start|cup|seit|runden|tempo|zeit|spieler|zuletzt)[+-]$/.test(sicht.sort)) sicht.sort = SP_ANFANG.sort;

    const bereich = klappBlock("spiele", "Spiele", "", { beimOeffnen: () => zeichne() });
    const oeffne = (id) => zeigeSpielFenster(stand, id, neuLaden);
    // Nur hier hat sich etwas geändert (Suche, Filter, Darstellung): Die
    // anderen Bereiche bleiben, wie sie sind.
    const neuZeigen = (was = {}) => {
      Object.assign(sicht, was);
      merkeAnsicht();
      zeichne();
    };

    // --- Unten: die Meldung und die Leiste für mehrere ------------------------
    const unten = el("div", "adm-sp-unten");
    const meldung = el("div", "adm-sp-meldung");
    meldung.hidden = true;
    const meldungText = el("span", "adm-sp-meldung-text");
    meldungText.setAttribute("role", "status");
    const meldungStand = el("small", "adm-sp-meldung-stand");
    const meldungZurueck = knopf("Rückgängig", "adm-knopf-text adm-sp-zurueck", () => aendern.rueck());
    meldung.append(meldungText, meldungStand, meldungZurueck);
    let meldungUhr = 0;
    const meldungWeg = (nach) => {
      clearTimeout(meldungUhr);
      meldungUhr = setTimeout(() => { meldung.hidden = true; }, nach);
    };
    const aendern = spieleAendern(stand, {
      sage(text, { rueck = false, fehler = false } = {}) {
        meldung.hidden = false;
        meldung.classList.toggle("ist-fehler", fehler);
        meldungText.textContent = text;
        meldungStand.textContent = fehler ? "" : "wird gespeichert …";
        meldungZurueck.hidden = !rueck;
        meldungWeg(fehler ? 15000 : 8000);
      },
      gespeichert() {
        meldungStand.textContent = "gespeichert";
        meldungWeg(6000);
      },
    });
    // Auch das Fenster eines Spiels ändert hierüber.
    stand.spiele = aendern;

    const gewaehlt = new Set();
    const sammel = el("div", "adm-sp-sammel");
    sammel.hidden = true;
    sammel.setAttribute("role", "group");
    sammel.setAttribute("aria-label", "Die ausgewählten Spiele ändern");
    const sammelZahl = el("strong", "adm-sp-sammel-zahl");
    const fuerAlle = (wort, paare, was) => {
      const wahl = auswahlFeld("adm-tier-wahl adm-sp-wahl", [["", wort], ...paare], wort);
      wahl.addEventListener("change", () => {
        if (!wahl.value) return;
        const wert = wahl.value;
        const ids = [...gewaehlt];
        wahl.value = "";
        gewaehlt.clear();
        aendern.setze(ids, was(wert));
        // Hatten es schon alle, zeichnet sonst niemand.
        zeichne();
      });
      return wahl;
    };
    // Alle in dieselbe Woche – oder aus ihren Wochen heraus. Als Bonusspiel
    // geht es nur einzeln: Jede Woche hat höchstens eines.
    const cupFuerAlle = auswahlFeld("adm-tier-wahl adm-sp-wahl", [], "Wochencup");
    cupFuerAlle.dataset.rolle = "cup-alle";
    cupFuerAlle.addEventListener("change", () => {
      if (!cupFuerAlle.value) return;
      const ziel = cupFuerAlle.value === "weg" ? "" : cupFuerAlle.value;
      const ids = [...gewaehlt];
      cupFuerAlle.value = "";
      gewaehlt.clear();
      aendern.cup(ids, ziel);
    });
    let cupFuerAlleStempel = "";
    function stelleCupFuerAlle() {
      const stempel = stand.turniereGeladen ? plan.stempel : "";
      cupFuerAlle.disabled = !stempel;
      if (cupFuerAlle.options.length && stempel === cupFuerAlleStempel) return;
      cupFuerAlleStempel = stempel;
      const weg = el("option", "", "Herausnehmen");
      weg.value = "weg";
      cupFuerAlle.replaceChildren(...cupOptionen(plan, { leer: "Wochencup", bonus: false }), weg);
    }
    sammel.append(
      sammelZahl,
      fuerAlle("Tier setzen", TIER_WAHL(), (w) => ({ tier: Number(w) })),
      fuerAlle("Stand setzen", STAND_WAHL(), (w) => ({ stand: w })),
      fuerAlle("Startseite", [["1", "Anhaken"], ["0", "Abwählen"]], (w) => ({ start: w === "1" })),
      cupFuerAlle,
      knopf("Auswahl aufheben", "adm-knopf-text", () => { gewaehlt.clear(); zeichne(); }),
    );
    const zeigeSammel = () => {
      sammel.hidden = !gewaehlt.size;
      sammelZahl.textContent = `${gewaehlt.size} ausgewählt`;
    };
    unten.append(sammel, meldung);
    bereich.block.append(unten);

    // --- Oben: Suche, Darstellung, Ansichten, Filter --------------------------
    const kopf = el("div", "adm-sp-kopf");
    const suche = feld("search", "Spiel suchen", "off");
    suche.classList.add("adm-sp-suche");
    suche.setAttribute("aria-label", "Spiel suchen");
    suche.addEventListener("input", () => {
      // Wer sucht, will ein bestimmtes Spiel – beim Einstufen käme eines
      // nach dem andern.
      neuZeigen({ q: suche.value, ...(sicht.art === "stufen" ? { art: "liste" } : {}) });
    });
    suche.addEventListener("keydown", (ereignis) => {
      if (ereignis.key !== "Enter") return;
      const erster = gezeigt()[0];
      if (erster) oeffne(erster.id);
    });
    const arten = el("div", "adm-sp-arten");
    arten.setAttribute("role", "group");
    arten.setAttribute("aria-label", "Darstellung");
    SP_ARTEN.forEach(([art, text]) => {
      const b = knopf(text, "adm-sp-art", () => {
        gewaehlt.clear();
        neuZeigen({ art });
        // Auf diesem Knopf drückte die Leertaste ihn nur noch einmal, statt
        // ein Spiel zu überspringen.
        inhalt.querySelector(".adm-sp-stufe-name")?.focus({ preventScroll: true });
      });
      b.dataset.art = art;
      arten.append(b);
    });
    kopf.append(suche, arten);

    const ansichtLeiste = el("div", "adm-sp-ansichten");
    ansichtLeiste.setAttribute("role", "group");
    ansichtLeiste.setAttribute("aria-label", "Fertige Ansichten");
    ANSICHTEN.forEach(([id, text]) => {
      const b = knopf(text, "adm-sp-ansicht", () => neuZeigen({ ansicht: id }));
      b.dataset.ansicht = id;
      b.append(el("b", "adm-sp-ansicht-zahl"));
      ansichtLeiste.append(b);
    });

    const filter = el("div", "adm-sp-filter");
    const felder = {};
    const filterFeld = (was, wort, paare, klasse = "") => {
      const label = el("label", `adm-sp-filter-feld ${klasse}`.trim());
      const wahl = auswahlFeld("adm-tier-wahl adm-sp-wahl", paare);
      wahl.dataset.filter = was;
      wahl.addEventListener("change", () => {
        if (was !== "turnier") { neuZeigen({ [was]: wahl.value }); return; }
        // Das Turnier teilen sich die Spiele mit den Spielern (passt).
        ansicht.filter.wahl = wahl.value || "alle";
        stand.melde();
      });
      const text = el("span", "", wort);
      label.append(text, wahl);
      filter.append(label);
      felder[was] = { wahl, text, label };
    };
    filterFeld("tier", "Tier", [["", "Alle"], ...TIER_WAHL().map(([n, text]) => [n, n ? text : tierName(0)])], "ist-mehr");
    filterFeld("stand", "Stand", [["", "Alle"], ...STAND_WAHL()], "ist-mehr");
    filterFeld("start", "Startseite", [["", "Egal"], ["1", "Auf der Startseite"], ["0", "Nicht darauf"]], "ist-mehr");
    filterFeld("cup", "Wochencup", [["", "Egal"], ["nie", "Noch nie dabei"], ["war", "Schon dabei"], ["plan", "Läuft oder geplant"], ["bonus", "Als Bonusspiel"]], "ist-mehr");
    filterFeld("turnier", "Turnier", [["", "Egal"]], "ist-mehr");
    filterFeld("sort", "Sortieren", SP_SORT);
    filterFeld("gruppe", "Gruppieren", SP_GRUPPEN);
    // Am Handy stehen zuerst nur Sortieren und Gruppieren da.
    const mehr = knopf("Mehr Filter", "adm-knopf-still adm-sp-mehr", () => {
      const offen = filter.classList.toggle("ist-offen");
      mehr.setAttribute("aria-expanded", String(offen));
      mehr.textContent = offen ? "Weniger Filter" : "Mehr Filter";
    });
    mehr.setAttribute("aria-expanded", "false");

    const summe = el("div", "adm-sp-summe");
    const summeText = el("p", "adm-summe");
    summeText.setAttribute("aria-live", "polite");
    const summeZahl = el("strong", "adm-sp-summe-zahl");
    const summeRest = el("span", "adm-klein");
    summeText.append(summeZahl, " ", summeRest);
    const filterWeg = knopf("Filter aufheben", "adm-knopf-text adm-filter-weg", () => {
      const turnier = turnierGewaehlt();
      if (turnier) ansicht.filter.wahl = "alle";
      neuZeigen({ ...SP_OFFEN });
      if (turnier) stand.melde();
    });
    // In der schmalen Liste fehlt der Kopf mit seinem Kästchen für alle.
    const alleKnopf = knopf("", "adm-knopf-text adm-sp-alle", () => waehleAlle(!alleGewaehlt()));
    summe.append(summeText, filterWeg, alleKnopf);

    const inhalt = el("div", "adm-sp-inhalt");

    // Darunter, was keine Bestenliste hat: die eigenen Spiele und die zu
    // zweit. Der Haken stellt sie auf die Startseite (config/miniGames,
    // zweiSpieler); ▶ probiert sie aus.
    const zwei = el("div", "adm-zwei");
    const zweiGruppen = [];
    const ohneListe = (ids, marke, unter) => {
      if (!ids.length) return;
      const titelZeile = zweiTitel(ids.length, marke);
      const gitter = el("div", "adm-auswahl");
      const zeilen = ids.map((id) => {
        const { zeile, box } = zweiZeile(id, stand.zweiOffen.has(id), (an) => aendern.setze([id], { start: an }),
          { unter: `${unter} · ohne Bestenliste`, hakenTitel: "Auf der Startseite" });
        gitter.append(zeile);
        return { id, zeile, box };
      });
      zwei.append(titelZeile, gitter);
      zweiGruppen.push({ titelZeile, gitter, zeilen });
    };
    ohneListe(eigeneSpiele(), "Eigene Spiele", "selbst erfunden");
    ohneListe(zweiSpieler(), "2 Spieler", "zu zweit");
    ohneListe(vierSpieler(), "4 Spieler", "zu viert an zwei Tablets");
    // Sie folgen der Suche. Ein anderer Filter meint Spiele mit Bestenliste.
    function zeigeZwei() {
      const q = platt(sicht.q.trim());
      const ohneFilter = !andererFilter() && (sicht.art === "liste" || sicht.art === "bilder");
      let da = 0;
      zweiGruppen.forEach(({ titelZeile, gitter, zeilen }) => {
        let hier = 0;
        zeilen.forEach(({ id, zeile, box }) => {
          box.checked = stand.zweiOffen.has(id);
          zeile.classList.toggle("ist-an", box.checked);
          zeile.hidden = Boolean(q) && !platt(`${titel(id)} ${id}`).includes(q);
          if (!zeile.hidden) hier += 1;
        });
        titelZeile.hidden = !hier;
        titelZeile.lastChild.textContent = zweiZahlText(hier);
        gitter.hidden = !hier;
        da += hier;
      });
      zwei.hidden = !ohneFilter || !da;
    }

    bereich.inhalt.append(kopf, ansichtLeiste, filter, mehr, summe, inhalt, zwei);

    // --- Die Zahlen -----------------------------------------------------------
    // Einmal für alle Spiele gerechnet und behalten, bis sich etwas ändert
    // (stand.melde): Beim Tippen in der Suche ändern sie sich nicht.
    let zahlen = null;      // alle, je Spiel: spielZahlen und was daraus folgt
    let wochen = new Map(); // Spiel → Wochen im Wochencup (cupVon)
    let plan = { wochen: [], stempel: "" }; // wohin es sich zuweisen lässt (cupPlan)
    const cup = (id) => wochen.get(id) || [];
    // Seine letzte Woche – kommt es wieder, zählt die, die kommt.
    const cupZuletzt = (id) => cup(id).at(-1);
    function rechne() {
      if (zahlen) return;
      wochen = cupVon(stand);
      plan = cupPlan(stand);
      const sortiere = (eintraege) => {
        const jeSpiel = new Map();
        eintraege.forEach((e) => { if (jeSpiel.has(e.game)) jeSpiel.get(e.game).push(e); else jeSpiel.set(e.game, [e]); });
        return jeSpiel;
      };
      const app = sortiere(stand.alle);
      const hier = turnierGewaehlt() ? sortiere(imTurnierEintraege(stand, { zeit: false })) : app;
      zahlen = alleSpiele(stand).map((id) => {
        const z = spielZahlen(stand, id, hier.get(id) || []);
        const tage = seitTage(id);
        return {
          ...z,
          name: z.bekannt ? titel(id) : id,
          tage,
          rundenApp: hier === app ? z.runden : rundenVon(app.get(id) || []),
          tempo: z.runden / (Number.isFinite(tage) ? tage + 1 : 1e9),
        };
      });
    }
    const bekannte = () => zahlen.filter((z) => z.bekannt);

    // --- Filtern und Sortieren ------------------------------------------------
    const gesucht = (z, notiz) => {
      const q = platt(sicht.q.trim());
      return !q || platt(`${z.name} ${z.id} ${notiz}`).includes(q);
    };
    const andererFilter = () => sicht.ansicht !== "alle" || Boolean(sicht.tier || sicht.stand || sicht.start || sicht.cup) || turnierGewaehlt();
    function passtHier(z) {
      const v = aendern.von(z.id);
      const c = cup(z.id);
      if (!gesucht(z, v.notiz)) return false;
      if (!ANSICHTEN.find(([id]) => id === sicht.ansicht)[2](z, v, c)) return false;
      if (sicht.tier && v.tier !== Number(sicht.tier)) return false;
      if (sicht.stand && v.stand !== sicht.stand) return false;
      if (sicht.start && v.start !== (sicht.start === "1")) return false;
      if (sicht.cup === "nie" && c.length) return false;
      if (sicht.cup === "war" && !c.some((w) => w.lage === "war")) return false;
      if (sicht.cup === "plan" && !c.some((w) => w.lage !== "war")) return false;
      if (sicht.cup === "bonus" && !c.some((w) => w.bonus)) return false;
      if (turnierGewaehlt() && !turnierImFilter(stand)?.spiele.includes(z.id)) return false;
      return true;
    }
    const WERT = {
      name: (z) => z.name,
      tier: (z) => tierRang(aendern.von(z.id).tier),
      stand: (z) => STAND_LISTE().indexOf(aendern.von(z.id).stand),
      start: (z) => Number(aendern.von(z.id).start),
      cup: (z) => cupZuletzt(z.id)?.startMs ?? 9e15,
      seit: (z) => seitVon(z.id),
      runden: (z) => z.runden,
      tempo: (z) => z.tempo,
      zeit: (z) => z.zeit,
      spieler: (z) => z.spieler,
      zuletzt: (z) => z.zuletzt || 0,
    };
    function gezeigt() {
      rechne();
      const richtung = sicht.sort.endsWith("-") ? -1 : 1;
      const wert = WERT[sicht.sort.slice(0, -1)];
      return bekannte().filter(passtHier)
        .map((z) => [wert(z), z])
        .sort(([a, x], [b, y]) => richtung * (typeof a === "string" ? a.localeCompare(b, "de") : a - b) || x.name.localeCompare(y.name, "de"))
        .map(([, z]) => z);
    }

    // --- Gruppen --------------------------------------------------------------
    // Gruppiert nach Stand, Tier, Monat oder der letzten Woche im Wochencup –
    // so stehen die Spiele einer geplanten Woche beisammen, auch die, die
    // schon einmal dran waren. Jede Gruppe lässt sich zuklappen.
    function gruppen(liste) {
      const art = sicht.gruppe;
      const wohin = {
        stand: (z) => aendern.von(z.id).stand,
        tier: (z) => aendern.von(z.id).tier,
        seit: (z) => seitVon(z.id).slice(0, 7),
        cup: (z) => cupZuletzt(z.id)?.startMs ?? 9e15,
      }[art];
      const faecher = new Map();
      liste.forEach((z) => {
        const k = wohin(z);
        if (faecher.has(k)) faecher.get(k).push(z);
        else faecher.set(k, [z]);
      });
      const reihe = {
        stand: STAND_LISTE, tier: TIER_LISTE,
        seit: () => [...faecher.keys()].sort().reverse(),
        cup: () => [...faecher.keys()].sort((a, b) => a - b),
      }[art]();
      const name = {
        stand: standName, tier: tierName,
        seit: (k) => (k ? `${MONATE[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}` : "Ohne Datum"),
        cup: (k, drin) => (k === 9e15 ? "Noch nie im Wochencup" : cupText([{ ...cupZuletzt(drin[0].id), bonus: false }])),
      }[art];
      return reihe.filter((k) => faecher.has(k))
        .map((k) => ({ key: `${art}:${k}`, name: name(k, faecher.get(k)), liste: faecher.get(k) }));
    }
    const gruppenKoepfe = new Map();
    function gruppenKopf(g) {
      let b = gruppenKoepfe.get(g.key);
      if (!b) {
        b = knopf("", "adm-sp-gruppe", () => neuZeigen({ zu: sicht.zu.includes(g.key) ? sicht.zu.filter((k) => k !== g.key) : [...sicht.zu, g.key] }));
        b.append(el("span", "adm-sp-gruppe-name"), el("span", "adm-sp-gruppe-zahl"));
        gruppenKoepfe.set(g.key, b);
      }
      b.firstChild.textContent = g.name;
      b.lastChild.textContent = String(g.liste.length);
      b.setAttribute("aria-expanded", String(!sicht.zu.includes(g.key)));
      return b;
    }

    // --- Bausteine ------------------------------------------------------------
    const bild = (id, art = "klein") => {
      const img = el("img", "adm-sp-bild");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = mini()?.bildPfad?.(id, art) || "";
      return img;
    };
    const rundenText = (z) => `${zahlText(z.runden)} ${z.runden === 1 ? "Runde" : "Runden"}`;
    const cupHier = (id) => (stand.turniereGeladen ? cupText(cup(id)) : "");
    // Neben der Auswahl: die anderen Wochen – die vorbei sind, und die
    // laufende, in der schon gespielt wurde.
    const cupSonst = (id) => {
      const hier = cupSitz(plan, id)?.p.w.id;
      return stand.turniereGeladen ? cupText(cup(id).filter((w) => w.id !== hier)) : "";
    };

    // Jede Zeile, jedes Bild und jede Karte entsteht einmal und wird danach
    // nur nachgeführt: Beim Tippen in der Suche und nach jeder Änderung stehen
    // sonst hunderte Auswahlen neu da – und der Fokus wäre weg.
    const behalten = (baue) => {
      const fertig = new Map();
      return (z) => {
        if (!fertig.has(z.id)) fertig.set(z.id, baue(z.id));
        const { knoten, stelle } = fertig.get(z.id);
        stelle(z, aendern.von(z.id));
        return knoten;
      };
    };

    // --- Liste ----------------------------------------------------------------
    const zeileVon = behalten((id) => {
      const name = titel(id);
      const tr = el("tr", "adm-sp-zeile");
      tr.dataset.spiel = id;
      const zelle = (klasse, ...kinder) => {
        const td = el("td", klasse);
        td.append(...kinder);
        tr.append(td);
        return td;
      };
      const haken = (rolle, wort, beiWechsel) => {
        const box = el("input");
        box.type = "checkbox";
        box.value = id;
        box.dataset.rolle = rolle;
        box.setAttribute("aria-label", wort);
        box.addEventListener("change", () => beiWechsel(box.checked));
        return box;
      };
      const wahl = haken("wahl", `${name} auswählen`, (an) => {
        if (an) gewaehlt.add(id);
        else gewaehlt.delete(id);
        tr.classList.toggle("ist-gewaehlt", an);
        zeigeSammel();
        zeigeAlle();
      });
      const feldKnopf = el("button", "adm-sp-spiel");
      feldKnopf.type = "button";
      feldKnopf.dataset.rolle = "feld";
      feldKnopf.title = `Zahlen und Bestenliste von ${name}`;
      feldKnopf.addEventListener("click", () => oeffne(id));
      const texte = el("span", "adm-sp-texte");
      const notiz = el("small", "adm-sp-notiz");
      const fakten = el("small", "adm-sp-fakten");
      texte.append(el("strong", "adm-sp-name", name), notiz, fakten);
      feldKnopf.append(bild(id), texte);
      const tier = auswahlFeld("adm-tier-wahl adm-sp-tier", TIER_WAHL(), `Tier von ${name}`);
      tier.dataset.rolle = "tier";
      tier.addEventListener("change", () => aendern.setze([id], { tier: Number(tier.value) }));
      const standFeld = auswahlFeld("adm-tier-wahl adm-sp-stand", STAND_WAHL(), `Stand von ${name}`);
      standFeld.dataset.rolle = "stand";
      standFeld.addEventListener("change", () => aendern.setze([id], { stand: standFeld.value }));
      const start = haken("haken", `${name} auf der Startseite`, (an) => aendern.setze([id], { start: an }));
      const cupWahl = auswahlFeld("adm-tier-wahl adm-sp-cup", [], `Wochencup von ${name}`);
      cupWahl.dataset.rolle = "cup";
      cupWahl.addEventListener("change", () => aendern.cup([id], cupWahl.value));
      const cupRest = el("small", "adm-sp-cup-sonst");
      const spielen = spielenKnopf(id);
      spielen.dataset.rolle = "spielen";
      zelle("adm-sp-zelle-wahl", wahl);
      zelle("adm-sp-zelle-name", feldKnopf);
      zelle("adm-sp-zelle-tier", tier);
      zelle("adm-sp-zelle-stand", standFeld);
      zelle("adm-sp-weit", start);
      zelle("adm-sp-zelle-cup", cupWahl, cupRest);
      zelle("adm-sp-weit zahl", seitText(id));
      const runden = zelle("adm-sp-weit zahl");
      const zeit = zelle("adm-sp-weit zahl");
      const zuletzt = zelle("adm-sp-weit zahl");
      zelle("adm-sp-zelle-spielen", spielen);
      return {
        knoten: tr,
        stelle(z, v) {
          wahl.checked = gewaehlt.has(id);
          tr.classList.toggle("ist-gewaehlt", wahl.checked);
          notiz.textContent = v.notiz;
          const sonst = cupSonst(id);
          fakten.textContent = [rundenText(z), `seit ${seitText(id)}`, sonst].filter(Boolean).join(" · ");
          tier.value = String(v.tier);
          tier.classList.toggle("ist-ohne", !v.tier);
          standFeld.value = v.stand;
          standFeld.dataset.stand = v.stand;
          start.checked = v.start;
          stelleCupWahl(cupWahl, stand, plan, id);
          cupRest.textContent = sonst;
          runden.textContent = zahlText(z.runden);
          zeit.textContent = dauerText(z.zeit);
          zuletzt.textContent = zuletztText(z.zuletzt);
        },
      };
    });

    const tabelle = el("table", "adm-sp-tabelle");
    const tabellenKopf = el("thead");
    const alleBox = el("input");
    alleBox.type = "checkbox";
    alleBox.setAttribute("aria-label", "Alle gezeigten auswählen");
    alleBox.addEventListener("change", () => waehleAlle(alleBox.checked));
    const kopfZellen = {};
    {
      const zeile = el("tr");
      const erste = el("th", "adm-sp-zelle-wahl");
      erste.append(alleBox);
      zeile.append(erste);
      SP_SPALTEN.forEach(([key, text, erstes]) => {
        const th = el("th", SP_ZAHLEN.includes(key) ? "zahl" : "");
        th.scope = "col";
        const b = el("button", "adm-sp-sortier", text);
        b.type = "button";
        b.dataset.sort = key;
        b.addEventListener("click", () => {
          const jetzt = sicht.sort.slice(0, -1) === key;
          neuZeigen({ sort: `${key}${jetzt ? (sicht.sort.endsWith("-") ? "+" : "-") : erstes}` });
        });
        th.append(b);
        kopfZellen[key] = th;
        zeile.append(th);
      });
      const letzte = el("th", "adm-sp-zelle-spielen");
      zeile.append(letzte);
      tabellenKopf.append(zeile);
    }

    // Was in der Liste gerade steht – ohne die zugeklappten Gruppen.
    let inListe = [];
    const alleGewaehlt = () => inListe.length > 0 && inListe.every((id) => gewaehlt.has(id));
    function waehleAlle(an) {
      inListe.forEach((id) => (an ? gewaehlt.add(id) : gewaehlt.delete(id)));
      zeichne();
    }
    function zeigeAlle() {
      alleBox.checked = alleGewaehlt();
      alleBox.indeterminate = !alleBox.checked && inListe.some((id) => gewaehlt.has(id));
      alleKnopf.hidden = sicht.art !== "liste" || inListe.length < 2;
      alleKnopf.textContent = alleBox.checked ? "Keines auswählen" : `Alle ${inListe.length} auswählen`;
    }

    function listeMalen(liste) {
      Object.entries(kopfZellen).forEach(([key, th]) => {
        if (sicht.sort.slice(0, -1) === key) th.setAttribute("aria-sort", sicht.sort.endsWith("-") ? "descending" : "ascending");
        else th.removeAttribute("aria-sort");
      });
      const teile = (sicht.gruppe ? gruppen(liste) : [{ key: "", liste }]).map((g) => {
        const koerper = el("tbody");
        if (g.key) {
          const zeile = el("tr", "adm-sp-gruppe-zeile");
          const th = el("th");
          th.colSpan = SP_SPALTEN.length + 2;
          th.scope = "rowgroup";
          th.append(gruppenKopf(g));
          zeile.append(th);
          koerper.append(zeile);
        }
        if (!sicht.zu.includes(g.key)) {
          koerper.append(...g.liste.map(zeileVon));
          inListe.push(...g.liste.map((z) => z.id));
        }
        return koerper;
      });
      tabelle.replaceChildren(tabellenKopf, ...teile);
      return [tabelle];
    }

    // --- Bilder ---------------------------------------------------------------
    const kachelVon = behalten((id) => {
      const b = el("button", "adm-sp-kachel");
      b.type = "button";
      b.dataset.spiel = id;
      b.addEventListener("click", () => oeffne(id));
      const lage = el("small", "adm-sp-punkt");
      const rest = el("small", "adm-sp-kachel-rest");
      const wann = el("small", "adm-sp-kachel-rest");
      b.append(bild(id), el("strong", "adm-sp-name", titel(id)), lage, rest, wann);
      return {
        knoten: b,
        stelle(z, v) {
          lage.dataset.stand = v.stand;
          lage.textContent = `${standName(v.stand)} · ${v.tier ? tierName(v.tier) : "ohne Tier"}`;
          rest.textContent = `${rundenText(z)} · ${seitText(id)}`;
          wann.textContent = cupHier(id);
        },
      };
    });
    function bilderMalen(liste) {
      const gitter = (drin) => {
        const g = el("div", "adm-sp-bilder");
        g.append(...drin.map(kachelVon));
        return g;
      };
      if (!sicht.gruppe) return [gitter(liste)];
      return gruppen(liste).flatMap((g) => (sicht.zu.includes(g.key) ? [gruppenKopf(g)] : [gruppenKopf(g), gitter(g.liste)]));
    }

    // --- Tafel ----------------------------------------------------------------
    // Am Computer wird gezogen; am Handy geht ein Tipp auf die Karte zum
    // Fenster, und dort lässt sich dasselbe einstellen.
    let gezogen = "";
    const karteVon = behalten((id) => {
      // Kein <button>: Firefox lässt Knöpfe nicht ziehen.
      const k = el("div", "adm-sp-karte");
      k.setAttribute("role", "button");
      k.tabIndex = 0;
      k.draggable = true;
      k.dataset.spiel = id;
      k.addEventListener("click", () => oeffne(id));
      k.addEventListener("keydown", (ereignis) => {
        if (ereignis.key !== "Enter" && ereignis.key !== " ") return;
        ereignis.preventDefault();
        oeffne(id);
      });
      k.addEventListener("dragstart", (ereignis) => {
        gezogen = id;
        ereignis.dataTransfer.setData("text/plain", titel(id));
        ereignis.dataTransfer.effectAllowed = "move";
      });
      k.addEventListener("dragend", () => { gezogen = ""; });
      const unter = el("small", "adm-sp-karte-unter");
      const texte = el("span", "adm-sp-texte");
      texte.append(el("strong", "adm-sp-name", titel(id)), unter);
      const img = bild(id);
      img.draggable = false;
      k.append(img, texte);
      return {
        knoten: k,
        stelle(z, v) {
          unter.textContent = v.notiz || (sicht.gruppe === "tier" ? standName(v.stand) : tierName(v.tier));
          unter.classList.toggle("ist-notiz", Boolean(v.notiz));
        },
      };
    });
    const tafeln = {};
    function tafelVon(nach) {
      if (tafeln[nach]) return tafeln[nach];
      const tafel = el("div", "adm-sp-tafel");
      tafel.tabIndex = 0;
      tafel.setAttribute("role", "group");
      tafel.setAttribute("aria-label", nach === "tier" ? "Je Tier eine Spalte" : "Je Stand eine Spalte");
      // «Ohne Tier» zuerst: Von dort wird eingeteilt.
      const spalten = (nach === "tier" ? [0, ...TIER_LISTE().filter(Boolean)].map((n) => [n, tierName(n)]) : STAND_WAHL()).map(([wert, text]) => {
        const spalte = el("section", "adm-sp-spalte");
        spalte.dataset.wert = String(wert);
        const kopfZeile = el("h3", "adm-sp-spalte-kopf");
        const name = el("span", nach === "stand" ? "adm-sp-punkt" : "", text);
        if (nach === "stand") name.dataset.stand = wert;
        const zahl = el("span", "adm-sp-spalte-zahl");
        kopfZeile.append(name, zahl);
        const liste = el("div", "adm-sp-spalte-liste");
        spalte.append(kopfZeile, liste);
        const ziel = (an) => spalte.classList.toggle("ist-ziel", an);
        spalte.addEventListener("dragover", (ereignis) => {
          if (!gezogen) return;
          ereignis.preventDefault();
          ziel(true);
        });
        spalte.addEventListener("dragleave", (ereignis) => { if (!spalte.contains(ereignis.relatedTarget)) ziel(false); });
        spalte.addEventListener("drop", (ereignis) => {
          ziel(false);
          if (!gezogen) return;
          ereignis.preventDefault();
          const id = gezogen;
          gezogen = "";
          aendern.setze([id], { [nach]: wert });
        });
        tafel.append(spalte);
        return { wert, zahl, liste };
      });
      const hinweis = el("p", "adm-klein", "Am Computer eine Karte in eine andere Spalte ziehen, am Handy antippen. Mit «Spalten: Nach Tier» stehen die Tiers nebeneinander.");
      tafeln[nach] = { tafel, spalten, hinweis };
      return tafeln[nach];
    }
    function tafelMalen(liste) {
      const nach = sicht.gruppe === "tier" ? "tier" : "stand";
      const { tafel, spalten, hinweis } = tafelVon(nach);
      // Wer eine Karte weit unten verschiebt, will danach nicht wieder oben
      // stehen.
      const quer = tafel.scrollLeft;
      const hoehen = spalten.map((s) => s.liste.scrollTop);
      spalten.forEach((s) => {
        const drin = liste.filter((z) => aendern.von(z.id)[nach] === s.wert);
        s.zahl.textContent = String(drin.length);
        s.liste.replaceChildren(...drin.map(karteVon));
      });
      return {
        knoten: [tafel, hinweis],
        danach() {
          tafel.scrollLeft = quer;
          spalten.forEach((s, i) => { s.liste.scrollTop = hoehen[i]; });
        },
      };
    }

    // --- Einstufen ------------------------------------------------------------
    // Ein fertiges Spiel nach dem andern, das noch kein Tier hat. Was
    // übersprungen ist, kommt nach «Übersprungene zeigen» wieder; was hier
    // schon ein Tier bekam, füllt den Balken.
    const uebersprungen = new Set();
    const eingestuft = new Set();
    let anDerReihe = "";
    const stufe = (tier) => { eingestuft.add(anDerReihe); aendern.setze([anDerReihe], { tier }); };
    const ueberspringe = () => { uebersprungen.add(anDerReihe); zeichne(); };
    function stufenMalen(liste) {
      const ohne = liste.filter((z) => { const v = aendern.von(z.id); return v.stand === "fertig" && !v.tier; });
      const reihe = ohne.filter((z) => !uebersprungen.has(z.id));
      const fertig = [...eingestuft].filter((id) => aendern.von(id).tier).length;
      const z = reihe[0];
      anDerReihe = z?.id || "";
      if (!z) {
        const leer = el("p", "adm-hinweis", ohne.length
          ? `Durch. ${ohne.length === 1 ? "Ein übersprungenes Spiel hat" : `${ohne.length} übersprungene Spiele haben`} noch kein Tier.`
          : "In dieser Auswahl haben alle fertigen Spiele ein Tier.");
        return ohne.length ? [leer, knopf("Übersprungene zeigen", "adm-knopf-hell", () => { uebersprungen.clear(); zeichne(); })] : [leer];
      }
      const box = el("div", "adm-sp-stufe");
      box.dataset.spiel = z.id;
      const text = el("div", "adm-sp-stufe-text");
      const balken = el("div", "adm-sp-balken");
      const fuellung = el("i");
      fuellung.style.width = `${Math.round((fertig / (fertig + ohne.length)) * 100)}%`;
      balken.append(fuellung);
      const name = el("h3", "adm-sp-stufe-name", z.name);
      name.tabIndex = -1;
      const wann = cupHier(z.id);
      const noten = el("div", "adm-sp-noten");
      noten.setAttribute("role", "group");
      noten.setAttribute("aria-label", "Wie gut ist es?");
      TIER_LISTE().filter(Boolean).forEach((n) => {
        const b = knopf(n === 8 ? "Top" : String(n), "adm-sp-note", () => stufe(n));
        b.dataset.tier = String(n);
        b.setAttribute("aria-label", tierName(n));
        noten.append(b);
      });
      const knoepfe = el("div", "adm-kopf-aktionen");
      knoepfe.append(
        knopf("▶ Spielen", "adm-knopf-still", () => zeigeSpiel(z.id)),
        knopf("Überspringen", "adm-knopf-still", ueberspringe),
        knopf("Muss überarbeitet werden", "adm-knopf-still", () => aendern.setze([z.id], { stand: "arbeit" })),
      );
      text.append(
        balken,
        el("p", "adm-klein", `Noch ${zahlWort(ohne.length, "fertiges Spiel", "fertige Spiele")} ohne Tier`),
        name,
        el("p", "adm-sp-stufe-zahlen", `${rundenText(z)}, ${dauerText(z.zeit)} gespielt, zuletzt ${zuletztText(z.zuletzt)}. Dabei seit ${seitText(z.id)}${wann ? `, Wochencup ${wann}` : ""}.`),
        noten,
        knoepfe,
        el("p", "adm-klein", "Mit der Tastatur: T für Top, 1 bis 5, Leertaste überspringt."),
      );
      box.append(bild(z.id, "quer"), text);
      // Das nächste Bild schon holen: Es soll gleich dastehen.
      if (reihe[1]) new Image().src = mini()?.bildPfad?.(reihe[1].id, "quer") || "";
      return [box];
    }

    // --- Was es nicht mehr gibt -----------------------------------------------
    // Von einem gelöschten Spiel bleibt die Bestenliste: nur das Fenster, zum
    // Aufräumen.
    function verwaiste() {
      if (andererFilter() || (sicht.art !== "liste" && sicht.art !== "bilder")) return [];
      const liste = zahlen.filter((z) => !z.bekannt && gesucht(z, ""));
      if (!liste.length) return [];
      const titelZeile = el("h3", "adm-tier-titel");
      titelZeile.append(el("span", "adm-tier-marke", "Kein Spiel mehr"), el("span", "adm-tier-zahl", zahlWort(liste.length, "Bestenliste", "Bestenlisten")));
      const gitter = el("div", "adm-auswahl");
      liste.forEach((z) => {
        const zeile = el("div", "adm-wahl ist-verwaist");
        zeile.dataset.spiel = z.id;
        const b = el("button", "adm-wahl-feld");
        b.type = "button";
        b.dataset.rolle = "feld";
        b.append(el("span", "adm-wahl-name", `${z.id} (kein Spiel mehr)`), el("span", "adm-wahl-zahl", `${zahlWort(z.spieler, "Spieler", "Spieler")} · ${rundenText(z)}`));
        b.addEventListener("click", () => oeffne(z.id));
        zeile.append(b);
        gitter.append(zeile);
      });
      return [titelZeile, gitter];
    }

    // --- Zeichnen -------------------------------------------------------------
    // Die Turniere im Filter, das neueste zuerst. Nur neu, wenn sich die Liste
    // geändert hat: Eine offene Auswahl ginge sonst zu.
    let turnierListe = "";
    function stelleTurniere() {
      const paare = [["", "Egal"], ...stand.turniere.slice().sort((a, b) => b.startMs - a.startMs).map((t) => [`t:${t.id}`, t.name])];
      // Ein gemerktes Turnier, solange die Turniere noch laden – und keines
      // mehr, wenn es das Turnier nicht mehr gibt.
      if (turnierGewaehlt() && !paare.some(([wert]) => wert === ansicht.filter.wahl)) {
        if (stand.turniereGeladen) ansicht.filter.wahl = "alle";
        else paare.push([ansicht.filter.wahl, "Turnier..."]);
      }
      const jetzt = JSON.stringify(paare);
      if (jetzt !== turnierListe) {
        turnierListe = jetzt;
        felder.turnier.wahl.replaceChildren(...auswahlFeld("", paare).children);
      }
      felder.turnier.wahl.value = turnierGewaehlt() ? ansicht.filter.wahl : "";
    }

    function zeichne() {
      bereich.zahl.textContent = `${zahlWort(stand.bekannte.length, "Spiel", "Spiele")} · ${stand.offen.size} auf der Startseite`;
      // Zugeklappt: erst beim Öffnen (beimOeffnen).
      if (bereich.inhalt.hidden) return;
      rechne();
      const liste = gezeigt();
      inListe = [];

      if (suche.value !== sicht.q) suche.value = sicht.q;
      [...arten.children].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.art === sicht.art)));
      [...ansichtLeiste.children].forEach((b, i) => {
        const [id, , gehoert] = ANSICHTEN[i];
        b.setAttribute("aria-pressed", String(id === sicht.ansicht));
        // Wer schon im Wochencup war, steht in den Wochen – und die laden noch.
        b.lastChild.textContent = id === "bereit" && !stand.turniereGeladen ? "…"
          : String(bekannte().filter((z) => gehoert(z, aendern.von(z.id), cup(z.id))).length);
      });
      stelleTurniere();
      stelleCupFuerAlle();
      // Eine Spalte, nach der nur die Überschrift sortiert, steht dann auch in
      // der Auswahl.
      const sortiert = sicht.sort.slice(0, -1);
      const sortPaare = SP_SORT.some(([wert]) => wert === sicht.sort) ? SP_SORT
        : [...SP_SORT, [sicht.sort, `Nach ${SP_SPALTEN.find(([key]) => key === sortiert)?.[1] || sortiert}`]];
      if (felder.sort.wahl.options.length !== sortPaare.length || ![...felder.sort.wahl.options].some((o) => o.value === sicht.sort)) {
        felder.sort.wahl.replaceChildren(...auswahlFeld("", sortPaare).children);
      }
      ["tier", "stand", "start", "cup", "sort", "gruppe"].forEach((was) => { felder[was].wahl.value = sicht[was]; });
      Object.entries(felder).forEach(([was, { wahl }]) => wahl.classList.toggle("ist-gesetzt", was !== "sort" && wahl.value !== ""));
      // Die Tafel hat immer Spalten, nach Stand oder nach Tier; beim Einstufen
      // steht ein Spiel allein da.
      const tafel = sicht.art === "tafel";
      felder.gruppe.text.textContent = tafel ? "Spalten" : "Gruppieren";
      felder.gruppe.label.hidden = sicht.art === "stufen";
      [...felder.gruppe.wahl.options].forEach((o) => { o.hidden = tafel && o.value !== "stand" && o.value !== "tier"; o.disabled = o.hidden; });
      if (tafel && sicht.gruppe !== "tier") felder.gruppe.wahl.value = "stand";

      const turnier = turnierImFilter(stand);
      summeZahl.textContent = `${liste.length} von ${zahlWort(stand.bekannte.length, "Spiel", "Spielen")}`;
      summeRest.textContent = turnierGewaehlt() && (!turnier || stand.turnierFilter.laedt) ? "Das Turnier wird geladen …"
        : !liste.length ? ""
        : `${rundenText({ runden: liste.reduce((n, z) => n + z.runden, 0) })} · ${dauerText(liste.reduce((n, z) => n + z.zeit, 0))} gespielt${turnier ? ` im Turnier «${turnier.name}»` : ""}`;
      filterWeg.hidden = !sicht.q.trim() && !andererFilter();

      // Wer gerade in einer Zeile war, bleibt dort – auch wenn sie wandert.
      const aktiv = inhalt.contains(document.activeElement) ? document.activeElement : null;
      const beimStufen = Boolean(aktiv?.closest(".adm-sp-stufe"));
      // Zieht die Zeile mit dem Fokus um, misst der Browser die Seite mitten
      // darin aus – ohne die Liste ist sie kurz, und er springt nach oben.
      const oben = window.scrollY;
      let danach = () => {};
      let knoten;
      zeigeZwei();
      if (!liste.length) knoten = [el("p", "adm-hinweis", sicht.q.trim() && !zwei.hidden ? "Kein Spiel mit Bestenliste passt dazu." : "Kein Spiel passt dazu.")];
      else if (sicht.art === "bilder") knoten = bilderMalen(liste);
      else if (sicht.art === "tafel") ({ knoten, danach } = tafelMalen(liste));
      else if (sicht.art === "stufen") knoten = stufenMalen(liste);
      else knoten = listeMalen(liste);
      const reste = verwaiste();
      if (reste.length && !liste.length) knoten = [];
      inhalt.replaceChildren(...knoten, ...reste);
      danach();
      if (beimStufen) inhalt.querySelector(".adm-sp-stufe-name")?.focus({ preventScroll: true });
      else if (aktiv?.isConnected && document.activeElement !== aktiv) aktiv.focus({ preventScroll: true });
      if (window.scrollY !== oben) window.scrollTo({ top: oben, behavior: "instant" });
      zeigeAlle();
      zeigeSammel();
    }

    spieleTasten = (ereignis) => {
      if (!bereich.block.isConnected || bereich.inhalt.hidden) return;
      // Nicht in einem Feld, nicht unter einem Fenster, dem Spiel oder dem
      // Turnierformular.
      if (ereignis.target.closest?.("input, select, textarea") || ereignis.altKey || !bereich.block.offsetParent) return;
      if (document.body.classList.contains("adm-dash-offen") || document.body.classList.contains("adm-spiel-offen")) return;
      if (ereignis.ctrlKey || ereignis.metaKey) {
        if (ereignis.key !== "z" || ereignis.shiftKey) return;
        ereignis.preventDefault();
        aendern.rueck();
        return;
      }
      if (ereignis.key === "/") {
        ereignis.preventDefault();
        suche.focus();
        suche.select();
        return;
      }
      // Eingestuft wird nur, was man auch sieht.
      const stufenBild = inhalt.querySelector(".adm-sp-stufe")?.getBoundingClientRect();
      if (!anDerReihe || !stufenBild || stufenBild.bottom < 0 || stufenBild.top > window.innerHeight) return;
      if (/^[1-5]$/.test(ereignis.key)) stufe(Number(ereignis.key));
      else if (ereignis.key.toLowerCase() === "t") stufe(8);
      else if (ereignis.key === " " && !ereignis.target.closest?.("button, a")) {
        ereignis.preventDefault();
        ueberspringe();
      }
    };

    stand.hoerer.add(() => { zahlen = null; zeichne(); });
    zeichne();
    return bereich;
  }

  /*
   * Dasselbe Spiel im Wochencup und in den Turnieren – die laufenden, je mit
   * der Zahl der Einträge, wer vorne steht und «Hier leeren». Mit einem
   * Turnier im Filter nur dieses, auch wenn es vorbei ist.
   *
   * Der Wochencup und jedes Turnier führen ihre eigene Bestenliste (cloud.js,
   * miniTurniere/<id>/eintraege), und «Bestenliste leeren» fasst sie nicht
   * an. Bis Dezember 2026 sagte das Fenster davon nichts: Es stand «Noch hat
   * niemand gespielt» da, und im Wochencup lag der Rekord weiter vorne –
   * leeren liess er sich dort nirgends, denn die Wochen stehen nicht im
   * Bereich «Turniere».
   *
   * da bekommt die Namen der Turniere, die hier stehen (für die Rückfrage
   * von «Bestenliste leeren»).
   */
  function spielInTurnieren(stand, spiel, name, neuLaden, { turnier = null, offen, da = () => {} }) {
    const box = el("section", "adm-dash-teil adm-spiel-turniere");
    box.hidden = true;
    box.append(el("h3", "", turnier ? "Aufräumen im Turnier" : "Im Wochencup und in Turnieren"));
    if (!turnier) box.append(el("p", "adm-klein", "Der Wochencup und jedes Turnier führen ihre eigene Bestenliste. Was oben gelöscht wird, bleibt hier stehen."));
    (async () => {
      let staende = [];
      try {
        if (turnier) {
          staende = [await stand.turnierStand?.(turnier.id)];
        } else {
          await stand.turniereBereit;
          staende = (stand.turnierStaende || []).filter(({ t }) => (tn()?.lage?.(t) || "laeuft") !== "beendet");
        }
      } catch { staende = []; }
      if (!offen()) return;
      const zeilen = staende.filter(Boolean)
        .map(({ t, eintraege }) => ({ t, darin: (Array.isArray(eintraege) ? eintraege : []).filter((e) => e?.id && e.game === spiel) }))
        .filter(({ darin }) => darin.length);
      if (!zeilen.length) return;
      const liste = el("div", "adm-dash-turniere");
      zeilen.forEach(({ t, darin }) => {
        const lage = tn()?.lage?.(t) || "laeuft";
        const vorne = (mini()?.rangliste?.(darin) || [])[0];
        // Wer nur begonnen oder 0 Punkte hat, steht in keiner Liste – sein
        // Eintrag zählt die Versuche und geht beim Leeren mit.
        const ergebnisse = darin.filter((e) => !ohneErgebnis(e)).length;
        const zeile = el("div", "adm-dash-turnier");
        zeile.dataset.turnier = t.id;
        zeile.append(
          el("strong", "", t.name),
          el("span", `adm-marke ist-${lage}`, LAGE_WORT[lage] || lage),
          el("span", "adm-klein", [ergebnisse ? zahlWort(ergebnisse, "Eintrag", "Einträge") : "noch kein Ergebnis, nur begonnene Runden", vorne ?`vorne ${vorne.name} mit ${vorne.punkte} ${einheit(spiel)}` : ""].filter(Boolean).join(" · ")),
          knopf("Hier leeren", "adm-knopf-weg", async () => {
            const versuche = t.versuche ? " Wer dort gespielt hat, hat danach wieder alle Versuche." : "";
            if (!window.confirm(`Die Bestenliste von ${name} in «${t.name}» leeren – ${ergebnisse ? `${zahlWort(ergebnisse, "Eintrag", "Einträge")} samt Läufen` : "nur begonnene Runden"}?${versuche} Die anderen Spiele bleiben. Das lässt sich nicht rückgängig machen.`)) return;
            const entferne = stand.entferneAusTurnier || ((x, ids) => cloud().loescheTurnierEintraege(x.id, ids));
            await undNeu(() => entferne(t, darin.map((e) => e.id)), neuLaden);
          }),
        );
        liste.append(zeile);
      });
      box.append(liste);
      box.hidden = false;
      da(zeilen.map(({ t }) => t.name));
    })();
    return box;
  }

  /*
   * Zuoberst im Fenster eines Spiels, was der Admin dazu sagt: wie gut es
   * ist, was noch zu tun ist, ob es auf der Startseite steht, in welche Woche
   * des Wochencups es kommt, und eine Notiz – dieselben Angaben wie in der
   * Liste (spieleAendern), nur als Knöpfe. Die Notiz ist gespeichert, sobald
   * man das Feld verlässt oder das Fenster schliesst.
   */
  function spielAngaben(stand, spiel) {
    const box = el("section", "adm-dash-teil adm-sp-angaben");
    const links = el("div", "adm-sp-angaben-wahl");
    const knoepfe = [];
    const reihe = (was, ueber, paare) => {
      const gruppe = el("div", "adm-sp-segment");
      gruppe.setAttribute("role", "group");
      gruppe.setAttribute("aria-label", ueber);
      paare.forEach(([wert, text]) => {
        const b = knopf(text, "adm-sp-seg", () => stand.spiele.setze([spiel], { [was]: wert }));
        b.dataset[was] = String(wert);
        knoepfe.push([b, was, wert]);
        gruppe.append(b);
      });
      links.append(el("h3", "", ueber), gruppe);
    };
    reihe("tier", "Wie gut ist es?", TIER_WAHL());
    reihe("stand", "Was ist noch zu tun?", STAND_WAHL());
    const startLabel = el("label", "adm-sp-haken");
    const start = el("input");
    start.type = "checkbox";
    start.dataset.rolle = "haken";
    start.addEventListener("change", () => stand.spiele.setze([spiel], { start: start.checked }));
    startLabel.append(start, el("span", "", "Auf der Startseite"));
    const cupWahl = auswahlFeld("adm-tier-wahl adm-sp-cup", [], "Wochencup");
    cupWahl.dataset.rolle = "cup";
    cupWahl.addEventListener("change", () => stand.spiele.cup([spiel], cupWahl.value));
    const cupZeile = el("p", "adm-klein adm-sp-cup-zeile");
    links.append(startLabel, el("h3", "", "Wann im Wochencup?"), cupWahl, cupZeile);

    const rechts = el("div", "adm-sp-angaben-notiz");
    const bild = el("img", "adm-sp-bild");
    bild.alt = "";
    bild.src = mini()?.bildPfad?.(spiel, "klein") || "";
    const notizLabel = el("label", "adm-sp-notiz-feld");
    const notiz = el("textarea", "adm-feld");
    notiz.rows = 3;
    notiz.maxLength = cloud()?.NOTIZ_MAX || 1000;
    notiz.placeholder = "Zum Beispiel: Steuerung zu schwammig";
    notiz.value = stand.spiele.von(spiel).notiz;
    let stehtDa = notiz.value;
    const sichereNotiz = () => {
      const neu = notiz.value.trim();
      if (neu === stehtDa) return;
      stehtDa = neu;
      stand.spiele.setze([spiel], { notiz: neu });
    };
    notiz.addEventListener("change", sichereNotiz);
    notizLabel.append(el("span", "adm-sp-notiz-wort", "Notiz"), notiz, el("span", "adm-klein", "Nur für dich. Sie steht auch in der Liste, und die Suche findet sie."));
    rechts.append(bild, notizLabel);
    box.append(links, rechts);

    function stelle() {
      const v = stand.spiele.von(spiel);
      knoepfe.forEach(([b, was, wert]) => b.setAttribute("aria-pressed", String(v[was] === wert)));
      start.checked = v.start;
      const plan = cupPlan(stand);
      const wochen = cupText(cupVon(stand).get(spiel));
      stelleCupWahl(cupWahl, stand, plan, spiel);
      cupZeile.textContent = !stand.turniereGeladen ? "Wird geladen …" : wochen ? `Dabei: ${wochen}.` : "Noch nie dabei.";
      // Zurückgenommen: Das Feld zeigt, was gilt – ausser es wird gerade
      // darin geschrieben. Ging das Speichern schief, bleibt der Text stehen,
      // und beim Schliessen versucht es sichereNotiz noch einmal.
      if (v.notiz !== stehtDa && document.activeElement !== notiz) {
        stehtDa = v.notiz;
        if (!stand.spiele.lage.gescheitert) notiz.value = v.notiz;
      }
    }
    stand.hoerer.add(stelle);
    stelle();
    return { box, zu() { sichereNotiz(); stand.hoerer.delete(stelle); } };
  }

  /*
   * Das Fenster eines Spiels: oben, was der Admin dazu sagt (spielAngaben);
   * dann wie viele spielen, wie oft, wie lange, wer den Rekord hält, wann
   * zuletzt und seit wann es dabei ist; darunter die Bestenliste, nach jeder
   * Spalte zu sortieren (ein Tipp auf die Überschrift, ein zweiter dreht
   * um), mit «Namen ändern» und «Löschen» je Eintrag. Ein Tipp auf einen
   * Namen öffnet seine Auswertung. Dann dasselbe Spiel im Wochencup und in
   * den Turnieren (spielInTurnieren), ganz unten «Bestenliste leeren» – wenn
   * ein Spiel umgebaut wurde und die alten Zahlen nichts mehr bedeuten.
   * Nach jeder Änderung wird neu gelesen, und das Fenster steht wieder da
   * (neuLaden merkt sich, welches Spiel es war).
   *
   * Steht ein Turnier im Filter, ist es die Bestenliste dieses Spiels im
   * Turnier (spielZahlen) – je Eintrag nur zum Ansehen: Sie tragen dieselben
   * Kennungen wie die in der App, und «Löschen» hier träfe die in der App.
   * Die ganze Liste leeren geht darunter (spielInTurnieren).
   */
  function zeigeSpielFenster(stand, spiel, neuLaden) {
    if (turnierGewaehlt() && stand.turnierFilter.laedt) {
      wennTurnierDa(stand, () => zeigeSpielFenster(stand, spiel, neuLaden));
      return;
    }
    const z = spielZahlen(stand, spiel);
    const name = titelOderRest(spiel, z.bekannt);
    let angaben = null;
    const fenster = dashFenster({
      titelText: name,
      unter: [
        z.turnier ? `im Turnier «${z.turnier.name}»` : "",
        ...(z.eintraege.length
          ? [zahlWort(z.eintraege.length, "Eintrag", "Einträge"), `zuletzt gespielt ${wann(z.zuletzt)}`]
          : [z.turnier ? "Im Turnier hat noch niemand gespielt." : "Noch hat niemand gespielt."]),
      ].filter(Boolean).join(" · "),
      spiel,
      beimSchliessen: () => angaben?.zu(),
    });
    const { karte } = fenster;
    karte.classList.add("adm-dash-spiel");

    // Unter dem Kopf: ▶ Spielen – und, sobald gelesen ist, ob es seinen Lauf
    // gibt, ▶ Rekord ansehen.
    const rekord = z.liste[0];
    const marken = el("div", "adm-dash-marken");
    if (z.bekannt) {
      marken.append(knopf("▶ Spielen", "adm-knopf-klein", () => zeigeSpiel(spiel)));
      // Eine Runde mit jeder Aufgabe einmal – zum Ausprobieren, sie zählt nicht.
      if (TESTRUNDE[spiel]) marken.append(knopf(TESTRUNDE[spiel], "adm-knopf-klein", () => zeigeSpiel(spiel, { test: true })));
      angaben = spielAngaben(stand, spiel);
      karte.append(marken, angaben.box);
    }

    // Die besten Läufe der Einträge (abspielbareLaeufe): Kennung → Lauf. Sie
    // kommen nach, die Liste steht schon vorher da.
    const laeufe = new Map();

    const zahlen = el("div", "adm-streifen adm-dash-zahlen");
    zahlen.append(
      dashKachel(z.spieler, z.spieler === 1 ? "Spieler" : "Spieler"),
      dashKachel(z.runden, z.runden === 1 ? "Runde" : "Runden"),
      dashKachel(dauerText(z.zeit), "Spielzeit"),
      dashKachel(rekord ? rekord.punkte : "–", rekord ? `${einheit(spiel)} · ${rekord.name}` : "Rekord"),
      dashKachel(wannKurz(z.zuletzt), "zuletzt gespielt"),
    );
    if (z.bekannt && seitVon(spiel)) zahlen.append(dashKachel(seitText(spiel), "dabei seit"));
    // Ein Datum ist länger als eine Zahl – es bekommt kleinere Ziffern.
    [...zahlen.children].slice(4).forEach((k) => k.classList.add("ist-datum"));

    const teil = (ueber) => {
      const box = el("section", "adm-dash-teil");
      box.append(el("h3", "", ueber));
      return box;
    };

    // Die Bestenliste: ein Eintrag je Gerät. Ein Name auf mehreren Geräten
    // hat einen Platz – die weiteren Einträge stehen als das, was sie sind.
    const platzVon = new Map(z.liste.map((e) => [schluesselVon(e.name), e.platz]));
    const schonDa = new Set();
    const zeilen = z.eintraege
      .slice()
      .sort((a, b) => b.punkte - a.punkte || a.updatedAtMs - b.updatedAtMs)
      .map((eintrag, i) => {
        const schluessel = schluesselVon(eintrag.name);
        const haupt = !schonDa.has(schluessel);
        schonDa.add(schluessel);
        return { eintrag, reihe: i, haupt, platz: platzVon.get(schluessel) || 0 };
      });
    const bestenliste = sortierTabelle("bestenliste", [
      {
        key: "platz", titel: "Platz", zahl: true, wert: (r) => r.reihe,
        zelle: (r) => (r.haupt ? platzMarke(r.platz) : el("small", "adm-von", "weiteres Gerät")),
      },
      {
        key: "name", titel: "Name", klasse: "adm-name", wert: (r) => r.eintrag.name.toLocaleLowerCase("de"),
        zelle: (r) => {
          // Ein Bruchstück: Knopf und Kennung kommen so direkt in die Zelle.
          const wer = document.createDocumentFragment();
          wer.append(personKnopf(r.eintrag.name, () => zeigeAuswertung(stand, schluesselVon(r.eintrag.name), neuLaden)));
          wer.append(el("small", "adm-kennung", r.eintrag.spieler));
          return wer;
        },
      },
      { key: "punkte", titel: einheit(spiel), zahl: true, ab: true, wert: (r) => r.eintrag.punkte },
      // ▶ – der beste Lauf dieses Eintrags, sobald gelesen ist, dass es ihn gibt.
      {
        key: "lauf", titel: "", klasse: "adm-lauf",
        zelle: (r) => {
          const lauf = laeufe.get(r.eintrag.spieler);
          return lauf ? ansehenKnopf(spiel, lauf, { bestwert: r.eintrag.punkte }) : "";
        },
      },
      { key: "runden", titel: "Runden", zahl: true, ab: true, wert: (r) => r.eintrag.versuche },
      { key: "zeit", titel: "Spielzeit", zahl: true, ab: true, klasse: "adm-breit", wert: (r) => Number(r.eintrag.spielMs) || 0, zelle: (r) => dauerText(r.eintrag.spielMs) },
      { key: "zuletzt", titel: "Zuletzt", zahl: true, ab: true, wert: (r) => Number(r.eintrag.updatedAtMs) || 0, zelle: (r) => wannKurz(r.eintrag.updatedAtMs) },
      {
        key: "aktionen", titel: "", klasse: "adm-aktionen",
        zelle: (r) => {
          // Im Turnier nur zum Ansehen (siehe oben).
          if (z.turnier) return "";
          const aktionen = document.createDocumentFragment();
          aktionen.append(knopf("Namen ändern", "adm-knopf-klein", async () => {
            const neu = window.prompt("Neuer Name (höchstens 24 Zeichen):", r.eintrag.name);
            if (neu === null) return;
            const sauber = String(neu).replace(/\s+/g, " ").trim().slice(0, 24);
            if (!sauber) return;
            await undNeu(() => benenneUm(r.eintrag.id, sauber), neuLaden);
          }));
          // Löschen fragt nach. Ein Eintrag ist weg, wenn er weg ist – und die
          // beiden Knöpfe liegen nebeneinander.
          aktionen.append(knopf("Löschen", "adm-knopf-weg", async () => {
            if (!window.confirm(`"${r.eintrag.name}" aus ${name} löschen?`)) return;
            await undNeu(() => loesche(r.eintrag), neuLaden);
          }));
          return aktionen;
        },
      },
    ], { standard: { key: "platz", ab: false }, leer: z.turnier ? "Im Turnier hat noch niemand gespielt." : "Noch hat niemand gespielt.", klasse: "adm-bestenliste" });
    bestenliste.zeige(zeilen);
    const liste = teil(z.turnier ? `Bestenliste im Turnier «${z.turnier.name}»` : "Bestenliste");
    if (z.turnier) {
      liste.append(el("p", "adm-klein", "Nur, was in diesem Turnier gespielt wurde. Einen Namen entfernen: ein Tipp darauf, dann «Löschen…». Die ganze Liste leeren: gleich darunter."));
    }
    liste.append(bestenliste.wirt);
    // Was das ▶ zeigt – und warum es nicht überall steht.
    const laufHinweis = el("p", "adm-klein adm-lauf-hinweis",
      "Aufgezeichnet wird je Spieler und Gerät nur der beste Lauf – das ▶ neben der Zahl spielt ihn ab. Fehlt es, gibt es vom Bestwert keine Aufzeichnung (er stammt aus der Zeit davor).");
    laufHinweis.hidden = true;
    liste.append(laufHinweis);

    // Dasselbe Spiel im Wochencup und in den Turnieren – es kommt nach, sobald
    // sie gelesen sind.
    let auchIn = [];
    karte.append(zahlen, liste, spielInTurnieren(stand, spiel, name, neuLaden, {
      turnier: z.turnier, offen: fenster.offen, da: (namen) => { auchIn = namen; },
    }));

    // Die Läufe lesen: je Eintrag einer, nur für dieses Spiel. Was ankommt,
    // zeichnet die Liste neu – und setzt ▶ Rekord ansehen oben dazu. Die
    // Läufe in der App, also nicht im Turnier.
    if (z.bekannt && !z.turnier && mini()?.ansehArt?.(spiel)) {
      // Mit der Zahl je Eintrag: Nach einer Aktion (neuLaden) liest das
      // Fenster dieselben Läufe nicht noch einmal (cloud.js, geister).
      Promise.resolve(mini()?.abspielbareLaeufe?.(spiel, z.eintraege.filter((e) => e.punkte > 0).map((e) => e.spieler),
        { punkte: Object.fromEntries(z.eintraege.map((e) => [e.spieler, Number(e.punkte) || 0])) }))
        .then((gefunden) => {
          (gefunden || []).forEach((g) => laeufe.set(g.spieler, g));
          if (!fenster.offen()) return;
          laufHinweis.hidden = !z.eintraege.length;
          if (!laeufe.size) return;
          bestenliste.zeichne();
          // Oben nur der Lauf, der wirklich der Rekord ist.
          const vomRekord = rekord ? laeufe.get(rekord.spieler) : null;
          if (vomRekord && vomRekord.punkte >= rekord.punkte) marken.append(ansehenKnopf(spiel, vomRekord, { bestwert: rekord.punkte, text: "▶ Rekord ansehen" }));
        })
        .catch((fehler) => console.warn("Die Läufe liessen sich nicht lesen", fehler));
    }

    if (z.eintraege.length && !z.turnier) {
      const aufraeumen = teil("Aufräumen");
      aufraeumen.append(el("p", "adm-klein", "Wenn ein Spiel umgebaut wurde und die alten Zahlen nichts mehr bedeuten: die ganze Bestenliste auf einmal, mit den Geistern."));
      const zeile = el("div", "adm-kopf-aktionen");
      zeile.append(knopf("Bestenliste leeren", "adm-knopf-weg", async () => {
        if (!window.confirm(`Die ganze Bestenliste von ${name} leeren – ${z.eintraege.length === 1 ? "den einen Eintrag" : `alle ${z.eintraege.length} Einträge`} samt Geistern?${auchIn.length ? ` In ${auchIn.map((n) => `«${n}»`).join(", ")} bleibt die Liste stehen – dort leert sie «Hier leeren».` : ""} Das lässt sich nicht rückgängig machen.`)) return;
        await undNeu(() => loesche(z.eintraege), neuLaden);
      }));
      aufraeumen.append(zeile);
      karte.append(aufraeumen);
    }
    fenster.zeige();
  }

  // ---------------------------------------------------------------------------
  // Der Spielverlauf: jede Runde für sich
  // ---------------------------------------------------------------------------
  /*
   * Die Auswertung zählt zusammen – Bestwert, Runden, Spielzeit je Spiel.
   * Der Spielverlauf zeigt, was dahintersteht: jede Runde aus dem
   * Rundenprotokoll (miniRunden, cloud.js rundenVonGeraeten), mit Tag und
   * Uhrzeit auf die Sekunde (wann sie zu Ende war), Spiel, Punkten, Dauer
   * und woher sie kam – aus der App, einem Turnier oder einem Multiplayer.
   *
   * Er steht zweimal: in der Auswertung eines Spielers (alles, was er je
   * gespielt hat, App und Turniere zusammen) und im Fenster eines Spielers
   * im Turnier (nur die Runden dieses Turniers, zeigeTurnierSpieler).
   */
  const VERLAUF_SEITE = 100;
  // Ein Ergebnis im Turnier darf bis zehn Minuten nach dem Ende kommen
  // (firestore.rules) – und eine Uhr, die etwas danebenliegt, gibt es auch.
  const VORLAUF_MS = 10 * MINUTE;
  const NACHLAUF_MS = 15 * MINUTE;
  // Ein Multiplayer ohne Zeit für seinen Endstand (von früher): so lange
  // nach seinem Beginn gehört eine Runde noch zu ihm.
  const ABEND_MS = 12 * STUNDE;

  const uhrGenau = (ms) => {
    const d = new Date(ms);
    return `${zwei(d.getHours())}:${zwei(d.getMinutes())}:${zwei(d.getSeconds())}`;
  };

  // Die Dauer einer Runde, genauer als dauerText: 52 s, 3:05 min.
  function rundenDauer(ms) {
    const sekunden = Math.round((Number(ms) || 0) / 1000);
    if (!sekunden) return "–";
    if (sekunden < 60) return `${sekunden} s`;
    return `${Math.floor(sekunden / 60)}:${zwei(sekunden % 60)} min`;
  }

  /*
   * Die Runden einzelner Geräte, je Gerät einmal gelesen: Wer die
   * Auswertung zweimal öffnet oder vom Turnier zum Spieler wechselt, liest
   * sie nicht noch einmal. Nach «Neu laden» und nach jeder Änderung gibt es
   * einen neuen Stand – und mit ihm frische Runden.
   */
  function rundenDerGeraete(stand, kennungen) {
    const gelesen = stand.rundenJeGeraet;
    const welche = [...new Set(kennungen)].filter(Boolean);
    return Promise.all(welche.map((kennung) => {
      if (!gelesen.has(kennung)) {
        const frage = Promise.resolve(cloud()?.rundenVonGeraeten?.([kennung]))
          .then((liste) => (Array.isArray(liste) ? liste : []));
        // Ging es schief, fragt das nächste Mal noch einmal.
        frage.catch(() => gelesen.delete(kennung));
        gelesen.set(kennung, frage);
      }
      return gelesen.get(kennung);
    })).then((listen) => {
      const schon = new Set();
      return listen.flat()
        .filter((r) => !schon.has(r.id) && schon.add(r.id))
        .sort((a, b) => a.zeitMs - b.zeitMs);
    });
  }

  /*
   * Aus welchem Turnier eine Runde kam. Das Protokoll sagt nur «turnier»
   * oder «live» (Multiplayer), nicht welches – mehr lassen die Regeln dort
   * nicht zu. Welches, ergibt sich aus dem, was die Turniere selbst wissen
   * (stand.turnierStaende: jedes Turnier mit seinen Einträgen und seinen
   * Multiplayern):
   *
   *   turnier   das Spiel gehört zum Turnier, die Runde endete, während es
   *             lief (bis NACHLAUF_MS danach), und der Spieler hat dort in
   *             diesem Spiel einen Eintrag – unter derselben Kennung oder
   *             demselben Namen
   *   live      ein Multiplayer des Turniers mit diesem Spiel, zwischen
   *             seinem Beginn und seinem Endstand, und der Spieler steht im
   *             Endstand
   *
   * Eine Runde aus der App gehört nie zu einem Turnier, eine aus einem
   * Multiplayer ohne Turnier auch nicht. Passen zwei (zwei Turniere zur
   * selben Zeit mit demselben Spiel, und er spielt in beiden), gilt das, in
   * dessen eigentliche Zeit sie fällt, dann das mit seiner Kennung, dann
   * das jüngere.
   */
  function turnierZuordnung(staende) {
    // Wer in welchem Spiel einen Eintrag hat – je Turnier einmal
    // nachgeschlagen, nicht für jede Runde neu. Sind die Einträge nicht zu
    // haben (null), genügen Spiel und Zeit.
    const wer = (liste) => ({
      kennungen: new Set(liste.map((e) => e.spieler)),
      namen: new Set(liste.map((e) => namensSchluessel(e.name))),
    });
    const liste = (staende || []).filter((s) => s?.t).map(({ t, eintraege, abende }) => ({
      t,
      jeSpiel: Array.isArray(eintraege)
        ? new Map(t.spiele.map((spiel) => [spiel, wer(eintraege.filter((e) => e.game === spiel))]))
        : null,
      abende: (abende || []).map((a) => ({ a, ende: a.updatedAtMs || a.erstelltMs + ABEND_MS, ...wer(a.endstand) })),
    }));
    return (r, name) => {
      if (r.quelle !== "turnier" && r.quelle !== "live") return null;
      const schluessel = namensSchluessel(name);
      const treffer = [];
      liste.forEach(({ t, jeSpiel, abende }) => {
        if (r.quelle === "turnier") {
          if (!t.spiele.includes(r.game)) return;
          if (r.zeitMs < t.startMs - VORLAUF_MS || r.zeitMs > t.endeMs + NACHLAUF_MS) return;
          const hier = jeSpiel?.get(r.game);
          const kennung = Boolean(hier?.kennungen.has(r.spieler));
          if (hier && !kennung && !hier.namen.has(schluessel)) return;
          treffer.push({ t, abend: null, drin: r.zeitMs >= t.startMs && r.zeitMs <= t.endeMs, kennung, ab: t.startMs });
          return;
        }
        abende.forEach(({ a, ende, kennungen, namen }) => {
          if (a.spiele.length && !a.spiele.includes(r.game)) return;
          if (r.zeitMs < a.erstelltMs - VORLAUF_MS || r.zeitMs > ende + NACHLAUF_MS) return;
          const kennung = kennungen.has(r.spieler);
          if (!kennung && !namen.has(schluessel)) return;
          treffer.push({ t, abend: a, drin: r.zeitMs >= a.erstelltMs && r.zeitMs <= ende, kennung, ab: a.erstelltMs });
        });
      });
      treffer.sort((a, b) => Number(b.drin) - Number(a.drin) || Number(b.kennung) - Number(a.kennung) || b.ab - a.ab);
      return treffer[0] ? { t: treffer[0].t, abend: treffer[0].abend } : null;
    };
  }

  // Woher eine Runde kam, als Marke. Im Fenster eines Turniers (imTurnier)
  // steht das Turnier nicht bei jeder Runde noch einmal.
  function woherMarke(r, imTurnier) {
    const zu = r.zu;
    let text = "App";
    let erklaert = "In der App gespielt";
    if (r.quelle === "turnier") {
      text = imTurnier ? "Versuch" : `Turnier · ${zu ? zu.t.name : "?"}`;
      erklaert = zu ? `Im Turnier «${zu.t.name}» gespielt` : "In einem Turnier gespielt, das hier nicht (mehr) zu finden ist";
      if (!zu && !imTurnier) text = "Turnier";
    }
    if (r.quelle === "live") {
      text = zu ? `Multiplayer · ${imTurnier ? zu.abend.name : zu.t.name}` : "Multiplayer";
      erklaert = zu ? `Im Multiplayer «${zu.abend.name}» des Turniers «${zu.t.name}» gespielt` : "In einem Multiplayer gespielt";
    }
    const marke = el("span", `adm-marke adm-woher ist-${r.quelle || "app"}`, text);
    marke.title = erklaert;
    return marke;
  }

  /*
   * Die Liste selbst. Nach Tagen gruppiert, je Tag die Zahl der Runden und
   * ihre Dauer zusammen; die neuesten zuerst oder die ältesten; je
   * VERLAUF_SEITE auf einmal, «Weitere zeigen» holt die nächsten. ★ steht
   * bei der besten Runde je Spiel (der ersten, die diesen Wert erreichte).
   *
   * Filtern lässt sich hier nach Spiel, nach woher (App, Turniere,
   * Multiplayer, ein einzelnes Turnier) und nach Tag. Was darüber gilt
   * (Tier, Zeitraum, das Turnier), filtert schon, wer die Runden hereingibt
   * (setze). In jeder Auswahl steht nur, was in den Runden vorkommt, mit der
   * Zahl der Runden, die mit den übrigen Filtern dazu passen.
   *
   *   tage       die Auswahl eines Tags zeigen (im Turnier; die Auswertung
   *              hat dafür oben den Zeitraum)
   *   imTurnier  im Fenster eines Turniers: «Versuche» statt «Turniere»,
   *              keine Auswahl eines einzelnen Turniers, und die Spalte
   *              «Woher» nur, wenn es Multiplayer-Runden gibt
   *   bekannt    ob es das Spiel noch gibt
   */
  function spielverlauf({ tage: mitTagen = false, imTurnier = false, bekannt = () => true } = {}) {
    const { box, inhalt, zahl } = dashTeil("verlauf", "Spielverlauf", "adm-verlauf");

    const auswahl = (wort) => {
      const s = el("select", "adm-feld adm-filter-wahl");
      s.setAttribute("aria-label", wort);
      return s;
    };
    const spielWahl = auswahl("Welches Spiel");
    const woherWahl = auswahl("Woher");
    const tagWahl = auswahl("Welcher Tag");
    const reihe = el("div", "adm-filter-tiers");
    reihe.setAttribute("role", "group");
    reihe.setAttribute("aria-label", "Reihenfolge");
    const neueZuerst = knopf("Neueste zuerst", "adm-chip", () => { wahl.neu = true; zeichne(); });
    const alteZuerst = knopf("Älteste zuerst", "adm-chip", () => { wahl.neu = false; zeichne(); });
    reihe.append(neueZuerst, alteZuerst);
    const leiste = el("div", "adm-filter adm-verlauf-filter");
    leiste.append(spielWahl, woherWahl, tagWahl, reihe);

    const hinweis = el("p", "adm-hinweis adm-verlauf-hinweis");
    const tabelle = el("table", "adm-tabelle adm-verlauf-tabelle");
    const kopfZeile = el("tr");
    const spalten = [["Uhrzeit", ""], ["Spiel", ""], ["Punkte", "zahl"], ["Dauer", "zahl adm-breit"], ["Woher", "adm-verlauf-woher"]]
      .map(([wort, klasse]) => el("th", klasse, wort));
    kopfZeile.append(...spalten);
    const thead = el("thead");
    thead.append(kopfZeile);
    const body = el("tbody");
    tabelle.append(thead, body);
    const tabellenWirt = el("div", "adm-tabelle-wirt");
    tabellenWirt.append(tabelle);
    const weiter = el("div", "adm-kopf-aktionen adm-verlauf-weiter");
    const mehr = knopf("", "adm-knopf-klein", () => { wieViele += VERLAUF_SEITE; zeichne(); });
    const alle = knopf("", "adm-knopf-klein", () => { wieViele = Infinity; zeichne(); });
    weiter.append(mehr, alle);
    inhalt.append(leiste, hinweis, tabellenWirt, weiter);

    const wahl = { spiel: "", woher: "", tag: "", neu: true };
    let wieViele = VERLAUF_SEITE;
    let lage = { runden: [], laedt: true, fehler: "", hinweis: "", leer: "Noch keine Runde." };

    [[spielWahl, "spiel"], [woherWahl, "woher"], [tagWahl, "tag"]].forEach(([s, schluessel]) => {
      s.addEventListener("change", () => {
        wahl[schluessel] = s.value;
        wieViele = VERLAUF_SEITE;
        zeichne();
      });
    });

    const woherVon = (r) => r.quelle || "app";
    const tagVon = (r) => String(tagesAnfang(r.zeitMs));
    // Ob eine Runde zur Auswahl passt – ohne den Filter «ohne», wenn eine
    // Auswahl ihre eigenen Zahlen zählt.
    const passtHier = (r, ohne = "") => (ohne === "spiel" || !wahl.spiel || r.game === wahl.spiel)
      && (ohne === "woher" || !wahl.woher
        || (wahl.woher.startsWith("t:") ? r.zu?.t.id === wahl.woher.slice(2) : woherVon(r) === wahl.woher))
      && (ohne === "tag" || !wahl.tag || tagVon(r) === wahl.tag);

    // Eine Auswahl neu füllen: «alle» und je Möglichkeit, wie viele Runden
    // mit den anderen Filtern dazu passen. Was gewählt war und gar nicht
    // mehr vorkommt, fällt auf «alle» zurück. Gibt es nur eine Möglichkeit,
    // steht die Auswahl gar nicht da.
    function fuelle(s, schluessel, alleText, gruppen) {
      const option = (wert, text) => {
        const o = el("option", "", text);
        o.value = wert;
        return o;
      };
      const knoten = [option("", alleText)];
      const da = new Set([""]);
      gruppen.forEach(({ ueber, optionen }) => {
        if (!optionen.length) return;
        const gruppe = ueber ? el("optgroup") : null;
        if (gruppe) gruppe.label = ueber;
        optionen.forEach(([wert, text, anzahl]) => {
          da.add(wert);
          const o = option(wert, `${text} (${anzahl})`);
          if (gruppe) gruppe.append(o);
          else knoten.push(o);
        });
        if (gruppe) knoten.push(gruppe);
      });
      if (!da.has(wahl[schluessel])) wahl[schluessel] = "";
      s.replaceChildren(...knoten);
      s.value = wahl[schluessel];
      s.hidden = da.size <= 2 && !wahl[schluessel];
    }

    function zeichne() {
      const runden = lage.runden.slice().sort((a, b) => a.zeitMs - b.zeitMs);
      neueZuerst.setAttribute("aria-pressed", String(wahl.neu));
      alteZuerst.setAttribute("aria-pressed", String(!wahl.neu));

      const zaehle = (ohne, test) => runden.reduce((n, r) => n + (test(r) && passtHier(r, ohne) ? 1 : 0), 0);
      const spiele = [...new Set(runden.map((r) => r.game))]
        .map((id) => [id, titelOderRest(id, bekannt(id))])
        .sort((a, b) => a[1].localeCompare(b[1], "de"));
      fuelle(spielWahl, "spiel", "Alle Spiele", [
        { optionen: spiele.map(([id, text]) => [id, text, zaehle("spiel", (r) => r.game === id)]) },
      ]);
      const arten = [["app", "App"], ["turnier", imTurnier ? "Versuche" : "Turniere"], ["live", "Multiplayer"]]
        .filter(([art]) => runden.some((r) => woherVon(r) === art));
      const turniere = new Map();
      if (!imTurnier) runden.forEach((r) => { if (r.zu) turniere.set(r.zu.t.id, r.zu.t); });
      fuelle(woherWahl, "woher", imTurnier ? "Versuche und Multiplayer" : "Überall", [
        { optionen: arten.map(([art, text]) => [art, text, zaehle("woher", (r) => woherVon(r) === art)]) },
        {
          ueber: "Ein Turnier",
          optionen: [...turniere.values()].sort((a, b) => b.startMs - a.startMs)
            .map((t) => [`t:${t.id}`, t.name, zaehle("woher", (r) => r.zu?.t.id === t.id)]),
        },
      ]);
      const tage = mitTagen ? [...new Set(runden.map(tagVon))].sort((a, b) => Number(b) - Number(a)) : [];
      fuelle(tagWahl, "tag", "Alle Tage", [
        { optionen: tage.map((tag) => [tag, datumText(Number(tag)), zaehle("tag", (r) => tagVon(r) === tag)]) },
      ]);
      if (!mitTagen) tagWahl.hidden = true;

      const gefiltert = runden.filter((r) => passtHier(r));
      if (wahl.neu) gefiltert.reverse();
      zahl.textContent = lage.laedt ? "" : gefiltert.length === runden.length
        ? zahlWort(runden.length, "Runde", "Runden")
        : `${gefiltert.length} von ${zahlWort(runden.length, "Runde", "Runden")}`;
      leiste.hidden = lage.laedt || Boolean(lage.fehler) || !runden.length;
      hinweis.textContent = lage.hinweis || "";
      hinweis.hidden = !lage.hinweis;
      // Im Turnier ohne Multiplayer wäre «Woher» bei jeder Runde dasselbe.
      const mitWoher = !imTurnier || runden.some((r) => r.quelle === "live");
      tabelle.classList.toggle("ohne-woher", !mitWoher);

      // Die beste Runde je Spiel: die erste mit dem höchsten Wert.
      const beste = new Map();
      runden.forEach((r) => { if (!beste.has(r.game) || r.punkte > beste.get(r.game).punkte) beste.set(r.game, r); });

      body.replaceChildren();
      const ganzeZeile = (klasse, inhalt) => {
        const tr = el("tr", klasse);
        const td = el("td");
        td.colSpan = spalten.length;
        td.append(...(Array.isArray(inhalt) ? inhalt : [inhalt]));
        tr.append(td);
        body.append(tr);
      };
      if (lage.laedt) ganzeZeile("adm-leer", "Die Runden werden geladen …");
      else if (lage.fehler) ganzeZeile("adm-leer", `Die Runden sind nicht zu haben: ${lage.fehler}`);
      else if (!gefiltert.length) ganzeZeile("adm-leer", runden.length ? "Keine Runde passt zu dieser Auswahl." : lage.leer);

      // Je Tag: wie viele Runden und wie lange – alle, die passen, nicht nur
      // die gezeigten.
      const jeTag = new Map();
      gefiltert.forEach((r) => {
        const summe = jeTag.get(tagVon(r)) || { runden: 0, ms: 0 };
        summe.runden += 1;
        summe.ms += r.ms;
        jeTag.set(tagVon(r), summe);
      });
      let tagDavor = "";
      if (!lage.laedt && !lage.fehler) gefiltert.slice(0, wieViele).forEach((r) => {
        const tag = tagVon(r);
        if (tag !== tagDavor) {
          tagDavor = tag;
          const summe = jeTag.get(tag);
          ganzeZeile("adm-verlauf-tag", [
            el("strong", "", datumText(r.zeitMs)),
            el("span", "", ` · ${zahlWort(summe.runden, "Runde", "Runden")}${summe.ms ? ` · ${dauerText(summe.ms)}` : ""}`),
          ]);
        }
        const tr = el("tr");
        const uhr = el("td", "adm-verlauf-uhr", uhrGenau(r.zeitMs));
        uhr.title = r.ms
          ? `Begonnen ${uhrGenau(r.zeitMs - r.ms)}, zu Ende ${uhrGenau(r.zeitMs)}`
          : `Zu Ende ${uhrGenau(r.zeitMs)}`;
        const spiel = el("td", "adm-verlauf-spiel");
        // Am Handy steht «woher» unter dem Spiel, nicht in einer eigenen
        // Spalte, die aus dem Bild rollte.
        const kleinWoher = woherMarke(r, imTurnier);
        kleinWoher.classList.add("adm-verlauf-woher-klein");
        spiel.append(spielName(r.game, bekannt(r.game)), kleinWoher);
        const punkte = el("td", "zahl adm-verlauf-punkte", `${r.punkte} ${einheit(r.game)}`);
        if (beste.get(r.game) === r && r.punkte > 0) {
          const stern = el("span", "adm-verlauf-best", "★");
          stern.title = "Die beste dieser Runden in diesem Spiel";
          punkte.append(stern);
        }
        const dauer = el("td", "zahl adm-breit", rundenDauer(r.ms));
        const woher = el("td", "adm-verlauf-woher");
        woher.append(woherMarke(r, imTurnier));
        if (r.offline) {
          const ohneNetz = el("small", "adm-von adm-verlauf-offline", "ohne Netz");
          ohneNetz.title = "Ohne Netz gespielt und später hochgeladen – die Uhrzeit ist die der Runde";
          woher.append(ohneNetz);
        }
        tr.append(uhr, spiel, punkte, dauer, woher);
        body.append(tr);
      });

      const rest = Math.max(0, gefiltert.length - wieViele);
      weiter.hidden = lage.laedt || Boolean(lage.fehler) || !rest;
      mehr.textContent = `Weitere ${Math.min(VERLAUF_SEITE, rest)} zeigen`;
      alle.textContent = `Alle ${gefiltert.length} zeigen`;
      alle.hidden = rest <= VERLAUF_SEITE;
    }

    // Neue Runden (oder ein anderer Filter darüber): wieder von vorn, die
    // ersten VERLAUF_SEITE.
    function setze(neu) {
      lage = { ...lage, ...neu };
      wieViele = VERLAUF_SEITE;
      zeichne();
    }
    zeichne();
    return { box, setze };
  }

  /*
   * Ein Teil im Fenster eines Spielers zum Auf- und Zuklappen – «Je Spiel»,
   * «Turniere» und «Spielverlauf» (seit November 2026). Wer einen Spieler
   * öffnet, sieht zuerst die Zahlen oben und von jedem Teil nur den Titel
   * mit einer Zahl daneben; aufgeklappt wird, was man braucht. Was
   * aufgeklappt ist, bleibt es, wenn dasselbe Fenster nach einer Änderung
   * wieder aufgeht (zeigeAuswertung, wieder) – wer in «Je Spiel» löscht,
   * steht danach wieder dort. Ein neu geöffnetes Fenster beginnt zugeklappt
   * (dashAuf.clear()).
   */
  const dashAuf = new Set();
  function dashTeil(id, ueber, klasse = "") {
    const box = el("section", `adm-dash-teil adm-dash-klapp ${klasse}`.trim());
    const schalter = el("button", "adm-klapp-knopf");
    schalter.type = "button";
    const zahl = el("span", "adm-block-zahl");
    schalter.append(el("span", "adm-klapp-name", ueber), zahl);
    const titelZeile = el("h3", "adm-klapp-titel");
    titelZeile.append(schalter);
    const inhalt = el("div", "adm-dash-klapp-inhalt");
    inhalt.id = `adm-dash-${id}`;
    schalter.setAttribute("aria-controls", inhalt.id);
    box.append(titelZeile, inhalt);
    function setze(offen) {
      box.classList.toggle("ist-offen", offen);
      schalter.setAttribute("aria-expanded", String(offen));
      inhalt.hidden = !offen;
      if (offen) dashAuf.add(id);
      else dashAuf.delete(id);
    }
    schalter.addEventListener("click", () => setze(inhalt.hidden));
    setze(dashAuf.has(id));
    return { box, inhalt, zahl };
  }

  // Eine Zahl oben im Fenster (Auswertung, Spieler im Turnier).
  function dashKachel(wert, wort) {
    const box = el("div");
    box.append(el("strong", "", String(wert)), el("span", "", wort));
    return box;
  }

  // ---------------------------------------------------------------------------
  // Die Auswertung eines Spielers
  // ---------------------------------------------------------------------------
  /*
   * Alles über einen Namen an einem Ort, in einem Fenster über dem
   * Adminbereich: welche Spiele, welcher Platz in jedem, wie oft gespielt,
   * seit wann – und in welchen Turnieren. Dazu, was sich mit ihm machen
   * lässt: umbenennen, zusammenführen, ein einzelnes Ergebnis oder alle
   * löschen. Nach jedem davon wird neu gelesen, und das Fenster steht
   * wieder da (neuLaden merkt sich, wessen es war).
   *
   * Der Filter gilt auch hier: "Tier 1" zeigt den Schnitt in Tier 1. Und der
   * Zeitraum, derselbe wie in der Liste: Die Zahlen und die Tabelle rechnen
   * dann aus den Runden darin (zeitLeiste). Kopf, Turniere und Aufräumen
   * bleiben, was sie sind – gelöscht wird immer der ganze Eintrag, nie nur
   * ein Zeitraum.
   */
  let dashboard = null;
  window.AdminVersion?.fenster(() => (dashboard ? { person: dashboard.schluessel, spiel: dashboard.spiel } : null));

  /*
   * Ein Fenster, das auf das Turnier im Filter wartet: Nach «Neu laden» oder
   * gleich nach der Wahl ist es noch nicht gelesen (ladeTurnierFilter). Das
   * Fenster geht auf, sobald es da ist (oeffne) – es sei denn, inzwischen
   * ging ein anderes auf (dashWartet).
   */
  let dashWartet = null;
  function wennTurnierDa(stand, oeffne) {
    const mein = {};
    dashWartet = mein;
    const spaeter = () => {
      if (dashWartet !== mein) { stand.hoerer.delete(spaeter); return; }
      if (stand.turnierFilter.laedt) return;
      stand.hoerer.delete(spaeter);
      dashWartet = null;
      oeffne();
    };
    stand.hoerer.add(spaeter);
  }

  /*
   * Das Fenster über dem Adminbereich – für die Auswertung eines Spielers
   * und für einen Spieler im Turnier. Esc, ein Tipp daneben oder
   * «Schliessen» machen es zu, und der Fokus geht dorthin zurück, wo er
   * vorher war. Offen ist immer nur eines (dashboard): Wer ein zweites
   * öffnet, schliesst das erste. schluessel ist der Name, dessen Auswertung
   * nach «Neu laden» wieder aufgehen soll (neuLaden), spiel das Spiel,
   * dessen Fenster es ist (zeigeSpielFenster) – ein Turnier hat keines.
   */
  function dashFenster({ titelText, unter, schluessel = null, spiel = null, beimSchliessen = () => {} }) {
    dashboard?.zu({ still: true });
    dashWartet = null;
    const huelle = el("div", "adm-dash-huelle");
    const karte = el("article", "adm-dash");
    karte.setAttribute("role", "dialog");
    karte.setAttribute("aria-modal", "true");
    karte.setAttribute("aria-labelledby", "adm-dash-titel");
    karte.tabIndex = -1;

    const kopf = el("header", "adm-dash-kopf");
    const links = el("div");
    const ueberschrift = el("h2", "adm-dash-titel", titelText);
    ueberschrift.id = "adm-dash-titel";
    links.append(ueberschrift, el("p", "adm-klein", unter));
    kopf.append(links, knopf("Schliessen", "adm-knopf-hell adm-dash-zu", () => schliessen()));
    karte.append(kopf);
    huelle.append(karte);

    const vorher = document.activeElement;
    const taste = (ereignis) => { if (ereignis.key === "Escape") schliessen(); };
    huelle.addEventListener("click", (ereignis) => { if (ereignis.target === huelle) schliessen(); });
    const fenster = { schluessel, spiel, zu: schliessen };
    function schliessen({ still = false } = {}) {
      document.removeEventListener("keydown", taste);
      beimSchliessen();
      huelle.remove();
      document.body.classList.remove("adm-dash-offen");
      if (dashboard === fenster) dashboard = null;
      if (!still) vorher?.focus?.({ preventScroll: true });
    }
    return {
      karte,
      links,
      offen: () => huelle.isConnected,
      zeige() {
        document.addEventListener("keydown", taste);
        document.body.classList.add("adm-dash-offen");
        document.body.append(huelle);
        karte.focus({ preventScroll: true });
        dashboard = fenster;
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Einen Spieler löschen – alles oder abgehakt
  // ---------------------------------------------------------------------------
  /*
   * «Löschen…» in der Auswertung eines Spielers: Alles, was es von ihm gibt,
   * steht zum Abhaken da, angehakt ist alles.
   *
   *   Hall of Fame          je Spiel seine Einträge (alle Geräte) samt Lauf
   *                         und Runden (loesche)
   *   Turniere, Wochencup   je Turnier seine Einträge samt Läufen und
   *                         Rekorden (cloud.js, loescheTurnierEintraege)
   *
   * Bis Dezember 2026 löschte der Knopf nur die Hall of Fame. Wer einen Bot
   * «überall» gelöscht hatte, fand ihn danach noch im Wochencup: Die Turniere
   * führen eigene Listen (miniTurniere/<id>/eintraege), und ein Name war dort
   * einzeln zu entfernen. In den Turnieren wird er über den Namen gefunden,
   * wie bei «Entfernen» im Bereich «Turniere».
   *
   * Der Endstand eines Multiplayers bleibt: Er ist ein Dokument für alle,
   * aus dem sich kein Einzelner herausnehmen lässt.
   */
  function loeschWahl(wirt, { stand, name, seine, neuLaden, schliessen }) {
    const schluessel = namensSchluessel(name);
    const lauf = String((Number(wirt.dataset.lauf) || 0) + 1);
    wirt.dataset.lauf = lauf;
    // Was es von ihm gibt: { art: "hof" | "turnier", titel, detail, eintraege, t, an }.
    const teile = [];
    const jeSpiel = new Map();
    seine.filter((e) => e?.id).forEach((e) => {
      if (!jeSpiel.has(e.game)) jeSpiel.set(e.game, []);
      jeSpiel.get(e.game).push(e);
    });
    [...jeSpiel]
      .map(([spiel, eintraege]) => {
        const punkte = Math.max(0, ...eintraege.map((e) => Number(e.punkte) || 0));
        const geraete = new Set(eintraege.map((e) => e.spieler)).size;
        return {
          art: "hof", titel: stand.bekannte.includes(spiel) || archiviert(spiel) ? titel(spiel) : spiel, eintraege, an: true,
          detail: [`${punkte} ${einheit(spiel)}`, geraete > 1 ? `${geraete} Geräte` : ""].filter(Boolean).join(" · "),
        };
      })
      .sort((a, b) => a.titel.localeCompare(b.titel, "de"))
      .forEach((teil) => teile.push(teil));
    let unlesbar = 0;
    let turniereDa = false;
    let loescht = false;

    const status = el("p", "adm-klein adm-weg-status");
    status.setAttribute("role", "status");
    const loeschKnopf = knopf("Alles löschen", "adm-knopf-weg adm-weg-los", () => loeschen());
    const alleKnopf = knopf("Alle abhaken", "adm-knopf-klein adm-weg-alle", () => {
      const alleAn = teile.every((t) => t.an);
      teile.forEach((t) => { t.an = !alleAn; });
      zeichne();
    });
    const abbrechen = knopf("Abbrechen", "adm-knopf-klein", () => schliessen());

    // Was angehakt ist, und was der Knopf dann sagt.
    function aktualisiere() {
      const gewaehlt = teile.filter((t) => t.an);
      const zahl = gewaehlt.reduce((summe, t) => summe + t.eintraege.length, 0);
      const alles = teile.length > 0 && gewaehlt.length === teile.length;
      loeschKnopf.textContent = loescht ? "Wird gelöscht..." : alles ? `Alles löschen (${zahlWort(zahl, "Eintrag", "Einträge")})`
        : gewaehlt.length ? `Auswahl löschen (${zahlWort(zahl, "Eintrag", "Einträge")})` : "Nichts angehakt";
      loeschKnopf.disabled = loescht || !gewaehlt.length || !turniereDa;
      alleKnopf.textContent = alles ? "Alle abhaken" : "Alle anhaken";
      alleKnopf.disabled = loescht || !teile.length;
      abbrechen.disabled = loescht;
    }

    function zeile(teil) {
      const z = el("div", `adm-wahl adm-weg-teil${teil.an ? " ist-an" : ""}`);
      const haken = el("label", "adm-wahl-haken");
      const kasten = el("input");
      kasten.type = "checkbox";
      kasten.checked = teil.an;
      kasten.disabled = loescht;
      kasten.addEventListener("change", () => {
        teil.an = kasten.checked;
        z.classList.toggle("ist-an", teil.an);
        aktualisiere();
      });
      const text = el("span", "adm-weg-text");
      text.append(el("span", "adm-wahl-name", teil.titel), el("small", "adm-weg-detail", teil.detail));
      haken.append(kasten, text);
      z.append(haken);
      return z;
    }

    function zeichne() {
      wirt.replaceChildren(el("h4", "adm-weg-titel", `Was von «${name}» soll weg?`));
      if (turniereDa && !teile.length) {
        wirt.append(el("p", "adm-hinweis", "Von diesem Namen gibt es nichts zu löschen."));
      } else {
        wirt.append(el("p", "adm-klein", "Angehakt ist alles. Was bleiben soll, abhaken."));
      }
      [["hof", "Hall of Fame"], ["turnier", "Turniere und Wochencup"]].forEach(([art, ueber]) => {
        const darin = teile.filter((t) => t.art === art);
        if (art === "turnier" && !turniereDa) {
          wirt.append(el("h5", "adm-weg-gruppe", ueber), el("p", "adm-hinweis", "Die Turniere werden geladen..."));
          return;
        }
        if (!darin.length) return;
        const raster = el("div", "adm-auswahl adm-weg-raster");
        darin.forEach((t) => raster.append(zeile(t)));
        wirt.append(el("h5", "adm-weg-gruppe", ueber), raster);
      });
      if (unlesbar) {
        wirt.append(el("p", "adm-klein ist-fehler", `${unlesbar === 1 ? "Ein Turnier liess" : `${unlesbar} Turniere liessen`} sich nicht lesen – dort bleibt alles stehen.`));
      }
      const fuss = el("div", "adm-kopf-aktionen adm-weg-fuss");
      fuss.append(loeschKnopf, alleKnopf, abbrechen);
      wirt.append(fuss, status);
      aktualisiere();
    }

    async function loeschen() {
      const gewaehlt = teile.filter((t) => t.an);
      if (!gewaehlt.length || loescht) return;
      const alles = gewaehlt.length === teile.length;
      const hof = gewaehlt.filter((t) => t.art === "hof");
      const turniere = gewaehlt.filter((t) => t.art === "turnier");
      const hofEintraege = hof.flatMap((t) => t.eintraege);
      const was = [];
      if (hof.length) {
        was.push(`– Hall of Fame: ${hof.length === 1 ? hof[0].titel : zahlWort(hof.length, "Spiel", "Spiele")} (${zahlWort(hofEintraege.length, "Eintrag", "Einträge")} samt Läufen und Runden)`);
      }
      turniere.forEach((t) => was.push(`– ${t.titel}: ${zahlWort(t.eintraege.length, "Eintrag", "Einträge")} samt Läufen`));
      // Wird alles gelöscht, dann auch, was er ohne Bestenliste gespielt hat.
      const geraete = alles ? [...new Set(hofEintraege.map((e) => e.spieler))] : [];
      if (geraete.length) was.push("– die Zeiten in den Spielen ohne Bestenliste");
      const bleibt = teile.length - gewaehlt.length;
      const rest = bleibt ? `\n\nStehen bleibt, was nicht angehakt ist (${bleibt === 1 ? "ein Teil" : `${bleibt} Teile`}).` : "";
      if (!window.confirm(`${alles ? "Alles" : "Das"} von «${name}» löschen?\n\n${was.join("\n")}${rest}\n\nDas lässt sich nicht rückgängig machen.`)) return;
      loescht = true;
      zeichne();
      status.textContent = "Wird gelöscht...";
      const fehler = [];
      if (hofEintraege.length) {
        try { await ungestoert(loesche(hofEintraege)); } catch (f) { fehler.push(`Hall of Fame: ${fehlerText(f)}`); }
      }
      if (geraete.length) {
        try { await besucheLoeschen(geraete); } catch (f) { fehler.push(`Spiele ohne Bestenliste: ${fehlerText(f)}`); }
      }
      const entferne = stand.entferneAusTurnier || ((t, ids) => cloud().loescheTurnierEintraege(t.id, ids));
      for (const t of turniere) {
        try { await entferne(t.t, t.eintraege.map((e) => e.id)); } catch (f) { fehler.push(`${t.titel}: ${fehlerText(f)}`); }
      }
      if (fehler.length) window.alert(`Nicht alles liess sich löschen:\n${fehler.join("\n")}`);
      await neuLaden();
    }

    zeichne();
    // Die Turniere: aus dem, was der Bereich «Turniere» gelesen hat – die
    // Auswertung hat sie für ihre Plätze schon geholt (ladeTurniere).
    (async () => {
      let staende = [];
      try { staende = (await stand.alleTurnierStaende?.()) || stand.turnierStaende || []; } catch { staende = stand.turnierStaende || []; }
      if (wirt.dataset.lauf !== lauf || wirt.hidden || loescht) return;
      staende
        .map((s) => {
          if (s.eintraege === null) { unlesbar += 1; return null; }
          const darin = (Array.isArray(s.eintraege) ? s.eintraege : []).filter((e) => e?.id && namensSchluessel(e.name) === schluessel);
          if (!darin.length) return null;
          const lage = tn()?.lage?.(s.t) || "laeuft";
          return {
            art: "turnier", t: s.t, titel: s.t.name, eintraege: darin, an: true,
            detail: `${zahlWort(darin.length, "Eintrag", "Einträge")} · ${LAGE_WORT[lage] || lage}`,
          };
        })
        .filter(Boolean)
        .sort((a, b) => (Number(b.t.startMs) || 0) - (Number(a.t.startMs) || 0))
        .forEach((teil) => teile.push(teil));
      turniereDa = true;
      zeichne();
    })();
  }

  function zeigeAuswertung(stand, schluessel, neuLaden, { wieder = false } = {}) {
    dashboard?.zu({ still: true });
    // Neu geöffnet ist alles zugeklappt (dashTeil); nach einer Änderung
    // (wieder) bleibt offen, was offen war.
    if (!wieder) dashAuf.clear();
    // Seine Einträge in miniScores. Hat er nur noch Runden (der Eintrag ist
    // weg, die Runden blieben liegen), dann eben die – so lassen sie sich
    // hier wegräumen.
    const vonIhm = (liste) => liste.filter((e) => schluesselVon(e.name) === schluessel);
    const echte = vonIhm(stand.alle);
    // Steht ein Turnier im Filter, hat auch eine Auswertung, wer nur dort
    // gespielt hat – ohne Eintrag in miniScores. Aufgeräumt wird trotzdem
    // nur in miniScores (seine): Die Einträge eines Turniers tragen
    // dieselben Kennungen, und «Löschen» träfe sonst die in der App.
    const imTurnier = turnierGewaehlt() ? vonIhm(stand.turnierFilter.eintraege) : [];
    const seine = (echte.length || turnierGewaehlt()) ? echte : vonIhm(stand.zeit.raum ? stand.zeit.eintraege : []);
    const bekannt = seine.length ? seine : imTurnier;
    if (!bekannt.length) {
      // Nach «Neu laden» ist das Turnier im Filter noch nicht gelesen – das
      // Fenster geht auf, sobald es da ist.
      if (turnierGewaehlt() && stand.turnierFilter.laedt) wennTurnierDa(stand, () => zeigeAuswertung(stand, schluessel, neuLaden, { wieder }));
      return;
    }
    const name = bekannt[0].name;
    const geraete = new Set(bekannt.map((e) => e.spieler)).size;
    // Zusammenführen geht nur in miniScores.
    const geraeteApp = new Set(seine.map((e) => e.spieler)).size;
    const seit = zuerstVon(bekannt);

    const filter = filterLeiste(stand);
    const zeit = zeitLeiste(stand);
    const fenster = dashFenster({
      titelText: name,
      unter: [
        geraete > 1 ? `auf ${geraete} Geräten` : "auf einem Gerät",
        seit ? `zum ersten Mal ${wann(seit)}` : "",
        `zuletzt ${wann(zuletztVon(bekannt))}`,
        seine.length ? "" : "nur im Turnier",
      ].filter(Boolean).join(" · "),
      schluessel,
      beimSchliessen: () => {
        stand.hoerer.delete(zeichne);
        filter.weg();
        zeit.weg();
      },
    });
    const { karte } = fenster;

    const zahlen = el("div", "adm-streifen adm-dash-zahlen");

    const teil = (ueber) => {
      const box = el("section", "adm-dash-teil");
      box.append(el("h3", "", ueber));
      return box;
    };

    // Sein bester aufgezeichneter Lauf je Spiel (ladeLaeufe): Spiel → Lauf.
    const laeufe = new Map();

    const tabelle = sortierTabelle("auswertung", [
      { key: "spiel", titel: "Spiel", wert: (z) => (z.bekannt ? titel(z.id) : z.id), zelle: (z) => spielName(z.id, z.bekannt) },
      { key: "tier", titel: "Tier", klasse: "adm-breit", wert: (z) => (z.tier ? tierRang(z.tier) : 99), zelle: (z) => tierMarke(z.tier) },
      { key: "platz", titel: "Platz", zahl: true, wert: (z) => z.platz, zelle: (z) => platzMarke(z.platz, z.von) },
      {
        key: "punkte", titel: "Bestwert", zahl: true,
        zelle: (z) => {
          const wert = el("span", "adm-bestwert", `${z.punkte} ${einheit(z.id)}`);
          if (z.eintraege.length > 1) wert.append(el("small", "adm-von", `${z.eintraege.length} Geräte`));
          return wert;
        },
      },
      // ▶ – sein bester aufgezeichneter Lauf in diesem Spiel (über alle seine
      // Geräte, ladeLaeufe): der zu allen Zeiten, auch wenn oben ein
      // Zeitraum gilt.
      {
        key: "lauf", titel: "", klasse: "adm-lauf",
        zelle: (z) => {
          // Der Lauf aus der App – im Turnier zählt ein anderer.
          const lauf = turnierGewaehlt() ? null : laeufe.get(z.id);
          return lauf ? ansehenKnopf(z.id, lauf, { bestwert: z.bestwert }) : "";
        },
      },
      { key: "runden", titel: "Runden", zahl: true, ab: true, wert: (z) => z.runden },
      { key: "zeit", titel: "Spielzeit", zahl: true, ab: true, klasse: "adm-breit", wert: (z) => z.zeit, zelle: (z) => dauerText(z.zeit) },
      { key: "zuerst", titel: "Zuerst", zahl: true, ab: true, klasse: "adm-breit adm-sehr-breit", wert: (z) => z.zuerst, zelle: (z) => wannKurz(z.zuerst) },
      { key: "zuletzt", titel: "Zuletzt", zahl: true, ab: true, klasse: "adm-breit", wert: (z) => z.zuletzt, zelle: (z) => wannKurz(z.zuletzt) },
      {
        key: "weg", titel: "", klasse: "adm-aktionen",
        // Gelöscht wird das ganze Ergebnis in diesem Spiel – alle Einträge
        // und alle Runden, auch mit einem Zeitraum nicht nur die darin. Mit
        // einem Turnier im Filter nicht: Seine Zeilen kommen aus dem Turnier
        // (siehe oben).
        zelle: (z) => (turnierGewaehlt() ? "" : knopf("Löschen", "adm-knopf-weg", async () => {
          const spiel = z.bekannt ? titel(z.id) : z.id;
          const mehrere = z.weg.length > 1 ? ` (${z.weg.length} Einträge, je Gerät einer)` : "";
          const ganz = stand.zeit.raum ? " – das ganze Ergebnis mit allen Runden, nicht nur die im Zeitraum" : "";
          if (!window.confirm(`Das Ergebnis von "${name}" in ${spiel} löschen${mehrere}${ganz}?`)) return;
          await undNeu(() => loesche(z.weg), neuLaden);
        })),
      },
    ], {
      standard: { key: "platz", ab: false },
      leer: () => {
        if (turnierGewaehlt()) {
          if (stand.turnierFilter.laedt) return "Das Turnier wird geladen …";
          return stand.zeit.raum ? "In diesem Zeitraum hat er oder sie im Turnier nicht gespielt." : "In diesem Turnier hat er oder sie noch nicht gespielt.";
        }
        if (!stand.zeit.raum) return "In diesen Spielen hat er oder sie noch nicht gespielt.";
        return stand.zeit.laedt ? "Die Runden werden geladen …" : "In diesem Zeitraum hat er oder sie hier nicht gespielt.";
      },
    });
    // Die drei Teile darunter zum Aufklappen (dashTeil) – zuerst nur Titel
    // und Zahl.
    const jeSpiel = dashTeil("jeSpiel", "Je Spiel");
    const imTurnierHinweis = el("p", "adm-klein");
    jeSpiel.inhalt.append(imTurnierHinweis, tabelle.wirt);

    const turniere = dashTeil("turniere", "Turniere");
    const turnierListe = el("div", "adm-dash-turniere");
    turniere.inhalt.append(turnierListe);

    // Jede Runde für sich (spielverlauf): alle seine Geräte, App und
    // Turniere zusammen – mit dem Filter und dem Zeitraum oben.
    const verlauf = spielverlauf({ bekannt: (id) => stand.bekannte.includes(id) });

    const aufraeumen = teil("Aufräumen");
    const aktionen = el("div", "adm-kopf-aktionen");
    aktionen.append(knopf("Namen ändern", "adm-knopf-klein", async () => {
      const neu = window.prompt(`Neuer Name für "${name}" in allen Spielen und Turnieren (höchstens 24 Zeichen):`, name);
      if (neu === null) return;
      const sauber = String(neu).replace(/\s+/g, " ").trim().slice(0, 24);
      if (!sauber || sauber === name) return;
      dashboard.schluessel = schluesselVon(sauber);
      await undNeu(() => benenneUmUeberall(stand, seine, sauber, { auchIn: imTurnier }), neuLaden);
    }));
    if (geraeteApp > 1) {
      aktionen.append(knopf(`Von ${geraeteApp} Geräten zusammenführen`, "adm-knopf-klein", async () => {
        if (!window.confirm(`"${name}" von ${geraeteApp} Geräten zusammenführen? Je Spiel bleibt ein Eintrag mit der besten Zahl und allen Runden; die übrigen Einträge werden gelöscht. Das lässt sich nicht rückgängig machen.`)) return;
        await undNeu(() => fuehreZusammen({ name, eintraege: seine }), neuLaden);
      }));
    }
    // Der Weg für den Tag, an dem jemand einen Namen einträgt, den man hier
    // nicht haben will: alles von ihm – Hall of Fame, Turniere, Wochencup –
    // oder abgehakt nur ein Teil (loeschWahl).
    const wegWahl = el("div", "adm-weg-wahl");
    wegWahl.hidden = true;
    const wegZu = () => {
      wegWahl.hidden = true;
      wegKnopf.setAttribute("aria-expanded", "false");
    };
    const wegKnopf = knopf("Löschen…", "adm-knopf-weg", () => {
      if (!wegWahl.hidden) { wegZu(); return; }
      wegWahl.hidden = false;
      wegKnopf.setAttribute("aria-expanded", "true");
      loeschWahl(wegWahl, { stand, name, seine, neuLaden, schliessen: () => { wegZu(); wegKnopf.focus(); } });
    });
    wegKnopf.setAttribute("aria-expanded", "false");
    aktionen.append(wegKnopf);
    aufraeumen.append(aktionen, wegWahl);
    if (!seine.length) {
      aufraeumen.append(el("p", "adm-klein", "In der App hat er oder sie nicht gespielt – «Löschen…» zeigt die Turniere, in denen der Name steht."));
    }

    karte.append(filter.leiste, zeit.leiste, zahlen, jeSpiel.box, turniere.box, verlauf.box, aufraeumen);

    // Je Spiel eine Zeile, aus dem, woraus gerade gerechnet wird: den
    // Einträgen in miniScores oder den Runden des Zeitraums. Der Platz ist
    // der unter allen, die dort stehen.
    function zeilen() {
      const quelle = eintraegeFuer(stand);
      const proSpiel = new Map();
      vonIhm(quelle).forEach((e) => {
        if (!proSpiel.has(e.game)) proSpiel.set(e.game, []);
        proSpiel.get(e.game).push(e);
      });
      return alleSpiele(stand).filter((spiel) => proSpiel.has(spiel) && passt(stand, spiel)).map((spiel) => {
        const eintraege = proSpiel.get(spiel);
        const liste = mini()?.rangliste?.(quelle.filter((e) => e.game === spiel)) || [];
        const bekannt = stand.bekannte.includes(spiel);
        const hier = echte.filter((e) => e.game === spiel);
        return {
          id: spiel,
          bekannt,
          tier: bekannt ? tierStufe(spiel, stand.einteilung) : 0,
          eintraege,
          // Was «Löschen» wegnimmt: seine Einträge in diesem Spiel – und
          // Runden ohne Eintrag dazu, falls welche liegen geblieben sind.
          weg: [...hier, ...eintraege.filter((e) => !hier.some((h) => h.id === e.id))],
          platz: liste.find((e) => schluesselVon(e.name) === schluessel)?.platz || liste.length,
          von: liste.length,
          punkte: Math.max(0, ...eintraege.map((e) => Number(e.punkte) || 0)),
          // Der Bestwert zu allen Zeiten – an ihm misst sich der Lauf
          // (ansehenKnopf), auch wenn oben ein Zeitraum gilt.
          bestwert: Math.max(0, ...hier.map((e) => Number(e.punkte) || 0)),
          runden: rundenVon(eintraege),
          zeit: zeitVon(eintraege),
          zuerst: zuerstVon(eintraege),
          zuletzt: zuletztVon(eintraege),
        };
      });
    }

    // Seine Runden, sobald sie gelesen sind (ladeVerlauf): alle seiner
    // Geräte, und jede mit dem Turnier, aus dem sie kam (zu).
    let alleRunden = null;
    let verlaufFehler = "";
    let verlaufUnterwegs = false;

    function zeichne() {
      const daten = zeilen();
      const moeglich = alleSpiele(stand).filter((spiel) => passt(stand, spiel)).length;
      const schnitt = daten.length ? daten.reduce((summe, z) => summe + z.platz, 0) / daten.length : 0;
      const gezaehlt = daten.reduce((summe, z) => summe + z.runden, 0);
      zahlen.replaceChildren(
        dashKachel(daten.length, `von ${zahlWort(moeglich, "Spiel", "Spielen")} gespielt`),
        dashKachel(gezaehlt, "Runden"),
        dashKachel(dauerText(daten.reduce((summe, z) => summe + z.zeit, 0)), "Spielzeit"),
        dashKachel(daten.length ? schnitt.toFixed(1) : "–", "Platz im Schnitt"),
        dashKachel(daten.filter((z) => z.platz === 1).length, "1. Plätze"),
        dashKachel(daten.filter((z) => z.platz <= 3).length, "Podestplätze"),
      );
      const turnier = turnierImFilter(stand);
      imTurnierHinweis.textContent = turnier
        ? `Nur, was ${name} im Turnier «${turnier.name}» gespielt hat: Platz, Bestwert und Versuche dort. Aus dem Turnier entfernen lässt sich ein Name im Bereich «Turniere», beim Turnier.`
        : "";
      imTurnierHinweis.hidden = !turnier;
      jeSpiel.zahl.textContent = laedtGerade(stand) ? "" : zahlWort(daten.length, "Spiel", "Spiele");
      tabelle.zeige(daten);
      zeichneVerlauf(gezaehlt);
    }

    // Seine Runden – die zu seinen Einträgen und, wo ein Eintrag fehlt, die
    // unter seinem Namen –, mit dem Filter und dem Zeitraum oben. Mit einem
    // Turnier im Filter nur die in diesem Turnier.
    function zeichneVerlauf(gezaehlt) {
      if (turnierGewaehlt()) {
        zeichneVerlaufImTurnier(gezaehlt);
        return;
      }
      // Gelesen wird erst, wenn er gebraucht wird – mit einem Turnier im
      // Filter kommen die Runden von dort.
      if (!alleRunden) {
        if (!verlaufUnterwegs) ladeVerlauf();
        verlauf.setze({ laedt: true });
        return;
      }
      const ids = new Set([...seine, ...vonIhm(stand.zeit.eintraege || [])].map((e) => e.id));
      const eintragDa = new Set(stand.alle.map((e) => e.id));
      const raum = stand.zeit.raum;
      const runden = alleRunden
        .filter((r) => {
          const id = `${r.game}_${r.spieler}`;
          return ids.has(id) || (!eintragDa.has(id) && schluesselVon(r.name) === schluessel);
        })
        .filter((r) => passt(stand, r.game) && (!raum || (r.zeitMs >= raum.vonMs && r.zeitMs <= raum.bisMs)));
      // Bei allen Zeit zählen die Summen auch, was vor dem Rundenprotokoll
      // gespielt wurde – das steht hier nicht einzeln.
      let hinweis = "";
      const fehlt = gezaehlt - runden.length;
      if (!raum && !verlaufFehler && fehlt > 0) {
        hinweis = `Einzeln festgehalten sind ${runden.length} der ${gezaehlt} Runden. `
          + `${fehlt === 1 ? "Die übrige wurde" : `Die übrigen ${fehlt} wurden`} gespielt, bevor jede Runde mit ihrer Uhrzeit gespeichert wurde, `
          + `und ${fehlt === 1 ? "zählt" : "zählen"} nur in den Zahlen oben.`;
      }
      verlauf.setze({
        runden,
        laedt: false,
        fehler: verlaufFehler,
        hinweis,
        leer: raum ? "In diesem Zeitraum hat er oder sie nicht gespielt." : "Noch keine Runde mit Uhrzeit festgehalten.",
      });
    }

    /*
     * Im Turnier des Filters: seine Versuche dort – die Runden zu seinen
     * Einträgen im Turnier – und seine Runden in dessen Multiplayern. Sie
     * stehen schon in stand.turnierFilter (ladeTurnierFilter); seine Geräte
     * muss dafür niemand lesen.
     */
    function zeichneVerlaufImTurnier(gezaehlt) {
      const f = stand.turnierFilter;
      if (f.laedt || !turnierImFilter(stand)) {
        verlauf.setze({ laedt: true });
        return;
      }
      const raum = stand.zeit.raum;
      const imTurnierIds = new Set(vonIhm(f.eintraege).map((e) => e.id));
      const runden = f.runden
        .filter((r) => (r.quelle === "turnier"
          ? imTurnierIds.has(`${r.game}_${r.spieler}`)
          : Boolean(r.zu?.abend?.endstand.some((e) => e.spieler === r.spieler && schluesselVon(e.name) === schluessel))))
        .filter((r) => passt(stand, r.game) && (!raum || (r.zeitMs >= raum.vonMs && r.zeitMs <= raum.bisMs)));
      // Ein Versuch zählt im Turnier, sobald er beginnt – eine Runde steht
      // erst da, wenn sie zu Ende ist (wie zeigeTurnierSpieler).
      const versuchRunden = runden.filter((r) => r.quelle === "turnier").length;
      const fehlt = gezaehlt - versuchRunden;
      verlauf.setze({
        runden,
        laedt: false,
        fehler: f.fehler,
        hinweis: !raum && !f.fehler && fehlt > 0
          ? `${zahlWort(gezaehlt, "Versuch", "Versuche")} im Turnier, ${zahlWort(versuchRunden, "Runde", "Runden")} davon mit Uhrzeit festgehalten. `
            + "Was fehlt, läuft noch, wurde abgebrochen oder gespielt, bevor jede Runde gespeichert wurde."
          : "",
        leer: raum ? "In diesem Zeitraum hat er oder sie im Turnier nicht gespielt." : "Im Turnier ist von ihm oder ihr noch keine Runde festgehalten.",
      });
    }

    // Seine besten Läufe: je Spiel, in dem er einen Eintrag hat, die
    // Aufzeichnungen aller seiner Geräte dort – es bleibt die beste. Nur
    // gelesen, nichts dazu gespeichert: Mehr als den besten Lauf gibt es
    // nicht (miniGeister).
    async function ladeLaeufe() {
      const jeSpiel = new Map();
      echte.forEach((e) => {
        if (!(Number(e.punkte) > 0) || !mini()?.ansehArt?.(e.game)) return;
        if (!jeSpiel.has(e.game)) jeSpiel.set(e.game, new Set());
        jeSpiel.get(e.game).add(e.spieler);
      });
      await Promise.all([...jeSpiel].map(async ([spiel, kennungen]) => {
        const gefunden = await Promise.resolve(mini()?.abspielbareLaeufe?.(spiel, [...kennungen])).catch(() => []);
        const bester = (gefunden || []).slice().sort((a, b) => b.punkte - a.punkte)[0];
        if (bester) laeufe.set(spiel, bester);
      }));
      if (fenster.offen() && laeufe.size) tabelle.zeichne();
    }

    async function ladeVerlauf() {
      verlaufUnterwegs = true;
      const kennungen = [...seine, ...vonIhm(stand.zeit.eintraege || [])].map((e) => e.spieler);
      try {
        const [runden] = await Promise.all([rundenDerGeraete(stand, kennungen), stand.turniereBereit.then(() => stand.alleTurnierStaende?.())]);
        const zuordnung = turnierZuordnung(stand.turnierStaende);
        alleRunden = runden.map((r) => ({ ...r, zu: zuordnung(r, name) }));
      } catch (fehler) {
        alleRunden = [];
        verlaufFehler = fehlerText(fehler);
      }
      if (fenster.offen()) zeichne();
    }

    // In welchen Turnieren er mitspielt und auf welchem Platz – aus dem, was
    // der Bereich «Turniere» gelesen hat (stand.turnierStaende). Ein Tipp
    // auf ein Turnier zeigt, was er darin gespielt hat (zeigeTurnierSpieler).
    async function ladeTurniere() {
      turnierListe.replaceChildren(el("p", "adm-hinweis", "Die Turniere werden geladen..."));
      turniere.zahl.textContent = "";
      await stand.turniereBereit;
      await stand.alleTurnierStaende?.();
      if (!fenster.offen()) return;
      const dabei = (stand.turnierStaende || []).map((s) => {
        if (!Array.isArray(s.eintraege)) return null;
        const wertung = tn()?.gesamtwertung?.(s.t, s.eintraege, s.abende || []);
        const p = wertung?.personen?.find((x) => schluesselVon(x.name) === schluessel);
        return p ? { s, p, von: wertung.personen.length, teile: wertung.teile } : null;
      }).filter(Boolean).sort((a, b) => (b.s.t.startMs || 0) - (a.s.t.startMs || 0));
      turnierListe.replaceChildren();
      turniere.zahl.textContent = dabei.length ? zahlWort(dabei.length, "Turnier", "Turniere") : "keines";
      if (!dabei.length) {
        turnierListe.append(el("p", "adm-hinweis", "In keinem Turnier dabei."));
        return;
      }
      dabei.forEach(({ s, p, von, teile }) => {
        const { t } = s;
        const lage = tn()?.lage?.(t) || "laeuft";
        const zeile = el("div", "adm-dash-turnier");
        const oeffnen = el("button", "adm-person", t.name);
        oeffnen.type = "button";
        oeffnen.title = `Was ${p.name} in «${t.name}» gespielt hat`;
        oeffnen.addEventListener("click", () => zeigeTurnierSpieler(stand, s, p.name, neuLaden));
        zeile.append(platzMarke(p.platz, von), oeffnen, el("span", `adm-marke ist-${lage}`, tn()?.statusText?.(t) || LAGE_WORT[lage]));
        zeile.append(el("span", "adm-klein", `${p.gespielt} von ${zahlWort(teile, "Teil", "Teilen")} gespielt`));
        turnierListe.append(zeile);
      });
    }

    stand.hoerer.add(zeichne);
    zeichne();
    ladeTurniere();
    ladeLaeufe().catch((fehler) => console.warn("Die Läufe liessen sich nicht lesen", fehler));
    fenster.zeige();
  }

  // ---------------------------------------------------------------------------
  // Ein Spieler im Turnier
  // ---------------------------------------------------------------------------
  /*
   * Ein Tipp auf einen Namen im Stand eines Turniers (oder auf das Turnier
   * in der Auswertung eines Spielers): dasselbe Fenster wie die Auswertung,
   * aber nur mit dem, was in diesem Turnier geschah – sein Platz, je Spiel
   * und Multiplayer sein Stand dort, und jede Runde, die er darin spielte
   * (turnierZuordnung). Runden aus der App und aus anderen Turnieren stehen
   * hier nicht; die zeigt «Alle Spiele von …», seine ganze Auswertung.
   *
   *   s   { t, eintraege, abende } – das Turnier, wie der Bereich
   *       «Turniere» es gelesen hat
   */
  function zeigeTurnierSpieler(stand, s, personName, neuLaden) {
    const { t } = s;
    // Wie die Auswertung: «Je Spiel im Turnier» und «Spielverlauf» zuerst
    // zugeklappt (dashTeil).
    dashAuf.clear();
    const eintraege = Array.isArray(s.eintraege) ? s.eintraege : [];
    const abende = s.abende || [];
    const wer = namensSchluessel(personName);
    const wertung = tn()?.gesamtwertung?.(t, eintraege, abende) || { personen: [], listen: new Map(), abende: [], teile: t.spiele.length };
    const person = wertung.personen.find((p) => namensSchluessel(p.name) === wer) || null;
    const name = person?.name || personName;
    const seine = eintraege.filter((e) => namensSchluessel(e.name) === wer);
    const seineAbende = abende
      .map((a) => ({ a, e: a.endstand.find((x) => namensSchluessel(x.name) === wer) }))
      .filter(({ e }) => e);
    // Unter diesen Kennungen spielte er im Turnier – und unter denen seiner
    // Einträge in der App liegen seine Runden, falls sie beim
    // Zusammenführen umgezogen sind.
    const imTurnier = new Set([...seine.map((e) => e.spieler), ...seineAbende.map(({ e }) => e.spieler)].filter(Boolean));
    const inDerApp = stand.alle.filter((e) => namensSchluessel(e.name) === wer);

    const fenster = dashFenster({
      titelText: name,
      unter: [`im Turnier «${t.name}»`, tn()?.zeitraum?.(t) || "", tn()?.statusText?.(t) || ""].filter(Boolean).join(" · "),
    });
    const { karte, links } = fenster;
    if (inDerApp.length) {
      const ganz = knopf(`Alle Spiele von ${name}`, "adm-knopf-klein adm-dash-weiter", () => zeigeAuswertung(stand, schluesselVon(name), neuLaden));
      ganz.title = "Seine ganze Auswertung: App und alle Turniere";
      links.append(ganz);
    }

    const zahlen = el("div", "adm-streifen adm-dash-zahlen");
    const jeSpiel = dashTeil("jeSpiel", "Je Spiel im Turnier");
    const spiele = t.nurLive ? [] : t.spiele;
    const summe = t.zaehlt === "summe";
    const tabelle = sortierTabelle("turnierspieler", [
      {
        key: "spiel", titel: "Spiel", wert: (z) => z.titel,
        zelle: (z) => {
          if (!z.abend) return spielName(z.id, stand.bekannte.includes(z.id));
          const wort = el("span", "adm-spielname");
          wort.append(el("span", "adm-punkt adm-punkt-live"), el("span", "", `Multiplayer · ${z.abend.name}`));
          return wort;
        },
      },
      { key: "platz", titel: "Platz", zahl: true, wert: (z) => z.platz || 9999, zelle: (z) => (z.platz ? platzMarke(z.platz, z.von) : "–") },
      { key: "punkte", titel: summe ? "Punkte" : "Bestwert", zahl: true, ab: true, wert: (z) => z.punkte, zelle: (z) => (z.punkte === null ? "–" : `${z.punkte} ${z.abend ? "Punkte" : einheit(z.id)}`) },
      { key: "versuche", titel: "Versuche", zahl: true, ab: true, klasse: "adm-breit", wert: (z) => z.versuche, zelle: (z) => (z.abend ? "–" : String(z.versuche)) },
      { key: "runden", titel: "Runden", zahl: true, ab: true, wert: (z) => z.runden ?? -1, zelle: (z) => (z.runden === null ? "…" : String(z.runden)) },
      { key: "zeit", titel: "Spielzeit", zahl: true, ab: true, klasse: "adm-breit", wert: (z) => z.zeit, zelle: (z) => (z.runden === null ? "…" : dauerText(z.zeit)) },
      { key: "zuletzt", titel: "Zuletzt", zahl: true, ab: true, klasse: "adm-breit", wert: (z) => z.zuletzt, zelle: (z) => wannKurz(z.zuletzt) },
    ], {
      standard: { key: "platz", ab: false },
      leer: "In diesem Turnier hat er oder sie noch nichts gespielt.",
    });
    jeSpiel.inhalt.append(tabelle.wirt);
    const verlauf = spielverlauf({ tage: true, imTurnier: true, bekannt: (id) => stand.bekannte.includes(id) });
    karte.append(zahlen, jeSpiel.box, verlauf.box);

    // Seine Runden in diesem Turnier, sobald sie gelesen sind.
    let runden = null;
    let fehler = "";

    function zeichne() {
      const rundenIn = (test) => (runden ? runden.filter(test) : null);
      const zahlenVon = (liste, zuletzt = 0) => ({
        runden: liste ? liste.length : null,
        zeit: liste ? liste.reduce((n, r) => n + r.ms, 0) : 0,
        zuletzt: Math.max(zuletzt, ...(liste || []).map((r) => r.zeitMs)),
      });
      const daten = [
        ...spiele.filter((spiel) => person?.je?.[spiel] || seine.some((e) => e.game === spiel) || runden?.some((r) => r.game === spiel && r.quelle === "turnier"))
          .map((spiel) => {
            const je = person?.je?.[spiel];
            const hier = seine.filter((e) => e.game === spiel);
            return {
              id: spiel,
              titel: titel(spiel),
              abend: null,
              platz: je?.platz || 0,
              von: wertung.listen.get(spiel)?.length || 0,
              punkte: je ? je.punkte : hier.length ? Math.max(...hier.map((e) => e.punkte)) : null,
              versuche: hier.reduce((n, e) => n + (Number(e.versuche) || 0), 0),
              ...zahlenVon(rundenIn((r) => r.game === spiel && r.quelle === "turnier"), Math.max(0, ...hier.map((e) => Number(e.updatedAtMs) || 0))),
            };
          }),
        ...seineAbende.map(({ a, e }) => ({
          id: a.id,
          titel: `Multiplayer ${a.name}`,
          abend: a,
          platz: e.platz,
          von: a.endstand.length,
          punkte: e.punkte,
          versuche: 0,
          ...zahlenVon(rundenIn((r) => r.zu?.abend?.id === a.id), a.updatedAtMs || a.erstelltMs),
        })),
      ];
      const alleRunden = runden || [];
      zahlen.replaceChildren(
        dashKachel(person ? `${person.platz}.` : "–", `Platz von ${wertung.personen.length}`),
        dashKachel(`${person?.gespielt || 0}/${wertung.teile}`, wertung.abende.length ? "Spiele und Multiplayer" : "Spiele gespielt"),
        dashKachel(person ? person.wertText : "–", t.wertung === "prozent" ? "Ø von 100" : "Platz im Schnitt"),
        dashKachel(runden ? alleRunden.length : "…", "Runden"),
        dashKachel(runden ? dauerText(alleRunden.reduce((n, r) => n + r.ms, 0)) : "…", "Spielzeit"),
      );
      const mitAbend = daten.filter((z) => z.abend).length;
      jeSpiel.zahl.textContent = `${zahlWort(daten.length - mitAbend, "Spiel", "Spiele")}${mitAbend ? ` · ${mitAbend} Multiplayer` : ""}`;
      tabelle.zeige(daten);
      if (!runden) {
        verlauf.setze({ laedt: true });
        return;
      }
      const versuche = seine.reduce((n, e) => n + (Number(e.versuche) || 0), 0);
      const versuchRunden = alleRunden.filter((r) => r.quelle === "turnier").length;
      const fehlt = versuche - versuchRunden;
      verlauf.setze({
        runden: alleRunden,
        laedt: false,
        fehler,
        // Ein Versuch zählt im Turnier, sobald er beginnt – eine Runde steht
        // erst da, wenn sie zu Ende ist (oder wurde gespielt, bevor es das
        // Rundenprotokoll gab).
        hinweis: !fehler && fehlt > 0
          ? `${zahlWort(versuche, "Versuch", "Versuche")} begonnen, ${zahlWort(versuchRunden, "Runde", "Runden")} davon mit Uhrzeit festgehalten. `
            + "Was fehlt, läuft noch, wurde abgebrochen oder gespielt, bevor jede Runde gespeichert wurde."
          : "",
        leer: "In diesem Turnier ist von ihm oder ihr noch keine Runde festgehalten.",
      });
    }

    async function ladeRunden() {
      try {
        const alle = await rundenDerGeraete(stand, [...imTurnier, ...inDerApp.map((e) => e.spieler)]);
        // Wem eine Runde gehört: dem Namen ihres Eintrags in der App – oder
        // ihm, wenn sie unter einer Kennung liegt, mit der er im Turnier
        // spielte.
        const eintragName = new Map(stand.alle.map((e) => [e.id, e.name]));
        const zuordnung = turnierZuordnung(stand.turnierStaende?.length ? stand.turnierStaende : [s]);
        runden = alle
          .filter((r) => r.quelle && (imTurnier.has(r.spieler) || namensSchluessel(eintragName.get(`${r.game}_${r.spieler}`) ?? r.name) === wer))
          .map((r) => ({ ...r, zu: zuordnung(r, name) }))
          .filter((r) => r.zu?.t.id === t.id);
      } catch (f) {
        runden = [];
        fehler = fehlerText(f);
      }
      if (fenster.offen()) zeichne();
    }

    zeichne();
    ladeRunden();
    fenster.zeige();
  }

  // ---------------------------------------------------------------------------
  // Der ganze Adminbereich
  // ---------------------------------------------------------------------------
  async function zeigeAdmin(nutzer, { person = null, spiel = null, ganz = false } = {}) {
    if (ganz) turnierSpeicher = null;
    leere();

    const kopf = el("header", "adm-kopf");
    const links = el("div");
    const logo = mini()?.marke?.("ar-marke-klein");
    if (logo) links.append(logo);
    links.append(el("h1", "adm-titel", "Adminbereich"), el("p", "adm-klein", `${nutzer.email} · ${cloud()?.projektId || ""}`));
    // Welche Version geladen ist – und ob eine neuere wartet (admin-version.js).
    if (window.AdminVersion) links.append(window.AdminVersion.zeile());
    kopf.append(links);
    const rechts = el("div", "adm-kopf-aktionen");
    // «Neu laden» liest alles ganz – nach einer Aktion (neuLaden) nur das
    // Geänderte (alleEintraege, die Turniere). Die Runden der Aktivität
    // liest es nie ganz (aktivLaden).
    const neu = knopf("Neu laden", "adm-knopf-hell", () => zeigeAdmin(nutzer, { ganz: true }));
    const zuDenSpielen = knopfLink("Zu den Spielen", "adm-knopf-hell", "/");
    rechts.append(neu, zuDenSpielen, knopf("Abmelden", "adm-knopf-still", () => auth()?.signOut()));
    const voll = window.LernappVollbild?.knopf?.("adm-knopf adm-knopf-hell adm-vollbild");
    if (voll) rechts.append(voll);
    kopf.append(rechts);
    wirt.append(kopf);

    const laedt = el("p", "adm-hinweis", "Die Einträge werden geladen...");
    wirt.append(laedt);
    // Die Presets schon jetzt: Das Formular für ein neues Turnier hat sie
    // dann gleich – und was noch im Browser lag, ist schon in der Datenbank.
    // Einmal je Seite und mit «Neu laden»: Gespeichert und gelöscht wird hier,
    // und das führt presetStand selbst nach.
    if (ganz || !presetStand) ladePresets().catch(() => {});

    const bekannte = (mini()?.SPIELE || []).map((s) => s.id);

    let alle = [];
    let offen = [];
    let zweiOffen = [];
    let einteilung = vollstaendig(null);
    let staende = {};
    let notizen = {};
    try {
      let gewaehlt;
      let gespeichert;
      [alle, gewaehlt, gespeichert, zweiOffen, staende, notizen] = await Promise.all([
        alleEintraege({ voll: ganz }),
        cloud().offeneSpiele(),
        // Ohne Tiers geht es auch: dann gilt die Vorgabe.
        Promise.resolve(cloud().tiers?.()).catch(() => null),
        // Die Spiele zu zweit auf der Startseite: ohne sie eben keines.
        Promise.resolve(cloud().offeneZweiSpieler?.()).then((l) => l || [], () => []),
        // Was an einem Spiel noch zu tun ist, und was sich der Admin dazu
        // notiert hat: Auch ohne geht es.
        Promise.resolve(cloud().staende?.()).then((s) => s || {}, () => ({})),
        Promise.resolve(cloud().spielNotizen?.()).then((n) => n || {}, () => ({})),
      ]);
      // Ein Objekt für alle Bereiche: Was oben eingeteilt wird, gilt gleich im
      // nächsten Turnierformular und im Filter.
      einteilung = vollstaendig(gespeichert);
      // null heisst "es wurde nie etwas ausgewählt" – dann gelten alle, und
      // genau so steht es dann auch angehakt da.
      // Sonst wird gefiltert wie in der Übersicht (mini-games.js, offeneSpiele):
      // Stünde in der Liste ein Spiel, das es nicht mehr gibt, zählte die Zahl
      // hier eine Karte mit, die drüben keine ist.
      offen = gewaehlt === null || gewaehlt === undefined
        ? bekannte
        : bekannte.filter((id) => gewaehlt.includes(id));
    }
    catch (fehler) {
      laedt.textContent = `Die Einträge sind nicht zu haben: ${fehlerText(fehler)}`;
      laedt.className = "adm-hinweis ist-fehler";
      return;
    }
    laedt.remove();

    /*
     * Was alle Bereiche teilen: die Einträge, die Spiele, die Tiers, was auf
     * der Startseite steht, die Turniere, der Zeitraum. Ändert sich daran
     * etwas ohne neues Lesen – ein Haken, ein Tier, der Filter, die Turniere
     * oder die Runden eines Zeitraums sind da –, sagt melde es allen, die
     * zuhören (hoerer), und die zeichnen sich neu. Ist ein anderer Zeitraum
     * gewählt, liest melde zuerst seine Runden (ladeZeit) und meldet sich
     * noch einmal, sobald sie da sind.
     */
    const stand = {
      alle,
      bekannte,
      // Tier und Stand je Spiel, und die Notizen (spieleAendern).
      einteilung,
      staende: { ...staende },
      notizen: { ...notizen },
      offen: new Set(offen),
      // Die Spiele zu zweit, die auf der Startseite stehen (zweiSpieler).
      zweiOffen: new Set(zweiOffen),
      turniere: [],
      turniereGeladen: false,
      zeit: neueZeit(),
      // Was im Turnier des Filters gespielt wurde (ladeTurnierFilter), und
      // je Turnier die Runden in seinem Zeitfenster (turnierRunden).
      turnierFilter: neuerTurnierFilter(),
      turnierRunden: new Map(),
      // Die Runden je Gerät für den Spielverlauf (rundenDerGeraete) und die
      // Turniere mit ihren Einträgen und Multiplayern (baueTurniere).
      rundenJeGeraet: new Map(),
      turnierStaende: [],
      hoerer: new Set(),
      melde() {
        merkeAnsicht();
        ladeTurnierFilter(this);
        ladeZeit(this);
        this.hoerer.forEach((zeichne) => zeichne());
      },
    };
    stand.turniereBereit = new Promise((fertig) => { stand.turniereDa = fertig; });
    // Ein Turnier im Filter und ein Zeitraum, die vom letzten Mal noch
    // gelten (sessionStorage).
    ladeTurnierFilter(stand);
    ladeZeit(stand);

    // Nach einer Änderung neu lesen – und dort bleiben, wo man war, samt dem
    // Fenster eines Spielers oder eines Spiels, wenn eines offen war.
    const neuLaden = async () => {
      const y = window.scrollY;
      await zeigeAdmin(nutzer, { person: dashboard?.schluessel || null, spiel: dashboard?.spiel || null });
      window.scrollTo(0, y);
    };

    wirt.append(baueAktivitaet(stand, neuLaden, { nutzer, ganz }));
    wirt.append(baueWochencup(stand, neuLaden).block);
    wirt.append(baueTurniere(stand, neuLaden).block);
    // Die geschlossenen Bereiche mit eigener Leitung (admin-spielrunde.js).
    const spielrunden = window.AdminSpielrunde?.baue({ nutzer, klappBlock });
    if (spielrunden) wirt.append(spielrunden.block);
    wirt.append(baueSpiele(stand, neuLaden).block);
    wirt.append(baueSpieler(stand, neuLaden).block);
    wirt.append(baueWidget(nutzer).block);
    wirt.append(baueAntiCheat(stand, neuLaden, { nutzer, ganz }).block);
    if (person) zeigeAuswertung(stand, person, neuLaden, { wieder: true });
    else if (spiel && alleSpiele(stand).includes(spiel)) zeigeSpielFenster(stand, spiel, neuLaden);
  }

  // ---------------------------------------------------------------------------
  // Das Android-Widget «Aktivität» (android/README.md)
  // ---------------------------------------------------------------------------
  /*
   * Ein Widget auf dem Startbildschirm des Telefons: wer zuletzt gespielt hat,
   * wer gerade spielt, die Lesevorgänge von heute, die ersten drei im
   * Wochencup. Es steckt in einer kleinen App («Games Admin»), die
   * /api/widget fragt (netlify/functions/widget/widget.mjs) – mit der
   * Anmeldung von hier.
   *
   * Die bekommt sie mit «Widget verbinden»: ein Link, den nur Chrome auf
   * Android versteht und der genau diese App öffnet (package=…). Er trägt das
   * Refresh-Token von Firebase, nicht das Passwort. Die App öffnet den
   * Adminbereich mit ?widget=verbinden – dann steht dieser Bereich gleich
   * offen; ist die App gar nicht da, kommt Chrome mit ?widget=fehlt zurück.
   */
  const WIDGET_APP = "/downloads/games-admin.apk";
  const WIDGET_PAKET = "app.alae.games.admin";
  const WIDGET_WUNSCH = "adm.widget";
  // Wie die App ihn erwartet (AndroidManifest.xml, VerbindenActivity; der
  // Test StartTest.link baut denselben, scripts/pruefen.mjs hält sie gleich).
  const widgetLink = (token) => `intent://verbinden#Intent;scheme=alaegamesadmin;package=${WIDGET_PAKET};`
    + `S.token=${encodeURIComponent(token)};S.browser_fallback_url=${encodeURIComponent(`${window.location.origin}/admin?widget=fehlt`)};end`;

  // ?widget=… gilt auch nach der Anmeldung noch (die Google-Weiterleitung
  // verliert die Adresse): Es wartet in sessionStorage, bis der Bereich steht.
  function merkeWidgetWunsch() {
    const wunsch = new URLSearchParams(window.location.search).get("widget");
    if (wunsch === null) return;
    try { sessionStorage.setItem(WIDGET_WUNSCH, wunsch); } catch { /* privater Modus */ }
    window.history.replaceState({}, "", hierher());
  }

  function nimmWidgetWunsch() {
    try {
      const wunsch = sessionStorage.getItem(WIDGET_WUNSCH) || "";
      sessionStorage.removeItem(WIDGET_WUNSCH);
      return wunsch;
    } catch {
      return "";
    }
  }

  function baueWidget(nutzer) {
    const bereich = klappBlock("widget", "Android-Widget", "adm-widget");
    const android = /Android/i.test(navigator.userAgent || "");
    const status = el("p", "adm-hinweis");
    const sage = (text, klasse = "") => { status.textContent = text; status.className = `adm-hinweis ${klasse}`.trim(); };

    const laden = knopfLink("App herunterladen", "adm-knopf-hell", WIDGET_APP);
    laden.setAttribute("download", "games-admin.apk");
    const verbinden = knopf("Widget verbinden", "adm-knopf-voll", () => {
      const token = nutzer?.refreshToken;
      if (!android) { sage("Das geht auf dem Android-Telefon mit der App: dort den Adminbereich öffnen und hier tippen.", "ist-fehler"); return; }
      if (!token) { sage("Keine Anmeldung zum Weitergeben – bitte ab- und wieder anmelden.", "ist-fehler"); return; }
      sage("Die App übernimmt die Anmeldung …");
      // Die Prüfung (scripts/check-spiele.mjs) fängt den Link hier ab.
      (window.__adminWidgetLink || ((link) => { window.location.href = link; }))(widgetLink(token));
    });
    const schritt = (nr, text, ...dazu) => {
      const zeile = el("li", "adm-widget-schritt");
      zeile.append(el("span", "adm-widget-nr", String(nr)), el("span", "adm-widget-text", text), ...dazu);
      return zeile;
    };
    const schritte = el("ol", "adm-widget-schritte");
    schritte.append(
      schritt(1, "Die App «Games Admin» aufs Telefon laden und installieren (Android 8 oder neuer).", laden),
      schritt(2, "Auf dem Telefon hier angemeldet: die App mit deiner Anmeldung verbinden.", verbinden),
      schritt(3, "Startbildschirm lange drücken → Widgets → Games Admin → «Aktivität» hinziehen – am besten über eine ganze Seite."),
    );
    bereich.inhalt.append(
      el("p", "adm-klein", "Auf dem Startbildschirm, was hier unter «Aktivität» steht: wer zuletzt gespielt hat, wer gerade spielt, die Lesevorgänge von heute und die ersten drei im Wochencup. Es fragt von sich aus einmal in der Stunde (rund 60 Lesevorgänge), sonst auf ↻."),
      schritte,
      status,
      el("p", "adm-klein", "Die App bekommt deine Anmeldung, nicht dein Passwort, und behält sie nur auf dem Telefon. «Abmelden» in der App vergisst sie; ganz ungültig wird sie, wenn du dein Passwort änderst."),
    );

    const wunsch = nimmWidgetWunsch();
    if (wunsch) {
      if (wunsch === "fehlt") sage("Die App ist auf diesem Telefon noch nicht installiert – zuerst herunterladen (Schritt 1).", "ist-fehler");
      else sage("Tippe auf «Widget verbinden» – die App übernimmt deine Anmeldung.");
      // Gleich offen und im Blick
      if (!bereich.block.classList.contains("ist-offen")) bereich.block.querySelector(".adm-klapp-knopf")?.click();
      bereich.block.classList.add("ist-gewuenscht");
      window.setTimeout(() => bereich.block.scrollIntoView({ block: "start", behavior: "smooth" }), 300);
    }
    return bereich;
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  async function los() {
    merkeWidgetWunsch();
    // Das Fenster, das eine Vorschau auf der Live-Adresse geöffnet hat.
    const vorschau = new URLSearchParams(window.location.search).get("vorschau");
    if (vorschau !== null) { zeigeVorschauAnmeldung(vorschau); return; }

    const a = auth();
    if (!a) {
      leere();
      wirt.append(el("p", "adm-hinweis ist-fehler", "Firebase liess sich nicht laden. Ohne Netz geht der Adminbereich nicht."));
      return;
    }

    let hinweis = "";

    // Zurück von der Google-Weiterleitung.
    try { await a.getRedirectResult(); } catch (fehler) { hinweis = fehlerText(fehler); }

    // Zurück vom E-Mail-Link. Die Adresse steht auf dem Gerät; wurde der Link
    // auf einem anderen geöffnet, muss sie noch einmal getippt werden.
    if (a.isSignInWithEmailLink(window.location.href)) {
      let adresse = gemerkteMail();
      if (!adresse) adresse = window.prompt("Auf welche Adresse wurde der Link geschickt?") || "";
      if (adresse) {
        try {
          await a.signInWithEmailLink(adresse.trim(), window.location.href);
          merkeMail(adresse.trim());
          // Den Link aus der Adresszeile nehmen: Er gilt nur einmal, und beim
          // Neuladen stünde sonst eine Fehlermeldung statt des Bereichs.
          window.history.replaceState({}, "", hierher());
        } catch (fehler) {
          hinweis = fehlerText(fehler);
        }
      }
    }

    a.onAuthStateChanged((nutzer) => {
      merkeAdmin(Boolean(nutzer) && istAdmin(nutzer));
      if (!nutzer) { zeigeAnmeldung(hinweis); hinweis = ""; return; }
      if (!istAdmin(nutzer)) { zeigeKeinAdmin(nutzer); return; }
      // Kam die Seite eben von selbst in der neuen Version, geht das Fenster
      // wieder auf, das vorher offen war.
      zeigeAdmin(nutzer, window.AdminVersion?.nimmFenster() || {});
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", los);
  else los();
})();
