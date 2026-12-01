@echo off
chcp 65001 >nul
title 允许手机扫码访问 - 防火墙设置

net session >nul 2>&1
if errorlevel 1 (
  echo 需要管理员权限，正在请求提升...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo ============================================
echo   为局域网访问放行端口（仅私有/域网络）
echo ============================================
echo.

netsh advfirewall firewall delete rule name="微积分冒险-开发服务器5173" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-预览服务器4173" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-Node程序" >nul 2>&1

netsh advfirewall firewall add rule name="微积分冒险-开发服务器5173" dir=in action=allow protocol=TCP localport=5173 profile=private,domain
netsh advfirewall firewall add rule name="微积分冒险-预览服务器4173" dir=in action=allow protocol=TCP localport=4173 profile=private,domain

if exist "C:\Users\%USERNAME%\Programs\nodejs\node.exe" (
  netsh advfirewall firewall add rule name="微积分冒险-Node程序" dir=in action=allow program="C:\Users\%USERNAME%\Programs\nodejs\node.exe" enable=yes profile=private,domain
)

echo.
echo 完成。现在手机连同一个 Wi-Fi，扫码即可访问。
echo 如果电脑连的是"公用网络"，Windows 会拦截，请把 Wi-Fi 设为"专用网络"。
echo.
pause
