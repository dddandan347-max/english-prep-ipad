import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  atomicWriteVaultFile,
  classifySubject,
  extractH2Section,
  getVaultIndex,
  getVaultRoot,
  parseFrontmatter,
  readVaultNote,
  resolveSafeVaultAbs,
  resolveVaultAsset,
  upsertMarkdownSection,
  type VaultSubject,
} from './vaultEngine';

interface VaultAiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt?: string;
  images?: boolean;
  maxImages?: number;
  maxImageMB?: number;
  includeAnswer?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

const DEFAULT_MATH_SYS =
  '你是考研数学（含高等数学、线性代数、概率论与数理统计）的资深答疑老师，正在帮一名考研同学复盘题库里的一道题。说话直接，不寒暄，不重复题目原文，每个结论都要给依据。数学一律用 LaTeX：行内 $...$，行间 $$...$$；绝对不要使用 \\(...\\) 或 \\[...\\]。';

const DEFAULT_CTRL_SYS =
  '你是上海交通大学 816 自动控制原理（含经典控制与现代控制）的资深答疑老师，正在帮一名跨考生复盘题库里的一道题。说话直接，不寒暄，不重复题目原文，每个结论都要给依据。数学一律用 LaTeX：行内 $...$，行间 $$...$$；绝对不要使用 \\(...\\) 或 \\[...\\]。';

function loadVaultAiConfig(subject: VaultSubject | 'all'): VaultAiConfig {
  const root = getVaultRoot();
  const libDir = subject === 'control' ? '考研自控' : '考研数学';
  const primary = path.join(root, libDir, '题库', '_组件', '_ai配置.json');
  const fallback = path.join(root, '考研数学', '题库', '_组件', '_ai配置.json');
  const cfgPath = fs.existsSync(primary) ? primary : fallback;
  if (!fs.existsSync(cfgPath)) {
    throw new Error('未找到知识库 AI 配置文件 (_ai配置.json)');
  }
  const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Partial<VaultAiConfig>;
  if (!raw.baseUrl || !raw.apiKey) {
    throw new Error('_ai配置.json 中缺少 baseUrl 或 apiKey');
  }
  return {
    baseUrl: raw.baseUrl,
    apiKey: raw.apiKey,
    model: raw.model || 'deepseek-chat',
    systemPrompt: raw.systemPrompt,
    images: raw.images ?? true,
    maxImages: raw.maxImages ?? 3,
    maxImageMB: raw.maxImageMB ?? 4,
    includeAnswer: raw.includeAnswer ?? true,
    temperature: raw.temperature ?? 0.3,
    maxTokens: raw.maxTokens ?? 16000,
    timeoutMs: raw.timeoutMs ?? 240000,
  };
}

function initSse(res: ServerResponse): void {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
}

function writeSseEvent(res: ServerResponse, payload: Record<string, unknown>): void {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

async function loadImageDataUrls(names: string[], maxImages: number, maxMb: number): Promise<string[]> {
  const maxBytes = maxMb * 1024 * 1024;
  const urls: string[] = [];
  for (const name of names) {
    if (urls.length >= maxImages) break;
    const hit = await resolveVaultAsset(name);
    if (!hit) continue;
    try {
      const st = fs.statSync(hit.abs);
      if (st.size > maxBytes) continue;
      const buf = await fsp.readFile(hit.abs);
      urls.push(`data:${hit.contentType};base64,${buf.toString('base64')}`);
    } catch {
      // skip unreadable image
    }
  }
  return urls;
}

type ChatMsg = {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;
};

async function streamOpenAiChat(
  cfg: VaultAiConfig,
  messages: ChatMsg[],
  onDelta: (delta: string) => void,
  signal: AbortSignal
): Promise<string> {
  const sendRequest = async (msgs: ChatMsg[], modelName: string) => {
    return fetch(cfg.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: modelName,
        messages: msgs,
        temperature: cfg.temperature ?? 0.3,
        max_tokens: cfg.maxTokens ?? 16000,
        stream: true,
      }),
      signal,
    });
  };

  let resp = await sendRequest(messages, cfg.model);
  if (!resp.ok && resp.status === 400) {
    // Retry text-only if upstream endpoint rejects multimodal image_url blocks
    const textOnlyMsgs: ChatMsg[] = messages.map((m) =>
      Array.isArray(m.content)
        ? {
            ...m,
            content: m.content
              .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
              .map((p) => p.text)
              .join('\n'),
          }
        : m
    );
    resp = await sendRequest(textOnlyMsgs, cfg.model);
  }
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`AI 服务返回 HTTP ${resp.status}：${errText.slice(0, 240)}`);
  }
  if (!resp.body) {
    throw new Error('AI 响应体为空');
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          onDelta(delta);
        }
      } catch {
        // ignore partial SSE line
      }
    }
  }
  return fullText;
}

async function buildQuestionContext(rel: string) {
  const idx = await getVaultIndex();
  const qItem = idx.questionsByRel.get(rel);
  const abs = resolveSafeVaultAbs(rel);
  if (!qItem || !abs || !fs.existsSync(abs)) {
    throw new Error(`未找到题卡：${rel}`);
  }
  const rawMd = await fsp.readFile(abs, 'utf8');
  const { fm } = parseFrontmatter(rawMd);
  const stuck = extractH2Section(rawMd, '我卡在哪');
  const mine = extractH2Section(rawMd, '我的批注');
  const cleanMine = mine.includes('这一步我不同意') ? '' : mine;

  const subject = classifySubject(rel);
  const sameSubjectConcepts = Array.from(idx.notesByRel.values())
    .filter((n) => n.subject === subject && n.title.startsWith('考点-'))
    .slice(0, 60)
    .map((n) => `[[${n.title}]]`)
    .join('、');

  let conceptBody = '';
  if (qItem.linkedConceptPath) {
    const noteRes = await readVaultNote({ path: qItem.linkedConceptPath });
    if (noteRes.ok && noteRes.content) {
      conceptBody = noteRes.content.slice(0, 4000);
    }
  }

  return { qItem, rawMd, fm, stuck, cleanMine, subject, sameSubjectConcepts, conceptBody };
}

export async function handleQuestionAiExplain(
  req: IncomingMessage,
  res: ServerResponse,
  params: { rel: string; userStuck?: string }
): Promise<void> {
  const ac = new AbortController();
  req.on('close', () => ac.abort());
  initSse(res);

  try {
    let ctx = await buildQuestionContext(params.rel);
    if (typeof params.userStuck === 'string' && params.userStuck.trim() && params.userStuck.trim() !== ctx.stuck) {
      const withStuck = upsertMarkdownSection(ctx.rawMd, '我卡在哪', params.userStuck.trim(), 'after_rating');
      await atomicWriteVaultFile(params.rel, withStuck);
      ctx = await buildQuestionContext(params.rel);
    }

    const cfg = loadVaultAiConfig(ctx.subject);
    const imgNames = [
      ...ctx.qItem.questionImages,
      ...(cfg.includeAnswer !== false ? ctx.qItem.answerImages : []),
    ];
    const imageUrls =
      cfg.images !== false ? await loadImageDataUrls(imgNames, cfg.maxImages ?? 3, cfg.maxImageMB ?? 4) : [];

    const ratingSummary =
      ctx.qItem.reps === 0
        ? '（本题还没刷过，请给完整起手思路与常见断点提示）'
        : `最近自评：${ctx.qItem.lastRating} · 熟练度 ${ctx.qItem.proficiency}/100 · 复习 ${ctx.qItem.reps} 次 · 累计错 ${ctx.qItem.errors} 次`;

    const promptLines = [
      `【题目】${ctx.qItem.title}`,
      ctx.qItem.source ? `【来源】${ctx.qItem.source}` : '',
      `【做题记录】${ratingSummary}`,
      imageUrls.length > 0
        ? `【随附图片】共 ${imageUrls.length} 张（前 ${ctx.qItem.questionImages.length} 张为题干原图，其余为参考解答），请精确识图公式与条件，不要臆测数字。`
        : '',
      `【他写的错因/卡在哪】\n${ctx.stuck || '（未填写）'}`,
      ctx.cleanMine ? `【他写的做法】\n${ctx.cleanMine}` : '',
      ctx.qItem.answerText ? `【文字参考答案】\n${ctx.qItem.answerText}` : '',
      `【本库可用考点（关联时只能从以下列表中选真实存在的名字）】\n${ctx.sameSubjectConcepts || ctx.qItem.linkedConcept || '（无）'}`,
      ctx.conceptBody ? `【关联考点笔记正文】\n${ctx.conceptBody}` : '',
      '',
      '请严格按以下 6 节输出，全部用 `### ` 三级标题，不要写一级/二级标题，不要复述题目，公式一律用 `$...$` 和 `$$...$$`：',
      '### 你卡在哪',
      '指出断点在第几步、为什么会断在那里（概念/题型识别/计算）。',
      '### 完整思路',
      '逐步推导，每步说明「为什么这一步这么走」。',
      '### 第二种解法',
      '如有更巧或更稳的路线写出并比较；确实没有写「本题无更优解法」并给一句话理由。',
      '### 与库内考点的连接',
      '挑 1–4 个上面列出的真实考点，用 `[[考点-xxx]]` 链接并说明用到哪一条。',
      '### 易错点',
      '1–3 条，写清「会错成什么 → 错在哪个动作」。',
      '### 一句话记住',
      '一行口诀式结论。',
    ]
      .filter(Boolean)
      .join('\n\n');

    const userContent: ChatMsg['content'] =
      imageUrls.length > 0
        ? [
            { type: 'text', text: promptLines },
            ...imageUrls.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
          ]
        : promptLines;

    const sysPrompt =
      cfg.systemPrompt || (ctx.subject === 'control' ? DEFAULT_CTRL_SYS : DEFAULT_MATH_SYS);

    const fullText = await streamOpenAiChat(
      cfg,
      [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
      ],
      (delta) => writeSseEvent(res, { delta }),
      ac.signal
    );

    if (fullText.trim()) {
      const updatedMd = upsertMarkdownSection(
        ctx.rawMd,
        'AI 深挖（自动生成）',
        fullText.trim(),
        'after_answer'
      );
      await atomicWriteVaultFile(params.rel, updatedMd);
    }

    writeSseEvent(res, { done: true, markdown: fullText.trim() });
    res.end();
  } catch (err) {
    if (!ac.signal.aborted) {
      writeSseEvent(res, { error: err instanceof Error ? err.message : 'AI 深挖失败' });
    }
    if (!res.writableEnded) res.end();
  }
}

export async function handleQuestionAiVariants(
  req: IncomingMessage,
  res: ServerResponse,
  params: { rel: string }
): Promise<void> {
  const ac = new AbortController();
  req.on('close', () => ac.abort());
  initSse(res);

  try {
    const ctx = await buildQuestionContext(params.rel);
    const cfg = loadVaultAiConfig(ctx.subject);
    const imageUrls =
      cfg.images !== false
        ? await loadImageDataUrls(ctx.qItem.questionImages, 2, cfg.maxImageMB ?? 4)
        : [];

    const prompt = [
      `【原题】${ctx.qItem.title}`,
      `【科目】${ctx.subject === 'control' ? '816 自动控制原理' : '考研数学'} · 【考点】${ctx.qItem.linkedConcept || ctx.qItem.chapter}`,
      '',
      '请围绕同一核心考点命制 3 道同源变式题（只用 `$...$` 与 `$$...$$` 写公式），严格按以下格式：',
      '### 变式 1｜基础',
      '**题目**',
      '（换数字或直接同构训练，3-5 分钟）',
      '**答案**',
      '（最终答案）',
      '**解析**',
      '（简明推导）',
      '',
      '### 变式 2｜进阶',
      '**题目** / **答案** / **解析**（换问法或加中间转化步骤）',
      '',
      '### 变式 3｜压轴',
      '**题目** / **答案** / **解析**（设易混坑或两步以上推理）',
    ].join('\n');

    const userContent: ChatMsg['content'] =
      imageUrls.length > 0
        ? [
            { type: 'text', text: prompt },
            ...imageUrls.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
          ]
        : prompt;

    const fullText = await streamOpenAiChat(
      cfg,
      [
        {
          role: 'system',
          content:
            ctx.subject === 'control'
              ? '你是上交 816 自控命题老师，输出变式题干、答案与解析，不寒暄，公式用 $...$/$$...$$。'
              : '你是考研数学命题老师，输出变式题干、答案与解析，不寒暄，公式用 $...$/$$...$$。',
        },
        { role: 'user', content: userContent },
      ],
      (delta) => writeSseEvent(res, { delta }),
      ac.signal
    );

    writeSseEvent(res, { done: true, markdown: fullText.trim() });
    res.end();
  } catch (err) {
    if (!ac.signal.aborted) {
      writeSseEvent(res, { error: err instanceof Error ? err.message : '生成变式失败' });
    }
    if (!res.writableEnded) res.end();
  }
}

export async function handleSaveQuestionVariants(rel: string, markdown: string): Promise<void> {
  const abs = resolveSafeVaultAbs(rel);
  if (!abs || !fs.existsSync(abs)) {
    throw new Error(`未找到题卡：${rel}`);
  }
  const rawMd = await fsp.readFile(abs, 'utf8');
  const nextMd = upsertMarkdownSection(rawMd, '变式阶梯（自动生成）', markdown.trim(), 'before_tail');
  await atomicWriteVaultFile(rel, nextMd);
}

export async function handleQuestionAiChat(
  req: IncomingMessage,
  res: ServerResponse,
  params: { rel: string; question: string; history?: Array<{ role: 'user' | 'assistant'; content: string }> }
): Promise<void> {
  const ac = new AbortController();
  req.on('close', () => ac.abort());
  initSse(res);

  try {
    const ctx = await buildQuestionContext(params.rel);
    const cfg = loadVaultAiConfig(ctx.subject);
    const imgNames = [
      ...ctx.qItem.questionImages,
      ...(cfg.includeAnswer !== false ? ctx.qItem.answerImages : []),
    ];
    const imageUrls =
      cfg.images !== false ? await loadImageDataUrls(imgNames, cfg.maxImages ?? 3, cfg.maxImageMB ?? 4) : [];

    const contextHeader = [
      `正在讨论题卡：${ctx.qItem.title}（${ctx.qItem.chapter} · 考点：${ctx.qItem.linkedConcept}）`,
      ctx.qItem.aiExplain ? `已有 AI 深挖要点：\n${ctx.qItem.aiExplain.slice(0, 3000)}` : '',
      ctx.stuck ? `用户此前卡点：${ctx.stuck}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const msgs: ChatMsg[] = [
      { role: 'system', content: cfg.systemPrompt || (ctx.subject === 'control' ? DEFAULT_CTRL_SYS : DEFAULT_MATH_SYS) },
      {
        role: 'user',
        content:
          imageUrls.length > 0
            ? [
                { type: 'text', text: contextHeader },
                ...imageUrls.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
              ]
            : contextHeader,
      },
      { role: 'assistant', content: '明白，我已经看完本题题图与解析，请直接说你对哪一步有疑问。' },
      ...(params.history || []).slice(-8).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: params.question },
    ];

    const fullText = await streamOpenAiChat(cfg, msgs, (delta) => writeSseEvent(res, { delta }), ac.signal);
    writeSseEvent(res, { done: true, markdown: fullText.trim() });
    res.end();
  } catch (err) {
    if (!ac.signal.aborted) {
      writeSseEvent(res, { error: err instanceof Error ? err.message : '追问失败' });
    }
    if (!res.writableEnded) res.end();
  }
}

export async function handleNoteAiChat(
  req: IncomingMessage,
  res: ServerResponse,
  params: {
    path: string;
    action?: 'summary' | 'explain' | 'quiz' | 'chat';
    question?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }
): Promise<void> {
  const ac = new AbortController();
  req.on('close', () => ac.abort());
  initSse(res);

  try {
    const noteRes = await readVaultNote({ path: params.path });
    if (!noteRes.ok || !noteRes.content) {
      throw new Error(noteRes.error || '读取笔记失败');
    }
    const subject = classifySubject(params.path);
    const cfg = loadVaultAiConfig(subject);

    const clipped = noteRes.content.slice(0, 12000);
    const taskPrompt =
      params.action === 'summary'
        ? '请总结本页笔记的核心公式、成立条件、解题触发器与最容易混淆的边界点（分点简洁列出）。'
        : params.action === 'explain'
        ? '请把本页中最关键、最容易卡壳的定理/推导步骤讲透：为什么成立？什么时候失效？'
        : params.action === 'quiz'
        ? '请根据本页笔记出 3 道自测题（2 道概念辨析真假题 + 1 道小计算），并在每道题后另起一行给出「**答：**」与一句话解析。'
        : params.question || '请讲解本页重点。';

    const msgs: ChatMsg[] = [
      {
        role: 'system',
        content:
          '你是考研全科私人助教（精通考研数学一、816 自控、考研英语与考研政治101）。回答直击要点不废话，严格用 `$...$` 与 `$$...$$` 渲染公式，绝对不用 `\\(...\\)`。',
      },
      {
        role: 'user',
        content: `【当前阅读笔记：《${noteRes.title}》】\n\n${clipped}`,
      },
      { role: 'assistant', content: '我已读完这页笔记，请告诉我你需要总结、推导讲解还是出题自测。' },
      ...(params.history || []).slice(-8).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: taskPrompt },
    ];

    const fullText = await streamOpenAiChat(cfg, msgs, (delta) => writeSseEvent(res, { delta }), ac.signal);
    writeSseEvent(res, { done: true, markdown: fullText.trim() });
    res.end();
  } catch (err) {
    if (!ac.signal.aborted) {
      writeSseEvent(res, { error: err instanceof Error ? err.message : 'AI 助教请求失败' });
    }
    if (!res.writableEnded) res.end();
  }
}

export async function handleQuestionAiDiagnoseScratchpad(
  req: IncomingMessage,
  res: ServerResponse,
  params: { rel: string; scratchpadDataUrl: string; userNote?: string }
): Promise<void> {
  const ac = new AbortController();
  req.on('close', () => ac.abort());
  initSse(res);

  try {
    if (!params.scratchpadDataUrl || !params.scratchpadDataUrl.startsWith('data:image/')) {
      throw new Error('缺少演算草稿图片');
    }
    const ctx = await buildQuestionContext(params.rel);
    const cfg = loadVaultAiConfig(ctx.subject);
    const qUrls =
      cfg.images !== false
        ? await loadImageDataUrls(
            [...ctx.qItem.questionImages.slice(0, 1), ...ctx.qItem.answerImages.slice(0, 1)],
            Math.max(1, (cfg.maxImages ?? 3) - 1),
            cfg.maxImageMB ?? 4
          )
        : [];

    const promptText = [
      `【待批改题目】${ctx.qItem.title}（${ctx.qItem.book} · ${ctx.qItem.chapter} · ${ctx.qItem.qtype}）`,
      ctx.qItem.answerText ? `原书答案摘要：${ctx.qItem.answerText.slice(0, 800)}` : '',
      params.userNote?.trim() ? `学生自述卡点：${params.userNote.trim()}` : '',
      '最后一张图是学生刚刚在 iPad 草稿纸上的手写演算过程（前序图片为原题与原书解析）。请按以下结构直接批改：',
      '### 1. 👀 演算识别与分步核对（逐行看你写了什么、每步对不对）',
      '### 2. ❌ 首处错因定位（精确指出从哪一行开始偏离、属于哪类错误）',
      '### 3. 🛠️ 接续修正推导（从你出错的那一步接着往后写完）',
      '### 4. 💡 下次自检防错一句话',
      '所有数学表达式严格使用 `$...$` 与 `$$...$$`。',
    ]
      .filter(Boolean)
      .join('\n\n');

    const msgs: ChatMsg[] = [
      {
        role: 'system',
        content: cfg.systemPrompt || (ctx.subject === 'control' ? DEFAULT_CTRL_SYS : DEFAULT_MATH_SYS),
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: promptText },
          ...qUrls.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
          { type: 'image_url' as const, image_url: { url: params.scratchpadDataUrl } },
        ],
      },
    ];

    const fullText = await streamOpenAiChat(cfg, msgs, (delta) => writeSseEvent(res, { delta }), ac.signal);
    writeSseEvent(res, { done: true, markdown: fullText.trim() });
    res.end();
  } catch (err) {
    if (!ac.signal.aborted) {
      writeSseEvent(res, { error: err instanceof Error ? err.message : 'AI 批改草稿失败' });
    }
    if (!res.writableEnded) res.end();
  }
}

export async function handleOcrQuestionPhoto(
  params: { subject: 'math' | 'control'; imageDataUrl: string }
): Promise<{
  ok: boolean;
  stemText: string;
  answerText: string;
  chapter: string;
  qtype: string;
  linkedConcept: string;
  error?: string;
}> {
  if (!params.imageDataUrl || !params.imageDataUrl.startsWith('data:image/')) {
    return {
      ok: false,
      stemText: '',
      answerText: '',
      chapter: '',
      qtype: '',
      linkedConcept: '',
      error: '请提供有效的题目照片',
    };
  }
  const cfg = loadVaultAiConfig(params.subject);
  const ac = new AbortController();
  const prompt = [
    `请识别图片中的${params.subject === 'control' ? '816 自动控制原理' : '考研数学'}题目，全部数学式改为标准 LaTeX（行内 $...$，行间 $$...$$）。`,
    '请仅返回如下 JSON（不要包含 ```json 代码围栏外多余废话）：',
    '{"stemText":"题干全文（含选项）","answerText":"若图里有解析则提取，没有则简要给出核心求解步骤","chapter":"所属章节名称","qtype":"选择题/填空题/解答题","linkedConcept":"最贴切的一个考点名"}',
  ].join('\n');

  const raw = await streamOpenAiChat(
    cfg,
    [
      {
        role: 'system',
        content: '你是高精度数学与工科题目录入助手，只输出合法 JSON 对象。',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: params.imageDataUrl } },
        ],
      },
    ],
    () => {},
    ac.signal
  );

  try {
    const jsonMatch = /\{[\s\S]*\}/.exec(raw);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Partial<{
        stemText: string;
        answerText: string;
        chapter: string;
        qtype: string;
        linkedConcept: string;
      }>;
      return {
        ok: true,
        stemText: String(parsed.stemText || raw).trim(),
        answerText: String(parsed.answerText || '').trim(),
        chapter: String(parsed.chapter || '01-综合').trim(),
        qtype: String(parsed.qtype || '解答题').trim(),
        linkedConcept: String(parsed.linkedConcept || '').trim(),
      };
    }
  } catch {
    // fallback to plain markdown text
  }
  return {
    ok: true,
    stemText: raw.trim(),
    answerText: '',
    chapter: '01-综合',
    qtype: '解答题',
    linkedConcept: '',
  };
}
