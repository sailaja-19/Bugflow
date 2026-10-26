@echo off
setlocal enabledelayedexpansion

echo.
echo ================================================================
echo  BugFlow -- Intelligent Software Defect Tracking System
echo  Python Flask + PostgreSQL Web Application (Unified Full-Stack)
echo ================================================================
echo.

set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"

:: ------------------------------------------------------------------
:: STEP 1: Check Python is available
:: ------------------------------------------------------------------
python --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python is not installed or not in your PATH.
    echo.
    echo Please install Python 3.11 or later from:
    echo   https://www.python.org/downloads/
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('python --version 2^>^&1') do set PYTHON_VER=%%v
echo [OK] Found %PYTHON_VER%

:: ------------------------------------------------------------------
:: STEP 2: Check / Create virtual environment (.venv)
:: ------------------------------------------------------------------
if not exist ".venv\Scripts\activate.bat" (
    echo [INFO] Creating Python virtual environment in .venv folder...
    python -m venv .venv
    if !ERRORLEVEL! neq 0 (
        echo [ERROR] Failed to create virtual environment.
        pause
        exit /b 1
    )
    echo [OK] Virtual environment created.
) else (
    echo [OK] Virtual environment found.
)

:: ------------------------------------------------------------------
:: STEP 3: Activate virtual environment
:: ------------------------------------------------------------------
call .venv\Scripts\activate.bat
echo [OK] Virtual environment activated.

:: ------------------------------------------------------------------
:: STEP 4: Install / verify dependencies from requirements.txt
:: ------------------------------------------------------------------
python -c "import flask, flask_login, flask_sqlalchemy, flask_wtf, psycopg" >nul 2>&1
if !ERRORLEVEL! neq 0 (
    echo [INFO] Installing dependencies from requirements.txt...
    python -m pip install -r requirements.txt --quiet
    if !ERRORLEVEL! neq 0 (
        echo [ERROR] pip install failed. Please check requirements.txt and network connection.
        pause
        exit /b 1
    )
    echo [OK] All Python dependencies installed.
) else (
    echo [OK] Required dependencies verified.
)

:: ------------------------------------------------------------------
:: STEP 5: Check .env configuration file
:: ------------------------------------------------------------------
if not exist ".env" (
    echo.
    echo [WARNING] No .env file found!
    echo.
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo [OK] .env created from .env.example.
    ) else (
        echo [ERROR] .env.example not found. Please create .env manually.
        pause
        exit /b 1
    )
) else (
    echo [OK] .env configuration file found.
)

:: ------------------------------------------------------------------
:: STEP 6: Ensure PostgreSQL is running on port 5432
:: ------------------------------------------------------------------
netstat -ano | findstr "127.0.0.1:5432" >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [INFO] PostgreSQL is not running on port 5432. Starting portable PostgreSQL...
    set "PGSQL_BIN=%PROJECT_DIR%tools\pgsql\pgsql\bin"
    set "PGSQL_DATA=%PROJECT_DIR%tools\pgsql\data"
    set "PGSQL_LOG=%PROJECT_DIR%tools\pgsql\logfile.log"

    if exist "%PGSQL_BIN%\pg_ctl.exe" (
        "%PGSQL_BIN%\pg_ctl.exe" start -D "%PGSQL_DATA%" -l "%PGSQL_LOG%" -w >nul 2>&1
        timeout /t 2 /nobreak >nul
    )
    netstat -ano | findstr "127.0.0.1:5432" >nul 2>&1
    if !ERRORLEVEL! neq 0 (
        if exist "%PGSQL_BIN%\postgres.exe" (
            start "BugFlow PostgreSQL Daemon" /min "%PGSQL_BIN%\postgres.exe" -D "%PGSQL_DATA%" -p 5432
            timeout /t 3 /nobreak >nul
        )
    )
    netstat -ano | findstr "127.0.0.1:5432" >nul 2>&1
    if !ERRORLEVEL! neq 0 (
        echo [WARNING] Could not start portable PostgreSQL automatically.
        echo           Please ensure system PostgreSQL service or Docker is running on port 5432.
    ) else (
        echo [OK] PostgreSQL is active on port 5432.
    )
) else (
    echo [OK] PostgreSQL is active on port 5432.
)

:: ------------------------------------------------------------------
:: STEP 7: Initialize DB tables and seed records (idempotent)
:: ------------------------------------------------------------------
echo [INFO] Synchronizing database tables and default records...
cd /d "%PROJECT_DIR%backend"
python database\seed_data.py
cd /d "%PROJECT_DIR%"
echo.

:: ------------------------------------------------------------------
:: STEP 8: Check if Flask Backend is already running on port 5000
:: ------------------------------------------------------------------
netstat -ano | findstr "127.0.0.1:5000" >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [INFO] Starting BugFlow Flask Backend API on port 5000...
    start "BugFlow Backend Server" /min cmd /c "cd /d "%PROJECT_DIR%backend" && call .venv\Scripts\activate.bat && python app.py"
    timeout /t 2 /nobreak >nul
) else (
    echo [OK] BugFlow Flask Backend is already running on port 5000.
)

:: ------------------------------------------------------------------
:: STEP 9: Start React Vite Frontend on port 5173
:: ------------------------------------------------------------------
echo ================================================================
echo  BugFlow Full-Stack Environment Active:
echo    - PostgreSQL Database: localhost:5432
echo    - Flask Backend API:   http://127.0.0.1:5000/api
echo    - React Frontend:      http://localhost:5173
echo.
echo  Starting Vite Development Server and opening Chrome...
echo ================================================================
echo.

cd /d "%PROJECT_DIR%frontend"
npm run dev

endlocal
pause
