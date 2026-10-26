@echo off
echo ===================================================================
echo   Stopping BugFlow Services (Flask & PostgreSQL)...
echo ===================================================================

echo Stopping Python web server...
taskkill /F /IM python.exe /T 2>nul

echo Stopping PostgreSQL daemon...
taskkill /F /IM postgres.exe /T 2>nul

echo.
echo All BugFlow processes stopped cleanly.
timeout /t 2 > nul
