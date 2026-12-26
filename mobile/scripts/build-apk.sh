#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
: "${SORAMI_KEYSTORE:?Set SORAMI_KEYSTORE to the release keystore path}"
: "${SORAMI_KEYSTORE_PASSWORD_FILE:?Set SORAMI_KEYSTORE_PASSWORD_FILE to a file holding its password}"
password=$(<"$SORAMI_KEYSTORE_PASSWORD_FILE")
export ORG_GRADLE_PROJECT_reactNativeArchitectures="${SORAMI_ABIS:-arm64-v8a,armeabi-v7a}"
CI=1 pnpm exec expo prebuild --platform android --no-install
cd android
env "ORG_GRADLE_PROJECT_android.injected.signing.store.file=$SORAMI_KEYSTORE" \
  "ORG_GRADLE_PROJECT_android.injected.signing.store.password=$password" \
  "ORG_GRADLE_PROJECT_android.injected.signing.key.alias=sorami" \
  "ORG_GRADLE_PROJECT_android.injected.signing.key.password=$password" \
  ./gradlew :app:assembleRelease --console=plain
mkdir -p ../dist
cp app/build/outputs/apk/release/app-release.apk ../dist/sorami.apk
echo "Built $(cd ../dist && pwd)/sorami.apk"
