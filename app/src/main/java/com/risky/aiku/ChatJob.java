package com.risky.aiku;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.Context;
import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Random;

/** Meminta model menilai apakah ada yang layak dikirim duluan. */
public class ChatJob extends JobService {
    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            try { run(this); } catch (Exception ignored) { }
            jobFinished(p, false);
        }).start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { return false; }

    static void run(Context c) throws Exception {
        JSONObject state = new JSONObject(Store.read(c, "state.json"));
        JSONObject s = state.getJSONObject("settings");
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (Alarm.isQuiet(hour, s.optInt("quietStart", 22), s.optInt("quietEnd", 7))) return;

        List<JSONObject> on = new ArrayList<>();
        JSONArray contacts = state.getJSONArray("contacts");
        for (int k = 0; k < contacts.length(); k++)
            if (contacts.getJSONObject(k).optBoolean("proactive")) on.add(contacts.getJSONObject(k));
        if (on.isEmpty()) return;
        JSONObject who = on.get(new Random().nextInt(on.size()));
        String key = who.optString("apiKey").isEmpty() ? s.optString("apiKey") : who.optString("apiKey");
        if (key.isEmpty()) return;

        JSONArray msgs = who.getJSONArray("msgs");
        StringBuilder log = new StringBuilder();
        SimpleDateFormat f = new SimpleDateFormat("EEE d MMM HH:mm", new Locale("id", "ID"));
        for (int k = Math.max(0, msgs.length() - 30); k < msgs.length(); k++) line(log, msgs.getJSONObject(k), who, f);
        JSONArray inbox = Store.inbox(c);
        for (int k = 0; k < inbox.length(); k++)
            if (inbox.getJSONObject(k).optString("contact").equals(who.getString("id")))
                line(log, inbox.getJSONObject(k), who, f);

        String system = "Kamu berperan sebagai \"" + who.optString("name") + "\" di aplikasi chat pribadi. Kamu AI; kalau ditanya dengan serius, jawab jujur.\n"
                + "Karakter:\n" + who.optString("persona") + "\n\nIngatanmu:\n" + who.optString("memory")
                + "\n\nBerbahasa santai seperti chat WhatsApp. Jangan mendesak, jangan membuat lawan bicara merasa bersalah karena belum membalas.";
        String ask = "Sekarang " + f.format(new Date()) + ". Obrolan terakhir:\n" + log
                + "\nKamu mau mengirim pesan duluan? Kalau tidak ada yang layak diomongkan, atau pesan-pesanmu sebelumnya belum dibalas, jawab persis [DIAM]. "
                + "Kalau ada, tulis pesannya saja, pendek. Pisahkan dengan ||| kalau mau jadi dua bubble.";

        JSONObject body = new JSONObject()
                .put("model", who.optString("model").isEmpty() ? s.optString("model", "gemini-flash-latest") : who.optString("model"))
                .put("max_tokens", 2000).put("system", system)
                .put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", ask)));
        Api.Result res = Api.send(key, body.toString());
        if (res.status != 200) return;

        StringBuilder text = new StringBuilder();
        JSONArray content = new JSONObject(res.body).getJSONArray("content");
        for (int k = 0; k < content.length(); k++)
            if ("text".equals(content.getJSONObject(k).optString("type"))) text.append(content.getJSONObject(k).optString("text"));
        String out = text.toString().trim();
        if (out.isEmpty() || out.contains("[DIAM]")) return;

        Store.addInbox(c, new JSONObject().put("contact", who.getString("id")).put("from", "them")
                .put("type", "raw").put("v", out).put("t", System.currentTimeMillis()));
        if (!MainActivity.visible) notify(c, who, out.replace("|||", " ").replaceAll("\\[(stiker|gift):[^\\]]*\\]", "🎁").trim());
    }

    private static void line(StringBuilder log, JSONObject m, JSONObject who, SimpleDateFormat f) {
        String type = m.optString("type", "text");
        String v = type.equals("img") ? "(foto)" : type.equals("stiker") ? "(stiker)" : m.optString("v");
        log.append('[').append(f.format(new Date(m.optLong("t")))).append("] ")
           .append(m.optString("from").equals("me") ? "Dia" : "Kamu").append(": ").append(v).append('\n');
    }

    private static void notify(Context c, JSONObject who, String text) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("chat", "Pesan", NotificationManager.IMPORTANCE_HIGH));
        String id = who.optString("id");
        PendingIntent open = PendingIntent.getActivity(c, id.hashCode(),
                new Intent(c, MainActivity.class).putExtra("contact", id).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(id.hashCode(), new Notification.Builder(c, "chat")
                .setSmallIcon(R.drawable.ic_notif).setContentTitle(who.optString("name")).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build());
    }
}
