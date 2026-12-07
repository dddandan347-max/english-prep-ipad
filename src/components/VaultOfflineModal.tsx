import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Database,
  Download,
  HardDrive,
  Pause,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  clearVaultOfflinePack,
  downloadAssetListToCache,
  fetchVaultOfflineManifest,
  getVaultOfflinePackStats,
  type AssetBatchProgress,
  type VaultOfflineManifestResponse,
} from '@/services/vaultOfflinePack';
import {
  clearOfflineVaultMirror,
  flushPendingVaultOps,
  getOfflineVaultMeta,
  getPendingVaultOpsCount,
  isForceVaultOfflineMode,
  setForceVaultOfflineMode,
  syncFullVaultTextBundle,
  type OfflineVaultMeta,
} from '@/services/vaultOfflineStore';
import { resetVaultPcOfflineHint } from '@/services/vaultService';

interface VaultOfflineModalProps {
  onClose: () => void;
}

export const VaultOfflineModal: React.FC<VaultOfflineModalProps> = ({ onClose }) => {
  const [meta, setMeta] = useState<OfflineVaultMeta | null>(() => getOfflineVaultMeta());
  const [forceOffline, setForceOffline] = useState<boolean>(() => isForceVaultOfflineMode());
  const [pendingOps, setPendingOps] = useState(0);
  const [cachedImages, setCachedImages] = useState(0);
  const [quota, setQuota] = useState<{ usageMb: number; quotaMb: number; persisted: boolean } | null>(
    null
  );

  const [manifest, setManifest] = useState<VaultOfflineManifestResponse | null>(null);
  const [manifestErr, setManifestErr] = useState<string | null>(null);
  const [loadingManifest, setLoadingManifest] = useState(false);

  const [syncingText, setSyncingText] = useState(false);
  const [syncStage, setSyncStage] = useState<string | null>(null);
  const [flushingOps, setFlushingOps] = useState(false);

  const [downloadingLabel, setDownloadingLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState<AssetBatchProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const refreshLocalStats = useCallback(async () => {
    setMeta(getOfflineVaultMeta());
    setForceOffline(isForceVaultOfflineMode());
    const [opsCount, imgStats] = await Promise.all([
      getPendingVaultOpsCount(),
      getVaultOfflinePackStats(),
    ]);
    setPendingOps(opsCount);
    setCachedImages(imgStats.count);
    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        const persisted = (await navigator.storage.persisted?.()) ?? false;
        setQuota({
          usageMb: Math.round((est.usage || 0) / 1024 / 1024),
          quotaMb: Math.round((est.quota || 0) / 1024 / 1024),
          persisted,
        });
      } catch {
        /* ignore */
      }
    }
  }, []);

  const loadManifest = useCallback(async () => {
    setLoadingManifest(true);
    setManifestErr(null);
    try {
      const m = await fetchVaultOfflineManifest();
      setManifest(m);
    } catch {
      setManifest(null);
      setManifestErr('当前未连接到电脑端服务端：已同步的全库笔记、题库及已下载图片仍可完全离线使用。');
    } finally {
      setLoadingManifest(false);
    }
  }, []);

  useEffect(() => {
    void refreshLocalStats();
    void loadManifest();
    const onChange = () => void refreshLocalStats();
    window.addEventListener('engprep-vault-offline-change', onChange);
    return () => {
      window.removeEventListener('engprep-vault-offline-change', onChange);
      abortRef.current?.abort();
    };
  }, [refreshLocalStats, loadManifest]);

  const handleSyncFullText = async () => {
    if (syncingText) return;
    setSyncingText(true);
    setToast(null);
    try {
      resetVaultPcOfflineHint();
      const next = await syncFullVaultTextBundle((msg) => setSyncStage(msg));
      setMeta(next);
      await refreshLocalStats();
      setToast(`✅ 已离线同步全库 ${next.notesCount} 篇笔记与 ${next.questionsCount} 道题卡`);
    } catch (err) {
      setToast(`❌ 同步失败：${err instanceof Error ? err.message : '电脑端未响应'}`);
    } finally {
      setSyncingText(false);
      setSyncStage(null);
    }
  };

  const handleFlushOps = async () => {
    if (flushingOps) return;
    setFlushingOps(true);
    try {
      resetVaultPcOfflineHint();
      const res = await flushPendingVaultOps();
      await refreshLocalStats();
      setToast(
        res.flushed > 0
          ? `☁️ 已补传 ${res.flushed} 条离线修改到电脑（剩余 ${res.remaining} 条）`
          : '当前仍无法连接电脑端或没有待补传项'
      );
    } finally {
      setFlushingOps(false);
    }
  };

  const handleDownloadAssets = async (label: string, assetNames: string[]) => {
    if (downloadingLabel || assetNames.length === 0) return;
    const ac = new AbortController();
    abortRef.current = ac;
    setDownloadingLabel(label);
    setProgress({ total: assetNames.length, done: 0, skipped: 0, downloaded: 0, failed: 0 });
    setToast(null);
    try {
      const res = await downloadAssetListToCache(assetNames, {
        concurrency: 6,
        signal: ac.signal,
        onProgress: (p) => setProgress(p),
      });
      await refreshLocalStats();
      if (ac.signal.aborted) {
        setToast(`⏸ 已暂停「${label}」：已保留 ${res.skipped + res.downloaded} 项，下次点击可断点续传`);
      } else {
        setToast(
          `📦 「${label}」完成：新下载 ${res.downloaded} 项 · 秒跳过已缓存 ${res.skipped} 项${res.failed > 0 ? ` · ${res.failed} 项未就绪` : ''}`
        );
      }
    } finally {
      abortRef.current = null;
      setDownloadingLabel(null);
    }
  };

  const handlePauseDownload = () => {
    abortRef.current?.abort();
  };

  const pct =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        data-testid="vault-offline-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold">
              <CloudOff className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
              <span>全库离线缓存中心（关电脑也能刷全科）</span>
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              同步全库笔记/题库到本地 IndexedDB，并按整库或分书目断点续传题图；离线评分/改笔记会自动排队，连上电脑即回传
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-4 p-5 text-xs">
          {/* Status Overview Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center gap-1.5 font-extrabold text-indigo-700 dark:text-indigo-300">
                <Database className="h-4 w-4" />
                <span>全库文字 &amp; 题库镜像</span>
              </div>
              {meta ? (
                <>
                  <div className="mt-1.5 text-sm font-extrabold">
                    {meta.notesCount} 篇笔记 · {meta.questionsCount} 道题
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    同步于 {new Date(meta.syncedAt).toLocaleString()}
                  </div>
                </>
              ) : (
                <div className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                  尚未同步全库镜像（点下方按钮约 1~3 秒完成）
                </div>
              )}
              <button
                type="button"
                data-testid="sync-full-vault-text-btn"
                disabled={syncingText}
                onClick={() => void handleSyncFullText()}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingText ? 'animate-spin' : ''}`} />
                <span>{syncingText ? '同步中…' : '一键同步全库笔记与题库'}</span>
              </button>
              {syncStage && (
                <div className="mt-1 text-[10px] text-[var(--text-secondary)]">{syncStage}</div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
                <HardDrive className="h-4 w-4" />
                <span>已缓存题图与设备配额</span>
              </div>
              <div className="mt-1.5 text-sm font-extrabold">{cachedImages} 项缓存资源</div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                {quota
                  ? `已用 ${quota.usageMb} MB / 可用 ${quota.quotaMb} MB${quota.persisted ? ' · 已开启持久化保护' : ''}`
                  : '英语真题与外刊视频已随应用外壳预缓存'}
              </div>
              <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> 英语真题 / 视频 / 笔记目录已就绪
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center gap-1.5 font-extrabold text-amber-700 dark:text-amber-300">
                <UploadCloud className="h-4 w-4" />
                <span>离线写入待补传队列</span>
              </div>
              <div className="mt-1.5 text-sm font-extrabold">{pendingOps} 条待回写</div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                关电脑期间的做题 FSRS 评分与笔记编辑会暂存此处，恢复连接自动同步
              </div>
              <button
                type="button"
                disabled={pendingOps === 0 || flushingOps}
                onClick={() => void handleFlushOps()}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-bold hover:border-indigo-500 disabled:opacity-45"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>{flushingOps ? '补传中…' : '立即补传到电脑'}</span>
              </button>
            </div>
          </div>

          {/* Pure Offline Fast Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3">
            <div>
              <div className="text-xs font-extrabold">
                ✈️ 纯离线极速模式（不连电脑 · 直接读本机全库镜像）
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                高铁、图书馆或电脑关机时开启：全部读题、看笔记、搜索、统计与 FSRS 评分直接走本机数据库零等待（{meta ? `当前镜像 ${meta.notesCount} 篇 / ${meta.questionsCount} 题` : '建议先点上方同步全库文字镜像'}）
              </div>
            </div>
            <button
              type="button"
              data-testid="force-offline-mode-toggle"
              onClick={() => {
                const next = !forceOffline;
                if (next && !meta) {
                  setToast('⚠️ 请先点「一键同步全库笔记与题库」，再开启纯离线极速模式');
                  return;
                }
                setForceVaultOfflineMode(next);
                setForceOffline(next);
                setToast(
                  next
                    ? '✈️ 已开启「纯离线极速模式」：已断开对电脑端接口依赖，全程走本机全库镜像'
                    : '🌐 已切回「联网优先 + 断网自动回落」默认模式'
                );
              }}
              className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                forceOffline
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-indigo-500'
              }`}
            >
              {forceOffline ? '已开启 · 点此关闭' : '点击开启'}
            </button>
          </div>

          {/* Active Batch Progress Bar */}
          {progress && (
            <div className="space-y-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.06] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-emerald-800 dark:text-emerald-200">
                  {downloadingLabel ? `正在下载：${downloadingLabel}` : '下载批次统计'} · {progress.done} / {progress.total} ({pct}%)
                </div>
                {downloadingLabel && (
                  <button
                    type="button"
                    onClick={handlePauseDownload}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <Pause className="h-3 w-3" /> 暂停（支持续传）
                  </button>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                新缓存 {progress.downloaded} 项 · 跳过已缓存 {progress.skipped} 项 · 失败 {progress.failed} 项
              </div>
            </div>
          )}

          {/* Resumable Full-Vault Image Pack Controls */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold">🖼️ 全库图片离线包（支持断点续传 · 随时暂停）</h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  建议先同步上方「全库文字镜像」（仅几 MB），再按需或一键缓存全部图片（数学约 1.5GB / 自控约 1.2GB / 笔记约 1.4GB）
                </p>
              </div>
              <button
                type="button"
                disabled={loadingManifest}
                onClick={() => void loadManifest()}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold hover:border-indigo-500"
              >
                <RefreshCw className={`h-3 w-3 ${loadingManifest ? 'animate-spin' : ''}`} /> 刷新清单
              </button>
            </div>

            {manifestErr ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-[11px] text-amber-800 dark:text-amber-200">
                {manifestErr}
              </div>
            ) : !manifest ? (
              <div className="py-4 text-center text-xs text-[var(--text-secondary)]">
                正在读取电脑端全库资源清单…
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      key: 'all',
                      label: '📦 全库全部图片',
                      sub: `${manifest.assets.all.length} 张图片`,
                      list: manifest.assets.all,
                      cls: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200',
                    },
                    {
                      key: 'math',
                      label: '📐 数学全部题图',
                      sub: `${manifest.assets.math.length} 张题图`,
                      list: manifest.assets.math,
                      cls: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-800 dark:text-indigo-200',
                    },
                    {
                      key: 'control',
                      label: '⚙️ 816 全部题图',
                      sub: `${manifest.assets.control.length} 张题图`,
                      list: manifest.assets.control,
                      cls: 'border-blue-500/35 bg-blue-500/10 text-blue-800 dark:text-blue-200',
                    },
                    {
                      key: 'notes',
                      label: '📖 笔记内嵌配图',
                      sub: `${manifest.assets.notes.length} 张配图`,
                      list: manifest.assets.notes,
                      cls: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                    },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={Boolean(downloadingLabel) || item.list.length === 0}
                      onClick={() => void handleDownloadAssets(item.label, item.list)}
                      className={`rounded-xl border p-3 text-left transition-all hover:opacity-90 disabled:opacity-45 ${item.cls}`}
                    >
                      <div className="text-xs font-extrabold">{item.label}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] opacity-85">
                        <span>{item.sub}</span>
                        <Download className="h-3.5 w-3.5" />
                      </div>
                    </button>
                  ))}
                </div>

                {manifest.byBook.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                    <div className="text-[11px] font-bold text-[var(--text-secondary)]">
                      按题库书目精准离线下载：
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {manifest.byBook.map((b) => (
                        <button
                          key={`${b.subject}::${b.book}`}
                          type="button"
                          disabled={Boolean(downloadingLabel) || b.assets.length === 0}
                          onClick={() => void handleDownloadAssets(b.book, b.assets)}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-left hover:border-indigo-500 disabled:opacity-45"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold">
                              {b.subject === 'math' ? '📐' : '⚙️'} {b.book}
                            </div>
                            <div className="text-[10px] text-[var(--text-secondary)]">
                              {b.questionCount} 题 · {b.assets.length} 张图片
                            </div>
                          </div>
                          <Download className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {toast && (
            <div className="rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              {toast}
            </div>
          )}

          {/* Cleanup Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px]">
            <span className="text-[var(--text-secondary)]">
              提示：离线缓存仅存在当前设备浏览器中，不影响电脑硬盘原始 Vault 文件。
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={cachedImages === 0 || Boolean(downloadingLabel)}
                onClick={() => {
                  void clearVaultOfflinePack().then(async () => {
                    await refreshLocalStats();
                    setToast('🧹 已清空本地缓存的 Vault 图片包');
                  });
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
              >
                <Trash2 className="h-3 w-3" /> 清空图片缓存
              </button>
              <button
                type="button"
                disabled={!meta || syncingText}
                onClick={() => {
                  void clearOfflineVaultMirror().then(async () => {
                    await refreshLocalStats();
                    setToast('🧹 已清空本地全库文字与题库镜像');
                  });
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
              >
                <Trash2 className="h-3 w-3" /> 清空文字镜像
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
