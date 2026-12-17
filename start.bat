@echo off
rem Author: Xia Zhiyuan (24001010112) ; Date: 2026-12-14 ; Model: DeepSeek-V4.1-Flash
rem ASCII only on purpose: Chinese text in .bat can be split by cmd under some code pages.
setlocal
cd /d "%~dp0"

echo ============================================
echo   Island Homestay Booking Platform - Start
echo   Author: Xia Zhiyuan   24001010112
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js not found. Please install Node.js first.
    pause
    exit /b 1
)

netstat -ano | findstr /R /C:":9112 .*LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [INFO] Port 9112 is already in use - the service is probably running.
    echo [INFO] Opening the site directly...
    start "" "http://localhost:9112/index.html"
    echo.
    echo [INFO] Homepage: http://localhost:9112/index.html
    echo [INFO] If the page does not open, check which program owns port 9112:
    echo        netstat -ano ^| findstr :9112
    echo.
    pause
    exit /b 0
)

if not exist "backend\node_modules" (
    echo [INFO] Installing backend dependencies...
    pushd "%~dp0backend"
    call cnpm i
    if errorlevel 1 (
        echo [INFO] cnpm failed, falling back to npm...
        call npm i
    )
    popd
)

echo [INFO] Starting backend on port 9112...
cd /d "%~dp0backend"
start "xia-web-server" cmd /k node app.js
cd /d "%~dp0"

ping -n 4 127.0.0.1 >nul
start "" "http://localhost:9112/index.html"

echo.
echo [DONE] Backend started in the window titled "xia-web-server".
echo [INFO] Homepage: http://localhost:9112/index.html
echo [INFO] Close the "xia-web-server" window to stop the service.
echo.
pause
endlocal
