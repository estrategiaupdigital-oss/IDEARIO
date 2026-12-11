#!/usr/bin/env bash
# Genera build/Ideario-Preview-Setup.exe (instalador ligero, usa Edge) sin modificar ../public.
set -euo pipefail
cd "$(dirname "$0")"
node build-html.mjs
makensis -V2 installer.nsi
echo "Listo: $(pwd)/build/Ideario-Preview-Setup.exe"
