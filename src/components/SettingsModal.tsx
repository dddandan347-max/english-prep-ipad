import React, { useState } from 'react';
import { X, Settings, Download, Upload, CheckCircle2, Smartphone } from 'lucide-react';
import { shareOrDownloadFile } from '@/services/fileShare';
import type { AppSettings } from '@/types/anki';
import {
  exportFullBackupJson,
  importFullBackupJson,
  exportIntensiveCachePack,
  importIntensiveCachePack,
} from '@/db/database';
import { callDeepSeekChat } from '@/services/deepseekService';
import { EDGE_TTS_VOICES } from '@/services/speechService';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onSave, onClose }) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [testingApi, setTestingApi] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'overwrite'>('merge');
  const [storageQuota, setStorageQuota] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number } | null>(null);

  React.useEffect(() => {
    void fetch('./api/cache-stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.count === 'number') setCacheStats(d);
      })
      .catch(() => {});
    if (navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then((est) => {
          if (typeof est.usage === 'number' && typeof est.quota === 'number') {
            setStorageQuota({
              usageMb: +(est.usage / 1024 / 1024).toFixed(1),
              quotaMb: Math.round(est.quota / 1024 / 1024),
            });
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleSave = async () => {
    await onSave(form);
    setStatusMsg('✅ 设置已保存生效');
  };

  const handleTestDeepSeek = async () => {
    await onSave(form);
    setTestingApi(true);
    setStatusMsg(null);
    try {
      const reply = await callDeepSeekChat(
        [{ role: 'user', content: '请回复 OK 两个字母验证连接' }],
        { useReasoner: false }
      );
      setStatusMsg(`✅ DeepSeek 接口连通成功！返回: ${reply.slice(0, 30)}`);
    } catch (err) {
      setStatusMsg(`❌ 连接失败: ${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setTestingApi(false);
    }
  };

  const handleBackupExport = async () => {
    const json = await exportFullBackupJson();
    const filename = `EngPrepPro_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    await shareOrDownloadFile(blob, filename, '备份研六精读 Pro 全量学习记录与手写笔迹');
    setStatusMsg('✅ 已生成全量备份文件（含刷题快照、Apple Pencil 笔迹与 Anki 卡片库）');
  };

  const handleBackupImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await importFullBackupJson(String(reader.result || ''), restoreMode);
          setStatusMsg(
            `✅ 恢复成功 (${restoreMode === 'merge' ? '合并去重' : '全量覆盖'})：${res.attemptsCount} 条做题记录、${res.strokesCount} 笔手写批注、${res.ankiCount} 张 Anki 卡片`
          );
        } catch (err) {
          setStatusMsg(`❌ 恢复失败: ${err instanceof Error ? err.message : '文件格式错误'}`);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-4">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-extrabold">系统设置 · DeepSeek · Anki 联动 · 备份</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-5 p-6 text-xs">
          {/* DeepSeek Config */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold">🧠 DeepSeek 官方 / 兼容接口配置</h4>
                {/* #60 API Endpoint Presets */}
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {[
                    { label: 'DeepSeek 官方', url: 'https://api.deepseek.com', fast: 'deepseek-chat', reason: 'deepseek-reasoner' },
                    { label: '硅基流动', url: 'https://api.siliconflow.cn/v1', fast: 'deepseek-ai/DeepSeek-V3', reason: 'deepseek-ai/DeepSeek-R1' },
                    { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', fast: 'deepseek/deepseek-chat-v3-0324', reason: 'deepseek/deepseek-r1' },
                    { label: '本地 Ollama', url: 'http://127.0.0.1:11434/v1', fast: 'deepseek-r1:7b', reason: 'deepseek-r1:14b' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          deepseekBaseUrl: p.url,
                          fastModel: p.fast,
                          reasoningModel: p.reason,
                        })
                      }
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${
                        form.deepseekBaseUrl === p.url
                          ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={testingApi}
                onClick={() => void handleTestDeepSeek()}
                className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white"
              >
                {testingApi ? '测试中…' : '保存并测试连通性'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  DeepSeek API Key（仅加密保存在你的 iPad 本机本地库，绝不经过第三方服务器）
                </label>
                <input
                  type="password"
                  value={form.deepseekApiKey}
                  onChange={(e) => setForm({ ...form, deepseekApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  API Base URL
                </label>
                <input
                  type="text"
                  value={form.deepseekBaseUrl}
                  onChange={(e) => setForm({ ...form, deepseekBaseUrl: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    极速查词模型 (V3)
                  </label>
                  <input
                    type="text"
                    value={form.fastModel}
                    onChange={(e) => setForm({ ...form, fastModel: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    深度阅卷模型 (R1)
                  </label>
                  <input
                    type="text"
                    value={form.reasoningModel}
                    onChange={(e) => setForm({ ...form, reasoningModel: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Reading & Paper Theme */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <h4 className="text-sm font-bold">📖 iPad 卷面护眼主题与发音偏好</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  纸张底色
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { k: 'auto', label: '跟随系统' },
                    { k: 'warm', label: '护眼米黄' },
                    { k: 'pure', label: '纯白考卷' },
                    { k: 'dark', label: '夜间深色' },
                  ].map((t) => (
                    <button
                      key={t.k}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, paperTheme: t.k as AppSettings['paperTheme'] })
                      }
                      className={`flex-1 rounded-lg py-1.5 font-semibold ${
                        form.paperTheme === t.k
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  正文字号与排版 (#93 字体/行距)
                </label>
                <div className="flex gap-1.5">
                  {[0.92, 1.0, 1.12, 1.25].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setForm({ ...form, fontSizeScale: sc })}
                      className={`flex-1 rounded-lg py-1.5 font-mono font-semibold ${
                        form.fontSizeScale === sc
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {Math.round(sc * 100)}%
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 flex gap-1.5">
                  {[
                    { k: 'serif' as const, label: '衬线考卷体' },
                    { k: 'sans' as const, label: '现代无衬线' },
                  ].map((ff) => (
                    <button
                      key={ff.k}
                      type="button"
                      onClick={() => setForm({ ...form, readingFontFamily: ff.k })}
                      className={`flex-1 rounded-lg py-1 font-semibold ${
                        (form.readingFontFamily || 'serif') === ff.k
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {ff.label}
                    </button>
                  ))}
                  {[1.65, 1.82, 2.0].map((lh) => (
                    <button
                      key={lh}
                      type="button"
                      onClick={() => setForm({ ...form, readingLineHeight: lh })}
                      className={`rounded-lg px-2 py-1 font-mono font-semibold ${
                        (form.readingLineHeight || 1.82) === lh
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {lh}x
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  默认查词发音
                </label>
                <div className="flex gap-1.5">
                  {[
                    { k: 'us', label: '美音 US' },
                    { k: 'uk', label: '英音 UK' },
                  ].map((ac) => (
                    <button
                      key={ac.k}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, pronunciationAccent: ac.k as 'us' | 'uk' })
                      }
                      className={`flex-1 rounded-lg py-1.5 font-semibold ${
                        form.pronunciationAccent === ac.k
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {ac.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  精读朗读人声（Edge 神经网络音色）
                </label>
                <select
                  value={form.ttsVoice || 'auto'}
                  onChange={(e) => setForm({ ...form, ttsVoice: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium"
                >
                  {EDGE_TTS_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                  <span>Apple Pencil 基准线宽</span>
                  <span className="font-mono">{(form.inkBaseSize ?? 3.2).toFixed(1)}px</span>
                </label>
                <input
                  type="range"
                  min={1.8}
                  max={5.5}
                  step={0.2}
                  value={form.inkBaseSize ?? 3.2}
                  onChange={(e) => setForm({ ...form, inkBaseSize: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                  <span>压感粗细变化 (Thinning)</span>
                  <span className="font-mono">{(form.inkThinning ?? 0.45).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={form.inkThinning ?? 0.45}
                  onChange={(e) => setForm({ ...form, inkThinning: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2">
                <div>
                  <div className="font-semibold">左手书写镜像模式</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    把旁批区移到段落左侧，防左手腕误触
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(form.leftHandedMode)}
                  onChange={(e) => setForm({ ...form, leftHandedMode: e.target.checked })}
                  className="h-4 w-4 accent-blue-600"
                />
              </div>
            </div>
          </section>

          {/* Anki Deck Mapping */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <h4 className="text-sm font-bold">🗂️ iPad AnkiMobile 目标牌组层级配置</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  考研英一词汇牌组名
                </label>
                <input
                  type="text"
                  value={form.ankiKaoyanVocabDeck}
                  onChange={(e) => setForm({ ...form, ankiKaoyanVocabDeck: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  考研长难句拆解牌组名
                </label>
                <input
                  type="text"
                  value={form.ankiKaoyanSentenceDeck}
                  onChange={(e) => setForm({ ...form, ankiKaoyanSentenceDeck: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  英语六级词汇牌组名
                </label>
                <input
                  type="text"
                  value={form.ankiCet6VocabDeck}
                  onChange={(e) => setForm({ ...form, ankiCet6VocabDeck: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  Anki 账户名 (可选，默认留空自动匹配当前账户)
                </label>
                <input
                  type="text"
                  value={form.ankiProfileName}
                  onChange={(e) => setForm({ ...form, ankiProfileName: e.target.value })}
                  placeholder="默认留空即可"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  URL 秒送笔记类型（导入任意 .apkg 后自动拥有专用模板，中文内置叫「基础」）
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <input
                    type="text"
                    value={form.ankiNoteType || '研六精读Pro·语境与长难句双模卡'}
                    onChange={(e) => setForm({ ...form, ankiNoteType: e.target.value })}
                    className="min-w-44 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                  />
                  {[
                    { nt: '研六精读Pro·语境与长难句双模卡', label: '专用双模卡', f: 'Front', b: 'Back' },
                    { nt: '基础', label: '中文基础', f: '正面', b: '背面' },
                    { nt: '问答题', label: '问答题', f: '正面', b: '背面' },
                    { nt: 'Basic', label: '英文Basic', f: 'Front', b: 'Back' },
                  ].map((opt) => (
                    <button
                      key={opt.nt}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          ankiNoteType: opt.nt,
                          ankiFldFront: opt.f,
                          ankiFldBack: opt.b,
                        })
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        (form.ankiNoteType || '研六精读Pro·语境与长难句双模卡') === opt.nt
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {(form.ankiNoteType || '基础') === 'Basic' && (
                  <div className="mt-1.5 rounded-lg border border-amber-400/50 bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                    ⚠️ 中文版 Anki 里没有名为 Basic 的笔记类型（默认叫「基础」）。填 Basic
                    会让秒送报 <b>No such notetype id: 'Basic'</b>，并连带触发 Anki
                    的「检查数据库」提示。点上面的「基础」即可修正。
                  </div>
                )}
                <div className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  不确定叫什么？去 Anki 的「浏览 → 笔记类型」看准确名字原样填进来。导入过本 App
                  的 .apkg 后，也可填「研六精读Pro·语境与长难句双模卡」。
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2">
                <div>
                  <div className="font-semibold">URL 秒送改入「Default」默认牌组</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    若 Anki 尚未导入过 .apkg 建好对应牌组，可开此项避免 No such deck 报错
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(form.ankiUrlUseDefaultDeck)}
                  onChange={(e) =>
                    setForm({ ...form, ankiUrlUseDefaultDeck: e.target.checked })
                  }
                  className="h-4 w-4 accent-blue-600"
                />
              </div>

              {/* #68 Configurable Anki field names */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    正面字段名 (默认 Front)
                  </label>
                  <input
                    type="text"
                    value={form.ankiFldFront || 'Front'}
                    onChange={(e) => setForm({ ...form, ankiFldFront: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    背面字段名 (默认 Back)
                  </label>
                  <input
                    type="text"
                    value={form.ankiFldBack || 'Back'}
                    onChange={(e) => setForm({ ...form, ankiFldBack: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              💡 提示：AnkiMobile 的 URL 秒送要求牌组已存在于 Anki 中。推荐首次先用「导入 Anki (.apkg)」自动建好全部父子牌组，之后再点「URL 秒送」就不会报错。
            </p>
          </section>

          {/* #91 Exam Countdown & Daily Study Goal */}
          <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <h4 className="text-sm font-bold">🎯 倒计时目标与每日微目标</h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">目标考试名称</label>
                <input
                  type="text"
                  value={form.targetExamName || '2027 考研英语初试'}
                  onChange={(e) => setForm({ ...form, targetExamName: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">考试日期</label>
                <input
                  type="date"
                  value={form.targetExamDate || '2026-12-20'}
                  onChange={(e) => setForm({ ...form, targetExamDate: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">每日目标 (分钟)</label>
                <input
                  type="number"
                  min={10}
                  max={360}
                  value={form.dailyGoalMinutes || 45}
                  onChange={(e) => setForm({ ...form, dailyGoalMinutes: Math.max(10, Number(e.target.value) || 45) })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                />
              </div>
            </div>
          </section>

          {/* Backup & storage info */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold">☁️ 局域网/Tailscale 同步、电脑快照与离线备份</h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  支持一键备份到电脑 .backups 目录或跨端同步 iPad 与 PC 刷题进度
                  {storageQuota ? ` · iPad 已用 ${storageQuota.usageMb} MB / ${storageQuota.quotaMb} MB` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={restoreMode}
                  onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'overwrite')}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1.5 text-[11px] font-semibold"
                >
                  <option value="merge">导入模式：智能合并</option>
                  <option value="overwrite">导入模式：清空覆盖</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleBackupExport()}
                  className="inline-flex items-center gap-1 rounded-xl bg-stone-800 px-3 py-1.5 font-semibold text-white dark:bg-white dark:text-stone-900"
                >
                  <Download className="h-3.5 w-3.5" /> 导出文件
                </button>
                <button
                  type="button"
                  onClick={handleBackupImport}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 font-semibold"
                >
                  <Upload className="h-3.5 w-3.5" /> 恢复文件
                </button>
              </div>
            </div>

            {/* #81 / #82 Server Auto-Backup & Cross-Device Sync */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div>
                <div className="font-semibold">🔄 一键备份到宿主电脑 & PC⇄iPad 同步</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  直接写入电脑工程 `.backups/` 目录（自动保留最近 10 份）与双向状态同步
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const json = await exportFullBackupJson();
                      const r = await fetch('./api/backup', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: json,
                      });
                      const d = await r.json();
                      if (!r.ok) throw new Error(d.error || '备份失败');
                      setStatusMsg(`✅ 已在电脑生成自动快照：${d.filename}`);
                    } catch (err) {
                      setStatusMsg(`❌ ${err instanceof Error ? err.message : '电脑服务未连接'}`);
                    }
                  }}
                  className="rounded-xl bg-blue-600 px-2.5 py-1.5 font-bold text-white"
                >
                  备份到电脑
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const json = await exportFullBackupJson();
                      const r = await fetch('./api/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: json,
                      });
                      if (!r.ok) throw new Error('推送同步失败');
                      setStatusMsg('☁️ 本机全部笔迹与进度已推送至同步中心');
                    } catch (err) {
                      setStatusMsg(`❌ ${err instanceof Error ? err.message : '同步失败'}`);
                    }
                  }}
                  className="rounded-xl border border-blue-500/35 bg-blue-500/10 px-2.5 py-1.5 font-semibold text-blue-700 dark:text-blue-300"
                >
                  推送进度
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const r = await fetch('./api/sync');
                      const text = await r.text();
                      const parsed = JSON.parse(text);
                      if (parsed.empty) {
                        setStatusMsg('ℹ️ 云端同步区暂无记录，请先在另一台点「推送进度」');
                        return;
                      }
                      const res = await importFullBackupJson(text, restoreMode);
                      setStatusMsg(
                        `✅ 已拉取并合并云端进度（${res.attemptsCount} 卷、${res.strokesCount} 笔迹、${res.ankiCount} 张卡）`
                      );
                    } catch (err) {
                      setStatusMsg(`❌ 拉取失败: ${err instanceof Error ? err.message : '未知错误'}`);
                    }
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-semibold"
                >
                  拉取同步
                </button>
              </div>
            </div>

            {/* #57 Shareable Intensive Cache Pack */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div>
                <div className="font-semibold">📚 精读骨架 & 长难句缓存共享包</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  仅导出/导入 AI 逐句拆解、逻辑骨架和同义替换缓存，跨设备零重复消耗 Token
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const json = await exportIntensiveCachePack();
                    const blob = new Blob([json], { type: 'application/json' });
                    await shareOrDownloadFile(
                      blob,
                      `EngPrepPro_IntensivePack_${new Date().toISOString().slice(0, 10)}.json`,
                      '精读缓存分享包'
                    );
                    setStatusMsg('✅ 已导出精读缓存包，可发给平板或研友直接导入');
                  }}
                  className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1.5 font-semibold text-indigo-700 dark:text-indigo-300"
                >
                  导出精读包
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = '.json';
                    input.onchange = () => {
                      const f = input.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          const res = await importIntensiveCachePack(String(reader.result || ''));
                          setStatusMsg(
                            `✅ 已合并精读包：${res.intensiveCount} 篇精读、${res.structureCount} 骨架、${res.synonymCount} 同义替换`
                          );
                        } catch (err) {
                          setStatusMsg(`❌ 导入失败: ${err instanceof Error ? err.message : ''}`);
                        }
                      };
                      reader.readAsText(f);
                    };
                    input.click();
                  }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-semibold"
                >
                  导入精读包
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-3 text-[11px] leading-relaxed">
              <div className="flex items-center gap-1 font-bold text-blue-700 dark:text-blue-300">
                <Smartphone className="h-3.5 w-3.5" /> 数据保存在 iPad 本地：
              </div>
              <p className="mt-0.5 text-[var(--text-secondary)]">
                请用 Safari 打开本站后点「分享 → 添加到主屏幕」，从主屏幕图标进入使用，刷题记录和笔迹会长期保存在本机。清除 Safari 网站数据会删掉这些记录，建议定期「导出备份」到文件 App / iCloud 云盘。
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <div>
                <div className="font-semibold">🎧 本机高清听力音频缓存（上限 600 MB LRU）</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {cacheStats
                    ? `已缓存 ${cacheStats.count} 套 MP3 · 占用 ${(cacheStats.totalBytes / 1024 / 1024).toFixed(1)} MB`
                    : '仅通过本机 / Tailscale 访问时可用'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void fetch('./api/cache-stats', { method: 'DELETE' })
                    .then((r) => r.json())
                    .then(() => {
                      setCacheStats({ count: 0, totalBytes: 0 });
                      setStatusMsg('🧹 已清空本地服务端六级 MP3 缓存');
                    })
                    .catch(() => {});
                }}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-semibold hover:border-rose-500"
              >
                清理音频缓存
              </button>
            </div>
          </section>

          {statusMsg && (
            <div className="rounded-xl bg-emerald-500/15 p-3 font-semibold text-emerald-800 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
          >
            关闭
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
          >
            <CheckCircle2 className="h-4 w-4" /> 保存全部设置
          </button>
        </div>
      </div>
    </div>
  );
};
