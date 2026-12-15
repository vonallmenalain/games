package app.alae.games.admin;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Nimmt die Anmeldung aus dem Adminbereich entgegen: «Widget verbinden»
 * (admin.js) öffnet
 *
 *   intent://verbinden#Intent;scheme=alaegamesadmin;package=app.alae.games.admin;S.token=…;end
 *
 * Das Paket steht im Link – Chrome gibt das Token nur dieser App. Schickt
 * jemand anderes ein Token, ist es höchstens eines, das nicht der Admin ist:
 * Dann sagt das Widget das (403), es zeigt nichts.
 */
public class VerbindenActivity extends Activity {
    static final String EXTRA_TOKEN = "token";

    @Override
    protected void onCreate(Bundle zustand) {
        super.onCreate(zustand);
        Intent i = getIntent();
        String token = i == null ? null : i.getStringExtra(EXTRA_TOKEN);
        if (Konto.verbinde(this, token)) {
            Toast.makeText(this, "Widget verbunden – es lädt die Aktivität.", Toast.LENGTH_SHORT).show();
            AktivitaetWidget.ladeBald(this);
        } else {
            Toast.makeText(this, "Keine Anmeldung erhalten – bitte im Adminbereich nochmals «Widget verbinden» tippen.", Toast.LENGTH_LONG).show();
        }
        startActivity(new Intent(this, StartActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
        finish();
    }
}
