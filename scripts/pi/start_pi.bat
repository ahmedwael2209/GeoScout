@echo off
cd /d "%~dp0"
set GEO_PORT=5000
set GEO_OPEN=1
echo Starting GeoScout offline server on http://localhost:5000 ...
python start_pi.py
pause
