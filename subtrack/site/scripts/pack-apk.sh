#!/usr/bin/env bash
# Copies the release APK into the site's download folder and writes latest.json.
# Run before `wrangler pages deploy`. The APK is not committed.
set -euo pipefail

SITE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$SITE_DIR/../app"
APK_SRC="${1:-$APP_DIR/android/app/build/outputs/apk/release/app-release.apk}"
OUT_DIR="$SITE_DIR/public/downloads"

if [ ! -f "$APK_SRC" ]; then
  echo "No APK at $APK_SRC" >&2
  echo "Build it first: cd app/android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a" >&2
  exit 1
fi

VERSION="$(node -p "require('$APP_DIR/app.json').expo.version")"
VERSION_CODE="$(node -p "require('$APP_DIR/app.json').expo.android?.versionCode ?? 1")"
NAME="subtrack-$VERSION.apk"

# Every update ships under a new version: refuse an APK that isn't newer than the live one.
# (Android won't install it over the old one anyway.) SKIP_VERSION_CHECK=1 overrides, e.g. offline.
META="$(dirname "$APK_SRC")/output-metadata.json"
if [ -f "$META" ]; then
  APK_CODE="$(node -p "require('$META').elements[0].versionCode")"
  if [ "$APK_CODE" != "$VERSION_CODE" ]; then
    echo "app.json says versionCode $VERSION_CODE but the built APK is $APK_CODE. Rebuild after bumping." >&2
    exit 1
  fi
fi
if [ "${SKIP_VERSION_CHECK:-}" != "1" ]; then
  LIVE_CODE="$(curl -fsS -m 15 https://subtrack.bernardyamoah.com/downloads/latest.json | node -p "JSON.parse(require('fs').readFileSync(0)).versionCode" 2>/dev/null || true)"
  if [ -z "$LIVE_CODE" ]; then
    echo "Couldn't read the live latest.json to compare versions. Set SKIP_VERSION_CHECK=1 to pack anyway." >&2
    exit 1
  fi
  if [ "$VERSION_CODE" -le "$LIVE_CODE" ]; then
    echo "versionCode $VERSION_CODE ($VERSION) isn't higher than the live $LIVE_CODE." >&2
    echo "Bump expo.version and expo.android.versionCode in app/app.json and android/app/build.gradle, rebuild, then deploy." >&2
    exit 1
  fi
fi

mkdir -p "$OUT_DIR"
rm -f "$OUT_DIR"/*.apk
cp "$APK_SRC" "$OUT_DIR/$NAME"

SIZE="$(stat -f%z "$OUT_DIR/$NAME" 2>/dev/null || stat -c%s "$OUT_DIR/$NAME")"
SHA="$(shasum -a 256 "$OUT_DIR/$NAME" | cut -d' ' -f1)"
DATE="$(date -u +%Y-%m-%d)"

cat > "$OUT_DIR/latest.json" <<JSON
{
  "version": "$VERSION",
  "versionCode": $VERSION_CODE,
  "file": "$NAME",
  "url": "/downloads/$NAME",
  "size": $SIZE,
  "sha256": "$SHA",
  "minAndroid": "7",
  "date": "$DATE"
}
JSON

echo "Packed $NAME ($((SIZE / 1024 / 1024)) MB)"
echo "sha256 $SHA"
cat "$OUT_DIR/latest.json"
