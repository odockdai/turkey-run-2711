#!/bin/bash
# take a screenshot: shot.sh <shotName|demo> <outfile> [wait_ms]
# uses the game's ?shot= staged deterministic frames (seed fixed at 7)
cd "$(dirname "$0")/.."
URL="http://127.0.0.1:8932/index.html?shot=$1&seed=7"
timeout 60 google-chrome --headless --disable-gpu --enable-unsafe-swiftshader \
  --screenshot="$2" --window-size=1280,720 --hide-scrollbars \
  --virtual-time-budget=${3:-6000} "$URL" >/dev/null 2>&1
