@echo off
cd /d "%~dp0"
echo Serving http://localhost:8140
start "" http://localhost:8140
python -m http.server 8140
