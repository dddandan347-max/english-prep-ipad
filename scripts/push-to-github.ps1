<#
.SYNOPSIS
  研六精读 Pro · 一键更新 SideStore 订阅源并推送代码至 GitHub（自动触发 macOS 云打包 .ipa）
.DESCRIPTION
  关联你的 Google 账号 (dddandan347@gmail.com) 对应的 GitHub 仓库：
  1. 提示确认 GitHub 用户名与仓库名（默认 english-prep-ipad）；
  2. 自动更新 altsource.json 中的 GitHub 仓库与订阅链接；
  3. 配置 origin 远端并执行 git push -u origin main（Windows Git Credential Manager 会弹出浏览器，选择 Google 登录授权即可）；
  4. 推送完成后，GitHub Actions 会自动编译 EngPrepPro.ipa 并更新 SideStore 订阅源！
#>

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $RepoRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  🚀 研六精读 Pro · GitHub 云端自动编译 .ipa 推送助手" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "当前 Git 配置邮箱: $(git config user.email)" -ForegroundColor DarkGray
Write-Host ""

$GhUser = Read-Host "请输入你用 dddandan347@gmail.com 登录的 GitHub 用户名 (直接回车默认 dddandan347-max)"
if ([string]::IsNullOrWhiteSpace($GhUser)) {
    $GhUser = "dddandan347-max"
}

$RepoName = Read-Host "请输入已在 GitHub 新建的仓库名 (直接回车默认 english-prep-ipad)"
if ([string]::IsNullOrWhiteSpace($RepoName)) {
    $RepoName = "english-prep-ipad"
}

$FullRepo = "$GhUser/$RepoName"
$RemoteUrl = "https://github.com/$FullRepo.git"

Write-Host "[*] 正在同步更新 SideStore 订阅源 altsource.json -> $FullRepo ..." -ForegroundColor Cyan
node scripts/update-altsource.mjs --repo $FullRepo --version "1.0.0"

$Dirty = git status --porcelain
if ($Dirty) {
    git add altsource.json
    git commit -m "chore: configure SideStore altsource for $FullRepo"
}

$ExistingOrigin = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $ExistingOrigin) {
    git remote set-url origin $RemoteUrl
} else {
    git remote add origin $RemoteUrl
}

Write-Host ""
Write-Host "[*] 准备推送到 $RemoteUrl" -ForegroundColor Green
Write-Host "    (若尚未在 GitHub 网页创建公开仓库 $RepoName，请先点 https://github.com/new 创建空仓库再按回车)" -ForegroundColor Yellow
Read-Host "确认仓库已创建后，按回车键开始推送（如弹出登录窗口请用浏览器 Google 账号授权）"

git push -u origin main

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "🎉 推送完成！下一步：" -ForegroundColor Green
Write-Host "1. 打开 https://github.com/$FullRepo/actions 查看 macOS 云编译进度（约 4-6 分钟生成 EngPrepPro.ipa）"
Write-Host "2. 在 iPad SideStore -> Sources 添加你的专属无线更新源："
Write-Host "   https://raw.githubusercontent.com/$FullRepo/main/altsource.json" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Green

Pop-Location
