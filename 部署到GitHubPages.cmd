@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ==========================================
echo   微积分冒险：公式之境 —— 部署到 GitHub Pages
echo ==========================================
echo.
echo 开始前请先完成：
echo   1. 注册 GitHub 账号（免费）：https://github.com/signup
echo   2. 新建一个空仓库（Public），不要勾选 README/.gitignore
echo      地址：https://github.com/new
echo.
echo 仓库建好后回到这里，按提示输入。
echo.

set /p GHUSER=请输入你的 GitHub 用户名（例如 zhangsan）:
if "%GHUSER%"=="" (
  echo 用户名不能为空，退出。
  pause
  exit /b 1
)

set /p GHREPO=请输入刚建的仓库名（例如 calculus-adventure）:
if "%GHREPO%"=="" (
  echo 仓库名不能为空，退出。
  pause
  exit /b 1
)

echo.
echo 即将推送到：https://github.com/%GHUSER%/%GHREPO%.git
echo.
set /p CONFIRM=确认继续？(Y/N):
if /i not "%CONFIRM%"=="Y" (
  echo 已取消。
  pause
  exit /b 0
)

echo.
echo [1/3] 清理旧的远端配置...
git remote remove origin >nul 2>&1

echo [2/3] 添加远端...
git remote add origin https://github.com/%GHUSER%/%GHREPO%.git
if errorlevel 1 (
  echo 添加远端失败，请检查是否已存在同名远端。
  pause
  exit /b 1
)

echo [3/3] 推送代码（首次会弹出浏览器让你登录 GitHub）...
echo.
git push -u origin main
if errorlevel 1 (
  echo.
  echo ==========================================
  echo 推送失败。常见原因：
  echo   1. 仓库不存在或是 Private 且无权限
  echo   2. 弹出的 GitHub 登录窗口没完成授权
  echo   3. 本地分支不是 main（当前分支：)
  git branch --show-current
  echo.
  echo 处理办法：重新运行本脚本，或手动执行：
  echo   git remote set-url origin https://github.com/%GHUSER%/%GHREPO%.git
  echo   git push -u origin main
  echo ==========================================
  pause
  exit /b 1
)

echo.
echo ==========================================
echo  代码推送成功！
echo ==========================================
echo.
echo 还需要你做最后两步（各点一下）：
echo.
echo   1. 打开 https://github.com/%GHUSER%/%GHREPO%/settings/pages
echo   2. 在 Build and deployment 里，把 Source 选成：GitHub Actions
echo.
echo 选完之后，GitHub 会自动开始构建，约 1~2 分钟。
echo 构建完成后，你的游戏地址是：
echo.
echo     https://%GHUSER%.github.io/%GHREPO%/
echo.
echo 进度条在这里看：
echo     https://github.com/%GHUSER%/%GHREPO%/actions
echo.
echo 部署成功后再运行一次「生成公网二维码.cmd」就能给手机扫码了。
echo ==========================================
pause