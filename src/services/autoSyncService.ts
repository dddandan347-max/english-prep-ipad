/**
 * 自动同步服务 · iPad → 电脑
 *
 * 为什么是这个方向：
 *   iPad 浏览器里的 IndexedDB（做题记录、Pencil 笔迹、Anki 卡篮）只能由 iPad 自己读。
 *   电脑开机后没有任何办法「伸手进 iPad」把数据拿走，所以同步必须是 iPad 主动推。
 *   本服务让 iPad 在联网且页面在前台时自动察觉电脑是否可达，可达就把全量快照推过去；
 *   电脑那边落盘成 sync-state.json + 时间戳归档，开机自启的本地服务一上线就能收。
 *
 * 设计约束：
 *   - 只在数据指纹变化时推送，避免每 8 分钟无意义地重传几 MB
 *   - 探测超时短（2.5s），电脑关机时不能让 UI 卡住
 *   - 单飞（inFlight）：定时器、切回前台、网络恢复三条触发线不会并发推送
 *   - 不静默吞错：失败状态写进 localStorage，设置面板可查
 */

import { db, exportFullBackupJson, getAppSettings, importFullBackupJson } from '@/db/database';
import {
  flushPendingVaultOps,
  getOfflineVaultMeta,
  syncFullVaultTextBundle,
} from './vaultOfflineStore';
import { resetVaultPcOfflineHint } from './vaultService';

export interface SyncStatus {
  at: number;
  ok: boolean;
  skipped?: boolean;
  bytes?: number;
  counts?: Record<string, number>;
  error?: string;
}

const K_STATUS = 'engprep.autoSync.status';
const K_FINGERPRINT = 'engprep.autoSync.fingerprint';
const K_LAST_PULL_SYNCED_AT = 'engprep.autoSync.lastPullSyncedAt';

const PROBE_TIMEOUT_MS = 2500;
const STARTUP_DELAY_MS = 4000;
const TICK_INTERVAL_MS = 8 * 60 * 1000;
const VISIBLE_THROTTLE_MS = 3 * 60 * 1000;
const FORCE_AFTER_MS = 6 * 60 * 60 * 1000;
/** 写入停止多久后触发一次推送：既不打断做题，又能让「做完一篇去喝水」时数据已经落盘 */
const WRITE_DEBOUNCE_MS = 45 * 1000;

let started = false;
let inFlight: Promise<SyncStatus> | null = null;
let lastAttemptAt = 0;
let flushTimer: number | null = null;

function emit(status: SyncStatus): void {
  try {
    window.dispatchEvent(new CustomEvent<SyncStatus>('engprep-auto-sync', { detail: status }));
  } catch {
    /* 非浏览器环境（测试）忽略 */
  }
}

export function readSyncStatus(): SyncStatus | null {
  try {
    const raw = localStorage.getItem(K_STATUS);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncStatus;
    return typeof parsed?.at === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function writeSyncStatus(status: SyncStatus): void {
  try {
    localStorage.setItem(K_STATUS, JSON.stringify(status));
  } catch {
    /* 配额满时忽略，不影响主流程 */
  }
  emit(status);
}

/** 探测电脑端本地服务是否可达。电脑关机 / Tailscale 断开时快速返回 false。 */
export async function probeServer(timeoutMs = PROBE_TIMEOUT_MS): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch('./api/health', { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function probeServerInfo(timeoutMs = PROBE_TIMEOUT_MS): Promise<{ ok: boolean; vaultScannedAt?: number }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch('./api/health', { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return { ok: false };
    const data = (await res.json().catch(() => ({}))) as { vaultScannedAt?: number };
    return { ok: true, vaultScannedAt: typeof data.vaultScannedAt === 'number' ? data.vaultScannedAt : 0 };
  } catch {
    return { ok: false };
  }
}

/** 轻量指纹：各表条数 + 最近做题时间 + AI 精读增量总句数/时间戳。用来判断「有没有值得推的变化」。 */
async function dataFingerprint(): Promise<string> {
  const [
    attempts,
    strokes,
    anki,
    masteryList,
    intensiveList,
    structures,
    xrays,
    synonyms,
    wordNotes,
    wordOccurrences,
    qTypes,
    qTypeNotes,
    grammarNotes,
  ] = await Promise.all([
    db.attempts.count(),
    db.inkStrokes.count(),
    db.ankiQueue.count(),
    db.sentenceMastery.toArray(),
    db.intensiveCache.toArray(),
    db.structureCache.count(),
    db.sentenceXrayCache.count(),
    db.synonymCache.count(),
    db.wordNotes.count(),
    db.wordOccurrences.count(),
    db.questionTypeOverrides.count(),
    db.questionTypeNotes.count(),
    db.grammarNotes.count(),
  ]);
  const latest = await db.attempts.orderBy('startedAt').last().catch(() => undefined);
  const latestStamp = latest ? latest.submittedAt || latest.startedAt || 0 : 0;
  let intensiveNotesTotal = 0;
  let latestIntensiveAt = 0;
  for (const row of intensiveList) {
    intensiveNotesTotal += Object.keys(row.notesBySentenceKey || {}).length;
    if ((row.updatedAt || 0) > latestIntensiveAt) latestIntensiveAt = row.updatedAt || 0;
  }
  let latestMasteryAt = 0;
  for (const m of masteryList) {
    if ((m.updatedAt || 0) > latestMasteryAt) latestMasteryAt = m.updatedAt || 0;
  }
  return [
    attempts,
    strokes,
    anki,
    masteryList.length,
    latestMasteryAt,
    intensiveList.length,
    intensiveNotesTotal,
    latestIntensiveAt,
    structures,
    xrays,
    synonyms,
    wordNotes,
    wordOccurrences,
    qTypes,
    qTypeNotes,
    grammarNotes,
    latestStamp,
  ].join('-');
}

/**
 * 立即尝试一次推送。
 * @param options.force 忽略「数据没变」与「自动同步已关闭」，但不会忽略电脑不可达。
 */
export async function syncNow(options: { force?: boolean } = {}): Promise<SyncStatus> {
  if (inFlight) return inFlight;
  lastAttemptAt = Date.now();

  inFlight = (async (): Promise<SyncStatus> => {
    try {
      const settings = await getAppSettings();
      if (settings.autoSyncEnabled === false && !options.force) {
        return { at: Date.now(), ok: false, skipped: true, error: '自动同步已关闭' };
      }

      if (!(await probeServer())) {
        // 电脑关机是常态，不写状态、不弹提示，静默跳过
        const status: SyncStatus = { at: Date.now(), ok: false, skipped: true, error: '电脑不在线' };
        emit(status);
        return status;
      }

      const fingerprint = await dataFingerprint();
      const previous = readSyncStatus();
      const unchanged = localStorage.getItem(K_FINGERPRINT) === fingerprint;
      const stale = !previous?.at || Date.now() - previous.at > FORCE_AFTER_MS;

      if (!options.force && unchanged && !stale && previous?.ok) {
        const status: SyncStatus = { at: previous.at, ok: true, skipped: true };
        emit(status);
        return status;
      }

      const json = await exportFullBackupJson();
      const res = await fetch('./api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: json,
      });
      if (!res.ok) {
        const detail = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(detail.error || `HTTP ${res.status}`);
      }

      const payload = (await res.json().catch(() => ({}))) as {
        bytes?: number;
        counts?: Record<string, number>;
      };
      localStorage.setItem(K_FINGERPRINT, fingerprint);

      const status: SyncStatus = {
        at: Date.now(),
        ok: true,
        bytes: payload.bytes ?? json.length,
        counts: payload.counts,
      };
      writeSyncStatus(status);
      return status;
    } catch (err) {
      const status: SyncStatus = {
        at: Date.now(),
        ok: false,
        error: err instanceof Error ? err.message : '同步失败',
      };
      writeSyncStatus(status);
      return status;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

export interface PullMergeResult {
  ok: boolean;
  attemptsCount?: number;
  strokesCount?: number;
  ankiCount?: number;
  conflicts?: number;
  newerLocalSkipped?: number;
  error?: string;
}

/**
 * 双向增量同步（电脑 → 当前设备）：
 * 从电脑本地服务的 sync-state.json 拉取最新快照，按时间戳检测冲突并安全合并到本地 IndexedDB。
 */
export async function pullAndMergeFromServer(): Promise<PullMergeResult> {
  const reachable = await probeServer();
  if (!reachable) {
    return { ok: false, error: '电脑不在线或未连接在同一网络' };
  }
  try {
    const res = await fetch('./api/sync', { cache: 'no-store' });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const raw = await res.text();
    const parsed = JSON.parse(raw) as {
      empty?: boolean;
      data?: { attempts?: Array<{ id: string; elapsedSeconds?: number; submittedAt?: number; startedAt?: number }> };
    };
    if (parsed.empty || !parsed.data) {
      return { ok: false, error: '电脑端暂无可拉取的同步快照' };
    }

    const localAttempts = await db.attempts.toArray();
    const localMap = new Map(localAttempts.map((a) => [a.id, a]));
    let conflicts = 0;
    let newerLocalSkipped = 0;
    const incomingAttempts = Array.isArray(parsed.data.attempts) ? parsed.data.attempts : [];
    const filteredIncoming = incomingAttempts.filter((inc) => {
      const loc = localMap.get(inc.id);
      if (!loc) return true;
      const locStamp = loc.submittedAt || loc.startedAt || 0;
      const incStamp = inc.submittedAt || inc.startedAt || 0;
      const locElapsed = loc.elapsedSeconds || 0;
      const incElapsed = inc.elapsedSeconds || 0;
      if (locStamp > incStamp || (locStamp === incStamp && locElapsed > incElapsed)) {
        conflicts++;
        newerLocalSkipped++;
        return false;
      }
      if (locElapsed !== incElapsed || locStamp !== incStamp) {
        conflicts++;
      }
      return true;
    });

    const sanitizedPayload = JSON.stringify({
      ...parsed,
      data: {
        ...parsed.data,
        attempts: filteredIncoming,
      },
    });
    const merged = await importFullBackupJson(sanitizedPayload, 'merge');
    return {
      ok: true,
      attemptsCount: merged.attemptsCount,
      strokesCount: merged.strokesCount,
      ankiCount: merged.ankiCount,
      conflicts,
      newerLocalSkipped,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '拉取合并失败',
    };
  }
}

export interface BidirectionalSyncResult {
  ok: boolean;
  pulled: boolean;
  attemptsAddedOrMerged: number;
  strokesAddedOrMerged: number;
  ankiAddedOrMerged: number;
  pushed: boolean;
  message: string;
}

/**
 * #41 跨设备自动双向增量同步：
 * 先探测电脑端是否有较新的同步快照，有则先安全增量合并（不覆盖本机更新的做题/笔迹），
 * 再把合并后的最新本地状态推回电脑端，让 PC ↔ iPad 状态收敛一致。
 */
export async function syncBidirectionalNow(options: { forcePush?: boolean } = {}): Promise<BidirectionalSyncResult> {
  if (!(await probeServer())) {
    return {
      ok: false,
      pulled: false,
      attemptsAddedOrMerged: 0,
      strokesAddedOrMerged: 0,
      ankiAddedOrMerged: 0,
      pushed: false,
      message: '电脑不在线，暂无法双向同步',
    };
  }

  resetVaultPcOfflineHint();
  let flushedOps = 0;
  try {
    const flushRes = await flushPendingVaultOps();
    flushedOps = flushRes.flushed;
  } catch {
    /* ignore */
  }

  let pulled = false;
  let attemptsAddedOrMerged = 0;
  let strokesAddedOrMerged = 0;
  let ankiAddedOrMerged = 0;

  try {
    const metaRes = await fetch('./api/sync?meta=1', { cache: 'no-store' });
    if (metaRes.ok) {
      const meta = (await metaRes.json()) as {
        empty?: boolean;
        syncedAt?: string;
        counts?: Record<string, number>;
      };
      const totalRemote =
        Number(meta.counts?.attempts || 0) +
        Number(meta.counts?.inkStrokes || 0) +
        Number(meta.counts?.ankiQueue || 0) +
        Number(meta.counts?.wordNotes || 0);
      if (!meta.empty && totalRemote > 0) {
        const pullRes = await pullAndMergeFromServer();
        if (pullRes.ok) {
          pulled = true;
          attemptsAddedOrMerged = pullRes.attemptsCount || 0;
          strokesAddedOrMerged = pullRes.strokesCount || 0;
          ankiAddedOrMerged = pullRes.ankiCount || 0;
          if (meta.syncedAt) {
            try {
              localStorage.setItem(K_LAST_PULL_SYNCED_AT, meta.syncedAt);
            } catch {
              /* ignore */
            }
          }
        }
      }
    }
  } catch {
    /* 拉取失败时不阻塞推送 */
  }

  const pushRes = await syncNow({ force: options.forcePush ?? true });
  const msg = pushRes.ok
    ? pulled
      ? `双向同步完成（合并 ${attemptsAddedOrMerged} 做题 / ${strokesAddedOrMerged} 笔迹${flushedOps > 0 ? ` · 补传 ${flushedOps} 条离线修改` : ''}，已推回电脑）`
      : flushedOps > 0
      ? `已补传 ${flushedOps} 条离线题库/笔记修改并推送最新进度`
      : '已推送最新进度到电脑端'
    : pushRes.error || '同步失败';

  return {
    ok: pushRes.ok,
    pulled,
    attemptsAddedOrMerged,
    strokesAddedOrMerged,
    ankiAddedOrMerged,
    pushed: pushRes.ok && !pushRes.skipped,
    message: msg,
  };
}

/**
 * 写入去抖：attempts / inkStrokes / ankiQueue 任意一张表被写，就排一次 45 秒后的推送。
 * 做题过程中笔迹每写一笔都会触发，靠 flushTimer 合并成一次，不会边写边传。
 */
function scheduleFlush(): void {
  if (!started || flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void syncNow();
  }, WRITE_DEBOUNCE_MS);
}

/**
 * 挂上自动同步的触发线：启动、切回前台、网络恢复、写入去抖，外加 8 分钟心跳。
 * 返回取消函数；重复调用安全（模块级 started 守卫，兼容 React StrictMode 双挂载）。
 */
export function startAutoSync(): () => void {
  if (started) return () => {};
  started = true;

  let offlineRefreshTimer: number | null = null;

  const kick = (reason: 'startup' | 'visible' | 'online' | 'interval') => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const throttled = Date.now() - lastAttemptAt < VISIBLE_THROTTLE_MS;
    if (throttled && reason !== 'startup') return;
    void (async () => {
      if (reason === 'startup' || reason === 'online') {
        try {
          const settings = await getAppSettings();
          const info = settings.autoSyncEnabled !== false ? await probeServerInfo() : { ok: false };
          if (settings.autoSyncEnabled !== false && info.ok) {
            resetVaultPcOfflineHint();
            await flushPendingVaultOps().catch(() => {});
            const offlineMeta = getOfflineVaultMeta();
            const needsVaultRefresh =
              offlineMeta &&
              Date.now() - offlineMeta.syncedAt > 24 * 60 * 60 * 1000 &&
              (!info.vaultScannedAt || info.vaultScannedAt > (offlineMeta.scannedAt || 0));
            if (needsVaultRefresh && offlineRefreshTimer === null) {
              // 延后 25 秒空闲时再后台同步全库 11MB 离线包，绝不在刚打开的前 10 秒抢网与阻塞 IndexedDB
              offlineRefreshTimer = window.setTimeout(() => {
                offlineRefreshTimer = null;
                void syncFullVaultTextBundle().catch(() => {});
              }, 25000);
            }
            const metaRes = await fetch('./api/sync?meta=1', { cache: 'no-store' });
            if (metaRes.ok) {
              const meta = (await metaRes.json()) as {
                empty?: boolean;
                syncedAt?: string;
                counts?: Record<string, number>;
              };
              const lastPulledAt = localStorage.getItem(K_LAST_PULL_SYNCED_AT) || '';
              const totalRemote =
                Number(meta.counts?.attempts || 0) +
                Number(meta.counts?.inkStrokes || 0) +
                Number(meta.counts?.ankiQueue || 0) +
                Number(meta.counts?.wordNotes || 0);
              if (!meta.empty && totalRemote > 0 && meta.syncedAt && meta.syncedAt > lastPulledAt) {
                const pullRes = await pullAndMergeFromServer();
                if (pullRes.ok) {
                  try {
                    localStorage.setItem(K_LAST_PULL_SYNCED_AT, meta.syncedAt);
                  } catch {
                    /* ignore */
                  }
                }
              }
            }
          }
        } catch {
          /* ignore auto pull check errors */
        }
      }
      const status = await syncNow();
      if (status.skipped && status.error) {
        console.debug('[autosync]', reason, '·', status.error);
      }
    })();
  };

  const startupTimer = window.setTimeout(() => kick('startup'), STARTUP_DELAY_MS);

  const onVisibility = () => {
    if (document.visibilityState === 'visible') kick('visible');
  };
  const onOnline = () => kick('online');

  const ticker = window.setInterval(() => kick('interval'), TICK_INTERVAL_MS);

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('online', onOnline);

  // Dexie 的 hook 不能安全卸载，用 started 标志让它们在停止后自动失效
  for (const table of [
    db.attempts,
    db.inkStrokes,
    db.ankiQueue,
    db.intensiveCache,
    db.structureCache,
    db.sentenceMastery,
    db.sentenceXrayCache,
    db.synonymCache,
    db.wordNotes,
    db.wordOccurrences,
    db.questionTypeOverrides,
    db.questionTypeNotes,
    db.grammarNotes,
  ]) {
    table.hook('creating', () => scheduleFlush());
    table.hook('updating', () => scheduleFlush());
    table.hook('deleting', () => scheduleFlush());
  }

  return () => {
    started = false;
    if (flushTimer !== null) {
      window.clearTimeout(flushTimer);
      flushTimer = null;
    }
    window.clearTimeout(startupTimer);
    if (offlineRefreshTimer !== null) {
      window.clearTimeout(offlineRefreshTimer);
      offlineRefreshTimer = null;
    }
    window.clearInterval(ticker);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('online', onOnline);
  };
}
