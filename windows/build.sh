#!/usr/bin/env bash
# Genera build/Ideario-App-Setup.exe. Opcional: IDEARIO_URL=https://... para dejar la dirección ya escrita.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
makensis -V2 abrir.nsi
makensis -V2 ${IDEARIO_URL:+-DIDEARIO_URL=$IDEARIO_URL} installer.nsi
echo "Listo: $(pwd)/build/Ideario-App-Setup.exe"
