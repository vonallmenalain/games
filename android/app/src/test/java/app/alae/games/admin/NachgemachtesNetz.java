package app.alae.games.admin;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Google und games.alae.app, nachgemacht: Was gefragt wird, steht in fragen. */
class NachgemachtesNetz implements Netz {
    static final class Frage {
        final String methode, adresse, koerper;
        final Map<String, String> kopf;

        Frage(String methode, String adresse, Map<String, String> kopf, String koerper) {
            this.methode = methode;
            this.adresse = adresse;
            this.kopf = new LinkedHashMap<>(kopf);
            this.koerper = koerper;
        }
    }

    final List<Frage> fragen = new ArrayList<>();
    /** Antworten je Adresse, der Reihe nach; die letzte bleibt. null = kein Netz. */
    final Map<String, List<Antwort>> antworten = new LinkedHashMap<>();
    int idNr = 0;

    NachgemachtesNetz() {
        // Google gibt zum Refresh-Token je ein neues ID-Token.
        antworte(Konto.TOKEN, (Antwort) null);
    }

    NachgemachtesNetz antworte(String adresse, Antwort... a) {
        List<Antwort> liste = new ArrayList<>();
        for (Antwort x : a) liste.add(x);
        antworten.put(adresse, liste);
        return this;
    }

    NachgemachtesNetz antworte(String adresse, int status, String text) {
        return antworte(adresse, new Antwort(status, text));
    }

    List<Frage> an(String adresse) {
        List<Frage> l = new ArrayList<>();
        for (Frage f : fragen) if (f.adresse.equals(adresse)) l.add(f);
        return l;
    }

    @Override
    public Antwort sende(String methode, String adresse, Map<String, String> kopf, String koerper) throws IOException {
        fragen.add(new Frage(methode, adresse, kopf, koerper));
        List<Antwort> liste = antworten.get(adresse);
        if (adresse.equals(Konto.TOKEN) && (liste == null || liste.isEmpty() || liste.get(0) == null)) {
            idNr++;
            return new Antwort(200, "{\"id_token\":\"" + idToken(idNr) + "\",\"refresh_token\":\"erneuerung-von-google-0123456789\",\"expires_in\":\"3600\"}");
        }
        if (liste == null || liste.isEmpty()) throw new IOException("kein Netz");
        Antwort a = liste.size() > 1 ? liste.remove(0) : liste.get(0);
        if (a == null) throw new IOException("kein Netz");
        return a;
    }

    /** Ein ID-Token, wie Google es schickt: Kopf.Inhalt.Unterschrift (nur der Inhalt zählt hier). */
    static String idToken(int nr) {
        String inhalt = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString(("{\"email\":\"admin@example.com\",\"nr\":" + nr + "}").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        return "eyJhbGciOiJSUzI1NiJ9." + inhalt + ".unterschrift" + nr;
    }
}
