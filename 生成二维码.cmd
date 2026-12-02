@echo off
chcp 65001 >nul
title 生成游戏二维码
cd /d "%~dp0"

rem 自己找 Node（同 启动游戏.cmd 的理由：用户级 PATH 未必已生效）
if exist "%USERPROFILE%\Programs\nodejs\node.exe" set "PATH=%USERPROFILE%\Programs\nodejs;%PATH%"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 找不到 Node.js，无法生成二维码。
  echo 请先双击「启动游戏.cmd」确认 Node 环境可用。
  pause
  exit /b 1
)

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
