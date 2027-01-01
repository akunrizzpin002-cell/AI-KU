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

    static Result send(String key, String body) {
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL("https://api.anthropic.com/v1/messages").openConnection();
            h.setRequestMethod("POST");
            h.setConnectTimeout(20000);
            h.setReadTimeout(120000);
            h.setDoOutput(true);
            h.setRequestProperty("content-type", "application/json");
            h.setRequestProperty("x-api-key", key);
            h.setRequestProperty("anthropic-version", "2023-06-01");
            try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            int code = h.getResponseCode();
            InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (in != null) {
                byte[] buf = new byte[8192];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
            return new Result(code, new String(out.toByteArray(), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new Result(0, String.valueOf(e.getMessage()));
        } finally {
            if (h != null) h.disconnect();
        }
    }
}
