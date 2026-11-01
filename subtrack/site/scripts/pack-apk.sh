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
