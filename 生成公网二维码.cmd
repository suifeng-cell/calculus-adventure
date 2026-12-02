@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ==========================================
echo   生成公网二维码
echo ==========================================
echo.
echo 请粘贴你部署好的公网网址，例如：
echo   https://zhangsan.github.io/calculus-adventure/
echo 或
echo   https://xxx.netlify.app/
echo.

set /p SITEURL=网址（含 https://，结尾斜杠可省略）:
if "%SITEURL%"=="" (
  echo 网址不能为空，退出。
  pause
  exit /b 1
)

echo %SITEURL% | findstr /i /c:"http://" /c:"https://" >nul
if errorlevel 1 (
  echo 网址必须以 http:// 或 https:// 开头。
  pause
  exit /b 1
)

set "NODE_EXE=node"
where node >nul 2>&1
if errorlevel 1 (
  if exist "%USERPROFILE%\Programs\nodejs\node.exe" set "NODE_EXE=%USERPROFILE%\Programs\nodejs\node.exe"
)
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"

echo.
echo 正在生成二维码...
cd /d "%~dp0game"
"%NODE_EXE%" tools\make-qr.mjs "%SITEURL%" -o "%~dp0二维码-公网.png"
if errorlevel 1 (
  echo.
  echo 生成失败。可能是 game 目录下没装依赖，先执行：
  echo   cd game ^&^& npm install
  pause
  exit /b 1
)

echo.
echo ==========================================
echo  已生成：%~dp0二维码-公网.png
echo  手机扫码即可打开（任何网络都行）
echo ==========================================
start "" "%~dp0二维码-公网.png"
pause