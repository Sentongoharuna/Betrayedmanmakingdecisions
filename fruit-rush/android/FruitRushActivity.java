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
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.media.AudioManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.os.Handler;
import android.os.PowerManager;
import android.util.Base64;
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
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.Calendar;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class FruitRushActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String GAME_PATH = "/assets/index.html";
    private static final String USDA_HOST = "www.ars.usda.gov";
    private static final int SAVE_BACKUP = 410;
    private static final int OPEN_BACKUP = 411;
    private static final int SAVE_HIGHLIGHT = 412;
    private static final int LINK_CLOUD = 413;
    private static final int SAVE_VIDEO = 414;
    private static final int SAVE_MP4 = 415;
    private static final int SAVE_VOICE = 417;
    private Object foldingComponent;
    private Object foldingListener;
    private Method removeFoldingListener;
    private String posture = "flat";
    private final ExecutorService cloudIo = Executors.newSingleThreadExecutor();
    private String selectingCloudProfile;
    private String comparedCloudKey;
    private byte[] comparedCloudDigest;
    private static final int MAX_VIDEO_BYTES = 32000000;
    private static final int MAX_BACKUP_BYTES = 4500000;
    private WebView game;
    private boolean pageReady;
    private TextToSpeech speech;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean focusHeld;
    private boolean wantsAudio;
    private boolean pauseWhenDucked;
    private boolean foreground;
    private final AudioManager.OnAudioFocusChangeListener audioChange = change -> {
        if (change == AudioManager.AUDIOFOCUS_GAIN) {
            focusHeld = true;
            notifyGame("orchardAudioFocus", "gain");
        } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK && !pauseWhenDucked) {
            notifyGame("orchardAudioFocus", "duck");
        } else {
            if (speech != null) speech.stop();
            notifyGame("orchardAudioFocus", "pause");
            if (change == AudioManager.AUDIOFOCUS_LOSS) releaseGameAudio();
        }
    };
    private boolean voiceReady;
    private String queuedCheer;
    private String announcer="auto";
    private float pitch=1.12f,rate=1.04f;
    private android.webkit.PermissionRequest mediaRequest;
    private String webMedia;
    private String androidMedia;
    private boolean allowedMedia(android.webkit.PermissionRequest r){
        return pageReady && !isDestroyed() && game.getUrl()!=null && isGamePage(Uri.parse(game.getUrl())) &&
              "https".equals(r.getOrigin().getScheme()) && HOST.equals(r.getOrigin().getHost());
    }
    @Override public void onRequestPermissionsResult(int code,String[] requested,int[] grants){
        super.onRequestPermissionsResult(code,requested,grants);
        if(code!=524||mediaRequest==null)return;
        android.webkit.PermissionRequest request=mediaRequest;mediaRequest=null;
        if(allowedMedia(request)&&requested.length==1&&androidMedia.equals(requested[0])&&grants.length==1&&grants[0]==0)
            request.grant(new String[]{webMedia});
        else request.deny();
    }
    private void initVoices(){
        if(speech!=null){availableVoices();speakIfReady();return;}
        speech=new TextToSpeech(this,status->runOnUiThread(()->{
            if(status!=TextToSpeech.SUCCESS||isDestroyed()||speech==null){
                if(!isDestroyed())notifyGame("fruitVoices","[]");return;
            }
            voiceReady=true;availableVoices();speakIfReady();
        }));
    }
    private void availableVoices(){
        if(!voiceReady||speech==null||speech.getVoices()==null)return;
        JSONArray options=new JSONArray();
        for(Voice v:speech.getVoices()){
            String lang=v.getLocale().getLanguage();
            if(v.isNetworkConnectionRequired()||(!"lg".equals(lang)&&!"en".equals(lang)))continue;
            options.put(new JSONArray().put(v.getName()).put(v.getLocale().toLanguageTag()));
        }
        notifyGame("fruitVoices",options.toString());
    }
    private String cheerLanguage = "en";
    private float cheerVolume = 1;
    private String shortcut;
    private static final String WIDGET_PREFS = "orchard_widget";
    private static final String WIDGET_ACTION = "orchard_action";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        audioManager = (AudioManager) getSystemService(AUDIO_SERVICE);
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
                notifyGame("designsPosture", posture);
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
                if ("GET".equals(request.getMethod()) && "https://raw.githubusercontent.com/Sentongoharuna/Betrayedmanmakingdecisions/fruit-rush-records/standings.json".equals(url.toString())) return null;
                String file = url.getPath();
                if ("https".equals(url.getScheme()) && HOST.equals(url.getHost()) && file!=null &&
                        (file.matches("/assets/fruit-(260|560|864)-([0-9]|1[0-4])(-lit|-ripe)?[.]webp")
                         || file.equals("/assets/mint-coins.webp")
                         || file.equals("/assets/mint-prizes.webp"))) {
                    try {
                        return new WebResourceResponse("image/webp", null, getAssets().open(file.substring("/assets/".length())));
                    } catch (IOException ignored) {
                        return error(404, "Missing game texture");
                    }
                }
                return error(404, "Not Found");
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isGamePage(url)) return false;
                if (request.isForMainFrame() && request.hasGesture()
                        && "https".equals(url.getScheme()) && (USDA_HOST.equals(url.getHost()) || "fdc.nal.usda.gov".equals(url.getHost()))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url));
                    } catch (ActivityNotFoundException ignored) {
                        // A browser is optional for this offline game.
                    }
                }
                return true;
            }
        });
        pearl=new PearlDevice(this,(name,value)->{if(pageReady)notifyGame(name,value);});
        game.setWebChromeClient(new android.webkit.WebChromeClient(){
            @Override public void onPermissionRequest(android.webkit.PermissionRequest req) {
                if(mediaRequest!=null||!allowedMedia(req)||req.getResources().length!=1){req.deny();return;}
                String res=req.getResources()[0];
                if(android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res))androidMedia=android.Manifest.permission.RECORD_AUDIO;
                else if(android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res))androidMedia=android.Manifest.permission.CAMERA;
                else {req.deny();return;}
                if(checkSelfPermission(androidMedia)==0)req.grant(new String[]{res});
                else {mediaRequest=req;webMedia=res;requestPermissions(new String[]{androidMedia},524);}
            }
            @Override public void onPermissionRequestCanceled(android.webkit.PermissionRequest req){
                if(req==mediaRequest)mediaRequest=null;
            }
            @Override public boolean onShowFileChooser(WebView view,android.webkit.ValueCallback<Uri[]> callback,FileChooserParams params){
                if(!pageReady||view.getUrl()==null||!isGamePage(Uri.parse(view.getUrl()))||qrPick!=null)return false;
                qrPick=callback;
                try{
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(java.util.Arrays.asList(params.getAcceptTypes()).contains("application/octet-stream")?"*/*":java.util.Arrays.asList(params.getAcceptTypes()).contains("audio/*")?"audio/*":"image/*"),416);
                }catch(ActivityNotFoundException e){qrPick=null;callback.onReceiveValue(null);}
                return true;
            }
        });
        game.addJavascriptInterface(new OrchardDevice(), "OrchardDevice");
        setContentView(game);
        game.loadUrl("https://" + HOST + GAME_PATH);
        connectFoldingListener();
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        pearl.foreground(true);
        if (wantsAudio) requestGameAudio();
        if (pageReady) notifyGame("orchardPerformanceChanged", "");
    }

    @Override
    protected void onPause() {
        foreground = false;
        pearl.foreground(false);
        releaseGameAudio();
        if (speech != null) speech.stop();
        super.onPause();
    }

    private void releaseGameAudio() {
        if (audioManager == null) return;
        if (android.os.Build.VERSION.SDK_INT >= 26 && focusRequest != null) {
            audioManager.abandonAudioFocusRequest(focusRequest);
            focusRequest = null;
        } else if (focusHeld) audioManager.abandonAudioFocus(audioChange);
        focusHeld = false;
        if (pageReady) notifyGame("orchardAudioFocus", "pause");
    }

    private void requestGameAudio() {
        if (!foreground || !wantsAudio || focusHeld || audioManager == null) return;
        int result;
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                .setWillPauseWhenDucked(true)
                .setOnAudioFocusChangeListener(audioChange, new Handler(getMainLooper())).build();
            result = audioManager.requestAudioFocus(focusRequest);
        } else {
            result = audioManager.requestAudioFocus(audioChange, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }
        focusHeld = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        if (pageReady) notifyGame("orchardAudioFocus", focusHeld ? "gain" : "pause");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        shortcut = intent.getStringExtra(WIDGET_ACTION);
        deliverShortcut();
    }

    private void deliverShortcut() {
        if (!pageReady || shortcut == null || !shortcut.matches("resume|daily|route:(main|p[0-9a-z-]{1,32}):[a-z]{1,16}:[1-9]\\d{0,4}")) return;
        notifyGame("orchardShortcut", shortcut);
        shortcut = null;
        getIntent().removeExtra(WIDGET_ACTION);
    }

    private void speakIfReady() {
        if (!voiceReady || !foreground || !focusHeld || queuedCheer == null || speech.getVoices() == null) return;
        String text = queuedCheer;
        queuedCheer = null;
        Voice fallback = null;
        Voice preferred = null;
        for (Voice voice : speech.getVoices()) {
            if (voice.isNetworkConnectionRequired() || !cheerLanguage.equals(voice.getLocale().getLanguage())) continue;
            if (fallback == null) fallback = voice;
            if(voice.getName().equals(announcer)){preferred=voice;break;}
            boolean feminine=voice.getName().matches("(?i).*(female|samantha|zira|susan|karen|aria).*");
            boolean masculine=!feminine&&voice.getName().matches("(?i).*(male|david|daniel|james).*");
            if((announcer.equals("deep")&&masculine)||(!announcer.equals("deep")&&feminine))preferred=voice;
        }
        if (fallback == null || speech.setVoice(preferred != null ? preferred : fallback) != TextToSpeech.SUCCESS) return;
        speech.setPitch(pitch);speech.setSpeechRate(rate);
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

    private void connectFoldingListener() {
        try {
            Class<?> provider = Class.forName("androidx.window.extensions.WindowExtensionsProvider");
            Object extensions = provider.getMethod("getWindowExtensions").invoke(null);
            Class<?> api = Class.forName("androidx.window.extensions.WindowExtensions");
            Object component = api.getMethod("getWindowLayoutComponent").invoke(extensions);
            if (component == null) return;
            Class<?> layout = Class.forName("androidx.window.extensions.layout.WindowLayoutComponent");
            Class<?> listenerType;
            Method add;
            try {
                listenerType = Class.forName("androidx.window.extensions.core.util.function.Consumer");
                add = layout.getMethod("addWindowLayoutInfoListener", Context.class, listenerType);
            } catch (ClassNotFoundException | NoSuchMethodException older) {
                if (android.os.Build.VERSION.SDK_INT < 24) return;
                listenerType = Class.forName("java.util.function.Consumer");
                add = layout.getMethod("addWindowLayoutInfoListener", Activity.class, listenerType);
            }
            Method remove = layout.getMethod("removeWindowLayoutInfoListener", listenerType);
            Object listener = Proxy.newProxyInstance(getClassLoader(), new Class<?>[]{listenerType}, (proxy, method, args) -> {
                switch (method.getName()) {
                    case "accept":
                        handleLayout(args[0]);
                        return null;
                    case "hashCode":
                        return System.identityHashCode(proxy);
                    case "equals":
                        return proxy == args[0];
                    default:
                        return "Fruit Rush folding listener";
                }
            });
            add.invoke(component, this, listener);
            foldingComponent = component;
            foldingListener = listener;
            removeFoldingListener = remove;
        } catch (ReflectiveOperationException | RuntimeException | LinkageError ignored) {
            // Standard layout and the manual tabletop choice both remain available.
        }
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration config) {
        super.onConfigurationChanged(config);
        if (game != null) {
            game.requestLayout();
            game.invalidate();
            if (pageReady) notifyGame("designsPosture", posture);
        }
    }

    private void handleLayout(Object info) {
        try {
            Class<?> layoutInfo = Class.forName("androidx.window.extensions.layout.WindowLayoutInfo");
            Object entries = layoutInfo.getMethod("getDisplayFeatures").invoke(info);
            if (!(entries instanceof Iterable)) return;
            Class<?> featureType = Class.forName("androidx.window.extensions.layout.FoldingFeature");
            int halfOpened = featureType.getField("STATE_HALF_OPENED").getInt(null);
            boolean tabletop = false;
            boolean book = false;
            for (Object feature : (Iterable<?>) entries) {
                if (!featureType.isInstance(feature)) continue;
                Rect hinge = (Rect) featureType.getMethod("getBounds").invoke(feature);
                int state = (Integer) featureType.getMethod("getState").invoke(feature);
                if (hinge != null && hinge.height() > hinge.width() && state == halfOpened) book = true;
                if (hinge != null && hinge.width() > hinge.height() && state == halfOpened) tabletop = true;
            }
            final String next = tabletop ? "tabletop" : book ? "book" : "flat";
            runOnUiThread(() -> {
                posture = next;
                if (pageReady) notifyGame("designsPosture", posture);
            });
        } catch (ReflectiveOperationException | RuntimeException | LinkageError ignored) {
            // A fold posture is optional.
        }
    }

    private File stagedVideo() {
        return new File(getCacheDir(), "pending-fruit-rush-replay.webm");
    }

    private File stagedHighlight() {
        return new File(getCacheDir(), "pending-fruit-rush-highlight.gif");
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
            if(request==SAVE_VOICE){clearVoice();notifyGame("voiceFile26", "No document provider is available.");return;}
            notifyGame("fruitBackupStatus", "No document provider is available.");
        }
    }

    private PearlDevice pearl;
    private android.webkit.ValueCallback<Uri[]> qrPick;
    private OrchardRace room;
    private volatile OrchardMontage montage;
    private File mp4(){ return new File(getCacheDir(),"pending-market-montage.mp4"); }
    private volatile boolean voicePending;
    private volatile int voiceBytes;
    private File voiceFile(){return new File(getCacheDir(),"encrypted-voice-pack.frv");}
    private void clearVoice(){voiceFile().delete();voiceBytes=0;voicePending=false;}
    private final class OrchardDevice {
        @JavascriptInterface public synchronized boolean voiceBegin(int length){
            if(voicePending||length<55||length>MAX_VIDEO_BYTES)return false;
            clearVoice();voiceBytes=length;return true;
        }
        @JavascriptInterface public synchronized boolean voiceBlock(String chunk){
            if(voicePending||voiceBytes<55||chunk==null||chunk.length()>32768)return false;
            try{
                byte[] buf=Base64.decode(chunk,Base64.NO_WRAP);
                if(voiceFile().length()+buf.length>voiceBytes)return false;
                try(OutputStream out=new FileOutputStream(voiceFile(),true)){out.write(buf);}
                return true;
            }catch(IOException|IllegalArgumentException e){return false;}
        }
        @JavascriptInterface public synchronized void voiceCancel(){if(!voicePending)clearVoice();}
        @JavascriptInterface public synchronized boolean voiceFinish(){
            if(voicePending||voiceBytes<55||voiceFile().length()!=voiceBytes)return false;
            voicePending=true;
            runOnUiThread(()->openPicker(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
                .putExtra(Intent.EXTRA_TITLE,"Fruit-Rush-Voices.frv"),SAVE_VOICE));
            return true;
        }
        @JavascriptInterface public void rooms(boolean on){runOnUiThread(()->pearl.discover(on));}
        @JavascriptInterface public void display(boolean tilt,int cap){runOnUiThread(()->pearl.set(tilt,cap));}
        @JavascriptInterface
        public synchronized void raceOpen(String address){
            if(address==null || address.length()>40)return;
            raceClose();
            room=new OrchardRace(message->{
                if(message.startsWith("room:")){
                    int port=Integer.parseInt(message.split("[:#]")[2]);runOnUiThread(()->pearl.announce(port));
                }else if(message.equals("paired")||message.equals("closed"))runOnUiThread(()->pearl.announce(0));
                notifyGame("marketPacket",message);
            });
            room.open(address);
        }
        @JavascriptInterface
        public synchronized void raceSend(String message){ if(room!=null)room.send(message); }
        @JavascriptInterface
        public synchronized void raceClose(){if(room!=null)room.close();room=null;runOnUiThread(()->pearl.announce(0));}
        @JavascriptInterface
        public boolean canFilm60(int w,int h){return OrchardMontage.can60(w,h);}
        @JavascriptInterface public synchronized boolean filmStart(int w,int h,int frames,String song,boolean fast,String speech){
            abortMontage();
            try{montage=new OrchardMontage(mp4(),w,h,frames,song,fast,speech);return true;}
            catch(IOException|RuntimeException e){abortMontage();return false;}
        }
        @JavascriptInterface
        public synchronized boolean beginMontage(int w,int h,int frames,String song){
            abortMontage();
            try{montage=new OrchardMontage(mp4(),w,h,frames,song);return true;}
            catch(IOException|RuntimeException e){abortMontage();return false;}
        }
        @JavascriptInterface
        public synchronized boolean montageFrame(String jpeg){
            if(montage==null)return false;
            try{montage.append(jpeg);return true;}
            catch(IOException|RuntimeException e){abortMontage();return false;}
        }
        @JavascriptInterface
        public synchronized void abortMontage(){
            if(montage!=null)montage.close();
            montage=null;
            mp4().delete();
        }
        @JavascriptInterface
        public synchronized boolean endMontage(){
            if(montage==null)return false;
            try{
                montage.finish();montage.close();montage=null;
                if(mp4().length()<256||mp4().length()>MAX_VIDEO_BYTES)throw new IOException();
                runOnUiThread(()->openPicker(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("video/mp4")
                    .putExtra(Intent.EXTRA_TITLE,"Fruit-Rush-Montage.mp4"),SAVE_MP4));
                return true;
            }catch(IOException|RuntimeException e){abortMontage();return false;}
        }

        @JavascriptInterface
        public void audioFocus(boolean enabled, boolean pause) {
            runOnUiThread(() -> {
                wantsAudio = enabled;
                pauseWhenDucked = pause;
                if (enabled) requestGameAudio();
                else releaseGameAudio();
            });
        }

        @JavascriptInterface
        public void saveHighlight(String encoded) {
            if (encoded == null || encoded.length() > 6000000) return;
            try {
                byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
                if (bytes.length <= 6 || bytes.length > MAX_BACKUP_BYTES ||
                        !"GIF89a".equals(new String(bytes, 0, 6, StandardCharsets.US_ASCII))) return;
                try (OutputStream out = new FileOutputStream(stagedHighlight())) { out.write(bytes); }
            } catch (IOException | IllegalArgumentException error) {
                notifyGame("fruitHighlightStatus", "The replay could not be prepared.");
                return;
            }
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .setType("image/gif").addCategory(Intent.CATEGORY_OPENABLE);
                intent.putExtra(Intent.EXTRA_TITLE, "Fruit-Rush-Highlight.gif");
                openPicker(intent, SAVE_HIGHLIGHT);
            });
        }

        @JavascriptInterface
        public boolean lowMemoryDevice() {
            android.app.ActivityManager manager = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
            return manager != null && manager.isLowRamDevice();
        }

        @JavascriptInterface
        public boolean isPowerSaving() {
            PowerManager manager = getSystemService(PowerManager.class);
            return manager != null && manager.isPowerSaveMode();
        }

        @JavascriptInterface
        public void saveReplayVideo(String encoded) {
            if (encoded == null || encoded.length() > 6000000) return;
            try {
                byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
                if (bytes.length < 5 || bytes.length > MAX_BACKUP_BYTES || bytes[0] != 0x1a ||
                        bytes[1] != 0x45 || bytes[2] != (byte) 0xdf || bytes[3] != (byte) 0xa3) return;
                try (OutputStream out = new FileOutputStream(stagedVideo())) { out.write(bytes); }
            } catch (IOException | IllegalArgumentException error) {
                notifyGame("fruitHighlightStatus", "The replay video could not be prepared.");
                return;
            }
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .setType("video/webm").addCategory(Intent.CATEGORY_OPENABLE);
                intent.putExtra(Intent.EXTRA_TITLE, "Fruit-Rush-Replay.webm");
                openPicker(intent, SAVE_VIDEO);
            });
        }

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
        public boolean hasCloudSave(String profile) {
            return cloudUri(profile) != null;
        }

        @JavascriptInterface
        public void linkCloudSave(String profile, boolean existing) {
            if (!validCloudProfile(profile)) return;
            runOnUiThread(() -> {
                if (selectingCloudProfile != null) return;
                selectingCloudProfile = profile;
                Intent picker = new Intent(existing ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
                picker.setType("application/json").addCategory(Intent.CATEGORY_OPENABLE);
                picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
                        Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                if (!existing) picker.putExtra(Intent.EXTRA_TITLE, "Fruit-Rush-" + profile + ".json");
                try {
                    startActivityForResult(picker, LINK_CLOUD);
                } catch (ActivityNotFoundException ignored) {
                    selectingCloudProfile = null;
                    notifyGame("journeyCloudStatus", "No cloud document provider is available.");
                }
            });
        }

        @JavascriptInterface
        public void readCloudSave(String profile) {
            compareCloud(profile);
        }

        @JavascriptInterface
        public void writeCloudSave(String profile, String contents) {
            Uri uri = cloudUri(profile);
            if (uri == null || contents == null) return;
            byte[] update = contents.getBytes(StandardCharsets.UTF_8);
            if (update.length > MAX_BACKUP_BYTES) {
                notifyGame("journeyCloudStatus", "This backup is too large.");
                return;
            }
            cloudIo.execute(() -> {
                try {
                    String key = profile + ":" + uri;
                    if (!key.equals(comparedCloudKey) || !Arrays.equals(comparedCloudDigest, digest(readCloud(uri)))) {
                        notifyGame("journeyCloudStatus", "The linked file changed. Compare it again before saving.");
                        return;
                    }
                    comparedCloudKey = null;
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException("Linked backup unavailable");
                        out.write(update);
                    }
                    noteCloudDigest(profile, uri, digest(update));
                    notifyGame("journeyCloudStatus", "Profile saved to the linked file.");
                } catch (IOException | SecurityException error) {
                    notifyGame("journeyCloudStatus", "The document provider could not save this profile.");
                }
            });
        }

        @JavascriptInterface
        public void gameFullyDrawn() {
            runOnUiThread(() -> reportFullyDrawn());
        }

        @JavascriptInterface
        public void pinRoute(String profile, String mode, int level) {
            if (!validCloudProfile(profile) || mode == null || !mode.matches("[a-z]{1,16}") || level < 1 || level > 10000) return;
            if (android.os.Build.VERSION.SDK_INT < 26) {
                notifyGame("valleyPinStatus", "Home shortcuts require Android 8 or later.");
                return;
            }
            runOnUiThread(() -> {
                ShortcutManager manager = getSystemService(ShortcutManager.class);
                if (manager == null || !manager.isRequestPinShortcutSupported()) {
                    notifyGame("valleyPinStatus", "This launcher does not accept pinned shortcuts.");
                    return;
                }
                Intent target = new Intent(FruitRushActivity.this, FruitRushActivity.class)
                        .setAction(Intent.ACTION_VIEW)
                        .putExtra(WIDGET_ACTION, "route:" + profile + ":" + mode + ":" + level);
                ShortcutInfo shortcut = new ShortcutInfo.Builder(FruitRushActivity.this, profile + "-" + mode + "-" + level)
                        .setShortLabel("Fruit Rush " + level)
                        .setLongLabel("Fruit Rush · " + mode + " · " + level)
                        .setIcon(Icon.createWithResource(FruitRushActivity.this, R.drawable.fruit_rush))
                        .setIntent(target)
                        .build();
                try {
                    boolean requested = manager.requestPinShortcut(shortcut, null);
                    notifyGame("valleyPinStatus", requested ? "Confirm the shortcut in your launcher." : "The launcher could not pin this route.");
                } catch (IllegalStateException error) {
                    notifyGame("valleyPinStatus", "Open Fruit Rush in the foreground to pin a route.");
                }
            });
        }

        @JavascriptInterface
        public void checkCloudSave(String profile) {
            Uri uri = cloudUri(profile);
            if (uri == null) return;
            cloudIo.execute(() -> {
                try {
                    String revision = cloudFiles().getString("revision:" + profile + ":" + uri, "");
                    String current = Base64.encodeToString(digest(readCloud(uri)), Base64.NO_WRAP);
                    notifyGame("valleyCloudChanged", revision.isEmpty() || !revision.equals(current) ? "changed" : "current");
                } catch (IOException | SecurityException ignored) {
                    // The linked file is still available from Save and transfer for an explicit retry.
                }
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
        public int thermalForecast() {
            if (android.os.Build.VERSION.SDK_INT < 30) return -1;
            PowerManager manager = getSystemService(PowerManager.class);
            if (manager == null) return -1;
            try {
                float usage = manager.getThermalHeadroom(15);
                return Float.isNaN(usage) ? -1 : Math.round(usage * 100);
            } catch (RuntimeException error) {
                return -1;
            }
        }

        @JavascriptInterface
        public int thermalStatus() {
            if (android.os.Build.VERSION.SDK_INT < 29) return 0;
            PowerManager manager = getSystemService(PowerManager.class);
            return manager == null ? 0 : manager.getCurrentThermalStatus();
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
        public void listCheerVoices(){runOnUiThread(()->initVoices());}
        @JavascriptInterface public void stopCheer(){runOnUiThread(()->{queuedCheer=null;if(speech!=null)speech.stop();});}
        @JavascriptInterface public void cheerStyle(String name,double tone,double speed){
            if(name==null||name.length()>170||!Double.isFinite(tone)||!Double.isFinite(speed))return;
            runOnUiThread(()->{
                announcer=name;
                pitch=(float)Math.max(.55,Math.min(1.65,tone));
                rate=(float)Math.max(.6,Math.min(1.55,speed));
            });
        }
        @JavascriptInterface
        public void cheerLocalized(String phrase, String language, double volume) {
            final boolean luganda = "lg".equals(language);
            final String text;
            switch (phrase) {
                case "Sweet match!": text=luganda?"Okwataganya okulungi!":phrase;break;
                case "Excellent work!": text=luganda?"Okoze bulungi nnyo!":phrase;break;
                case "What a combo!": text=luganda?"Bibadde birungi nnyo!":phrase;break;
                case "Incredible harvest!": text=luganda?"Amakungula amalungi!":phrase;break;
                case "You did it!": text=luganda?"Okikoze!":phrase;break;
                case "Level complete!": text=luganda?"Omutendera guwedde!":phrase;break;
                case "Sweet cascade!": text = luganda ? "Okoze bulungi!" : phrase; break;
                case "Brilliant harvest!": text = luganda ? "Ebibala bingi!" : phrase; break;
                case "Orchard complete. Excellent!": text = luganda ? "Okoze bulungi nnyo!" : phrase; break;
                case "Swap three matching fruits.": text = luganda ? "Gatta ebibala bisatu ebifaanagana." : phrase; break;
                case "Last move victory!": text=luganda?"Owangudde ku mulundi ogusembayo!":phrase;break;
                case "Perfect harvest!": text=luganda?"Amakungula agatuukiridde!":phrase;break;
                case "Guardian defeated!": text=luganda?"Owangudde omukuumi!":phrase;break;
                case "A thousand levels conquered!": text=luganda?"Owangudde emitendera lukumi!":phrase;break;
                default: return;
            }
            runOnUiThread(() -> {
                queuedCheer = text;
                cheerLanguage = luganda ? "lg" : "en";
                cheerVolume = Double.isFinite(volume) ? (float) Math.max(0, Math.min(1, volume)) : 0.5f;
                initVoices();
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

    private static boolean validCloudProfile(String profile) {
        return profile != null && profile.matches("main|p[0-9a-z-]{1,32}");
    }

    private SharedPreferences cloudFiles() {
        return getSharedPreferences("fruit-rush-linked-profiles", MODE_PRIVATE);
    }

    private Uri cloudUri(String profile) {
        if (!validCloudProfile(profile)) return null;
        String saved = cloudFiles().getString(profile, null);
        return saved == null ? null : Uri.parse(saved);
    }

    private void noteCloudDigest(String profile, Uri uri, byte[] checksum) {
        cloudFiles().edit().putString("revision:" + profile + ":" + uri,
                Base64.encodeToString(checksum, Base64.NO_WRAP)).apply();
    }

    private byte[] readCloud(Uri uri) throws IOException {
        try (InputStream in = getContentResolver().openInputStream(uri);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            if (in == null) throw new IOException("Linked backup unavailable");
            copyBackup(in, out);
            return out.toByteArray();
        }
    }

    private static byte[] digest(byte[] content) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(content);
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    private void compareCloud(String profile) {
        Uri uri = cloudUri(profile);
        if (uri == null) return;
        cloudIo.execute(() -> {
            comparedCloudKey = null;
            try {
                byte[] existing = readCloud(uri);
                comparedCloudDigest = digest(existing);
                comparedCloudKey = profile + ":" + uri;
                noteCloudDigest(profile, uri, comparedCloudDigest);
                notifyGame("valleyCloudChanged", "current");
                notifyGame("journeyCloudCompared", new String(existing, StandardCharsets.UTF_8));
            } catch (IOException | SecurityException error) {
                notifyGame("journeyCloudStatus", "The linked file could not be read. Relink it if access changed.");
            }
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent returned) {
        super.onActivityResult(request, result, returned);
        if(request==SAVE_VOICE){
            final Uri dest=result==RESULT_OK&&returned!=null?returned.getData():null;
            if(!voicePending||dest==null||!"content".equals(dest.getScheme())){
                clearVoice();notifyGame("voiceFile26","Export cancelled.");return;
            }
            new Thread(()->{
                try{
                    try(InputStream in=new java.io.FileInputStream(voiceFile());OutputStream out=getContentResolver().openOutputStream(dest,"wt")){
                        if(out==null)throw new IOException();
                        copyFile(in,out,MAX_VIDEO_BYTES);
                    }
                    notifyGame("voiceFile26","Encrypted voice backup saved.");
                }catch(IOException|SecurityException e){notifyGame("voiceFile26","Backup could not be written.");}
                finally{clearVoice();}
            },"fruit-voice-save").start();
            return;
        }
        if(request==416){
            if(qrPick!=null){
                Uri uri=result==RESULT_OK&&returned!=null?returned.getData():null;
                boolean allowed=uri!=null&&"content".equals(uri.getScheme());
                qrPick.onReceiveValue(allowed?new Uri[]{uri}:null);qrPick=null;
            }
            return;
        }
        if (request == LINK_CLOUD) {
            String profile = selectingCloudProfile;
            selectingCloudProfile = null;
            if (result != RESULT_OK || returned == null || returned.getData() == null || !validCloudProfile(profile)) return;
            Uri uri = returned.getData();
            int permission = returned.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            try {
                getContentResolver().takePersistableUriPermission(uri, permission);
                cloudFiles().edit().putString(profile, uri.toString()).apply();
                compareCloud(profile);
            } catch (SecurityException error) {
                notifyGame("journeyCloudStatus", "This provider cannot keep a link to the file.");
            }
            return;
        }
        if (request != SAVE_BACKUP && request != OPEN_BACKUP && request != SAVE_HIGHLIGHT && request != SAVE_VIDEO && request != SAVE_MP4) return;
        Uri location = returned == null ? null : returned.getData();
        if (result != RESULT_OK || location == null) {
            if (request == SAVE_BACKUP) stagedBackup().delete();
            if (request == SAVE_HIGHLIGHT) stagedHighlight().delete();
            if (request == SAVE_VIDEO) stagedVideo().delete();
            if (request == SAVE_MP4) mp4().delete();
            return;
        }

        new Thread(() -> {
            try {
                if (request == SAVE_BACKUP || request == SAVE_HIGHLIGHT || request == SAVE_VIDEO || request == SAVE_MP4) {
                    File staged = request == SAVE_MP4 ? mp4() : request == SAVE_BACKUP ? stagedBackup() : request == SAVE_VIDEO ? stagedVideo() : stagedHighlight();
                    try (InputStream in = new FileInputStream(staged);
                         OutputStream out = getContentResolver().openOutputStream(location, "wt")) {
                        if (out == null) throw new IOException("Backup file unavailable");
                        copyFile(in,out,request==SAVE_MP4?MAX_VIDEO_BYTES:MAX_BACKUP_BYTES);
                    }
                    if (request == SAVE_VIDEO || request == SAVE_MP4) notifyGame("fruitHighlightStatus", "Replay video saved.");
                    else if (request == SAVE_HIGHLIGHT) notifyGame("fruitHighlightStatus", "Replay GIF saved.");
                    else notifyGame("fruitBackupStatus", "Backup saved.");
                } else {
                    try (InputStream in = getContentResolver().openInputStream(location);
                         ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                        if (in == null) throw new IOException("Backup file unavailable");
                        copyBackup(in, out);
                        notifyGame("fruitBackupReceived", new String(out.toByteArray(), StandardCharsets.UTF_8));
                    }
                }
            } catch (IOException | SecurityException ignored) {
                notifyGame(request == SAVE_HIGHLIGHT || request == SAVE_VIDEO || request == SAVE_MP4 ? "fruitHighlightStatus" : "fruitBackupStatus",
                    "The document provider could not complete this transfer.");
            } finally {
                if (request == SAVE_BACKUP) stagedBackup().delete();
                if (request == SAVE_HIGHLIGHT) stagedHighlight().delete();
                if (request == SAVE_VIDEO) stagedVideo().delete();
            if (request == SAVE_MP4) mp4().delete();
            }
        }, "fruit-rush-backup").start();
    }

    private static void copyBackup(InputStream in, OutputStream out) throws IOException {
        copyFile(in,out,MAX_BACKUP_BYTES);
    }
    private static void copyFile(InputStream in, OutputStream out,int limit) throws IOException {
        byte[] buffer = new byte[8192];
        int total = 0;
        for (int count; (count = in.read(buffer)) != -1; ) {
            total += count;
            if (total > limit) throw new IOException("Backup file too large");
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
        releaseGameAudio();
        if (removeFoldingListener != null) {
            try { removeFoldingListener.invoke(foldingComponent, foldingListener); }
            catch (ReflectiveOperationException | RuntimeException ignored) {}
        }
        if(mediaRequest!=null){mediaRequest.deny();mediaRequest=null;}
        pearl.release();
        if(qrPick!=null)qrPick.onReceiveValue(null);
        if(room!=null)room.close();
        if(montage!=null)montage.close();
        cloudIo.shutdown();
        if (speech != null) speech.shutdown();
        game.destroy();
        super.onDestroy();
    }
}
