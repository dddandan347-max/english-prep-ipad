import type { IncomingMessage, ServerResponse } from 'node:http';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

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
const audioDownloads = new Map<string, Promise<string>>();
const transcriptJobs = new Map<string, Promise<{ ok: boolean; durationSec: number; segments: Array<{ startSec: number; endSec: number; en: string; episode?: string }> }>>();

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
        fs.createReadStream(filePath, { start, end }).pipe(res);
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
  fs.createReadStream(filePath).pipe(res);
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
      res.end(JSON.stringify({ ok: true, tts: 'msedge-neural', audioProxy: true, sync: true }));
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

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(await fsp.readFile(syncPath, 'utf8'));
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

    next();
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
      attachMediaMiddlewares(server.middlewares, cacheDir);
    },
  };
}
