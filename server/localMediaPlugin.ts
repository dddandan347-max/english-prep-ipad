import type { IncomingMessage, ServerResponse } from 'node:http';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import type { Plugin } from 'vite';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import {
  atomicWriteVaultFile,
  buildNotesTree,
  computeVaultSubjectStats,
  createVaultNote,
  createVaultQuestionCard,
  exportVaultOfflineBundle,
  exportVaultOfflineManifest,
  getCachedVaultScannedAt,
  getNoteBacklinks,
  getVaultIndex,
  queryVaultQuestions,
  queryVaultReviewNotes,
  rateVaultQuestion,
  type VaultConceptReviewStatus,
  readVaultNote,
  resolveVaultAsset,
  searchVaultNotes,
  type VaultSubject,
} from './vaultEngine';
import {
  handleNoteAiChat,
  handleOcrQuestionPhoto,
  handleQuestionAiChat,
  handleQuestionAiDiagnoseScratchpad,
  handleQuestionAiExplain,
  handleQuestionAiVariants,
  handleSaveQuestionVariants,
} from './vaultAiEngine';

const execFileAsync = promisify(execFile);
const MAX_AUDIO_CACHE_BYTES = 600 * 1024 * 1024;

const ALLOWED_VOICES = new Set([
  'en-US-AriaNeural',
  'en-US-AndrewNeural',
  'en-US-JennyNeural',
  'en-US-GuyNeural',
  'en-GB-SoniaNeural',
  'en-GB-RyanNeural',
  'en-GB-LibbyNeural',
]);

const ALLOWED_AUDIO_HOSTS = new Set([
  'raw.githubusercontent.com',
  'cdn.jsdelivr.net',
  'github.com',
  'listening.lazynote.cn',
]);

const MAX_TTS_CACHE = 160;
const ttsMemoryCache = new Map<string, Buffer>();
const ttsInflight = new Map<string, Promise<Buffer>>();
let cachedOfflineBundle: { scannedAt: number; jsonBuf: Buffer; gzipBuf: Buffer } | null = null;
let cachedOfflineManifest: { scannedAt: number; jsonBuf: Buffer; gzipBuf: Buffer } | null = null;
const gzipAsync = promisify(zlib.gzip);

function sendJsonCompressed(
  req: IncomingMessage,
  res: ServerResponse,
  payload: unknown,
  statusCode = 200
): void {
  const jsonStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const rawBuf = Buffer.from(jsonStr, 'utf8');
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
  if (!acceptsGzip || rawBuf.length < 2048) {
    res.setHeader('Content-Length', rawBuf.length);
    res.end(rawBuf);
    return;
  }
  void gzipAsync(rawBuf, { level: 4 })
    .then((gz) => {
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', gz.length);
      res.end(gz);
    })
    .catch(() => {
      res.setHeader('Content-Length', rawBuf.length);
      res.end(rawBuf);
    });
}
const audioDownloads = new Map<string, Promise<string>>();
const transcriptJobs = new Map<string, Promise<{ ok: boolean; durationSec: number; segments: Array<{ startSec: number; endSec: number; en: string; episode?: string }> }>>();
const videoExtractJobs = new Map<string, Promise<{ ok: boolean; durationSec: number; rawText: string; segments: Array<{ startSec: number; endSec: number; text: string }> }>>();
const videoDownloadJobs = new Map<string, Promise<string>>();
const videoDownloadErrors = new Map<string, string>();
const videoBatchJobs = new Map<
  string,
  { running: boolean; total: number; cachedCount: number; currentPage: number | null; error: string | null }
>();

async function dirStats(dirPath: string): Promise<{ count: number; totalBytes: number }> {
  try {
    const entries = await fsp.readdir(dirPath, { withFileTypes: true });
    let count = 0;
    let totalBytes = 0;
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      const st = await fsp.stat(path.join(dirPath, ent.name));
      count++;
      totalBytes += st.size;
    }
    return { count, totalBytes };
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

function startVideoMp4Download(cleanBv: string, pNum: number): Promise<string> {
  const mp4Dir = path.resolve(process.cwd(), '.cache/video-mp4');
  const jobKey = `${cleanBv}_p${pNum}`;
  const mp4Out = path.join(mp4Dir, `${jobKey}.mp4`);
  if (fs.existsSync(mp4Out)) return Promise.resolve(mp4Out);

  const existing = videoDownloadJobs.get(jobKey);
  if (existing) return existing;

  videoDownloadErrors.delete(jobKey);
  const job = (async () => {
    await fsp.mkdir(mp4Dir, { recursive: true });
    const tmpOut = path.join(mp4Dir, `${jobKey}.part.mp4`);
    if (fs.existsSync(tmpOut)) {
      await fsp.unlink(tmpOut).catch(() => {});
    }
    const envWithTools = {
      ...process.env,
      PATH: `G:\\anaconda\\Scripts;G:\\anaconda\\Library\\bin;${process.env.PATH || ''}`,
    };
    const ytDlpBin = fs.existsSync('G:\\anaconda\\Scripts\\yt-dlp.exe')
      ? 'G:\\anaconda\\Scripts\\yt-dlp.exe'
      : 'yt-dlp';
    await execFileAsync(
      ytDlpBin,
      [
        '-f',
        'bv*[vcodec^=avc1][height<=1080]+ba[acodec^=mp4a]/bv*[height<=1080]+ba/b',
        '--merge-output-format',
        'mp4',
        '--no-playlist',
        '-o',
        tmpOut,
        `https://www.bilibili.com/video/${cleanBv}?p=${pNum}`,
      ],
      { env: envWithTools, timeout: 600000, windowsHide: true }
    );
    await fsp.rename(tmpOut, mp4Out);
    return mp4Out;
  })()
    .catch((err) => {
      videoDownloadErrors.set(jobKey, err instanceof Error ? err.message : '高清视频缓存失败');
      throw err;
    })
    .finally(() => {
      videoDownloadJobs.delete(jobKey);
    });

  videoDownloadJobs.set(jobKey, job);
  return job;
}

function resolveVoice(accent: string, requestedVoice?: string | null): string {
  if (requestedVoice && ALLOWED_VOICES.has(requestedVoice)) {
    return requestedVoice;
  }
  return accent === 'uk' ? 'en-GB-SoniaNeural' : 'en-US-AriaNeural';
}

function formatSsmlRate(rawRate?: string | null): string {
  const num = Number(rawRate);
  if (!Number.isFinite(num)) return '+0%';
  const clamped = Math.min(1.5, Math.max(0.6, num));
  const pct = Math.round((clamped - 1) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

function touchTtsCache(key: string, buf: Buffer): void {
  if (ttsMemoryCache.has(key)) ttsMemoryCache.delete(key);
  ttsMemoryCache.set(key, buf);
  if (ttsMemoryCache.size > MAX_TTS_CACHE) {
    const oldest = ttsMemoryCache.keys().next().value;
    if (oldest) ttsMemoryCache.delete(oldest);
  }
}

async function synthesizeEdgeTts(text: string, voice: string, rate: string): Promise<Buffer> {
  const cacheKey = `${voice}::${rate}::${text}`;
  const cached = ttsMemoryCache.get(cacheKey);
  if (cached) {
    touchTtsCache(cacheKey, cached);
    return cached;
  }

  const inflight = ttsInflight.get(cacheKey);
  if (inflight) return inflight;

  const task = (async () => {
    const tts = new MsEdgeTTS({
      connectionTimeoutMs: 7000,
      synthesisTimeoutMs: 12000,
    });
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate });
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const buf = Buffer.concat(chunks);
      if (buf.length < 128) {
        throw new Error('Empty TTS audio response');
      }
      touchTtsCache(cacheKey, buf);
      return buf;
    } finally {
      try {
        tts.close();
      } catch {
        // ignore close errors
      }
    }
  })();

  ttsInflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    ttsInflight.delete(cacheKey);
  }
}

function sendBufferWithRange(
  req: IncomingMessage,
  res: ServerResponse,
  buf: Buffer,
  contentType: string,
  cacheControl: string
): void {
  const total = buf.length;
  const range = req.headers.range;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', end - start + 1);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(buf.subarray(start, end + 1));
        return;
      }
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Length', total);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(buf);
}

function sendFileWithRange(
  req: IncomingMessage,
  res: ServerResponse,
  filePath: string,
  size: number,
  contentType: string
): void {
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=604800');

  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < size) {
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
        res.setHeader('Content-Length', end - start + 1);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        const stream = fs.createReadStream(filePath, { start, end });
        stream.on('error', () => {
          if (!res.headersSent) res.statusCode = 500;
          res.end();
        });
        res.on('close', () => {
          if (!stream.destroyed) stream.destroy();
        });
        stream.pipe(res);
        return;
      }
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Length', size);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
  stream.pipe(res);
}

function isAllowedExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return null;
    if (!ALLOWED_AUDIO_HOSTS.has(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

async function enforceAudioCacheLru(cacheDir: string): Promise<void> {
  try {
    const names = await fsp.readdir(cacheDir);
    const items = await Promise.all(
      names
        .filter((n) => n.endsWith('.mp3'))
        .map(async (name) => {
          const full = path.join(cacheDir, name);
          const st = await fsp.stat(full);
          return { full, size: st.size, mtimeMs: st.mtimeMs };
        })
    );
    let total = items.reduce((acc, x) => acc + x.size, 0);
    if (total <= MAX_AUDIO_CACHE_BYTES) return;
    items.sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const it of items) {
      if (total <= MAX_AUDIO_CACHE_BYTES) break;
      await fsp.rm(it.full, { force: true }).catch(() => {});
      total -= it.size;
    }
  } catch {
    // ignore cleanup errors
  }
}

async function getAudioCacheStats(cacheDir: string): Promise<{ count: number; totalBytes: number }> {
  try {
    const names = await fsp.readdir(cacheDir);
    const mp3s = names.filter((n) => n.endsWith('.mp3'));
    let totalBytes = 0;
    for (const n of mp3s) {
      const st = await fsp.stat(path.join(cacheDir, n)).catch(() => null);
      if (st) totalBytes += st.size;
    }
    return { count: mp3s.length, totalBytes };
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

async function ensureCachedRemoteAudio(
  cacheDir: string,
  primaryUrl: string,
  fallbackUrl: string | null
): Promise<string> {
  const hash = crypto.createHash('sha256').update(primaryUrl).digest('hex').slice(0, 24);
  const destPath = path.join(cacheDir, `${hash}.mp3`);

  try {
    const st = await fsp.stat(destPath);
    if (st.size > 16 * 1024) {
      await fsp.utimes(destPath, new Date(), new Date()).catch(() => {});
      return destPath;
    }
  } catch {
    // cache miss
  }

  const inflight = audioDownloads.get(hash);
  if (inflight) return inflight;

  const task = (async () => {
    await fsp.mkdir(cacheDir, { recursive: true });
    const candidates = [primaryUrl, ...(fallbackUrl ? [fallbackUrl] : [])];
    let lastErr: Error | null = null;

    for (const target of candidates) {
      const tmpPath = `${destPath}.${Date.now()}.tmp.mp3`;
      try {
        if (target.endsWith('.m3u8')) {
          await execFileAsync(
            'ffmpeg',
            ['-y', '-i', target, '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', tmpPath],
            { timeout: 120000 }
          );
          const st = await fsp.stat(tmpPath);
          if (st.size < 16 * 1024) throw new Error('ffmpeg output too small');
          await fsp.rename(tmpPath, destPath);
          void enforceAudioCacheLru(cacheDir);
          return destPath;
        }

        const resp = await fetch(target, {
          headers: { 'User-Agent': 'EngPrepPro-LocalAudioProxy/1.0' },
          signal: AbortSignal.timeout(90000),
        });
        if (!resp.ok || !resp.body) {
          throw new Error(`HTTP ${resp.status} for ${target}`);
        }
        const ab = await resp.arrayBuffer();
        const buf = Buffer.from(ab);
        if (buf.length < 16 * 1024) {
          throw new Error(`Audio payload too small (${buf.length} bytes)`);
        }
        await fsp.writeFile(tmpPath, buf);
        await fsp.rename(tmpPath, destPath);
        void enforceAudioCacheLru(cacheDir);
        return destPath;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        await fsp.rm(tmpPath, { force: true }).catch(() => {});
      }
    }

    throw lastErr || new Error('Failed to fetch CET-6 audio');
  })();

  audioDownloads.set(hash, task);
  try {
    return await task;
  } finally {
    audioDownloads.delete(hash);
  }
}

async function readRequestBody(req: IncomingMessage, maxBytes = 32 * 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += b.length;
    if (total > maxBytes) {
      throw new Error('Request payload too large');
    }
    chunks.push(b);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function requestKbJson(
  method: 'GET' | 'POST',
  apiPath: string,
  body?: string,
  timeoutMs = 2500
): Promise<{ status: number; raw: string }> {
  const port = Number(process.env.KB_PORT || 8899);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: apiPath,
        method,
        timeout: timeoutMs,
        headers: body !== undefined
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body, 'utf8') }
          : undefined,
      },
      (resp) => {
        const chunks: Buffer[] = [];
        resp.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        resp.on('end', () => resolve({ status: resp.statusCode || 200, raw: Buffer.concat(chunks).toString('utf8') }));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Knowledge base timeout'));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function attachMediaMiddlewares(
  middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void },
  cacheDir: string
): void {
  const backupDir = path.resolve(process.cwd(), '.backups');
  // Pre-warm vault index in background so the first click on Math/816/Vault is instant
  void getVaultIndex().catch(() => {});

  middlewares.use((req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/')) {
      next();
      return;
    }

    const parsed = new URL(rawUrl, 'http://localhost');

    if (parsed.pathname === '/api/health') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          ok: true,
          tts: 'msedge-neural',
          audioProxy: true,
          sync: true,
          vaultScannedAt: getCachedVaultScannedAt(),
        })
      );
      return;
    }

    // #81 Local Auto-Backup Snapshot Storage (.backups/)
    if (parsed.pathname === '/api/backup') {
      if (req.method === 'POST') {
        void readRequestBody(req)
          .then(async (body) => {
            JSON.parse(body); // validate JSON
            await fsp.mkdir(backupDir, { recursive: true });
            const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `EngPrep_Backup_${stamp}.json`;
            await fsp.writeFile(path.join(backupDir, filename), body, 'utf8');
            await fsp.writeFile(path.join(backupDir, 'latest.json'), body, 'utf8');

            // Rotate keep latest 10 timestamped files
            const entries = (await fsp.readdir(backupDir)).filter((n) => n.startsWith('EngPrep_Backup_') && n.endsWith('.json')).sort();
            while (entries.length > 10) {
              const oldest = entries.shift();
              if (oldest) await fsp.rm(path.join(backupDir, oldest), { force: true });
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, filename, savedAt: new Date().toISOString() }));
          })
          .catch((err) => {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Backup save failed' }));
          });
        return;
      }

      if (req.method === 'GET') {
        void (async () => {
          await fsp.mkdir(backupDir, { recursive: true });
          const reqFile = parsed.searchParams.get('file');
          if (reqFile === 'latest') {
            const latestPath = path.join(backupDir, 'latest.json');
            if (!fs.existsSync(latestPath)) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'No backup found yet' }));
              return;
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(await fsp.readFile(latestPath, 'utf8'));
            return;
          }
          const files = (await fsp.readdir(backupDir))
            .filter((n) => n.endsWith('.json') && n !== 'sync-state.json')
            .sort()
            .reverse();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, files }));
        })().catch(() => {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Backup list error' }));
        });
        return;
      }
    }

    // #82 PC <-> iPad Tailscale Sync Endpoint
    // iPad 端在联网时自动推送全量快照到这里；电脑侧保留 latest 一份 + 40 份时间戳归档，
    // 于是「电脑开机→iPad 推过来→磁盘上留下可回溯的历史」这条链路不需要任何公网服务。
    if (parsed.pathname === '/api/sync') {
      const syncPath = path.join(backupDir, 'sync-state.json');
      const archiveDir = path.join(backupDir, 'sync');
      const MAX_ARCHIVES = 40;
      const COUNT_KEYS = [
        'customPapers',
        'attempts',
        'inkStrokes',
        'ankiQueue',
        'wordNotes',
        'sentenceMastery',
        'intensiveCache',
        'sentenceXrayCache',
        'synonymCache',
        'structureCache',
      ];

      const readCounts = (raw: unknown): Record<string, number> => {
        const counts: Record<string, number> = {};
        const data = (raw as { data?: Record<string, unknown> } | null)?.data;
        if (!data) return counts;
        for (const key of COUNT_KEYS) {
          const value = data[key];
          if (Array.isArray(value)) counts[key] = value.length;
        }
        return counts;
      };

      if (req.method === 'GET') {
        void (async () => {
          if (!fs.existsSync(syncPath)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ empty: true }));
            return;
          }

          // 轻量摘要：iPad 每次打开只取这个，避免把几 MB 的全量快照拉进内存
          if (parsed.searchParams.get('meta') === '1') {
            const stat = await fsp.stat(syncPath);
            let counts: Record<string, number> = {};
            try {
              counts = readCounts(JSON.parse(await fsp.readFile(syncPath, 'utf8')));
            } catch {
              counts = {};
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                syncedAt: stat.mtime.toISOString(),
                bytes: stat.size,
                counts,
              })
            );
            return;
          }

          sendJsonCompressed(req, res, await fsp.readFile(syncPath, 'utf8'));
        })();
        return;
      }
      if (req.method === 'POST') {
        void readRequestBody(req, 64 * 1024 * 1024)
          .then(async (body) => {
            const parsedBody = JSON.parse(body); // validate before touching disk
            await fsp.mkdir(backupDir, { recursive: true });

            // 先写临时文件再原子改名：并发推送时读者永远不会看到半截 JSON
            const tmpPath = `${syncPath}.${Date.now()}.tmp`;
            await fsp.writeFile(tmpPath, body, 'utf8');
            await fsp.rename(tmpPath, syncPath);

            const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const archiveName = `sync_${stamp}.json`;
            await fsp.mkdir(archiveDir, { recursive: true });
            await fsp.writeFile(path.join(archiveDir, archiveName), body, 'utf8');
            const archives = (await fsp.readdir(archiveDir))
              .filter((n) => n.startsWith('sync_') && n.endsWith('.json'))
              .sort();
            while (archives.length > MAX_ARCHIVES) {
              const oldest = archives.shift();
              if (oldest) await fsp.rm(path.join(archiveDir, oldest), { force: true });
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                syncedAt: new Date().toISOString(),
                bytes: Buffer.byteLength(body, 'utf8'),
                archive: archiveName,
                counts: readCounts(parsedBody),
              })
            );
          })
          .catch((err) => {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Sync failed' }));
          });
        return;
      }
    }

    // #48 Time Machine: list historical sync & backup archives with table counts + download single archive
    if (parsed.pathname === '/api/sync/archives' && req.method === 'GET') {
      const archiveDir = path.join(backupDir, 'sync');
      const ARCHIVE_COUNT_KEYS = ['customPapers', 'attempts', 'inkStrokes', 'ankiQueue', 'wordNotes'];
      void (async () => {
        const items: Array<{
          name: string;
          source: 'sync' | 'backup';
          mtime: string;
          bytes: number;
          counts: Record<string, number>;
        }> = [];

        const scanDir = async (dir: string, source: 'sync' | 'backup', prefix: string, limit: number) => {
          if (!fs.existsSync(dir)) return;
          const files = (await fsp.readdir(dir))
            .filter((n) => n.startsWith(prefix) && n.endsWith('.json'))
            .sort()
            .reverse()
            .slice(0, limit);
          for (const name of files) {
            const fullPath = path.join(dir, name);
            try {
              const st = await fsp.stat(fullPath);
              let counts: Record<string, number> = {};
              try {
                const parsedJson = JSON.parse(await fsp.readFile(fullPath, 'utf8')) as {
                  data?: Record<string, unknown>;
                };
                const data = parsedJson?.data || {};
                for (const key of ARCHIVE_COUNT_KEYS) {
                  if (Array.isArray(data[key])) counts[key] = (data[key] as unknown[]).length;
                }
              } catch {
                counts = {};
              }
              items.push({
                name,
                source,
                mtime: st.mtime.toISOString(),
                bytes: st.size,
                counts,
              });
            } catch {
              /* ignore unreadable archive */
            }
          }
        };

        await scanDir(archiveDir, 'sync', 'sync_', 12);
        await scanDir(backupDir, 'backup', 'EngPrep_Backup_', 8);
        items.sort((a, b) => b.mtime.localeCompare(a.mtime));

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: true, archives: items.slice(0, 15) }));
      })().catch((err) => {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '读取时光机列表失败' }));
      });
      return;
    }

    if (parsed.pathname === '/api/sync/archive' && req.method === 'GET') {
      const source = parsed.searchParams.get('source') === 'backup' ? 'backup' : 'sync';
      const rawName = (parsed.searchParams.get('name') || '').trim();
      if (!/^[A-Za-z0-9_.-]+\.json$/.test(rawName)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: '无效的归档文件名' }));
        return;
      }
      const targetDir = source === 'backup' ? backupDir : path.join(backupDir, 'sync');
      const targetPath = path.join(targetDir, rawName);
      if (!fs.existsSync(targetPath)) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: '归档文件不存在' }));
        return;
      }
      void fsp
        .readFile(targetPath, 'utf8')
        .then((content) => {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(content);
        })
        .catch(() => {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: '读取归档失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/cache-stats') {
      if (req.method === 'DELETE') {
        void fsp
          .rm(cacheDir, { recursive: true, force: true })
          .then(() => {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ cleared: true, count: 0, totalBytes: 0 }));
          });
        return;
      }
      void getAudioCacheStats(cacheDir).then((stats) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(stats));
      });
      return;
    }

    if (parsed.pathname === '/api/tts') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405;
        res.end('Method Not Allowed');
        return;
      }
      const text = (parsed.searchParams.get('text') || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length > 1500) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Invalid TTS text length' }));
        return;
      }

      const accent = parsed.searchParams.get('accent') === 'uk' ? 'uk' : 'us';
      const voice = resolveVoice(accent, parsed.searchParams.get('voice'));
      const rate = formatSsmlRate(parsed.searchParams.get('rate'));

      void synthesizeEdgeTts(text, voice, rate)
        .then((buf) => {
          sendBufferWithRange(req, res, buf, 'audio/mpeg', 'public, max-age=86400');
        })
        .catch((err) => {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'TTS synthesis failed',
            })
          );
        });
      return;
    }

    if (parsed.pathname === '/api/cet6-audio') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405;
        res.end('Method Not Allowed');
        return;
      }
      const primaryUrl = isAllowedExternalUrl(parsed.searchParams.get('url'));
      const fallbackUrl = isAllowedExternalUrl(parsed.searchParams.get('fallback'));
      if (!primaryUrl) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Invalid or disallowed audio URL' }));
        return;
      }

      void ensureCachedRemoteAudio(cacheDir, primaryUrl, fallbackUrl)
        .then(async (filePath) => {
          const st = await fsp.stat(filePath);
          sendFileWithRange(req, res, filePath, st.size, 'audio/mpeg');
        })
        .catch((err) => {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'CET-6 audio proxy failed',
            })
          );
        });
      return;
    }

    // Full verbatim Whisper GPU/CPU audio transcription endpoint (cached under .cache/cet6-transcripts/)
    if (parsed.pathname === '/api/cet6-transcribe') {
      if (req.method !== 'GET' && req.method !== 'POST') {
        res.statusCode = 405;
        res.end('Method Not Allowed');
        return;
      }
      const rawSecId = (parsed.searchParams.get('sectionId') || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const primaryUrl = isAllowedExternalUrl(parsed.searchParams.get('url'));
      const fallbackUrl = isAllowedExternalUrl(parsed.searchParams.get('fallback'));
      if (!rawSecId) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Missing valid sectionId' }));
        return;
      }

      const transcriptDir = path.resolve(process.cwd(), '.cache/cet6-transcripts');
      const cachedJsonPath = path.join(transcriptDir, `${rawSecId}.json`);
      const staticJsonPath = path.resolve(process.cwd(), 'public/transcripts', `${rawSecId}.json`);

      void (async () => {
        for (const p of [staticJsonPath, cachedJsonPath]) {
          if (fs.existsSync(p)) {
            const raw = await fsp.readFile(p, 'utf8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(raw);
            return;
          }
        }
        if (!primaryUrl) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Missing audio URL for uncached transcript' }));
          return;
        }

        let job = transcriptJobs.get(rawSecId);
        if (!job) {
          job = (async () => {
            await fsp.mkdir(transcriptDir, { recursive: true });
            const mp3Path = await ensureCachedRemoteAudio(cacheDir, primaryUrl, fallbackUrl);
            const venvPy = path.resolve(process.cwd(), '.venv/Scripts/python.exe');
            const pyBin = fs.existsSync(venvPy) ? venvPy : 'python';
            const scriptPath = path.resolve(process.cwd(), 'scripts/transcribe-listening.py');
            await execFileAsync(
              pyBin,
              [scriptPath, '--audio', mp3Path, '--out', cachedJsonPath],
              {
                timeout: 240000,
                env: { ...process.env, HF_HUB_DISABLE_SYMLINKS_WARNING: '1', KMP_DUPLICATE_LIB_OK: 'TRUE' },
              }
            );
            const parsedOut = JSON.parse(await fsp.readFile(cachedJsonPath, 'utf8'));
            return { ok: true, durationSec: parsedOut.durationSec || 0, segments: parsedOut.segments || [] };
          })().finally(() => {
            transcriptJobs.delete(rawSecId);
          });
          transcriptJobs.set(rawSecId, job);
        }

        const result = await job;
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result));
      })().catch((err) => {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Audio transcription failed' }));
      });
      return;
    }

    // 知识库 ⇄ 短短英语 同源桥接代理（转发本机 127.0.0.1:8899，iPad Tailscale 下零跨域）
    if (parsed.pathname === '/api/kb/health') {
      void requestKbJson('GET', '/api/sync/ops?summary=1', undefined, 1500)
        .then((r) => {
          let env: { tsHttpsUrl?: string; tsIpUrl?: string } = {};
          try {
            const j = JSON.parse(r.raw) as { env?: { tsHttpsUrl?: string; tsIpUrl?: string } };
            env = j.env || {};
          } catch {
            env = {};
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ online: r.status === 200, tsHttpsUrl: env.tsHttpsUrl || '', tsIpUrl: env.tsIpUrl || '' }));
        })
        .catch(() => {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ online: false }));
        });
      return;
    }

    if (parsed.pathname === '/api/kb/search') {
      const q = parsed.searchParams.get('q') || '';
      void requestKbJson('GET', `/api/search?q=${encodeURIComponent(q)}&mode=full`, undefined, 3000)
        .then((r) => {
          let hits: Array<{ r: string; t?: string; d?: string; snip?: string }> = [];
          try {
            const j = JSON.parse(r.raw) as {
              res?: Array<{ r: string; t?: string; d?: string; snip?: string }>;
              hits?: Array<{ r: string; t?: string; d?: string; snip?: string }>;
            };
            const arr = Array.isArray(j.res) ? j.res : Array.isArray(j.hits) ? j.hits : [];
            hits = arr.slice(0, 40);
          } catch {
            hits = [];
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ online: r.status === 200, hits }));
        })
        .catch(() => {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ online: false, hits: [] }));
        });
      return;
    }

    if (parsed.pathname === '/api/kb/capture' && req.method === 'POST') {
      void readRequestBody(req, 512 * 1024)
        .then((body) => requestKbJson('POST', '/api/capture/add', body, 4000))
        .then((r) => {
          res.statusCode = r.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(r.raw);
        })
        .catch((err) => {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '知识库未连接' }));
        });
      return;
    }

    if (parsed.pathname === '/api/kb/sync_vault' && req.method === 'POST') {
      void requestKbJson('POST', '/api/english/sync_vault', '{}', 8000)
        .then((r) => {
          res.statusCode = r.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(r.raw);
        })
        .catch((err) => {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '知识库未连接' }));
        });
      return;
    }

    // Bilibili video / anthology metadata importer
    if (parsed.pathname === '/api/video/import' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024)
        .then(async (body) => {
          const { urlOrBvid } = JSON.parse(body) as { urlOrBvid?: string };
          const match = String(urlOrBvid || '').match(/BV[0-9A-Za-z]+/);
          if (!match) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '未识别到有效的 B 站 BV 号' }));
            return;
          }
          const bvid = match[0];
          const apiRes = await fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
              Referer: 'https://www.bilibili.com/',
            },
          });
          if (!apiRes.ok) throw new Error(`Bilibili API HTTP ${apiRes.status}`);
          const json = (await apiRes.json()) as {
            code: number;
            message?: string;
            data?: {
              bvid: string;
              title: string;
              pic?: string;
              owner?: { name?: string };
              pages?: Array<{ page: number; part: string; duration: number }>;
            };
          };
          if (json.code !== 0 || !json.data) {
            throw new Error(json.message || `Bilibili API code=${json.code}`);
          }
          const d = json.data;
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: true,
              bvid: d.bvid,
              title: d.title,
              author: d.owner?.name || '',
              cover: d.pic || '',
              episodes: (d.pages || []).map((p) => ({
                page: p.page,
                title: p.part || `P${p.page}`,
                durationSec: p.duration || 0,
              })),
            })
          );
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '导入失败' }));
        });
      return;
    }

    // Bilibili episode audio download (yt-dlp) + Whisper transcription (/api/video/extract)
    if (parsed.pathname === '/api/video/extract' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024)
        .then(async (body) => {
          const { bvid, page = 1 } = JSON.parse(body) as { bvid?: string; page?: number };
          const cleanBv = String(bvid || '').match(/BV[0-9A-Za-z]+/)?.[0];
          const pNum = Math.max(1, Number(page) || 1);
          if (!cleanBv) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '无效的 BV 号' }));
            return;
          }

          const transcriptDir = path.resolve(process.cwd(), '.cache/video-transcripts');
          const audioDir = path.resolve(process.cwd(), '.cache/video-audio');
          await fsp.mkdir(transcriptDir, { recursive: true });
          await fsp.mkdir(audioDir, { recursive: true });

          const jobKey = `${cleanBv}_p${pNum}`;
          const outJson = path.join(transcriptDir, `${jobKey}.json`);
          if (fs.existsSync(outJson)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(await fsp.readFile(outJson, 'utf8'));
            return;
          }

          let job = videoExtractJobs.get(jobKey);
          if (!job) {
            job = (async () => {
              const envWithTools = {
                ...process.env,
                PATH: `G:\\anaconda\\Scripts;G:\\anaconda\\Library\\bin;${process.env.PATH || ''}`,
              };
              const audioOut = path.join(audioDir, `${jobKey}.mp3`);
              if (!fs.existsSync(audioOut)) {
                const ytDlpBin = fs.existsSync('G:\\anaconda\\Scripts\\yt-dlp.exe')
                  ? 'G:\\anaconda\\Scripts\\yt-dlp.exe'
                  : 'yt-dlp';
                await execFileAsync(
                  ytDlpBin,
                  [
                    '-f',
                    'ba/b',
                    '-x',
                    '--audio-format',
                    'mp3',
                    '--audio-quality',
                    '5',
                    '--no-playlist',
                    '-o',
                    audioOut,
                    `https://www.bilibili.com/video/${cleanBv}?p=${pNum}`,
                  ],
                  { env: envWithTools, timeout: 180000, windowsHide: true }
                );
              }
              const venvPy = path.resolve(process.cwd(), '.venv/Scripts/python.exe');
              const pyBin = fs.existsSync(venvPy) ? venvPy : 'python';
              const scriptPath = path.resolve(process.cwd(), 'scripts/transcribe-video.py');
              await execFileAsync(pyBin, [scriptPath, '--audio', audioOut, '--out', outJson], {
                env: envWithTools,
                timeout: 300000,
                windowsHide: true,
              });
              return JSON.parse(await fsp.readFile(outJson, 'utf8'));
            })();
            videoExtractJobs.set(jobKey, job);
          }

          try {
            const payload = await job;
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(payload));
          } finally {
            videoExtractJobs.delete(jobKey);
          }
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : '视频转写提取失败',
            })
          );
        });
      return;
    }

    // Bilibili built-in 1080p MP4 status, background download, and HTTP Range streaming
    if (parsed.pathname === '/api/video/status' && req.method === 'GET') {
      const cleanBv = String(parsed.searchParams.get('bvid') || '').match(/BV[0-9A-Za-z]+/)?.[0];
      const pNum = Math.max(1, Number(parsed.searchParams.get('page')) || 1);
      if (!cleanBv) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: '无效的 BV 号' }));
        return;
      }
      const jobKey = `${cleanBv}_p${pNum}`;
      const mp4Out = path.resolve(process.cwd(), '.cache/video-mp4', `${jobKey}.mp4`);
      const ready = fs.existsSync(mp4Out);
      const sizeBytes = ready ? fs.statSync(mp4Out).size : 0;
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          ok: true,
          ready,
          downloading: videoDownloadJobs.has(jobKey),
          error: videoDownloadErrors.get(jobKey) || null,
          sizeBytes,
          streamUrl: `./api/video/stream?bvid=${cleanBv}&page=${pNum}`,
        })
      );
      return;
    }

    if (parsed.pathname === '/api/video/download' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024)
        .then((body) => {
          const { bvid, page = 1 } = JSON.parse(body) as { bvid?: string; page?: number };
          const cleanBv = String(bvid || '').match(/BV[0-9A-Za-z]+/)?.[0];
          const pNum = Math.max(1, Number(page) || 1);
          if (!cleanBv) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '无效的 BV 号' }));
            return;
          }
          const jobKey = `${cleanBv}_p${pNum}`;
          const mp4Out = path.resolve(process.cwd(), '.cache/video-mp4', `${jobKey}.mp4`);
          const ready = fs.existsSync(mp4Out);
          if (!ready) {
            void startVideoMp4Download(cleanBv, pNum).catch(() => {});
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: true,
              ready,
              downloading: !ready,
              streamUrl: `./api/video/stream?bvid=${cleanBv}&page=${pNum}`,
            })
          );
        })
        .catch((err) => {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '请求解析失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/video/stream' && (req.method === 'GET' || req.method === 'HEAD')) {
      const cleanBv = String(parsed.searchParams.get('bvid') || '').match(/BV[0-9A-Za-z]+/)?.[0];
      const pNum = Math.max(1, Number(parsed.searchParams.get('page')) || 1);
      if (!cleanBv) {
        res.statusCode = 400;
        res.end('Invalid BV');
        return;
      }
      const mp4Out = path.resolve(process.cwd(), '.cache/video-mp4', `${cleanBv}_p${pNum}.mp4`);
      if (!fs.existsSync(mp4Out)) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, ready: false, error: '高清视频尚未缓存' }));
        return;
      }
      const stat = fs.statSync(mp4Out);
      const total = stat.size;
      const rangeHeader = req.headers.range;
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=604800');

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        let start = 0;
        let end = total - 1;
        if (match) {
          if (match[1] === '' && match[2] !== '') {
            const suffix = Number.parseInt(match[2], 10);
            start = Math.max(0, total - suffix);
          } else {
            start = match[1] ? Number.parseInt(match[1], 10) : 0;
            end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
          }
        }
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || end < start) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${total}`);
          res.end();
          return;
        }
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        const stream = fs.createReadStream(mp4Out, { start, end });
        res.on('close', () => stream.destroy());
        stream.on('error', () => {
          if (!res.writableEnded) res.end();
        });
        stream.pipe(res);
        return;
      }

      res.statusCode = 200;
      res.setHeader('Content-Length', String(total));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = fs.createReadStream(mp4Out);
      res.on('close', () => stream.destroy());
      stream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      stream.pipe(res);
      return;
    }

    if (parsed.pathname === '/api/video/transcript' && req.method === 'GET') {
      const cleanBv = String(parsed.searchParams.get('bvid') || '').match(/BV[0-9A-Za-z]+/)?.[0];
      const pNum = Math.max(1, Number(parsed.searchParams.get('page')) || 1);
      if (!cleanBv) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: '无效的 BV 号' }));
        return;
      }
      const outJson = path.resolve(process.cwd(), '.cache/video-transcripts', `${cleanBv}_p${pNum}.json`);
      if (!fs.existsSync(outJson)) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, segments: [] }));
        return;
      }
      void fsp.readFile(outJson, 'utf8').then((raw) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(raw);
      });
      return;
    }

    if (parsed.pathname === '/api/video/batch-status' && req.method === 'GET') {
      const cleanBv = String(parsed.searchParams.get('bvid') || '').match(/BV[0-9A-Za-z]+/)?.[0];
      const total = Math.max(1, Number(parsed.searchParams.get('total')) || 1);
      if (!cleanBv) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: '无效的 BV 号' }));
        return;
      }
      const mp4Dir = path.resolve(process.cwd(), '.cache/video-mp4');
      let cachedCount = 0;
      for (let p = 1; p <= total; p++) {
        if (fs.existsSync(path.join(mp4Dir, `${cleanBv}_p${p}.mp4`))) cachedCount++;
      }
      const st = videoBatchJobs.get(cleanBv);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          ok: true,
          running: Boolean(st?.running),
          total,
          cachedCount,
          currentPage: st?.currentPage ?? null,
          error: st?.error ?? null,
        })
      );
      return;
    }

    if (parsed.pathname === '/api/video/batch-cache' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024)
        .then((body) => {
          const { bvid, pages } = JSON.parse(body) as { bvid?: string; pages?: number[] };
          const cleanBv = String(bvid || '').match(/BV[0-9A-Za-z]+/)?.[0];
          const pageList = Array.isArray(pages) && pages.length > 0 ? pages.map((n) => Math.max(1, Number(n) || 1)) : [1];
          if (!cleanBv) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '无效的 BV 号' }));
            return;
          }
          const cur = videoBatchJobs.get(cleanBv);
          if (!cur?.running) {
            const state = {
              running: true,
              total: pageList.length,
              cachedCount: 0,
              currentPage: null as number | null,
              error: null as string | null,
            };
            videoBatchJobs.set(cleanBv, state);
            void (async () => {
              const mp4Dir = path.resolve(process.cwd(), '.cache/video-mp4');
              for (const p of pageList) {
                state.currentPage = p;
                const target = path.join(mp4Dir, `${cleanBv}_p${p}.mp4`);
                if (!fs.existsSync(target)) {
                  try {
                    await startVideoMp4Download(cleanBv, p);
                  } catch (err) {
                    state.error = err instanceof Error ? err.message : `P${p} 下载失败`;
                  }
                }
                if (fs.existsSync(target)) state.cachedCount++;
              }
              state.running = false;
              state.currentPage = null;
            })();
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: true, started: true }));
        })
        .catch((err) => {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '请求失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/cache/stats' && req.method === 'GET') {
      const root = process.cwd();
      void Promise.all([
        dirStats(path.resolve(root, '.cache/video-mp4')),
        dirStats(path.resolve(root, '.cache/video-audio')),
        dirStats(path.resolve(root, '.cache/video-transcripts')),
        dirStats(path.resolve(root, '.cache/cet6-audio')),
        dirStats(path.resolve(root, '.backups/archives')),
      ]).then(([videoMp4, videoAudio, videoTranscripts, cet6Audio, backups]) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            ok: true,
            buckets: {
              videoMp4: { label: '1080P 高清视频缓存', ...videoMp4 },
              videoAudio: { label: '视频提取音频缓存', ...videoAudio },
              videoTranscripts: { label: 'Whisper 转录时间轴缓存', ...videoTranscripts },
              cet6Audio: { label: '六级听力音频缓存', ...cet6Audio },
              backups: { label: '自动备份历史归档', ...backups },
            },
          })
        );
      });
      return;
    }

    if (parsed.pathname === '/api/cache/clear' && req.method === 'POST') {
      void readRequestBody(req, 16 * 1024)
        .then(async (body) => {
          const { bucket } = JSON.parse(body) as { bucket?: string };
          const root = process.cwd();
          const map: Record<string, string> = {
            videoMp4: path.resolve(root, '.cache/video-mp4'),
            videoAudio: path.resolve(root, '.cache/video-audio'),
            videoTranscripts: path.resolve(root, '.cache/video-transcripts'),
            cet6Audio: path.resolve(root, '.cache/cet6-audio'),
            backups: path.resolve(root, '.backups/archives'),
          };
          const target = bucket ? map[bucket] : undefined;
          if (!target) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '未知缓存目录' }));
            return;
          }
          await fsp.rm(target, { recursive: true, force: true });
          await fsp.mkdir(target, { recursive: true });
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: true, cleared: bucket }));
        })
        .catch((err) => {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '清理失败' }));
        });
      return;
    }

    // =========================================================================
    // Unified Vault Knowledge Base + Math / 816 Question Bank APIs
    // =========================================================================
    if (parsed.pathname === '/api/vault/offline-bundle' && req.method === 'GET') {
      void (async () => {
        const idx = await getVaultIndex();
        if (!cachedOfflineBundle || cachedOfflineBundle.scannedAt !== idx.scannedAt) {
          const payload = await exportVaultOfflineBundle();
          const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
          const gzipBuf = await gzipAsync(jsonBuf);
          cachedOfflineBundle = { scannedAt: payload.scannedAt, jsonBuf, gzipBuf };
        }
        const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Vary', 'Accept-Encoding');
        if (acceptsGzip) {
          res.setHeader('Content-Encoding', 'gzip');
          res.end(cachedOfflineBundle.gzipBuf);
        } else {
          res.end(cachedOfflineBundle.jsonBuf);
        }
      })().catch((err) => {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '导出离线全库包失败' }));
      });
      return;
    }

    if (parsed.pathname === '/api/vault/offline-manifest' && req.method === 'GET') {
      void (async () => {
        const idx = await getVaultIndex();
        if (!cachedOfflineManifest || cachedOfflineManifest.scannedAt !== idx.scannedAt) {
          const payload = await exportVaultOfflineManifest();
          const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
          const gzipBuf = await gzipAsync(jsonBuf);
          cachedOfflineManifest = { scannedAt: payload.scannedAt, jsonBuf, gzipBuf };
        }
        const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Vary', 'Accept-Encoding');
        if (acceptsGzip) {
          res.setHeader('Content-Encoding', 'gzip');
          res.end(cachedOfflineManifest.gzipBuf);
        } else {
          res.end(cachedOfflineManifest.jsonBuf);
        }
      })().catch((err) => {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '读取离线资产清单失败' }));
      });
      return;
    }

    if (parsed.pathname === '/api/vault/tree' && req.method === 'GET') {
      const subject = (parsed.searchParams.get('subject') || 'all') as VaultSubject | 'all';
      const pathPrefix = parsed.searchParams.get('pathPrefix') || undefined;
      void buildNotesTree(subject, pathPrefix)
        .then((tree) => {
          sendJsonCompressed(req, res, { ok: true, tree });
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '目录树加载失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/note' && req.method === 'GET') {
      const notePath = parsed.searchParams.get('path') || undefined;
      const noteLink = parsed.searchParams.get('link') || undefined;
      void readVaultNote({ path: notePath, link: noteLink })
        .then((result) => {
          sendJsonCompressed(req, res, result, result.ok ? 200 : 404);
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '读取笔记失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/note' && req.method === 'POST') {
      void readRequestBody(req, 4 * 1024 * 1024)
        .then(async (body) => {
          const { path: noteRel, content } = JSON.parse(body) as { path?: string; content?: string };
          if (!noteRel || typeof content !== 'string') {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '缺少 path 或 content' }));
            return;
          }
          await atomicWriteVaultFile(noteRel, content);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: true, rel: noteRel, updatedAt: Date.now() }));
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '保存失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/asset' && (req.method === 'GET' || req.method === 'HEAD')) {
      const name = parsed.searchParams.get('name') || '';
      void resolveVaultAsset(name)
        .then((hit) => {
          if (!hit) {
            res.statusCode = 404;
            res.end('Asset not found');
            return;
          }
          const stat = fs.statSync(hit.abs);
          res.statusCode = 200;
          res.setHeader('Content-Type', hit.contentType);
          res.setHeader('Content-Length', String(stat.size));
          res.setHeader('Cache-Control', 'public, max-age=86400');
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          const stream = fs.createReadStream(hit.abs);
          res.on('close', () => stream.destroy());
          stream.on('error', () => {
            if (!res.writableEnded) res.end();
          });
          stream.pipe(res);
        })
        .catch(() => {
          res.statusCode = 500;
          res.end('Asset error');
        });
      return;
    }

    if (parsed.pathname === '/api/vault/search' && req.method === 'GET') {
      const q = parsed.searchParams.get('q') || '';
      const subject = (parsed.searchParams.get('subject') || 'all') as VaultSubject | 'all';
      const limit = Number(parsed.searchParams.get('limit')) || 40;
      void searchVaultNotes(q, subject, limit)
        .then((hits) => {
          sendJsonCompressed(req, res, { ok: true, hits });
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, hits: [], error: err instanceof Error ? err.message : '搜索失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/stats' && req.method === 'GET') {
      const subject = (parsed.searchParams.get('subject') || 'all') as 'math' | 'control' | 'all';
      void computeVaultSubjectStats(subject)
        .then((stats) => {
          sendJsonCompressed(req, res, stats);
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '统计计算失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/backlinks' && req.method === 'GET') {
      const noteRel = parsed.searchParams.get('path') || '';
      if (!noteRel) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: false, error: '缺少 path' }));
        return;
      }
      void getNoteBacklinks(noteRel)
        .then((bl) => {
          sendJsonCompressed(req, res, bl);
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '反向链接加载失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/note/create' && req.method === 'POST') {
      void readRequestBody(req, 4 * 1024 * 1024)
        .then(async (body) => {
          const payload = JSON.parse(body) as {
            subject?: VaultSubject | 'all';
            folder?: string;
            title?: string;
            content?: string;
          };
          if (!payload.title?.trim()) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '请输入笔记标题' }));
            return;
          }
          const created = await createVaultNote({
            subject: payload.subject || 'math',
            folder: payload.folder,
            title: payload.title,
            content: payload.content || '',
          });
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(created));
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '新建笔记失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/create' && req.method === 'POST') {
      void readRequestBody(req, 12 * 1024 * 1024)
        .then(async (body) => {
          const payload = JSON.parse(body) as {
            subject?: 'math' | 'control';
            book?: string;
            chapter?: string;
            qtype?: string;
            stemText?: string;
            answerText?: string;
            linkedConcept?: string;
            imageDataUrl?: string;
          };
          const created = await createVaultQuestionCard({
            subject: payload.subject === 'control' ? 'control' : 'math',
            book: payload.book,
            chapter: payload.chapter,
            qtype: payload.qtype,
            stemText: payload.stemText,
            answerText: payload.answerText,
            linkedConcept: payload.linkedConcept,
            imageDataUrl: payload.imageDataUrl,
          });
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(created));
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '新建题卡失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/ocr-question' && req.method === 'POST') {
      void readRequestBody(req, 12 * 1024 * 1024)
        .then(async (body) => {
          const payload = JSON.parse(body) as { subject?: 'math' | 'control'; imageDataUrl?: string };
          const result = await handleOcrQuestionPhoto({
            subject: payload.subject === 'control' ? 'control' : 'math',
            imageDataUrl: payload.imageDataUrl || '',
          });
          res.statusCode = result.ok ? 200 : 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(result));
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'OCR 识别失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/review-notes' && req.method === 'GET') {
      const subject = (parsed.searchParams.get('subject') || 'all') as VaultSubject | 'all';
      const status = (parsed.searchParams.get('status') || 'queue') as VaultConceptReviewStatus;
      const chapter = parsed.searchParams.get('chapter') || 'all';
      const q = parsed.searchParams.get('q') || '';
      const limit = Number(parsed.searchParams.get('limit')) || 200;
      const offset = Number(parsed.searchParams.get('offset')) || 0;
      void queryVaultReviewNotes({ subject, status, chapter, q, limit, offset })
        .then((data) => {
          sendJsonCompressed(req, res, data);
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '考点复习队列加载失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/questions' && req.method === 'GET') {
      const subject = (parsed.searchParams.get('subject') || 'math') as 'math' | 'control' | 'all';
      const book = parsed.searchParams.get('book') || 'all';
      const chapter = parsed.searchParams.get('chapter') || 'all';
      const qtype = parsed.searchParams.get('qtype') || 'all';
      const status = (parsed.searchParams.get('status') || 'all') as 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
      const mode = (parsed.searchParams.get('mode') || 'practice') as 'practice' | 'review';
      const q = parsed.searchParams.get('q') || '';
      const concept = parsed.searchParams.get('concept') || undefined;
      const excludeRel = parsed.searchParams.get('excludeRel') || undefined;
      const limit = Number(parsed.searchParams.get('limit')) || 120;
      const offset = Number(parsed.searchParams.get('offset')) || 0;
      void queryVaultQuestions({ subject, book, chapter, qtype, status, mode, q, concept, excludeRel, limit, offset })
        .then((data) => {
          sendJsonCompressed(req, res, data);
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '题库加载失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/rate' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024)
        .then(async (body) => {
          const { rel, rating, errorTags } = JSON.parse(body) as {
            rel?: string;
            rating?: string;
            errorTags?: string[];
          };
          if (!rel || !rating) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: '缺少 rel 或 rating' }));
            return;
          }
          const result = await rateVaultQuestion(rel, rating, errorTags);
          res.statusCode = result.ok ? 200 : 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(result));
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '评分写回失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/rescan' && req.method === 'POST') {
      void getVaultIndex(true)
        .then((idx) => {
          const mathCount = idx.questionsList.filter((q) => q.subject === 'math').length;
          const ctrlCount = idx.questionsList.filter((q) => q.subject === 'control').length;
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: true,
              notes: idx.notesByRel.size,
              mathQuestions: mathCount,
              controlQuestions: ctrlCount,
            })
          );
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '重扫失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/ai-explain' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024).then((body) => {
        const { rel, userStuck } = JSON.parse(body) as { rel?: string; userStuck?: string };
        if (!rel) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: '缺少 rel' }));
          return;
        }
        void handleQuestionAiExplain(req, res, { rel, userStuck });
      });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/ai-diagnose' && req.method === 'POST') {
      void readRequestBody(req, 8 * 1024 * 1024).then((body) => {
        const { rel, scratchpadDataUrl, userNote } = JSON.parse(body) as {
          rel?: string;
          scratchpadDataUrl?: string;
          userNote?: string;
        };
        if (!rel || !scratchpadDataUrl) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: '缺少 rel 或 scratchpadDataUrl' }));
          return;
        }
        void handleQuestionAiDiagnoseScratchpad(req, res, { rel, scratchpadDataUrl, userNote });
      });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/ai-variants' && req.method === 'POST') {
      void readRequestBody(req, 64 * 1024).then((body) => {
        const { rel } = JSON.parse(body) as { rel?: string };
        if (!rel) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: '缺少 rel' }));
          return;
        }
        void handleQuestionAiVariants(req, res, { rel });
      });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/ai-save-variants' && req.method === 'POST') {
      void readRequestBody(req, 512 * 1024)
        .then(async (body) => {
          const { rel, markdown } = JSON.parse(body) as { rel?: string; markdown?: string };
          if (!rel || !markdown) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: '缺少 rel 或 markdown' }));
            return;
          }
          await handleSaveQuestionVariants(rel, markdown);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: true }));
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '保存变式失败' }));
        });
      return;
    }

    if (parsed.pathname === '/api/vault/questions/ai-chat' && req.method === 'POST') {
      void readRequestBody(req, 256 * 1024).then((body) => {
        const { rel, question, history } = JSON.parse(body) as {
          rel?: string;
          question?: string;
          history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        };
        if (!rel || !question) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: '缺少 rel 或 question' }));
          return;
        }
        void handleQuestionAiChat(req, res, { rel, question, history });
      });
      return;
    }

    if (parsed.pathname === '/api/vault/note/ai-chat' && req.method === 'POST') {
      void readRequestBody(req, 256 * 1024).then((body) => {
        const { path: noteRel, action, question, history } = JSON.parse(body) as {
          path?: string;
          action?: 'summary' | 'explain' | 'quiz' | 'chat';
          question?: string;
          history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        };
        if (!noteRel) {
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false, error: '缺少 path' }));
          return;
        }
        void handleNoteAiChat(req, res, { path: noteRel, action, question, history });
      });
      return;
    }

    next();
  });
}

const PREVIEW_STATIC_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

const PREVIEW_COMPRESSIBLE_EXT = new Set([
  '.js',
  '.mjs',
  '.css',
  '.html',
  '.json',
  '.webmanifest',
  '.svg',
  '.wasm',
  '.txt',
]);

const MAX_PREVIEW_GZIP_ENTRIES = 120;
const previewGzipCache = new Map<string, { sig: string; gzipBuf: Buffer }>();

function attachPreviewCompressionMiddleware(middlewares: {
  use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}): void {
  const distDir = path.resolve(process.cwd(), 'dist');
  const distPrefix = distDir.endsWith(path.sep) ? distDir : `${distDir}${path.sep}`;

  middlewares.use((req, res, next) => {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      next();
      return;
    }
    const rawUrl = req.url || '/';
    let pathname = '/';
    try {
      pathname = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
    } catch {
      next();
      return;
    }
    if (pathname.startsWith('/api/')) {
      next();
      return;
    }

    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(distDir, rel);
    if (!filePath.startsWith(distPrefix)) {
      next();
      return;
    }

    void fsp
      .stat(filePath)
      .then(async (stat) => {
        if (!stat.isFile()) {
          next();
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const mime = PREVIEW_STATIC_MIME[ext];
        if (!mime) {
          next();
          return;
        }

        const base = path.basename(filePath);
        const isNoCache =
          base === 'index.html' ||
          base === 'sw.js' ||
          base === 'precache-manifest.json' ||
          base === 'manifest.webmanifest';
        const cacheControl = pathname.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : isNoCache
          ? 'no-cache'
          : 'public, max-age=3600';

        const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', cacheControl);
        res.setHeader('ETag', etag);
        res.setHeader('Vary', 'Accept-Encoding');

        if (!pathname.startsWith('/assets/') && req.headers['if-none-match'] === etag) {
          res.statusCode = 304;
          res.end();
          return;
        }

        const acceptEncoding = String(req.headers['accept-encoding'] || '');
        const supportsGzip = /\bgzip\b/i.test(acceptEncoding);
        if (supportsGzip && PREVIEW_COMPRESSIBLE_EXT.has(ext) && stat.size >= 1024) {
          const sig = `${stat.mtimeMs}:${stat.size}`;
          let entry = previewGzipCache.get(rel);
          if (!entry || entry.sig !== sig) {
            const raw = await fsp.readFile(filePath);
            const gzipBuf = await gzipAsync(raw, { level: 6 });
            entry = { sig, gzipBuf };
            if (previewGzipCache.has(rel)) previewGzipCache.delete(rel);
            previewGzipCache.set(rel, entry);
            if (previewGzipCache.size > MAX_PREVIEW_GZIP_ENTRIES) {
              const oldest = previewGzipCache.keys().next().value;
              if (oldest) previewGzipCache.delete(oldest);
            }
          }
          res.statusCode = 200;
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', entry.gzipBuf.length);
          if (method === 'HEAD') {
            res.end();
            return;
          }
          res.end(entry.gzipBuf);
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', stat.size);
        if (method === 'HEAD') {
          res.end();
          return;
        }
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => {
          if (!res.headersSent) res.statusCode = 500;
          res.end();
        });
        res.on('close', () => {
          if (!stream.destroyed) stream.destroy();
        });
        stream.pipe(res);
      })
      .catch(() => {
        next();
      });
  });
}

export function localMediaPlugin(): Plugin {
  const cacheDir = path.resolve(process.cwd(), '.cache/cet6-audio');
  return {
    name: 'engprep-local-media-plugin',
    configureServer(server) {
      attachMediaMiddlewares(server.middlewares, cacheDir);
    },
    configurePreviewServer(server) {
      attachPreviewCompressionMiddleware(server.middlewares);
      attachMediaMiddlewares(server.middlewares, cacheDir);
    },
  };
}
