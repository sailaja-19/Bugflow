@echo off
setlocal
echo ========================================================
echo   BUGFLOW - PYTHON FLASK BACKEND LAUNCHER (PORT 5000)
echo ========================================================

set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"

:: Check if PostgreSQL is running
netstat -ano | findstr "127.0.0.1:5432" >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [INFO] Starting PostgreSQL server on port 5432...
    if exist "%PROJECT_DIR%tools\pgsql\pgsql\bin\pg_ctl.exe" (
        "%PROJECT_DIR%tools\pgsql\pgsql\bin\pg_ctl.exe" start -D "%PROJECT_DIR%tools\pgsql\data" -l "%PROJECT_DIR%tools\pgsql\logfile.log" -w >nul 2>&1
        timeout /t 2 /nobreak > nul
    )
    netstat -ano | findstr "127.0.0.1:5432" >nul 2>&1
    if !ERRORLEVEL! neq 0 (
        if exist "%PROJECT_DIR%tools\pgsql\pgsql\bin\postgres.exe" (
            start "BugFlow PostgreSQL Daemon" /min "%PROJECT_DIR%tools\pgsql\pgsql\bin\postgres.exe" -D "%PROJECT_DIR%tools\pgsql\data" -p 5432
            timeout /t 3 /nobreak > nul
        )
    )
)

echo [OK] PostgreSQL server verified on port 5432.
cd /d "%PROJECT_DIR%backend"
call .venv\Scripts\activate.bat

echo [INFO] Launching BugFlow Flask Backend API on http://127.0.0.1:5000...
echo.
python app.py
pause
