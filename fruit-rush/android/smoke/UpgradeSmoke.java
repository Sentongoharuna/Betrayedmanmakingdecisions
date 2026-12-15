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
    private boolean recovery;

    @Override
    public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        recovery = arguments != null && "resume".equals(arguments.getString("phase"));
        start();
    }

    @Override
    public void onStart() {
        Bundle result = new Bundle();
        try {
            launchGame();
            if (recovery) {
                testRecovery();
                result.putString("stream", "Fruit Rush interruption passed: board, deadline, moves and one-time rewards.\n");
            } else {
                testUpgrade();
                prepareInterruption();
                result.putString("stream", "Fruit Rush smoke passed: v1.14 save restore, profile isolation, timed clear and recovery checkpoint.\n");
            }
            finish(Activity.RESULT_OK, result);
        } catch (Exception | AssertionError error) {
            result.putString("stream", "Fruit Rush smoke failed: " + error + "\n");
            finish(Activity.RESULT_CANCELED, result);
        }
    }

    private void launchGame() throws Exception {
        Intent launch = new Intent().setClassName("com.haruna.fruitrush", "com.haruna.fruitrush.FruitRushActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Activity activity = startActivitySync(launch);
        runOnMainSync(() -> game = locateWebView(activity.getWindow().getDecorView()));
        if (game == null) throw new AssertionError("Game WebView missing");

        await("initial Home", "document.getElementById('home')?.open");
        await("game-ready mark", "performance.getEntriesByName('fruit-game-ready').length > 0");
    }

    private void testUpgrade() throws Exception {
        click("home-backup");
        String fixture = "{\"format\":\"Fruit Rush\",\"version\":1,\"savedAt\":\"2026-12-14T12:00:00.000Z\"," +
                "\"progress\":{\"1\":3},\"supplies\":{\"water\":2,\"settings\":{\"timed\":true,\"effects\":false}," +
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
        click("home-play");
        await("timed board", "!document.getElementById('level-clock').hidden && activeRun.deadline > Date.now()");
        JSONArray moves = new JSONArray(evaluate("engine.generate(2).solution"));
        for (int index = 0; index < moves.length(); index++) {
            if ("true".equals(evaluate("document.getElementById('result').open"))) break;
            JSONArray pair = moves.getJSONArray(index);
            evaluate("document.querySelectorAll('#board .cell')[" + pair.getInt(0) + "].click(); " +
                    "document.querySelectorAll('#board .cell')[" + pair.getInt(1) + "].click()");
            await("animated move settled", "!busy");
        }
        await("timed Review", "document.getElementById('result').open && progress[2] > 0 && !document.getElementById('review-time').hidden");
    }

    private void prepareInterruption() throws Exception {
        click("result-play");
        await("next briefing", "document.getElementById('briefing').open");
        click("brief-play");
        await("next timed level", "level.number === 3 && activeRun.deadline > Date.now()");
        JSONArray pair = new JSONArray(evaluate("engine.generate(3).solution[0]"));
        swap(pair);
        await("recovery checkpoint", "!busy && activeRun.actions.length === 1 && !finished");
        evaluate("localStorage.setItem('fruit-rush-smoke-snapshot', JSON.stringify({board: state.board, " +
                "moves: state.moves, deadline: activeRun.deadline, coins: journal.coins, score: state.score}))");
    }

    private void testRecovery() throws Exception {
        await("restored timed checkpoint", "(() => { const before = JSON.parse(localStorage.getItem('fruit-rush-smoke-snapshot')); " +
                "return before && level.number === 3 && activeRun.actions.length === 1 && activeRun.deadline === before.deadline && " +
                "state.moves === before.moves && state.score === before.score && journal.coins === before.coins && " +
                "JSON.stringify(state.board) === JSON.stringify(before.board); })()");
        click("home-play");
        // The Home continue button restarts an untouched board's clock. A restored action log keeps its deadline.
        await("remaining countdown", "activeRun.deadline > Date.now() && !document.getElementById('level-clock').hidden");
        JSONArray moves = new JSONArray(evaluate("engine.generate(3).solution"));
        for (int index = 1; index < moves.length(); index++) {
            if ("true".equals(evaluate("document.getElementById('result').open"))) break;
            swap(moves.getJSONArray(index));
            await("restored move settled", "!busy");
        }
        await("unique campaign reward", "progress[3] > 0 && journal.coinClaims.filter(key => key === 'campaign:3').length === 1");
        evaluate("localStorage.removeItem('fruit-rush-smoke-snapshot')");
    }

    private void swap(JSONArray pair) throws Exception {
        evaluate("document.querySelectorAll('#board .cell')[" + pair.getInt(0) + "].click(); " +
                "document.querySelectorAll('#board .cell')[" + pair.getInt(1) + "].click()");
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
            if ("true".equals(evaluate(condition))) return;
            SystemClock.sleep(200);
        }
        throw new AssertionError(description);
    }
}
