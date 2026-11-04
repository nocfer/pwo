#!/bin/bash
# Tap helper: ./tap.sh X Y   (device pixels)
export PATH="/opt/homebrew/share/android-commandlinetools/platform-tools:$PATH"
export ANDROID_SERIAL=emulator-5554
adb shell input tap "$1" "$2"
sleep "${3:-0.8}"
