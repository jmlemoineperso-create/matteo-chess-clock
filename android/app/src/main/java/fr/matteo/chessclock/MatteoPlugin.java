package fr.matteo.chessclock;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Ce que la page web ne peut pas faire seule sur Android. */
@CapacitorPlugin(name = "Matteo")
public class MatteoPlugin extends Plugin {

    private boolean immersive = false;

    @PluginMethod
    public void ready(PluginCall call) {
        ((MainActivity) getActivity()).pageReady = true;
        call.resolve();
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    @PluginMethod
    public void toggleImmersive(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            immersive = !immersive;
            applyImmersive();
            call.resolve(new JSObject().put("on", immersive));
        });
    }

    private void applyImmersive() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(
            getActivity().getWindow(),
            getActivity().getWindow().getDecorView()
        );
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if (immersive) c.hide(WindowInsetsCompat.Type.systemBars());
        else c.show(WindowInsetsCompat.Type.systemBars());
    }

    /** Android peut réafficher les barres quand on revient dans l'application. */
    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (immersive) applyImmersive();
    }

    /** L'utilisateur choisit le dossier : aucune autorisation d'accès aux fichiers n'est nécessaire. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "text/plain"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "matteo.txt"));
        startActivityForResult(call, intent, "fileChosen");
    }

    @ActivityCallback
    private void fileChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            out.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8));
            call.resolve(new JSObject().put("saved", true));
        } catch (Exception e) {
            call.reject("Enregistrement impossible", e);
        }
    }

    @PluginMethod
    public void leave(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getActivity().moveTaskToBack(true);
            call.resolve();
        });
    }
}
