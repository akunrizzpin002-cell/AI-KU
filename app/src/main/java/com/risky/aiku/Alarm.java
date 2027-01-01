package com.risky.aiku;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.Random;

/** Menentukan kapan aplikasi membangunkan model. */
public class Alarm extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) { schedule(c, true); return; }
        JobInfo job = new JobInfo.Builder(1, new ComponentName(c, ChatJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build();
        c.getSystemService(JobScheduler.class).schedule(job);
        schedule(c, true);
    }

    /** reset=false: biarkan jadwal yang sudah ada supaya tidak mundur setiap aplikasi dibuka. */
    static void schedule(Context c, boolean reset) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        Intent intent = new Intent(c, Alarm.class);
        int flags = PendingIntent.FLAG_IMMUTABLE;
        PendingIntent existing = PendingIntent.getBroadcast(c, 7, intent, flags | PendingIntent.FLAG_NO_CREATE);
        try {
            JSONObject state = new JSONObject(Store.read(c, "state.json"));
            JSONObject s = state.getJSONObject("settings");
            boolean any = false;
            JSONArray contacts = state.getJSONArray("contacts");
            for (int k = 0; k < contacts.length(); k++) any |= contacts.getJSONObject(k).optBoolean("proactive");
            double perDay = s.optDouble("perDay", 2);
            if (!any || perDay <= 0) {
                if (existing != null) { am.cancel(existing); existing.cancel(); }
                return;
            }
            String config = perDay + "/" + s.optInt("quietStart", 22) + "/" + s.optInt("quietEnd", 7);
            android.content.SharedPreferences prefs = c.getSharedPreferences("alarm", 0);
            boolean changed = !config.equals(prefs.getString("config", ""));
            if (!reset && !changed && existing != null && prefs.getLong("at", 0) > System.currentTimeMillis()) return;

            int qs = s.optInt("quietStart", 22), qe = s.optInt("quietEnd", 7);
            int quiet = (qe - qs + 24) % 24;
            double gapMinutes = (24 - quiet) * 60 / perDay;
            Random r = new Random();
            long at = System.currentTimeMillis() + (long) (Math.max(15, gapMinutes * (0.4 + 1.2 * r.nextDouble())) * 60000);
            Calendar cal = Calendar.getInstance();
            cal.setTimeInMillis(at);
            if (isQuiet(cal.get(Calendar.HOUR_OF_DAY), qs, qe)) {
                if (cal.get(Calendar.HOUR_OF_DAY) >= qe) cal.add(Calendar.DATE, 1);
                cal.set(Calendar.HOUR_OF_DAY, qe);
                cal.set(Calendar.MINUTE, r.nextInt(60));
                at = cal.getTimeInMillis();
            }
            prefs.edit().putString("config", config).putLong("at", at).apply();
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at,
                    PendingIntent.getBroadcast(c, 7, intent, flags | PendingIntent.FLAG_UPDATE_CURRENT));
        } catch (Exception ignored) { }
    }

    static boolean isQuiet(int hour, int start, int end) {
        if (start == end) return false;
        return start < end ? hour >= start && hour < end : hour >= start || hour < end;
    }
}
