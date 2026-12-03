# 研六精读 Pro（本地 + Tailscale 版）

专为 **iPad + Apple Pencil** 设计的 **考研英语（一）& 大学英语六级** 刷题网站。网站跑在你自己的 Windows 电脑上，iPad 通过 **Tailscale** 访问，不经过任何公网服务器。

## 运行方式
- 电脑开机登录后会自动运行 `scripts/start-server.ps1`：检测到代码有改动就重新构建，然后在 `127.0.0.1:4173` 提供网页。
- `tailscale serve` 把它转成 HTTPS，只有你 tailnet 里的设备能访问：
  `https://desktop-tbrodhp.tail53cb8c.ts.net/`
- 手动启动：`powershell -ExecutionPolicy Bypass -File scripts\start-server.ps1`

## 在 iPad 上使用
1. iPad 打开 Tailscale App 并保持连接。
2. 用 **Safari** 打开上面的地址 → **分享 → 添加到主屏幕**。
3. 刷题记录、笔迹、Anki 制卡篮都保存在 iPad 本地；在设置里填 DeepSeek API Key（只存在 iPad 上）。

## 功能
- 内置 2010–2025 考研英语（一）16 套、2020–2025 六级 23 套真题；单篇即刷即改 / 整套模考。
- 左文右题分屏；Apple Pencil 落笔即写、手指滑动和点词；做题笔迹与复盘红笔分图层；二刷/三刷对比。
- 离线核心词典 + 熟词僻义 + 形近词对比 + 真题例句检索；DeepSeek 语境释义、长难句拆解、翻译作文批改。
- Anki：单张卡片直接打开 AnkiMobile；批量生成 `.apkg` 通过分享菜单导入。

## 本地开发
```bash
npm install
npm run dev
```
