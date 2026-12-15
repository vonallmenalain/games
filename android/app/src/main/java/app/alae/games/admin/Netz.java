package app.alae.games.admin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** Eine Frage ins Netz. In den Tests steht hier ein nachgemachtes Netz. */
interface Netz {
    final class Antwort {
        final int status;
        final String text;

        Antwort(int status, String text) {
            this.status = status;
            this.text = text == null ? "" : text;
        }
    }

    Antwort sende(String methode, String adresse, Map<String, String> kopf, String koerper) throws IOException;

    /** Das echte Netz: HttpURLConnection, mit Fristen – ein Widget darf nicht hängen. */
    Netz ECHT = (methode, adresse, kopf, koerper) -> {
        HttpURLConnection v = (HttpURLConnection) new URL(adresse).openConnection();
        try {
            v.setRequestMethod(methode);
            v.setConnectTimeout(10_000);
            v.setReadTimeout(20_000);
            v.setUseCaches(false);
            for (Map.Entry<String, String> e : kopf.entrySet()) v.setRequestProperty(e.getKey(), e.getValue());
            if (koerper != null) {
                v.setDoOutput(true);
                try (OutputStream aus = v.getOutputStream()) {
                    aus.write(koerper.getBytes(StandardCharsets.UTF_8));
                }
            }
            int status = v.getResponseCode();
            InputStream ein = status >= 400 ? v.getErrorStream() : v.getInputStream();
            if (ein == null) return new Antwort(status, "");
            try (InputStream e = ein) {
                ByteArrayOutputStream puffer = new ByteArrayOutputStream();
                byte[] stueck = new byte[8192];
                for (int n; (n = e.read(stueck)) > 0; ) {
                    puffer.write(stueck, 0, n);
                    if (puffer.size() > 1_000_000) throw new IOException("Antwort zu gross");
                }
                return new Antwort(status, puffer.toString("UTF-8"));
            }
        } finally {
            v.disconnect();
        }
    };
}
