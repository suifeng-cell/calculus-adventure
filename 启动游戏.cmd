@echo off
chcp 65001 >nul
title 微积分冒险 - 开发服务器
setlocal
cd /d "%~dp0"

echo ============================================
echo   微积分冒险：公式之境  开发服务器
echo ============================================
echo.

rem ── 自己找 Node，不依赖 PATH 是否已刷新 ──
rem 用户级 PATH 改过之后，资源管理器不一定立刻生效，
rem 所以这里主动探测常见安装位置并临时补进 PATH。
if exist "%USERPROFILE%\Programs\nodejs\node.exe" set "PATH=%USERPROFILE%\Programs\nodejs;%PATH%"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 这台电脑上找不到 Node.js。
  echo.
  echo 已查找过这些位置：
  echo   %USERPROFILE%\Programs\nodejs
  echo   %ProgramFiles%\nodejs
  echo   %LOCALAPPDATA%\Programs\nodejs
  echo.
  echo 解决办法：到 https://nodejs.org 下载 LTS 版本安装，装完再双击本文件。
  echo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [错误] 找到了 node 但找不到 npm，Node.js 可能装得不完整。
  echo 建议重新安装 Node.js LTS。
  pause
  exit /b 1
)

echo Node 版本：
node -v
echo.

cd /d "%~dp0game"

if not exist "node_modules" (
  echo 首次运行，正在安装依赖，大约需要半分钟...
  call npm install
  echo.
)

echo 启动中，几秒后浏览器会自动打开。
echo 关闭这个窗口 = 停止服务器。
echo.
call npm run dev -- --open

echo.
echo 服务器已停止。
pause
