package app.alae.games.admin;

import java.util.Calendar;
import java.util.Locale;

/** Zahlen und Zeiten, wie der Adminbereich sie schreibt (admin.js, zahlText). */
final class Anzeige {
    private Anzeige() { }

    /** 27’461 – das Schweizer Tausenderzeichen. */
    static String zahl(long n) {
        String s = Long.toString(Math.abs(n));
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (i > 0 && (s.length() - i) % 3 == 0) b.append('’');
            b.append(s.charAt(i));
        }
        return (n < 0 ? "-" : "") + b;
    }

    /** Punkte: ganz mit Tausenderzeichen, sonst mit Komma (wie die Bestenliste). */
    static String punkte(double p) {
        if (Double.isNaN(p) || Double.isInfinite(p)) return "";
        if (p == Math.rint(p) && Math.abs(p) < 1e15) return zahl((long) p);
        String s = String.format(Locale.ROOT, "%.2f", p).replaceAll("0+$", "").replaceAll("\\.$", "");
        int punkt = s.indexOf('.');
        long ganz = (long) Math.abs(p);
        return (p < 0 ? "-" : "") + zahl(ganz) + (punkt < 0 ? "" : "," + s.substring(punkt + 1));
    }

    /** «1 Runde», «42 Runden». */
    static String anzahl(long n, String eins, String mehr) {
        return zahl(n) + " " + (n == 1 ? eins : mehr);
    }

    static String uhrzeit(long ms) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(ms);
        return String.format(Locale.ROOT, "%02d:%02d", k.get(Calendar.HOUR_OF_DAY), k.get(Calendar.MINUTE));
    }

    /** «14:05» heute, «gestern 22:10», sonst «12.12. 22:10». */
    static String zeit(long ms, long jetzt) {
        long tage = tagNr(jetzt) - tagNr(ms);
        if (tage == 0) return uhrzeit(ms);
        if (tage == 1) return "gestern " + uhrzeit(ms);
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(ms);
        return k.get(Calendar.DAY_OF_MONTH) + "." + (k.get(Calendar.MONTH) + 1) + ". " + uhrzeit(ms);
    }

    /** Wie lange der Wochencup noch läuft. */
    static String noch(long endeMs, long jetzt) {
        long rest = endeMs - jetzt;
        if (endeMs <= 0) return "";
        if (rest <= 0) return "vorbei";
        long stunden = rest / 3_600_000;
        if (stunden >= 48) return "noch " + (stunden / 24) + " Tage";
        if (stunden >= 24) return "noch 1 Tag";
        if (stunden >= 1) return "noch " + stunden + " Std.";
        return "noch " + Math.max(1, rest / 60_000) + " Min.";
    }

    /** Der Kalendertag in der Zeitzone des Telefons, als fortlaufende Zahl. */
    private static long tagNr(long ms) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(ms);
        return k.get(Calendar.YEAR) * 400L + k.get(Calendar.DAY_OF_YEAR);
    }
}
