@echo off
setlocal
echo ========================================================
echo   BUGFLOW - REACT VITE FRONTEND (PORT 5173)
echo ========================================================

set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%frontend"

echo [INFO] Starting Vite Development Server...
echo [INFO] Frontend will be accessible at: http://localhost:5173
echo [INFO] Chrome / default browser will open automatically.
echo.

npm run dev
pause
