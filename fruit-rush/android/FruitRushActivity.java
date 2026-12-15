package com.haruna.fruitrush;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class FruitRushActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String GAME_PATH = "/assets/index.html";
    private static final String USDA_HOST = "www.ars.usda.gov";
    private WebView game;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(16, 39, 40));
        getWindow().setNavigationBarColor(Color.rgb(16, 39, 40));
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(16, 39, 40));
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        game.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isGamePage(url)) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                    } catch (IOException ignored) {
                        return error(500, "Game asset unavailable");
                    }
                }
                return error(404, "Not Found");
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isGamePage(url)) return false;
                if (request.isForMainFrame() && request.hasGesture()
                        && "https".equals(url.getScheme()) && USDA_HOST.equals(url.getHost())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url));
                    } catch (ActivityNotFoundException ignored) {
                        // A browser is optional for this offline game.
                    }
                }
                return true;
            }
        });
        setContentView(game);
        game.loadUrl("https://" + HOST + GAME_PATH);
    }

    private static boolean isGamePage(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost()) && GAME_PATH.equals(url.getPath());
    }

    private static WebResourceResponse error(int status, String message) {
        return new WebResourceResponse("text/plain", "UTF-8", status, message,
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    @Override
    protected void onDestroy() {
        game.destroy();
        super.onDestroy();
    }
}
