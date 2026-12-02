@echo off
chcp 65001 >nul
title 打包源码
cd /d "%~dp0"

echo ============================================
echo   打包成 ZIP（自动排除 node_modules 等）
echo ============================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0game\tools\package.ps1" -Root "%~dp0"

if errorlevel 1 (
  echo.
  echo 打包失败，请把上面的报错发给我。
  pause
  exit /b 1
)

echo.
pause
