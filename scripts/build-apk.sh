#!/usr/bin/env bash
# Build a release APK and print its path.
#
# The React Native gradle plugin asks for a Java 17 toolchain, and this machine's
# default JDK is newer, so Gradle falls through to its foojay resolver — which is
# broken on Gradle 9. Pinning JAVA_HOME to a JDK 17 keeps it local and offline.
#
# Usage: scripts/build-apk.sh [extra gradle args]
#   scripts/build-apk.sh -PreactNativeArchitectures=arm64-v8a   # smaller APK
set -euo pipefail

java_home="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
if [ ! -x "$java_home/bin/java" ]; then
  echo "JDK 17 not found at $java_home — install it with: brew install openjdk@17" >&2
  exit 1
fi

cd "$(dirname "$0")/../android"
JAVA_HOME="$java_home" ./gradlew assembleRelease \
  -Porg.gradle.java.installations.auto-download=false "$@"

apk="$(ls -t app/build/outputs/apk/release/*.apk | head -1)"
echo
echo "APK: $(cd .. && pwd)/android/$apk"
