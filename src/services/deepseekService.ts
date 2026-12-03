import { db, getAppSettings } from '@/db/database';
import type {
  ContextAiWordAnalysis,
  SentenceXrayAnalysis,
  IntensiveSentenceNote,
} from '@/types/vocab';
import type { ExamCategory, ExamPaper, QuestionItem, SubjectiveFeedback } from '@/types/exam';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function hashString(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function extractJsonObject<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('AI 返回内容未能解析为有效 JSON');
  }
}

export async function callDeepSeekChat(
  messages: ChatMessage[],
  options?: { useReasoner?: boolean; jsonMode?: boolean; temperature?: number }
): Promise<string> {
  const settings = await getAppSettings();
  const apiKey = settings.deepseekApiKey.trim();
  if (!apiKey) {
    throw new Error('请先点击右上角「设置」填入你的 DeepSeek API Key');
  }

  const baseUrl = (settings.deepseekBaseUrl || 'https://api.deepseek.com').replace(/\/+$/, '');
  const url = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const model = options?.useReasoner
    ? settings.reasoningModel || 'deepseek-reasoner'
    : settings.fastModel || 'deepseek-chat';

  const bodyPayload: Record<string, unknown> = {
    model,
    messages,
  };

  // deepseek-reasoner does not accept temperature or response_format in some versions, so guard cleanly
  if (!options?.useReasoner) {
    bodyPayload.temperature = options?.temperature ?? 0.25;
    if (options?.jsonMode) {
      bodyPayload.response_format = { type: 'json_object' };
    }
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`DeepSeek 请求失败 (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

export async function analyzeWordInContext(
  word: string,
  lemma: string,
  sentence: string
): Promise<ContextAiWordAnalysis> {
  const cacheKey = `${lemma.toLowerCase()}::${hashString(sentence.trim())}`;
  const cached = await db.aiWordCache.get(cacheKey);
  if (cached) return cached;

  const prompt = `你是顶尖的考研英语（一）与大学英语六级命题研究专家。请分析目标词在下面这句真题原句中的精确用法，严格返回 JSON 对象（不要输出多余解释）：
目标单词: "${word}" (原型: "${lemma}")
真题原句: "${sentence}"

请严格按此 JSON 结构输出：
{
  "contextMeaning": "该词在本句中最贴切的中文释义（含词性，简明精准，如 'v. 设法解决，处理'）",
  "sentenceTranslation": "整句真题原句的地道中文精译",
  "isPolysemy": true或false（判断该词在本句是否考查了考研/六级高频【熟词僻义】或非第一常见义）,
  "polysemyNote": "若isPolysemy为true，点明熟义是什么、本句僻义是什么及记忆钩子；否则填空字符串",
  "grammarAndUsage": "结合本句简析该词的固定搭配、介词接法或语法功能（60字以内）",
  "pitfalls": "考生易错陷阱或最常混淆的形近/近义词提醒（60字以内）"
}`;

  const raw = await callDeepSeekChat(
    [
      {
        role: 'system',
        content: '你只输出合法紧凑的 JSON 对象，专门服务考研英一与六级真题精读。',
      },
      { role: 'user', content: prompt },
    ],
    { useReasoner: false, jsonMode: true, temperature: 0.2 }
  );

  const parsed = extractJsonObject<{
    contextMeaning: string;
    sentenceTranslation: string;
    isPolysemy: boolean;
    polysemyNote?: string;
    grammarAndUsage: string;
    pitfalls: string;
  }>(raw);

  const entry: ContextAiWordAnalysis = {
    cacheKey,
    word,
    lemma,
    sentence,
    contextMeaning: parsed.contextMeaning || '',
    sentenceTranslation: parsed.sentenceTranslation || '',
    isPolysemy: Boolean(parsed.isPolysemy),
    polysemyNote: parsed.polysemyNote || '',
    grammarAndUsage: parsed.grammarAndUsage || '',
    pitfalls: parsed.pitfalls || '',
    createdAt: Date.now(),
  };

  await db.aiWordCache.put(entry);
  return entry;
}

export async function analyzeSentenceXray(
  sentence: string,
  sourceLabel: string
): Promise<SentenceXrayAnalysis> {
  const cacheKey = `xray::${hashString(sentence.trim())}`;
  const cached = await db.sentenceXrayCache.get(cacheKey);
  if (cached) return cached;

  const prompt = `你是考研英语（一）长难句语法解剖名师。请对以下真题长难句进行“X光”级主干与从句切分，严格返回 JSON 对象：
句子: "${sentence}"

JSON 输出格式要求：
{
  "mainTrunk": "提取出的核心主谓宾/主系表英文主干（去掉冗余修饰）及简短中文主干意",
  "literalTranslation": "按英文语序切分的直译过渡",
  "translation": "符合考研英一阅卷采分标准的地道中文顺译",
  "clauses": [
    {
      "segment": "原句中的连续英文片段（按原句先后顺序完整切分）",
      "role": "语法成分名称，如：核心主干 / 定语从句 / 让步状语从句 / 同位语从句 / 非谓语后置定语 / 插入语",
      "color": "从 blue(主干), amber(定语/同位语), emerald(状语), purple(非谓语/介词短语), rose(并列/转折/插入语) 中选一",
      "explanation": "一句话讲清它修饰谁或起什么逻辑作用"
    }
  ],
  "keyPhrases": [
    { "phrase": "句内重点词组或熟词僻义", "meaning": "精准释义" }
  ]
}`;

  const raw = await callDeepSeekChat(
    [
      { role: 'system', content: '你只输出合法 JSON 对象。' },
      { role: 'user', content: prompt },
    ],
    { useReasoner: false, jsonMode: true, temperature: 0.2 }
  );

  const parsed = extractJsonObject<Omit<SentenceXrayAnalysis, 'cacheKey' | 'sentence' | 'sourceLabel' | 'createdAt'>>(raw);
  const result: SentenceXrayAnalysis = {
    cacheKey,
    sentence,
    sourceLabel,
    mainTrunk: parsed.mainTrunk || '',
    translation: parsed.translation || '',
    literalTranslation: parsed.literalTranslation || '',
    clauses: Array.isArray(parsed.clauses) ? parsed.clauses : [],
    keyPhrases: Array.isArray(parsed.keyPhrases) ? parsed.keyPhrases : [],
    createdAt: Date.now(),
  };

  await db.sentenceXrayCache.put(result);
  return result;
}

export async function gradeSubjectiveQuestion(params: {
  category: ExamCategory;
  sectionType: 'translation_sentences' | 'translation_passage' | 'writing';
  question: QuestionItem;
  userAnswer: string;
  contextPassage?: string;
}): Promise<SubjectiveFeedback> {
  const { category, sectionType, question, userAnswer, contextPassage } = params;
  const examName = category === 'kaoyan1' ? '全国硕士研究生招生考试英语（一）' : '大学英语六级（CET-6）';

  const roleDesc =
    sectionType === 'translation_sentences'
      ? `你是${examName}英译汉阅卷组长。本题满分 ${question.score} 分（按 0.5 分一个采分点精细给分）。请逐一核对考生的译文是否准确译出从句逻辑、熟词僻义与核心词组。`
      : sectionType === 'translation_passage'
      ? `你是${examName}汉译英段落翻译阅卷专家（满分 ${question.score} 分）。请按准确性、句式地道度、语法拼写给分并纠错。`
      : `你是${examName}写作阅卷组长（本题满分 ${question.score} 分，严格执行官方五档评分制）。请诊断切题度、图画/提纲覆盖度、逻辑衔接、语法错误，并给出保留考生立意的高分升格范文。`;

  const prompt = `${roleDesc}

【题目/原句】：
${question.stem}
${contextPassage ? `\n【上下文参考】：\n${contextPassage.slice(0, 900)}` : ''}
${question.keyPoints?.length ? `\n【官方核心采分点参考】：\n${question.keyPoints.join('；')}` : ''}
【官方参考答案/范文】：
${question.answer}

【考生提交作答】：
${userAnswer}

请严格返回以下 JSON 格式（不要包含代码块外的多余解释）：
{
  "scoreAwarded": 数字（如 1.5 或 15.5，不超过 ${question.score}）,
  "summary": "整体档位评语与核心失分/亮点总结（120字以内）",
  "rubricHits": [
    { "point": "采分点或评分维度名称", "hit": true或false, "comment": "具体得失分原因" }
  ],
  "corrections": [
    { "original": "考生原文欠妥处", "improved": "地道修改建议", "reason": "修改原因（语法/选词/语序）" }
  ],
  "modelAnswer": "供考生背诵的满分标准译文或升格高分范文"
}`;

  let raw: string;
  try {
    raw = await callDeepSeekChat(
      [
        { role: 'system', content: '你是严格的国家级英语大考阅卷组专家，必须输出合法 JSON 对象。' },
        { role: 'user', content: prompt },
      ],
      { useReasoner: true }
    );
  } catch {
    // Fallback to fast V3 model if reasoner times out or user endpoint only supports deepseek-chat
    raw = await callDeepSeekChat(
      [
        { role: 'system', content: '你是严格的国家级英语大考阅卷组专家，必须输出合法 JSON 对象。' },
        { role: 'user', content: prompt },
      ],
      { useReasoner: false, jsonMode: true }
    );
  }

  const parsed = extractJsonObject<{
    scoreAwarded: number;
    summary: string;
    rubricHits: { point: string; hit: boolean; comment: string }[];
    corrections: { original: string; improved: string; reason: string }[];
    modelAnswer: string;
  }>(raw);

  return {
    questionId: question.id,
    scoreAwarded: Math.min(question.score, Math.max(0, Number(parsed.scoreAwarded) || 0)),
    maxScore: question.score,
    summary: parsed.summary || '',
    rubricHits: Array.isArray(parsed.rubricHits) ? parsed.rubricHits : [],
    corrections: Array.isArray(parsed.corrections) ? parsed.corrections : [],
    modelAnswer: parsed.modelAnswer || question.answer,
    gradedAt: Date.now(),
  };
}

export async function askReadingTutor(params: {
  passageText: string;
  question: QuestionItem;
  userAnswer?: string;
  userPrompt: string;
}): Promise<string> {
  const { passageText, question, userAnswer, userPrompt } = params;
  const optionsStr = (question.options || [])
    .map((o) => `${o.key}. ${o.text}`)
    .join('\n');

  const prompt = `你是考研英语一 & 六级阅读解题逻辑教练。请结合原文证据句解答考生的疑惑，重点点破“同义替换”与“干扰项设错套路（过度推理/偷换概念/正反混淆/张冠李戴）”。

【阅读原文】：
${passageText.slice(0, 3500)}

【题干】：${question.number}. ${question.stem}
【选项】：
${optionsStr}
【正确答案】：${question.answer}（考生选了：${userAnswer || '未选'}）
【考生提问】：${userPrompt}`;

  return callDeepSeekChat(
    [
      { role: 'system', content: '请用清晰精炼的 Markdown 分点作答，直击定位句与设错本质。' },
      { role: 'user', content: prompt },
    ],
    { useReasoner: true }
  );
}

export async function parseRawTextIntoExamPaper(
  rawText: string,
  category: ExamCategory
): Promise<ExamPaper> {
  const prompt = `请把下面粘贴的英语真题文本解析并结构化为符合本系统的 ExamPaper JSON 对象（category="${category}"）。
要求保留完整英文段落数组 paragraphs、题目数组 questions（含 id, number, stem, options:[{key,text}], answer, analysis, evidenceParaIndex, score）。

粘贴文本内容：
${rawText.slice(0, 14000)}

严格输出 JSON 格式：
{
  "id": "custom-${category}-${Date.now()}",
  "category": "${category}",
  "year": 2026,
  "title": "识别出的试卷标题",
  "totalScore": ${category === 'kaoyan1' ? 100 : 710},
  "durationMinutes": ${category === 'kaoyan1' ? 180 : 130},
  "isBuiltIn": false,
  "sections": [
    {
      "id": "sec-1",
      "type": "reading_mcq 或 cloze 或 reading_match 或 translation_sentences 或 translation_passage 或 writing",
      "title": "模块标题如 Text 1",
      "suggestedMinutes": 18,
      "paragraphs": ["段落1", "段落2"],
      "questions": [
        {
          "id": "q-1",
          "number": 21,
          "stem": "题干",
          "options": [{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],
          "answer": "A",
          "analysis": "中文解析",
          "evidenceParaIndex": 0,
          "score": 2
        }
      ]
    }
  ]
}`;

  const raw = await callDeepSeekChat(
    [
      { role: 'system', content: '你只输出合法的 ExamPaper JSON 对象。' },
      { role: 'user', content: prompt },
    ],
    { useReasoner: false, jsonMode: true, temperature: 0.1 }
  );
  return extractJsonObject<ExamPaper>(raw);
}

export async function generateParagraphIntensiveNotes(params: {
  sectionId: string;
  paraIndex: number;
  sentences: string[];
  category: ExamCategory;
}): Promise<Record<string, IntensiveSentenceNote>> {
  const { sectionId, paraIndex, sentences, category } = params;
  const examName = category === 'kaoyan1' ? '考研英语（一）' : '大学英语六级';
  const numbered = sentences.map((s, idx) => `[${idx}] ${s}`).join('\n');

  const prompt = `你是${examName}精读名师。请对下面这一段中的每一句进行逐句精读拆解，帮助考生真正吃透长难句、熟词僻义与行文逻辑。严格返回 JSON 对象：

段落（共 ${sentences.length} 句）：
${numbered}

严格按以下 JSON 格式返回：
{
  "notes": [
    {
      "idx": 0,
      "logicRole": "从【段落主旨 / 转折态度 / 例证细节 / 因果结论 / 引用观点 / 背景引入】中选一个",
      "mainTrunk": "用中文标出核心英文主谓宾主干，例如：The study found (that)...（25字以内）",
      "translation": "整句准确地道的中文精译",
      "highlights": "点明本句最值得注意的1-2个熟词僻义、核心固定搭配或语法切分难点（50字以内）"
    }
  ]
}`;

  const raw = await callDeepSeekChat(
    [
      { role: 'system', content: '你只输出合法紧凑的 JSON 对象。' },
      { role: 'user', content: prompt },
    ],
    { useReasoner: false, jsonMode: true, temperature: 0.2 }
  );

  const parsed = extractJsonObject<{
    notes: {
      idx: number;
      logicRole: string;
      mainTrunk: string;
      translation: string;
      highlights: string;
    }[];
  }>(raw);

  const result: Record<string, IntensiveSentenceNote> = {};
  for (const n of parsed.notes || []) {
    const sIdx = Number(n.idx);
    if (Number.isNaN(sIdx) || !sentences[sIdx]) continue;
    const key = `${paraIndex}-${sIdx}`;
    result[key] = {
      sentenceKey: key,
      sentence: sentences[sIdx],
      logicRole: n.logicRole || '例证细节',
      mainTrunk: n.mainTrunk || '',
      translation: n.translation || '',
      highlights: n.highlights || '',
    };
  }

  // Merge into IndexedDB cache cleanly
  const existing = await db.intensiveCache.get(sectionId);
  const merged = {
    ...(existing?.notesBySentenceKey || {}),
    ...result,
  };
  await db.intensiveCache.put({
    sectionId,
    notesBySentenceKey: merged,
    updatedAt: Date.now(),
  });

  return result;
}
