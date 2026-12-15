#!/usr/bin/env bash
set -euo pipefail

adb install --no-incremental dist/Fruit-Rush-1.23.apk
adb install --no-incremental build/smoke/upgrade-smoke.apk
adb logcat -v brief -s FruitRushTest:I AndroidRuntime:E chromium:E &
log_pid=$!
trap 'kill "$log_pid" 2>/dev/null || true' EXIT
adb shell am instrument -w com.haruna.fruitrush.smoke/.UpgradeSmoke | tee build/smoke/result.txt
grep -Fq 'Fruit Rush smoke passed' build/smoke/result.txt
