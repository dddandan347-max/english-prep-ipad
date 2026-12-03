import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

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
]);

const MAX_TTS_CACHE = 160;
const ttsMemoryCache = new Map<string, Buffer>();
const ttsInflight = new Map<string, Promise<Buffer>>();
const audioDownloads = new Map<string, Promise<string>>();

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

async function ensureCachedRemoteAudio(
  cacheDir: string,
  primaryUrl: string,
  fallbackUrl: string | null
): Promise<string> {
  const hash = crypto.createHash('sha256').update(primaryUrl).digest('hex').slice(0, 24);
  const destPath = path.join(cacheDir, `${hash}.mp3`);

  try {
    const st = await fsp.stat(destPath);
    if (st.size > 16 * 1024) return destPath;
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
      const tmpPath = `${destPath}.${Date.now()}.tmp`;
      try {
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

function attachMediaMiddlewares(
  middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void },
  cacheDir: string
): void {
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
      res.end(JSON.stringify({ ok: true, tts: 'msedge-neural', audioProxy: true }));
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
