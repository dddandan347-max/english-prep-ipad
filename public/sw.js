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

async function openOldOfflineCaches() {
  try {
    const keys = await caches.keys();
    const oldKeys = keys.filter((k) => k !== CACHE_NAME && k.startsWith(CACHE_PREFIX));
    return Promise.all(oldKeys.map((k) => caches.open(k)));
  } catch {
    return [];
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
 * 逐个检查并复用旧代内容hash资源，再分批下载剩余缺失项：
 * 1) /assets/ 下文件名自带 Vite 内容 hash，跨代直接从旧缓存零网络拷贝；
 * 2) install 期只拉取 coreFiles，大型数据块（真题/词库/视频课）激活后延后低并发补全。
 */
async function precacheList(urls, options = {}) {
  const { concurrency = 6, reuseOld = true, fetchMissing = true } = options;
  const cache = await caches.open(CACHE_NAME);
  const oldCaches = reuseOld ? await openOldOfflineCaches() : [];

  let ok = 0;
  let reusedFromOld = 0;
  const missing = [];
  for (const url of urls) {
    const hit = await cache.match(url, { ignoreVary: true });
    if (hit) {
      ok += 1;
      continue;
    }
    if (reuseOld && isImmutableAssetUrl(url) && oldCaches.length > 0) {
      const oldHit = await findInOldCaches(url, oldCaches);
      if (oldHit) {
        try {
          await cache.put(url, oldHit.clone());
          ok += 1;
          reusedFromOld += 1;
          continue;
        } catch {
          /* fall through to network */
        }
      }
    }
    missing.push(url);
  }

  if (!fetchMissing || missing.length === 0) {
    return { total: urls.length, ok, reusedFromOld, missing: missing.length, failed: 0 };
  }

  let failed = 0;
  for (let i = 0; i < missing.length; i += concurrency) {
    const batch = missing.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const cacheMode = isImmutableAssetUrl(url) ? 'default' : 'no-cache';
          const res = await fetch(new Request(url, { cache: cacheMode }));
          if (res && res.ok) {
            await cache.put(url, res);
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
  return { total: urls.length, ok, reusedFromOld, failed };
}

async function precacheAll() {
  const manifest = await readManifest();
  const files = (manifest.files || []).map(toAbsolute);
  const stat = await precacheList(files, { concurrency: 4, reuseOld: true, fetchMissing: true });
  return { ...stat, version: manifest.version };
}

async function precacheCoreOnInstall() {
  const manifest = await readManifest();
  const allFiles = (manifest.files || []).map(toAbsolute);
  const coreFiles = (manifest.coreFiles && manifest.coreFiles.length > 0
    ? manifest.coreFiles
    : manifest.files || []
  ).map(toAbsolute);

  // 先把旧代缓存里不变的 /assets/* 全部无网络拷贝过来（含大题库 chunk）
  const reuseStat = await precacheList(allFiles, {
    concurrency: 6,
    reuseOld: true,
    fetchMissing: false,
  });
  // 只下载核心壳里还缺的文件（通常仅几十到几百 KB，毫秒~1秒内完成）
  const coreStat = await precacheList(coreFiles, {
    concurrency: 6,
    reuseOld: true,
    fetchMissing: true,
  });
  return {
    version: manifest.version,
    core: coreStat,
    reusedAcrossAll: reuseStat.reusedFromOld,
  };
}

async function precacheDeferredInBackground() {
  await new Promise((r) => setTimeout(r, 3000));
  const manifest = await readManifest();
  const deferredFiles = (manifest.deferredFiles || manifest.files || []).map(toAbsolute);
  if (deferredFiles.length === 0) return;
  const stat = await precacheList(deferredFiles, {
    concurrency: 2,
    reuseOld: false,
    fetchMissing: true,
  });
  console.info('[sw] deferred precache finished', stat);
}

self.addEventListener('message', (event) => {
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
            if (k === CACHE_NAME || k === VAULT_OFFLINE_CACHE) return false;
            // 本代之前的离线包
            if (k.startsWith(CACHE_PREFIX)) return true;
            // 旧命名（engprep-v24 那一代）留下的壳缓存，顺手清掉腾出 ~10MB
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

  // 页面导航：应用入口走「网络优先（3s 超时）-> 离线缓存兜底」；
  // 这样联网时每次打开都第一时间拿到最新版本，断网/弱网依然毫秒级秒开离线包。
  // 非入口路径走网络，避免访问 /whatever 被静默替换成首页。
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
        const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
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
          /* 超时或断网，回落到本地离线壳 */
        } finally {
          if (timer !== null) clearTimeout(timer);
        }

        try {
          const activeCache = cache || (await caches.open(CACHE_NAME));
          // ignoreVary 是必须的：vite preview / sirv 给所有响应加了 `Vary: Origin`，
          // 而预缓存时是同源 fetch（不带 Origin），页面里 <script crossorigin> 却带 Origin，
          // 不忽略 Vary 会全部误判为未命中 —— 表现就是断网后 HTML 能开、JS/CSS 全挂的白屏。
          const cached = await activeCache.match(shellUrl, { ignoreVary: true });
          if (cached) return cached;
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

  // 静态资源（chunk / css / wasm / 图标 / transcripts）：离线优先。
  // 命中即返回；未命中就走网络，并把拿到的 200 响应补写进离线包 ——
  // 这样首次预缓存如果被中途打断（关电脑/切走），之后正常使用会自动补齐缺口。
  event.respondWith(
    (async () => {
      let cache = null;
      try {
        cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request, { ignoreVary: true });
        if (cached) return cached;
      } catch {
        /* 落到网络 */
      }
      try {
        const response = await fetch(request);
        if (cache && response && response.ok && response.status === 200) {
          const copy = response.clone();
          cache
            .put(request, copy)
            .catch(() => {
              /* 配额满或不可缓存，忽略 */
            });
        }
        return response;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
