package com.risky.aiku;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.io.ByteArrayOutputStream;

final class Api {
    static final class Result {
        final int status; final String body;
        Result(int s, String b) { status = s; body = b; }
    }

    /** Sambungan putus di tengah jalan sering terjadi di HP, jadi dicoba sampai tiga kali. */
    static Result send(String key, String body) {
        key = key.trim();
        Result r = once(key, body);
        for (int i = 1; i < 3 && r.status == 0; i++) {
            try { Thread.sleep(2000L * i); } catch (InterruptedException e) { break; }
            r = once(key, body);
        }
        return r;
    }

    private static Result once(String key, String body) {
        HttpURLConnection h = null;
        try {
            boolean claude = key.startsWith("sk-ant-");
            org.json.JSONObject req = claude ? null : new org.json.JSONObject(body);
            String url = claude ? "https://api.anthropic.com/v1/messages"
                    : "https://generativelanguage.googleapis.com/v1beta/models/" + Gemini.model(req) + ":generateContent";
            if (claude && body.contains("\"model\":\"gemini")) {
                body = new org.json.JSONObject(body).put("model", "claude-haiku-5-5").toString();
            } else if (!claude) body = Gemini.request(req);
            h = (HttpURLConnection) new URL(url).openConnection();
            h.setRequestMethod("POST");
            h.setConnectTimeout(20000);
            h.setReadTimeout(60000);
            h.setRequestProperty("connection", "close");
            h.setDoOutput(true);
            h.setRequestProperty("content-type", "application/json");
            if (claude) {
                h.setRequestProperty("x-api-key", key);
                h.setRequestProperty("anthropic-version", "2023-06-01");
            } else h.setRequestProperty("x-goog-api-key", key);
            try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            int code = h.getResponseCode();
            InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (in != null) {
                byte[] buf = new byte[8192];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
            String text = new String(out.toByteArray(), StandardCharsets.UTF_8);
            if (!claude && code == 200) {
                text = Gemini.response(text);
                if (text == null) return new Result(422, "Gemini tidak memberi balasan (mungkin diblokir filternya)");
            }
            return new Result(code, text);
        } catch (java.net.SocketTimeoutException e) {
            // tidak diulang: mengulang hanya membuat "mengetik" makin lama
            return new Result(-1, "Server terlalu lama menjawab, coba lagi");
        } catch (Exception e) {
            return new Result(0, String.valueOf(e.getMessage()));
        } finally {
            if (h != null) h.disconnect();
        }
    }
}
