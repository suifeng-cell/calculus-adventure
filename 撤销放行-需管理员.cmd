@echo off
chcp 65001 >nul
title 撤销端口放行

net session >nul 2>&1
if errorlevel 1 (
  echo 需要管理员权限，正在请求提升...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo 正在移除本项目的防火墙规则...
netsh advfirewall firewall delete rule name="微积分冒险-开发服务器5173" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-预览服务器4173" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-Node程序" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-开发5173-公用" >nul 2>&1
netsh advfirewall firewall delete rule name="微积分冒险-预览4173-公用" >nul 2>&1
echo 完成，端口已不再对外放行。
pause
