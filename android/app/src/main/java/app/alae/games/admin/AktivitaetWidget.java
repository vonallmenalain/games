package app.alae.games.admin;

import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/**
 * Widget «Aktivität» – ein Zusammenzug aus dem Register Aktivität im
 * Adminbereich: wer gerade spielt (Live), wer zuletzt gespielt hat, die
 * Lesevorgänge der Datenbank heute und die ersten drei im Wochencup.
 *
 * Alles kommt in einer Frage von /api/widget (Konto.zusammenzug). Das Widget
 * merkt sich die letzte Antwort und zeigt sie, bis eine neue da ist – auch
 * ohne Netz, dann mit «offline» neben der Zeit. Von sich aus fragt es einmal
 * in der Stunde (widget_aktivitaet_info.xml), sonst auf ↻.
 */
// commit statt apply: Es läuft ohnehin im Hintergrund, und gleich danach
// wird gelesen und gezeichnet.
@SuppressLint("ApplySharedPref")
public class AktivitaetWidget extends AppWidgetProvider {
    static final String AKTION_LADEN = "app.alae.games.admin.LADEN";
    private static final String SPEICHER = "widget";

    /** Eine Frage nach der anderen; in den Tests gleich. */
    static Executor arbeit = Executors.newSingleThreadExecutor();

    // Teile, die je nach Höhe Platz haben (teile)
    static final int ZULETZT = 1;
    static final int DATENBANK = 2;
    static final int WOCHENCUP = 4;
    static final int LIVE = 8;

    private static final int[] LIVE_ZEILE = {R.id.l0, R.id.l1, R.id.l2, R.id.l3};
    private static final int[] Z = {R.id.z0, R.id.z1, R.id.z2};
    private static final int[] Z_NAME = {R.id.z0_name, R.id.z1_name, R.id.z2_name};
    private static final int[] Z_INFO = {R.id.z0_info, R.id.z1_info, R.id.z2_info};
    private static final int[] Z_ZEIT = {R.id.z0_zeit, R.id.z1_zeit, R.id.z2_zeit};
    private static final int[] C = {R.id.c0, R.id.c1, R.id.c2};
    private static final int[] C_PLATZ = {R.id.c0_platz, R.id.c1_platz, R.id.c2_platz};
    private static final int[] C_NAME = {R.id.c0_name, R.id.c1_name, R.id.c2_name};
    private static final int[] C_WERT = {R.id.c0_wert, R.id.c1_wert, R.id.c2_wert};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] widgets) {
        for (int id : widgets) manager.updateAppWidget(id, ansicht(context, id));
        ladeImHintergrund(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle optionen) {
        // grösser oder kleiner gezogen: vielleicht hat jetzt ein Teil mehr Platz
        manager.updateAppWidget(id, ansicht(context, id));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (AKTION_LADEN.equals(intent.getAction())) {
            ladeImHintergrund(context);
            return;
        }
        super.onReceive(context, intent);
    }

    @Override
    public void onDisabled(Context context) {
        // das letzte Widget ist weg: die gemerkte Antwort auch
        speicher(context).edit().clear().apply();
    }

    /**
     * Fragt im Hintergrund. Der Empfänger bleibt dafür offen (goAsync), sonst
     * darf Android den Prozess beenden, bevor die Antwort da ist.
     */
    private void ladeImHintergrund(Context context) {
        Context app = context.getApplicationContext();
        BroadcastReceiver.PendingResult offen = goAsync();
        arbeit.execute(() -> {
            try {
                lade(app);
            } finally {
                if (offen != null) offen.finish();
            }
        });
    }

    /** Aus der App (nach dem Verbinden, «Widget jetzt aktualisieren»). */
    static void ladeBald(Context context) {
        Context app = context.getApplicationContext();
        arbeit.execute(() -> lade(app));
    }

    /** Holt den Zusammenzug, merkt ihn sich und zeichnet alle Widgets neu. */
    static void lade(Context c) {
        SharedPreferences s = speicher(c);
        if (!Konto.verbunden(c)) {
            // abgemeldet: auch nichts mehr von früher zeigen
            s.edit().clear().commit();
            zeichneAlle(c);
            return;
        }
        s.edit().putBoolean("laedt", true).commit();
        zeichneAlle(c);
        SharedPreferences.Editor e = s.edit().remove("laedt");
        try {
            JSONObject daten = Konto.zusammenzug(c);
            e.putString("daten", daten.toString()).remove("fehler").remove("fehlerArt");
        } catch (Konto.Fehler f) {
            e.putString("fehler", f.getMessage()).putInt("fehlerArt", f.art);
            // Eine andere Anmeldung soll nicht die Zahlen der alten zeigen.
            if (f.art != Konto.Fehler.NETZ) e.remove("daten");
        }
        e.commit();
        zeichneAlle(c);
    }

    static void zeichneAlle(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, AktivitaetWidget.class))) m.updateAppWidget(id, ansicht(c, id));
    }

    /**
     * Welche Teile in diese Höhe (dp) passen: zuerst «Zuletzt gespielt» und
     * die Datenbank, dann der Wochencup, dann Live. Unbekannte Höhe: alle.
     */
    static int teile(int hoeheDp, int liveZeilen, int zuletztZeilen, boolean hinweis) {
        int alle = ZULETZT | DATENBANK | WOCHENCUP | LIVE;
        if (hoeheDp <= 0) return alle;
        // dp, gemessen an den Bildern aus WidgetTest.bild, mit etwas Luft
        int frei = hoeheDp - 72 - (hinweis ? 62 : 0);
        int[] teil = {ZULETZT, DATENBANK, WOCHENCUP, LIVE};
        int[] braucht = {
                46 + 42 * Math.max(1, zuletztZeilen),
                104,
                110,
                42 + 18 * Math.max(1, liveZeilen),
        };
        int da = 0;
        for (int i = 0; i < teil.length; i++) {
            if (braucht[i] > frei) continue;
            da |= teil[i];
            frei -= braucht[i];
        }
        return da;
    }

    static RemoteViews ansicht(Context c, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_aktivitaet);
        SharedPreferences s = speicher(c);
        long jetzt = Konto.uhr.getAsLong();
        v.setOnClickPendingIntent(R.id.aktualisieren, laden(c));
        v.setOnClickPendingIntent(R.id.kopf, oeffne(c, 1, Konto.ADMIN));
        // Android wendet neue RemoteViews auf die alte Ansicht an (reapply):
        // Was einmal sichtbar war, bleibt es, wenn es nicht jedes Mal gesetzt wird.
        for (int t : new int[] {R.id.hinweis, R.id.live_teil, R.id.zuletzt_teil, R.id.db_teil, R.id.cup_teil}) v.setViewVisibility(t, View.GONE);

        if (!Konto.verbunden(c)) {
            v.setTextViewText(R.id.stand, "Nicht angemeldet");
            zeigeHinweis(c, v, "Tippen, um das Widget mit deiner Anmeldung im Adminbereich zu verbinden.");
            v.setOnClickPendingIntent(R.id.aktualisieren, app(c));
            return v;
        }
        JSONObject d = Konto.json(s.getString("daten", null));
        String fehler = s.getString("fehler", null);
        int art = s.getInt("fehlerArt", Konto.Fehler.NETZ);
        boolean laedt = s.getBoolean("laedt", false);

        String stand = d == null ? (laedt ? "Wird geladen …" : "–") : "Stand " + Anzeige.zeit(d.optLong("stand", jetzt), jetzt);
        if (d != null && laedt) stand += " · lädt …";
        else if (d != null && fehler != null) stand += " · offline";
        v.setTextViewText(R.id.stand, stand);

        boolean hinweis = false;
        if (fehler != null && !laedt && (art != Konto.Fehler.NETZ || d == null)) {
            hinweis = true;
            if (art == Konto.Fehler.ABGEMELDET) zeigeHinweis(c, v, fehler + " Tippen, um dich neu anzumelden.");
            else if (art == Konto.Fehler.KEIN_ADMIN) zeigeHinweis(c, v, fehler + " Tippen, um dich als Admin anzumelden.");
            else {
                zeigeHinweis(c, v, fehler + " ↻ fragt nochmals.");
                v.setOnClickPendingIntent(R.id.hinweis, laden(c));
            }
        }
        if (d == null) return v;

        JSONObject live = d.optJSONObject("live");
        JSONObject zuletzt = d.optJSONObject("zuletzt");
        JSONArray spielen = live == null ? null : live.optJSONArray("spielen");
        JSONArray spieler = zuletzt == null ? null : zuletzt.optJSONArray("spieler");
        Bundle o = AppWidgetManager.getInstance(c).getAppWidgetOptions(id);
        int hoehe = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        int da = teile(hoehe,
                Math.min(LIVE_ZEILE.length, spielen == null ? 1 : spielen.length()),
                Math.min(Z.length, spieler == null ? 1 : spieler.length()), hinweis);

        if ((da & LIVE) != 0) zeigeLive(c, v, live);
        if ((da & ZULETZT) != 0) zeigeZuletzt(c, v, zuletzt, jetzt);
        if ((da & DATENBANK) != 0) zeigeDatenbank(c, v, d.optJSONObject("datenbank"));
        if ((da & WOCHENCUP) != 0) zeigeWochencup(c, v, d.optJSONObject("wochencup"), jetzt);
        return v;
    }

    private static void zeigeHinweis(Context c, RemoteViews v, String text) {
        v.setViewVisibility(R.id.hinweis, View.VISIBLE);
        v.setTextViewText(R.id.hinweis, text);
        v.setOnClickPendingIntent(R.id.hinweis, app(c));
    }

    /** Ein Teil, der nur sagt, warum er nichts zeigt (leer oder Fehler). */
    private static boolean leer(RemoteViews v, int feld, JSONObject teil, String sonst) {
        String fehler = teil == null ? "Fehlt in der Antwort." : teil.optString("fehler", "");
        String text = !fehler.isEmpty() ? fehler : sonst;
        v.setViewVisibility(feld, text == null ? View.GONE : View.VISIBLE);
        if (text != null) v.setTextViewText(feld, text);
        return text != null;
    }

    private static void zeigeLive(Context c, RemoteViews v, JSONObject live) {
        v.setViewVisibility(R.id.live_teil, View.VISIBLE);
        v.setOnClickPendingIntent(R.id.live_teil, oeffne(c, 2, Konto.ADMIN));
        JSONArray spielen = live == null ? null : live.optJSONArray("spielen");
        int n = spielen == null ? 0 : spielen.length();
        int mehr = live == null ? 0 : live.optInt("mehr", 0);
        int gesamt = n + mehr;
        v.setTextViewText(R.id.live_zahl, gesamt == 0 ? "" : Anzeige.anzahl(gesamt, "spielt", "spielen"));
        boolean nichts = leer(v, R.id.live_leer, live, n == 0 ? "Gerade spielt niemand." : null);
        int gruen = c.getColor(R.color.gruen), leise = c.getColor(R.color.leise), gold = c.getColor(R.color.gold);
        for (int i = 0; i < LIVE_ZEILE.length; i++) {
            boolean zeige = !nichts && i < n;
            v.setViewVisibility(LIVE_ZEILE[i], zeige ? View.VISIBLE : View.GONE);
            if (!zeige) continue;
            JSONObject p = spielen.optJSONObject(i);
            if (p == null) continue;
            // In der letzten Zeile stehen die, für die kein Platz mehr ist.
            int uebrig = gesamt - i;
            if (i == LIVE_ZEILE.length - 1 && uebrig > 1) {
                v.setTextViewText(LIVE_ZEILE[i], "+ " + uebrig + " weitere");
                continue;
            }
            SpannableStringBuilder t = new SpannableStringBuilder();
            boolean pause = p.optBoolean("pause", false);
            farbig(t, pause ? "‖ " : "● ", pause ? leise : gruen);
            int a = t.length();
            t.append(p.optString("name", "?"));
            t.setSpan(new StyleSpan(Typeface.BOLD), a, t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            farbig(t, " · " + p.optString("spiel", ""), leise);
            if (!p.isNull("punkte") && p.has("punkte")) farbig(t, " · " + Anzeige.punkte(p.optDouble("punkte", 0)), leise);
            if (pause) farbig(t, " · fertig", leise);
            String wo = p.optString("wo", "");
            if (!wo.isEmpty()) farbig(t, " · " + wo, gold);
            v.setTextViewText(LIVE_ZEILE[i], t);
        }
    }

    private static void zeigeZuletzt(Context c, RemoteViews v, JSONObject zuletzt, long jetzt) {
        v.setViewVisibility(R.id.zuletzt_teil, View.VISIBLE);
        v.setOnClickPendingIntent(R.id.zuletzt_teil, oeffne(c, 3, Konto.ADMIN));
        JSONArray spieler = zuletzt == null ? null : zuletzt.optJSONArray("spieler");
        int n = spieler == null ? 0 : spieler.length();
        boolean nichts = leer(v, R.id.zuletzt_leer, zuletzt, n == 0 ? "Noch keine Runden." : null);
        v.setTextViewText(R.id.zuletzt_heute, zuletzt == null || !zuletzt.has("rundenHeute") ? ""
                : "heute " + Anzeige.anzahl(zuletzt.optLong("rundenHeute"), "Runde", "Runden"));
        for (int i = 0; i < Z.length; i++) {
            boolean zeige = !nichts && i < n;
            v.setViewVisibility(Z[i], zeige ? View.VISIBLE : View.GONE);
            if (!zeige) continue;
            JSONObject p = spieler.optJSONObject(i);
            if (p == null) continue;
            v.setTextViewText(Z_NAME[i], p.optString("name", "?"));
            StringBuilder info = new StringBuilder(p.optString("spiel", ""));
            if (p.has("punkte") && !p.isNull("punkte")) {
                info.append(" · ").append(Anzeige.punkte(p.optDouble("punkte", 0)));
                String einheit = p.optString("einheit", "");
                if (!einheit.isEmpty()) info.append(' ').append(einheit);
            }
            String wo = p.optString("wo", "");
            if (!wo.isEmpty()) info.append(" · ").append(wo);
            v.setTextViewText(Z_INFO[i], info.toString());
            long zeit = p.optLong("zeitMs", 0);
            v.setTextViewText(Z_ZEIT[i], zeit > 0 ? Anzeige.zeit(zeit, jetzt) : "");
        }
    }

    private static void zeigeDatenbank(Context c, RemoteViews v, JSONObject db) {
        v.setViewVisibility(R.id.db_teil, View.VISIBLE);
        v.setOnClickPendingIntent(R.id.db_teil, oeffne(c, 4, Konto.ADMIN));
        JSONObject heute = db == null ? null : db.optJSONObject("heute");
        boolean nichts = leer(v, R.id.db_leer, db, heute == null ? "Noch keine Zahlen für heute." : null);
        v.setViewVisibility(R.id.db_zahlen, nichts ? View.GONE : View.VISIBLE);
        long ab = db == null ? 0 : db.optLong("abMs", 0);
        // Der Tag des Kontingents beginnt um Mitternacht in Kalifornien – bei uns um 9 Uhr.
        v.setTextViewText(R.id.db_seit, ab > 0 && !nichts ? "seit " + Anzeige.uhrzeit(ab) : "");
        if (nichts) return;
        long lesen = heute.optLong("lesen", 0);
        JSONObject kontingent = db.optJSONObject("kontingent");
        long grenze = kontingent == null ? 0 : kontingent.optLong("lesen", 0);
        v.setTextViewText(R.id.db_lesen, Anzeige.zahl(lesen) + " gelesen");
        v.setViewVisibility(R.id.db_balken, grenze > 0 ? View.VISIBLE : View.GONE);
        if (grenze > 0) {
            long promille = Math.min(1000, lesen * 1000 / grenze);
            v.setProgressBar(R.id.db_balken, 1000, (int) promille, false);
            v.setTextViewText(R.id.db_prozent, Math.round(promille / 10.0) + " %");
            v.setTextColor(R.id.db_prozent, c.getColor(promille >= 850 ? R.color.koralle : promille >= 600 ? R.color.gold : R.color.gruen));
        } else {
            v.setTextViewText(R.id.db_prozent, "");
        }
        StringBuilder mehr = new StringBuilder();
        if (grenze > 0) mehr.append("von ").append(Anzeige.zahl(grenze));
        if (heute.has("schreiben")) {
            if (mehr.length() > 0) mehr.append(" · ");
            mehr.append(Anzeige.zahl(heute.optLong("schreiben"))).append(" geschrieben");
        }
        JSONObject gestern = db.optJSONObject("gestern");
        if (gestern != null) {
            if (mehr.length() > 0) mehr.append(" · ");
            mehr.append("gestern ").append(Anzeige.zahl(gestern.optLong("lesen")));
        }
        v.setTextViewText(R.id.db_mehr, mehr.toString());
    }

    private static void zeigeWochencup(Context c, RemoteViews v, JSONObject cup, long jetzt) {
        v.setViewVisibility(R.id.cup_teil, View.VISIBLE);
        String kennung = cup == null ? "" : cup.optString("id", "");
        v.setOnClickPendingIntent(R.id.cup_teil, oeffne(c, 5, kennung.isEmpty() ? Konto.ADMIN : Konto.SEITE + "/turnier?t=" + Uri.encode(kennung)));
        String kurz = cup == null ? "" : cup.optString("kurz", "");
        v.setTextViewText(R.id.cup_titel, kurz.isEmpty() ? "Wochencup" : "Wochencup " + kurz);
        JSONArray spitze = cup == null ? null : cup.optJSONArray("spitze");
        int n = spitze == null ? 0 : spitze.length();
        boolean fehlt = cup != null && cup.optBoolean("fehlt", false);
        boolean nichts = leer(v, R.id.cup_leer, cup, fehlt ? "Diese Woche gibt es keinen Wochencup." : n == 0 ? "Noch hat niemand gespielt." : null);
        StringBuilder info = new StringBuilder();
        if (cup != null && cup.has("personen") && !fehlt) info.append(Anzeige.anzahl(cup.optLong("personen"), "Person", "Personen"));
        String noch = cup == null || fehlt ? "" : Anzeige.noch(cup.optLong("endeMs", 0), jetzt);
        if (!noch.isEmpty()) info.append(info.length() > 0 ? " · " : "").append(noch);
        v.setTextViewText(R.id.cup_info, info.toString());
        String wertung = cup == null ? "" : cup.optString("wertung", "");
        for (int i = 0; i < C.length; i++) {
            boolean zeige = !nichts && i < n;
            v.setViewVisibility(C[i], zeige ? View.VISIBLE : View.GONE);
            if (!zeige) continue;
            JSONObject p = spitze.optJSONObject(i);
            if (p == null) continue;
            v.setTextViewText(C_PLATZ[i], p.optInt("platz", i + 1) + ".");
            v.setTextViewText(C_NAME[i], p.optString("name", "?"));
            String wert = p.optString("wert", "");
            v.setTextViewText(C_WERT[i], "prozent".equals(wertung) ? wert + " %" : "platz".equals(wertung) ? "Ø " + wert : wert);
        }
    }

    private static void farbig(SpannableStringBuilder t, String text, int farbe) {
        int a = t.length();
        t.append(text);
        t.setSpan(new ForegroundColorSpan(farbe), a, t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
    }

    private static PendingIntent laden(Context c) {
        Intent i = new Intent(c, AktivitaetWidget.class).setAction(AKTION_LADEN);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Die App selbst: anmelden, abmelden. */
    private static PendingIntent app(Context c) {
        Intent i = new Intent(c, StartActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 9, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Eine Seite im Browser. Jede Stelle hat ihren eigenen Code, sonst öffnen alle dieselbe. */
    private static PendingIntent oeffne(Context c, int nr, String adresse) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(adresse)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, nr, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static SharedPreferences speicher(Context c) {
        return c.getSharedPreferences(SPEICHER, Context.MODE_PRIVATE);
    }
}
