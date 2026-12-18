#!/usr/bin/env bash
# For disposable CI checkouts only. Never mutate an existing native project.
set -euo pipefail
if [[ -e android ]]; then echo 'Use a fresh checkout without android/' >&2; exit 1; fi
export CI=1 NODE_ENV=production EXPO_PUBLIC_QA_METRICS=1
npx --no-install expo prebuild --platform android --no-install
mkdir -p android/app/src/androidTest/java/qa
cp qa/AndroidSmokeTest.kt android/app/src/androidTest/java/qa/
cat >> android/app/build.gradle <<'GRADLE'

android {
    testBuildType "release"
    defaultConfig {
        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
    }
}
dependencies {
    androidTestImplementation "androidx.test:runner:1.6.2"
    androidTestImplementation "androidx.test.uiautomator:uiautomator:2.3.0"
    androidTestImplementation "junit:junit:4.13.2"
}
GRADLE
# Expo's generated release variant embeds JS and uses the disposable debug key.
grep -q 'signingConfig signingConfigs.debug' android/app/build.gradle
(cd android && ./gradlew --no-daemon --max-workers=2 -PreactNativeArchitectures=x86_64,arm64-v8a :app:assembleRelease :app:assembleReleaseAndroidTest)
mkdir -p apks
cp android/app/build/outputs/apk/release/app-release.apk apks/app.apk
cp android/app/build/outputs/apk/androidTest/release/app-release-androidTest.apk apks/test.apk
