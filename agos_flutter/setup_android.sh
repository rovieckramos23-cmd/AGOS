#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -f android/app/src/main/AndroidManifest.xml ]]; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  flutter create --platforms=android --org com.agos --project-name agos --no-pub "$tmp/agos"
  cp -R "$tmp/agos/android" .
  cp "$tmp/agos/.metadata" .
  python3 - <<'PY'
from pathlib import Path
import re
p=Path('android/app/src/main/AndroidManifest.xml')
s=p.read_text()
if 'android.permission.INTERNET' not in s:
    s=re.sub(r'(<manifest[^>]*>)',r'\1\n    <uses-permission android:name="android.permission.INTERNET" />',s,count=1)
p.write_text(s.replace('android:label="agos"','android:label="AGOS"'))
PY
fi
flutter pub get
