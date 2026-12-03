import fs from 'node:fs';

const args = process.argv.slice(2);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const repo = getArg('--repo', 'dddandan347-max/english-prep-ipad');
const version = getArg('--version', '1.0.0');
const size = Number(getArg('--size', '15000000'));
const date = getArg('--date', new Date().toISOString());
const downloadURL = getArg(
  '--url',
  `https://github.com/${repo}/releases/latest/download/EngPrepPro.ipa`
);

const sourcePath = 'altsource.json';
let source = {
  name: '研六精读 Pro · SideStore 官方更新源',
  identifier: 'com.dddandan347.engprep.source',
  subtitle: 'iPad 考研英语（一）& 大学英语六级沉浸备考 App',
  description:
    '支持 Apple Pencil 手笔分离双图层批注、内置 2010-2025 考研英一与六级真题、DeepSeek V3/R1 批改与 Anki 双通道制卡。',
  apps: [
    {
      name: '研六精读 Pro',
      bundleIdentifier: 'com.dddandan347.engprep',
      developerName: 'dddandan347-max',
      subtitle: '考研英一 & 六级分屏刷题 · Apple Pencil 批注 · Anki 制卡',
      localizedDescription:
        '专为 iPad 横屏备考打造：左文右题分屏、严格模考盲标生词、DeepSeek 语境熟词僻义与长难句拆解、纸质作文拍照离线 OCR、Anki URL Scheme 秒跳回与 .apkg 批量导出。',
      iconURL: `https://raw.githubusercontent.com/${repo}/main/public/app-icon.png`,
      tintColor: '#1d4ed8',
      category: 'education',
      versions: [],
    },
  ],
};

if (fs.existsSync(sourcePath)) {
  try {
    source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  } catch {
    // keep default template
  }
}

const newVersionEntry = {
  version,
  date,
  localizedDescription: `自动云编译版本 v${version}：同步最新代码与题库优化。`,
  downloadURL,
  size,
  minOSVersion: '15.0',
};

source.apps[0].iconURL = `https://raw.githubusercontent.com/${repo}/main/public/app-icon.png`;
source.apps[0].versions = [
  newVersionEntry,
  ...(source.apps[0].versions || []).filter((v) => v.version !== version).slice(0, 9),
];

fs.writeFileSync(sourcePath, JSON.stringify(source, null, 2) + '\n', 'utf8');
console.log(`Updated altsource.json -> v${version} (${downloadURL})`);
