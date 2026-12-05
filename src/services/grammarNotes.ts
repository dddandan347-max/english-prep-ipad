/**
 * 考研英语（一）& 六级完整语法手册（5 大模块 · 24 个核心专题）
 *
 * 作用：
 * 1) 把 AI 拆句生成的任意成分标签精确映射到 24 个细粒度可查、可记笔记的专题；
 * 2) 每个专题均包含「核心公式 / 识别信号 / 细分类型速查 / 拆句步骤 / 易混踩坑 / 翻译套路 / 2 句带拆解标注真题级示范」；
 * 3) 对旧版 14 专题拆分出来的 ID 保留平滑别名映射，确保用户历史个人笔记不丢失。
 */

export type GrammarTopicCategory =
  | '句法基础'
  | '三大从句'
  | '非谓语与修饰'
  | '特殊句式'
  | '语义逻辑与陷阱'
  | '长难句拆解心法';

export const GRAMMAR_CATEGORIES: GrammarTopicCategory[] = [
  '句法基础',
  '三大从句',
  '非谓语与修饰',
  '特殊句式',
  '语义逻辑与陷阱',
  '长难句拆解心法',
];

export interface GrammarSubtypeItem {
  name: string;
  pattern: string;
  note: string;
}

export interface GrammarExampleItem {
  en: string;
  breakdown: string;
  zh: string;
}

export interface BuiltinGrammarTopic {
  id: string;
  title: string;
  shortTag: string;
  category: GrammarTopicCategory;
  coreFormula: string;
  signals: string[];
  subtypes: GrammarSubtypeItem[];
  howToSplit: string[];
  pitfalls: string[];
  translationRule: string;
  examples: GrammarExampleItem[];
  matchRegex: RegExp;
}

export const BUILTIN_GRAMMAR_TOPICS: BuiltinGrammarTopic[] = [
  // ==================== 一、句法基础（4） ====================
  {
    id: 'basic_sentence_patterns',
    title: '五大基本句型与八大句子成分',
    shortTag: '五大基本句型',
    category: '句法基础',
    coreFormula: '主干 = SV / SVP / SVO / SVOO / SVOC（其余定状补同位皆为修饰）',
    signals: [
      '再长的考研句子，剥除定语、状语、插入语后也必落在这五种核心骨架之一',
      '一个简单句里只能有一个「有限谓语动词」（含时态/语态/情态），多出的动词必进从句或变非谓语',
    ],
    subtypes: [
      { name: '主谓 (S+V)', pattern: 'S + vi.（不及物动词）', note: '不带宾语，常后接介词短语或副词状语（e.g. stem from...）' },
      { name: '主系表 (S+P)', pattern: 'S + be/seem/remain/prove + n./adj.', note: '系动词不表动作，表状态/判断；prove 后常跟形容词作表语' },
      { name: '主谓宾 (S+V+O)', pattern: 'S + vt. + O', note: '考研最高频骨架；注意及物动词和宾语常被插入语隔开' },
      { name: '主谓双宾 (S+V+IO+DO)', pattern: 'give/offer/deny/grant sb. sth.', note: '常考被动形式「Sb. be denied/granted sth.」' },
      { name: '主谓宾宾补 (S+V+O+C)', pattern: 'make/consider/find/render + O + adj./n./to do', note: '宾语和宾补之间有隐含逻辑主谓关系，翻译时补成小分句' },
    ],
    howToSplit: [
      '先找「没被任何连词或介词管辖的第一个名词/代词」定为主语。',
      '跳过主语后面的 of/in 短语、定语从句、双逗号插入语，找第一个带时态的有限动词定为谓语。',
      '判断谓语是及物、不及物还是系动词，就能立刻预测后面要找宾语、表语还是宾补。',
    ],
    pitfalls: [
      '把过去分词短语里的 -ed 当成谓语动词（如「Policies adopted in 2020 hurt growth」中 adopted 是后置定语，hurt 才是谓语）。',
      '看到「find/make + 名词 + 形容词」按动宾翻完忘了后面的形容词其实是宾补。',
    ],
    translationRule: '主干五型决定了中文大骨架；遇到宾补结构（consider X essential），多译为「认为 X 是至关重要的」。',
    examples: [
      {
        en: 'Strict privacy rules have rendered small ad networks largely unprofitable in recent quarters.',
        breakdown: '主干 [SVOC]：rules(S) + have rendered(V) + small ad networks(O) + largely unprofitable(C)',
        zh: '严格的隐私规定使小型广告网络在近几个季度几乎无利可图。',
      },
      {
        en: 'The court granted consumers greater control over personal data.',
        breakdown: '主干 [SVOO]：court(S) + granted(V) + consumers(IO) + greater control...(DO)',
        zh: '法院赋予消费者对个人数据更大的控制权。',
      },
    ],
    matchRegex: /基本句型|主系表|主谓宾|宾语补足语|双宾语/,
  },
  {
    id: 'tense_aspect',
    title: '时态、完成体与时间轴对比',
    shortTag: '时态与体',
    category: '句法基础',
    coreFormula: '时间（现在/过去/将来/过去将来）× 体态（一般/进行/完成/完成进行）',
    signals: [
      '现在完成时 have/has done：从过去持续到现在，或动作虽结束但影响仍在当下（科研结论高频）',
      '过去完成时 had done：「过去的过去」，常与一般过去时构成时间先后对比或触发与过去相反的虚拟',
    ],
    subtypes: [
      { name: '一般现在表规律/文本立场', pattern: 'S + do/does', note: '用于客观真理、作者核心观点或「书/报告中指出」' },
      { name: '现在完成 (持续/影响)', pattern: 'have/has + done', note: '考研阅读里暗示「这一趋势至今尚未逆转」' },
      { name: '过去完成 (先于过去某事)', pattern: 'had + done（vs V-ed）', note: '明确交代「在这之前早就已经……」' },
      { name: '过去将来', pattern: 'would / was to + do', note: '常出现在过去引语里表「后来将会……」（非虚拟！）' },
    ],
    howToSplit: [
      '「先时间后状态」两步定性法：先确定动作在过去/现在/将来哪一段，再看是已完成的结果还是正在进行的动作。',
      '完成体本质：强调动作「做完或部分完成留下的当下结果」，所以现在完成常暗示趋势延续至今；过去完成则是「站在过去看之前」。',
      '分清 would + do 的两种身份：在过去语境的宾语从句里多是「过去将来时」，不是虚拟语气。',
    ],
    pitfalls: [
      '混淆「曾经如此（used to / had been）」与「现在依然（has remained / is）」，这是阅读是非题经典偷换时态坑。',
      '把「by the time + 过去时, 主句 had done」当成一般过去随便跳过，漏掉动作先后因果。',
    ],
    translationRule: '一般过去加「曾/当时」；现在完成常加「已经/一直/迄今为止」；had done 可加「此前早已……」。',
    examples: [
      {
        en: 'For decades, economists had assumed that rising wages would automatically spur inflation.',
        breakdown: 'had assumed（早年一直假定，过去完成） + would spur（当时预计将会推高，过去将来）',
        zh: '几十年来，经济学家此前一直假定工资上涨会自动推高通胀。',
      },
      {
        en: 'Public trust in traditional media has eroded steadily since algorithmic feeds took hold.',
        breakdown: 'has eroded（至今持续侵蚀） + since ... took hold（时间起点）',
        zh: '自算法推送占据主导以来，公众对传统媒体的信任已持续削弱。',
      },
    ],
    matchRegex: /时态|完成时|进行时|过去将来/,
  },
  {
    id: 'passive_voice',
    title: '被动语态与考研「无灵主语」',
    shortTag: '被动与无灵主语',
    category: '句法基础',
    coreFormula: 'be / get / remain + done (+ by...)；无灵主语 + 拟人及物动词',
    signals: [
      '被动结构频繁被定语或状语塞进中间（e.g. can hardly be, as noted earlier, attributed to）',
      '时间、地点、研究、数字、政策等「无生命名词」充当主语，搭配 see / witness / find / prevent / enable 等动词',
    ],
    subtypes: [
      { name: '标准被动转主动/泛主语', pattern: 'S(物) + be done', note: '翻成「有人/人们把……」「……被/得到/受到……」' },
      { name: '固定被动搭配', pattern: 'be attributed to / be subject to / be driven by', note: '常直接对应阅读因果题考点' },
      { name: '形式主语被动句', pattern: 'It is widely held/estimated/argued that...', note: '翻作「人们普遍认为/据估计……」' },
      { name: '无灵主语拟人句', pattern: 'Year/Study/Policy + sees/forces/allows + sb. to do', note: '英译汉时常把无灵主语转成时间/条件/原因状语' },
    ],
    howToSplit: [
      '被动时态变化只改 `be` 不改 `done`：看到 `has been / had been / would be / can hardly be + 副词 + done`，把它们连成一套完整被动谓语。',
      '阅读同义改写高频坑：原文主动句在选项常写成被动句（反之亦然），务必核对施事方与承受方别反了。',
      '见到「A study found / The decade witnessed / High costs forced...」，把无灵主语转化成「一项研究显示」「这十年见证了」「由于成本高昂，迫使……」。',
    ],
    pitfalls: [
      '误把「be + 过去分词 + to do」翻成「去做什么」，其实常见于「be designed to / be expected to（旨在/有望）」。',
      '遇到过去分词在主语后不带 be，误把它当成主动句的过去式（例如「The proposal, backed by unions, passed」里 backed 是被动后置定语）。',
    ],
    translationRule: '中文少用生硬「被」字：可用「由……」「遭到/受到/得以」「人们把……」或直接将宾语放前面变无主句。',
    examples: [
      {
        en: 'The past five years have witnessed a sharp decline in entry-level legal hiring.',
        breakdown: '无灵主语：The past five years + witness + 宾语 decline',
        zh: '过去五年间，初级法律岗位的招聘人数急剧下降。',
      },
      {
        en: 'Early warning signals were largely ignored by local officials pressed for short-term growth.',
        breakdown: '主干被动：signals were ignored + 施事 by officials + 分词定语 pressed for...',
        zh: '迫于短期增长压力的地方官员在很大程度上忽视了早期预警信号。',
      },
    ],
    matchRegex: /被动语态|无灵主语/,
  },
  {
    id: 'modal_verbs',
    title: '情态动词与主观态度/过去推测',
    shortTag: '情态与推测',
    category: '句法基础',
    coreFormula: 'may / might / must / should / could + do（当前）或 have done（对过去推测/责备）',
    signals: [
      '作者态度题、推断题定位句里频繁出现 may / might / should / need not / fail to',
      '情态动词 + have done（must have done / should have done / could have avoided）',
    ],
    subtypes: [
      { name: '委婉可能与让步', pattern: 'may / might + do ... but ...', note: '作者先用 may 承认合理性（让步），紧接着用 but 提出真正主张' },
      { name: '对过去肯定推测', pattern: 'must have done', note: '译作「当时必定/一定做了……」（无否定形式，否定猜测用 can’t have done）' },
      { name: '对过去虚拟/未遂', pattern: 'could/might have done', note: '译作「本来可以/险些……（实际没做成）」' },
      { name: '责备与后悔', pattern: 'should (not) have done', note: '译作「本应/本不该做某事（却做了/没做）」' },
    ],
    howToSplit: [
      '情态动词三大铁律：后面必跟动词原形；不能直接接 `am/is/are`；本身只有现在与过去两态，不随主语单复数变。',
      '在态度题中看到 should / ought to / must not，意味着作者亮明了明确的规范或批评立场，绝不是「中立」。',
      '所有情态动词都能表推测（+ do 推测当前，+ have done 推测过去）；遇到「may well」，记作「极有可能/完全有理由」。',
    ],
    pitfalls: [
      '把「A may look attractive, but...」里的 may 误读成作者支持 A，其实是先抑后扬的让步转折钩子！',
      '把「needn’t have done（本不必做）」与「didn’t need to（当时不需要所以没做）」混为一谈。',
    ],
    translationRule: 'may well 译「极有可能」；should have done 务必翻出「本应该（而未做到）」的遗憾/批评感。',
    examples: [
      {
        en: 'Regulators should have audited the trading algorithm long before retail losses mounted.',
        breakdown: 'should have audited（本应早早审计却没做，隐含批评） + before 从句',
        zh: '监管机构本应在散户亏损扩大之前就对这一交易算法进行审计。',
      },
      {
        en: 'Strict quotas may boost diversity on paper, yet they rarely fix unequal promotion pipelines.',
        breakdown: 'may boost（让步承认） + yet（真实作者态度转折）',
        zh: '硬性配额固然能在账面上提升多样性，却很少能解决晋升渠道不公的问题。',
      },
    ],
    matchRegex: /情态动词|推测/,
  },
  {
    id: 'determiners_adj_adv',
    title: '简单句扩展：限定词、形容词与副词（态度锚点词）',
    shortTag: '限定词/形副',
    category: '句法基础',
    coreFormula: '名词前加限定词与形容词；名词以外（动词/形容词/整句）全部由副词修饰',
    signals: [
      '名词短语前堆叠「冠词/数词/所有格/限定名词」（e.g. `the roughly 20 million inhabitants`、`an asset allocation strategy`）',
      '阅读态度题中感情色彩最浓、决定「正面/负面/上升/下降」的正是形容词与副词（常插在情态动词和实义动词之间）',
    ],
    subtypes: [
      { name: '名词前四大限定词', pattern: 'a/the + 数词(占比) + 所有格(’s) + 名词定语 + 中心名词', note: '注意名词可以直接限定名词（如 `asset allocation strategy` 资产配置策略）' },
      { name: '形容词双位置', pattern: 'n. 贴身前后定语 / 系动词后的表语（seem promising）', note: '系动词后面跟着的形容词修饰的是主语，不是动词' },
      { name: '副词修饰范围', pattern: 'modal + adv. + V（如 can significantly improve）/ 句首副词', note: '副词管动词、形容词与整句，直接体现程度与评价方向' },
    ],
    howToSplit: [
      '看到一长串名词短语，先删掉前面的冠词/数词/形容词/限定名词，直接定位最右边的核心名词。',
      '读阅读理解抓态度时，重点圈出形容词和副词（例如 `sharply dispute`、`seem promising`、`traditional superstitious`），直接判定褒贬方向！',
    ],
    pitfalls: [
      '把「名词 + 名词」短语误拆成两个独立成分，其实前面名词只起到限定后面核心名词的作用。',
      '忽略插在情态动词与动词中间的程度副词（hardly / barely / sharply），导致句意方向完全看反。',
    ],
    translationRule: '多层限定词+形容词从左往右自然组合（「这大约两千万……的居民」）；副词修饰程度或态度务必准确译出（「强烈质疑」「显著提升」）。',
    examples: [
      {
        en: 'The right mental workouts can significantly improve our basic cognitive functions.',
        breakdown: '限定+形：The right mental 修饰 workouts；副词 significantly 插在情态 can 与 improve 之间',
        zh: '正确的脑力训练能够显著改善我们的基本认知功能。',
      },
      {
        en: 'Most scientists sharply dispute the view, though the proposal still seems promising to local officials.',
        breakdown: '副词 sharply（否定强烈程度） vs 表语形容词 promising（正向评价）',
        zh: '大多数科学家强烈质疑这一观点，不过这项提议在当地官员看来仍颇具前景。',
      },
    ],
    matchRegex: /限定词|形容词|副词/,
  },

  // ==================== 二、三大从句（7） ====================
  {
    id: 'attributive_clause',
    title: '定语从句（限制 / 非限制 / 介词+关系词 / 分隔）',
    shortTag: '定语从句',
    category: '三大从句',
    coreFormula: '先行词（名词/整句） + 关系词(that/which/who/whose/where/when/prep.+which) + 残缺/完整从句',
    signals: [
      '名词后紧跟 that / which / who / whom / whose / where / when / why',
      '逗号 + which / who / as，或「名词 + 介词 + which / whom」（in which, through which, of whom）',
    ],
    subtypes: [
      { name: '限制性定语从句', pattern: 'n. + that/which/who + 缺主/宾句', note: '直接限定修饰该名词，关系代词作宾语时常省略！' },
      { name: '非限制性定语从句', pattern: '..., which / who / as + 从句', note: '带逗号；which 可指代前面整个句子，as 常译「正如」' },
      { name: '介词 + 关系代词', pattern: 'n. + in/on/by/from/of + which/whom', note: '等价于关系副词或所属关系（e.g. a system by which...）' },
      { name: '分隔式定语从句', pattern: '先行词 + 谓语/状语 + that/which从句', note: '为了句尾平衡把定从后甩，还原时须跨过谓语找真正名词' },
    ],
    howToSplit: [
      '先认准先行词：紧挨关系词前面的名词（逗号+which 时可能是前面整个分句）。',
      '检查关系词在从句里充当什么成分，用 [ ... ] 把从句整体框起来；注意省略了 that/which 的「名词 + 名词 + 动词」接触从句！',
      '若主谓之间插了一长串定语从句，先跨过去接通主句谓语，再挂回修饰。',
    ],
    pitfalls: [
      '漏掉「省略关系词的接触定从」（如「The solutions lawmakers proposed failed」→ lawmakers proposed 修饰 solutions）。',
      '误把「介词+which」里的 which 硬翻成「哪一个」，其实它是把先行词塞回介词后面（「通过该机制」「在此期间」）。',
    ],
    translationRule: '≤8 词短定语翻「……的」前置；超长定语或非限制 ,which 切开另起分句：「这…… / 该…… / 其中……」。',
    examples: [
      {
        en: 'The metric on which banks rely to price risk fails when volatility spikes.',
        breakdown: '主干：The metric fails；定从 [on which banks rely to price risk] 修饰 metric；状从 when...',
        zh: '银行用以给风险定价的指标，在市场波动剧烈时就会失灵。',
      },
      {
        en: 'Streaming platforms have standardized licensing deals, which leaves niche artists with thinner margins.',
        breakdown: '主句：platforms have standardized deals；非限制性定从 [, which leaves...] 指代前面整件事',
        zh: '流媒体平台使版权协议趋于标准化，这使得小众艺人的利润空间变得更薄。',
      },
    ],
    matchRegex: /定语从句|非限制性定语|关系代词|关系副词/,
  },
  {
    id: 'subject_object_clause',
    title: '主语从句与宾语从句（名词性从句Ⅰ）',
    shortTag: '主/宾从句',
    category: '三大从句',
    coreFormula: '连词(that/what/whether/who/how/wh-ever) + 完整从句（或 what 缺成分）充当主语或宾语',
    signals: [
      '句首出现 What / That / Whether / Whatever / How + 句子，且后面又冒出第二个谓语动词（主语从句）',
      '认知/引述动词（argue/suggest/hold/demonstrate/question）后接 that/whether/wh- 从句（宾语从句）',
    ],
    subtypes: [
      { name: 'That/Whether 引导主语从句', pattern: 'That + 完整句 + V(单)...', note: '句首 That 无实义但绝对不能省！后面第二个谓语才是全句主谓' },
      { name: 'What / Wh-ever 主/宾从句', pattern: 'What + 缺主/宾句 = the thing that...', note: 'what = 「所……的东西/事情」，itself 自带先行词' },
      { name: '双宾从并列（第二个 that 不省）', pattern: 'argue (that) S+V and that S+V', note: '第一个 that 可省，第二个和后面的 that 绝对不能省，专门标志并列！' },
      { name: '介词后的宾语从句', pattern: 'beyond/except/in + what/that/whether...', note: 'in that = 因为/在于；except that = 除了……之外' },
    ],
    howToSplit: [
      '见到句首是 What/That/Whether/How，立刻往后数谓语动词：第一个谓语归从句，第二个有限谓语才是整句主干谓语！',
      '遇到「谓语动词 + 两个长宾从由 and 连接」，先找第二个 `that`，切分出作者列出的两条平行观点。',
    ],
    pitfalls: [
      '把句首 `That + 句子` 误认成指示代词「那个……」；其实它打包了一整件事作主语。',
      '在观点归属题中，看到 `argue (that) S+V, and that S2+V2`，漏看第二个 `that` 从句里的观点。',
    ],
    translationRule: '主语从句按「……这一事实 / ……这件事」顺译；what 从句翻作「所……的事情 / 人们所……的」。',
    examples: [
      {
        en: 'What differentiates enduring brands from passing fads is their willingness to adapt without diluting core values.',
        breakdown: '主语从句 [What differentiates... fads] + 系动词 is + 表语 their willingness...',
        zh: '将经久不衰的品牌与昙花一现的潮流区分开来的，是它们在不稀释核心价值前提下做出调整的意愿。',
      },
      {
        en: 'The report contends that automation reshapes job tasks more rapidly than wages adjust, and that retraining lags behind.',
        breakdown: 'contends 后接双宾语从句：① that automation reshapes... 与 ② and that retraining lags...',
        zh: '该报告主张，自动化重塑工作任务的速度快于工资调整的速度，而且再培训落后于这一变化。',
      },
    ],
    matchRegex: /主语从句|宾语从句|名词性?从句/,
  },
  {
    id: 'appositive_predicative_clause',
    title: '同位语从句与表语从句（含与定语从句终极辨析）',
    shortTag: '同位语/表语从句',
    category: '三大从句',
    coreFormula: '抽象名词(fact/claim/evidence/notion/fear) + that + 完整句（同位语）；be/seem/remain + that/what/because + 句子（表语）',
    signals: [
      '抽象名词（idea/belief/assumption/possibility/news/hope）后跟 that + 主谓宾完整不缺成分的句子',
      '注意「分隔式同位语从句」：抽象名词 + 谓语动词 + that 完整句（如 Evidence is mounting that...）',
    ],
    subtypes: [
      { name: '贴身同位语从句', pattern: 'fact/belief/doubt + that/whether + 完整句', note: '从句内容 = 前面抽象名词的具体内容（用「即/认为」连接）' },
      { name: '分隔式同位语从句', pattern: 'Word/Evidence + 谓语 + that + 完整句', note: '考研真题高频套路！先看主干再把 that 完整句挂回主语名词' },
      { name: '表语从句', pattern: 'be / seem / appear / remain + that/what/why/because', note: 'The reason why... is that...（千万别用 because）' },
      { name: '同位语短语/名词并置', pattern: '名词 A, 名词 B(补充身份/解释), 谓语...', note: '虽不是从句，但同样把 A=B 插在主谓之间' },
    ],
    howToSplit: [
      '【同位语 vs 定语从句终极分辨法】：把前面的名词代进 that 从句里看看缺不缺位置——如果从句本身主谓宾齐全，插不进去，就是**同位语从句**（解释内容）；如果从句缺了主语或宾语，就是**定语从句**（限定修饰）。',
      '遇到 `Evidence is mounting that...`、`The question arises whether...` 这类倒甩出来的同位语从句，不要把 that 当宾语从句，它是解释主语 Evidence/Question 的内容！',
    ],
    pitfalls: [
      '把分隔式同位语从句误认为「谓语动词后面接了宾从」，其实 arise / mount / emerge 是不及物动词，根本不能带宾语。',
      '翻译表语从句 `What matters is that...` 时把 `that` 生硬翻出，其实直接翻「关键在于……」最自然。',
    ],
    translationRule: '同位语从句前加「即…… / ……这一观点 / ……的事实」；分隔同位语可先译完短主谓，再用冒号或「即」引出从句。',
    examples: [
      {
        en: 'Consensus is emerging among educators that standardized scores capture only a narrow slice of ability.',
        breakdown: '主谓：Consensus is emerging (+ 状语 among educators)；分隔同位语从句：[that standardized scores...] 解释 Consensus',
        zh: '教育界正逐渐形成一种共识：标准化分数只能反映能力的很小一部分。',
      },
      {
        en: 'The core dilemma is whether stricter rules can curb abuse without stifling grassroots innovation.',
        breakdown: '主系：The core dilemma is + 表语从句 [whether stricter rules can curb...]',
        zh: '核心困境在于，更严格的规则能否在不扼杀基层创新的前提下遏制滥用。',
      },
    ],
    matchRegex: /同位语|表语从句/,
  },
  {
    id: 'adverbial_concession_contrast',
    title: '让步与对比状语从句（转折抓作者真实态度）',
    shortTag: '让步/对比状从',
    category: '三大从句',
    coreFormula: 'Although / Though / While / Even though / Whereas / Adj.+as+S+V → 主句才是真观点',
    signals: [
      'although / though / even if / even though / while（放句首多表尽管）/ whereas（表对比）',
      'whatever / however / no matter + wh-；或形容词/副词/名词提前的 `as / though` 让步倒装',
    ],
    subtypes: [
      { name: '句首 While（重点信号）', pattern: 'While A..., B...', note: '句首 While 80% 翻「尽管 A，但是 B」，阅读主旨/态度重心全在 B！' },
      { name: '强对比 While / Whereas', pattern: 'Clause A, while/whereas Clause B', note: '句中放逗号后，翻作「而 / 反之 / 然而」' },
      { name: 'as / though 倒装让步', pattern: 'Adj./Adv./n.(无冠词)/V + as/though + S + V', note: 'e.g. Tempting as it may seem = Although it may seem tempting' },
      { name: 'no matter / wh-ever 让步', pattern: 'However hard / No matter what...', note: 'however 后直接跟形容词或副词，表「无论多么……」' },
    ],
    howToSplit: [
      '阅读做题第一条铁律：让步从句里的观点往往是「旧观点 / 对手观点 / 次要承认」，主句才是作者下重锤的观点，态度题直接看主句！',
      '见到「形容词/副词/名词 + as + 主语 + 谓语」，立刻识别出是让步倒装（= Although...），补上「尽管……」再顺读。',
    ],
    pitfalls: [
      '英文里 `although` 和 `but` 永远不同时出现——翻译成中文时别忘了自己把「虽然……，但是……」的「但是」补全。',
      '把句首 `While` 错翻成「当……时候」，导致句意因果/态度全反！',
    ],
    translationRule: '统一采用「虽然/尽管……，但是/然而……」结构；as 倒装句先翻回「尽管主语很……」。',
    examples: [
      {
        en: 'While early prototypes thrilled investors, scaling production proved far costlier than anticipated.',
        breakdown: '句首让步从句 [While early prototypes thrilled investors] + 主句重心 [scaling production proved...]',
        zh: '尽管早期原型让投资者兴奋不已，但扩大生产规模的成本却远超预期。',
      },
      {
        en: 'Ambitious as the target sounds, few municipalities possess the grid capacity to meet it.',
        breakdown: 'as 倒装让步 [Ambitious as the target sounds] + 主句否定转折 [few municipalities possess...]',
        zh: '尽管这一目标听起来雄心勃勃，但几乎没有哪个市政当局拥有实现它所需的电网容量。',
      },
    ],
    matchRegex: /让步|对比状语|whereas/,
  },
  {
    id: 'adverbial_condition_time',
    title: '条件与时间状语从句（含特殊连词考点）',
    shortTag: '条件/时间状从',
    category: '三大从句',
    coreFormula: 'if / unless / once / provided that / as long as / until / before / when / since + 从句',
    signals: [
      '条件陷阱词：unless（= if...not 除非）、provided / assuming / given that（只要/假定）、lest（以免）',
      '时间特殊译法：not...until...（直到……才……）、before（还没来得及……就……）、since（自……以来）',
    ],
    subtypes: [
      { name: '除非 unless 与「主将从现」', pattern: 'unless + 肯定句（= if... not）', note: '逻辑题常把「除非 A 否则不 B」与「只有 A 才 B」互换改写' },
      { name: '特殊条件引导词', pattern: 'provided (that) / as long as / on condition that', note: '考场别认成动词「提供」，直接当作「如果/只要」' },
      { name: 'before 的微妙译法', pattern: '主句（动作发生）+ before + 从句', note: '看清先后：常译「还没来得及……就……」「过了多久才……」' },
      { name: 'not... until 延迟节点', pattern: 'didn’t/not + V + until + 时间点/从句', note: '千万别直译成「没做……直到……」，务必按「直到……才……」倒转语序' },
    ],
    howToSplit: [
      '看到 `provided that` / `given that` / `assuming that` 放句首或句中，整体当条件从句处理（「假定/考虑到/只要」）。',
      '看到 `unless` 或 `only if`，拿笔顺手标出逻辑箭头，防止细节题正反逻辑绕晕。',
    ],
    pitfalls: [
      '把 `not... until...` 直译成「直到 X 才不 Y」，把肯定事件活生生翻成否定（正确：直到 X 才开始 Y）。',
      '把 `since` 只当成「自从」；其实 `since` 配现在时或一般原因句时常翻成「既然 / 因为」。',
    ],
    translationRule: '条件与时间状语英文多后置，中文一律前置：「只要/一旦……，就……」「直到……才……」。',
    examples: [
      {
        en: 'Consumers rarely overhaul daily habits unless convenient alternatives are already within reach.',
        breakdown: '主句 [Consumers rarely...] + 条件从句 [unless convenient alternatives...]',
        zh: '除非触手可及之处已有便捷的替代方案，否则消费者很少彻底改变日常习惯。',
      },
      {
        en: 'True reform did not gain momentum until public audits exposed widespread waste.',
        breakdown: 'not... until 结构：not gain momentum until public audits exposed...',
        zh: '直到公开审计揭露了普遍存在的浪费现象，真正的改革才获得推进动力。',
      },
    ],
    matchRegex: /条件从句|条件状语|时间状语|unless|until/,
  },
  {
    id: 'adverbial_cause_result_purpose',
    title: '原因、结果与目的状语从句',
    shortTag: '因果/目的状从',
    category: '三大从句',
    coreFormula: 'because / since / in that / now that（因）· so/such...that（果）· so that / in order that / lest（目）',
    signals: [
      '考研高频原因连词：in that（原因在于/因为）、now that（既然）、given that（考虑到）、seeing that（鉴于）',
      '结果 vs 目的区分：逗号+`so that` 多表结果（因此/以致）；无逗号多表目的（以便）',
    ],
    subtypes: [
      { name: '高级原因连词 in that', pattern: 'A differs from B in that...', note: '考研高频！「原因在于 / 因为 / 在……这一点上」' },
      { name: 'so...that / such...that 结果倒装', pattern: 'So + adj. + 助动词 + S... that...', note: 'so/such 放句首引起部分倒装，翻「如此……以至于……」' },
      { name: '目的从句（带情态词/防备）', pattern: 'so that / in order that ... may/can；lest / for fear that (should)', note: 'lest / in case 译作「以免 / 以防万一」' },
      { name: '句首独立表原因', pattern: 'Now that / Since / As + 从句', note: '既然/由于已知前提，顺推出后面结论' },
    ],
    howToSplit: [
      '遇到 `A matters less than B in that...`，`in that` 前后严格切开，后面专门解释为什么。',
      '在阅读因果题中同时核对方向：区分 `because`（后接原因）与 `so that`（后接结果/目的）。',
    ],
    pitfalls: [
      '把 `in that` 拆开看成「介词 in + 指示代词 that」，导致整句卡死；它是一个整体原因连词！',
      '把 `lest`（以免，自带否定含义）再加一次否定意思翻反。',
    ],
    translationRule: '原因从句一般前置「由于/因为/既然……，所以……」；唯有 `in that` 放在后面顺译「其原因在于…… / 体现在……」最流畅。',
    examples: [
      {
        en: 'Human oversight differs from automated screening in that it weighs context and unspoken intent.',
        breakdown: '主句 [Human oversight differs from...] + 原因状语 [in that it weighs...]',
        zh: '人工审核与自动化筛查的不同之处在于，前者会权衡语境和言外之意。',
      },
      {
        en: 'Hospitals stockpiled backup generators well in advance lest winter storms cripple regional grids.',
        breakdown: '主句 [Hospitals stockpiled...] + 目的防备状从 [lest winter storms cripple...]',
        zh: '医院提前充足储备了备用发电机，以免冬季暴风雪瘫痪区域电网。',
      },
    ],
    matchRegex: /原因状语|结果状语|目的状语|因果|状语从句/,
  },
  {
    id: 'as_that_which_disambiguation',
    title: '一词多用拆句关：that / as / what / which 辨析',
    shortTag: 'that/as/what 辨析',
    category: '三大从句',
    coreFormula: '不背概念，看位置 + 看缺不缺成分：一秒分辨 that / as / what / which',
    signals: [
      '同一句出现两个以上的 that / as，考生最容易错把同位语/强调句/指代词当成定语从句',
      'as 可以是连词（因为/正如/随着/尽管倒装）、关系代词（the same...as）或介词（作为）',
    ],
    subtypes: [
      { name: 'that 的五大身份', pattern: '宾从/主从/同位从（无成分） vs 定从（缺主宾） vs 指代同类单数名词（that of...） vs 程度副词（not that simple）', note: '先看前面是动词/抽象名词/一般名词，还是被比较名词' },
      { name: 'as 的四大高频身份', pattern: '介词(作为) / 时间(随着) / 原因(因为) / 关系代词(正如，置于逗号后/句首)', note: '遇到 `as + n.` 先看后面有没有动词，没动词就是介词「作为」' },
      { name: 'what vs which', pattern: 'what = 前无先行词，自带名词+定语；which = 前必有先行词/整句', note: '见到 `, which`，指代前面整件事或某名词；见到 `what`，整体等价于「……的东西」' },
      { name: 'those / that 替代特指', pattern: 'the cost is higher than that of...', note: 'that 代替前文单数/不可数名词，those 代替复数，考研比较句必考' },
    ],
    howToSplit: [
      '拆句遇 `that` 三步判法：① 在动词后且句全 → 宾从；② 在抽象名词后且句全 → 同位语从句；③ 在一般名词后且从句缺主/宾 → 定语从句；④ 在 `It is... that...` 去掉不伤结构 → 强调句。',
      '遇到 `, as is often the case,` 这类小从句，直接用括号括起当插入评论「通常情况正是如此」。',
    ],
    pitfalls: [
      '比较句中漏认 `that / those` 的替代作用（如「policies similar to those of Canada」里 `those = policies`，不是「那些人」）。',
      '把 `as` 放句首一律死翻「作为」，其实后面只要接了完整主谓句，多翻「随着 / 正如 / 因为 / 尽管（倒装）」。',
    ],
    translationRule: '还原指代词 `that/those` 所替代的原始名词再译中文；`as` 先看全句主谓后选最贴逻辑的「随着/因为/正如/作为」。',
    examples: [
      {
        en: 'The output of modern solar farms far exceeds that of plants built a decade ago, as recent audits confirm.',
        breakdown: 'that = the output（单数替代）；built a decade ago 修饰 plants；, as... 补充非限制定语「正如……」',
        zh: '正如近期审计所证实的那样，现代太阳能发电场的发电量远超十年前建成的电厂。',
      },
      {
        en: 'What makes this finding notable is that it challenges the belief that memory fades uniformly.',
        breakdown: 'What...(主语从句) + is + that(表语从句) + that memory...(belief 的同位语从句)',
        zh: '这一发现之所以引人注目，是因为它挑战了「记忆会均匀衰退」这一观念。',
      },
    ],
    matchRegex: /that.*辨析|一词多用|替代词|as.*用法/,
  },

  // ==================== 三、非谓语与修饰（5） ====================
  {
    id: 'participle_gerund',
    title: '非谓语Ⅰ：分词（doing / done）与动名词',
    shortTag: '分词/动名词',
    category: '非谓语与修饰',
    coreFormula: 'doing（主动/进行 / 名词化动作） vs done（被动/完成），无时态、依附主干主语',
    signals: [
      '句首出现「Doing / Done / Having done / Being done..., 主句」作时间/原因/让步/条件状语',
      '名词后面紧跟「doing / done 短语」直接作后置定语，等价于省略了 which is/was 的定语从句',
    ],
    subtypes: [
      { name: '名词 + 分词（后置定语）', pattern: 'n. + doing(主动) / done(被动)', note: '如 `data collected last year` = `data that was collected...`' },
      { name: '句首/句尾分词状语', pattern: 'Doing/Done..., S + V 或 S + V, doing...', note: '逻辑主语必须等同于主句主语 S！句尾 `, doing...` 常表顺理成章的伴随结果' },
      { name: '完成式分词 Having done', pattern: 'Having done / Having been done..., S + V', note: '强调该动作明显发生在主句动作之前' },
      { name: '动名词（及其逻辑主语）', pattern: '(sb.’s/sb.) doing 作主语、宾语或介词宾语', note: 'e.g. `mind/prevent sb. from doing`、`their refusing to...`' },
    ],
    howToSplit: [
      '一眼先判：句中已经有谓语动词时，名词后的 `-ed` 绝对不是过去式谓语，而是被动后置定语！',
      '遇到 `, causing / leading to / making...` 放在逗号后面，把它看作前面整件事引发的「从而导致/使得……」结果分句。',
    ],
    pitfalls: [
      '把「The policies introduced last spring faced resistance」里的 `introduced` 当谓语，读到后面 `faced` 才傻眼——记住看「逻辑主语能自己做出动作吗」。',
      '把 `being done`（正在被做）与 `having been done`（已被做过）混同；或把动名词前面的人称代词/所有格漏掉主语。',
    ],
    translationRule: '后置分词定语短的放名词前加「的」，长的另起分句；句尾 `, doing...` 常译「从而…… / 这使得……」。',
    examples: [
      {
        en: 'Driven by surging demand, chipmakers expanded output, leaving smaller rivals struggling for equipment.',
        breakdown: 'Driven by...（原因/背景状语，逻辑主语 chipmakers） + 主干 expanded + , leaving...（结果伴随状语）',
        zh: '在激增需求的推动下，芯片制造商扩大了产能，使规模较小的竞争对手难以抢到设备。',
      },
      {
        en: 'Companies delaying infrastructure upgrades risk losing clients to leaner entrants.',
        breakdown: 'Companies [delaying infrastructure upgrades]（主动后置定语） + risk losing（主句谓宾）',
        zh: '推迟基础设施升级的公司面临着将客户拱手让给更精简新进入者的风险。',
      },
    ],
    matchRegex: /非谓语|分词|动名词|伴随状语/,
  },
  {
    id: 'infinitive',
    title: '非谓语Ⅱ：不定式（to do / to be done / to have done）',
    shortTag: '不定式 to do',
    category: '非谓语与修饰',
    coreFormula: 'to do（目的 / 将来 / 未发生动作 / 抽象名词后补足说明）',
    signals: [
      '句首 To do..., 主句（为了……）；或名词后接 `ability/attempt/decision/effort + to do`',
      '特殊固定结构：`only to find/discover`（意外结果）、`too... to...`（太……而不能）、`be to do`（计划/注定）',
    ],
    subtypes: [
      { name: '目的状语（句首/句尾）', pattern: '(In order) to do..., S+V', note: '明确表达主体意图「为了……」' },
      { name: 'only to do 意外结果', pattern: 'S+V..., only to find/see/learn...', note: '千万别翻「只是为了」！必翻「结果却（失望地）发现……」' },
      { name: '抽象名词后定语', pattern: 'right/failure/tendency/capacity + to do', note: '等价于说明这个名词的具体内容（「……的能力/未能做到……」）' },
      { name: '不定式的完成/被动体', pattern: 'to be done（被动）/ to have done（先于谓语）', note: 'e.g. `appear to have peaked` = 似乎已经见顶' },
    ],
    howToSplit: [
      '看到 `too + adj. + to do`，默认否定方向（「太……以至于无法……」）；但前面若有 `only too / cannot... too` 或 `not too...`，则是强肯定！',
      '看到动词后出现 `seem / appear / claim / prove + to have done`，翻出「已经…… / 当时曾……」。',
    ],
    pitfalls: [
      '把 `only to find` 错翻成目的「只是为了找到」，把转折惊喜/失望翻没了。',
      '把作目的状语的 `to` 和作介词的 `to`（如 `devoted to / contribute to / object to / key to + doing`）混淆。',
    ],
    translationRule: '句首表目的提前翻「为了……」；only to do 翻「结果却……」；抽象名词+to do 常前置译「做某事的勇气/能力」。',
    examples: [
      {
        en: 'Several startups slashed subscription fees, only to discover that users still canceled over poor reliability.',
        breakdown: '主干 slashed fees + , only to discover...（完全意外的负面结果）',
        zh: '几家初创公司大幅降低了订阅费，结果却发现用户依然因为稳定性差而退订。',
      },
      {
        en: 'A firm’s willingness to absorb short-term volatility often determines its capacity to innovate.',
        breakdown: 'willingness [to absorb...]（主语后置定语） + determines + capacity [to innovate]（宾语后置定语）',
        zh: '一家企业愿意承受短期波动的程度，往往决定了它的创新能力。',
      },
    ],
    matchRegex: /不定式/,
  },
  {
    id: 'absolute_construction',
    title: '独立主格结构（自带主语的非谓语 / with 复合结构）',
    shortTag: '独立主格',
    category: '非谓语与修饰',
    coreFormula: '（With +）名词/代词（自有小主语） + doing / done / to do / adj. / 介词短语',
    signals: [
      '逗号隔开一个「有自己独立名词主语、却没有有限谓语动词」的短句',
      '句首或句尾出现 `With + 名词 + doing/done/to do/adj./介词短语`',
    ],
    subtypes: [
      { name: '名词 + 分词 独立主格', pattern: 'Weather permitting / Time allowing / Budget cut...', note: '自带小主语，和主句主语不同！' },
      { name: 'with + 名词 + 宾补', pattern: 'with + n. + doing/done/to do/prep.', note: '最高频！「随着…… / 在……的情况下 / 由于…… / 带有……」' },
      { name: 'each + 分词/介短（补充）', pattern: '..., each carrying/focusing on...', note: '接在复数名词后逐一细说「其中每一个都……」' },
    ],
    howToSplit: [
      '发现逗号后冒出一个全新名词，但后面只跟了 `-ing / -ed / 介词短语` 没谓语：立刻确定它就是独立主格！',
      '心里面给这个结构补上一个连接词（「随着/因为/如果/当……」），把小名词当主语、分词当动词读通即可。',
    ],
    pitfalls: [
      '把 `With + 15-word complex noun + now shifting toward...` 当成普通介词短语卡死，其实 `now shifting toward...` 是名词的动作补语。',
      '漏看无 `with` 的独立主格（如 `Funding secured, the lab began trials`），不知道前面的 Funding 和后面 lab 怎么连。',
    ],
    translationRule: '按语境逻辑自由补连词「随着 / 在……背景下 / 由于 / 各自……」，单独翻译成一条干净中文小分句。',
    examples: [
      {
        en: 'With legacy contracts expiring at year-end, suppliers are racing to lock in multi-year deals.',
        breakdown: '独立主格 [With legacy contracts(小主) + expiring at year-end(小动作)] + 主句',
        zh: '随着旧合同将在年底到期，供应商们正争相锁定多年期协议。',
      },
      {
        en: 'Dozens of clinics submitted proposals, each highlighting different regional shortages.',
        breakdown: '主句 + 独立主格补充 [each(各自) + highlighting...(主动分词)]',
        zh: '数十家诊所提交了方案，每份方案都重点指出了不同的地区资源短缺问题。',
      },
    ],
    matchRegex: /独立主格|with复合|with\s*结构/i,
  },
  {
    id: 'prep_post_modifier',
    title: '介词短语后置修饰与长链连缀',
    shortTag: '介词后置',
    category: '非谓语与修饰',
    coreFormula: '中心名词（真主语/真宾语） + of A + in B + for C + regarding D...',
    signals: [
      '一个核心名词后面连续串联 2–4 个以上介词短语（of / in / for / on / with / by / toward）',
      '主语核心词与谓语之间隔了十几二十个词的介词短语链',
    ],
    subtypes: [
      { name: '多重 of 链', pattern: 'the A of B of C', note: '通常从后往前倒着挂：「C 的 B 的 A」，或拆动词顺译' },
      { name: '领域/对象限定链', pattern: 'n. + among/across + 人群 + in + 领域 + toward + 对象', note: '常见于社科论文开头，主语核心只有一个单数名词' },
      { name: '动词短语固定介词被拉开', pattern: 'attribute [长名词短语] to [原因]', note: '先扫出核心动词配对的尾巴介词（如 `attribute... to`、`prevent... from`）' },
    ],
    howToSplit: [
      '从句首找到**第一个还没遇上介词的光杆名词**——只有它才是真主语，谓语单复数全听它指挥！',
      '用小括号逐个圈出每一个「介词 + 名词短语」，明确每块是修饰前面的名词，还是修饰全句动作。',
    ],
    pitfalls: [
      '把紧挨谓语动词前的最后一个介词宾语误看成主语，不仅译错意思，还会看错指代。',
      '三个以上介词链如果全从右往左硬套「……的……的……」，中文会极其拗口！',
    ],
    translationRule: '不超过两个介词短语可「从右往左」倒挂成定语；超过三个则挑「关于/在……领域」前置成状语，或顺手把 `of` 后抽象名词动化顺译。',
    examples: [
      {
        en: 'A growing reluctance among young graduates to relocate for entry-level roles has reshaped regional hiring.',
        breakdown: '真主语：A growing reluctance；挂件：[among young graduates] + [to relocate for entry-level roles]；谓宾：has reshaped...',
        zh: '年轻毕业生越来越不愿为了初级岗位异地搬迁，这一趋势重塑了区域招聘格局。',
      },
      {
        en: 'Critics point to a lack of clarity in guidelines for algorithmic transparency across public agencies.',
        breakdown: '核心宾语：a lack of clarity + [in guidelines] + [for transparency] + [across agencies]',
        zh: '批评人士指出，公共机构在算法透明度指南方面缺乏清晰界定。',
      },
    ],
    matchRegex: /介词|后置定语|后置修饰/,
  },
  {
    id: 'parenthesis_split',
    title: '插入语与分隔结构（主谓/动宾分隔秒杀法）',
    shortTag: '插入/分隔',
    category: '非谓语与修饰',
    coreFormula: 'S ,【插入语 / 破折号 / 括号 / 非谓语】, V + O 或 V ,【插入评注】, O',
    signals: [
      '双逗号（`, ...,`）、双破折号（`— ... —`）或括号把一句完整话劈成两半',
      '常见短插入：however / therefore / it turns out / in effect / rather than / if any',
    ],
    subtypes: [
      { name: '主谓分隔插入', pattern: 'S, —/..., V', note: '先把双标点之间整块遮住跳过，直接让 S 连上 V 看清主干' },
      { name: '动词与宾语/从句被隔开', pattern: 'argue, despite fierce criticism, that...', note: '别被中间让步短语截断，往后找到 `that` 从句才是完整观点' },
      { name: '语气评注型插入语', pattern: '..., it seems / oddly enough / if anything, ...', note: '常暗藏作者嘲讽、转折修正（if anything = 不仅不……反而……）' },
    ],
    howToSplit: [
      '考场铁律「跳读遮挡法」：看到成对的逗号或破折号，用笔先画两条竖线把它框出来跳过！',
      '先把前后拼接读顺主谓宾，再回过头处理括号里的内容——你会发现长难句瞬间变短句。',
    ],
    pitfalls: [
      '在 `if anything / if at all / oddly enough` 这类短插入语卡壳，忘了 `if anything` 在考研阅读里是「不仅没……反而……」的强烈修正词。',
      '破折号有时候只有**一个**放句尾（`— meaning/namely...`），表补充解释或同位总结，不能当双破折号跳过。',
    ],
    translationRule: '短插入语可提到句首或放主谓之间；长破折号解释直接另起逗号或用括号/「即……」单独展开。',
    examples: [
      {
        en: 'The measure—though heralded by sponsors as a sweeping breakthrough—left core loopholes untouched.',
        breakdown: '跳过双破折号 [—though heralded...—]，主干瞬间变成：The measure left core loopholes untouched.',
        zh: '这项举措虽被提案方吹捧为全面突破，却对核心漏洞丝毫未动。',
      },
      {
        en: 'Remote schooling did not narrow achievement gaps; if anything, it widened disparities across zip codes.',
        breakdown: '插入修正语 if anything（不仅没有缩小，反而……）',
        zh: '远程教学并没有缩小成绩差距；恰恰相反，它拉大了不同邮区之间的差异。',
      },
    ],
    matchRegex: /插入语?|分隔|破折号|同位短语|评注/,
  },

  // ==================== 四、特殊句式（6） ====================
  {
    id: 'dummy_it',
    title: '形式主语与形式宾语（It 占位结构）',
    shortTag: '形式主语/宾语',
    category: '特殊句式',
    coreFormula: 'It is/was + adj./n. + (for sb.) to do / that从句；V + it + adj./n. + to do / that从句',
    signals: [
      '句首 `It + be/seem/appear + 形容词/名词/被动词 + to do / that从句`',
      '动词 `find / make / consider / think / deem / take` 后紧跟 `it + adj./n. + to do / that...`',
    ],
    subtypes: [
      { name: 'It 形式主语 + 不定式', pattern: 'It is crucial/common (for sb.) to do...', note: '真主语在 `to do`，it 不翻成「它」' },
      { name: 'It 形式主语 + that 从句', pattern: 'It is widely acknowledged/ironic that...', note: '先翻「人们普遍承认/颇具讽刺意味的是」，再顺接 that 内容' },
      { name: '形式宾语结构', pattern: 'find/consider/make + it + hard/possible + to do/that...', note: '直接按「发现/认为 [做某事] 是……的」顺译' },
      { name: '动词固定搭配带 it', pattern: 'take it for granted that... / owe it to sb. that...', note: 'take it for granted = 认为……理所当然' },
    ],
    howToSplit: [
      '见到句首 `It`，快速向后扫：`to do` 或 `that` 在哪，真主语就在哪！如果找不到后置真主语，才是代指上文的实词 it。',
      '记住检验形式主语 vs 强调句：`It is clear that...` 去掉 `It is` 和 `that` 变成 `Clear ...`，不成完整句，所以是形式主语。',
    ],
    pitfalls: [
      '误把形式主语里的 `it` 照字面翻成「它是重要的去做……」，典型扣分翻译腔。',
      '看到 `make it a rule to do` / `see to it that` 拆不开宾语和宾补结构。',
    ],
    translationRule: '句首 `It is + adj./n. + that` 多顺译成「（很/值得）……的是，……」或把真主语拉到句首做主语。',
    examples: [
      {
        en: 'Small municipalities often find it prohibitively expensive to upgrade aging water pipes alone.',
        breakdown: 'find(谓) + it(形宾) + prohibitively expensive(宾补) + [to upgrade...](真宾语)',
        zh: '小城市往往发现独自升级老化供水管道成本高昂到难以承受。',
      },
      {
        en: 'It remains uncertain whether voluntary pledges will translate into verifiable emissions cuts.',
        breakdown: 'It(形主) + remains uncertain + [whether voluntary pledges...](真主语从句)',
        zh: '自愿减排承诺能否转化为可核查的减排成果，目前仍不确定。',
      },
    ],
    matchRegex: /形式主语|形式宾语|虚主语/,
  },
  {
    id: 'inversion',
    title: '倒装结构（部分倒装 / 全部倒装 / 条件倒装）',
    shortTag: '倒装句',
    category: '特殊句式',
    coreFormula: '否定词 / Only+状语 / So... + 助动词/be/情态动词 + 主语 + 实义动词；方位词 + 谓语 + 真主语',
    signals: [
      '句首否定/半否定词：Never / Seldom / Rarely / Little / Hardly / Scarcely / Not only / By no means / In no way',
      '句首 `Only + 状语（介词短语/副词/when从句）`、`Not until...`（助动词放在主句前！）、地点状语放句首（全部倒装）',
    ],
    subtypes: [
      { name: '否定词前置部分倒装', pattern: 'Never / Seldom / Not only + 助动词 + S + V', note: 'Not only A but also B 只倒装前半句！' },
      { name: 'Only + 状语倒装', pattern: 'Only when/by/through/after... + 助动词 + S + V', note: 'Only 直接修饰主语时不倒装（如 Only experts know...）' },
      { name: 'Not until 倒装句', pattern: 'Not until [时间/从句] + 助动词 + 主句 S + V', note: '记住是主句倒装，从句不倒装！' },
      { name: '地点/表语前置全部倒装', pattern: 'Among/Behind/Equally vital + is/are/lie + 真主语', note: '主语往往巨长、还带定语从句，整体放到谓语后面去了' },
    ],
    howToSplit: [
      '碰到部分倒装，把「主语前面的助动词 `do/did/has/can/will`」放回主语后面，主谓结构立刻恢复原形！',
      '碰到 `Among these issues is...` 这类全部倒装，把 `is/are` 后面的超长名词拉回前面当真主语。',
    ],
    pitfalls: [
      '把 `Little did they know...` 翻成「他们几乎做了一点点去知道」，漏掉 `Little` 作否定词「几乎不知道/全然不知」！',
      '在 `Not until + 从句 + 倒装主句` 中找错主句谓语，或忘记主语其实被甩在全倒装动词后面。',
    ],
    translationRule: '还原成中文正常「主语 + 谓语」顺序顺译，并突出前置词带来的强烈语气（「绝不」「不仅」「只有……才……」「直到……才……」）。',
    examples: [
      {
        en: 'Not until independent audits exposed missing reserves did shareholders demand an overhaul.',
        breakdown: '前置 Not until 从句 + 主句部分倒装 did shareholders demand',
        zh: '直到独立审计揭露了准备金缺口，股东们才要求进行彻底整顿。',
      },
      {
        en: 'Equally troubling are subtle biases embedded in historical training datasets.',
        breakdown: '表语前置全部倒装：Equally troubling(表) + are(系) + subtle biases...(超长真主语)',
        zh: '同样令人担忧的是历史训练数据集中潜藏的隐性偏见。',
      },
    ],
    matchRegex: /倒装/,
  },
  {
    id: 'emphasis',
    title: '强调句与 do 强调谓语（It is... that / not... until）',
    shortTag: '强调句',
    category: '特殊句式',
    coreFormula: 'It is / was + 被强调成分（主/宾/状语） + that / who + 句子其余部分',
    signals: [
      'It is / was ... that / who ...（可强调时间状语、介词短语，甚至整段原因状从：`It is precisely because... that...`）',
      '谓语动词前面塞了一个突兀的 `do / does / did + 动词原形`（如 `did help`、`does raise`）',
    ],
    subtypes: [
      { name: '标准强调句', pattern: 'It is/was + X + that/who + 其余部分', note: '去掉 It is/was 和 that/who，剩下一句完全合法通顺的话！' },
      { name: 'not... until 强调句', pattern: 'It was not until A + that + B（不再倒装！）', note: '比倒装更常见，翻译同样是「直到 A 才 B」' },
      { name: '强调原因从句', pattern: 'It is precisely because... that...', note: '「正是因为……才……」考研论证核心句型' },
      { name: 'do / does / did 强调谓语', pattern: 'S + do/does/did + 动词原形', note: '翻作「确实 / 的确 / 真正」' },
    ],
    howToSplit: [
      '一秒验明正身：心里面把 `It is/was` 和 `that/who` 一起抹掉。剩下的部分如果能直接拼成完整英语，就是强调句；拼不成就不是！',
      '注意强调句里有时被强调部分里面还套了定语从句，要顺着找到最外面那层搭配 `It is` 的 `that`。',
    ],
    pitfalls: [
      '把 `It is only by... that...` 错当成定语从句或形式主语，翻不出「只有通过……才能……」的重点。',
      '看到 `It is clear that...` 和 `It is this clarity that helps...` 分不清谁是形式主语谁是强调句。',
    ],
    translationRule: '固定翻作「正是……（才 / 使得）……」，把被强调成分放在最显眼位置；`do + 原形` 务必译出「确实 / 的确」。',
    examples: [
      {
        en: 'It was not until grid operators modernized storage that solar surpluses stopped going to waste.',
        breakdown: 'not... until 强调句：去掉 It was 与 that 后 → operators modernized storage before/until surpluses stopped...',
        zh: '直到电网运营商升级了储能设施，过剩的太阳能电力才不再被白白浪费。',
      },
      {
        en: 'While incentives help, transparent feedback loops do sustain behavioral change over time.',
        breakdown: '谓语强调：do sustain（确实持续巩固）',
        zh: '虽然激励措施有所帮助，但透明的反馈机制确实能长期维持行为改变。',
      },
    ],
    matchRegex: /强调/,
  },
  {
    id: 'subjunctive',
    title: '虚拟语气（三式相反 / 倒装虚拟 / 含蓄虚拟 / should 省略）',
    shortTag: '虚拟语气',
    category: '特殊句式',
    coreFormula: '与过去相反：had done → would/could have done；无 if 倒装：Were / Had / Should + 主语',
    signals: [
      'would / could / might + have done（高能信号：事实恰好相反，作者常借此反讽或惋惜！）',
      '句首出现 `Had + S + done`、`Were + S + to do/adj.`、`Should + S + do`（省略了 if 的倒装条件）',
      '含蓄虚拟信号词：`without / but for / otherwise / or / in the absence of` + 主句 `would have done`',
      '建议要求命令动词/名词/形容词后用原形：`insist / suggest / recommend / demand / essential + (should) do`',
    ],
    subtypes: [
      { name: '与现在/将来事实相反', pattern: 'If S + did/were(to do), S + would/could do', note: '表达与当前现实相反的假设，或极小可能发生的事' },
      { name: '与过去事实相反', pattern: 'If S + had done, S + would/could have done', note: '考场最常考！表示「当时本该/原本会（但事实没有）」' },
      { name: '省 if 倒装虚拟', pattern: 'Had/Were/Should + S..., S + would...', note: '把 Had/Were/Should 还原成 `If S had/were/should...`' },
      { name: '含蓄虚拟 & 错综时间', pattern: 'Without X..., S would (now/have)...', note: '混合虚拟：从句用 `had done`（过去），主句用 `would be... now`（现在）' },
    ],
    howToSplit: [
      '阅读推理题遇到虚拟语气，一定要把「真实世界发生了什么」反推出来——作者说「要是当时更慎重就不会崩」，真实世界就是「当时太草率而且崩了」！',
      '看到 `suggest` 要分清两种义项：表「建议」时宾从用 `(should) do`；表「暗示/表明」时不用虚拟，正常跟各种时态！',
    ],
    pitfalls: [
      '看到句首 `Had policymakers realized...` 一脸懵，把它误认成疑问句（疑问句末尾有问号，这里句尾是句号且主句带 `would`）。',
      '看到 `without` + 正常主句时以为只是普通介短，看到后面 `would have collapsed` 才意识到是「要不是/如果没有……早就崩溃了」。',
    ],
    translationRule: '用「如果当时……本来会……」「要不是……恐怕早就……」「但愿当时……」准确译出非真实假设色彩。',
    examples: [
      {
        en: 'Had early trials included older patients, dosage risks would have surfaced months earlier.',
        breakdown: '省 if 倒装与过去相反虚拟 [If early trials had included...] + 主句 [would have surfaced...]',
        zh: '如果早期临床试验纳入了老年患者，剂量风险本会在几个月前就暴露出来。',
      },
      {
        en: 'Without cross-border data sharing, small labs could hardly replicate these benchmarks today.',
        breakdown: '含蓄虚拟：Without...(假使没有) + 主句与现在相反 could hardly replicate today',
        zh: '如果没有跨境数据共享，如今的小型实验室几乎不可能复现这些基准测试。',
      },
    ],
    matchRegex: /虚拟/,
  },
  {
    id: 'parallel_ellipsis',
    title: '平行并列与状语省略（长句断层修复术）',
    shortTag: '并列与省略',
    category: '特殊句式',
    coreFormula: 'A and / or / but / rather than B（词性/句法完全对称）；连词 + doing/done（省略 S+be）',
    signals: [
      '看到 `and / or / but / as well as / not... but... / rather than` 时，常因前面插了定语从句导致不知它连接谁',
      '连词 `when / while / though / if / once / unless` 后面不接主谓，直接甩出 `-ing / -ed / adj.`',
    ],
    subtypes: [
      { name: '跨长定语的并列宾从/谓语', pattern: 'V1 + [长定语] and + V2 / that S+V and that S2+V2', note: '规则：**先看 `and` 右边第一词是什么词性，再回左边找同一层级的兄弟**' },
      { name: 'A rather than B 取舍结构', pattern: 'choose A rather than B / rather than doing', note: '明确肯定 A、否定 B（翻「是 A 而不是 B / 与其 B 不如 A」）' },
      { name: '状语从句省略 S+be', pattern: 'When/If/Once/Though + (S is/are) + done/doing/adj.', note: '括号内省略的主语必与主句主语完全相同' },
      { name: '比较后省略谓语助动词', pattern: '...faster than anyone expected (them to do)', note: '遇到 `as expected` / `if necessary` / `than before` 自然补全' },
    ],
    howToSplit: [
      '【平行结构三步法】① 找并列连词（and/or/but/not only...but also）；② **先往右看第一项**确定词性（名词词组 / 动词 / 介词短语 / 完整从句）；③ 再回左边找「语法词性完全一致」的兄弟对齐！',
      '支持四类平行：多个名词并列主宾、多个动词并列谓语、多个介词短语并列修饰、多个句子（或 `that` 从句）并列；注意「无并列连词、直接靠逗号连排」的平行结构。',
      '见到 `When asked why...`、`Unless properly funded...`，立刻心理还原成 `When [主句主语] was/were asked...`。',
    ],
    pitfalls: [
      '把并列宾语误解为后面的并列分句（例如「requires patience, funding that spans years, and leadership」里其实只是三个名词并列：`patience`、`funding`、`leadership`）。',
      '看到 `While helpful, the tool...` 卡住，其实是 `While [the tool is] helpful` 的省略让步！',
    ],
    translationRule: '并列项保持中文对称工整；状语从句省略处自然补出主语或按习惯译成「一旦收到质疑」「如果有必要」。',
    examples: [
      {
        en: 'The program seeks to stabilize grid prices, encourage storage investment, and cushion rural households.',
        breakdown: 'seeks 后接三个并列不定式：to stabilize... / (to) encourage... / and (to) cushion...',
        zh: '该项目旨在稳定电网价格、鼓励储能投资，并为农村家庭提供缓冲保护。',
      },
      {
        en: 'Once calibrated against local dialects, voice models outperform legacy systems by a wide margin.',
        breakdown: '状语省略 [Once (they are) calibrated...] + 主句 voice models outperform...',
        zh: '一旦针对地方方言完成校准，语音模型的表现就会大幅超越旧系统。',
      },
    ],
    matchRegex: /并列|平行|省略/,
  },
  {
    id: 'comparison',
    title: '比较结构、倍数与考研特殊比较习语',
    shortTag: '比较与倍数',
    category: '特殊句式',
    coreFormula: 'more... than / less... than / as... as / no more... than / the more..., the more...',
    signals: [
      'more A than B（常不是数量对比，而是「与其说是 B，不如说是 A」）、less A than B',
      '高频死穴短语：`no more than` / `not more than` / `no less than` / `as much... as...`',
    ],
    subtypes: [
      { name: '定性取舍 more A than B', pattern: 'is more A than B / stems less from A than from B', note: '肯定后强调的这头（more 后面那项 / less...than 后面那项）' },
      { name: 'no more... than 否定两边', pattern: 'A is no more adj. than B (is)', note: '「A 和 B 一样都不……」！（考研英一传统杀手锏）' },
      { name: 'not so much A as B', pattern: 'not so much A as B', note: '固定译法：「与其说是 A，不如说是 B」（重点在 B！）' },
      { name: '越……越…… & 倍数', pattern: 'The + 比较级..., the + 比较级...；N times as adj. as / N times more than', note: '倍数小心区分净增还是总量，直译「是……的几倍」最稳' },
    ],
    howToSplit: [
      '切分比较句先在 `than / as` 处画一条竖线，把左边对比项 A 和右边对比项 B 对齐，别忘了看右边有没有用 `that / those / did` 替代重复词！',
      '记住口诀：`no + 比较级` 强调「语气否定/一样少」（no more than = 仅仅）；`not + 比较级` 纯粹讲数值边界（not more than = 不超过/至多）。',
    ],
    pitfalls: [
      '看到 `more than + 数词/名词` 只知道「比……多」，忘了在动词/形容词前 `more than` = 「非常/远远不止」（e.g. `more than happy` / `more than mere tools`）。',
      '把 `no more... than...` 错译成「A 比 B 不多」，彻底丢失两边全否的感情色彩！',
    ],
    translationRule: '重点结构套固定成语译法：`not so much A as B` →「与其说 A，不如说 B」；`no more... than...` →「正如 B 不……一样，A 也并不……」。',
    examples: [
      {
        en: 'The delay reflects not so much technical hurdles as sluggish coordination between agencies.',
        breakdown: 'not so much [technical hurdles] as [sluggish coordination...]',
        zh: '这一延误与其说是源于技术障碍，不如说是源于机构间协调迟缓。',
      },
      {
        en: 'Raw data is no more insight than piles of bricks are a finished cathedral.',
        breakdown: 'no more A than B（A 和 B 一样都不……）',
        zh: '正如一堆砖块算不上建成的大教堂一样，原始数据本身也称不上洞察。',
      },
    ],
    matchRegex: /比较|倍数|倍數|the more/,
  },

  // ==================== 五、语义逻辑与陷阱（2） ====================
  {
    id: 'negation',
    title: '否定陷阱：部分否定、否定转移与隐含否定',
    shortTag: '否定陷阱',
    category: '语义逻辑与陷阱',
    coreFormula: '全称词 + not = 部分否定；隐含否定词(far from/fail/but for/anything but) + 肯定词 = 强烈否定',
    signals: [
      'all / both / every / always / entirely 与 not 出现在同一句 → 绝不是「全部不」，而是「并非都」',
      '不含 not 的隐含否定：`fail to`、`hardly / scarcely / seldom`、`far from`、`free from`、`immune to`、`anything but`、`too... to`',
    ],
    subtypes: [
      { name: '部分否定', pattern: 'All / Both / Every / Always + not', note: '翻作「并非所有都…… / 不全都是……」' },
      { name: '全部否定词', pattern: 'none / neither / never / no longer / nothing', note: '这些词才真的把范围降到 0%' },
      { name: '隐含否定短语', pattern: 'anything but / far from / short of / fail to', note: 'anything but = 绝非；nothing but = 仅仅/只不过（一词之差！）' },
      { name: '双重否定表强肯定', pattern: 'cannot... too / not without / no less than / not fail to', note: '负负得正：越负越肯定，表达作者强烈态度' },
    ],
    howToSplit: [
      '做考研阅读细节/推断题时，把题句里的「显性否定（not/no）」和「隐性否定（fail/far from/anything but/hardly/little）」全圈出来算清奇偶数！',
      '记住最毒的一对对比：`nothing but` = only（只有/仅仅）；`anything but` = never/not at all（绝不/根本不是）。',
    ],
    pitfalls: [
      '细节判断题看到原文说 `Not every user welcomes...`（并非所有都欢迎），选了干扰项里的 `All users oppose...` 或 `No user welcomes...`（全都不），中了部分否定改全否的坑！',
      '否定转移：`I don’t think it works` 或 `fail to see why...` 里把否定误挂到局部动词。',
    ],
    translationRule: '部分否定一律译「并非所有/并不总是」；双重否定可按强调肯定顺译（「并非没有……」「再怎么……也不为过」）。',
    examples: [
      {
        en: 'Metrics of engagement are anything but reliable proxies for genuine student comprehension.',
        breakdown: 'anything but = 绝非 / 根本不是（隐含否定，绝不能译成「任何事除了」）',
        zh: '参与度指标绝非衡量学生真正理解程度的可靠替代标准。',
      },
      {
        en: 'Not every efficiency gain translates into durable consumer savings.',
        breakdown: 'Not every... = 部分否定（有的转化了，有的没有）',
        zh: '并非每一项效率提升都能转化为持久的消费者实惠。',
      },
    ],
    matchRegex: /否定|双重否定|部分否定|anything but|far from/,
  },
  {
    id: 'agreement_reference',
    title: '长句防错：主谓一致与长距离指代回溯',
    shortTag: '主谓一致与指代',
    category: '语义逻辑与陷阱',
    coreFormula: '就远一致(as well as / rather than) vs 就近一致(not only...but also)；指代链(this/such/which/the former)',
    signals: [
      '主语后跟 `as well as / along with / together with / rather than + 名词` 时，谓语只看最前面那个主语！',
      '考研阅读和新题型最爱的指代词：`such + n.`、`this trend`、`the former / the latter`、`they`',
    ],
    subtypes: [
      { name: '就远一致连接词', pattern: 'A, as well as / along with / rather than B, + V(看A)', note: 'B 被逗号视为附加成分，谓语单复数听 A 的' },
      { name: '就近一致连词', pattern: 'neither A nor B / either A or B / not only A but also B + V(看B)', note: '哪个靠近谓语听哪个的' },
      { name: 'the number of vs a number of', pattern: 'the number of(单数) vs a number of(复数)', note: '前者指「……的数量」（谓单），后者指「许多」（谓复）' },
      { name: '跨句指代回溯', pattern: 'this / such / it / that / they / the former... the latter', note: '考研词句含义题直接考某个 `it / they / such` 具体指代上文哪一块' },
    ],
    howToSplit: [
      '一旦遇上代词或 `such + 概括名词`（如 `such practices`、`this shift`），立刻从当前句首往上一句末尾倒着找，在同数（单/复）、同属性名词中锁定唯一指代对象！',
      '记住在主干 `S, as well as B, V` 里先划掉 `, as well as B,`，主谓一致和句意重点都在 `S` 上。',
    ],
    pitfalls: [
      '指代错位张冠李戴：上一句同时出现两个复数名词，下句用 `they` 时，90% 继续承接上一句的「主语」或最近聚焦核心对象，而不是随便挑一个名词。',
      '把 `the former... the latter...` 记反（former = 前者，latter = 后者；later 才是时间更晚）。',
    ],
    translationRule: '英文代词在译文中为求清晰可酌情「还原成具体名词」；`this/such + 抽象词` 常译作「这种做法 / 上述转变」。',
    examples: [
      {
        en: 'Strict oversight, rather than voluntary pledges, remains essential to curbing greenwashing.',
        breakdown: '主语为 Strict oversight（单数），rather than... 为就远不看，谓语用 remains',
        zh: '要遏制“漂绿”行为，关键在于严格监管，而不是自愿承诺。',
      },
      {
        en: 'Rural clinics face physician shortages and aging equipment; the latter often forces referrals to distant cities.',
        breakdown: 'the latter = aging equipment（设备老化，单数，故动词用 forces）',
        zh: '农村诊所面临医生短缺和设备老化问题，而后者往往迫使患者被转诊到遥远的城市。',
      },
    ],
    matchRegex: /主谓一致|就近|就远|指代|former|latter/,
  },

  // ==================== 六、长难句拆解心法（5） ====================
  {
    id: 'split_by_punctuation',
    title: '断开长难句①：标点断句法（逗号 / 冒号 / 分号 / 引号）',
    shortTag: '断开①：标点',
    category: '长难句拆解心法',
    coreFormula: '标点断开前提：标点前后必须接入独立分句或完整修饰块，不能在单纯列举短语处乱断',
    signals: [
      '「逗号 + 连词」（`, but / , and / , while / , which`）是全句最清晰的第一刀断点',
      '冒号 `:` = 等号（抽象 → 具体解释）；分号 `;` = 并列分句；双逗号/双破折号 = 补充插注（非主干）；引号 `""` = 引用、反语或语义转移',
    ],
    subtypes: [
      { name: '逗号 + 连词（一刀切断）', pattern: 'Clause A, but/yet/so/which Clause B', note: '先以标点断开成两件事，再往每个分句内部继续找从句连接词' },
      { name: '冒号 = 等号（解题密钥）', pattern: '抽象结论 : 具体解释细节', note: '阅读题遇到不认识的抽象句，直接读冒号后面的具体解释，意思完全等价！' },
      { name: '分号（平等并列）', pattern: '句子 A ; 句子 B', note: '等价于 `.` 加上 `and`，前后地位平等、逻辑紧密呼应' },
      { name: '引号（反语与语义转移）', pattern: '“normal word”', note: '考研阅读里加引号的常见词往往在讽刺、反着说或有专指语义，绝对别按字面直译！' },
    ],
    howToSplit: [
      '拿到长难句第一眼别急着从左往右翻译，先扫全句的「分号、冒号、破折号、逗号+连词」，一刀切成几段独立短句。',
      '记住例外：如果逗号只是用来代替 `and` 并列列举几个名词短语（如 `A, B, and C`），这里不是句间断开点，要先把它们捆成一个大主语或大宾语！',
    ],
    pitfalls: [
      '见到单个逗号就以为前面全是一句、后面全是一句，忘了双逗号之间往往是中间插进来的同位语或非谓语。',
      '阅读定位到带引号的词，直接选字面最常用意思，中了引号反语设错圈套。',
    ],
    translationRule: '冒号与分号在中文译文里可直接沿用冒号/分号或补成「也就是说」「同时/另一方面」；带引号的词保留引号或翻出反讽意味。',
    examples: [
      {
        en: 'The idea is intuitively compelling, but it fails to explain how rumors actually spread.',
        breakdown: '一刀切在 `, but`：前半主句 + 后半转折主句（内部再用 `how` 切出宾语从句）',
        zh: '这个想法凭直觉看颇具说服力，但它未能解释谣言究竟是如何传播的。',
      },
      {
        en: 'The court drew a sharp line: platforms may rank content, yet they cannot shield algorithmic pricing from antitrust review.',
        breakdown: '冒号后整段具体解释前面抽象主旨 drew a sharp line；分句内部再用 `, yet` 断开',
        zh: '法院划下了一条清晰界线：平台可以对内容进行排序，但不能让算法定价逃脱反垄断审查。',
      },
    ],
    matchRegex: /标点|冒号|分号|逗号断句|引号反语/,
  },
  {
    id: 'split_by_conjunctions',
    title: '断开长难句②：连接词断句法（从哪起、到哪止）',
    shortTag: '断开②：连接词',
    category: '长难句拆解心法',
    coreFormula: '从连接词开始 → 一直到「标点 / 下一个连接词 / 第二个谓语动词前」为止，就是完整从句！',
    signals: [
      '句中没有标点时，从属连词 / 关系词（that / which / who / when / although / if / because）就是天然剪刀',
      '同一个长句里接连出现多个连接词且没有标点隔开，靠找「第二个谓语」精准收尾',
    ],
    subtypes: [
      { name: '止于「标点」', pattern: '...that/when 从句 , 主句...', note: '从连接词起，撞到逗号/分号/句号立刻收口' },
      { name: '止于「下一个连接词」', pattern: '...[连接词1 + 谓1] [连接词2 + 谓2]', note: '撞到下一个从句或并列连词前立刻收口' },
      { name: '止于「第二个谓语前」', pattern: '[主语 + 连接词 + 谓1 + ...] 谓2...', note: '主语后插了无逗号从句！从连接词开始数，在主句谓语 `谓2` 之前全部括起来！' },
    ],
    howToSplit: [
      '在长句中圈出所有从句引导词（that / which / who / where / when / although / because 等），每个圈都是一个从句起点。',
      '从每个起点往右找「三种终点」（标点 / 下个连接词 / 第二个谓语前），立刻把整个从句用括号框死，剩下的部分就是主句！',
      '遇到 `-ed` 结尾词犹豫它算不算谓语时，问一句：**前面名词能主动做出这个动作吗？** 论文（papers）自己不能“发表（published）”或“提出（proposed）”→ 那 `-ed` 是非谓语被动定语，不算谓语动词！',
    ],
    pitfalls: [
      '把非谓语 `-ed` 当成有限谓语动词，结果提前收口，导致真正的主句谓语落单。',
      '遇到主语后紧跟长定语从句且没有结尾逗号时，一路读晕找不到主句谓语从哪里冒出来。',
    ],
    translationRule: '用连接词收口括号把每个小分句切干净后再翻译，括号内先译或后拆，主句主谓永远不会串台。',
    examples: [
      {
        en: 'Concerns that witnesses might exaggerate claims to secure verdicts were eventually raised by the panel.',
        breakdown: '连接词 that 起 → 直到第二个有限谓语 were raised 之前收口 → 括号内全是同位语从句修饰 Concerns',
        zh: '关于证人可能会为确保胜诉而夸大陈述的担忧，最终由专家组提了出来。',
      },
      {
        en: 'Ever since strict audits were introduced five years ago, municipal borrowing has slowed noticeably.',
        breakdown: 'Ever since 起 → 止于逗号 `,` 处收口 → 后面就是主句 municipal borrowing has slowed...',
        zh: '自从五年前引入严格审计以来，市政举债速度明显放缓。',
      },
    ],
    matchRegex: /连接词断句|第二.*谓语|收口/,
  },
  {
    id: 'split_by_subject_verb',
    title: '断开长难句③：无连接词怎么办？「主谓模型」断句法',
    shortTag: '断开③：主谓模型',
    category: '长难句拆解心法',
    coreFormula: '「主谓-主谓」模型（中间省略了 that）；「主-[主谓]-谓」模型（名词+主谓 = 省略关系词定从）；找时先找从句，看时先看主句',
    signals: [
      '一个句子里明显有两套「主语 + 谓语」，中间却一个标点、一个连接词都没有！（引导词 that/which 被省略了）',
      '句首或动词后直接出现「名词 + 另一个名词/代词 + 谓语动词」（e.g. `The rule firms follow harms...`）',
    ],
    subtypes: [
      { name: '模型一：主谓 + 主谓（宾从省 that）', pattern: 'S1 + V1 + (that) S2 + V2', note: 'e.g. `It hoped they would learn...` 在第二个主语前切一刀' },
      { name: '模型二：主 + [主谓] + 谓（定从省 which/that）', pattern: 'S1 + [S2 + V2] + V1', note: '**铁律：遇到「名词 + 主谓」，就是省略关系词的定语从句！往前翻「……样的 + 名词」**' },
      { name: '主谓双层套娃', pattern: 'S1 + V1 + N + [S2 + V2]', note: '如 `This is the solution policymakers proposed`，N 后面 [policymakers proposed] 修饰 N' },
    ],
    howToSplit: [
      '【考场三大攻略】① 断开长难句**只数有限谓语动词**，坚决不数非谓语动词（doing/done/to do）！',
      '② 剖析结构时「**找时先找从句，看时先看主句**」：先把 [主谓] 括号标出，然后跨过括号直接读外面的大主句。',
      '③ 一旦见到「`名词 + 名词/代词 + 动词`」，无需思考直接翻作「`（后者动词）……的 + 前面那个名词`」！',
    ],
    pitfalls: [
      '因为句子里没看见 `which / that`，卡在 `The books students read shape...` 上以为是语法错句，其实 `[students read]` 修饰 `books`，主谓是 `books shape`！',
      '把非谓语也当谓语去套「主谓-主谓」模型，白白切碎了简单句。',
    ],
    translationRule: '「名词 + 主谓」结构百分百前置译作「……的+名词」；外大主句内小从句先把内括号译成定语再连外面谓语。',
    examples: [
      {
        en: 'The concessions unions won last autumn may prove harder to preserve as automation spreads.',
        breakdown: '主-[主谓]-谓模型：The concessions [unions won last autumn]（定从省 that） + may prove（大主句谓语）',
        zh: '去年秋天工会争取到的让步条款，随着自动化的普及，可能会越来越难以保住。',
      },
      {
        en: 'Researchers hoped the trials would clarify how dietary shifts reshape gut immunity.',
        breakdown: '主谓-主谓模型：Researchers hoped + [that 省略] the trials would clarify + [how...]（宾从套宾从）',
        zh: '研究人员此前希望这些试验能够阐明饮食结构变化如何重塑肠道免疫力。',
      },
    ],
    matchRegex: /主谓模型|主主谓谓|省略关系词|接触从句/,
  },
  {
    id: 'simplify_long_sentence',
    title: '简化长难句：「两步分析法」去修饰抓主干',
    shortTag: '简化与两步法',
    category: '长难句拆解心法',
    coreFormula: '长难句 —(一、断开成多个简单句)→ 简单句 —(二、划掉修饰抓核心主干)→ 读懂一件事的核心',
    signals: [
      '已经用标点、连接词把句子拆成好几小段了，但某一段简单句自身还是长达二三十个词、死活抓不住中心',
      '核心名词语周围层层包裹着「限定词 / 形容词 / 副词 / 介词短语 / 非谓语 / 插入同位语」',
    ],
    subtypes: [
      { name: '第一步：全句断开', pattern: '标点（，：；） + 连接词（that/which/...） + 主谓模型', note: '把「多件事」拆成一个个独立简单小句' },
      { name: '第二步：剔除六大修饰壳', pattern: '去限定词/形副 → 去介词链 → 去非谓语 → 去插入同位语', note: '只保留「名词(主语) + 核心动词(谓语) + 名词/形容词(宾/表)」' },
      { name: '回贴翻译法', pattern: '主干译稳 → 定语/状语按中文习惯挂回主干', note: '核心主干没翻歪，整道翻译/阅读定位题就已经保住 80% 分数' },
    ],
    howToSplit: [
      '「两步分析法」流程：① 先用标点/连词/主谓切出每条小分句；② 对最难的主句逐项划掉介词短语、形容词副词、分词和插入语，露出一句极简「主+谓+宾」。',
      '验证主干是否抓对：划剩下来的核心词拿出来能独立成一句完整白话文，且时态语态和原文完全一致。',
    ],
    pitfalls: [
      '第一步没断开就直接逐词往后硬简化，结果把从句里的宾语简化进主句了。',
      '简化时顺手把否定副词（never / hardly / rarely / fail to）也给删掉了——核心否定开关永远保留在主干上！',
    ],
    translationRule: '主干骨架直白翻清后，再将划掉的修饰小块按照「时间/条件在前，定语挂名词前或拆成后置分句」逐步贴回。',
    examples: [
      {
        en: 'The interaction between shared and competing beliefs about emerging science ultimately transforms an individual claim into a credible discovery.',
        breakdown: '去修饰后核心主干：The interaction transforms a claim into a discovery.（中间介词链 between... / about... 全作定语修饰 interaction）',
        zh: '关于新兴科学的共识性观点与竞争性观点之间的碰撞交锋，最终会将个人提出的论断转化为可信的科学发现。',
      },
      {
        en: 'The coming of age of the postwar baby boom and an entry of women into the labor market have severely limited job prospects for teenagers.',
        breakdown: '并列主语核心：[The coming of age] and [an entry] + 核心谓宾：have limited prospects.',
        zh: '战后婴儿潮一代的成年以及女性进入劳动力市场，严重压缩了青少年的就业前景。',
      },
    ],
    matchRegex: /简化长.*句|两步分析法|去修饰/,
  },
  {
    id: 'nested_split_structures',
    title: '特殊长难句：分裂结构与多层嵌套结构',
    shortTag: '分裂与嵌套',
    category: '长难句拆解心法',
    coreFormula: '分裂结构 = 把插进去或甩到后面的成分「抽离还原成连贯句」；嵌套结构 = 从外向内逐层剥洋葱',
    signals: [
      '主语和谓语中间被硬生生插入「同位语 / 双标点插入语 / 修饰从句」（插入式分裂）',
      '为避免头重脚轻，把超长的同位语从句/定语从句直接甩到主句谓语动词后面（后移式分裂，e.g. `no systematic evidence [that...] was found`）',
      '主句里嵌着从句 A，从句 A 的末尾名词又带着从句 B，甚至再嵌套从句 C（嵌套结构，常达 3–4 层）',
    ],
    subtypes: [
      { name: '① 插入式分裂结构', pattern: 'S, [同位语/插入语/从句], V+O', note: '先抽掉中间插入块，让「主 + 谓」无缝接头' },
      { name: '② 从句后移式分裂', pattern: '抽象名词 + 谓语(不及物/被动) + [被后移的 that 从句]', note: '如 `Evidence emerged that...` / `Concerns were raised that...`，还原回名词后理解' },
      { name: '③ 多层嵌套结构', pattern: '主句 → (连词1 从句1 → (连词2 从句2 → (连词3 从句3)))', note: '**口诀：从外往内一层一层剥，绝对不要从最里面倒着看**' },
    ],
    howToSplit: [
      '处理「分裂结构」：看到主谓之间隔开太远，拿括号把插入部分提出来放一边，先把前半段+后半段拼接成一条顺滑主句。',
      '处理「多层嵌套」：先读透最外层主干，确定大致话题；再看第一层连接词谁修饰谁，依次剥进第二层、第三层。',
    ],
    pitfalls: [
      '遇上三层嵌套句直接放弃，或只看懂最末尾一个定语从句、却以为那是全句中心思想（阅读细节题最爱拿深层从句干扰外层主干）。',
      '看到 `no evidence that... was found` 找不到 `was found` 的主语，其实前面那一串 `that...` 全被包在 `evidence` 里了。',
    ],
    translationRule: '分裂插注短可放句中、长则切出；三层以上嵌套务必「顺拆短句」，每一层连接词处换用「这 / 该 / 其中 / 而这……」接龙顺译。',
    examples: [
      {
        en: 'Contrary to early records, no systematic evidence that variations in lighting drove productivity was ever uncovered.',
        breakdown: '主谓分裂：no systematic evidence ... was ever uncovered（中间插入长同位语从句 [that variations... drove productivity]）',
        zh: '与早期记载相反，人们从未发现任何系统性证据表明照明变化推动了生产率提升。',
      },
      {
        en: 'The breakthrough was led by Chomsky, who argued that children inherit a capacity that dictates how grammar evolves.',
        breakdown: '三层嵌套：主句(led by Chomsky) → ①定从(who argued) → ②宾从(that children inherit...) → ③定从(that dictates) → ④宾从(how grammar evolves)',
        zh: '这一突破由乔姆斯基引领，他认为儿童天生具备一种能力，而这种能力决定了语法如何演变。',
      },
    ],
    matchRegex: /分裂结构|嵌套|后移|套娃/,
  },
];

export const GRAMMAR_TOPIC_BY_ID: Record<string, BuiltinGrammarTopic> = Object.fromEntries(
  BUILTIN_GRAMMAR_TOPICS.map((t) => [t.id, t])
);

/** 兼容上一版 14 专题 ID，确保历史笔记不会丢失或打不开 */
export const LEGACY_GRAMMAR_ID_ALIAS: Record<string, string> = {
  noun_clause: 'subject_object_clause',
  adverbial_clause: 'adverbial_concession_contrast',
  non_finite: 'participle_gerund',
};

/**
 * 将 AI 拆句生成的任意成分名、#标签、或旧版 ID 精确映射到 30 个核心语法专题之一。
 * 若是「核心主干 / 主谓宾」返回 null（弹窗中展示「抓主干通用法」并可独立记笔记）。
 */
export function resolveGrammarTopic(roleOrTag: string): BuiltinGrammarTopic | null {
  const s = (roleOrTag || '').trim();
  if (!s) return null;

  const aliased = LEGACY_GRAMMAR_ID_ALIAS[s];
  if (aliased && GRAMMAR_TOPIC_BY_ID[aliased]) return GRAMMAR_TOPIC_BY_ID[aliased];
  if (GRAMMAR_TOPIC_BY_ID[s]) return GRAMMAR_TOPIC_BY_ID[s];

  const exactTag = BUILTIN_GRAMMAR_TOPICS.find((t) => t.shortTag === s || t.title === s);
  if (exactTag) return exactTag;

  // 精细路由，优先匹配最具体的成分名
  if (/独立主格|with\s*结构/i.test(s)) return GRAMMAR_TOPIC_BY_ID.absolute_construction;
  if (/不定式/.test(s)) return GRAMMAR_TOPIC_BY_ID.infinitive;
  if (/非谓语|分词|动名词|伴随状语/.test(s)) return GRAMMAR_TOPIC_BY_ID.participle_gerund;
  if (/定语从句|非限制性定语|关系代词|关系副词/.test(s))
    return GRAMMAR_TOPIC_BY_ID.attributive_clause;
  if (/同位语|表语从句/.test(s)) return GRAMMAR_TOPIC_BY_ID.appositive_predicative_clause;
  if (/主语从句|宾语从句|名词性?从句/.test(s)) return GRAMMAR_TOPIC_BY_ID.subject_object_clause;
  if (/让步|对比状语|whereas/.test(s)) return GRAMMAR_TOPIC_BY_ID.adverbial_concession_contrast;
  if (/条件|时间状语|unless|until/.test(s)) return GRAMMAR_TOPIC_BY_ID.adverbial_condition_time;
  if (/原因状语|结果状语|目的状语|因果/.test(s))
    return GRAMMAR_TOPIC_BY_ID.adverbial_cause_result_purpose;
  if (/状语/.test(s)) return GRAMMAR_TOPIC_BY_ID.adverbial_concession_contrast;
  if (/嵌套|分裂结构|后移/.test(s)) return GRAMMAR_TOPIC_BY_ID.nested_split_structures;
  if (/主谓模型|主主谓谓|省略关系词|接触从句/.test(s))
    return GRAMMAR_TOPIC_BY_ID.split_by_subject_verb;
  if (/标点|冒号|分号/.test(s)) return GRAMMAR_TOPIC_BY_ID.split_by_punctuation;
  if (/连接词断句|第二.*谓语/.test(s)) return GRAMMAR_TOPIC_BY_ID.split_by_conjunctions;
  if (/简化|两步分析法/.test(s)) return GRAMMAR_TOPIC_BY_ID.simplify_long_sentence;
  if (/限定词|形容词|副词/.test(s)) return GRAMMAR_TOPIC_BY_ID.determiners_adj_adv;
  if (/插入|分隔|破折号/.test(s)) return GRAMMAR_TOPIC_BY_ID.parenthesis_split;
  if (/形式主语|形式宾语/.test(s)) return GRAMMAR_TOPIC_BY_ID.dummy_it;
  if (/倒装/.test(s)) return GRAMMAR_TOPIC_BY_ID.inversion;
  if (/强调/.test(s)) return GRAMMAR_TOPIC_BY_ID.emphasis;
  if (/虚拟/.test(s)) return GRAMMAR_TOPIC_BY_ID.subjunctive;
  if (/被动语态|无灵主语/.test(s)) return GRAMMAR_TOPIC_BY_ID.passive_voice;
  if (/情态/.test(s)) return GRAMMAR_TOPIC_BY_ID.modal_verbs;
  if (/时态|完成时/.test(s)) return GRAMMAR_TOPIC_BY_ID.tense_aspect;
  if (/主谓一致|指代|former|latter/.test(s)) return GRAMMAR_TOPIC_BY_ID.agreement_reference;
  if (/否定/.test(s)) return GRAMMAR_TOPIC_BY_ID.negation;
  if (/并列|平行|省略/.test(s)) return GRAMMAR_TOPIC_BY_ID.parallel_ellipsis;
  if (/比较|倍数/.test(s)) return GRAMMAR_TOPIC_BY_ID.comparison;
  if (/介词|后置定语|后置修饰/.test(s)) return GRAMMAR_TOPIC_BY_ID.prep_post_modifier;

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
