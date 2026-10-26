@echo off
setlocal
echo ===================================================================
echo   BUGFLOW - INTELLIGENT SOFTWARE DEFECT TRACKING SYSTEM
echo   FULL-STACK LAUNCHER (PostgreSQL + Python Flask Web App)
echo ===================================================================

set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"

REM Check if PostgreSQL is already running on port 5432
netstat -ano | findstr :5432 > nul
if %ERRORLEVEL% equ 0 (
    echo [*] PostgreSQL server is already active on localhost:5432.
) else (
    echo [1/3] Starting PostgreSQL daemon on localhost:5432...
    if exist "%PROJECT_DIR%tools\pgsql\pgsql\bin\postgres.exe" (
        start "BugFlow PostgreSQL Daemon" "%PROJECT_DIR%tools\pgsql\pgsql\bin\postgres.exe" -D "%PROJECT_DIR%tools\pgsql\data" -p 5432
        timeout /t 3 /nobreak > nul
    ) else (
        echo [!] Warning: PostgreSQL portable binary not found at tools\pgsql. Ensure PostgreSQL service is started.
    )
)

echo [2/3] Checking and seeding database records...
python database\seed_data.py

echo [3/3] Launching BugFlow Flask Web Application on http://localhost:5000...
start http://localhost:5000/login
python app.py

pause
