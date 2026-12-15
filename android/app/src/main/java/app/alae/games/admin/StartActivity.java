package app.alae.games.admin;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Die App selbst: Ist das Widget angemeldet? Anmelden geht im Adminbereich
 * (im Browser) – dort gibt «Widget verbinden» die Anmeldung an
 * VerbindenActivity weiter.
 */
public class StartActivity extends Activity {
    @Override
    protected void onCreate(Bundle zustand) {
        super.onCreate(zustand);
        setContentView(R.layout.start);
        findViewById(R.id.anmelden).setOnClickListener(k -> oeffne(this, Konto.ANMELDEN));
        findViewById(R.id.laden).setOnClickListener(k -> {
            AktivitaetWidget.ladeBald(this);
            Toast.makeText(this, "Das Widget fragt nach.", Toast.LENGTH_SHORT).show();
        });
        findViewById(R.id.widget).setOnClickListener(k -> aufStartbildschirm());
        findViewById(R.id.abmelden).setOnClickListener(k -> {
            Konto.abmelden(this);
            AktivitaetWidget.ladeBald(this);
            zeige();
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        zeige();
    }

    void zeige() {
        boolean verbunden = Konto.verbunden(this);
        String adresse = Konto.adresse(this);
        ((TextView) findViewById(R.id.zustand)).setText(verbunden
                ? "✓ Das Widget ist angemeldet" + (adresse == null ? "." : " – als " + adresse + ".")
                : "Noch nicht angemeldet. Tippe auf «Im Adminbereich anmelden», melde dich dort an und tippe auf «Widget verbinden».");
        ((Button) findViewById(R.id.anmelden)).setText(verbunden ? R.string.neu_anmelden : R.string.anmelden);
        findViewById(R.id.laden).setVisibility(verbunden ? View.VISIBLE : View.GONE);
        findViewById(R.id.abmelden).setVisibility(verbunden ? View.VISIBLE : View.GONE);
        findViewById(R.id.widget).setVisibility(hatWidget() ? View.GONE : View.VISIBLE);
    }

    private boolean hatWidget() {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        return m.getAppWidgetIds(new ComponentName(this, AktivitaetWidget.class)).length > 0;
    }

    /** Android 8+ legt das Widget auf Wunsch selbst hin; sonst sagen, wie. */
    private void aufStartbildschirm() {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (!m.isRequestPinAppWidgetSupported() || !m.requestPinAppWidget(new ComponentName(this, AktivitaetWidget.class), null, null)) {
            Toast.makeText(this, "Startbildschirm lange drücken → Widgets → Games Admin → «Aktivität».", Toast.LENGTH_LONG).show();
        }
    }

    static void oeffne(Context c, String adresse) {
        try {
            c.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(adresse)));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(c, "Kein Browser für " + adresse, Toast.LENGTH_LONG).show();
        }
    }
}
