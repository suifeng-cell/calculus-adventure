@echo off
chcp 65001 >nul
title 生成游戏二维码
cd /d "%~dp0"

echo ============================================================
echo   生成二维码
echo ============================================================
echo.
echo 把游戏网址粘贴进来，例如：
echo   https://你的用户名.github.io/calculus-adventure/
echo.
set /p URL=粘贴网址后回车: 

if "%URL%"=="" (
  echo 没有输入网址，退出。
  pause
  exit /b 1
)

echo.
echo 正在生成...
node game\tools\make-qr.mjs "%URL%" -o "游戏二维码.png"

if errorlevel 1 (
  echo.
  echo 生成失败。请确认：
  echo   1. 网址粘对了，以 http:// 或 https:// 开头
  echo   2. 项目里的依赖已安装（双击过「启动游戏.cmd」）
  pause
  exit /b 1
)

echo.
echo 完成：项目根目录下的 游戏二维码.png
echo 打印出来或者投屏，学生扫码就能打开，不需要你的电脑。
echo.
pause
