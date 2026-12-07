import React, { useEffect, useState } from 'react';
import { History, Keyboard, Layers, PenTool, Plus, RotateCcw, Trash2, Download } from 'lucide-react';
import { db, importFullBackupJson } from '@/db/database';
import {
  computeArchiveDiff,
  DEFAULT_CUSTOM_HOTKEYS,
  formatHotkeyLabel,
  HOTKEY_ACTION_LABELS,
  loadCustomChannels,
  loadCustomHotkeys,
  loadPencilDoubleTapAction,
  PENCIL_DOUBLE_TAP_OPTIONS,
  resetCustomHotkeys,
  saveCustomChannels,
  saveCustomHotkeys,
  savePencilDoubleTapAction,
  type BackupCounts,
  type CustomHotkeyMap,
  type CustomSubjectChannel,
  type HotkeyActionId,
  type PencilDoubleTapAction,
} from '@/services/userPreferences';
import { clearVaultOfflinePack, getVaultOfflinePackStats } from '@/services/vaultOfflinePack';
import { getOfflineVaultMeta, type OfflineVaultMeta } from '@/services/vaultOfflineStore';

interface ArchiveEntry {
  name: string;
  source: 'sync' | 'backup';
  mtime: string;
  bytes: number;
  counts: BackupCounts;
}

interface SettingsAdvancedSectionsProps {
  onStatus: (msg: string) => void;
}

const CHANNEL_PRESETS: Array<{ icon: string; label: string; pathPrefix: string }> = [
  { icon: '🎯', label: '816 复试项目', pathPrefix: '816复试项目库' },
  { icon: '🏛️', label: '考研政治', pathPrefix: '政治' },
  { icon: '📐', label: '线代专题', pathPrefix: '数学/线代' },
];

export const SettingsAdvancedSections: React.FC<SettingsAdvancedSectionsProps> = ({ onStatus }) => {
  // #43 Pencil double-tap
  const [pencilAction, setPencilAction] = useState<PencilDoubleTapAction>(() =>
    loadPencilDoubleTapAction()
  );

  // #49 Custom hotkeys
  const [hotkeys, setHotkeys] = useState<CustomHotkeyMap>(() => loadCustomHotkeys());
  const [capturingAction, setCapturingAction] = useState<HotkeyActionId | null>(null);

  // #44 Vault chapter offline pack stats & full-vault text mirror meta
  const [vaultOfflineCount, setVaultOfflineCount] = useState<number>(0);
  const [vaultMirrorMeta, setVaultMirrorMeta] = useState<OfflineVaultMeta | null>(() =>
    getOfflineVaultMeta()
  );

  // #48 Time Machine archives & live DB counts
  const [archives, setArchives] = useState<ArchiveEntry[]>([]);
  const [archivesLoading, setArchivesLoading] = useState(false);
  const [currentCounts, setCurrentCounts] = useState<BackupCounts>({
    attempts: 0,
    inkStrokes: 0,
    ankiQueue: 0,
    wordNotes: 0,
  });
  const [confirmOverwriteKey, setConfirmOverwriteKey] = useState<string | null>(null);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);

  // #50 Custom subject channels
  const [channels, setChannels] = useState<CustomSubjectChannel[]>(() => loadCustomChannels());
  const [newIcon, setNewIcon] = useState('🎯');
  const [newLabel, setNewLabel] = useState('');
  const [newPrefix, setNewPrefix] = useState('');

  useEffect(() => {
    void getVaultOfflinePackStats().then((s) => setVaultOfflineCount(s.count));
    setVaultMirrorMeta(getOfflineVaultMeta());

    void Promise.all([
      db.attempts.count(),
      db.inkStrokes.count(),
      db.ankiQueue.count(),
      db.wordNotes.count(),
    ]).then(([attempts, inkStrokes, ankiQueue, wordNotes]) => {
      setCurrentCounts({ attempts, inkStrokes, ankiQueue, wordNotes });
    });

    setArchivesLoading(true);
    void fetch('./api/sync/archives', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((res: { ok?: boolean; archives?: ArchiveEntry[] } | null) => {
        if (res?.ok && Array.isArray(res.archives)) {
          setArchives(res.archives);
        }
      })
      .catch(() => {})
      .finally(() => setArchivesLoading(false));
  }, []);

  useEffect(() => {
    if (!capturingAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingAction(null);
        return;
      }
      const nextCode = e.code || (e.key === ' ' ? 'Space' : e.key);
      if (!nextCode) return;
      const updated = { ...hotkeys, [capturingAction]: nextCode };
      setHotkeys(updated);
      saveCustomHotkeys(updated);
      setCapturingAction(null);
      onStatus(`⌨️ 已将「${HOTKEY_ACTION_LABELS[capturingAction]}」绑定为 ${formatHotkeyLabel(nextCode)}`);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingAction, hotkeys, onStatus]);

  const handleRestoreArchive = async (entry: ArchiveEntry, mode: 'merge' | 'overwrite') => {
    const key = `${entry.source}:${entry.name}`;
    setRestoringKey(key);
    try {
      const res = await fetch(
        `./api/sync/archive?source=${encodeURIComponent(entry.source)}&name=${encodeURIComponent(entry.name)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) throw new Error(`读取归档失败 (HTTP ${res.status})`);
      const rawJson = await res.text();
      const summary = await importFullBackupJson(rawJson, mode);
      setConfirmOverwriteKey(null);
      onStatus(
        `⏳ 时光机「${entry.name}」${mode === 'overwrite' ? '回滚覆盖' : '安全合并'}完成（${summary.attemptsCount} 刷题 · ${summary.strokesCount} 笔迹 · ${summary.ankiCount} Anki）`
      );
      const [attempts, inkStrokes, ankiQueue, wordNotes] = await Promise.all([
        db.attempts.count(),
        db.inkStrokes.count(),
        db.ankiQueue.count(),
        db.wordNotes.count(),
      ]);
      setCurrentCounts({ attempts, inkStrokes, ankiQueue, wordNotes });
    } catch (err) {
      onStatus(`❌ 时光机恢复失败：${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setRestoringKey(null);
    }
  };

  const handleAddChannel = () => {
    const label = newLabel.trim();
    const pathPrefix = newPrefix.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (!label || !pathPrefix) {
      onStatus('请填写频道名称与知识库目录前缀');
      return;
    }
    const next: CustomSubjectChannel[] = [
      ...channels,
      {
        id: `ch_${Date.now()}`,
        icon: newIcon.trim() || '📘',
        label,
        pathPrefix,
      },
    ];
    setChannels(next);
    saveCustomChannels(next);
    setNewLabel('');
    setNewPrefix('');
    onStatus(`🧩 已新增自定义科目频道「${label}」`);
  };

  const handleDeleteChannel = (id: string) => {
    const next = channels.filter((c) => c.id !== id);
    setChannels(next);
    saveCustomChannels(next);
    onStatus('🗑️ 已移除该自定义频道');
  };

  return (
    <>
      {/* #43 Apple Pencil Double-Tap Custom Action */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <h4 className="flex items-center gap-1.5 text-sm font-bold">
          <PenTool className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
          <span>Apple Pencil 双击切换动作（做题草稿纸 &amp; 笔记批注）</span>
        </h4>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PENCIL_DOUBLE_TAP_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setPencilAction(opt.value);
                savePencilDoubleTapAction(opt.value);
                onStatus(`✏️ 已将 Apple Pencil 双击设为「${opt.label}」`);
              }}
              className={`rounded-xl border px-3 py-2 text-left transition-all ${
                pencilAction === opt.value
                  ? 'border-indigo-500 bg-indigo-500/12 ring-1 ring-indigo-500/35'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-stone-400'
              }`}
            >
              <div className="text-xs font-bold">{opt.label}</div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{opt.description}</div>
            </button>
          ))}
        </div>
      </section>

      {/* #49 Custom Keyboard Shortcuts */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-bold">
            <Keyboard className="h-4 w-4 text-blue-600 dark:text-blue-300" />
            <span>外接键盘自定义快捷键（点击键帽后按新按键）</span>
          </h4>
          <button
            type="button"
            onClick={() => {
              const reset = resetCustomHotkeys();
              setHotkeys(reset);
              setCapturingAction(null);
              onStatus('⌨️ 已恢复默认快捷键绑定');
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold hover:border-indigo-500"
          >
            <RotateCcw className="h-3 w-3" /> 恢复默认
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(DEFAULT_CUSTOM_HOTKEYS) as HotkeyActionId[]).map((actionId) => {
            const isCapturing = capturingAction === actionId;
            return (
              <div
                key={actionId}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs"
              >
                <span className="font-semibold">{HOTKEY_ACTION_LABELS[actionId]}</span>
                <button
                  type="button"
                  onClick={() => setCapturingAction(isCapturing ? null : actionId)}
                  className={`min-w-[68px] rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                    isCapturing
                      ? 'border-blue-500 bg-blue-600 text-white animate-pulse'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
                  }`}
                >
                  {isCapturing ? '按新键…' : formatHotkeyLabel(hotkeys[actionId])}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* #44 Vault Chapter Offline Pack Cache */}
      <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-bold">
              <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
              <span>全库离线镜像与题图缓存</span>
            </h4>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              文字镜像：{vaultMirrorMeta ? `${vaultMirrorMeta.notesCount} 篇笔记 / ${vaultMirrorMeta.questionsCount} 道题卡` : '未同步'} · 已缓存 <b>{vaultOfflineCount}</b> 项题图与接口（点顶栏「全库离线」可整库/按书目断点续传）
            </p>
          </div>
          <button
            type="button"
            disabled={vaultOfflineCount === 0}
            onClick={() => {
              void clearVaultOfflinePack().then(() => {
                setVaultOfflineCount(0);
                onStatus('🧹 已清空数学 / 816 章节离线题包');
              });
            }}
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
          >
            清空离线题包
          </button>
        </div>
      </section>

      {/* #48 Time Machine Backup Diff & One-Click Rollback */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-bold">
              <History className="h-4 w-4 text-amber-600 dark:text-amber-300" />
              <span>⏳ 时光机：历史快照差异对比与一键回滚</span>
            </h4>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              当前本机：做题 {currentCounts.attempts} 条 · 笔迹 {currentCounts.inkStrokes} 笔 · Anki {currentCounts.ankiQueue} 张 · 生词 {currentCounts.wordNotes} 个
            </p>
          </div>
        </div>

        {archivesLoading ? (
          <div className="py-3 text-center text-xs text-[var(--text-secondary)]">正在扫描服务端历史归档…</div>
        ) : archives.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-center text-xs text-[var(--text-secondary)]">
            暂无服务端同步归档（连接电脑端并触发过同步或备份后会自动在此列出历史版本）
          </div>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {archives.map((entry) => {
              const key = `${entry.source}:${entry.name}`;
              const diffs = computeArchiveDiff(entry.counts, currentCounts);
              const kb = Math.max(1, Math.round(entry.bytes / 1024));
              return (
                <div
                  key={key}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          entry.source === 'sync'
                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {entry.source === 'sync' ? '自动同步' : '手动备份'}
                      </span>
                      <span className="font-mono font-bold">{entry.name}</span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {new Date(entry.mtime).toLocaleString()} · {kb} KB
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={restoringKey !== null}
                        onClick={() => void handleRestoreArchive(entry, 'merge')}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
                      >
                        {restoringKey === key ? '处理中…' : '安全合并'}
                      </button>
                      {confirmOverwriteKey === key ? (
                        <button
                          type="button"
                          disabled={restoringKey !== null}
                          onClick={() => void handleRestoreArchive(entry, 'overwrite')}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                        >
                          确认覆盖回滚
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={restoringKey !== null}
                          onClick={() => setConfirmOverwriteKey(key)}
                          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                        >
                          回滚覆盖
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {diffs.map((d) => (
                      <span
                        key={d.key}
                        className={`rounded-lg px-2 py-0.5 font-mono ${
                          d.delta > 0
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : d.delta < 0
                            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                            : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {d.label}: {d.archiveVal} ({d.delta >= 0 ? `+${d.delta}` : d.delta})
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* #50 Zero-Code Custom Subject Channels */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <div>
          <h4 className="flex items-center gap-1.5 text-sm font-bold">
            <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
            <span>零代码新增科目频道（绑定 Vault 目录前缀）</span>
          </h4>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            在知识库放入新文件夹（如 `政治`、`816复试项目库`），在这里一键挂载到首页顶部学科切换栏。
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="text-[var(--text-secondary)]">快捷填入：</span>
          {CHANNEL_PRESETS.map((p) => (
            <button
              key={p.pathPrefix}
              type="button"
              onClick={() => {
                setNewIcon(p.icon);
                setNewLabel(p.label);
                setNewPrefix(p.pathPrefix);
              }}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 font-semibold hover:border-indigo-500"
            >
              {p.icon} {p.label} ({p.pathPrefix})
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            placeholder="图标"
            aria-label="自定义频道图标"
            className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-center text-xs"
          />
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="频道名称（如：考研政治）"
            aria-label="自定义频道名称"
            className="sm:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={newPrefix}
            onChange={(e) => setNewPrefix(e.target.value)}
            placeholder="Vault 目录前缀（如：816复试项目库）"
            aria-label="知识库目录前缀"
            className="sm:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 font-mono text-xs"
          />
          <button
            type="button"
            onClick={handleAddChannel}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" /> 添加
          </button>
        </div>

        {channels.length > 0 && (
          <div className="space-y-1.5">
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <span>{ch.icon}</span>
                  <span className="font-bold">{ch.label}</span>
                  <span className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                    {ch.pathPrefix}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteChannel(ch.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3 w-3" /> 删除
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
