#!/usr/bin/env node
/**
 * EngPrep Pro · 静默服务守护进程
 *
 * 由 Windows 计划任务在登录后无窗口启动，职责：
 *   1. 单实例守卫（.cache/daemon.lock）
 *   2. 无窗口拉起 `vite preview`（windowsHide），日志写 .cache/server.log
 *   3. 每 15s 探测 /api/health，连续 3 次失败则杀掉重启
 *   4. 落 .cache/supervisor.status.json 供设置面板/排查读取
 *
 * 手动运行：node scripts/server-daemon.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '127.0.0.1';
const PORT = 4173;
const CACHE = path.join(ROOT, '.cache');
const LOG_FILE = path.join(CACHE, 'daemon.log');
const SERVER_LOG = path.join(CACHE, 'server.log');
const STATUS_FILE = path.join(CACHE, 'supervisor.status.json');
const LOCK_FILE = path.join(CACHE, 'daemon.lock');
const CHECK_MS = 15000;
const MAX_STRIKES = 3;
const LOG_MAX = 512 * 1024;

fs.mkdirSync(CACHE, { recursive: true });

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function log(msg) {
  const line = `${stamp()}  ${msg}\n`;
  try {
    const size = fs.existsSync(LOG_FILE) ? fs.statSync(LOG_FILE).size : 0;
    if (size > LOG_MAX) {
      if (fs.existsSync(`${LOG_FILE}.1`)) fs.rmSync(`${LOG_FILE}.1`, { force: true });
      fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
    }
  } catch { /* rotate best-effort */ }
  try { fs.appendFileSync(LOG_FILE, line); } catch { /* disk busy */ }
}

function isAlive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

function acquireLock() {
  try {
    const pid = Number(fs.readFileSync(LOCK_FILE, 'utf8').trim());
    if (pid && pid !== process.pid && isAlive(pid)) return false;
  } catch { /* first run */ }
  fs.writeFileSync(LOCK_FILE, String(process.pid), 'utf8');
  return true;
}

function health(timeout = 2200) {
  return new Promise((resolve) => {
    const req = http.get({ host: HOST, port: PORT, path: '/api/health', timeout }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
  });
}

let child = null;
let restarts = 0;
let strikes = 0;
const startedAt = stamp();

function startServer() {
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(viteBin)) {
    log(`FATAL vite not installed: ${viteBin}`);
    return false;
  }
  let out = 'ignore';
  try { out = fs.openSync(SERVER_LOG, 'a'); } catch { /* ignore */ }
  child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', HOST, '--port', String(PORT), '--strictPort'],
    {
      cwd: ROOT,
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      windowsHide: true,
      stdio: ['ignore', out, out],
    }
  );
  child.on('exit', (code, sig) => log(`server exited code=${code} signal=${sig}`));
  child.on('error', (err) => log(`server spawn error: ${err.message}`));
  log(`server launched pid=${child.pid}`);
  return true;
}

function portPid() {
  try {
    const out = execFileSync('netstat', ['-ano'], { encoding: 'utf8', windowsHide: true });
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes(`:${PORT}`) || !line.includes('LISTENING')) continue;
      const parts = line.trim().split(/\s+/);
      const pid = Number(parts[parts.length - 1]);
      if (Number.isFinite(pid) && pid > 0) return pid;
    }
  } catch { /* netstat unavailable */ }
  return 0;
}

function stopServer() {
  const pid = child?.pid || portPid();
  if (!pid) { log('no server process to stop'); return; }
  if (child && child.exitCode !== null) {
    // 子进程已经自己退了，taskkill 只会刷一条无意义报错
    log(`server pid ${pid} already exited`);
    child = null;
    return;
  }
  try {
    execFileSync('taskkill', ['/F', '/T', '/PID', String(pid)], { windowsHide: true });
    log(`killed server pid ${pid}`);
  } catch (err) {
    log(`taskkill ${pid} failed: ${err.message}`);
  }
  child = null;
}

function writeStatus(healthy) {
  const body = {
    healthy,
    port: PORT,
    serverPid: child?.pid ?? portPid(),
    supervisorPid: process.pid,
    supervisorRestarts: restarts,
    startedAt,
    updatedAt: stamp(),
  };
  try { fs.writeFileSync(STATUS_FILE, JSON.stringify(body), 'utf8'); } catch { /* ignore */ }
}

async function main() {
  if (!acquireLock()) {
    log('another supervisor already running - exit');
    return;
  }
  log(`===== supervisor start (${startedAt}) =====`);

  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    log('dist missing - running hidden build (one time)');
    try {
      let out = 'ignore';
      try { out = fs.openSync(path.join(CACHE, 'build.log'), 'a'); } catch { /* ignore */ }
      execFileSync('cmd.exe', ['/c', 'npm run build'], { cwd: ROOT, windowsHide: true, stdio: ['ignore', out, out] });
    } catch (err) {
      log(`build failed: ${err.message}`);
    }
  }

  if (!(await health())) startServer();
  else log('existing server detected - supervising it');
  writeStatus(true);

  for (;;) {
    await new Promise((r) => setTimeout(r, CHECK_MS));
    const ok = await health();
    if (ok) {
      if (strikes > 0) log('health recovered');
      strikes = 0;
      writeStatus(true);
      continue;
    }
    strikes += 1;
    log(`health check failed (${strikes}/${MAX_STRIKES})`);
    if (strikes >= MAX_STRIKES) {
      stopServer();
      restarts += 1;
      log(`restarting server, restart count = ${restarts}`);
      await new Promise((r) => setTimeout(r, 3000));
      startServer();
      strikes = 0;
      writeStatus(false);
    }
  }
}

process.on('uncaughtException', (err) => {
  log(`uncaught: ${err.message}`);
  process.exit(1);
});

process.on('exit', () => {
  try { if (fs.readFileSync(LOCK_FILE, 'utf8').trim() === String(process.pid)) fs.rmSync(LOCK_FILE, { force: true }); } catch { /* ignore */ }
});

void main();
