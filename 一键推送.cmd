@echo off
chcp 65001 >nul
title 推送到 GitHub
cd /d "%~dp0"

echo ============================================================
echo   第 2 步：把项目推送到 GitHub
echo ============================================================
echo.
echo 前提：你已经在上一步新建了空仓库，名字是  calculus-adventure
echo       而且没有勾选 Add README / Add .gitignore（保持完全空白）
echo.
set /p GHUSER=输入你的 GitHub 用户名（只输用户名，不要带 @ 或网址）: 

if "%GHUSER%"=="" (
  echo 没有输入用户名，退出。
  pause
  exit /b 1
)

set REPO=calculus-adventure

echo.
echo 正在配置远程仓库...
git remote remove origin 2>nul
git remote add origin https://github.com/%GHUSER%/%REPO%.git
git branch -M main

echo.
echo 开始推送。稍后会弹出浏览器让你登录 GitHub，
echo 点「Authorize / 授权」即可，不需要输入密码。
echo.
git push -u origin main

if errorlevel 1 (
  echo.
  echo ============================================================
  echo  推送失败。常见原因：
  echo   1. 仓库还没建，或名字不是 %REPO%
  echo   2. 用户名打错了
  echo   3. 浏览器登录被取消
  echo  可以检查后重新双击本文件。
  echo ============================================================
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  推送成功！
echo ============================================================
echo.
echo 第 3 步：打开下面这个地址，把发布来源改成 GitHub Actions
echo   https://github.com/%GHUSER%/%REPO%/settings/pages
echo   在 Build and deployment - Source 里选 “GitHub Actions”
echo.
echo 然后打开这里看构建进度（第一次约 1-2 分钟）：
echo   https://github.com/%GHUSER%/%REPO%/actions
echo.
echo 构建完成后，你的游戏网址是：
echo   https://%GHUSER%.github.io/%REPO%/
echo.
echo 把这个网址记下来，下次运行「生成二维码.cmd」就能做出二维码。
echo.
pause
