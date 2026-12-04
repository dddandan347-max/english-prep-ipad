import React, { useState } from 'react';
import { X, Settings, Download, Upload, CheckCircle2, Smartphone } from 'lucide-react';
import { shareOrDownloadFile } from '@/services/fileShare';
import type { AppSettings } from '@/types/anki';
import { exportFullBackupJson, importFullBackupJson } from '@/db/database';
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
          const res = await importFullBackupJson(String(reader.result || ''));
          setStatusMsg(
            `✅ 恢复成功：${res.attemptsCount} 条做题记录、${res.strokesCount} 笔手写批注、${res.ankiCount} 张 Anki 卡片`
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
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">🧠 DeepSeek 官方 / 兼容接口配置</h4>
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
                <div className="flex gap-1.5">
                  {[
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
                  正文字号缩放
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
                  URL 秒送模板名 (中文 Anki 常为 Basic 或 问答题)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.ankiNoteType || 'Basic'}
                    onChange={(e) => setForm({ ...form, ankiNoteType: e.target.value })}
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5"
                  />
                  {['Basic', '问答题'].map((nt) => (
                    <button
                      key={nt}
                      type="button"
                      onClick={() => setForm({ ...form, ankiNoteType: nt })}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        (form.ankiNoteType || 'Basic') === nt
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {nt}
                    </button>
                  ))}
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
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              💡 提示：AnkiMobile 的 URL 秒送要求牌组已存在于 Anki 中。推荐首次先用「导入 Anki (.apkg)」自动建好全部父子牌组，之后再点「URL 秒送」就不会报错。
            </p>
          </section>

          {/* Backup & storage info */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold">☁️ iCloud / 文件 App 离线全量数据备份</h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  一键导出或恢复所有做题记录、Apple Pencil 双图层手写笔迹与 AI 查词缓存
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleBackupExport()}
                  className="inline-flex items-center gap-1 rounded-xl bg-stone-800 px-3 py-1.5 font-semibold text-white dark:bg-white dark:text-stone-900"
                >
                  <Download className="h-3.5 w-3.5" /> 导出备份
                </button>
                <button
                  type="button"
                  onClick={handleBackupImport}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 font-semibold"
                >
                  <Upload className="h-3.5 w-3.5" /> 恢复备份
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
