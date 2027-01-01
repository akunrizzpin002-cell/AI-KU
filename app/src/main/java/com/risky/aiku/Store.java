package com.risky.aiku;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** state.json ditulis oleh tampilan; inbox.json ditulis oleh tugas latar belakang. */
final class Store {
    static synchronized String read(Context c, String name) {
        try {
            return new String(Files.readAllBytes(new File(c.getFilesDir(), name).toPath()), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    static synchronized void write(Context c, String name, String data) {
        try {
            File tmp = new File(c.getFilesDir(), name + ".tmp");
            try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(data.getBytes(StandardCharsets.UTF_8)); }
            Files.move(tmp.toPath(), new File(c.getFilesDir(), name).toPath(), StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception ignored) { }
    }

    static JSONArray inbox(Context c) {
        try { return new JSONArray(read(c, "inbox.json")); } catch (Exception e) { return new JSONArray(); }
    }

    static synchronized void addInbox(Context c, JSONObject item) {
        write(c, "inbox.json", inbox(c).put(item).toString());
    }

    static synchronized String takeInbox(Context c) {
        String s = inbox(c).toString();
        write(c, "inbox.json", "[]");
        return s;
    }
}
