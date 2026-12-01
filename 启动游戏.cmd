@echo off
chcp 65001 >nul
title 微积分冒险 - 开发服务器
cd /d "%~dp0game"

echo ============================================
echo   微积分冒险：公式之境  开发服务器
echo ============================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 找不到 node 命令。
  echo 请先关闭这个窗口，重新打开一次；若仍然报错，说明 PATH 未生效，重启电脑即可。
  echo.
  pause
  exit /b 1
)

echo 依赖检查中...
if not exist "node_modules" (
  echo 首次运行，正在安装依赖，请稍等...
  call npm install
  echo.
)

echo 启动中，几秒后浏览器会自动打开...
echo 关闭这个窗口 = 停止服务器。
echo.
call npm run dev -- --open
echo.
echo 服务器已停止。
pause
