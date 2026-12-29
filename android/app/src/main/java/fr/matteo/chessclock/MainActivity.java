package fr.matteo.chessclock;

import android.os.Bundle;
import android.os.SystemClock;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Au-delà, l'écran de lancement s'efface même si la page n'a pas répondu. */
    private static final long SPLASH_MAX_MS = 4000;

    volatile boolean pageReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        long start = SystemClock.elapsedRealtime();
        splash.setKeepOnScreenCondition(() -> !pageReady && SystemClock.elapsedRealtime() - start < SPLASH_MAX_MS);
        registerPlugin(MatteoPlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() == null) return;

        // La mise en page a ses propres réglages de taille : l'agrandissement du système couperait les chiffres.
        getBridge().getWebView().getSettings().setTextZoom(100);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // Tant que la page n'écoute pas, Retour quitte l'application comme d'habitude.
                if (pageReady) getBridge().triggerWindowJSEvent("matteoBack");
                else moveTaskToBack(true);
            }
        });
    }
}
