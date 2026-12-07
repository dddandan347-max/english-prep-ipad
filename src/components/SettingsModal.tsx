import React, { useState } from 'react';
import { X, Settings, Download, Upload, CheckCircle2, Smartphone } from 'lucide-react';
import { shareOrDownloadFile } from '@/services/fileShare';
import type { AppSettings } from '@/types/anki';
import {
  exportFullBackupJson,
  importFullBackupJson,
  exportIntensiveCachePack,
  importIntensiveCachePack,
} from '@/db/database';
import { READING_FONT_OPTIONS, resolveReadingFontCss } from '@/config/readingFonts';
import { UI_THEME_LIST } from '@/config/uiThemes';
import { callDeepSeekChat } from '@/services/deepseekService';
import { EDGE_TTS_VOICES } from '@/services/speechService';
import {
  pullAndMergeFromServer,
  readSyncStatus,
  syncNow,
  type SyncStatus,
} from '@/services/autoSyncService';
import { EXAM_TARGET } from '@/config/examTarget';
import { SettingsAdvancedSections } from './SettingsAdvancedSections';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onSave, onClose }) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [testingApi, setTestingApi] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'overwrite'>('merge');
  const [storageQuota, setStorageQuota] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number } | null>(null);
  const [cacheBuckets, setCacheBuckets] = useState<Record<
    string,
    { label: string; count: number; totalBytes: number }
  > | null>(null);
  const [autoSync, setAutoSync] = useState<SyncStatus | null>(() => readSyncStatus());
  const [offlinePack, setOfflinePack] = useState<{ files: number; version: string } | null>(null);
  const [checkingOffline, setCheckingOffline] = useState(false);
  const isSecureOfflineCapable =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    typeof caches !== 'undefined';
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as { standalone?: boolean }).standalone));

  React.useEffect(() => {
    const onAutoSync = (event: Event) => {
      const detail = (event as CustomEvent<SyncStatus>).detail;
      if (detail) setAutoSync(detail);
    };
    window.addEventListener('engprep-auto-sync', onAutoSync);
    // 进设置页时静默探一次离线包，就绪就直接挂绿标，不用用户点
    if (!isSecureOfflineCapable) return () => window.removeEventListener('engprep-auto-sync', onAutoSync);
    void (async () => {
      try {
        const keys = await caches.keys();
        const current = keys.filter((k) => k.startsWith('engprep-offline-')).sort().pop();
        if (!current) return;
        const cache = await caches.open(current);
        const requests = await cache.keys();
        setOfflinePack({ files: requests.length, version: current.replace('engprep-offline-', '') });
      } catch {
        /* 缓存 API 不可用时忽略 */
      }
    })();
    return () => window.removeEventListener('engprep-auto-sync', onAutoSync);
  }, [isSecureOfflineCapable]);

  React.useEffect(() => {
    void fetch('./api/cache-stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.count === 'number') setCacheStats(d);
      })
      .catch(() => {});
    void fetch('./api/cache/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && d.buckets) setCacheBuckets(d.buckets);
      })
      .catch(() => {});
    if (navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then((est) => {
          if (typeof est.usage === 'number' && typeof est.quota === 'number') {
            setStorageQuota({
              usageMb: +(est.usage / 1024 / 1024).toFixed(1),
              quotaMb: Math.round(est.quota / 1024 / 1024),
            });
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleSave = async () => {
    await onSave(form);
    setStatusMsg('✅ 设置已保存生效');
  };

  const handleTestDeepSeek = async () => {
    await onSave(form);
    setTestingApi(true);
    setStatusMsg(null);
    try {
      const reply = await callDeepSeekChat(
        [{ role: 'user', content: '请回复 OK 两个字母验证连接' }],
        { useReasoner: false }
      );
      setStatusMsg(`✅ DeepSeek 接口连通成功！返回: ${reply.slice(0, 30)}`);
    } catch (err) {
      setStatusMsg(`❌ 连接失败: ${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setTestingApi(false);
    }
  };

  const handleBackupExport = async () => {
    const json = await exportFullBackupJson();
    const filename = `EngPrepPro_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    await shareOrDownloadFile(blob, filename, '备份短短英语全量学习记录与手写笔迹');
    setStatusMsg('✅ 已生成全量备份文件（含刷题快照、Apple Pencil 笔迹与 Anki 卡片库）');
  };

  const handleBackupImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await importFullBackupJson(String(reader.result || ''), restoreMode);
          setStatusMsg(
            `✅ 恢复成功 (${restoreMode === 'merge' ? '合并去重' : '全量覆盖'})：${res.attemptsCount} 条做题记录、${res.strokesCount} 笔手写批注、${res.ankiCount} 张 Anki 卡片`
          );
        } catch (err) {
          setStatusMsg(`❌ 恢复失败: ${err instanceof Error ? err.message : '文件格式错误'}`);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const formatSyncTime = (ts: number): string => {
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const autoSyncLine = (() => {
    if (form.autoSyncEnabled === false) return '已关闭自动同步：只在下方手动「推送进度」时上传';
    if (autoSync?.ok && autoSync.counts) {
      const attempts = autoSync.counts.attempts ?? 0;
      const strokes = autoSync.counts.inkStrokes ?? 0;
      const anki = autoSync.counts.ankiQueue ?? 0;
      return `上次自动同步 ${formatSyncTime(autoSync.at)} · ${attempts} 卷记录 / ${strokes} 笔迹 / ${anki} 张卡`;
    }
    if (autoSync?.ok) return `上次自动同步 ${formatSyncTime(autoSync.at)}`;
    if (autoSync?.error === '电脑不在线') return '电脑当前不在线，等它开机联网后会自动补推';
    if (autoSync?.error) return `上次同步失败：${autoSync.error}`;
    return 'iPad 联网时自动把进度推回电脑（开机自启服务已就绪）';
  })();

  const handleSyncNow = async () => {
    setStatusMsg('⏳ 正在推送到电脑…');
    const result = await syncNow({ force: true });
    setAutoSync(result);
    if (result.ok) {
      const mb = result.bytes ? `${(result.bytes / 1024 / 1024).toFixed(1)} MB` : '';
      setStatusMsg(`✅ 已推送到电脑 ${mb}，并留了一份时间戳快照`);
    } else {
      setStatusMsg(`❌ ${result.error || '推送失败'}（电脑服务未启动或不在同一网络）`);
    }
  };

  const handlePullMerge = async () => {
    setStatusMsg('⏳ 正在从电脑拉取快照并按时间戳合并…');
    const res = await pullAndMergeFromServer();
    if (res.ok) {
      const conflictNote =
        (res.conflicts || 0) > 0
          ? `（检测到 ${res.conflicts} 处记录差异，已保留本机较新的 ${res.newerLocalSkipped || 0} 条）`
          : '';
      setStatusMsg(
        `✅ 双向合并完成：合入 ${res.attemptsCount ?? 0} 条记录 / ${res.strokesCount ?? 0} 笔迹 / ${res.ankiCount ?? 0} 张卡${conflictNote}`
      );
    } else {
      setStatusMsg(`❌ ${res.error || '拉取合并失败'}`);
    }
  };

  const handleCheckOfflinePack = async () => {
    if (!isSecureOfflineCapable) {
      setOfflinePack(null);
      setStatusMsg(
        '⚠️ 当前不是 HTTPS 安全连接（iPad 禁止普通 HTTP 地址离线缓存）。请改用 https://desktop-tbrodhp.tail53cb8c.ts.net/ 打开。'
      );
      return;
    }

    setCheckingOffline(true);
    try {
      // 确保 Service Worker 已注册并就绪
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      await reg.update().catch(() => {});

      // 在线时主动拉取最新清单，缺哪个文件直接补齐
      let manifest: { version: string; files: string[] } | null = null;
      try {
        const res = await fetch('./precache-manifest.json', { cache: 'no-store' });
        if (res.ok) manifest = (await res.json()) as { version: string; files: string[] };
      } catch {
        /* 离线状态回退到本地已有缓存统计 */
      }

      if (manifest && Array.isArray(manifest.files) && manifest.files.length > 0) {
        const cacheName = `engprep-offline-${manifest.version}`;
        const cache = await caches.open(cacheName);
        const absFiles = manifest.files.map((f) => new URL(f, window.location.href).href);
        const allKeys = await caches.keys();
        const oldOfflineCaches = await Promise.all(
          allKeys
            .filter((k) => k !== cacheName && k.startsWith('engprep-offline-'))
            .map((k) => caches.open(k))
        );
        const missing: string[] = [];
        for (const url of absFiles) {
          const hit = await cache.match(url, { ignoreVary: true });
          if (hit) continue;
          let reused = false;
          if (url.includes('/assets/')) {
            for (const oldCache of oldOfflineCaches) {
              const oldHit = await oldCache.match(url, { ignoreVary: true });
              if (oldHit && oldHit.ok) {
                await cache.put(url, oldHit.clone());
                reused = true;
                break;
              }
            }
          }
          if (!reused) missing.push(url);
        }

        let failed = 0;
        if (missing.length > 0) {
          setStatusMsg(`⏳ 发现缺少 ${missing.length} 个文件，正在下载补全离线包…`);
          const BATCH = 6;
          for (let i = 0; i < missing.length; i += BATCH) {
            const batch = missing.slice(i, i + BATCH);
            await Promise.all(
              batch.map(async (url) => {
                try {
                  const mode = url.includes('/assets/') ? 'default' : 'no-cache';
                  const r = await fetch(new Request(url, { cache: mode }));
                  if (r.ok) {
                    await cache.put(url, r);
                  } else {
                    failed += 1;
                  }
                } catch {
                  failed += 1;
                }
              })
            );
          }
        }

        const cachedCount = absFiles.length - failed;
        setOfflinePack({ files: cachedCount, version: manifest.version });
        if (failed === 0) {
          setStatusMsg(
            isStandalonePwa
              ? `✅ 离线包已就绪：${cachedCount}/${absFiles.length} 个文件（v${manifest.version}），电脑关机也能直接从桌面图标打开`
              : `✅ 当前 Safari 网页离线包已就绪：${cachedCount}/${absFiles.length} 个文件（v${manifest.version}）。注意：如果用「添加到主屏幕」图标打开，装好桌面图标后需从桌面图标再打开一次完成缓存。`
          );
        } else {
          setStatusMsg(
            `⚠️ 离线包未完整（已缓存 ${cachedCount}/${absFiles.length}，失败 ${failed} 个），请确认电脑已开机且 Tailscale 已连接后重试`
          );
        }
        return;
      }

      // 离线 fallback：只读本地 caches
      const keys = await caches.keys();
      const available = keys.filter((k) => k.startsWith('engprep-offline-')).sort();
      const current = available[available.length - 1];
      if (!current) {
        setOfflinePack(null);
        setStatusMsg('⚠️ 离线包还没下载完：请连上电脑网络后点击「检查离线包」补全');
        return;
      }
      const cache = await caches.open(current);
      const requests = await cache.keys();
      const version = current.replace('engprep-offline-', '');
      setOfflinePack({ files: requests.length, version });
      setStatusMsg(
        `✅ 离线包已就绪：${requests.length} 个文件（v${version}），电脑关机也能打开刷题`
      );
    } catch (err) {
      setStatusMsg(`❌ 检查离线包失败：${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setCheckingOffline(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-4">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-extrabold">系统设置 · DeepSeek · Anki 联动 · 备份</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-5 p-6 text-xs">
          {/* DeepSeek Config */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold">🧠 DeepSeek 官方 / 兼容接口配置</h4>
                {/* #60 API Endpoint Presets */}
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {[
                    { label: 'DeepSeek 官方', url: 'https://api.deepseek.com', fast: 'deepseek-chat', reason: 'deepseek-reasoner' },
                    { label: '硅基流动', url: 'https://api.siliconflow.cn/v1', fast: 'deepseek-ai/DeepSeek-V3', reason: 'deepseek-ai/DeepSeek-R1' },
                    { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', fast: 'deepseek/deepseek-chat-v3-0324', reason: 'deepseek/deepseek-r1' },
                    { label: '本地 Ollama', url: 'http://127.0.0.1:11434/v1', fast: 'deepseek-r1:7b', reason: 'deepseek-r1:14b' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          deepseekBaseUrl: p.url,
                          fastModel: p.fast,
                          reasoningModel: p.reason,
                        })
                      }
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${
                        form.deepseekBaseUrl === p.url
                          ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={testingApi}
                onClick={() => void handleTestDeepSeek()}
                className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white"
              >
                {testingApi ? '测试中…' : '保存并测试连通性'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  DeepSeek API Key
                </label>
                <input
                  type="password"
                  value={form.deepseekApiKey}
                  onChange={(e) => setForm({ ...form, deepseekApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  默认使用<b>内置 Key</b>，电脑和 iPad 都不用填。手动改成别的 Key 会以你填的为准
                  （内置值不会再覆盖它）。内置值不进备份、不走同步上传，所以备份文件里这一项永远是空的。
                </p>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  API Base URL
                </label>
                <input
                  type="text"
                  value={form.deepseekBaseUrl}
                  onChange={(e) => setForm({ ...form, deepseekBaseUrl: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    极速查词模型 (V3)
                  </label>
                  <input
                    type="text"
                    value={form.fastModel}
                    onChange={(e) => setForm({ ...form, fastModel: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    深度阅卷模型 (R1)
                  </label>
                  <input
                    type="text"
                    value={form.reasoningModel}
                    onChange={(e) => setForm({ ...form, reasoningModel: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Reading & Paper Theme */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <h4 className="text-sm font-bold">📖 iPad 卷面护眼主题与发音偏好</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-semibold text-[var(--text-secondary)]">
                    🎨 界面 UI 风格（10 套浅色/暗夜皮肤）
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, paperTheme: 'auto' })}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      form.paperTheme === 'auto'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-[var(--bg-panel)] hover:bg-stone-500/12'
                    }`}
                  >
                    跟随系统
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {UI_THEME_LIST.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setForm({ ...form, paperTheme: t.key })}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-all ${
                        form.paperTheme === t.key
                          ? 'border-blue-500 bg-blue-500/12 font-bold ring-1 ring-blue-500/40'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-stone-400'
                      }`}
                    >
                      <span
                        style={{
                          background: `linear-gradient(135deg, ${t.swatches[0]} 50%, ${t.swatches[3]} 50%)`,
                        }}
                        className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/25"
                      />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  正文字号与排版 (#93 字体/行距)
                </label>
                <div className="flex gap-1.5">
                  {[0.92, 1.0, 1.12, 1.25].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setForm({ ...form, fontSizeScale: sc })}
                      className={`flex-1 rounded-lg py-1.5 font-mono font-semibold ${
                        form.fontSizeScale === sc
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {Math.round(sc * 100)}%
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {READING_FONT_OPTIONS.map((ff) => (
                    <button
                      key={ff.key}
                      type="button"
                      title={ff.desc}
                      onClick={() => setForm({ ...form, readingFontFamily: ff.key })}
                      style={{ fontFamily: ff.cssFamily }}
                      className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold transition-colors ${
                        (form.readingFontFamily || 'serif') === ff.key
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-[var(--bg-panel)] hover:bg-stone-500/10'
                      }`}
                    >
                      {ff.label}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="shrink-0 text-[11px] text-[var(--text-secondary)]">行距</span>
                  {[1.65, 1.82, 2.0].map((lh) => (
                    <button
                      key={lh}
                      type="button"
                      onClick={() => setForm({ ...form, readingLineHeight: lh })}
                      className={`flex-1 rounded-lg px-2 py-1 font-mono font-semibold ${
                        (form.readingLineHeight || 1.82) === lh
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {lh}x
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    fontFamily: resolveReadingFontCss(form.readingFontFamily || 'serif'),
                    lineHeight: form.readingLineHeight || 1.82,
                  }}
                  className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)]"
                >
                  The quick brown fox jumps over the lazy dog. 考研与六级真题阅读排版预览。
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  默认查词发音
                </label>
                <div className="flex gap-1.5">
                  {[
                    { k: 'us', label: '美音 US' },
                    { k: 'uk', label: '英音 UK' },
                  ].map((ac) => (
                    <button
                      key={ac.k}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, pronunciationAccent: ac.k as 'us' | 'uk' })
                      }
                      className={`flex-1 rounded-lg py-1.5 font-semibold ${
                        form.pronunciationAccent === ac.k
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {ac.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  精读朗读人声（Edge 神经网络音色）
                </label>
                <select
                  value={form.ttsVoice || 'auto'}
                  onChange={(e) => setForm({ ...form, ttsVoice: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium"
                >
                  {EDGE_TTS_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                  <span>Apple Pencil 基准线宽</span>
                  <span className="font-mono">{(form.inkBaseSize ?? 3.2).toFixed(1)}px</span>
                </label>
                <input
                  type="range"
                  min={1.8}
                  max={5.5}
                  step={0.2}
                  value={form.inkBaseSize ?? 3.2}
                  onChange={(e) => setForm({ ...form, inkBaseSize: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                  <span>压感粗细变化 (Thinning)</span>
                  <span className="font-mono">{(form.inkThinning ?? 0.45).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={form.inkThinning ?? 0.45}
                  onChange={(e) => setForm({ ...form, inkThinning: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2">
                <div>
                  <div className="font-semibold">左手书写镜像模式</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    把旁批区移到段落左侧，防左手腕误触
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(form.leftHandedMode)}
                  onChange={(e) => setForm({ ...form, leftHandedMode: e.target.checked })}
                  className="h-4 w-4 accent-blue-600"
                />
              </div>
            </div>
          </section>

          {/* Anki Deck Mapping */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <h4 className="text-sm font-bold">🗂️ iPad AnkiMobile 目标牌组层级配置</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  考研英一词汇牌组名
                </label>
                <input
                  type="text"
                  value={form.ankiKaoyanVocabDeck}
                  onChange={(e) => setForm({ ...form, ankiKaoyanVocabDeck: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  考研长难句拆解牌组名
                </label>
                <input
                  type="text"
                  value={form.ankiKaoyanSentenceDeck}
                  onChange={(e) => setForm({ ...form, ankiKaoyanSentenceDeck: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  英语六级词汇牌组名
                </label>
                <input
                  type="text"
                  value={form.ankiCet6VocabDeck}
                  onChange={(e) => setForm({ ...form, ankiCet6VocabDeck: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  Anki 账户名 (可选，默认留空自动匹配当前账户)
                </label>
                <input
                  type="text"
                  value={form.ankiProfileName}
                  onChange={(e) => setForm({ ...form, ankiProfileName: e.target.value })}
                  placeholder="默认留空即可"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  URL 秒送笔记类型（导入任意 .apkg 后自动拥有专用模板，中文内置叫「基础」）
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <input
                    type="text"
                    value={form.ankiNoteType || '基础'}
                    onChange={(e) => setForm({ ...form, ankiNoteType: e.target.value })}
                    className="min-w-44 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                  />
                  {[
                    { nt: '研六精读Pro·语境与长难句双模卡', label: '专用双模卡', f: 'Front', b: 'Back' },
                    { nt: '基础', label: '中文基础', f: 'Front', b: 'Back' },
                    { nt: '问答题', label: '问答题', f: 'Front', b: 'Back' },
                    { nt: 'Basic', label: '英文Basic', f: 'Front', b: 'Back' },
                  ].map((opt) => (
                    <button
                      key={opt.nt}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          ankiNoteType: opt.nt,
                          ankiFldFront: opt.f,
                          ankiFldBack: opt.b,
                        })
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        (form.ankiNoteType || '基础') === opt.nt
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {(form.ankiNoteType || '基础') === 'Basic' && (
                  <div className="mt-1.5 rounded-lg border border-amber-400/50 bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                    ⚠️ 中文版 Anki 里没有名为 Basic 的笔记类型（默认叫「基础」）。填 Basic
                    会让秒送报 <b>No such notetype id: 'Basic'</b>，并连带触发 Anki
                    的「检查数据库」提示。点上面的「中文基础」即可修正。
                  </div>
                )}
                <div className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  字段名只有 Front / Back 两种写法（Anki 不翻译字段名，中文版也一样）。不确定类型
                  叫什么？去 Anki 的「浏览 → 笔记类型」看准确名字原样填进来。
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2">
                <div>
                  <div className="font-semibold">URL 秒送改入「Default」默认牌组</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    若 Anki 尚未导入过 .apkg 建好对应牌组，可开此项避免 No such deck 报错
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(form.ankiUrlUseDefaultDeck)}
                  onChange={(e) =>
                    setForm({ ...form, ankiUrlUseDefaultDeck: e.target.checked })
                  }
                  className="h-4 w-4 accent-blue-600"
                />
              </div>

              {/* #68 Configurable Anki field names */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    正面字段名 (默认 Front)
                  </label>
                  <input
                    type="text"
                    value={form.ankiFldFront || 'Front'}
                    onChange={(e) => setForm({ ...form, ankiFldFront: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    背面字段名 (默认 Back)
                  </label>
                  <input
                    type="text"
                    value={form.ankiFldBack || 'Back'}
                    onChange={(e) => setForm({ ...form, ankiFldBack: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              💡 提示：AnkiMobile 的 URL 秒送要求牌组已存在于 Anki 中。推荐首次先用「导入 Anki (.apkg)」自动建好全部父子牌组，之后再点「URL 秒送」就不会报错。
            </p>
          </section>

          {/* #91 Exam Countdown & Daily Study Goal */}
          <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <h4 className="text-sm font-bold">🎯 倒计时目标与每日微目标</h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">目标考试名称</label>
                <input
                  type="text"
                  value={form.targetExamName || EXAM_TARGET.name}
                  onChange={(e) => setForm({ ...form, targetExamName: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">考试日期</label>
                <input
                  type="date"
                  value={form.targetExamDate || EXAM_TARGET.date}
                  onChange={(e) => setForm({ ...form, targetExamDate: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">每日目标 (分钟)</label>
                <input
                  type="number"
                  min={10}
                  max={360}
                  value={form.dailyGoalMinutes || 45}
                  onChange={(e) => setForm({ ...form, dailyGoalMinutes: Math.max(10, Number(e.target.value) || 45) })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                />
              </div>
            </div>
          </section>

          {/* Backup & storage info */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold">☁️ 局域网/Tailscale 同步、电脑快照与离线备份</h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  支持一键备份到电脑 .backups 目录或跨端同步 iPad 与 PC 刷题进度
                  {storageQuota ? ` · iPad 已用 ${storageQuota.usageMb} MB / ${storageQuota.quotaMb} MB` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={restoreMode}
                  onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'overwrite')}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1.5 text-[11px] font-semibold"
                >
                  <option value="merge">导入模式：智能合并</option>
                  <option value="overwrite">导入模式：清空覆盖</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleBackupExport()}
                  className="inline-flex items-center gap-1 rounded-xl bg-stone-800 px-3 py-1.5 font-semibold text-white dark:bg-white dark:text-stone-900"
                >
                  <Download className="h-3.5 w-3.5" /> 导出文件
                </button>
                <button
                  type="button"
                  onClick={handleBackupImport}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 font-semibold"
                >
                  <Upload className="h-3.5 w-3.5" /> 恢复文件
                </button>
              </div>
            </div>

            {/* 自动同步开关 + 离线包就绪检测 */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div className="min-w-0">
                <div className="font-semibold">
                  ⚡️ 自动同步 &amp; 离线包
                  {!isSecureOfflineCapable ? (
                    <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      需 HTTPS 才能离线
                    </span>
                  ) : offlinePack ? (
                    <span className="ml-2 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      离线就绪 · {offlinePack.files} 文件
                    </span>
                  ) : null}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">{autoSyncLine}</div>
                {!isStandalonePwa && isSecureOfflineCapable && (
                  <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                    💡 iPad「添加到主屏幕」的图标与 Safari 缓存互相独立，装好桌面图标后需从桌面图标打开一次，看到这里绿标才算独立离线。
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCheckOfflinePack}
                  disabled={checkingOffline}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-semibold disabled:opacity-50"
                >
                  {checkingOffline ? '检查中…' : '检查离线包'}
                </button>
                <button
                  type="button"
                  onClick={handleSyncNow}
                  className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  立即推送
                </button>
                <button
                  type="button"
                  onClick={handlePullMerge}
                  className="rounded-xl border border-blue-500/35 bg-blue-500/10 px-2.5 py-1.5 font-semibold text-blue-700 dark:text-blue-300"
                >
                  拉取合并
                </button>
                <label className="flex cursor-pointer select-none items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-semibold">
                  <input
                    type="checkbox"
                    checked={form.autoSyncEnabled !== false}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setForm({ ...form, autoSyncEnabled: enabled });
                      void onSave({ autoSyncEnabled: enabled });
                      setStatusMsg(enabled ? '✅ 自动同步已开启' : '已关闭自动同步，仍可手动推送');
                    }}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  自动
                </label>
              </div>
            </div>

            {/* #81 / #82 Server Auto-Backup & Cross-Device Sync */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div>
                <div className="font-semibold">🔄 一键备份到宿主电脑 & PC⇄iPad 同步</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  直接写入电脑工程 `.backups/` 目录（自动保留最近 10 份）与双向状态同步
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const json = await exportFullBackupJson();
                      const r = await fetch('./api/backup', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: json,
                      });
                      const d = await r.json();
                      if (!r.ok) throw new Error(d.error || '备份失败');
                      setStatusMsg(`✅ 已在电脑生成自动快照：${d.filename}`);
                    } catch (err) {
                      setStatusMsg(`❌ ${err instanceof Error ? err.message : '电脑服务未连接'}`);
                    }
                  }}
                  className="rounded-xl bg-blue-600 px-2.5 py-1.5 font-bold text-white"
                >
                  备份到电脑
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const json = await exportFullBackupJson();
                      const r = await fetch('./api/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: json,
                      });
                      if (!r.ok) throw new Error('推送同步失败');
                      setStatusMsg('☁️ 本机全部笔迹与进度已推送至同步中心');
                    } catch (err) {
                      setStatusMsg(`❌ ${err instanceof Error ? err.message : '同步失败'}`);
                    }
                  }}
                  className="rounded-xl border border-blue-500/35 bg-blue-500/10 px-2.5 py-1.5 font-semibold text-blue-700 dark:text-blue-300"
                >
                  推送进度
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const r = await fetch('./api/sync');
                      const text = await r.text();
                      const parsed = JSON.parse(text);
                      if (parsed.empty) {
                        setStatusMsg('ℹ️ 云端同步区暂无记录，请先在另一台点「推送进度」');
                        return;
                      }
                      const res = await importFullBackupJson(text, restoreMode);
                      setStatusMsg(
                        `✅ 已拉取并合并云端进度（${res.attemptsCount} 卷、${res.strokesCount} 笔迹、${res.ankiCount} 张卡）`
                      );
                    } catch (err) {
                      setStatusMsg(`❌ 拉取失败: ${err instanceof Error ? err.message : '未知错误'}`);
                    }
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-semibold"
                >
                  拉取同步
                </button>
              </div>
            </div>

            {/* #57 Shareable Intensive Cache Pack */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div>
                <div className="font-semibold">📚 精读骨架 & 长难句缓存共享包</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  仅导出/导入 AI 逐句拆解、逻辑骨架和同义替换缓存，跨设备零重复消耗 Token
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const json = await exportIntensiveCachePack();
                    const blob = new Blob([json], { type: 'application/json' });
                    await shareOrDownloadFile(
                      blob,
                      `EngPrepPro_IntensivePack_${new Date().toISOString().slice(0, 10)}.json`,
                      '精读缓存分享包'
                    );
                    setStatusMsg('✅ 已导出精读缓存包，可发给平板或研友直接导入');
                  }}
                  className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1.5 font-semibold text-indigo-700 dark:text-indigo-300"
                >
                  导出精读包
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = '.json';
                    input.onchange = () => {
                      const f = input.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          const res = await importIntensiveCachePack(String(reader.result || ''));
                          setStatusMsg(
                            `✅ 已合并精读包：${res.intensiveCount} 篇精读、${res.structureCount} 骨架、${res.synonymCount} 同义替换`
                          );
                        } catch (err) {
                          setStatusMsg(`❌ 导入失败: ${err instanceof Error ? err.message : ''}`);
                        }
                      };
                      reader.readAsText(f);
                    };
                    input.click();
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-semibold"
                >
                  导入精读包
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-3 text-[11px] leading-relaxed">
              <div className="flex items-center gap-1 font-bold text-blue-700 dark:text-blue-300">
                <Smartphone className="h-3.5 w-3.5" /> 数据保存在 iPad 本地：
              </div>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                请用 Safari 打开本站后点「分享 → 添加到主屏幕」，从主屏幕图标进入使用，刷题记录和笔迹会长期保存在本机。清除 Safari 网站数据会删掉这些记录，建议定期「导出备份」到文件 App / iCloud 云盘。
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <div>
                <div className="font-semibold">🎧 本机高清听力音频缓存（上限 600 MB LRU）</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {cacheStats
                    ? `已缓存 ${cacheStats.count} 套 MP3 · 占用 ${(cacheStats.totalBytes / 1024 / 1024).toFixed(1)} MB`
                    : '仅通过本机 / Tailscale 访问时可用'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void fetch('./api/cache-stats', { method: 'DELETE' })
                    .then((r) => r.json())
                    .then(() => {
                      setCacheStats({ count: 0, totalBytes: 0 });
                      setStatusMsg('🧹 已清空本地服务端六级 MP3 缓存');
                    })
                    .catch(() => {});
                }}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-semibold hover:border-rose-500"
              >
                清理音频缓存
              </button>
            </div>

            {cacheBuckets && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <div className="font-semibold">🗂️ 本地服务端各模块磁盘缓存管理</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.entries(cacheBuckets).map(([key, info]) => {
                    const mb = (info.totalBytes / 1024 / 1024).toFixed(1);
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{info.label}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {info.count} 个文件 · {mb} MB
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={info.count === 0}
                          onClick={() => {
                            void fetch('./api/cache/clear', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ bucket: key }),
                            })
                              .then((r) => r.json())
                              .then(() => {
                                setCacheBuckets((prev) =>
                                  prev ? { ...prev, [key]: { ...info, count: 0, totalBytes: 0 } } : prev
                                );
                                setStatusMsg(`🧹 已清理「${info.label}」`);
                              })
                              .catch(() => {});
                          }}
                          className="shrink-0 rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 disabled:opacity-40"
                        >
                          清理
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <SettingsAdvancedSections onStatus={(msg) => setStatusMsg(msg)} />

          {statusMsg && (
            <div className="rounded-xl bg-emerald-500/15 p-3 font-semibold text-emerald-800 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
          >
            关闭
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
          >
            <CheckCircle2 className="h-4 w-4" /> 保存全部设置
          </button>
        </div>
      </div>
    </div>
  );
};
