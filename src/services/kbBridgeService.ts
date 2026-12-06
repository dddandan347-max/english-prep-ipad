/**
 * 短短英语 ⇄ 短短知识库 双向互联客户端服务
 *
 * 所有写库/搜索请求通过本机同源代理 `./api/kb/*` 转发到 `127.0.0.1:8899`，
 * 因此在 iPad Safari（https://desktop-tbrodhp.tail53cb8c.ts.net/）下零跨域、零混合内容报错。
 * 页面跳转地址根据当前 hostname 自动选择 Tailscale HTTPS (:8443) 或本机/局域网 (:8899)。
 */

import { syncNow } from './autoSyncService';

export interface KbHealth {
  online: boolean;
  tsHttpsUrl?: string;
  tsIpUrl?: string;
  engSyncedAt?: string;
}

export interface KbSearchHit {
  r: string;
  t?: string;
  lib?: string;
  kind?: string;
  snippet?: string;
}

const KB_TS_URL_KEY = 'engprep.kb.tsHttpsUrl';

export function getKbBaseUrl(tsHttpsHint?: string): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:8899/';
  const hint = tsHttpsHint || localStorage.getItem(KB_TS_URL_KEY) || '';
  const host = (window.location.hostname || '').toLowerCase();
  if (host.endsWith('.ts.net')) {
    if (hint.startsWith('https://')) return hint.endsWith('/') ? hint : `${hint}/`;
    return `https://${host}:8443/`;
  }
  const proto = window.location.protocol === 'https:' ? 'https:' : 'http:';
  return `${proto}//${host || '127.0.0.1'}:8899/`;
}

export function buildKbOpenUrl(
  opts: { notePath?: string; find?: string; open?: 'english' } = {},
  tsHttpsHint?: string
): string {
  const base = getKbBaseUrl(tsHttpsHint);
  const usp = new URLSearchParams();
  if (opts.find) usp.set('find', opts.find);
  if (opts.open) usp.set('open', opts.open);
  const qs = usp.toString();
  const hash = opts.notePath ? `#/p/${encodeURIComponent(opts.notePath)}` : '';
  return `${base}${qs ? `?${qs}` : ''}${hash}`;
}

export async function fetchKbHealth(): Promise<KbHealth> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { online: false };
  }
  try {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 2200);
    const res = await fetch('./api/kb/health', { signal: ctl.signal, cache: 'no-store' });
    window.clearTimeout(timer);
    if (!res.ok) return { online: false };
    const data = (await res.json()) as KbHealth;
    if (data.tsHttpsUrl) {
      try {
        localStorage.setItem(KB_TS_URL_KEY, data.tsHttpsUrl);
      } catch {
        // ignore storage errors
      }
    }
    return data;
  } catch {
    return { online: false };
  }
}

export async function searchKbNotes(query: string): Promise<{ online: boolean; hits: KbSearchHit[] }> {
  const q = query.trim();
  const res = await fetch(`./api/kb/search?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`知识库检索失败 (${res.status})`);
  const data = (await res.json()) as { online?: boolean; hits?: KbSearchHit[]; list?: KbSearchHit[] };
  return {
    online: data.online !== false,
    hits: Array.isArray(data.hits) ? data.hits : Array.isArray(data.list) ? data.list : [],
  };
}

export async function sendToKbInbox(text: string, src = '短短英语'): Promise<{ ok: boolean }> {
  const res = await fetch('./api/kb/capture', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, src }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; err?: string; error?: string };
  if (!res.ok || data.err || data.error) {
    throw new Error(data.err || data.error || `发送失败 (${res.status})`);
  }
  return { ok: true };
}

export async function pushEngPrepAndSyncVault(): Promise<{
  ok: boolean;
  files?: string[];
  counts?: Record<string, number>;
  err?: string;
}> {
  const syncRes = await syncNow({ force: true });
  if (!syncRes.ok && syncRes.error === '电脑不在线') {
    throw new Error('电脑服务未在线，请在电脑开机且连回后重试');
  }
  const res = await fetch('./api/kb/sync_vault', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    files?: string[];
    counts?: Record<string, number>;
    err?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.err || data.error || `写入知识库失败 (${res.status})`);
  }
  return { ok: true, files: data.files || [], counts: data.counts };
}
