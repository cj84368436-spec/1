#!/usr/bin/env bash
set -euo pipefail
mkdir -p results
pkg=app.deadline.guide
collect() {
  adb logcat -d -b crash > results/crash.txt || true
  adb exec-out screencap -p > results/last.png || true
  adb pull "/sdcard/Android/data/$pkg/files/." results/ || true
}
trap collect EXIT
adb install -t apks/app.apk
adb install -t apks/test.apk
adb logcat -c
args=()
# Only on the ephemeral emulator. Keep the default 23:00-07:00 quiet window intact.
adb shell settings put global auto_time_zone 0
hour=$(adb shell date -u +%H | tr -d '\r')
if (( 10#$hour >= 7 && 10#$hour < 22 )); then zone=UTC; else zone=Asia/Tokyo; fi
adb shell cmd alarm set-timezone "$zone"
adb shell appops set "$pkg" SYSTEM_ALERT_WINDOW allow
args=(-e overlay true)
adb shell am instrument -w "${args[@]}" "$pkg.test/androidx.test.runner.AndroidJUnitRunner" | tee results/junit.txt
# am instrument can exit 0 on a failed assertion.
grep -Eq '^OK \(1 test\)' results/junit.txt
