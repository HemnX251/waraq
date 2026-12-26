package app.waraq;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.Map;

/** Shows the web app in a WebView and does the job of server.js inside the phone. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int PICK_FILES = 1;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private final Catalogs catalogs = new Catalogs();

    /** Called by the app's own page, the only one this WebView can load. */
    private class Bridge {
        @JavascriptInterface
        public void setCatalogs(String json) {
            try {
                JSONArray list = new JSONArray(json);
                Map<String, String> next = new HashMap<>();
                for (int i = 0; i < list.length(); i++) {
                    JSONObject c = list.getJSONObject(i);
                    String origin = Catalogs.origin(c.optString("url"));
                    if (origin != null) next.put(origin, c.optString("auth"));
                }
                catalogs.replace(next);
            } catch (Exception ignored) {
                // A bad list leaves the previous one in place.
            }
        }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF12110F);
        root.addView(web);
        // Keep content clear of the status bar, navigation bar and keyboard.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(root);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        web.addJavascriptInterface(new Bridge(), "WaraqNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!HOST.equals(url.getHost())) return error(403, "Blocked");
                if ("/proxy".equals(url.getPath())) return proxy(url.getQueryParameter("url"));
                return asset(url.getPath());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(intent, PICK_FILES);
                } catch (Exception e) {
                    picker = null;
                    return false;
                }
                return true;
            }
        });

        if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/");
    }

    private WebResourceResponse asset(String path) {
        String name = "/".equals(path) ? "index.html" : path.substring(1);
        String type = name.endsWith(".js") ? "text/javascript"
                : name.endsWith(".css") ? "text/css"
                : name.endsWith(".svg") ? "image/svg+xml"
                : name.endsWith(".html") ? "text/html" : "application/json";
        try {
            return new WebResourceResponse(type, "utf-8", getAssets().open(name));
        } catch (IOException e) {
            return error(404, "Not found");
        }
    }

    private WebResourceResponse proxy(String target) {
        try {
            // Redirects are followed by hand so every hop is checked against the allowlist.
            for (int hop = 0; hop < 5; hop++) {
                String auth = catalogs.auth(target);
                if (target == null || (auth == null && !Hosts.isAllowed(target))) return error(403, "Host not allowed");
                HttpURLConnection c = (HttpURLConnection) new URL(target).openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "Waraq/0.1");
                if (auth != null && !auth.isEmpty()) c.setRequestProperty("Authorization", auth);
                int status = c.getResponseCode();
                String next = c.getHeaderField("Location");
                if (status >= 300 && status < 400 && next != null) {
                    target = new URL(new URL(target), next).toString();
                    c.disconnect();
                    continue;
                }
                if (status >= 300) return error(status >= 400 ? status : 502, "Source error");
                String header = c.getContentType() == null ? "application/octet-stream" : c.getContentType();
                String[] parts = header.split(";");
                String charset = header.toLowerCase().contains("charset=")
                        ? header.substring(header.toLowerCase().indexOf("charset=") + 8).split(";")[0].trim() : null;
                Map<String, String> headers = new HashMap<>();
                headers.put("X-Content-Type-Options", "nosniff");
                headers.put("Content-Security-Policy", "sandbox");
                InputStream body = c.getInputStream();
                return new WebResourceResponse(parts[0].trim(), charset, 200, "OK", headers, body);
            }
            return error(508, "Too many redirects");
        } catch (IOException e) {
            return error(502, "Network error");
        }
    }

    private static WebResourceResponse error(int status, String reason) {
        return new WebResourceResponse("text/plain", "utf-8", status, reason,
                new HashMap<>(), new ByteArrayInputStream(reason.getBytes()));
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILES || picker == null) return;
        Uri[] uris = null;
        if (result == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                uris = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < uris.length; i++) uris[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) {
                uris = new Uri[] { data.getData() };
            }
        }
        picker.onReceiveValue(uris);
        picker = null;
    }

    // Pausing the WebView marks the page hidden, so the reading timer stops in the background.
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
