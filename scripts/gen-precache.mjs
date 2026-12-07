#!/usr/bin/env node
/**
 * 构建后处理：为 iPad 离线包生成预缓存清单，并给 sw.js 打上构建指纹。
 *
 * 为什么要这一步：
 *   Service Worker 的 install 只能缓存它「知道」的文件。Vite 产出的 chunk 名带内容
 *   hash，每次构建都变，所以清单必须在构建后从 dist 现扫。指纹同时用来做两件事：
 *   ① 缓存分代（activate 时删旧代）② sw.js 字节变化以触发浏览器更新检测。
 *
 * 用法：npm run build（已挂在 build 脚本尾部）
 */

import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

/** 不进离线包的文件：构建产物之外的调试残留、sourcemap、清单自身，以及冗余 KaTeX .ttf/.woff（保留 .woff2） */
const SKIP_BASENAMES = new Set(['precache-manifest.json', '_unit.mjs', '.DS_Store', 'Thumbs.db']);
const SKIP_EXT = new Set(['.map']);
const isRedundantKatexFont = (name) => /^KaTeX_.*\.(ttf|woff)$/i.test(name);

async function walk(dir, out = []) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, out);
      continue;
    }
    if (!entry.isFile()) continue;
    if (SKIP_BASENAMES.has(entry.name)) continue;
    if (SKIP_EXT.has(path.extname(entry.name).toLowerCase())) continue;
    if (isRedundantKatexFont(entry.name)) continue;
    out.push(full);
  }
  return out;
}

function toPosix(rel) {
  return rel.split(path.sep).join('/');
}

const CORE_STATIC_SHELL = new Set([
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
]);

async function collectEntryShellAssets(indexHtmlPath) {
  const coreAssets = new Set(CORE_STATIC_SHELL);
  try {
    const html = await fsp.readFile(indexHtmlPath, 'utf8');
    const re = /(?:src|href)="(\.\/assets\/[^"]+)"/g;
    let match;
    while ((match = re.exec(html)) !== null) {
      coreAssets.add(match[1]);
    }
  } catch {
    /* ignore */
  }
  return coreAssets;
}

async function main() {
  const indexHtmlPath = path.join(DIST, 'index.html');
  try {
    await fsp.access(indexHtmlPath);
  } catch {
    console.error('[precache] 找不到 dist/index.html，请先执行 vite build');
    process.exit(1);
  }

  const files = await walk(DIST);
  // sw.js 由浏览器自己管理，不需要进离线包
  const relFiles = files
    .filter((f) => path.basename(f) !== 'sw.js')
    .map((f) => `./${toPosix(path.relative(DIST, f))}`)
    .sort();

  const coreSet = await collectEntryShellAssets(indexHtmlPath);
  const coreFiles = [];
  const deferredFiles = [];
  for (const rel of relFiles) {
    if (coreSet.has(rel)) coreFiles.push(rel);
    else deferredFiles.push(rel);
  }

  // 指纹来源分两类：
  //   assets/ 下的文件名自带 Vite 的内容 hash，直接用文件名；
  //   其余文件（index.html、transcripts、图标、wasm…）文件名不带 hash，必须读内容，
  //   否则只改了 index.html 时版本号不变，离线包会一直停在旧壳上。
  const parts = [];
  for (const rel of relFiles) {
    if (rel.startsWith('./assets/')) {
      parts.push(rel);
      continue;
    }
    const abs = path.join(DIST, rel.slice(2));
    const buf = await fsp.readFile(abs);
    parts.push(`${rel}:${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)}`);
  }

  const fingerprint = crypto
    .createHash('sha256')
    .update(parts.join('\n'))
    .digest('hex')
    .slice(0, 10);

  const manifest = {
    version: fingerprint,
    generatedAt: new Date().toISOString(),
    fileCount: relFiles.length,
    coreCount: coreFiles.length,
    files: relFiles,
    coreFiles,
    deferredFiles,
  };
  await fsp.writeFile(
    path.join(DIST, 'precache-manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  );

  // 给 sw.js 注入指纹
  const swPath = path.join(DIST, 'sw.js');
  let sw = await fsp.readFile(swPath, 'utf8');
  const before = sw;
  sw = sw.replace(/const BUILD_VERSION = '[^']*';/, `const BUILD_VERSION = '${fingerprint}';`);
  if (sw === before) {
    console.error('[precache] sw.js 里没找到 BUILD_VERSION 占位，指纹注入失败');
    process.exit(1);
  }
  await fsp.writeFile(swPath, sw, 'utf8');

  const totalBytes = (
    await Promise.all(
      files
        .filter((f) => path.basename(f) !== 'sw.js' && path.basename(f) !== 'precache-manifest.json')
        .map(async (f) => (await fsp.stat(f)).size)
    )
  ).reduce((a, b) => a + b, 0);

  console.log(
    `[precache] v${fingerprint} · 核心 ${coreFiles.length} / 全量 ${relFiles.length} 个文件 · ${(totalBytes / 1024 / 1024).toFixed(1)} MB 已写入离线包清单`
  );
}

main().catch((err) => {
  console.error('[precache] 生成失败:', err);
  process.exit(1);
});
