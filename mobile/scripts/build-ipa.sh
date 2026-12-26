#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
CI=1 pnpm exec expo prebuild --platform ios
xcodebuild -workspace ios/Sorami.xcworkspace -scheme Sorami -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath ios/build CODE_SIGNING_ALLOWED=NO build
stage=$(mktemp -d)
mkdir -p "$stage/Payload" dist
cp -R ios/build/Build/Products/Release-iphoneos/Sorami.app "$stage/Payload/"
(cd "$stage" && zip -qry sorami.ipa Payload)
cp "$stage/sorami.ipa" dist/sorami.ipa
echo "Built $(pwd)/dist/sorami.ipa"
