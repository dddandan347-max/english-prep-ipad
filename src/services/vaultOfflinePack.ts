import { vaultAssetUrl, type VaultQuestionItem } from './vaultService';

export const VAULT_OFFLINE_CACHE = 'engprep-vault-offline-v1';

export interface VaultOfflineManifestResponse {
  ok: boolean;
  scannedAt: number;
  notesCount: number;
  questionsCount: number;
  assets: {
    math: string[];
    control: string[];
    notes: string[];
    all: string[];
  };
  byBook: Array<{
    book: string;
    subject: 'math' | 'control';
    questionCount: number;
    assets: string[];
  }>;
  error?: string;
}

export interface AssetBatchProgress {
  total: number;
  done: number;
  skipped: number;
  downloaded: number;
  failed: number;
}

export async function fetchVaultOfflineManifest(): Promise<VaultOfflineManifestResponse> {
  const res = await fetch('./api/vault/offline-manifest', { cache: 'no-store' });
  const data = (await res.json()) as VaultOfflineManifestResponse;
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function downloadAssetListToCache(
  assetNames: string[],
  options: {
    concurrency?: number;
    signal?: AbortSignal;
    onProgress?: (p: AssetBatchProgress) => void;
  } = {}
): Promise<AssetBatchProgress> {
  const uniqueUrls = Array.from(
    new Set(
      assetNames
        .map((n) => n.split('|')[0].trim())
        .filter(Boolean)
        .map((n) => vaultAssetUrl(n))
    )
  );
  const total = uniqueUrls.length;
  const result: AssetBatchProgress = { total, done: 0, skipped: 0, downloaded: 0, failed: 0 };

  if (typeof caches === 'undefined' || total === 0) {
    options.onProgress?.(result);
    return result;
  }

  const cache = await caches.open(VAULT_OFFLINE_CACHE);
  // Pre-index already cached keys in O(N) so resume skips cached files near-instantaneously
  const existingKeys = await cache.keys();
  const cachedPathSet = new Set<string>();
  for (const req of existingKeys) {
    try {
      const u = new URL(req.url);
      cachedPathSet.add(`${u.pathname}${u.search}`);
    } catch {
      cachedPathSet.add(req.url);
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1';
  const missingUrls: string[] = [];
  for (const relUrl of uniqueUrls) {
    try {
      const parsed = new URL(relUrl, origin);
      if (cachedPathSet.has(`${parsed.pathname}${parsed.search}`)) {
        result.done++;
        result.skipped++;
      } else {
        missingUrls.push(relUrl);
      }
    } catch {
      missingUrls.push(relUrl);
    }
  }

  options.onProgress?.({ ...result });
  if (missingUrls.length === 0) return result;

  const CONCURRENCY = Math.max(1, Math.min(10, options.concurrency || 6));
  let cursor = 0;
  let lastEmitAt = 0;

  const maybeEmit = (force = false) => {
    const now = Date.now();
    if (force || now - lastEmitAt >= 120) {
      lastEmitAt = now;
      options.onProgress?.({ ...result });
    }
  };

  const worker = async () => {
    while (cursor < missingUrls.length) {
      if (options.signal?.aborted) break;
      const idx = cursor++;
      const url = missingUrls[idx];
      try {
        const res = await fetch(url, { signal: options.signal });
        if (res.ok) {
          await cache.put(url, res.clone());
          result.downloaded++;
        } else {
          result.failed++;
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || options.signal?.aborted) {
          break;
        }
        result.failed++;
      } finally {
        result.done++;
        maybeEmit(false);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, missingUrls.length) }, () => worker())
  );
  maybeEmit(true);
  return result;
}

export async function downloadChapterOfflinePack(params: {
  subject: 'math' | 'control' | 'all';
  chapter?: string;
  queryUrl?: string;
  items: VaultQuestionItem[];
  onProgress?: (done: number, total: number) => void;
}): Promise<{ cachedUrls: number; failedUrls: number; totalUrls: number }> {
  if (typeof caches === 'undefined') {
    return { cachedUrls: 0, failedUrls: 0, totalUrls: 0 };
  }

  const urlSet = new Set<string>();
  if (params.queryUrl) {
    urlSet.add(params.queryUrl);
  }
  for (const item of params.items) {
    for (const img of item.questionImages || []) {
      if (img) urlSet.add(vaultAssetUrl(img));
    }
    for (const img of item.answerImages || []) {
      if (img) urlSet.add(vaultAssetUrl(img));
    }
    if (item.linkedConceptPath) {
      urlSet.add(`./api/vault/note?path=${encodeURIComponent(item.linkedConceptPath)}`);
    }
  }

  const urls = Array.from(urlSet);
  const totalUrls = urls.length;
  if (totalUrls === 0) {
    params.onProgress?.(0, 0);
    return { cachedUrls: 0, failedUrls: 0, totalUrls: 0 };
  }

  const cache = await caches.open(VAULT_OFFLINE_CACHE);
  let done = 0;
  let cachedUrls = 0;
  let failedUrls = 0;
  let cursor = 0;
  const CONCURRENCY = 6;

  const worker = async () => {
    while (cursor < urls.length) {
      const idx = cursor++;
      const url = urls[idx];
      try {
        const hit = await cache.match(url);
        if (hit) {
          cachedUrls++;
        } else {
          const res = await fetch(url);
          if (res.ok) {
            await cache.put(url, res.clone());
            cachedUrls++;
          } else {
            failedUrls++;
          }
        }
      } catch {
        failedUrls++;
      } finally {
        done++;
        params.onProgress?.(done, totalUrls);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, urls.length) }, () => worker())
  );

  return { cachedUrls, failedUrls, totalUrls };
}

export async function getVaultOfflinePackStats(): Promise<{ count: number }> {
  if (typeof caches === 'undefined') return { count: 0 };
  try {
    const cache = await caches.open(VAULT_OFFLINE_CACHE);
    const keys = await cache.keys();
    return { count: keys.length };
  } catch {
    return { count: 0 };
  }
}

export async function clearVaultOfflinePack(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    await caches.delete(VAULT_OFFLINE_CACHE);
  } catch {
    // ignore
  }
}
