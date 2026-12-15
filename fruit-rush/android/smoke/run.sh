#!/usr/bin/env bash
set -euo pipefail

adb install dist/Fruit-Rush-1.17.apk
adb install build/smoke/upgrade-smoke.apk
adb shell am instrument -w com.haruna.fruitrush.smoke/.UpgradeSmoke | tee build/smoke/result.txt
grep -Fq 'Fruit Rush smoke passed' build/smoke/result.txt
