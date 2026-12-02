# 把项目打包成可交付的源码 ZIP
#
# 排除：node_modules / dist / .git / 各类缓存与安装包
# 保留：源码、package.json 与 lock、配置、脚本、文档、CI 配置
#
# 用法（在项目根目录）：
#   powershell -ExecutionPolicy Bypass -File game\tools\package.ps1
# 或直接双击项目根目录的「打包源码.cmd」

param(
  [string]$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path,
  [string]$OutDir = $null
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem | Out-Null

if (-not $OutDir) { $OutDir = $Root }
$stamp = Get-Date -Format 'yyyy-MM-dd'
$zipPath = Join-Path $OutDir "微积分冒险-公式之境-源码包-$stamp.zip"
$prefix = 'calculus-adventure'

# 根目录要带的文件（不存在的自动跳过）
$rootFiles = @(
  '.gitattributes',
  '.gitignore',
  'README.md',
  '数学核查记录.md',
  '环境说明.md',
  '试玩反馈表.md',
  '部署说明.md',
  '高数冒险小游戏项目对话记录.txt',
  '启动游戏.cmd',
  '一键推送.cmd',
  '生成二维码.cmd',
  '打包源码.cmd',
  '允许手机扫码访问-需管理员.cmd',
  '允许手机扫码访问-公用网络版.cmd',
  '撤销放行-需管理员.cmd'
)

# 任何层级都要排除的目录名
$excludeDirs = @(
  'node_modules', 'dist', '.vite', '.git', '.npm-cache',
  '.installers', '.pylibs', '.pylibs-pkgs', '.tmp', '.mem', '__pycache__'
)

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$fs = [System.IO.File]::Open($zipPath, [System.IO.FileMode]::Create)
$zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create)
$script:added = 0
$script:bytes = 0

function Add-Entry([string]$fullPath, [string]$relPath) {
  $relPath = $relPath -replace '\\', '/'
  $entry = $zip.CreateEntry("$prefix/$relPath", [System.IO.Compression.CompressionLevel]::Optimal)
  $out = $entry.Open()
  try {
    $bytes = [System.IO.File]::ReadAllBytes($fullPath)
    $out.Write($bytes, 0, $bytes.Length)
    $script:bytes += $bytes.Length
    $script:added++
  } finally {
    $out.Dispose()
  }
}

try {
  foreach ($f in $rootFiles) {
    $full = Join-Path $Root $f
    if (Test-Path -LiteralPath $full) { Add-Entry $full $f }
  }

  $gh = Join-Path $Root '.github\workflows\deploy.yml'
  if (Test-Path -LiteralPath $gh) { Add-Entry $gh '.github/workflows/deploy.yml' }

  # game 目录（源码主体）
  $gameRoot = Join-Path $Root 'game'
  Get-ChildItem -LiteralPath $gameRoot -Recurse -File -Force | ForEach-Object {
    $rel = $_.FullName.Substring($Root.Length + 1)
    $segments = $rel -split [regex]::Escape([string][System.IO.Path]::DirectorySeparatorChar)
    $skip = $false
    foreach ($seg in $segments) {
      if ($excludeDirs -contains $seg) { $skip = $true; break }
    }
    if ($skip) { return }
    if ($_.Extension -eq '.zip') { return }
    # 生成物 / 临时产物，不属于源码
    if ($_.Name -eq 'qr.png') { return }
    Add-Entry $_.FullName $rel
  }
} finally {
  $zip.Dispose()
  $fs.Close()
}

$info = Get-Item -LiteralPath $zipPath
Write-Host ''
Write-Host "打包完成：$($info.FullName)"
Write-Host ("包含 {0} 个文件，压缩后 {1:N0} KB" -f $script:added, ($info.Length / 1KB))
