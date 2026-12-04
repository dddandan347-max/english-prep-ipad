$ErrorActionPreference = 'SilentlyContinue'
$port = 4173
Write-Host "=== EngPrepPro Local Server Status ===" -ForegroundColor Cyan

$node = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -like '*4173*' }
if ($node) {
  Write-Host "Process: RUNNING (PID $($node.ProcessId))" -ForegroundColor Green
} else {
  Write-Host "Process: NOT RUNNING" -ForegroundColor Yellow
}

try {
  $h = Invoke-RestMethod "http://127.0.0.1:$port/api/health" -TimeoutSec 3
  Write-Host "Health:  $($h | ConvertTo-Json -Compress)" -ForegroundColor Green
} catch {
  Write-Host "Health:  UNREACHABLE" -ForegroundColor Red
}

try {
  $c = Invoke-RestMethod "http://127.0.0.1:$port/api/cache-stats" -TimeoutSec 3
  $mb = [math]::Round(($c.totalBytes / 1MB), 1)
  Write-Host "Cache:   $($c.count) files ($mb MB)"
} catch {}

try {
  $b = Invoke-RestMethod "http://127.0.0.1:$port/api/backup" -TimeoutSec 3
  Write-Host "Backups: $($b.files.Count) snapshot(s)"
} catch {}
