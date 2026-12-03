# 📱 iPad 原生安装包 (.ipa) 无线升级与每 7 天全自动续签完整指南

本工程采用 **Capacitor iOS 原生封装 + GitHub Actions 云端自动构建 + SideStore 本机无线自签** 方案。**你平时去图书馆或寝室完全不需要开 Windows 电脑**，iPad 自己就能在后台自动完成 7 天免费证书续期与 App 新版本更新！

---

## 第一步：首次在 Windows 上引导安装 SideStore（仅需插线 1 次，5 分钟搞定）

1. 在电脑 PowerShell 中运行我为你写好的自动化准备脚本：
   ```powershell
   powershell -ExecutionPolicy Bypass -File g:\english-prep-ipad\scripts\setup-sidestore-helper.ps1
   ```
2. 脚本会自动帮你拉取 `SideStore.ipa` 与 `jitterbugpair.exe`，插上 iPad 解锁点击「信任」即可生成你的专属 `.mobiledevicepairing` 配对文件（发到 iPad「文件」App 保存）。
3. 在 iPad App Store 免费下载安装 **StosVPN**（或 **WireGuard** 导入 SideStore 官方本地回环配置）。
4. 用电脑上的 **AltServer**（按住 `Shift` 点击托盘图标 → `Sideload .ipa`）将 `SideStore.ipa` 装入 iPad。
5. 在 iPad「设置 → 隐私与安全性 → 开发者模式」开启开发者模式并信任证书；打开 **StosVPN** 连接后打开 **SideStore**，导入刚才生成的 `.mobiledevicepairing` 文件并登录你的 Apple ID（建议用专门的小号或主力号均可，走苹果官方 Xcode 免费开发者接口）。

---

## 第二步：添加「研六精读 Pro」专属无线订阅源（以后改代码点一下即更新！）

每次我们把代码推送到你的 GitHub 仓库（如 `dddandan347/english-prep-ipad`），GitHub Actions 会自动使用苹果 macOS 服务器编译最新 `EngPrepPro.ipa` 并自动更新 `altsource.json`。

1. 打开 iPad 上的 **SideStore** → 底部切到 **Sources（软件源）** → 点击右上角 `+` 号。
2. 填入你的仓库订阅源地址：
   ```text
   https://raw.githubusercontent.com/<你的GitHub用户名>/english-prep-ipad/main/altsource.json
   ```
3. 安装 **研六精读 Pro**！以后每次我们加了新功能，你只要在 SideStore 里点一下 **Update**，所有本地刷题记录、Apple Pencil 笔迹、缓存词库都会**无损保留**！
   *(也可以直接下载 GitHub Actions / Releases 里的 `EngPrepPro.ipa` 在 SideStore 点 `+` 手动安装。)*

---

## 第三步：配置 iPad「快捷指令」每 3 天全自动静默续签（永不掉签！）

免费 Apple ID 签名的有效期是 **7 天**。设置好下面这条自动化后，iPad 会在连着 Wi-Fi 时自动帮你把有效期刷满回 7 天，连电脑都不用开：

1. 打开 iPad 系统自带的 **「快捷指令 (Shortcuts)」** App → 切换到 **「自动化 (Automation)」** → 右上角点击 `+` 新建个人自动化。
2. 选择触发条件：**「特定时间」** → 设为 **凌晨 04:00（或你平时玩 iPad 的时间如晚上 21:00）** → 重复选 **「每天」或「每周三、周日」** → 勾选 **「立即运行（不询问）」**。
3. 点击「新建空白自动化」，依次添加以下 4 个动作：
   * **动作 1**：搜索 `StosVPN`（或 `WireGuard`）→ 选择 **「设置 VPN：连接 StosVPN」**。
   * **动作 2**：搜索 `等待` → 设置 **「等待 3 秒」**（确保本地回环隧道连通）。
   * **动作 3**：搜索 `SideStore` → 选择 **「Refresh All Apps（刷新全部应用证书）」**。
   * **动作 4**：搜索 `StosVPN` → 选择 **「设置 VPN：断开连接」**。
4. 点击右上角「完成」！从此每到设定时间，iPad 自动在几秒钟内把 SideStore 和「研六精读 Pro」的剩余天数重置回 **7 Days**，真正实现永久免签体验！
