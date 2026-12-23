package app.ideario.workspace;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.app.NotificationManagerCompat;

import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

// Ideario App como app propia: muestra el espacio del equipo en su propia ventana (sin Chrome),
// inicia sesión con Google y recibe los avisos del equipo como notificaciones de la app.
public class MainActivity extends Activity {
    private static final int FILES = 10;
    private static final int NOTIFICATIONS = 11;
    private static final int BACKGROUND = Color.rgb(11, 12, 16);
    private final Uri server = Uri.parse(BuildConfig.SERVER_URL);
    private WebView web;
    private ValueCallback<Uri[]> pendingFiles;

    @Override
    protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BACKGROUND);
        web = new WebView(this);
        web.setBackgroundColor(BACKGROUND);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        // Android 15 dibuja la app bajo las barras del sistema: se deja el espacio de la barra de estado y de navegación.
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                top = bars.top; bottom = bars.bottom; left = bars.left; right = bars.right;
            } else {
                top = insets.getSystemWindowInsetTop(); bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft(); right = insets.getSystemWindowInsetRight();
            }
            view.setPadding(left, top, right, bottom);
            // El espacio ya quedó reservado aquí: la página no debe sumarlo otra vez.
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
        });
        setContentView(root);
        getWindow().setStatusBarColor(BACKGROUND);
        getWindow().setNavigationBarColor(BACKGROUND);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportMultipleWindows(false);
        settings.setAllowFileAccess(false);
        settings.setUserAgentString(settings.getUserAgentString() + " IdearioApp/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.addJavascriptInterface(new Bridge(), "IdearioAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, agent, disposition, mime, length) -> download(url, disposition, mime));

        if (savedState != null) web.restoreState(savedState);
        if (!handle(getIntent()) && savedState == null) web.loadUrl(BuildConfig.SERVER_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
    }

    // Abre lo que llega de fuera: el regreso del inicio de sesión o el enlace de una notificación.
    private boolean handle(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null) return false;
        if ("ideario".equals(data.getScheme()) && "login".equals(data.getHost())) {
            String code = data.getQueryParameter("code");
            if (code == null || !code.matches("[A-Za-z0-9_-]{20,80}")) return false;
            web.loadUrl(BuildConfig.SERVER_URL + "/auth/app?code=" + code);
            return true;
        }
        if (sameServer(data)) {
            web.loadUrl(data.toString());
            return true;
        }
        return false;
    }

    private boolean sameServer(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && server.getHost() != null && server.getHost().equalsIgnoreCase(uri.getHost());
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    // El inicio de sesión con Google se hace en el navegador (Google no permite hacerlo dentro de una app)
    // y vuelve solo a Ideario App con un código de un solo uso.
    private void googleLogin() {
        CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder().setToolbarColor(BACKGROUND).build();
        Uri login = Uri.parse(BuildConfig.SERVER_URL + "/auth/google?app=1");
        try {
            new CustomTabsIntent.Builder().setDefaultColorSchemeParams(colors).setShowTitle(false).build().launchUrl(this, login);
        } catch (ActivityNotFoundException noTabs) {
            external(login);
        }
    }

    private void external(Uri uri) {
        // «intent://…;package=…» abre el link en un navegador concreto (Chrome, Edge, Firefox…).
        if ("intent".equals(uri.getScheme())) {
            Intent target;
            try {
                target = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
            } catch (java.net.URISyntaxException bad) {
                return;
            }
            target.addCategory(Intent.CATEGORY_BROWSABLE).setComponent(null).setSelector(null);
            try {
                startActivity(target);
            } catch (ActivityNotFoundException none) {
                Toast.makeText(this, "Ese navegador no está instalado.", Toast.LENGTH_LONG).show();
            }
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException none) {
            Toast.makeText(this, "No hay una app para abrir este enlace.", Toast.LENGTH_LONG).show();
        }
    }

    // Lista de Android con todos los navegadores instalados, aunque haya uno predeterminado.
    private void chooseBrowser(String url) {
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme)) return;
        Intent view = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(Intent.createChooser(view, "Abrir con…"));
        } catch (ActivityNotFoundException none) {
            Toast.makeText(this, "No hay un navegador para abrir este enlace.", Toast.LENGTH_LONG).show();
        }
    }

    private void download(String url, String disposition, String mime) {
        Uri uri = Uri.parse(url);
        if (!sameServer(uri)) { external(uri); return; }
        try {
            String name = URLUtil.guessFileName(url, disposition, mime);
            DownloadManager.Request request = new DownloadManager.Request(uri)
                .setMimeType(mime)
                .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url))
                .setTitle(name)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            getSystemService(DownloadManager.class).enqueue(request);
            Toast.makeText(this, "Descargando " + name, Toast.LENGTH_SHORT).show();
        } catch (RuntimeException failed) {
            external(uri);
        }
    }

    private void showOffline() {
        String html = "<!doctype html><html lang=es><meta name=viewport content='width=device-width,initial-scale=1'>"
            + "<body style='margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c10;color:#f2f3f7;font:16px system-ui;text-align:center'>"
            + "<main style='padding:28px'><h1 style='font-size:22px'>Sin conexión</h1>"
            + "<p style='color:#b4b9c6'>Ideario App necesita internet para sincronizar el trabajo del equipo.</p>"
            + "<button onclick='IdearioAndroid.retry()' style='margin-top:12px;padding:12px 22px;border:0;border-radius:12px;background:#ffc800;font:600 15px system-ui'>Volver a intentar</button>"
            + "</main></body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (sameServer(uri)) {
                if (uri.getPath() != null && uri.getPath().startsWith("/auth/google")) { googleLogin(); return true; }
                return false;
            }
            if ("accounts.google.com".equals(uri.getHost())) { googleLogin(); return true; }
            external(uri);
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) showOffline();
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (pendingFiles != null) pendingFiles.onReceiveValue(null);
            pendingFiles = callback;
            try {
                startActivityForResult(params.createIntent(), FILES);
            } catch (ActivityNotFoundException none) {
                pendingFiles = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == FILES && pendingFiles != null) {
            pendingFiles.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            pendingFiles = null;
            return;
        }
        super.onActivityResult(request, result, data);
    }

    // ---- Avisos ----
    private boolean notificationsAllowed() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        return NotificationManagerCompat.from(this).areNotificationsEnabled();
    }

    private String pushState() {
        if (!IdearioApp.firebaseConfigured()) return "unavailable";
        if (notificationsAllowed()) return "granted";
        boolean asked = getSharedPreferences("push", MODE_PRIVATE).getBoolean("asked", false);
        if (Build.VERSION.SDK_INT >= 33 && asked && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) return "denied";
        if (Build.VERSION.SDK_INT < 33) return "denied";
        return "default";
    }

    private void requestPush() {
        if (!IdearioApp.firebaseConfigured()) { reply("unavailable", null); return; }
        if (notificationsAllowed()) { sendToken(); return; }
        if (Build.VERSION.SDK_INT >= 33) {
            getSharedPreferences("push", MODE_PRIVATE).edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS);
        } else {
            reply("denied", null);
        }
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != NOTIFICATIONS) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) sendToken();
        else reply(pushState(), null);
    }

    private void sendToken() { sendToken(0); }

    // Pide a Google la dirección de avisos de este teléfono. Si Google Play no responde, reintenta (2 s, 6 s, 15 s).
    private void sendToken(int attempt) {
        int play = com.google.android.gms.common.GoogleApiAvailabilityLight.getInstance().isGooglePlayServicesAvailable(this);
        if (play != com.google.android.gms.common.ConnectionResult.SUCCESS) {
            reply("error", null, "Servicios de Google Play no disponibles o desactualizados en este teléfono (código " + play + "). Actualízalos desde Play Store.");
            return;
        }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (task.isSuccessful() && task.getResult() != null) { reply("granted", task.getResult()); return; }
            Throwable problem = task.getException();
            while (problem != null && problem.getCause() != null && problem.getCause() != problem) problem = problem.getCause();
            String code = problem == null ? "sin respuesta" : String.valueOf(problem.getMessage());
            long[] waits = {2000, 6000, 15000};
            if (attempt < waits.length) { web.postDelayed(() -> sendToken(attempt + 1), waits[attempt]); return; }
            String help = code.contains("SERVICE_NOT_AVAILABLE") || code.contains("TIMEOUT")
                ? "Google Play no respondió (" + code + "). En Ajustes → Aplicaciones → Servicios de Google Play: actualízalo y en Batería elige Sin restricciones; revisa que la hora del teléfono sea automática y prueba con datos móviles."
                : code.contains("AUTHENTICATION_FAILED") ? "Google no reconoce la cuenta del teléfono (" + code + "). Revisa que haya una cuenta de Google en Ajustes → Cuentas."
                : code;
            reply("error", null, help);
        });
    }

    // Responde a la página: window.idearioNativePush({ state, token }).
    private void reply(String state, String token) { reply(state, token, null); }

    private void reply(String state, String token, String error) {
        runOnUiThread(() -> {
            try {
                JSONObject result = new JSONObject().put("state", state).put("token", token == null ? JSONObject.NULL : token);
                if (error != null) result.put("error", error);
                web.evaluateJavascript("window.idearioNativePush&&window.idearioNativePush(" + result + ")", null);
            } catch (org.json.JSONException ignored) {
            }
        });
    }

    private class Bridge {
        @JavascriptInterface public String platform() { return "android"; }
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        // Vibración suave del sistema (respeta la configuración del teléfono; no necesita permisos).
        @JavascriptInterface public void haptic(String kind) {
            runOnUiThread(() -> {
                int effect = HapticFeedbackConstants.KEYBOARD_TAP;
                if ("success".equals(kind)) effect = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
                else if ("error".equals(kind)) effect = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
                web.performHapticFeedback(effect);
            });
        }
        @JavascriptInterface public String pushState() { return MainActivity.this.pushState(); }
        @JavascriptInterface public void requestPush() { runOnUiThread(MainActivity.this::requestPush); }
        @JavascriptInterface public void openNotificationSettings() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                try { startActivity(intent); } catch (ActivityNotFoundException ignored) { }
            });
        }
        @JavascriptInterface public void openWith(String url) { runOnUiThread(() -> chooseBrowser(url)); }
        @JavascriptInterface public void retry() { runOnUiThread(() -> web.loadUrl(BuildConfig.SERVER_URL)); }
    }
}
