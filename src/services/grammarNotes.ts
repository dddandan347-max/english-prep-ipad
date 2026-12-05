/**
 * 考研英语（一）& 六级长难句 14 个核心语法点知识库
 *
 * 作用：
 * 1) 把 AI 拆句生成的各种从句角色名（如「让步状语从句」「过去分词作后置定语」「同位语从句」）
 *    收敛到 14 个可点击、可记笔记的稳定语法条目上；
 * 2) 拆句卡片上的 `#语法标签` 和每条色块的成分标签都能一键点开看「识别信号 / 怎么拆主干 / 翻译套路 + 我的语法笔记」。
 */

export type GrammarTopicCategory = '从句' | '非谓语与修饰' | '特殊句式';

export interface BuiltinGrammarTopic {
  id: string;
  title: string;
  shortTag: string;
  category: GrammarTopicCategory;
  signals: string[];
  howToSplit: string[];
  translationRule: string;
  exampleEn: string;
  exampleZh: string;
  matchRegex: RegExp;
}

export const BUILTIN_GRAMMAR_TOPICS: BuiltinGrammarTopic[] = [
  {
    id: 'attributive_clause',
    title: '定语从句（限制 / 非限制 / 介词+关系代词）',
    shortTag: '定语从句',
    category: '从句',
    signals: [
      '名词后紧跟 that / which / who / whom / whose / where / when / why',
      '逗号 + which / who / as（非限制性定语从句）或「介词 + which/whom」',
    ],
    howToSplit: [
      '先找紧挨着关系词前面的名词，它就是被修饰的「先行词」。',
      '判断关系词在从句里缺不缺主语/宾语/状语，用括号把从句整体括起来。',
      '读主句时直接跳过括号，主谓宾通了再把括号内容挂回先行词上。',
    ],
    translationRule: '短定语（≤8词）放先行词前翻「……的」；长定语或逗号+which 从句独立成后置分句，用「这 / 该……」。',
    exampleEn: 'The policy, which critics had dismissed as overly ambitious, turned out to reshape the industry.',
    exampleZh: '这项曾被批评者斥为过于激进的政策，结果重塑了整个行业。',
    matchRegex: /定语从句|非限制性定语|关系代词|关系副词/,
  },
  {
    id: 'noun_clause',
    title: '名词性从句（主语 / 宾语 / 表语 / 同位语从句）',
    shortTag: '名词性从句',
    category: '从句',
    signals: [
      'What / That / Whether + 从句直接放在句首作主语（后面跟单数谓语）',
      '抽象名词（fact / idea / claim / evidence / belief）+ that + 完整句子（同位语从句）',
    ],
    howToSplit: [
      '主语从句从开头找到「第二个谓语动词」，第一个谓语在从句里，第二个才是全句主谓！',
      '宾语/表语从句跟在及物动词或 be 动词后，直接把它整体看成名词「一件事」。',
      '同位语从句中 that 后是完整句子（不缺成分），用来具体解释前面的抽象名词「是什么内容」。',
    ],
    translationRule: '同位语从句可加「即 / 也就是说」或用冒号顺译；What 从句常译为「……的事情 / ……的东西」。',
    exampleEn: 'The assumption that technology alone solves social inequality ignores deeper structural barriers.',
    exampleZh: '认为单靠技术就能解决社会不平等的设想，忽视了更深层的结构性障碍。',
    matchRegex: /名词性?从句|主语从句|宾语从句|表语从句|同位语/,
  },
  {
    id: 'adverbial_clause',
    title: '状语从句（让步 / 条件 / 时间 / 原因 / 结果）',
    shortTag: '状语从句',
    category: '从句',
    signals: [
      '虽然/即使：although / though / while(句首) / even if / despite + 名词',
      '条件/时间/原因：unless / once / as / since / provided that / in that',
    ],
    howToSplit: [
      '看到从属连词就画斜杠标记开始，到第一个逗号或下一套主谓之前就是整个状语从句。',
      '注意 while 放句首多表「尽管/虽然」（让步），放句中表「然而」（对比）。',
      '把状语从句先括到一边，剩下的主句才是作者真正要强调的核心判断。',
    ],
    translationRule: '英文状语从句常放主句后面，译成中文时习惯整体前置到主句前面（「虽然……，但是……」「一旦……，就……」）。',
    exampleEn: 'While short-term costs remain high, the long-term savings will justify the transition.',
    exampleZh: '尽管短期成本依然很高，但长期节省的开支将证明这一转型是合理的。',
    matchRegex: /状语从句|让步|条件从句|时间状语|原因状语|结果状语|目的状语/,
  },
  {
    id: 'non_finite',
    title: '非谓语动词（doing / done / to do）',
    shortTag: '非谓语/分词',
    category: '非谓语与修饰',
    signals: [
      '句子明明已经有谓语动词，却在名词后或逗号后又冒出 -ing / -ed / to do',
      '分词短语放句首（逗号隔开），或作后置定语/伴随状语',
    ],
    howToSplit: [
      '先认准谁是全句真正的「有主谓时态的谓语动词」，其余无时态变化的 v-ing / v-ed / to do 都是非谓语配角。',
      '记住方向：v-ing 表主动/进行，v-ed 表被动/完成，to do 表目的/将来。',
      '句首分词的逻辑主语必须看逗号后面的主句主语。',
    ],
    translationRule: '名词后的分词作「的」字前置定语，或独立翻成并列分句；句首状语按逻辑补出「由于 / 当……时 / 尽管」。',
    exampleEn: 'Faced with shrinking budgets, museums began digitizing collections built over centuries.',
    exampleZh: '面对不断缩减的预算，博物馆开始将几个世纪积累的藏品数字化。',
    matchRegex: /非谓语|分词|不定式|动名词|伴随状语/,
  },
  {
    id: 'absolute_construction',
    title: '独立主格结构（自带主语的非谓语 / with 复合结构）',
    shortTag: '独立主格',
    category: '非谓语与修饰',
    signals: [
      '逗号前后出现了「自己带主语 + doing/done/to do/形容词/介词短语」的无谓语小分句',
      'with + 名词 + doing / done / to do / adj. / prep.',
    ],
    howToSplit: [
      '和普通分词的区别：普通分词借用主句主语，独立主格自己带着一个名词主语却没有谓语动词。',
      '直接把它当成一张隐形的「状语从句」切开：把里面的名词看作小主语，分词看作小动作。',
    ],
    translationRule: '顺着上下文逻辑补上「随着 / 因为 / 当……时 / 而……」，独立翻成一个顺畅短分句即可。',
    exampleEn: 'With remote work becoming normalized, downtown office vacancies have surged steadily.',
    exampleZh: '随着远程办公成为常态，市中心写字楼的空置率稳步上升。',
    matchRegex: /独立主格|with复合|with\s*结构/,
  },
  {
    id: 'inversion',
    title: '倒装结构（部分倒装 / 全部倒装）',
    shortTag: '倒装句',
    category: '特殊句式',
    signals: [
      '否定/半否定词放句首：Not only / Never / Seldom / Little / Hardly / Rarely / Only + 状语',
      '地点/方位词放句首（全部倒装）：Here / Among them / Beneath... + 谓语 + 真正主语',
    ],
    howToSplit: [
      '否定词或 Only+状语放句首，后面会紧跟助动词/be/情态动词（did / has / is / can）+ 主语 + 实义动词。',
      '把助动词推回主语后面还原正常语序，立刻看清真正的主谓关系。',
      '全部倒装直接把谓语后面的名词名词短语拉回句首作主语。',
    ],
    translationRule: '按正常「主语 + 谓语」中文语序顺译，同时保留「不仅…… / 只有……才 / 绝不……」的强调语气。',
    exampleEn: 'Seldom have regulators moved so decisively to curb unchecked algorithmic pricing.',
    exampleZh: '监管机构很少如此果断地出手遏制不受约束的算法定价。',
    matchRegex: /倒装/,
  },
  {
    id: 'emphasis',
    title: '强调句与强调结构（It is... that / do 强调谓语）',
    shortTag: '强调句',
    category: '特殊句式',
    signals: [
      'It is / was + 被强调部分 + that / who + 句子其余部分',
      '谓语动词前硬塞一个 do / does / did + 动词原形（如 did bring about）',
    ],
    howToSplit: [
      '一招验真假强调句：把「It is/was」和「that/who」一起划掉，剩下的部分拼起来依然是一个完整句子，就是强调句！',
      '如果划掉后不完整，那它是「形式主语」或「定语从句」。',
    ],
    translationRule: '翻成「正是……（才/使得）……」，突出被强调的那块成分；do + 动词翻成「确实 / 的确」。',
    exampleEn: 'It is precisely this ability to adapt under pressure that distinguishes seasoned leaders.',
    exampleZh: '正是这种在压力下适应的能力，区分了成熟的领导者。',
    matchRegex: /强调/,
  },
  {
    id: 'subjunctive',
    title: '虚拟语气（与事实相反 / 含蓄虚拟 / should 省略）',
    shortTag: '虚拟语气',
    category: '特殊句式',
    signals: [
      'if 从句用过去式 / had done / were to do，主句用 would / could / might + do 或 have done',
      'otherwise / without / but for 引出的含蓄虚拟；或 suggest / insist / demand + (should) + 动词原形',
    ],
    howToSplit: [
      '看到 would have done / could have done，第一反应是「和过去事实相反（本来会……却没……）」。',
      '在考研阅读中，虚拟句往往隐含作者「对现实的批评或反话（现实恰恰相反）」，是高频出题点！',
    ],
    translationRule: '明确翻出「如果当时……，就会……」「本来可能……」「要不是……」。',
    exampleEn: 'Had policymakers acted earlier, the housing crunch would not have deepened so sharply.',
    exampleZh: '如果政策制定者当时早点行动，住房危机本不会恶化得如此急剧。',
    matchRegex: /虚拟/,
  },
  {
    id: 'parenthesis_split',
    title: '插入语与分隔结构（双逗号 / 双破折号 / 括号）',
    shortTag: '插入/分隔',
    category: '非谓语与修饰',
    signals: [
      '主语和谓语之间、或动宾之间突然夹进两个逗号 / 两个破折号（—— …… ——）',
      '常见的短插入评注：however / in fact / it seems / according to... / rather than...',
    ],
    howToSplit: [
      '做题必杀技「先跳过」：先拿笔把两个逗号或双破折号中间整段划掉！',
      '把左右两边拼起来读通「主谓宾」，主干立刻显形，回头再看中间那段是补充说明还是转折。',
    ],
    translationRule: '如果插入语短就放主谓之间顺着译（「事实上」「也就是说」）；如果太长，优先把主干译完，再另起短句或加括号解释。',
    exampleEn: 'The reform—though widely praised by economists at first—failed to win local support.',
    exampleZh: '这项改革最初虽广受经济学家称赞，但未能赢得地方支持。',
    matchRegex: /插入语?|分隔|破折号|同位短语|评注/,
  },
  {
    id: 'dummy_it',
    title: '形式主语与形式宾语（It is... to do / that...）',
    shortTag: '形式主语/宾语',
    category: '特殊句式',
    signals: [
      '句首 It is + adj./n. + (for sb.) to do sth. 或 that 从句',
      'find / make / consider / think + it + adj./n. + to do / that...',
    ],
    howToSplit: [
      '看到句首 It is/was，往后找真正的主语「to do」或「that 从句」，不要把 it 硬翻成「它」。',
      '看到 find it hard to...，直接按「发现 [去做某事] 很难」还原语序。',
    ],
    translationRule: '形式主语在中文里要把「真主语（to do / that 从句）」提前翻译，或翻成「人们认为…… / ……是必要的」。',
    exampleEn: 'Many firms find it increasingly costly to maintain legacy compliance workflows.',
    exampleZh: '许多公司发现维护旧有的合规流程成本越来越高。',
    matchRegex: /形式主语|形式宾语|虚主语/,
  },
  {
    id: 'parallel_ellipsis',
    title: '平行并列与省略结构（and / but / A, B, and C / 比较省略）',
    shortTag: '并列/省略',
    category: '特殊句式',
    signals: [
      'and / or / but / rather than / not only... but also... 连接多个长短不一的短语或从句',
      '连词后面只剩半截（如 when asked... / if possible / than expected）',
    ],
    howToSplit: [
      '看到 and / or 时先「往右看」，看紧跟它后面的词性/结构（名词？动词原形？that 从句？），再回左边找「语法完全对等」的兄弟！',
      '遇到状语连词（when / while / though / if）直接接分词，说明省去了「主语 + be」。',
    ],
    translationRule: '并列长成分保持中文结构对称，切忌把两个并列宾语错认成从句嵌套；省略处按主句主语自然补全翻译。',
    exampleEn: 'The initiative aims not merely to cut emissions, but to rewire local energy grids and train workers.',
    exampleZh: '该倡议不仅旨在削减排放，还意在重构地方电网并培训工人。',
    matchRegex: /并列|平行|省略/,
  },
  {
    id: 'comparison',
    title: '比较结构与特殊比较（more... than / no more than / as... as）',
    shortTag: '比较结构',
    category: '特殊句式',
    signals: [
      'more A than B（与其说是 B 不如说是 A）；the more..., the more...（越……越……）',
      'not so much A as B；no more... than...（和……一样不）',
    ],
    howToSplit: [
      '切分出比较连词（than / as）左右的「被比对象」A 和 B，确保对比对象对等。',
      '警惕高频陷阱：more than + 数字 = 超过；no more than = 仅仅；not more than = 至多。',
    ],
    translationRule: 'more A than B 优先按「与其说 B，不如说 A」翻译，比硬翻「比……更」更符合考研标准答案。',
    exampleEn: 'The setback stemmed less from technical flaws than from fragmented communication.',
    exampleZh: '这次挫折与其说是源于技术缺陷，不如说是源于沟通割裂。',
    matchRegex: /比较|倍數|倍数|the more/,
  },
  {
    id: 'prep_post_modifier',
    title: '介词短语后置修饰与长链连缀（名词 + of + in + for...）',
    shortTag: '介词后置',
    category: '非谓语与修饰',
    signals: [
      '一个核心名词后面连续挂着 2–4 个介词短语（of / in / for / on / with / regarding）',
      '主语核心词和谓语之间被一长串介词短语拉得很远',
    ],
    howToSplit: [
      '找最前面那个没被介词管辖的「光杆名词」——它才是真正主语，谓语的单复数全听它的！',
      '把后面每一个「介词 + 名词」切成一个小挂件，标出它修饰谁。',
    ],
    translationRule: '短介词链从右往左倒着挂回中心词（「在……方面关于……的某政策」）；如果超过三个挂件，前面「关于/针对……的」先说或拆句顺译。',
    exampleEn: 'A growing consensus among researchers in public health points to sleep loss as a key driver.',
    exampleZh: '公共卫生领域研究者之间日益增长的共识指出，睡眠不足是一个关键诱因。',
    matchRegex: /介词|后置定语|后置修饰/,
  },
  {
    id: 'negation',
    title: '部分否定、否定转移与双重否定（all...not / hard to say / cannot...too）',
    shortTag: '否定表达',
    category: '特殊句式',
    signals: [
      'all / both / every / always + not = 部分否定（「并非所有都……」而非「全都不」）',
      'fail to / hardly / seldom / scarcely / far from / anything but（隐含否定，考研最爱转折出题）',
    ],
    howToSplit: [
      '先把句子里「显性否定 not / no」和「隐含否定词（fail / lack / without / immune to / free from）」全部圈出来，数一下有几个否定。',
      '偶数个否定常构成双重否定表强肯定（如 cannot emphasize too much = 再怎么强调也不为过）。',
    ],
    translationRule: 'all... not 务必翻成「并非都……」，绝不翻「全都不」；anything but 翻「绝非」。',
    exampleEn: 'All metrics of engagement do not equally reflect genuine student comprehension.',
    exampleZh: '并非所有参与度指标都能同等地反映学生真正的理解程度。',
    matchRegex: /否定|双重否定|部分否定/,
  },
];

export const GRAMMAR_TOPIC_BY_ID: Record<string, BuiltinGrammarTopic> = Object.fromEntries(
  BUILTIN_GRAMMAR_TOPICS.map((t) => [t.id, t])
);

/**
 * 将 AI 拆句生成的任意成分名（例如「让步状语从句」「过去分词后置定语」「核心主干」）
 * 映射到 14 个核心语法点之一。
 * 若是「核心主干 / 主谓宾」返回 null（弹窗中展示「抓主干通用法」并可记笔记）。
 */
export function resolveGrammarTopic(roleOrTag: string): BuiltinGrammarTopic | null {
  const s = (roleOrTag || '').trim();
  if (!s) return null;
  if (GRAMMAR_TOPIC_BY_ID[s]) return GRAMMAR_TOPIC_BY_ID[s];

  // 先精确比对 shortTag / title
  const exactTag = BUILTIN_GRAMMAR_TOPICS.find((t) => t.shortTag === s || t.title === s);
  if (exactTag) return exactTag;

  // 特殊优先级：避免「过去分词作后置定语」先命中「定语从句」或「介词后置」
  if (/独立主格|with\s*结构/i.test(s)) return GRAMMAR_TOPIC_BY_ID.absolute_construction;
  if (/非谓语|分词|不定式|动名词/.test(s)) return GRAMMAR_TOPIC_BY_ID.non_finite;
  if (/定语从句|关系代词|关系副词/.test(s)) return GRAMMAR_TOPIC_BY_ID.attributive_clause;
  if (/同位语|名词性?从句|主语从句|宾语从句|表语从句/.test(s)) return GRAMMAR_TOPIC_BY_ID.noun_clause;
  if (/插入|分隔|破折号/.test(s)) return GRAMMAR_TOPIC_BY_ID.parenthesis_split;
  if (/形式主语|形式宾语/.test(s)) return GRAMMAR_TOPIC_BY_ID.dummy_it;
  if (/倒装/.test(s)) return GRAMMAR_TOPIC_BY_ID.inversion;
  if (/强调/.test(s)) return GRAMMAR_TOPIC_BY_ID.emphasis;
  if (/虚拟/.test(s)) return GRAMMAR_TOPIC_BY_ID.subjunctive;
  if (/状语/.test(s)) return GRAMMAR_TOPIC_BY_ID.adverbial_clause;

  for (const topic of BUILTIN_GRAMMAR_TOPICS) {
    if (topic.matchRegex.test(s)) return topic;
  }
  return null;
}

/**
 * 根据整句拆解的 highlights + clauses 文本，提取命中的核心语法标签列表（去重，最多 4 个）。
 */
export function findMatchingGrammarTopics(text: string): BuiltinGrammarTopic[] {
  const s = (text || '').trim();
  if (!s) return [];
  const hits: BuiltinGrammarTopic[] = [];
  for (const topic of BUILTIN_GRAMMAR_TOPICS) {
    if (topic.matchRegex.test(s)) {
      hits.push(topic);
      if (hits.length >= 4) break;
    }
  }
  return hits;
}
