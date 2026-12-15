package app.ideario.workspace;

import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

// Recibe los avisos del servidor (Firebase Cloud Messaging) y los muestra como notificaciones de Ideario App.
public class PushService extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        String title = value(data.get("title"), "Ideario App");
        String body = value(data.get("body"), "");
        String path = value(data.get("url"), "/");
        String tag = value(data.get("tag"), String.valueOf(System.currentTimeMillis()));

        Intent open = new Intent(this, MainActivity.class)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse(BuildConfig.SERVER_URL + (path.startsWith("/") ? path : "/" + path)))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(this, tag.hashCode(), open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder notification = new NotificationCompat.Builder(this, IdearioApp.CHANNEL)
            .setSmallIcon(R.drawable.ic_notify)
            .setColor(0xFF7C5CFF)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pending);
        if (path.startsWith("/#brands")) {
            notification.addAction(R.drawable.ic_notify, "Ver", pending);
        }
        // Con datos de tarjeta, el aviso se ve igual que en el panel de Avisos de la app.
        JSONObject card = parse(data.get("card"));
        // «Link» abre directamente el enlace de la tarea (edición o recursos) en el navegador.
        String link = card == null ? "" : card.optString("link", "");
        if (link.startsWith("https://") || link.startsWith("http://")) {
            Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse(link))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent openLink = PendingIntent.getActivity(this, (tag + "#link").hashCode(), web,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            notification.addAction(R.drawable.ic_notify, "Link", openLink);
        }
        if (card != null) {
            notification
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setCustomContentView(cardView(R.layout.notification_card_small, card, title, body))
                .setCustomBigContentView(cardView(R.layout.notification_card, card, title, body));
        }
        try {
            NotificationManagerCompat.from(this).notify(tag, 1, notification.build());
        } catch (SecurityException noPermission) {
            // Sin permiso de notificaciones: no se muestra nada.
        }
    }

    @Override
    public void onNewToken(String token) {
        // El token nuevo se registra en el servidor la próxima vez que se abra la app.
        getSharedPreferences("push", MODE_PRIVATE).edit().putString("pending", token).apply();
    }

    private static JSONObject parse(String text) {
        if (text == null || text.isEmpty()) return null;
        try { return new JSONObject(text); } catch (Exception broken) { return null; }
    }

    private RemoteViews cardView(int layout, JSONObject card, String title, String body) {
        RemoteViews view = new RemoteViews(getPackageName(), layout);
        chip(view, R.id.chip_kind, "✓  " + value(card.optString("kind"), "Aviso"));
        String priority = card.optString("priority");
        chip(view, R.id.chip_priority, priority.isEmpty() ? "" : "⚑  " + priority);
        String level = priority.toLowerCase(Locale.ROOT);
        if (level.equals("alta")) {
            view.setInt(R.id.chip_priority, "setBackgroundResource", R.drawable.chip_high);
            view.setTextColor(R.id.chip_priority, 0xFFDC2626);
        } else if (level.equals("baja")) {
            view.setInt(R.id.chip_priority, "setBackgroundResource", R.drawable.chip_low);
            view.setTextColor(R.id.chip_priority, 0xFF64748B);
        }
        String brand = card.optString("brand");
        chip(view, R.id.chip_brand, brand.isEmpty() ? "" : "▣  " + brand);
        view.setTextViewText(R.id.card_title, title);
        if (layout != R.layout.notification_card) return view;

        String sub = value(card.optString("sub"), body);
        view.setTextViewText(R.id.card_sub, sub.isEmpty() ? "" : "↳  " + sub);
        view.setViewVisibility(R.id.card_sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
        StringBuilder people = new StringBuilder();
        JSONArray names = card.optJSONArray("people");
        if (names != null) for (int i = 0; i < names.length(); i++) {
            if (people.length() > 0) people.append(", ");
            people.append(names.optString(i));
        }
        String due = day(card.optString("due"));
        String status = card.optString("status");
        view.setTextViewText(R.id.card_people, people.length() > 0 ? "👤 " + people : "");
        view.setTextViewText(R.id.card_due, due.isEmpty() ? "" : "📅 " + due);
        view.setTextViewText(R.id.card_status, status.isEmpty() ? "" : "◔ " + status);
        view.setViewVisibility(R.id.card_due, due.isEmpty() ? View.GONE : View.VISIBLE);
        view.setViewVisibility(R.id.card_status, status.isEmpty() ? View.GONE : View.VISIBLE);
        boolean foot = people.length() > 0 || !due.isEmpty() || !status.isEmpty();
        view.setViewVisibility(R.id.card_foot, foot ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.card_line, foot ? View.VISIBLE : View.GONE);
        return view;
    }

    private static void chip(RemoteViews view, int id, String text) {
        view.setTextViewText(id, text);
        view.setViewVisibility(id, text.isEmpty() ? View.GONE : View.VISIBLE);
    }

    // "Hoy", "Mañana", "Ayer" o la fecha corta (12 dic).
    private static String day(String iso) {
        if (iso == null || !iso.matches("\\d{4}-\\d{2}-\\d{2}")) return "";
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT);
        Calendar today = Calendar.getInstance();
        if (iso.equals(format.format(today.getTime()))) return "Hoy";
        today.add(Calendar.DAY_OF_YEAR, 1);
        if (iso.equals(format.format(today.getTime()))) return "Mañana";
        today.add(Calendar.DAY_OF_YEAR, -2);
        if (iso.equals(format.format(today.getTime()))) return "Ayer";
        try {
            return new SimpleDateFormat("d MMM", new Locale("es")).format(format.parse(iso)).replace(".", "");
        } catch (Exception broken) {
            return iso;
        }
    }

    private static String value(String text, String fallback) {
        return text == null || text.isEmpty() ? fallback : text;
    }
}
