#!/usr/bin/env bash
set -euo pipefail

adb install dist/Fruit-Rush-1.17.apk
adb install build/smoke/upgrade-smoke.apk
adb shell am instrument -w com.haruna.fruitrush.smoke/.UpgradeSmoke | tee build/smoke/result.txt
grep -Fq 'Fruit Rush smoke passed' build/smoke/result.txt
adb shell am start -n com.haruna.fruitrush/.FruitRushActivity
adb shell input keyevent KEYCODE_SLEEP
adb shell input keyevent KEYCODE_WAKEUP
adb shell input keyevent KEYCODE_MENU
adb shell wm user-rotation lock 1
adb shell am force-stop com.haruna.fruitrush
adb shell am instrument -w -e phase resume com.haruna.fruitrush.smoke/.UpgradeSmoke | tee build/smoke/recovery.txt
grep -Fq 'Fruit Rush interruption passed' build/smoke/recovery.txt
adb shell wm user-rotation free
