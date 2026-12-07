import { vaultAssetUrl, type VaultQuestionItem } from './vaultService';

export const VAULT_OFFLINE_CACHE = 'engprep-vault-offline-v1';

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
  const CONCURRENCY = 4;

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
