#!/bin/bash
# One Gradle at a time across the worktrees. Run from a worktree's native/ folder: gradle-one.sh <tasks>
L=/private/tmp/claude-501/s/749860396779/scratchpad/gradle.lock
until mkdir $L 2>/dev/null; do P=$(cat $L/pid 2>/dev/null); [ -n "$P" ] && ! kill -0 $P 2>/dev/null && rm -rf $L; sleep 1; done
echo $$ > $L/pid; trap 'rm -rf $L' EXIT
export JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
./gradlew --max-workers=2 "$@" 2>&1 | grep -vE "UP-TO-DATE|FROM-CACHE|NO-SOURCE|^$|^> Task" | tail -60; exit ${PIPESTATUS[0]}
