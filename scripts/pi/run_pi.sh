#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

export GEO_PORT="${GEO_PORT:-5000}"
export GEO_OPEN=1

echo "Starting GeoScout offline server on http://localhost:${GEO_PORT} ..."
python3 start_pi.py
