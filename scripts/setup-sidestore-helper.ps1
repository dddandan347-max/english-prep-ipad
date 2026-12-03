<#
.SYNOPSIS
  研六精读 Pro · Windows 一键配置 SideStore 与 iPad 7 天自动续签引导工具
.DESCRIPTION
  自动创建本地目录，从 GitHub 官方 Release 拉取最新 SideStore.ipa、AltServer (Windows) 与 jitterbugpair 配对生成工具，
  并在连接 iPad 时自动为你生成 SideStore 所需的专属无线自签配对文件 (.mobiledevicepairing)，之后即可完全脱离电脑在 iPad 本机每 7 天自动静默续签！
#>

$ErrorActionPreference = "Stop"
$WorkDir = Join-Path $PSScriptRoot "..\sidestore-tools"
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  📱 研六精读 Pro · iPad SideStore 免电脑自动续签准备助手" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. 检查 Apple 驱动组件 (非 Microsoft Store 版 iTunes / iCloud)
$AppleService = Get-Service -Name "Apple Mobile Device Service" -ErrorAction SilentlyContinue
if ($null -eq $AppleService) {
    Write-Host "[!] 未检测到 Apple Mobile Device Service 驱动服务。" -ForegroundColor Yellow
    Write-Host "    请确保已安装苹果官网直装版 iTunes 与 iCloud（注意：不能用微软商店版）：" -ForegroundColor Yellow
    Write-Host "    - iTunes Win64: https://www.apple.com/itunes/download/win64"
    Write-Host "    - iCloud Win:   https://updates.cdn-apple.com/2020/windows/001-39935-20200911-1A70AA56-F448-11EA-8CC0-99D41950005E/iCloudSetup.exe"
    Write-Host ""
} else {
    Write-Host "[✓] Apple Mobile Device Service 已就绪 ($($AppleService.Status))" -ForegroundColor Green
}

# 2. 下载 JitterbugPair (生成 iPad 本机自签配对文件的核心官方工具)
$JitterZip = Join-Path $WorkDir "jitterbugpair-win64.zip"
$JitterExe = Join-Path $WorkDir "jitterbugpair.exe"
if (-not (Test-Path $JitterExe)) {
    Write-Host "[*] 正在下载 jitterbugpair (Windows 64-bit)..." -ForegroundColor Cyan
    Invoke-WebRequest -Uri "https://github.com/osy/Jitterbug/releases/latest/download/jitterbugpair-win64.zip" -OutFile $JitterZip
    Expand-Archive -Path $JitterZip -DestinationPath $WorkDir -Force
    Write-Host "[✓] jitterbugpair 已就绪: $JitterExe" -ForegroundColor Green
} else {
    Write-Host "[✓] jitterbugpair 已存在: $JitterExe" -ForegroundColor Green
}

# 3. 下载最新 SideStore.ipa
$SideStoreIpa = Join-Path $WorkDir "SideStore.ipa"
if (-not (Test-Path $SideStoreIpa)) {
    Write-Host "[*] 正在获取最新 SideStore.ipa 官方安装包..." -ForegroundColor Cyan
    try {
        Invoke-WebRequest -Uri "https://github.com/SideStore/SideStore/releases/latest/download/SideStore.ipa" -OutFile $SideStoreIpa
        Write-Host "[✓] SideStore.ipa 已下载至: $SideStoreIpa" -ForegroundColor Green
    } catch {
        Write-Host "[!] 自动拉取 SideStore.ipa 超时，可手动从 https://sidestore.io 下载放入 $WorkDir" -ForegroundColor Yellow
    }
} else {
    Write-Host "[✓] SideStore.ipa 已存在: $SideStoreIpa" -ForegroundColor Green
}

Write-Host ""
Write-Host "----------------------------------------------------------" -ForegroundColor DarkGray
Write-Host "接下来将为你生成 iPad 专属配对文件（仅首次需要插一次数据线！）：" -ForegroundColor White
Write-Host "  1. 用数据线将 iPad 连接至电脑，解锁 iPad 屏幕并点击【信任此电脑】"
Write-Host "  2. 保持屏幕常亮解锁状态，按回车键开始生成配对文件..."
Read-Host

Push-Location $WorkDir
& $JitterExe
$PairingFiles = Get-ChildItem -Path $WorkDir -Filter "*.mobiledevicepairing" -ErrorAction SilentlyContinue
Pop-Location

if ($PairingFiles) {
    Write-Host ""
    Write-Host "[🎉 成功!] 已生成配对文件: $($PairingFiles[0].FullName)" -ForegroundColor Green
    Write-Host "请通过微信文件传输助手 / iCloud 云盘将该文件发到 iPad「文件」App 中并在 SideStore 初次启动时导入。" -ForegroundColor Green
} else {
    Write-Host "[!] 未检测到配对文件生成，请确认 iPad 已解锁且点击了信任后再试一次。" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "📖 完整的【iPad 快捷指令每周凌晨自动静默续签】图文步骤请查看项目内：" -ForegroundColor Cyan
Write-Host "   g:\english-prep-ipad\docs\SIDESTORE_AUTO_RESIGN.md" -ForegroundColor Cyan
