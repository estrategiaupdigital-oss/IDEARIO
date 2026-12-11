package app.ideario.workspace;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.net.URI;
import java.net.URISyntaxException;

public final class MainActivity extends Activity {
    private static final int BACKGROUND = Color.rgb(15, 14, 21);
    private static final int ACCENT = Color.rgb(255, 200, 0);
    private SharedPreferences settings;
    private TextView address;

    @Override
    public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        settings = getSharedPreferences("workspace", MODE_PRIVATE);

        ScrollView screen = new ScrollView(this);
        screen.setFillViewport(true);
        screen.setBackgroundColor(BACKGROUND);
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER_VERTICAL);
        content.setPadding(dp(24), dp(24), dp(24), dp(24));
        screen.addView(content);
        screen.setOnApplyWindowInsetsListener((view, insets) -> {
            int top = insets.getSystemWindowInsetTop();
            int bottom = insets.getSystemWindowInsetBottom();
            content.setPadding(dp(24), dp(24) + top, dp(24), dp(24) + bottom);
            return insets;
        });

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_ideario);
        content.addView(mark, new LinearLayout.LayoutParams(dp(66), dp(66)));

        TextView title = text("Ideario App", 32, Color.WHITE);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        add(content, title, 14);
        add(content, text("Espacio de trabajo", 15, Color.rgb(204, 200, 213)), 3);
        address = text(workspaceUrl().isEmpty() ? "Configura la dirección de tu espacio de trabajo." : workspaceUrl(), 13, Color.rgb(204, 200, 213));
        add(content, address, 20);

        Button open = button("Abrir Ideario App", ACCENT, Color.BLACK);
        open.setOnClickListener(view -> openWorkspace());
        add(content, open, 20);

        Button change = button("Cambiar dirección", Color.rgb(38, 34, 47), Color.WHITE);
        change.setOnClickListener(view -> editAddress());
        add(content, change, 8);

        setContentView(screen);
        screen.requestApplyInsets();
        if (savedState == null && !workspaceUrl().isEmpty()) openWorkspace();
    }

    private void openWorkspace() {
        if (workspaceUrl().isEmpty()) {
            editAddress();
            return;
        }
        Uri url = Uri.parse(workspaceUrl());
        Intent chrome = new Intent(Intent.ACTION_VIEW, url).setPackage("com.android.chrome");
        Bundle customTab = new Bundle();
        customTab.putBinder("android.support.customtabs.extra.SESSION", null);
        customTab.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", BACKGROUND);
        chrome.putExtras(customTab);
        try {
            startActivity(chrome);
        } catch (ActivityNotFoundException noChrome) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (ActivityNotFoundException noBrowser) {
                Toast.makeText(this, "Para abrir Ideario necesitas un navegador.", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void editAddress() {
        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setSingleLine();
        input.setText(workspaceUrl());
        input.setSelectAllOnFocus(true);
        input.setPadding(dp(20), dp(8), dp(20), dp(8));
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("Dirección de Ideario App")
            .setView(input)
            .setNegativeButton("Cancelar", null)
            .setPositiveButton("Guardar", null)
            .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            String candidate = input.getText().toString().trim();
            try {
                URI parsed = new URI(candidate);
                if (!"https".equalsIgnoreCase(parsed.getScheme()) || parsed.getHost() == null || parsed.getUserInfo() != null) {
                    throw new URISyntaxException(candidate, "HTTPS requerido");
                }
                settings.edit().putString("url", candidate).apply();
                address.setText(candidate);
                dialog.dismiss();
            } catch (URISyntaxException invalid) {
                input.setError("Escribe una dirección HTTPS válida sin usuario ni contraseña.");
            }
        }));
        dialog.show();
    }

    private String workspaceUrl() {
        return settings.getString("url", "");
    }

    private TextView text(String value, int size, int color) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }

    private Button button(String label, int fill, int ink) {
        Button view = new Button(this);
        view.setText(label);
        view.setAllCaps(false);
        view.setTextColor(ink);
        GradientDrawable background = new GradientDrawable();
        background.setColor(fill);
        background.setCornerRadius(dp(13));
        view.setBackground(background);
        view.setMinHeight(dp(48));
        return view;
    }

    private void add(LinearLayout parent, View view, int marginTop) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(marginTop);
        parent.addView(view, params);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
