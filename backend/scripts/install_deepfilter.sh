#!/usr/bin/env bash
# Downloads the official DeepFilterNet3 `deep-filter` binary (model embedded)
# from https://github.com/Rikorose/DeepFilterNet/releases into backend/bin/.
set -euo pipefail

VERSION="0.5.6"
BIN_DIR="$(cd "$(dirname "$0")/.." && pwd)/bin"
TARGET="$BIN_DIR/deep-filter"

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64)  ASSET="deep-filter-$VERSION-aarch64-apple-darwin" ;;
  Darwin-x86_64) ASSET="deep-filter-$VERSION-x86_64-apple-darwin" ;;
  Linux-x86_64)  ASSET="deep-filter-$VERSION-x86_64-unknown-linux-musl" ;;
  Linux-aarch64) ASSET="deep-filter-$VERSION-aarch64-unknown-linux-gnu" ;;
  *) echo "No prebuilt DeepFilterNet binary for $(uname -s)-$(uname -m)." >&2; exit 1 ;;
esac

if [ -x "$TARGET" ] && "$TARGET" --version 2>/dev/null | grep -q "$VERSION"; then
  echo "DeepFilterNet $VERSION already installed at $TARGET"
  exit 0
fi

mkdir -p "$BIN_DIR"
echo "Downloading $ASSET ..."
curl -fSL --progress-bar -o "$TARGET.part" \
  "https://github.com/Rikorose/DeepFilterNet/releases/download/v$VERSION/$ASSET"
chmod +x "$TARGET.part"
mv "$TARGET.part" "$TARGET"
"$TARGET" --version
echo "Installed to $TARGET. Restart the backend to enable AI Noise Removal."
