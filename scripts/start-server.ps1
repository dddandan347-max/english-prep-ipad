# 研六精读 Pro · 本地服务器（供 iPad 通过 Tailscale 访问）
# 构建网页（如有更新）并在本机 127.0.0.1:4173 提供服务，由 `tailscale serve` 转成 HTTPS 给 tailnet 内设备访问。
param(
  [switch]$Daemon
)

$ErrorActionPreference = "Stop"

# Git Bash / 部分启动器会同时注入 HTTP_PROXY 与 http_proxy，Windows 环境变量本身不区分大小写，
# 于是 Start-Process 在构造环境字典时会抛「已添加项。字典中的关键字:HTTP_PROXY」。先清掉代理变量
# 再启动（构建与本地预览都不需要代理，依赖已在 node_modules 内）。
foreach ($proxyVar in @('http_proxy', 'https_proxy', 'all_proxy', 'no_proxy')) {
  try { [Environment]::SetEnvironmentVariable($proxyVar, $null, 'Process') } catch {}
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

# Already running? Then do nothing.
$inUse = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue
if ($inUse) {
  if (-not $Daemon) { Write-Host "Server already listening on 4173" }
  exit 0
}

$needBuild = -not (Test-Path "dist\index.html")
if (-not $needBuild) {
  $distTime = (Get-Item "dist\index.html").LastWriteTime
  $newer = Get-ChildItem "src","public","index.html","vite.config.ts","package.json","server" -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -gt $distTime } | Select-Object -First 1
  $needBuild = [bool]$newer
}

if ($needBuild) {
  if ($Daemon) {
    $cacheDir = Join-Path $root ".cache"
    New-Item -ItemType Directory -Force $cacheDir | Out-Null
    $p = Start-Process -FilePath "npm.cmd" -ArgumentList @("run", "build") -WorkingDirectory $root -WindowStyle Hidden -Wait -PassThru `
      -RedirectStandardOutput (Join-Path $cacheDir "build.log") `
      -RedirectStandardError (Join-Path $cacheDir "build.err.log")
    if ($p.ExitCode -ne 0) { exit $p.ExitCode }
  } else {
    npm run build
  }
}

$nodeExe = (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $nodeExe) { $nodeExe = "node.exe" }
$viteBin = Join-Path $root "node_modules\vite\bin\vite.js"

if ($Daemon) {
  $cacheDir = Join-Path $root ".cache"
  New-Item -ItemType Directory -Force $cacheDir | Out-Null

  # 与开机计划任务走同一条路径：守护进程负责拉起并看住 vite preview。
  Start-Process -FilePath $nodeExe -ArgumentList @((Join-Path $root "scripts\server-daemon.mjs")) `
    -WorkingDirectory $root -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $cacheDir "daemon.stdout.log") `
    -RedirectStandardError (Join-Path $cacheDir "daemon.stderr.log") | Out-Null
  exit 0
}

& $nodeExe $viteBin preview --host 127.0.0.1 --port 4173 --strictPort
