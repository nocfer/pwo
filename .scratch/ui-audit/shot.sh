#!/bin/bash
# Screenshot helper for the UI audit.
# usage: ./shot.sh <name> [--full]
export PATH="/opt/homebrew/share/android-commandlinetools/platform-tools:$PATH"
export ANDROID_SERIAL=emulator-5554
DIR="/Users/nocfer/Dev/nocfer/pwo/.scratch/ui-audit/shots"
mkdir -p "$DIR"
adb exec-out screencap -p > "$DIR/$1.png"
echo "$DIR/$1.png"
