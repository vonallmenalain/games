package app.alae.games.admin;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.os.Bundle;
import android.view.View;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import org.robolectric.shadows.ShadowAppWidgetManager;

import java.io.File;
import java.io.FileOutputStream;
import java.util.List;
import java.util.TimeZone;
import java.util.concurrent.Executor;
import java.util.function.LongSupplier;

/**
 * Das Widget wie auf dem Startbildschirm: Robolectric baut es aus den
 * RemoteViews auf, Google und games.alae.app sind nachgemacht
 * (NachgemachtesNetz). Mit echter Android-Grafik entstehen dazu Bilder
 * (build/widget/*.png), damit man sieht, wie es aussieht. Alle Namen sind
 * erfunden.
 */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
public class WidgetTest {
    /** Dienstag, 15. Dezember 2026, 14:32 in Zürich. */
    static final long JETZT = 1_797_341_520_000L;
    static final long MIN = 60_000;
    static final String ERNEUERUNG = "AMf-vBx_erneuerung-aus-dem-browser.0123456789";

    private Application app;
    private ShadowAppWidgetManager widgets;
    private NachgemachtesNetz netz;
    private long uhr = JETZT;
    private TimeZone vorherZone;
    private Netz vorherNetz;
    private LongSupplier vorherUhr;
    private Executor vorherArbeit;

    @Before
    public void vorbereiten() throws Exception {
        app = RuntimeEnvironment.getApplication();
        widgets = shadowOf(AppWidgetManager.getInstance(app));
        vorherZone = TimeZone.getDefault();
        vorherNetz = Konto.netz;
        vorherUhr = Konto.uhr;
        vorherArbeit = AktivitaetWidget.arbeit;
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Zurich"));
        Konto.uhr = () -> uhr;
        netz = new NachgemachtesNetz().antworte(Konto.ZUSAMMENZUG, 200, zusammenzug().toString());
        Konto.netz = netz;
        AktivitaetWidget.arbeit = Runnable::run;
    }

    @After
    public void aufraeumen() {
        TimeZone.setDefault(vorherZone);
        Konto.netz = vorherNetz;
        Konto.uhr = vorherUhr;
        AktivitaetWidget.arbeit = vorherArbeit;
    }

    /** Eine Antwort von /api/widget wie aus netlify/functions/widget/widget.mjs. */
    static JSONObject zusammenzug() throws Exception {
        return new JSONObject()
                .put("stand", JETZT - MIN)
                .put("live", new JSONObject()
                        .put("spielen", new JSONArray()
                                .put(spielt("Eva", "Kreidebahn", 120, false, ""))
                                .put(spielt("Tom", "Turmbau", null, false, "Wochencup"))
                                .put(spielt("Lea", "Fischteich", 31, true, "")))
                        .put("mehr", 0))
                .put("zuletzt", new JSONObject()
                        .put("spieler", new JSONArray()
                                .put(runde("Eva", "Kreidebahn", 326, "Punkte", JETZT - 2 * MIN, ""))
                                .put(runde("Tom", "Turmbau", 22, "Blöcke", JETZT - 9 * MIN, "Turnier"))
                                // gestern, 20:05
                                .put(runde("Lea", "Fischteich", 31.5, "Fische", JETZT - (18 * 60 + 27) * MIN, "Multiplayer")))
                        .put("rundenHeute", 42))
                .put("datenbank", new JSONObject()
                        .put("tag", "2026-12-15")
                        .put("abMs", JETZT - (5 * 60 + 32) * MIN)
                        .put("heute", new JSONObject().put("lesen", 12345).put("schreiben", 678).put("loeschen", 0))
                        .put("gestern", new JSONObject().put("lesen", 23456).put("schreiben", 1000).put("loeschen", 3))
                        .put("kontingent", new JSONObject().put("lesen", 50000).put("schreiben", 20000).put("loeschen", 20000)))
                .put("wochencup", new JSONObject()
                        .put("id", "woche-2026-51")
                        .put("name", "Wochencup KW 51")
                        .put("kurz", "KW 51")
                        .put("endeMs", JETZT + (3 * 24 + 5) * 60 * MIN)
                        .put("wertung", "punkte")
                        .put("personen", 4)
                        .put("spitze", new JSONArray()
                                .put(new JSONObject().put("platz", 1).put("name", "Ben").put("wert", "175"))
                                .put(new JSONObject().put("platz", 2).put("name", "Ana").put("wert", "125"))
                                .put(new JSONObject().put("platz", 3).put("name", "Dora").put("wert", "75"))));
    }

    static JSONObject spielt(String name, String spiel, Integer punkte, boolean pause, String wo) throws Exception {
        return new JSONObject().put("name", name).put("spiel", spiel).put("punkte", punkte == null ? JSONObject.NULL : punkte)
                .put("pause", pause).put("wo", wo);
    }

    static JSONObject runde(String name, String spiel, double punkte, String einheit, long zeitMs, String wo) throws Exception {
        return new JSONObject().put("name", name).put("spiel", spiel).put("punkte", punkte).put("einheit", einheit)
                .put("zeitMs", zeitMs).put("wo", wo);
    }

    private int neuesWidget() {
        return widgets.createWidget(AktivitaetWidget.class, R.layout.widget_aktivitaet);
    }

    private String text(int id, int feld) {
        return ((TextView) widgets.getViewFor(id).findViewById(feld)).getText().toString();
    }

    private boolean sichtbar(int id, int feld) {
        return widgets.getViewFor(id).findViewById(feld).getVisibility() == View.VISIBLE;
    }

    /** Tippt auf eine Stelle im Widget; ein Broadcast geht ans Widget (wie Android). */
    private Intent tippe(int id, int feld) {
        assertTrue(widgets.getViewFor(id).findViewById(feld).performClick());
        Intent gestartet = shadowOf(app).getNextStartedActivity();
        if (gestartet != null) return gestartet;
        List<Intent> b = shadowOf(app).getBroadcastIntents();
        Intent i = b.get(b.size() - 1);
        new AktivitaetWidget().onReceive(app, i);
        return i;
    }

    @Test
    public void ohneAnmeldungFragtEsNicht() {
        int id = neuesWidget();
        assertTrue(netz.fragen.isEmpty());
        assertEquals("Nicht angemeldet", text(id, R.id.stand));
        assertTrue(sichtbar(id, R.id.hinweis));
        assertTrue(text(id, R.id.hinweis), text(id, R.id.hinweis).contains("verbinden"));
        for (int t : new int[] {R.id.live_teil, R.id.zuletzt_teil, R.id.db_teil, R.id.cup_teil}) assertFalse(sichtbar(id, t));
        // Tippen öffnet die App: dort geht es zum Anmelden
        Intent i = tippe(id, R.id.hinweis);
        assertEquals(StartActivity.class.getName(), i.getComponent().getClassName());
    }

    @Test
    public void zeigtDenZusammenzug() {
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();

        // zuerst Google: das Refresh-Token gegen ein ID-Token
        assertEquals(2, netz.fragen.size());
        NachgemachtesNetz.Frage token = netz.fragen.get(0);
        assertEquals("POST", token.methode);
        assertEquals(Konto.TOKEN, token.adresse);
        assertEquals("grant_type=refresh_token&refresh_token=" + ERNEUERUNG, token.koerper);
        assertEquals("https://games.alae.app/", token.kopf.get("Referer"));
        // dann /api/widget mit dem ID-Token
        NachgemachtesNetz.Frage frage = netz.fragen.get(1);
        assertEquals("GET", frage.methode);
        assertEquals("https://games.alae.app/api/widget", frage.adresse);
        assertEquals("Bearer " + NachgemachtesNetz.idToken(1), frage.kopf.get("Authorization"));
        assertEquals("admin@example.com", Konto.adresse(app));

        assertEquals("Stand 14:31", text(id, R.id.stand));
        assertFalse(sichtbar(id, R.id.hinweis));
        // Live
        assertEquals("3 spielen", text(id, R.id.live_zahl));
        assertEquals("● Eva · Kreidebahn · 120", text(id, R.id.l0));
        assertEquals("● Tom · Turmbau · Wochencup", text(id, R.id.l1));
        assertEquals("‖ Lea · Fischteich · 31 · fertig", text(id, R.id.l2));
        assertFalse(sichtbar(id, R.id.l3));
        assertFalse(sichtbar(id, R.id.live_leer));
        // Zuletzt gespielt
        assertEquals("heute 42 Runden", text(id, R.id.zuletzt_heute));
        assertEquals("Eva", text(id, R.id.z0_name));
        assertEquals("Kreidebahn · 326 Punkte", text(id, R.id.z0_info));
        assertEquals("14:30", text(id, R.id.z0_zeit));
        assertEquals("Turmbau · 22 Blöcke · Turnier", text(id, R.id.z1_info));
        assertEquals("14:23", text(id, R.id.z1_zeit));
        assertEquals("Fischteich · 31,5 Fische · Multiplayer", text(id, R.id.z2_info));
        assertEquals("gestern 20:05", text(id, R.id.z2_zeit));
        // Datenbank
        assertEquals("seit 09:00", text(id, R.id.db_seit));
        assertEquals("12’345 gelesen", text(id, R.id.db_lesen));
        assertEquals("25 %", text(id, R.id.db_prozent));
        assertEquals(246, ((ProgressBar) widgets.getViewFor(id).findViewById(R.id.db_balken)).getProgress());
        assertEquals("von 50’000 · 678 geschrieben · gestern 23’456", text(id, R.id.db_mehr));
        // Wochencup
        assertEquals("Wochencup KW 51", text(id, R.id.cup_titel));
        assertEquals("4 Personen · noch 3 Tage", text(id, R.id.cup_info));
        assertEquals("1.", text(id, R.id.c0_platz));
        assertEquals("Ben", text(id, R.id.c0_name));
        assertEquals("175", text(id, R.id.c0_wert));
        assertEquals("Dora", text(id, R.id.c2_name));
    }

    @Test
    public void dasIdTokenGiltEineStunde() {
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        tippe(id, R.id.aktualisieren);
        assertEquals(1, netz.an(Konto.TOKEN).size());
        assertEquals(2, netz.an(Konto.ZUSAMMENZUG).size());
        // Google gab ein neues Refresh-Token – das gilt jetzt
        uhr += 56 * MIN;
        tippe(id, R.id.aktualisieren);
        List<NachgemachtesNetz.Frage> token = netz.an(Konto.TOKEN);
        assertEquals(2, token.size());
        assertEquals("grant_type=refresh_token&refresh_token=erneuerung-von-google-0123456789", token.get(1).koerper);
        assertEquals("Bearer " + NachgemachtesNetz.idToken(2), netz.an(Konto.ZUSAMMENZUG).get(2).kopf.get("Authorization"));
    }

    @Test
    public void bei401EinmalMitFrischemToken() throws Exception {
        netz.antworte(Konto.ZUSAMMENZUG, new Netz.Antwort(401, "{\"fehler\":\"abgelaufen\"}"), new Netz.Antwort(200, zusammenzug().toString()));
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertEquals(2, netz.an(Konto.TOKEN).size());
        assertEquals("Bearer " + NachgemachtesNetz.idToken(2), netz.an(Konto.ZUSAMMENZUG).get(1).kopf.get("Authorization"));
        assertEquals("Eva", text(id, R.id.z0_name));
        assertFalse(sichtbar(id, R.id.hinweis));
    }

    @Test
    public void eineAbgelaufeneAnmeldungMeldetAb() {
        netz.antworte(Konto.TOKEN, 400, "{\"error\":{\"code\":400,\"message\":\"INVALID_REFRESH_TOKEN\",\"status\":\"INVALID_ARGUMENT\"}}");
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertFalse(Konto.verbunden(app));
        assertTrue(netz.an(Konto.ZUSAMMENZUG).isEmpty());
        assertEquals("Nicht angemeldet", text(id, R.id.stand));
        assertTrue(sichtbar(id, R.id.hinweis));
    }

    @Test
    public void nichtDerAdmin() {
        netz.antworte(Konto.ZUSAMMENZUG, 403, "{\"fehler\":\"Nur für den Admin.\"}");
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertTrue(sichtbar(id, R.id.hinweis));
        assertTrue(text(id, R.id.hinweis), text(id, R.id.hinweis).startsWith("Diese Anmeldung ist nicht die des Admins."));
        assertFalse(sichtbar(id, R.id.zuletzt_teil));
        assertEquals(StartActivity.class.getName(), tippe(id, R.id.hinweis).getComponent().getClassName());
    }

    @Test
    public void ohneNetzBleibtDasAlte() {
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        netz.antworte(Konto.ZUSAMMENZUG, (Netz.Antwort) null);
        uhr += 30 * MIN;
        tippe(id, R.id.aktualisieren);
        assertEquals("Stand 14:31 · offline", text(id, R.id.stand));
        assertFalse(sichtbar(id, R.id.hinweis));
        assertEquals("Eva", text(id, R.id.z0_name));
        // ohne alte Daten sagt es, was los ist
        app.getSharedPreferences("widget", 0).edit().remove("daten").commit();
        tippe(id, R.id.aktualisieren);
        assertEquals("–", text(id, R.id.stand));
        assertEquals("Keine Verbindung. ↻ fragt nochmals.", text(id, R.id.hinweis));
    }

    @Test
    public void einHinweisVerschwindetWieder() throws Exception {
        netz.antworte(Konto.ZUSAMMENZUG, new Netz.Antwort(503, ""), new Netz.Antwort(200, zusammenzug().toString()));
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertEquals("games.alae.app antwortet nicht (503). ↻ fragt nochmals.", text(id, R.id.hinweis));
        assertFalse(sichtbar(id, R.id.zuletzt_teil));
        tippe(id, R.id.hinweis);
        assertFalse(sichtbar(id, R.id.hinweis));
        assertTrue(sichtbar(id, R.id.zuletzt_teil));
        assertEquals("Stand 14:31", text(id, R.id.stand));
    }

    @Test
    public void einTeilSagtSeinenFehler() throws Exception {
        JSONObject z = zusammenzug();
        z.put("datenbank", new JSONObject().put("fehler", "Nicht eingerichtet (NUTZUNG_KONTO, NUTZUNG_SCHLUESSEL)."));
        z.put("wochencup", new JSONObject().put("id", "woche-2026-51").put("fehlt", true).put("spitze", new JSONArray()));
        z.put("live", new JSONObject().put("spielen", new JSONArray()).put("mehr", 0));
        netz.antworte(Konto.ZUSAMMENZUG, 200, z.toString());
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertTrue(sichtbar(id, R.id.db_leer));
        assertEquals("Nicht eingerichtet (NUTZUNG_KONTO, NUTZUNG_SCHLUESSEL).", text(id, R.id.db_leer));
        assertFalse(sichtbar(id, R.id.db_zahlen));
        assertEquals("", text(id, R.id.db_seit));
        assertEquals("Diese Woche gibt es keinen Wochencup.", text(id, R.id.cup_leer));
        assertFalse(sichtbar(id, R.id.c0));
        assertEquals("Gerade spielt niemand.", text(id, R.id.live_leer));
        assertEquals("", text(id, R.id.live_zahl));
        assertFalse(sichtbar(id, R.id.l0));
        assertEquals("Eva", text(id, R.id.z0_name));
    }

    @Test
    public void vieleSpielenGleichzeitig() throws Exception {
        JSONArray spielen = new JSONArray();
        for (String n : new String[] {"Ana", "Ben", "Cleo", "Dora", "Emil", "Finn"}) spielen.put(spielt(n, "Kreidebahn", 10, false, ""));
        JSONObject z = zusammenzug();
        z.put("live", new JSONObject().put("spielen", spielen).put("mehr", 2));
        netz.antworte(Konto.ZUSAMMENZUG, 200, z.toString());
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertEquals("8 spielen", text(id, R.id.live_zahl));
        assertEquals("● Cleo · Kreidebahn · 10", text(id, R.id.l2));
        assertEquals("+ 5 weitere", text(id, R.id.l3));
    }

    @Test
    public void wertungenDesWochencups() throws Exception {
        JSONObject z = zusammenzug();
        z.getJSONObject("wochencup").put("wertung", "platz").getJSONArray("spitze").getJSONObject(0).put("wert", "1,5");
        netz.antworte(Konto.ZUSAMMENZUG, 200, z.toString());
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        assertEquals("Ø 1,5", text(id, R.id.c0_wert));
        z.getJSONObject("wochencup").put("wertung", "prozent");
        netz.antworte(Konto.ZUSAMMENZUG, 200, z.toString());
        tippe(id, R.id.aktualisieren);
        assertEquals("125 %", text(id, R.id.c1_wert));
    }

    @Test
    public void tippenOeffnetDieRichtigeSeite() {
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        Intent cup = tippe(id, R.id.cup_teil);
        assertEquals(Intent.ACTION_VIEW, cup.getAction());
        assertEquals("https://games.alae.app/turnier?t=woche-2026-51", cup.getDataString());
        assertTrue((cup.getFlags() & Intent.FLAG_ACTIVITY_NEW_TASK) != 0);
        assertEquals("https://games.alae.app/admin", tippe(id, R.id.kopf).getDataString());
        assertEquals("https://games.alae.app/admin", tippe(id, R.id.zuletzt_teil).getDataString());
        // ↻ fragt nochmals nach
        Intent laden = tippe(id, R.id.aktualisieren);
        assertEquals(AktivitaetWidget.AKTION_LADEN, laden.getAction());
        assertEquals(2, netz.an(Konto.ZUSAMMENZUG).size());
    }

    @Test
    public void teilePassenInDieHoehe() {
        int alle = AktivitaetWidget.ZULETZT | AktivitaetWidget.DATENBANK | AktivitaetWidget.WOCHENCUP | AktivitaetWidget.LIVE;
        assertEquals(alle, AktivitaetWidget.teile(0, 3, 3, false));        // Grösse unbekannt
        assertEquals(alle, AktivitaetWidget.teile(600, 3, 3, false));      // eine ganze Seite
        assertEquals(alle, AktivitaetWidget.teile(540, 1, 3, false));      // niemand live: kleiner
        // weniger Platz: zuerst fällt Live weg, dann der Wochencup
        assertEquals(alle & ~AktivitaetWidget.LIVE, AktivitaetWidget.teile(470, 3, 3, false));
        assertEquals(AktivitaetWidget.ZULETZT | AktivitaetWidget.DATENBANK, AktivitaetWidget.teile(360, 3, 3, false));
        assertEquals(AktivitaetWidget.ZULETZT, AktivitaetWidget.teile(250, 3, 3, false));
        // ein Hinweis braucht auch Platz
        assertEquals(AktivitaetWidget.ZULETZT | AktivitaetWidget.DATENBANK, AktivitaetWidget.teile(470, 3, 3, true));
    }

    @Test
    public void wenigPlatzZeigtWeniger() {
        Konto.verbinde(app, ERNEUERUNG);
        int id = neuesWidget();
        groesse(id, 380, 360);
        assertTrue(sichtbar(id, R.id.zuletzt_teil));
        assertTrue(sichtbar(id, R.id.db_teil));
        assertFalse(sichtbar(id, R.id.cup_teil));
        assertFalse(sichtbar(id, R.id.live_teil));
    }

    @Test
    public void zahlenUndZeiten() {
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Zurich"));
        assertEquals("0", Anzeige.zahl(0));
        assertEquals("999", Anzeige.zahl(999));
        assertEquals("1’000", Anzeige.zahl(1000));
        assertEquals("27’461", Anzeige.zahl(27461));
        assertEquals("1’234’567", Anzeige.zahl(1234567));
        assertEquals("-12’345", Anzeige.zahl(-12345));
        assertEquals("12’345", Anzeige.punkte(12345.0));
        assertEquals("3,25", Anzeige.punkte(3.25));
        assertEquals("1’234,5", Anzeige.punkte(1234.5));
        assertEquals("1 Runde", Anzeige.anzahl(1, "Runde", "Runden"));
        assertEquals("14:32", Anzeige.zeit(JETZT, JETZT));
        assertEquals("00:00", Anzeige.zeit(JETZT - (14 * 60 + 32) * MIN, JETZT));
        assertEquals("gestern 23:59", Anzeige.zeit(JETZT - (14 * 60 + 33) * MIN, JETZT));
        assertEquals("13.12. 14:32", Anzeige.zeit(JETZT - 2 * 24 * 60 * MIN, JETZT));
        assertEquals("noch 3 Tage", Anzeige.noch(JETZT + 3 * 24 * 60 * MIN, JETZT));
        assertEquals("noch 1 Tag", Anzeige.noch(JETZT + 30 * 60 * MIN, JETZT));
        assertEquals("noch 5 Std.", Anzeige.noch(JETZT + 5 * 60 * MIN + 1, JETZT));
        assertEquals("noch 12 Min.", Anzeige.noch(JETZT + 12 * MIN, JETZT));
        assertEquals("vorbei", Anzeige.noch(JETZT - 1, JETZT));
        assertEquals("", Anzeige.noch(0, JETZT));
    }

    @Test
    public void nurRichtigeTokenZaehlen() {
        assertFalse(Konto.gueltig(null));
        assertFalse(Konto.gueltig(""));
        assertFalse(Konto.gueltig("kurz"));
        assertFalse(Konto.gueltig("mit leerzeichen 0123456789abcdef"));
        assertFalse(Konto.gueltig("<script>alert(1)</script>0123456789"));
        assertTrue(Konto.gueltig(ERNEUERUNG));
        assertFalse(Konto.verbinde(app, "kurz"));
        assertFalse(Konto.verbunden(app));
        assertNull(Konto.adresseIn("kein.token"));
        assertEquals("admin@example.com", Konto.adresseIn(NachgemachtesNetz.idToken(7)));
    }

    @Test
    public void bild() throws Exception {
        String ordner = System.getProperty("widget.bild");
        if (ordner == null) return;
        new File(ordner).mkdirs();
        int id = neuesWidget();
        speichere(groesse(id, 380, 300), 380, 300, new File(ordner, "widget-nicht-angemeldet.png"), true);
        Konto.verbinde(app, ERNEUERUNG);
        AktivitaetWidget.lade(app);
        // eine ganze Seite (4 × 5 Felder) auf einem gewöhnlichen Telefon
        speichere(groesse(id, 380, 600), 380, 600, new File(ordner, "widget-seite.png"), true);
        speichere(groesse(id, 380, 600), 380, 600, new File(ordner, "widget_vorschau.png"), false);
        speichere(groesse(id, 380, 500), 380, 500, new File(ordner, "widget-4x4.png"), true);
        speichere(groesse(id, 380, 380), 380, 380, new File(ordner, "widget-4x3.png"), true);
        speichere(groesse(id, 250, 600), 250, 600, new File(ordner, "widget-schmal.png"), true);
        // ohne Netz, mit den alten Zahlen
        netz.antworte(Konto.ZUSAMMENZUG, (Netz.Antwort) null);
        tippe(id, R.id.aktualisieren);
        speichere(groesse(id, 380, 600), 380, 600, new File(ordner, "widget-offline.png"), true);
        // Teile mit Fehlern, niemand live, viele live
        JSONObject z = zusammenzug();
        z.put("datenbank", new JSONObject().put("fehler", "Nicht eingerichtet (NUTZUNG_KONTO, NUTZUNG_SCHLUESSEL)."));
        z.put("live", new JSONObject().put("spielen", new JSONArray()).put("mehr", 0));
        netz.antworte(Konto.ZUSAMMENZUG, 200, z.toString());
        tippe(id, R.id.aktualisieren);
        speichere(groesse(id, 380, 600), 380, 600, new File(ordner, "widget-fehler.png"), true);
        JSONArray spielen = new JSONArray();
        for (String n : new String[] {"Anastasia-Maria", "Ben", "Cleo", "Dora", "Emil", "Finn"}) spielen.put(spielt(n, "Kacheln-Knobeln", 1234, false, "Wochencup"));
        z = zusammenzug();
        z.put("live", new JSONObject().put("spielen", spielen).put("mehr", 0));
        netz.antworte(Konto.ZUSAMMENZUG, 200, z.toString());
        tippe(id, R.id.aktualisieren);
        speichere(groesse(id, 380, 640), 380, 640, new File(ordner, "widget-viele.png"), true);
        // nicht der Admin
        netz.antworte(Konto.ZUSAMMENZUG, 403, "{}");
        tippe(id, R.id.aktualisieren);
        speichere(groesse(id, 380, 300), 380, 300, new File(ordner, "widget-kein-admin.png"), true);
    }

    private View groesse(int id, int breiteDp, int hoeheDp) {
        Bundle o = new Bundle();
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, breiteDp);
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, hoeheDp);
        AppWidgetManager.getInstance(app).updateAppWidgetOptions(id, o);
        AppWidgetManager.getInstance(app).updateAppWidget(id, AktivitaetWidget.ansicht(app, id));
        return widgets.getViewFor(id);
    }

    private void speichere(View v, int breiteDp, int hoeheDp, File datei, boolean mitHintergrund) throws Exception {
        float d = app.getResources().getDisplayMetrics().density;
        int rand = mitHintergrund ? Math.round(16 * d) : 0;
        int w = Math.round(breiteDp * d), h = Math.round(hoeheDp * d);
        v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, w, h);
        Bitmap bild = Bitmap.createBitmap(w + 2 * rand, h + 2 * rand, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bild);
        if (mitHintergrund) {
            // etwas wie ein Hintergrundbild
            Paint p = new Paint();
            p.setShader(new LinearGradient(0, 0, bild.getWidth(), bild.getHeight(), 0xff3b2a5e, 0xff1f4e5a, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, bild.getWidth(), bild.getHeight(), p);
        }
        c.translate(rand, rand);
        v.draw(c);
        try (FileOutputStream aus = new FileOutputStream(datei)) {
            bild.compress(Bitmap.CompressFormat.PNG, 100, aus);
        }
    }
}
