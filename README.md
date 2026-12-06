# 研六精读 Pro（本地 + Tailscale 版）

专为 **iPad + Apple Pencil** 设计的 **考研英语（一）& 大学英语六级** 刷题网站。网站跑在你自己的 Windows 电脑上，iPad 通过 **Tailscale** 访问，不经过任何公网服务器。

## 运行方式
- 登录 Windows 后 15 秒，计划任务 **EngPrepProServer** 会以无窗口方式拉起 `scripts/server-daemon.mjs`，由它启动并守护 `vite preview`（`127.0.0.1:4173`）。全程没有黑框、没有弹窗，也不占任务栏。
- 守护进程每 15 秒探测一次 `/api/health`，连续 3 次失败会自动杀掉并重启服务；日志 `.cache/daemon.log`，状态 `.cache/supervisor.status.json`。
- `tailscale serve` 把它转成 HTTPS，只有你 tailnet 里的设备能访问：
  `https://desktop-tbrodhp.tail53cb8c.ts.net/`
- 查看状态：`powershell -ExecutionPolicy Bypass -File scripts\server-status.ps1`
- 手动启动：双击 `scripts\start-server-silent.vbs`（静默，不弹窗）；停止：`Stop-ScheduledTask EngPrepProServer` 后再结束 node 进程。
- 只改前端时 `npm run build` 即可，服务不用重启（直接读 `dist`）；改了 `server/localMediaPlugin.ts` 才需要重启守护进程。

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
