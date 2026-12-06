# EngPrep Pro · 服务状态一目了然
# 用法：右键「使用 PowerShell 运行」，或 powershell -File scripts\server-status.ps1
$ErrorActionPreference = 'SilentlyContinue'
$port = 4173
$root = Resolve-Path (Join-Path $PSScriptRoot "..")

Write-Host ""
Write-Host "  EngPrep Pro 本地服务" -ForegroundColor Cyan
Write-Host "  --------------------" -ForegroundColor DarkGray

# 1) HTTP 健康
try {
  $h = Invoke-RestMethod "http://127.0.0.1:$port/api/health" -TimeoutSec 3
  Write-Host "  服务     : 在线 (127.0.0.1:$port)" -ForegroundColor Green
} catch {
  Write-Host "  服务     : 不可达" -ForegroundColor Red
}

# 2) 守护进程状态文件
$statusFile = Join-Path $root ".cache\supervisor.status.json"
if (Test-Path $statusFile) {
  $s = Get-Content $statusFile -Raw | ConvertFrom-Json
  $upd = [datetime]::Parse($s.updatedAt)
  $ago = [int]((Get-Date) - $upd).TotalSeconds
  Write-Host "  守护进程 : PID $($s.supervisorPid)，已重启 $($s.supervisorRestarts) 次，$ago 秒前自检" -ForegroundColor Green
  Write-Host "  服务进程 : PID $($s.serverPid)" -ForegroundColor DarkGray
} else {
  Write-Host "  守护进程 : 没有状态文件（可能未运行过）" -ForegroundColor Yellow
}

# 3) 开机自启任务
$t = Get-ScheduledTask -TaskName "EngPrepProServer"
if ($t) {
  $info = Get-ScheduledTaskInfo -TaskName "EngPrepProServer"
  Write-Host "  开机自启 : $($t.State)，上次启动 $($info.LastRunTime)" -ForegroundColor Green
} else {
  Write-Host "  开机自启 : 计划任务缺失" -ForegroundColor Yellow
}

# 4) Tailscale 转发
$ts = & tailscale serve status 2>$null
if ($ts -match "4173") {
  Write-Host "  外网入口 : 已转发（tailscale serve → 4173）" -ForegroundColor Green
} else {
  Write-Host "  外网入口 : 未检测到 tailscale serve 转发" -ForegroundColor Yellow
}

# 5) 同步快照
$syncDir = Join-Path $root ".backups\sync"
if (Test-Path $syncDir) {
  $files = Get-ChildItem $syncDir -Filter *.json | Sort-Object LastWriteTime -Descending
  if ($files.Count -gt 0) {
    Write-Host "  最近同步 : $($files[0].LastWriteTime)（共 $($files.Count) 份归档）" -ForegroundColor Green
  } else {
    Write-Host "  最近同步 : 归档目录为空" -ForegroundColor Yellow
  }
} else {
  Write-Host "  最近同步 : 还没有来自 iPad 的快照" -ForegroundColor Yellow
}

Write-Host ""
