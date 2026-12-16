package com.haruna.fruitrush.smoke;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;

public final class UpgradeSmoke extends Instrumentation {
    private WebView game;

    @Override
    public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        start();
    }

    @Override
    public void onStart() {
        Bundle result = new Bundle();
        try {
            android.util.Log.i("FruitRushTest","Testing save import, profiles and timed game");
            testUpgrade();
            android.util.Log.i("FruitRushTest","Testing Compact video");
            verifyMontage(512,512,12);
            android.util.Log.i("FruitRushTest","Testing Full HD video");
            verifyMontage(1920,1080,6);
            result.putString("stream", "Fruit Rush smoke passed: v1.14 save restore, profile isolation, dashboard trials, hint arrow, playable lesson, reward vault, offline personalised art, money glow and all three editions, automatic demo, four rewards, timed clear, next briefing, timeout and move exhaustion with automatic advance, voice track, compact and 1920x1080 H.264 + AAC montage.\n");
            finish(Activity.RESULT_OK, result);
        } catch (Exception | AssertionError error) {
            result.putString("stream", "Fruit Rush smoke failed: " + error + "\n");
            finish(Activity.RESULT_CANCELED, result);
        }
    }

    private void testUpgrade() throws Exception {
        Intent launch = new Intent().setClassName(getTargetContext().getPackageName(), "com.haruna.fruitrush.FruitRushActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Activity activity = startActivitySync(launch);
        runOnMainSync(() -> game = locateWebView(activity.getWindow().getDecorView()));
        if (game == null) throw new AssertionError("Game WebView missing");

        await("initial Home", "document.getElementById('home')?.open");
        evaluate("window.testFruit=new Image();testFruit.src='fruit-560-8.webp'");
        await("Pineapple texture decoded", "testFruit.naturalWidth===560 && testFruit.naturalHeight===560");
        evaluate("testFruit.src='fruit-864-10-ripe.webp'");
        await("Ripe jackfruit texture decoded","testFruit.naturalWidth===864");
        testVoiceArchive(activity);
        click("home-backup");
        String fixture = "{\"format\":\"Fruit Rush\",\"version\":1,\"savedAt\":\"2026-12-14T12:00:00.000Z\"," +
                "\"progress\":{\"1\":3},\"supplies\":{\"water\":2,\"settings\":{\"timed\":false,\"effects\":false}," +
                "\"journal\":{\"coins\":29,\"scores\":{\"1\":310},\"coinClaims\":[\"campaign:1\"]}},\"run\":null}";
        evaluate("window.fruitBackupReceived(" + JSONObject.quote(fixture) + ")");
        await("save comparison", "!document.getElementById('backup-comparison').hidden");
        click("backup-confirm");
        await("v1.14 progress restored", "typeof progress !== 'undefined' && progress[1] === 3 && journal.coins === 29 && document.getElementById('home').open");

        click("home-harvest");
        click("harvest-profile-new");
        await("new profile clean", "typeof profileBook !== 'undefined' && profileBook.active !== 'main' && " +
                "Object.keys(progress).length === 0 && journal.coins === 0 && document.getElementById('home').open");
        click("home-harvest");
        evaluate("document.getElementById('harvest-profile').value = 'main'; document.getElementById('harvest-profile').dispatchEvent(new Event('change'))");
        await("original profile kept", "typeof profileBook !== 'undefined' && profileBook.active === 'main' && progress[1] === 3 && document.getElementById('home').open");
        click("prize-open");
        await("empty reward vault", "document.getElementById('prize-vault').open && " +
                "document.getElementById('prize-trades').children.length===4 && Object.values(journal.treasure).every(n=>n===0)");
        await("offline personalised art", "window.prizeShow?.mint.ready && journal.mint==='pearl'");
        await("bright money glow", "journal.mintGlow==='bright' && document.body.dataset.mintGlow==='bright' && " +
                "getComputedStyle(document.querySelector('#mint-zoom canvas')).filter.includes('drop-shadow')");
        click("mint-royal");
        await("royal coin", "journal.mint==='royal'");
        click("mint-fruit");
        await("fruit coin", "journal.mint==='fruit'");
        click("mint-pearl");
        click("mint-zoom");
        await("pearl close-up", "document.getElementById('mint-large').open && journal.mint==='pearl' && " +
                "document.querySelector('#mint-large canvas').getContext('2d').getImageData(230,245,1,1).data[3]>200");
        click("mint-close");
        click("prize-demo");
        await("bonus demonstration", "document.getElementById('prize-stage').open && document.getElementById('prize-stage').dataset.total==='6'");
        click("prize-skip");
        await("preview leaves wallet unchanged", "!document.getElementById('prize-stage').open && Object.values(journal.treasure).every(n=>n===0)");
        click("prize-close");
        click("h27-open");
        await("fruit studio", "document.getElementById('h27').open && document.querySelectorAll('#h27-picker button').length===15");
        click("h27-pick-14");
        await("citrus lighting", "document.getElementById('h27-art').getContext('2d').getImageData(450,280,1,1).data[3]>0");
        click("h27-fx");
        await("star pulse controls", "document.getElementById('h27-pulse').options.length===4");
        click("h27-close");
        click("home-play");
        await("timed board", "!document.getElementById('level-clock').hidden && activeRun.deadline > Date.now()");
        await("live win trials", "document.getElementById('dash-win').textContent.includes('24 trials') && " +
                "document.getElementById('dash-percent').textContent==='0%'");
        click("dash-show");
        await("direction arrow", "!document.getElementById('dash-arrow').hidden && hinted.length===2 && state.swaps===0");
        click("dash-how");
        await("playable lesson", "document.getElementById('dash-dialog').open && !document.getElementById('dash-lesson').hidden");
        evaluate("document.querySelectorAll('#demo-grid button')[1].click();document.querySelectorAll('#demo-grid button')[5].click()");
        await("lesson preserved moves", "document.querySelectorAll('#demo-grid .demo-match').length===3 && state.swaps===0 && state.moves===27");
        evaluate("window.beforeReturn=activeRun.deadline;document.getElementById('dash-back').click();");
        await("resume dashboard", "!document.getElementById('dash-dialog').open && activeRun.deadline>window.beforeReturn && activeRun.deadline>Date.now()");
        JSONArray moves = new JSONArray(evaluate("level.solution"));
        for (int index = 0; index < moves.length(); index++) {
            if ("true".equals(evaluate("document.getElementById('result').open"))) break;
            JSONArray pair = moves.getJSONArray(index);
            evaluate("document.querySelectorAll('#board .cell')[" + pair.getInt(0) + "].click(); " +
                    "document.querySelectorAll('#board .cell')[" + pair.getInt(1) + "].click()");
            await("animated move " + (index+1) + " settled", "!busy && state.swaps===" + (index+1));
        }
        await("timed Review", "document.getElementById('result').open && progress[2] > 0 && !document.getElementById('review-time').hidden");
        await("four saved rewards and finished receipt", "Object.values(journal.treasure).every(n=>n>0) && activeRun.bonusPaid && " +
                "!document.getElementById('prize-receipt').hidden && document.getElementById('prize-review').children.length===4");
        await("full campaign move floor", "level.full && state.swaps >= 10 && finished");
        click("result-play");
        await("next level waits at preview", "finished && level.number===2 && pendingMission.id===3 && document.getElementById('briefing').open");
        click("brief-play");
        await("fresh timed board", "level.number===3 && state.swaps===0 && activeRun.deadline>Date.now() && !finished");
        evaluate("activeRun.deadline = Date.now()-1");
        await("expired attempt closed", "finished && activeRun.expired && document.getElementById('result').open && !progress[3]");
        await("automatic next after timeout", "level.number===4 && unlocked===4 && !finished && state.swaps===0 && " +
                "activeRun.deadline>Date.now() && state.moves===23 && !document.querySelector('dialog[open]')");
        evaluate("window.crateMiss=(async()=>{for(let i=0;i<23 && !finished;i++){" +
                "const move=engine.legalMoves(state.board).find(pair=>{const t=engine.cloneState(state);" +
                "return engine.play(t,...pair)&&t.broken===0;});if(!move)return;await trySwap(...move);}})();true");
        await("zero moves closes board", "finished && !activeRun.expired && !progress[4] && state.moves===0 && " +
                "state.swaps===23 && !canExtend() && document.getElementById('result').open");
        await("automatic next after zero moves", "level.number===5 && unlocked===5 && !finished && state.swaps===0 && " +
                "activeRun.deadline>Date.now() && state.moves===21 && !progress[3] && !progress[4] && " +
                "!document.querySelector('dialog[open]')");
    }

    private void verifyMontage(int width,int height,int count) throws Exception {
        java.io.File file=new java.io.File(getTargetContext().getCacheDir(),"test-export.mp4");
        Class<?> type=getTargetContext().getClassLoader().loadClass("com.haruna.fruitrush.OrchardMontage");
        java.lang.reflect.Constructor<?> factory=type.getDeclaredConstructor(java.io.File.class,int.class,int.class,int.class,String.class,boolean.class,String.class);
        factory.setAccessible(true);
        java.lang.reflect.Method append=type.getDeclaredMethod("append",String.class), finish=type.getDeclaredMethod("finish");
        append.setAccessible(true);finish.setAccessible(true);
        byte[] mono=new byte[12000];
        for(int i=0;i<6000;i++){
            short sample=(short)(6500*Math.sin(i*0.12));mono[2*i]=(byte)sample;mono[2*i+1]=(byte)(sample>>8);
        }
        String narration=android.util.Base64.encodeToString(mono,android.util.Base64.NO_WRAP);
        try(java.io.Closeable movie=(java.io.Closeable)factory.newInstance(file,width,height,count,width==512?"off":"sun",false,narration)){
            for(int index=0;index<count;index++){
                String jpeg=evaluate("(()=>{const c=document.createElement('canvas'); c.width="+width+";c.height="+height+"; const ctx=c.getContext('2d');ctx.drawImage(FruitArt.sprite("+(index%4+11)+"),0,0,c.width,c.height); return c.toDataURL('image/jpeg').split(',')[1];})()");
                append.invoke(movie,new JSONArray("["+jpeg+"]").getString(0));
            }
            finish.invoke(movie);
        }catch(java.lang.reflect.InvocationTargetException failure){throw new AssertionError(failure.getCause());}
        android.media.MediaExtractor tracks=new android.media.MediaExtractor();
        try{
            tracks.setDataSource(file.getPath());
            boolean video=false,audio=false;
            for(int t=0;t<tracks.getTrackCount();t++){
                String mime=tracks.getTrackFormat(t).getString(android.media.MediaFormat.KEY_MIME);
                if("video/avc".equals(mime)){
                    android.media.MediaFormat fmt=tracks.getTrackFormat(t);
                    if(fmt.getInteger("width")!=width||fmt.getInteger("height")!=height)throw new AssertionError("Unexpected movie dimensions");
                    video=true;
                }audio|="audio/mp4a-latm".equals(mime);
            }
            if(!video||!audio)throw new AssertionError("Missing video or music");
        }finally{tracks.release();file.delete();}
    }

    // Exercise the Android bridge and the encrypted file using only synthetic
    // bytes. The external document provider stays entirely under player control.
    private void testVoiceArchive(Activity activity) throws Exception {
        java.io.File f=new java.io.File(activity.getCacheDir(),"encrypted-voice-pack.frv");
        try{
            evaluate("window.archiveTest=false;(async()=>{const pass=crypto.getRandomValues(new Uint32Array(4)).join('-');"+
                "const bytes=new Uint8Array(32111);crypto.getRandomValues(bytes);"+
                "const clip=new Blob([bytes],{type:'audio/wav'});"+
                "const file=await Vault26.pack(pass,[{id:'en-12-take1',clip,cut:[0.1,0.89]}]);"+
                "const a=new Uint8Array(await file.arrayBuffer());if(!OrchardDevice.voiceBegin(a.length))return;"+
                "for(let i=0;i<a.length;i+=24576)if(!OrchardDevice.voiceBlock(btoa(String.fromCharCode(...a.subarray(i,i+24576)))))return;"+
                "const [row]=await Vault26.unpack(pass,file);const saved=new Uint8Array(await row.clip.arrayBuffer());"+
                "window.archiveTest=row.cut[1]===0.89&&bytes.every((v,i)=>v===saved[i]);})()");
            await("Voice archive encrypted, staged through Android and decrypted", "window.archiveTest===true");
            if(f.length()<=32111)throw new AssertionError("Encrypted file missing");
            try(java.io.InputStream in=new java.io.FileInputStream(f)){
                if(in.read()!=70||in.read()!=82||in.read()!=86||in.read()!=49)throw new AssertionError("Bad voice archive header");
            }
        }finally{evaluate("OrchardDevice.voiceCancel()");}
        if(f.exists())throw new AssertionError("Voice cancellation did not remove staging file");
    }

    private static WebView locateWebView(View view) {
        if (view instanceof WebView) return (WebView) view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int index = 0; index < group.getChildCount(); index++) {
                WebView child = locateWebView(group.getChildAt(index));
                if (child != null) return child;
            }
        }
        return null;
    }

    private void click(String id) throws InterruptedException {
        evaluate("document.getElementById(" + JSONObject.quote(id) + ").click()");
    }

    private String evaluate(String script) throws InterruptedException {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> value = new AtomicReference<>();
        game.post(() -> game.evaluateJavascript(script, response -> {
            value.set(response);
            done.countDown();
        }));
        if (!done.await(15, TimeUnit.SECONDS)) throw new AssertionError("WebView callback timed out");
        return value.get();
    }

    private void await(String description, String condition) throws InterruptedException {
        long deadline = SystemClock.uptimeMillis() + 20000;
        while (SystemClock.uptimeMillis() < deadline) {
            if ("true".equals(evaluate(condition))) {
                android.util.Log.i("FruitRushTest", description);
                return;
            }
            SystemClock.sleep(200);
        }
        String diagnostics = evaluate("JSON.stringify({ready:document.readyState, home:document.getElementById('home')?.open, " +
                "timerReady:typeof window.orchardClock, hidden:document.getElementById('level-clock')?.hidden, " +
                "swaps:typeof state==='undefined'?null:state.swaps, dialogs:Array.from(document.querySelectorAll('dialog[open]'),el=>el.id), " +
                "deadline:typeof activeRun === 'undefined' ? null : activeRun?.deadline, now:Date.now(), " +
                "timed:typeof supplies === 'undefined' ? null : supplies.settings.timed})");
        throw new AssertionError(description + " " + diagnostics);
    }
}
