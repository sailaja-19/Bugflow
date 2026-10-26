@echo off
setlocal
echo ===================================================================
echo   Starting BugFlow Flask Application (Port 5000)...
echo ===================================================================
cd /d "%~dp0"
python app.py
pause
