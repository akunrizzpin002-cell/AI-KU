package com.risky.aiku;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Menerjemahkan permintaan dan balasan berformat Claude ke/dari Gemini. */
final class Gemini {
    static String model(JSONObject claude) {
        String m = claude.optString("model");
        return m.startsWith("gemini") ? m : "gemini-flash-latest";
    }

    static String request(JSONObject claude) throws JSONException {
        JSONArray contents = new JSONArray();
        JSONArray messages = claude.getJSONArray("messages");
        for (int i = 0; i < messages.length(); i++) {
            JSONObject msg = messages.getJSONObject(i);
            JSONArray parts = new JSONArray();
            JSONArray blocks = msg.optJSONArray("content");
            if (blocks == null) parts.put(new JSONObject().put("text", msg.getString("content")));
            else for (int k = 0; k < blocks.length(); k++) {
                JSONObject b = blocks.getJSONObject(k);
                if ("image".equals(b.optString("type"))) {
                    JSONObject src = b.getJSONObject("source");
                    parts.put(new JSONObject().put("inline_data", new JSONObject()
                            .put("mime_type", src.getString("media_type")).put("data", src.getString("data"))));
                } else parts.put(new JSONObject().put("text", b.optString("text")));
            }
            contents.put(new JSONObject()
                    .put("role", "assistant".equals(msg.getString("role")) ? "model" : "user").put("parts", parts));
        }
        return new JSONObject()
                .put("system_instruction", new JSONObject().put("parts",
                        new JSONArray().put(new JSONObject().put("text", claude.optString("system")))))
                .put("contents", contents)
                .put("generationConfig", new JSONObject().put("maxOutputTokens", 8000)
                        // berpikir singkat supaya balasan chat cepat sampai
                        .put("thinkingConfig", new JSONObject().put("thinkingLevel", "low")))
                .toString();
    }

    /** Mengembalikan null kalau tidak ada teks (misalnya diblokir filter). */
    static String response(String body) throws JSONException {
        JSONArray candidates = new JSONObject(body).optJSONArray("candidates");
        if (candidates == null || candidates.length() == 0) return null;
        JSONObject content = candidates.getJSONObject(0).optJSONObject("content");
        JSONArray parts = content == null ? null : content.optJSONArray("parts");
        if (parts == null) return null;
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < parts.length(); i++) {
            JSONObject p = parts.getJSONObject(i);
            if (!p.optBoolean("thought")) text.append(p.optString("text"));
        }
        if (text.length() == 0) return null;
        return new JSONObject().put("content",
                new JSONArray().put(new JSONObject().put("type", "text").put("text", text.toString()))).toString();
    }
}
