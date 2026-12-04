import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const cet6Path = path.join(root, 'src', 'data', 'papers', 'cet6.ts');
const transcriptsDir = path.join(root, 'public', 'transcripts');
const audioCacheDir = path.join(root, '.cache', 'cet6-audio');
const pythonExe = path.join(root, '.venv', 'Scripts', 'python.exe');
const pyScript = path.join(root, 'scripts', 'transcribe-listening.py');

fs.mkdirSync(transcriptsDir, { recursive: true });
fs.mkdirSync(audioCacheDir, { recursive: true });

const content = fs.readFileSync(cet6Path, 'utf-8');
const sections = [];
const re = /"id":\s*"(cet6-[^"]+-listening)"[\s\S]{0,2000}?"audioUrl":\s*"([^"]+)"(?:[\s\S]{0,400}?"hqAudioUrl":\s*"([^"]+)")?/g;
let m;
while ((m = re.exec(content)) !== null) {
  sections.push({
    id: m[1],
    audioUrl: m[2],
    hqAudioUrl: m[3] || '',
  });
}

const limitArgIdx = process.argv.indexOf('--limit');
const limit = limitArgIdx >= 0 ? Number(process.argv[limitArgIdx + 1]) || 6 : 6;
const targets = process.argv.includes('--all') ? sections : sections.slice(0, limit);

console.log(`Found ${sections.length} CET-6 listening sections; processing top ${targets.length}.`);

async function ensureMp3(sec) {
  const candidates = [sec.hqAudioUrl, sec.audioUrl].filter(Boolean);
  for (const url of candidates) {
    const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
    const cacheFile = path.join(audioCacheDir, `${hash}.mp3`);
    if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 200_000) {
      return cacheFile;
    }
    try {
      console.log(`Downloading ${sec.id} from ${url} ...`);
      const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength < 200_000) throw new Error(`Too small (${buf.byteLength} bytes)`);
      fs.writeFileSync(cacheFile, buf);
      return cacheFile;
    } catch (err) {
      console.warn(`Download failed (${url}): ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(`All audio URLs failed for ${sec.id}`);
}

for (const sec of targets) {
  const outPath = path.join(transcriptsDir, `${sec.id}.json`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 2000) {
    console.log(`[SKIP] ${sec.id} already exists.`);
    continue;
  }
  try {
    const mp3Path = await ensureMp3(sec);
    console.log(`[ASR] Transcribing ${sec.id} on GPU ...`);
    const stdout = execFileSync(pythonExe, [pyScript, '--audio', mp3Path, '--out', outPath], {
      cwd: root,
      encoding: 'utf-8',
      timeout: 180_000,
      env: {
        ...process.env,
        HF_HUB_DISABLE_SYMLINKS_WARNING: '1',
        KMP_DUPLICATE_LIB_OK: 'TRUE',
      },
    });
    const parsed = JSON.parse(stdout);
    console.log(`[OK] ${sec.id}: ${parsed.count} sentences in ${parsed.elapsedSec}s (${parsed.backend})`);
  } catch (err) {
    console.error(`[FAIL] ${sec.id}:`, err instanceof Error ? err.message : String(err));
  }
}
