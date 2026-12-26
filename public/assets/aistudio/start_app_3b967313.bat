@echo off
rem Double-click to start GeoScout on this laptop and open it in the browser.
cd /d "%~dp0"
set GEO_OPEN=1
python app.py
pause
