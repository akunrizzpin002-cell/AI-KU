package com.risky.aiku;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import org.json.JSONObject;

public class MainActivity extends Activity {
    static volatile boolean visible;
    private WebView web;
    private ValueCallback<Uri[]> picker;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                try { startActivityForResult(p.createIntent(), 1); }
                catch (Exception e) { picker = null; return false; }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 2);
    }

    @Override protected void onActivityResult(int req, int result, Intent data) {
        if (req == 1 && picker != null) {
            picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            picker = null;
        }
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String id = i.getStringExtra("contact");
        if (id != null) web.evaluateJavascript("openChat(" + JSONObject.quote(id) + ")", null);
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
        getSystemService(NotificationManager.class).cancelAll();
        Alarm.schedule(this, false);
    }

    @Override protected void onPause() { visible = false; super.onPause(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("goBack()", r -> { if (!"true".equals(r)) finish(); });
    }

    class Bridge {
        @JavascriptInterface public String load() { return Store.read(MainActivity.this, "state.json"); }
        @JavascriptInterface public void save(String json) {
            Store.write(MainActivity.this, "state.json", json);
            Alarm.schedule(MainActivity.this, false);
        }
        @JavascriptInterface public String takeInbox() { return Store.takeInbox(MainActivity.this); }
        @JavascriptInterface public String startContact() {
            String id = getIntent().getStringExtra("contact");
            getIntent().removeExtra("contact");
            return id == null ? "" : id;
        }
        @JavascriptInterface public void api(String reqId, String key, String body) {
            new Thread(() -> {
                Api.Result r = Api.send(key, body);
                runOnUiThread(() -> web.evaluateJavascript("onApi(" + JSONObject.quote(reqId) + "," + r.status
                        + "," + JSONObject.quote(r.body) + ")", null));
            }).start();
        }
        @JavascriptInterface public boolean shortcut(String base64, String label) {
            try {
                ShortcutManager sm = getSystemService(ShortcutManager.class);
                if (!sm.isRequestPinShortcutSupported()) return false;
                byte[] raw = Base64.decode(base64, Base64.DEFAULT);
                Bitmap bmp = BitmapFactory.decodeByteArray(raw, 0, raw.length);
                ShortcutInfo info = new ShortcutInfo.Builder(MainActivity.this, "ikon-" + System.currentTimeMillis())
                        .setShortLabel(label).setIcon(Icon.createWithAdaptiveBitmap(bmp))
                        .setIntent(new Intent(MainActivity.this, MainActivity.class).setAction(Intent.ACTION_VIEW))
                        .build();
                return sm.requestPinShortcut(info, null);
            } catch (Exception e) { return false; }
        }
    }
}
