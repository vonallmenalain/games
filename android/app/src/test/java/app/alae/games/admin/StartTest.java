package app.alae.games.admin;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import java.util.concurrent.Executor;

/**
 * Die App: anmelden, die Übergabe aus dem Adminbereich, abmelden. Der Link
 * ist genau der, den admin.js baut («Widget verbinden»).
 */
@RunWith(RobolectricTestRunner.class)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
public class StartTest {
    /** Wie admin.js ihn baut (widgetLink); scripts/pruefen.mjs hält beide gleich. */
    static String link(String token) {
        return "intent://verbinden#Intent;scheme=alaegamesadmin;package=app.alae.games.admin;S.token=" + token
                + ";S.browser_fallback_url=https%3A%2F%2Fgames.alae.app%2Fadmin%3Fwidget%3Dfehlt;end";
    }

    private Application app;
    private NachgemachtesNetz netz;
    private Netz vorherNetz;
    private Executor vorherArbeit;

    @Before
    public void vorbereiten() throws Exception {
        app = RuntimeEnvironment.getApplication();
        vorherNetz = Konto.netz;
        vorherArbeit = AktivitaetWidget.arbeit;
        netz = new NachgemachtesNetz().antworte(Konto.ZUSAMMENZUG, 200, WidgetTest.zusammenzug().toString());
        Konto.netz = netz;
        AktivitaetWidget.arbeit = Runnable::run;
    }

    @After
    public void aufraeumen() {
        Konto.netz = vorherNetz;
        AktivitaetWidget.arbeit = vorherArbeit;
    }

    private String zustand(StartActivity a) {
        return ((TextView) a.findViewById(R.id.zustand)).getText().toString();
    }

    @Test
    public void ohneAnmeldungGehtEsZumAdminbereich() {
        StartActivity a = Robolectric.buildActivity(StartActivity.class).setup().get();
        assertTrue(zustand(a), zustand(a).startsWith("Noch nicht angemeldet."));
        assertEquals("Im Adminbereich anmelden", ((Button) a.findViewById(R.id.anmelden)).getText().toString());
        assertEquals(View.GONE, a.findViewById(R.id.abmelden).getVisibility());
        assertEquals(View.GONE, a.findViewById(R.id.laden).getVisibility());
        assertTrue(a.findViewById(R.id.anmelden).performClick());
        Intent i = shadowOf(app).getNextStartedActivity();
        assertEquals(Intent.ACTION_VIEW, i.getAction());
        assertEquals("https://games.alae.app/admin?widget=verbinden", i.getDataString());
        assertTrue(netz.fragen.isEmpty());
    }

    @Test
    public void derLinkAusDemAdminbereichVerbindet() throws Exception {
        String token = "AMf-vBx_erneuerung-aus-dem-browser.0123456789";
        Intent link = Intent.parseUri(link(token), Intent.URI_INTENT_SCHEME);
        // Nur diese App bekommt ihn
        assertEquals("app.alae.games.admin", link.getPackage());
        ResolveInfo wer = app.getPackageManager().resolveActivity(link, 0);
        assertNotNull("Kein Ziel für den Link – stimmt der intent-filter im Manifest?", wer);
        assertEquals(VerbindenActivity.class.getName(), wer.activityInfo.name);
        assertEquals(token, link.getStringExtra(VerbindenActivity.EXTRA_TOKEN));

        link.setClassName(app, wer.activityInfo.name);
        Robolectric.buildActivity(VerbindenActivity.class, link).setup();
        assertTrue(Konto.verbunden(app));
        // gleich geladen, mit diesem Token
        assertEquals("grant_type=refresh_token&refresh_token=" + token, netz.an(Konto.TOKEN).get(0).koerper);
        assertEquals(1, netz.an(Konto.ZUSAMMENZUG).size());
        // und zurück in die App
        Intent weiter = shadowOf(app).getNextStartedActivity();
        assertEquals(StartActivity.class.getName(), weiter.getComponent().getClassName());

        StartActivity a = Robolectric.buildActivity(StartActivity.class).setup().get();
        assertEquals("✓ Das Widget ist angemeldet – als admin@example.com.", zustand(a));
        assertEquals("Neu anmelden", ((Button) a.findViewById(R.id.anmelden)).getText().toString());
        assertEquals(View.VISIBLE, a.findViewById(R.id.abmelden).getVisibility());
    }

    @Test
    public void ohneTokenVerbindetNichts() {
        Intent leer = new Intent(app, VerbindenActivity.class);
        Robolectric.buildActivity(VerbindenActivity.class, leer).setup();
        assertFalse(Konto.verbunden(app));
        Intent falsch = new Intent(app, VerbindenActivity.class).putExtra(VerbindenActivity.EXTRA_TOKEN, "<script>");
        Robolectric.buildActivity(VerbindenActivity.class, falsch).setup();
        assertFalse(Konto.verbunden(app));
        assertTrue(netz.fragen.isEmpty());
    }

    @Test
    public void abmeldenLeertDasWidget() {
        Konto.verbinde(app, "AMf-vBx_erneuerung-aus-dem-browser.0123456789");
        int id = shadowOf(AppWidgetManager.getInstance(app)).createWidget(AktivitaetWidget.class, R.layout.widget_aktivitaet);
        StartActivity a = Robolectric.buildActivity(StartActivity.class).setup().get();
        // ein Widget liegt schon: kein Knopf, um eines hinzulegen
        assertEquals(View.GONE, a.findViewById(R.id.widget).getVisibility());
        assertTrue(a.findViewById(R.id.abmelden).performClick());
        assertFalse(Konto.verbunden(app));
        assertTrue(zustand(a), zustand(a).startsWith("Noch nicht angemeldet."));
        View w = shadowOf(AppWidgetManager.getInstance(app)).getViewFor(id);
        assertEquals("Nicht angemeldet", ((TextView) w.findViewById(R.id.stand)).getText().toString());
    }
}
