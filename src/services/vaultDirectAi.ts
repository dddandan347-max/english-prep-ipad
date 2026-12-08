import { db, getAppSettings } from '../db/database';
import { getOfflineVaultMeta } from './vaultOfflineLogic';
import type { PoliticsQuestion } from './politicsHelpers';
import { upsertOfflineVaultNotePassive } from './vaultOfflineStore';

interface DirectMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function streamDirectDeepSeek(
  messages: DirectMessage[],
  onDelta: (accumulated: string) => void,
  opts: { useReasoner?: boolean; signal?: AbortSignal } = {}
): Promise<string> {
  const settings = await getAppSettings();
  const apiKey = (settings.deepseekApiKey || '').trim();
  if (!apiKey) {
    throw new Error('未填写 DeepSeek API Key，请点右上角「设置」配置后即可在电脑关机时直连 AI');
  }

  const baseUrl = (settings.deepseekBaseUrl || 'https://api.deepseek.com').replace(/\/+$/, '');
  const model = opts.useReasoner
    ? settings.reasoningModel || 'deepseek-reasoner'
    : settings.fastModel || 'deepseek-chat';

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      temperature: opts.useReasoner ? undefined : 0.3,
    }),
    signal: opts.signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`直连 DeepSeek 失败 (${res.status}): ${errText.slice(0, 120)}`);
  }
  if (!res.body) throw new Error('DeepSeek 流式响应为空');

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(jsonStr) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const piece = parsed.choices?.[0]?.delta?.content;
        if (piece) {
          accumulated += piece;
          onDelta(accumulated);
        }
      } catch {
        /* ignore partial SSE frame */
      }
    }
  }

  return accumulated;
}

export async function streamDirectQuestionAiExplain(
  rel: string,
  userStuck: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const q = await db.vaultQuestions.get(rel);
  if (!q) {
    throw new Error('电脑未开机且本地全库离线镜像尚未同步本题，请连接电脑或同步全库文字镜像后重试');
  }
  const prompt = [
    `请作为考研${q.subject === 'control' ? '816 自动控制原理' : '数学'}辅导老师，针对以下题卡做分步深度讲解（使用标准 Markdown 与 LaTeX 公式）：`,
    `- 题号/来源：${q.id}（${q.book} · ${q.chapter} · ${q.qtype}）`,
    q.linkedConcept ? `- 关联考点：${q.linkedConcept}` : '',
    q.answerText ? `- 原书答案文字参考：\n${q.answerText}` : '',
    userStuck?.trim() ? `- 学生卡点反馈：「${userStuck.trim()}」（请优先针对此处拆解！）` : '',
    !q.answerText ? '- 注：当前为离线直连模式，未做题图 OCR，请围绕题目考点与常见陷阱给出清晰通解框架与易错警示。' : '',
    `\n请按结构输出：\n1. 核心考点定位\n2. 关键破题思路\n3. 详细推导步骤\n4. 易错点与防踩坑清单`,
  ]
    .filter(Boolean)
    .join('\n');

  const finalMd = await streamDirectDeepSeek(
    [
      {
        role: 'system',
        content: '你是严谨耐心的考研数学与816自动控制原理导师，公式必须使用标准 LaTeX 语法。',
      },
      { role: 'user', content: prompt },
    ],
    onDelta,
    { signal }
  );

  if (finalMd.trim()) {
    await db.vaultQuestions
      .put({
        ...q,
        aiExplain: finalMd,
        userStuck: userStuck.trim() || q.userStuck,
        hasAiExplain: true,
      })
      .catch(() => {});
  }
  return finalMd;
}

export async function streamDirectQuestionAiVariants(
  rel: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const q = await db.vaultQuestions.get(rel);
  if (!q) {
    throw new Error('电脑未开机且本地镜像未包含本题，请先同步全库文字镜像');
  }
  const prompt = [
    `请围绕考研${q.subject === 'control' ? '816 自动控制原理' : '数学'}题卡（${q.book} · ${q.chapter} · 考点「${q.linkedConcept || q.qtype}」），生成 3 档梯度变式训练题（基础巩固 -> 综合进阶 -> 考场压轴），每题附带简明思路与答案，使用 Markdown 与 LaTeX 公式：`,
    q.answerText ? `原题答案要点：${q.answerText}` : '',
    q.aiExplain ? `已有解析摘要：${q.aiExplain.slice(0, 600)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return streamDirectDeepSeek(
    [
      { role: 'system', content: '你是擅长命题的考研导师，严格用标准 LaTeX 输出数学符号。' },
      { role: 'user', content: prompt },
    ],
    onDelta,
    { signal }
  );
}

export async function streamDirectQuestionAiChat(
  rel: string,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const q = await db.vaultQuestions.get(rel);
  const contextSys = q
    ? `当前正在讲解考研${q.subject === 'control' ? '816自控' : '数学'}题目 ${q.id}（${q.book} · ${q.chapter} · 考点「${q.linkedConcept || '未标注'}」）。\n${q.answerText ? `答案文字：\n${q.answerText}\n` : ''}${q.aiExplain ? `精讲内容：\n${q.aiExplain.slice(0, 1200)}` : ''}`
    : `当前正在脱离电脑端与学生答疑（${rel}）。`;

  const msgs: DirectMessage[] = [
    {
      role: 'system',
      content: `${contextSys}\n请针对学生追问直接解答，用标准 Markdown + LaTeX 公式。`,
    },
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: question },
  ];

  return streamDirectDeepSeek(msgs, onDelta, { signal });
}

export async function streamDirectNoteAiChat(
  notePath: string,
  opts: {
    action?: 'summary' | 'explain' | 'quiz' | 'chat';
    question?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  },
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const cleanRel = notePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const note = await db.vaultNotes.get(cleanRel);
  if (!note) {
    const hasMeta = Boolean(getOfflineVaultMeta());
    throw new Error(
      hasMeta
        ? '离线镜像未找到该笔记，无法发起直连 AI 对话'
        : '电脑未开机且尚未同步全库文字镜像，请先同步或开机后再试'
    );
  }

  const actionPrompt =
    opts.action === 'summary'
      ? '请把这篇笔记提炼成高密度考点速记清单（核心结论 + 必背公式 + 易错对比）。'
      : opts.action === 'explain'
      ? '请用大白话+直观物理/几何直觉重新讲透这篇笔记中最核心、最抽象的原理，再给一个最小例子。'
      : opts.action === 'quiz'
      ? '请根据这篇笔记出 3 道高度贴合考研命题风格的自测题（先出题再在折叠或文末给详细答案）。'
      : opts.question || '请讲解这篇笔记的重点';

  const msgs: DirectMessage[] = [
    {
      role: 'system',
      content: `你正在辅助考研生学习笔记《${note.title}》（路径：${note.rel}）。笔记全文如下：\n\n${(note.content || '').slice(0, 6000)}`,
    },
    ...(opts.history || []).slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: actionPrompt },
  ];

  const reply = await streamDirectDeepSeek(msgs, onDelta, { signal });
  if (note) {
    void upsertOfflineVaultNotePassive({
      ok: true,
      rel: note.rel,
      title: note.title,
      frontmatter: note.frontmatter,
      content: note.content,
      raw: note.raw,
    });
  }
  return reply;
}

export async function streamDirectPoliticsAiChat(
  question: PoliticsQuestion,
  userPrompt: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const sysPrompt = [
    '你是经验丰富的考研政治101名师（精通2023版马原、毛中特、习思想、史纲、思法及当代时政）。',
    '请直接切入考点：明确辨析易混概念、拆解错误选项命题陷阱（如偷换概念、绝对化、因果倒置、张冠李戴），语言简练准确。',
    `当前题目（${question.module} · ${question.chapter} · ${question.kind === 'multi' ? '多选题' : '单选题'}）：`,
    `题干：${question.stem}`,
    `A. ${question.options.A}`,
    `B. ${question.options.B}`,
    `C. ${question.options.C}`,
    `D. ${question.options.D}`,
    `正确答案：${question.answer.join('')}`,
    `基础解析：${question.analysis}`,
  ].join('\n');

  const msgs: DirectMessage[] = [
    { role: 'system', content: sysPrompt },
    ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userPrompt },
  ];
  return streamDirectDeepSeek(msgs, onDelta, { signal });
}
