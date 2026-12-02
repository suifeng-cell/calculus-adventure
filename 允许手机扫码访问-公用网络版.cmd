@echo off
chcp 65001 >nul
title 允许手机访问 - 公用网络版

echo ============================================
echo   手机连不上时才用这个脚本
echo   它会为「公用网络」也放行本地开发端口
echo ============================================
echo.
echo 注意：公用网络放行意味着同一 Wi-Fi 下的其他设备
echo       也能访问你电脑的 5173 / 4173 端口。
echo       只在可信 Wi-Fi 下使用，测完建议运行同目录的
echo       「撤销放行-需管理员.cmd」把规则删掉。
echo.
pause

net session >nul 2>&1
if errorlevel 1 (
  echo 需要管理员权限，正在请求提升...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

netsh advfirewall firewall delete rule name="微积分冒险-开发5173-公用" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-预览4173-公用" >nul 2>&1

netsh advfirewall firewall add rule name="微积分冒险-开发5173-公用" dir=in action=allow protocol=TCP localport=5173 profile=any
netsh advfirewall firewall add rule name="微积分冒险-预览4173-公用" dir=in action=allow protocol=TCP localport=4173 profile=any

echo.
echo 完成。现在手机重新扫码试试。
echo 如果还是不行，检查：
echo   1. 手机和电脑是否连在同一个 Wi-Fi
echo   2. 电脑上的开发服务器窗口是否还开着
echo.
pause
