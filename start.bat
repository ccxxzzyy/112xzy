@echo off
rem 姓名：夏志远 | 学号：24001010112 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ============================================
echo   海岛民宿预订平台 - 项目启动
echo   姓名：夏志远    学号：24001010112
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js 后再运行本脚本。
    pause
    exit /b 1
)

if not exist "backend\node_modules" (
    echo [提示] 未检测到后端依赖，正在安装...
    pushd "%~dp0backend"
    call cnpm i
    if errorlevel 1 (
        echo [提示] cnpm 安装失败，改用 npm 安装...
        call npm i
    )
    popd
)

echo [提示] 正在启动后端服务，端口 9112...
cd /d "%~dp0backend"
start "xia-web-server" cmd /k node app.js
cd /d "%~dp0"

timeout /t 2 /nobreak >nul
start "" "http://localhost:9112/index.html"

echo.
echo [完成] 服务已在 "xia-web-server" 窗口中启动。
echo [提示] 浏览器正在打开首页：http://localhost:9112/index.html
echo [提示] 如需停止服务，请关闭标题为 "xia-web-server" 的命令窗口。
echo.
pause
endlocal