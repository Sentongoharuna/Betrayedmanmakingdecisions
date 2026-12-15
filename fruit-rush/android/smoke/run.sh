#!/usr/bin/env bash
set -euo pipefail

adb install dist/Fruit-Rush-1.16.apk
adb install build/smoke/upgrade-smoke.apk
adb shell am instrument -w com.haruna.fruitrush.smoke/.UpgradeSmoke | tee build/smoke/result.txt
rg -q 'Fruit Rush smoke passed' build/smoke/result.txt
