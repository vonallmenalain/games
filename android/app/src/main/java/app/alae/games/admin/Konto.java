package app.alae.games.admin;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * Die Anmeldung des Widgets – die des Admins aus dem Adminbereich.
 *
 * «Widget verbinden» im Adminbereich (admin.js) gibt der App das
 * Refresh-Token von Firebase (VerbindenActivity). Damit holt sie sich bei
 * Google ein ID-Token, wann immer das alte abläuft (eine Stunde), und fragt
 * mit ihm /api/widget (netlify/functions/widget/widget.mjs). Ein Passwort
 * sieht die App nie, und das Token verlässt das Telefon nur zu Google und zu
 * games.alae.app (kein Backup, android:allowBackup="false").
 */
// commit statt apply: Es läuft ohnehin im Hintergrund, und gleich danach
// wird gelesen und gezeichnet.
@SuppressLint("ApplySharedPref")
final class Konto {
    /** Der Web-API-Schlüssel aus cloud.js – kein Geheimnis, er steht in jeder Seite (scripts/pruefen.mjs hält sie gleich). */
    static final String SCHLUESSEL = "AIzaSyDtuKd2P0JL_We6JBmj25vHN1hEHR-Xx84";
    static final String SEITE = "https://games.alae.app";
    static final String ADMIN = SEITE + "/admin";
    static final String ANMELDEN = SEITE + "/admin?widget=verbinden";
    static final String ZUSAMMENZUG = SEITE + "/api/widget";
    static final String TOKEN = "https://securetoken.googleapis.com/v1/token?key=" + SCHLUESSEL;
    private static final String SPEICHER = "konto";
    /** So lange vor dem Ablauf holt die App lieber schon ein neues ID-Token. */
    private static final long VORLAUF_MS = 5 * 60 * 1000;

    static Netz netz = Netz.ECHT;
    static LongSupplier uhr = System::currentTimeMillis;

    private Konto() { }

    /** Was schiefging – das Widget sagt es je nach Art anders. */
    static final class Fehler extends Exception {
        static final int NETZ = 0;
        static final int ABGEMELDET = 1;
        static final int KEIN_ADMIN = 2;
        final int art;

        Fehler(int art, String text) {
            super(text);
            this.art = art;
        }
    }

    static boolean verbunden(Context c) {
        return speicher(c).getString("erneuerung", null) != null;
    }

    /** Mit welcher Adresse (aus dem letzten ID-Token) – nur zum Anzeigen. */
    static String adresse(Context c) {
        return speicher(c).getString("adresse", null);
    }

    /** Ein Refresh-Token von Firebase: ein langes Wort ohne Leerzeichen. */
    static boolean gueltig(String token) {
        return token != null && token.trim().matches("[A-Za-z0-9_\\-.:]{20,4096}");
    }

    /** Die Anmeldung aus dem Adminbereich übernehmen (ersetzt eine frühere). */
    static boolean verbinde(Context c, String token) {
        if (!gueltig(token)) return false;
        speicher(c).edit().clear().putString("erneuerung", token.trim()).commit();
        return true;
    }

    static void abmelden(Context c) {
        speicher(c).edit().clear().commit();
    }

    /** Ein ID-Token, das noch mindestens fünf Minuten gilt – mit neu=true auf jeden Fall ein frisches. */
    static String idToken(Context c, boolean neu) throws Fehler {
        SharedPreferences s = speicher(c);
        String erneuerung = s.getString("erneuerung", null);
        if (erneuerung == null) throw new Fehler(Fehler.ABGEMELDET, "Nicht angemeldet.");
        String id = s.getString("id", null);
        long jetzt = uhr.getAsLong();
        if (!neu && id != null && s.getLong("bis", 0) - VORLAUF_MS > jetzt) return id;

        Map<String, String> kopf = new LinkedHashMap<>();
        kopf.put("Content-Type", "application/x-www-form-urlencoded");
        // Falls der Schlüssel einmal auf die Website beschränkt wird
        kopf.put("Referer", SEITE + "/");
        Netz.Antwort a;
        try {
            a = netz.sende("POST", TOKEN, kopf, "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(erneuerung, "UTF-8"));
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        } catch (IOException e) {
            throw new Fehler(Fehler.NETZ, "Keine Verbindung.");
        }
        JSONObject j = json(a.text);
        String neuesId = j == null ? "" : j.optString("id_token", "");
        if (a.status == 200 && !neuesId.isEmpty()) {
            long sekunden = 3600;
            try {
                sekunden = Long.parseLong(j.optString("expires_in", "3600"));
            } catch (NumberFormatException ignored) { }
            SharedPreferences.Editor e = s.edit().putString("id", neuesId).putLong("bis", jetzt + sekunden * 1000);
            String neueErneuerung = j.optString("refresh_token", "");
            if (gueltig(neueErneuerung)) e.putString("erneuerung", neueErneuerung);
            String adresse = adresseIn(neuesId);
            if (adresse != null) e.putString("adresse", adresse);
            e.commit();
            return neuesId;
        }
        JSONObject fehler = j == null ? null : j.optJSONObject("error");
        String meldung = fehler == null ? "" : fehler.optString("message", "");
        // Das Refresh-Token gilt nicht mehr (Passwort geändert, Konto gesperrt,
        // überall abgemeldet): Es hilft nur, sich neu anzumelden.
        if (meldung.matches("TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_DISABLED|USER_NOT_FOUND|MISSING_REFRESH_TOKEN|INVALID_GRANT_TYPE.*")) {
            abmelden(c);
            throw new Fehler(Fehler.ABGEMELDET, "Die Anmeldung gilt nicht mehr.");
        }
        throw new Fehler(Fehler.NETZ, "Google antwortet nicht (" + a.status + (meldung.isEmpty() ? "" : ", " + meldung) + ").");
    }

    /** Der Zusammenzug aus /api/widget. Läuft das ID-Token gerade ab, einmal mit einem frischen. */
    static JSONObject zusammenzug(Context c) throws Fehler {
        for (int versuch = 0; ; versuch++) {
            Map<String, String> kopf = new LinkedHashMap<>();
            kopf.put("Authorization", "Bearer " + idToken(c, versuch > 0));
            kopf.put("Accept", "application/json");
            Netz.Antwort a;
            try {
                a = netz.sende("GET", ZUSAMMENZUG, kopf, null);
            } catch (IOException e) {
                throw new Fehler(Fehler.NETZ, "Keine Verbindung.");
            }
            if (a.status == 200) {
                JSONObject j = json(a.text);
                if (j == null) throw new Fehler(Fehler.NETZ, "Unlesbare Antwort.");
                return j;
            }
            if (a.status == 401 && versuch == 0) continue;
            if (a.status == 401) throw new Fehler(Fehler.ABGEMELDET, "Die Anmeldung gilt nicht mehr.");
            if (a.status == 403) throw new Fehler(Fehler.KEIN_ADMIN, "Diese Anmeldung ist nicht die des Admins.");
            throw new Fehler(Fehler.NETZ, "games.alae.app antwortet nicht (" + a.status + ").");
        }
    }

    /** Die E-Mail-Adresse im ID-Token (dem mittleren Teil, JSON). */
    static String adresseIn(String idToken) {
        String[] teile = idToken.split("\\.");
        if (teile.length != 3) return null;
        try {
            JSONObject inhalt = new JSONObject(new String(Base64.decode(teile[1], Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP), StandardCharsets.UTF_8));
            String adresse = inhalt.optString("email", "");
            return adresse.isEmpty() ? null : adresse;
        } catch (IllegalArgumentException | JSONException e) {
            return null;
        }
    }

    static JSONObject json(String text) {
        if (text == null || text.isEmpty()) return null;
        try {
            return new JSONObject(text);
        } catch (JSONException e) {
            return null;
        }
    }

    private static SharedPreferences speicher(Context c) {
        return c.getSharedPreferences(SPEICHER, Context.MODE_PRIVATE);
    }
}
