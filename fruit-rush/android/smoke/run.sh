#!/usr/bin/env bash
set -euo pipefail

free -m
adb shell wm size
adb shell wm density
adb install --no-incremental dist/Fruit-Rush-1.26.3.apk
adb install --no-incremental build/smoke/upgrade-smoke.apk
adb logcat -v brief -s FruitRushTest:I AndroidRuntime:E chromium:E &
log_pid=$!
(
    while true; do
        free -m | grep '^Mem:'
        ps -C qemu-system-x86_64 -o pid,rss,pcpu || true
        sleep 10
    done
) &
sample_pid=$!
trap 'kill "$log_pid" "$sample_pid" 2>/dev/null || true' EXIT
adb shell am instrument -w com.haruna.fruitrush.smoke/.UpgradeSmoke | tee build/smoke/result.txt
grep -Fq 'Fruit Rush smoke passed' build/smoke/result.txt
