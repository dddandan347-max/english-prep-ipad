/* 研六精读 Pro · 离线优先 Service Worker
 *
 * 设计要点：
 * 1) 离线包不是「用过的才缓存」，而是构建期把 dist 全量列进 precache-manifest.json，
 *    安装时一次性落盘。这样电脑关机 / 断网 / 在高铁上，打开主屏图标就能直接刷题。
 * 2) 缓存按 BUILD_VERSION 分代。下面这行会被 scripts/gen-precache.mjs 在 build 后
 *    替换成构建指纹，字节变化同时充当「浏览器发现新 SW」的触发器。
 * 3) activate 只删自己前缀的旧代缓存，绝不碰 IndexedDB（做题记录/笔迹在那里）。
 */

const BUILD_VERSION = 'dev';

const CACHE_PREFIX = 'engprep-offline-';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_VERSION}`;
const ASSETS_CACHE = 'engprep-assets-v1';
const VAULT_OFFLINE_CACHE = 'engprep-vault-offline-v1';
const MANIFEST_URL = './precache-manifest.json';
const OFFLINE_HTML =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>短短英语 · 离线</title><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' +
  'font:16px/1.7 -apple-system,system-ui,sans-serif;background:#f6f1e3;color:#44403c;padding:32px;text-align:center">' +
  '<div><div style="font-size:40px;margin-bottom:12px">📴</div>' +
  '<p style="font-weight:700;margin:0 0 8px">离线包还没下载完整</p>' +
  '<p style="margin:0;color:#78716c">连上电脑所在网络，打开一次本页让离线包下完，之后就能完全离线使用。</p></div>';

async function readManifest() {
  const res = await fetch(MANIFEST_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error(`precache manifest ${res.status}`);
  return res.json();
}

function toAbsolute(url) {
  return new URL(url, self.registration.scope).toString();
}

function isImmutableAssetUrl(url) {
  return url.includes('/assets/');
}

async function getCachedUrlSet(cache) {
  try {
    const reqs = await cache.keys();
    return new Set(reqs.map((r) => r.url));
  } catch {
    return new Set();
  }
}

async function findInOldCaches(url, oldCaches) {
  for (const oldCache of oldCaches) {
    try {
      const hit = await oldCache.match(url, { ignoreVary: true });
      if (hit && hit.ok) return hit;
    } catch {
      /* ignore */
    }
  }
  return null;
}

/**
 * 分桶缓存策略（零跨代搬运）：
 * 1) /assets/* 带内容 hash 的静态分包永久存放在 ASSETS_CACHE (engprep-assets-v1)，发版绝不删除也无需复制；
 * 2) 无 hash 的入口壳（index.html / icons / manifest）存放在 CACHE_NAME (engprep-offline-版本)；
 * 3) 用单次 cache.keys() 构建 Set（~1ms）替代 143 次串行 match IPC，大幅缩短 Safari 启动安装时间。
 */
async function precacheList(urls, options = {}) {
  const { concurrency = 6 } = options;
  const [shellCache, assetsCache] = await Promise.all([
    caches.open(CACHE_NAME),
    caches.open(ASSETS_CACHE),
  ]);
  const [shellSet, assetsSet] = await Promise.all([
    getCachedUrlSet(shellCache),
    getCachedUrlSet(assetsCache),
  ]);

  let ok = 0;
  const missing = [];
  for (const url of urls) {
    const immutable = isImmutableAssetUrl(url);
    const has = immutable ? assetsSet.has(url) || shellSet.has(url) : shellSet.has(url);
    if (has) {
      ok += 1;
    } else {
      missing.push(url);
    }
  }

  if (missing.length === 0) {
    return { total: urls.length, ok, failed: 0 };
  }

  let failed = 0;
  for (let i = 0; i < missing.length; i += concurrency) {
    const batch = missing.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const immutable = isImmutableAssetUrl(url);
          const cacheMode = immutable ? 'default' : 'no-cache';
          const res = await fetch(new Request(url, { cache: cacheMode }));
          if (res && res.ok) {
            const targetCache = immutable ? assetsCache : shellCache;
            await targetCache.put(url, res);
            ok += 1;
          } else {
            failed += 1;
          }
        } catch {
          failed += 1;
        }
      })
    );
  }
  return { total: urls.length, ok, failed };
}

async function precacheAll() {
  const manifest = await readManifest();
  const files = (manifest.files || []).map(toAbsolute);
  const stat = await precacheList(files, { concurrency: 4 });
  return { ...stat, version: manifest.version };
}

async function precacheCoreOnInstall() {
  const manifest = await readManifest();
  const coreFiles = (manifest.coreFiles && manifest.coreFiles.length > 0
    ? manifest.coreFiles
    : manifest.files || []
  ).map(toAbsolute);

  // 只检查并下载入口核心（通常仅 index.html + 变动的入口 JS，约 47KB，<200ms 完成）
  const coreStat = await precacheList(coreFiles, { concurrency: 6 });
  return {
    version: manifest.version,
    core: coreStat,
  };
}

async function precacheDeferredInBackground() {
  // 延迟 10 秒再在后台低并发补全大型分包，完全避开首屏与用户交互期
  await new Promise((r) => setTimeout(r, 10000));
  const manifest = await readManifest();
  const deferredFiles = (manifest.deferredFiles || manifest.files || []).map(toAbsolute);
  if (deferredFiles.length === 0) return;
  const stat = await precacheList(deferredFiles, { concurrency: 2 });
  console.info('[sw] deferred precache finished', stat);
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (!event.data || event.data.type !== 'PRECACHE_REPAIR') return;
  event.waitUntil(
    (async () => {
      let result;
      try {
        result = await precacheAll();
      } catch (err) {
        result = { error: err instanceof Error ? err.message : String(err) };
      }
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage(result);
      }
    })()
  );
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const stat = await precacheCoreOnInstall();
        console.info('[sw] core precached', stat);
      } catch (err) {
        // 首次安装时如果完全离线，保留现状（无 SW），等下次联网再装。
        console.warn('[sw] precache skipped:', err);
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => {
            if (k === ASSETS_CACHE) return false;
            if (k === CACHE_NAME || k === VAULT_OFFLINE_CACHE) return false;
            // 本代之前的壳离线包
            if (k.startsWith(CACHE_PREFIX)) return true;
            // 旧命名（engprep-v24 那一代）留下的壳缓存，顺手清掉
            return /^engprep-v\d+$/.test(k);
          })
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
      // 激活并接管页面后再异步低优先级补全大文件包，不抢占首屏带宽
      precacheDeferredInBackground().catch(() => {});
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  // 跨域（DeepSeek、Anki 回跳等）一律不插手
  if (url.origin !== self.location.origin) return;

  // #44 & 全库离线：题图/配图走「缓存优先（1ms 秒开，断网零等待）-> 网络补齐」，
  // 笔记与题单路由走「网络优先（2.5s 超时）-> 离线缓存兜底」（另配 IndexedDB 全库镜像双重兜底）
  if (url.pathname === '/api/vault/asset') {
    event.respondWith(
      (async () => {
        let vaultCache = null;
        try {
          vaultCache = await caches.open(VAULT_OFFLINE_CACHE);
          const cached = await vaultCache.match(request);
          if (cached) return cached;
        } catch {
          /* ignore */
        }
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
        try {
          const networkRes = await fetch(
            request,
            controller ? { signal: controller.signal } : undefined
          );
          if (networkRes && networkRes.ok && vaultCache) {
            vaultCache.put(request, networkRes.clone()).catch(() => {});
          }
          return networkRes;
        } catch {
          return new Response('Offline Vault Asset Not Cached', { status: 504 });
        } finally {
          if (timer !== null) clearTimeout(timer);
        }
      })()
    );
    return;
  }

  if (
    url.pathname === '/api/vault/note' ||
    url.pathname === '/api/vault/questions'
  ) {
    event.respondWith(
      (async () => {
        let vaultCache = null;
        try {
          vaultCache = await caches.open(VAULT_OFFLINE_CACHE);
        } catch {
          /* ignore */
        }
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;
        try {
          const networkRes = await fetch(
            request,
            controller ? { signal: controller.signal } : undefined
          );
          if (networkRes && networkRes.ok && vaultCache) {
            const alreadyCached = await vaultCache.match(request);
            if (alreadyCached) {
              vaultCache.put(request, networkRes.clone()).catch(() => {});
            }
          }
          return networkRes;
        } catch {
          if (vaultCache) {
            const cached = await vaultCache.match(request);
            if (cached) return cached;
          }
          return new Response(JSON.stringify({ ok: false, error: '离线且当前章节尚未缓存' }), {
            status: 504,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          });
        } finally {
          if (timer !== null) clearTimeout(timer);
        }
      })()
    );
    return;
  }

  // 动态接口：TTS、音频代理、转写、备份、同步，全部走网络，绝不缓存
  if (url.pathname.startsWith('/api/')) return;

  // 页面导航：应用入口走「网络优先（800ms 快速超时）-> 离线缓存兜底 + 后台静默更新」；
  // Tailscale 联网通常仅 20ms；若设备刚唤醒/弱网超过 800ms，立即秒开本地壳，同时后台刷最新 HTML 供下次使用。
  if (request.mode === 'navigate') {
    const isAppShell = url.pathname === '/' || url.pathname.endsWith('/index.html');
    if (!isAppShell) {
      event.respondWith(fetch(request).catch(() => new Response('Offline', { status: 504 })));
      return;
    }
    event.respondWith(
      (async () => {
        const shellUrl = toAbsolute('./index.html');
        let cache = null;
        try {
          cache = await caches.open(CACHE_NAME);
        } catch {
          /* ignore */
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 800) : null;
        try {
          const networkRes = await fetch(
            request,
            controller ? { cache: 'no-cache', signal: controller.signal } : { cache: 'no-cache' }
          );
          if (networkRes && networkRes.ok && networkRes.status === 200) {
            if (cache) {
              cache.put(shellUrl, networkRes.clone()).catch(() => {});
            }
            return networkRes;
          }
        } catch {
          /* 超时或断网，立即回落到本地离线壳，不再白屏等待 */
        } finally {
          if (timer !== null) clearTimeout(timer);
        }

        try {
          const activeCache = cache || (await caches.open(CACHE_NAME));
          // ignoreVary 是必须的：确保带/不带 Origin 头都能稳定命中缓存
          const cached = await activeCache.match(shellUrl, { ignoreVary: true });
          if (cached) {
            // 后台不阻塞刷新最新壳
            event.waitUntil(
              fetch(request, { cache: 'no-cache' })
                .then((res) => {
                  if (res && res.ok && res.status === 200) {
                    return activeCache.put(shellUrl, res.clone());
                  }
                })
                .catch(() => {})
            );
            return cached;
          }
        } catch {
          /* ignore */
        }

        return new Response(OFFLINE_HTML, {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      })()
    );
    return;
  }

  // 静态资源（chunk / css / wasm / 图标 / transcripts）：离线优先，按永久资产桶 / 壳桶命中。
  event.respondWith(
    (async () => {
      const immutable = isImmutableAssetUrl(url.pathname);
      let primaryCache = null;
      try {
        primaryCache = await caches.open(immutable ? ASSETS_CACHE : CACHE_NAME);
        const cached = await primaryCache.match(request, { ignoreVary: true });
        if (cached) return cached;
        const fallbackCache = await caches.open(immutable ? CACHE_NAME : ASSETS_CACHE);
        const fallbackHit = await fallbackCache.match(request, { ignoreVary: true });
        if (fallbackHit) return fallbackHit;
      } catch {
        /* 落到网络 */
      }
      try {
        const response = await fetch(request);
        if (primaryCache && response && response.ok && response.status === 200) {
          const copy = response.clone();
          primaryCache.put(request, copy).catch(() => {});
        }
        return response;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
