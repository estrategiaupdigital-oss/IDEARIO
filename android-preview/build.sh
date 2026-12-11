#!/usr/bin/env bash
# Genera Ideario-Preview.apk a partir de ../public sin modificarlo.
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-35/android.jar
rm -rf build && mkdir -p build/assets/www build/classes build/dex
cp -r ../public/. build/assets/www/
cp ../seed.json preview.js build/assets/www/
# Carga preview.js antes que app.js (solo en la copia del APK).
sed -i 's#<script type="module" src="/app.js"></script>#<script src="/preview.js"></script>\n<script type="module" src="/app.js"></script>#' build/assets/www/index.html
grep -q 'preview.js' build/assets/www/index.html
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A build/assets --java build/gen build/res.zip
javac -source 11 -target 11 -classpath "$JAR" -d build/classes build/gen/app/ideario/preview/R.java src/app/ideario/preview/MainActivity.java 2>&1 | grep -v -e '^Picked up' -e 'warning: \[options\]' -e '^[0-9] warning' || true
$BT/d8 --min-api 24 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
[ -f preview.keystore ] || keytool -genkeypair -keystore preview.keystore -storepass ideario-preview -keypass ideario-preview -alias preview -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Ideario Preview" 2>&1 | grep -v '^Picked up' || true
$BT/apksigner sign --ks preview.keystore --ks-pass pass:ideario-preview --key-pass pass:ideario-preview --out Ideario-Preview.apk build/aligned.apk
$BT/apksigner verify Ideario-Preview.apk && echo "Listo: $(pwd)/Ideario-Preview.apk"
