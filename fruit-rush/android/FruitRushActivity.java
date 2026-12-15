package com.haruna.fruitrush;

import android.app.Activity;
import android.app.GameManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.widget.RemoteViews;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.IOException;
import java.util.Collections;
import java.util.Calendar;

public final class FruitRushActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String GAME_PATH = "/assets/index.html";
    private static final String USDA_HOST = "www.ars.usda.gov";
    private static final int SAVE_BACKUP = 410;
    private static final int OPEN_BACKUP = 411;
    private static final int MAX_BACKUP_BYTES = 4500000;
    private WebView game;
    private boolean pageReady;
    private TextToSpeech speech;
    private boolean voiceReady;
    private String queuedCheer;
    private String cheerLanguage = "en";
    private float cheerVolume = 1;
    private String shortcut;
    private static final String WIDGET_PREFS = "orchard_widget";
    private static final String WIDGET_ACTION = "orchard_action";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        shortcut = getIntent().getStringExtra(WIDGET_ACTION);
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
            public void onPageFinished(WebView view, String url) {
                if (!isGamePage(Uri.parse(url))) return;
                pageReady = true;
                deliverShortcut();
            }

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
        game.addJavascriptInterface(new OrchardDevice(), "OrchardDevice");
        setContentView(game);
        game.loadUrl("https://" + HOST + GAME_PATH);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pageReady) notifyGame("orchardPerformanceChanged", "");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        shortcut = intent.getStringExtra(WIDGET_ACTION);
        deliverShortcut();
    }

    private void deliverShortcut() {
        if (!pageReady || (!"resume".equals(shortcut) && !"daily".equals(shortcut))) return;
        notifyGame("orchardShortcut", shortcut);
        shortcut = null;
    }

    private void speakIfReady() {
        if (!voiceReady || queuedCheer == null || speech.getVoices() == null) return;
        String text = queuedCheer;
        queuedCheer = null;
        Voice fallback = null;
        Voice preferred = null;
        for (Voice voice : speech.getVoices()) {
            if (voice.isNetworkConnectionRequired() || !cheerLanguage.equals(voice.getLocale().getLanguage())) continue;
            if (fallback == null) fallback = voice;
            if (voice.getName().matches("(?i).*(female|samantha|zira|susan|karen|aria).*")) preferred = voice;
        }
        if (fallback == null || speech.setVoice(preferred != null ? preferred : fallback) != TextToSpeech.SUCCESS) return;
        Bundle volume = new Bundle();
        volume.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, cheerVolume);
        speech.speak(text, TextToSpeech.QUEUE_FLUSH, volume, "fruit-rush-cheer");
    }

    public static final class OrchardWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context context, AppWidgetManager manager, int[] widgetIds) {
            for (int widgetId : widgetIds) manager.updateAppWidget(widgetId, views(context));
        }

        private static RemoteViews views(Context context) {
            SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, MODE_PRIVATE);
            Calendar now = Calendar.getInstance();
            String date = now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
            boolean daily = prefs.getBoolean("today", false) && date.equals(prefs.getString("date", ""));
            String status = "Level " + prefs.getInt("level", 1) + (prefs.getBoolean("resume", false) ? " · Resume board" : "") +
                (daily ? " · Daily done" : " · Daily ready");
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.orchard_widget);
            views.setTextViewText(R.id.orchard_widget_status, status);
            views.setOnClickPendingIntent(R.id.orchard_widget_resume, button(context, "resume", 701));
            views.setOnClickPendingIntent(R.id.orchard_widget_daily, button(context, "daily", 702));
            return views;
        }

        private static PendingIntent button(Context context, String action, int request) {
            Intent intent = new Intent(context, FruitRushActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            intent.putExtra(WIDGET_ACTION, action);
            return PendingIntent.getActivity(context, request, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        }
    }

    private File stagedBackup() {
        return new File(getCacheDir(), "pending-fruit-rush-backup.json");
    }

    private void notifyGame(String callback, String value) {
        runOnUiThread(() -> {
            if (!isDestroyed()) game.evaluateJavascript("window." + callback + "(" + JSONObject.quote(value) + ")", null);
        });
    }

    private void openPicker(Intent intent, int request) {
        try {
            startActivityForResult(intent, request);
        } catch (ActivityNotFoundException ignored) {
            notifyGame("fruitBackupStatus", "No document provider is available.");
        }
    }

    private final class OrchardDevice {
        @JavascriptInterface
        public void saveBackup(String contents) {
            byte[] bytes = contents.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BACKUP_BYTES) {
                notifyGame("fruitBackupStatus", "This backup is too large.");
                return;
            }
            try (OutputStream out = new FileOutputStream(stagedBackup())) {
                out.write(bytes);
            } catch (IOException ignored) {
                notifyGame("fruitBackupStatus", "The backup could not be prepared.");
                return;
            }
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.setType("application/json");
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.putExtra(Intent.EXTRA_TITLE, "Fruit-Rush-Save.json");
                openPicker(intent, SAVE_BACKUP);
            });
        }

        @JavascriptInterface
        public void openBackup() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.setType("*/*");
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                openPicker(intent, OPEN_BACKUP);
            });
        }

        @JavascriptInterface
        public void shareCard(String text) {
            if (text.length() > 20000) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_TEXT, text);
                try {
                    startActivity(Intent.createChooser(intent, "Share Fruit Rush result"));
                } catch (ActivityNotFoundException ignored) {}
            });
        }

        @JavascriptInterface
        public void widgetStatus(String encoded) {
            try {
                JSONObject values = new JSONObject(encoded);
                int level = Math.max(1, Math.min(10000, values.optInt("level", 1)));
                boolean resume = values.optBoolean("resume");
                boolean today = values.optBoolean("today");
                Calendar now = Calendar.getInstance();
                String date = now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
                SharedPreferences prefs = getSharedPreferences(WIDGET_PREFS, MODE_PRIVATE);
                if (level == prefs.getInt("level", 0) && resume == prefs.getBoolean("resume", false)
                        && today == prefs.getBoolean("today", false) && date.equals(prefs.getString("date", ""))) return;
                prefs.edit().putInt("level", level).putBoolean("resume", resume).putBoolean("today", today).putString("date", date).apply();
                runOnUiThread(() -> {
                    AppWidgetManager manager = AppWidgetManager.getInstance(FruitRushActivity.this);
                    int[] ids = manager.getAppWidgetIds(new ComponentName(FruitRushActivity.this, OrchardWidget.class));
                    if (ids.length > 0) manager.updateAppWidget(ids, OrchardWidget.views(FruitRushActivity.this));
                });
            } catch (org.json.JSONException ignored) {}
        }

        @JavascriptInterface
        public int gameMode() {
            if (android.os.Build.VERSION.SDK_INT < 31) return 0;
            try {
                GameManager manager = getSystemService(GameManager.class);
                return manager == null ? 0 : manager.getGameMode();
            } catch (SecurityException ignored) {
                return 0;
            }
        }

        @JavascriptInterface
        public void cheerLocalized(String phrase, String language, double volume) {
            final boolean luganda = "lg".equals(language);
            final String text;
            switch (phrase) {
                case "Sweet cascade!": text = luganda ? "Okoze bulungi!" : phrase; break;
                case "Brilliant harvest!": text = luganda ? "Ebibala bingi!" : phrase; break;
                case "Orchard complete. Excellent!": text = luganda ? "Okoze bulungi nnyo!" : phrase; break;
                case "Swap three matching fruits.": text = luganda ? "Gatta ebibala bisatu ebifaanagana." : phrase; break;
                default: return;
            }
            runOnUiThread(() -> {
                queuedCheer = text;
                cheerLanguage = luganda ? "lg" : "en";
                cheerVolume = Double.isFinite(volume) ? (float) Math.max(0, Math.min(1, volume)) : 0.5f;
                if (speech != null) { speakIfReady(); return; }
                speech = new TextToSpeech(FruitRushActivity.this, status -> runOnUiThread(() -> {
                    if (status != TextToSpeech.SUCCESS || isDestroyed() || speech == null) return;
                    voiceReady = true;
                    speech.setPitch(1.12f);
                    speakIfReady();
                }));
            });
        }

        @JavascriptInterface
        public void pulse(String encoded) {
            try {
                JSONArray values = new JSONArray(encoded);
                if (values.length() == 0 || values.length() > 8) return;
                long[] timing = new long[values.length() + 1];
                for (int i = 0; i < values.length(); i++) timing[i + 1] = Math.max(0, Math.min(180, values.getInt(i)));
                Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (vibrator == null || !vibrator.hasVibrator()) return;
                if (android.os.Build.VERSION.SDK_INT >= 26) {
                    vibrator.vibrate(android.os.VibrationEffect.createWaveform(timing, -1));
                } else {
                    vibrator.vibrate(timing, -1);
                }
            } catch (org.json.JSONException | IllegalArgumentException ignored) {}
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent returned) {
        super.onActivityResult(request, result, returned);
        if (request != SAVE_BACKUP && request != OPEN_BACKUP) return;
        Uri location = returned == null ? null : returned.getData();
        if (result != RESULT_OK || location == null) {
            if (request == SAVE_BACKUP) stagedBackup().delete();
            return;
        }

        new Thread(() -> {
            try {
                if (request == SAVE_BACKUP) {
                    try (InputStream in = new FileInputStream(stagedBackup());
                         OutputStream out = getContentResolver().openOutputStream(location, "wt")) {
                        if (out == null) throw new IOException("Backup file unavailable");
                        copyBackup(in, out);
                    }
                    notifyGame("fruitBackupStatus", "Backup saved.");
                } else {
                    try (InputStream in = getContentResolver().openInputStream(location);
                         ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                        if (in == null) throw new IOException("Backup file unavailable");
                        copyBackup(in, out);
                        notifyGame("fruitBackupReceived", new String(out.toByteArray(), StandardCharsets.UTF_8));
                    }
                }
            } catch (IOException | SecurityException ignored) {
                notifyGame("fruitBackupStatus", "The document provider could not complete this transfer.");
            } finally {
                if (request == SAVE_BACKUP) stagedBackup().delete();
            }
        }, "fruit-rush-backup").start();
    }

    private static void copyBackup(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[8192];
        int total = 0;
        for (int count; (count = in.read(buffer)) != -1; ) {
            total += count;
            if (total > MAX_BACKUP_BYTES) throw new IOException("Backup file too large");
            out.write(buffer, 0, count);
        }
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
        if (speech != null) speech.shutdown();
        game.destroy();
        super.onDestroy();
    }
}
