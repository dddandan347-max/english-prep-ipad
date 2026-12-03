# 研六精读 Pro · 本地服务器（供 iPad 通过 Tailscale 访问）
# 构建网页（如有更新）并在本机 127.0.0.1:4173 提供服务，由 `tailscale serve` 转成 HTTPS 给 tailnet 内设备访问。
$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

$needBuild = -not (Test-Path "dist\index.html")
if (-not $needBuild) {
  $distTime = (Get-Item "dist\index.html").LastWriteTime
  $newer = Get-ChildItem "src","public","index.html","vite.config.ts","package.json" -Recurse -File |
    Where-Object { $_.LastWriteTime -gt $distTime } | Select-Object -First 1
  $needBuild = [bool]$newer
}
if ($needBuild) { npm run build }

# Already running? Then do nothing.
$inUse = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue
if ($inUse) { Write-Host "Server already listening on 4173"; exit 0 }

npx vite preview --host 127.0.0.1 --port 4173 --strictPort
