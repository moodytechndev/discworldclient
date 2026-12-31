@echo off
cd /d "%~dp0"
node --disable-warning=ExperimentalWarning server.js --window
if errorlevel 1 pause
