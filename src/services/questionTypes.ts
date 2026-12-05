/**
 * 题型：把 2000+ 道题归到「做法不同」的少数几类上
 *
 * 为什么是封闭集、为什么不用 AI 现场判：
 *   题型是**统计的分组键**。分组键必须稳定、离线、零延迟，否则「我的战绩」每次看都不一样，
 *   就等于没有战绩。AI 只在 P3 用来补标少量疑难，不参与主链路。
 *
 * 分类原则：一个类必须对应**一套不同的动作**。如果两类题的做法一样，就应该合并——
 * 所以「细节题」被拆成「补全」和「是非」：前者定位一处，后者四项分头验。
 */
import type { SectionType } from '@/types/exam';

export type QuestionTypeId =
  // 阅读 / 听力共用九类
  | 'gist'
  | 'detail_fill'
  | 'detail_judge'
  | 'inference'
  | 'word_sense'
  | 'attitude'
  | 'view_holder'
  | 'example'
  | 'cause'
  // 非阅读模块：题型即模块
  | 'cloze'
  | 'banked_cloze'
  | 'match'
  | 'translation'
  | 'writing';

export type QuestionModule = 'reading' | 'cloze' | 'match' | 'translation' | 'writing';

export interface QuestionTypeMeta {
  id: QuestionTypeId;
  /** 四字以内，做 chip 用 */
  label: string;
  /** 一个字的记号，紧凑场合用 */
  mark: string;
  module: QuestionModule;
  /** 一句话说清这类题到底在考什么 */
  essence: string;
  /** 一眼识别该题型的题干/位置标志 */
  signals: string[];
  /** 做法，按顺序执行 */
  tactic: string[];
  /** 最常见的一种设错方式 */
  trap: string;
  /** 考场一句话核心口诀 */
  mantra: string;
  /** chip 配色（Tailwind 类名，深浅色模式都可读） */
  tone: string;
}

export const QUESTION_TYPE_META: Record<QuestionTypeId, QuestionTypeMeta> = {
  gist: {
    id: 'gist',
    label: '主旨大意',
    mark: '旨',
    module: 'reading',
    essence: '考全文或全段在讲什么，不是某一个细节。',
    signals: [
      '题干出现 main idea / best title / primary purpose / mainly discuss',
      '通常放在第 5 题（压轴）或直接问某一段的 best summary',
    ],
    tactic: [
      '串读各段首句 + 首段末句（注意转折词 but / however 后的中心句），先自己概括出「作者核心在说啥」。',
      '寻找文中高频复现的核心名词（主题词），正确选项几乎必带主题词或其同义概括。',
      '同时做双向排除：只覆盖某一段细节的（以偏概全）排除；概念过大无中生有的排除。',
      '若四个选项都在说同一件事，选态度方向与末段/转折处一致的那个。',
    ],
    trap: '把高频细节词或例子里的名词拼成一个听着很像总括的选项，其实只覆盖了中间一段。',
    mantra: '首末转折串主干，以偏概全与过宽统统砍。',
    tone: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  },
  detail_fill: {
    id: 'detail_fill',
    label: '细节补全',
    mark: '细',
    module: 'reading',
    essence: '题干挖掉一块，要你从原文把这块精准补上。',
    signals: [
      '题干含 According to... / What does/did... 或句末留空 ____',
      '题干里带有具体段落号、专有名词、年份、具体事件',
    ],
    tactic: [
      '抓题干里最难被替换的定位词（专名、数字、特殊名词）回原文锁定到 1–2 句。',
      '把定位句和选项逐块对齐，重点找「原词 ⇄ 同义改写」（如词性转换、上下义概括、正话反说）。',
      '若定位句上下出现 but / yet / however 或冒号/破折号解释，答案大概率藏在转折或解释后半句。',
      '补进去的部分必须在原文有明确依据，不能靠「常识觉得应该对」硬选。',
    ],
    trap: '用定位段周围的原词拼凑，但暗改了主语、因果方向、时态或限定范围（some → all）。',
    mantra: '定位一两句，紧盯同义改写，转折之后多真经。',
    tone: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  },
  detail_judge: {
    id: 'detail_judge',
    label: '是非判断',
    mark: '判',
    module: 'reading',
    essence: '四个选项要分头回原文验真假，线索常分散在多段。',
    signals: [
      'Which of the following is true/NOT true/mentioned/EXCEPT...',
      'It is stated / reported / we learn from the text that...',
    ],
    tactic: [
      '先看清问 TRUE 还是 NOT TRUE / EXCEPT，圈出否定词防看反。',
      '给每个选项挑 1 个最硬的「核查点」：数字、人名、因果关系、比较级或绝对词（only / must / all）。',
      '依次回原文定点验证；选 TRUE 时找到 100% 实锤就停，选 NOT TRUE 时要把另外三项在原文坐实。',
      '优先怀疑带绝对词或过度比较的选项，除非原文给了同样强度的表达。',
    ],
    trap: '张冠李戴（把 B 机构的话安给 A），或把「尚未证明/过去如此」写成「必然/现在依然如此」。',
    mantra: '逐项提炼核查点，不求读得顺，只求原文找得到。',
    tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  inference: {
    id: 'inference',
    label: '推断',
    mark: '推',
    module: 'reading',
    essence: '答案是原文没直说、但顺着原文只能往前推一步的那句。',
    signals: [
      '题干含 infer / imply / suggest / be concluded / learned from...',
      '常指定某个具体段落（infer from Paragraph X）或隐含前提',
    ],
    tactic: [
      '先精读题干指定的那一段（或定位句及紧邻上下句），搞清作者写这段想传达的真实意图。',
      '牢记考研英一「只推半步」原则：往往就是原文关键句的同义改写、正话反说，或转折/让步后的必然结论。',
      '选项出现原文零提及的新概念、主观建议（should/must）或强行外推两步的结论，直接排。',
      '若问「从全文可推出」，优先看首尾段主旨呼应处。',
    ],
    trap: '把原句细节原封不动放进选项，或利用考生常识外推得太远（脱离文本逻辑链）。',
    mantra: '只推半步就是同义改写或反说，加戏推两步必错。',
    tone: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  word_sense: {
    id: 'word_sense',
    label: '词句含义',
    mark: '词',
    module: 'reading',
    essence: '考生僻词、熟词僻义或整句在当前上下文的特定意思。',
    signals: [
      'the word/phrase "..." most probably means / refers to / is closest to',
      '题干用引号框出某个单词、短语或划线半句话',
    ],
    tactic: [
      '先遮住四个选项！回到原句及上下两句，通过逻辑关系（并列、因果、转折、破折号/定语从句解释）自己先「盲猜」一个中文意思。',
      '重点抓同义信号词（or / namely / that is / 破折号）与反义信号词（while / unlike / instead of）。',
      '拿着你推出来的方向去选项里匹配，熟词僻义考题要刻意回避它最熟悉的日常意思。',
      '代回原句复读一遍，确认指代对象和褒贬色彩完全吻合。',
    ],
    trap: '直接把该词最常见的初高中释义做成一个诱饵选项，或把代词指代偷换成邻近无关名词。',
    mantra: '遮选项、看上下文逻辑盲猜方向，避开熟词最常见义。',
    tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  attitude: {
    id: 'attitude',
    label: '态度',
    mark: '态',
    module: 'reading',
    essence: '考作者（或指定人物）对某事赞成、反对、担忧还是谨慎。',
    signals: [
      'attitude / tone / author’s view / feel about / seem to regard... as',
      '选项通常是四个单一形容词或名词（skeptical, supportive, indifferent...）',
    ],
    tactic: [
      '先看清主语：问「作者本人」还是「文中某学者/公众」的态度。',
      '快速扫描定位段与转折句中的评价性形容词/副词（unfortunately, flawed, promising, rightly）及情态动词（should / fail to）。',
      '直接先排除考研态度题高频「陪跑错项」：indifferent / unconcerned（漠不关心）、biased / prejudiced（有偏见）、puzzled（困惑）。',
      '区分「objective / cautious」与「neutral」：只要作者露出了担忧或肯定倾向，就别选纯中立。',
    ],
    trap: '把开头引入的反方观点当成作者态度，或把「客观分析后提出忧虑」误判成「漠不关心」。',
    mantra: '先分清是谁的态度，再看转折处形容词，陪跑漠不关心直接砍。',
    tone: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  view_holder: {
    id: 'view_holder',
    label: '观点归属',
    mark: '属',
    module: 'reading',
    essence: '题干点名具体人名/机构，考「他本人」说了什么，严防串台。',
    signals: [
      '题干出现具体人名或特定专名 + holds / argues / believes / claims / notes',
      '文章中常同时出现两三方人物互相辩论或引述',
    ],
    tactic: [
      '直接在全文扫读并圈出该人名/代词指代出现的所有位置（含后文用 he/she 延续引述的地方）。',
      '拆清引号内外和谓语动词后的宾语从句：区分「A 本人的观点」vs「A 在反驳/转述别人的观点」。',
      '只拿该人名对应那几句话去比对选项，哪怕其他段落的句子在原文出现过、意思也对，只要不是他说的就淘汰。',
    ],
    trap: '张冠李戴：把 A 引述的旧观点、或同一段里 B 反驳 A 的话嫁接到 A 选项里。',
    mantra: '圈准人名找引号与宾从，区分「他说」还是「他反驳别人说」。',
    tone: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
  example: {
    id: 'example',
    label: '例证目的',
    mark: '例',
    module: 'reading',
    essence: '考举这个例子是为了证明哪个抽象论点，而不是考例子里面发生啥。',
    signals: [
      '... is mentioned / cited / quoted in Paragraph X to show/illustrate...',
      'Why does the author mention... / The example of... is used to...',
    ],
    tactic: [
      '定位到例子出现的那一句，例子内部的人名、年份、趣闻只需扫一眼，不用纠结细节。',
      '往前找最近的一句抽象概括句（通常是段首句或例子前一句）；若前面是现象引出，则看例子后面紧跟的结论句。',
      '对比四个选项：凡是「精准复述例子自身故事情节」的选项 99% 是干扰项；选那个更抽象、能统领例子的观点句。',
    ],
    trap: '选项完美概括了例子的事实内容，考生一看原文全能对上就误选，忘了题目问的是「目的」。',
    mantra: '例子不看重情节，答案就在例子前一句抽象论点。',
    tone: 'bg-lime-500/15 text-lime-700 dark:text-lime-300',
  },
  cause: {
    id: 'cause',
    label: '因果',
    mark: '因',
    module: 'reading',
    essence: '问原因或结果，严防「果当因、同时发生当导致、单因变唯一」。',
    signals: [
      'Why did... / The reason for... is / ... is mainly caused by / result from',
      '原文定位句常含 because / due to / stem from / lead to / contribute to',
    ],
    tactic: [
      '先圈出题干要找的是「因」还是「果」（注意 result in 表导致，result from 表源于）。',
      '回原文看因果链：若存在「A → B → C」，看清题目问的是直接原因还是根本原因；注意冒号、破折号及分词短语隐含的因果关系。',
      '把选中的项套进「因为 ___，所以 ___」回读检验，顺畅且符合原文才过关。',
    ],
    trap: '因果倒置（把原文的结果写成原因），或把并列共存的两个现象硬凑成因果。',
    mantra: '认清 result in 与 result from，套「因为…所以…」反验方向。',
    tone: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  },
  cloze: {
    id: 'cloze',
    label: '完形填空',
    mark: '完',
    module: 'cloze',
    essence: '考语篇逻辑衔接、固定搭配与词义细微辨析，不考孤立背单词。',
    signals: [
      '考研英一 Section I（20 空 10 分），强调整篇连贯与线索前后照应',
      '重点关注句首无空格的第 1 句（主旨锚）和段间过渡词',
    ],
    tactic: [
      '精读首句定调（中心话题、时态、作者褒贬倾向），不要上来直接死磕第 1 空。',
      '做题按「先逻辑后搭配再词义」三步走：先看空前后有无 but / while / for example 等逻辑开关，确定方向后再比四个选项。',
      '遇到四个意思都通的选项，比介词搭配、主宾搭配（抽象名词 vs 具体人），别靠中文语感硬凑。',
      '不会的空先跳过往下做，后文经常会把前文漏掉的线索补全（注意考研红花绿叶规律仅作排错辅助）。',
    ],
    trap: '只看空前后三个单词做局部搭配，忽略上两句刚转折过的大逻辑方向。',
    mantra: '首句定全篇调，先判正反逻辑，再比介词搭配与对象。',
    tone: 'bg-stone-500/15 text-stone-700 dark:text-stone-300',
  },
  banked_cloze: {
    id: 'banked_cloze',
    label: '选词填空',
    mark: '选',
    module: 'cloze',
    essence: '六级 15 选 10：先用词性把 15 个词切成 4 组，比拼的是筛选效率。',
    signals: [
      '大学六级 Section A 选词填空（15 词填 10 空）',
      '空格前后的冠词、助动词、介词、副词后缀决定了该空唯一词性',
    ],
    tactic: [
      '先给选项栏 A–O 全部标出词性（n. / v-原形 / v-ing / v-ed / adj. / adv.），有多种词性的词两个都标。',
      '再快速扫全文每一空：只凭句法位置判定它需要什么词性 + 单复数/时态，直接从对应小框里挑。',
      '通常同一词性框里只有 2–4 个词，再结合固定搭配和上下文感情色彩即可秒锁定。',
      '用完一个划掉一个；做完后读一遍确认时态和主谓一致无硬伤。',
    ],
    trap: '按空格顺序从 A 到 O 硬读意思代入，时间全耗光还容易选重或忽略分词的词性变化（-ed / -ing 作定语 vs 谓语）。',
    mantra: '先标词性分好筐，按语法位置进筐挑，切忌 A 到 O 盲试。',
    tone: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300',
  },
  match: {
    id: 'match',
    label: '新题型·匹配',
    mark: '配',
    module: 'match',
    essence: '考研新题型（排序 / 小标题 / 7选5）与六级长篇匹配：考段落衔接链与同义复现。',
    signals: [
      '考研英一 Section II Part B / 六级 Section B 段落信息匹配',
      '关键线头：指代词（this / such / they）、逻辑副词、段首尾呼应词',
    ],
    tactic: [
      '【排序/7选5】先把每个选项/段落的前两句和末句划出「衔接钩子」（专名、代词、数字、转折词），把有明显指代的先捆成小对，再排进主干。',
      '【小标题/六级匹配】每句提炼 2 个不可替代关键词（人名/年份/特殊概念），回原文定位同义转述，不唯原词。',
      '如果两个位置都能放同一段，比谁能同时接上「上一段尾巴」和「下一段开头」。',
    ],
    trap: '只看到单个普通词重现就匆忙匹配，而该段核心主旨其实讲的是相反方向。',
    mantra: '7选5排序抓代词与转折钩子；长篇匹配找专名和同义概括。',
    tone: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  },
  translation: {
    id: 'translation',
    label: '翻译',
    mark: '译',
    module: 'translation',
    essence: '考研英一按「切分小意群」逐块给 0.5 分；得分靠主干清楚+语序地道，不靠华丽词。',
    signals: [
      '考研英一 Part C（5 道划线长难句，共 10 分）及六级段落汉译英',
      '高危采分点：定语从句、被动转主动、形式主语、并列分句、熟词僻义',
    ],
    tactic: [
      '第一步「断句抓主干」：用斜杠画出谓语动词和从句边界，确认「谁做了什么」。',
      '第二步「分块直译调语序」：短定语放名词前（「……的」），超长定语独立拆成后置分句（「这……」）。',
      '第三步「逐个点化细节」：把英文抽象名词动化、被动语态适当转成主动或「被/由/让」，把 it 形式主语还原，确保无漏译。',
      '第四步「中文脱腔通读」：读一遍像不像正常现代汉语；有生词根据构词和语境凑出合理意思，千万别留空。',
    ],
    trap: '顺着英文从左到右硬翻译腔（如「是值得注意的，这件事情……」），或漏掉一个小介词短语直接丢 0.5 分。',
    mantra: '先斜杠切块保主干，长定语独立成句，一个意群 0.5 分别漏译。',
    tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  writing: {
    id: 'writing',
    label: '写作',
    mark: '写',
    module: 'writing',
    essence: '评分第一看「切题+结构完整」，第二看「语言准确+适度闪光」，别死背生硬模板。',
    signals: [
      '小作文（10分）：书信/告示，必考格式称呼、两项以上信息点、语气得体',
      '大作文（20分）：2010–2025 漫画/图表/材料，要求描述图像 → 剖析寓意 → 评论/建议',
    ],
    tactic: [
      '动笔前花 3 分钟列中文提纲：小作文圈齐所有要求点；大作文确认中心立意（个人品质 / 社会现象 / 科技文化），绝不跑题。',
      '大作文稳妥三段式：首段 2–3 句客观描图点题；中间段 4–5 句用「主题句 + 因果/对比分析 + 简短例证」展开；尾段 2–3 句归纳或提实操建议。',
      '每段刻意放 1–2 个自己百分百写对的高分结构（非限制定语从句 / 倒装 / 强调 / 分词作状语），其余句子短小准确。',
      '写完务必留 3 分钟自查：第三人称单数、名词单复数、时态一致、拼写，这几处低级错误最掉档。',
    ],
    trap: '图画/图表理解跑偏，或硬套万能模板导致首段与第二段逻辑脱节、甚至出现拼写和主谓一致低级错误。',
    mantra: '立意准 + 格式齐 + 主体因果丰满 + 留 3 分钟专查三单复数。',
    tone: 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300',
  },
};

/** 展示顺序：先阅读九类（按考试出现频率），再各模块 */
export const QUESTION_TYPE_ORDER: QuestionTypeId[] = [
  'detail_fill',
  'detail_judge',
  'inference',
  'gist',
  'word_sense',
  'view_holder',
  'example',
  'cause',
  'attitude',
  'cloze',
  'banked_cloze',
  'match',
  'translation',
  'writing',
];

export const READING_TYPE_IDS: QuestionTypeId[] = [
  'detail_fill',
  'detail_judge',
  'inference',
  'gist',
  'word_sense',
  'view_holder',
  'example',
  'cause',
  'attitude',
];

/** 模块型：题型即模块，不再细分 */
const MODULE_TYPE: Partial<Record<SectionType, QuestionTypeId>> = {
  cloze: 'cloze',
  banked_cloze: 'banked_cloze',
  reading_match: 'match',
  translation_sentences: 'translation',
  translation_passage: 'translation',
  writing: 'writing',
};

/**
 * 出现这些「主语」时不算观点归属——作者本人的立场就是文章立场，
 * 问「作者说什么」本质是细节题，不是「分辨谁说的」。
 */
const VIEW_HOLDER_STOP = new Set([
  'the author',
  'the writer',
  'the study',
  'the report',
  'the research',
  'the survey',
  'the text',
  'the passage',
  'the article',
  'the data',
  'the researchers',
  'scientists',
  'critics',
  'experts',
]);

// 注意：这里**不能**加 i 标志，否则 [A-Z] 会匹配小写，"to find" 会被误判成「某人 + find」
const NAME_THEN_VERB =
  /(?:^|[^A-Za-z])([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:et al\.?\s+)?(believes?|holds?|thinks?|argues?|considers?|regards?|views?|says?|notes?|contends?|maintains?|insists?|puts? it)\b/;

const RE_GIST =
  /\b(main idea|mainly (discuss|about|talk|concern)|best title|primary purpose|main purpose|central (idea|theme)|the text (is|mainly|intends|attempts)|best summar(y|ies|izes|ises)|summar(y|ize|ise) the (text|passage|last|first|second|third|fourth)|mainly argue[sd]?|mainly about)\b/i;
const RE_ATTITUDE = /\b(attitude|tone of|the author'?s (view|voice|stand))\b/i;
const RE_WORD =
  /(refers to|closest in meaning|the (word|phrase|expression|term)\b[^.]{0,60}(mean|refer|suggest|imply)|underlined)/i;
const RE_EXAMPLE =
  /(\b(is|are|was|were|been) (mentioned|cited|quoted|used)\b|cited as an example|the example of|the function of|(mentions?|cites?|quotes?|uses?|use of)\b[^.]{0,90}\bto\s+(show|illustrate|present|demonstrate|prove|indicate|explain|support|highlight|emphasi[sz]e|argue|suggest)|to illustrate|in order to (show|illustrate)|why does the author (mention|cite|quote))/i;
const RE_CAUSE = /\b(why\b|because|reason(s)? (why|for|that)|caused|result(s)? (in|from)|lead(s)? to|consequence)/i;
const RE_INFER =
  /\b(infer|impl(y|ies|ied)|suggest(s|ed)? that|learn about|can be (concluded|learned|inferred|known)|we can know|it can be)\b/i;
const RE_JUDGE =
  /(which of the following|\bNOT (true|mentioned|stated|correct|included)\b|\bEXCEPT\b|it is (stated|mentioned|said|reported)|is (true|correct) (about|of|according))/i;
const RE_FILL = /(according to|what (is|are|was|were|did|does|do)\b|_{2,}|\.{3,}|…)/i;

export interface DetectedType {
  type: QuestionTypeId;
  /** auto = 规则判的；后续用户可覆盖 */
  source: 'module' | 'rule' | 'fallback';
}

/**
 * 判题型。只吃题干 + 模块类型，不联网。
 *
 * 优先级不是随便排的：同一句题干经常同时命中好几个模式，
 * 必须让「更具体的问法」赢。例如 "The author mentions X to show ___"
 * 命中 example 和 fill，正确答案是 example——因为问的是目的，不是内容。
 */
export function detectQuestionType(stem: string, sectionType: SectionType): DetectedType {
  const moduleType = MODULE_TYPE[sectionType];
  if (moduleType) return { type: moduleType, source: 'module' };

  const s = (stem || '').replace(/\s+/g, ' ').trim();
  if (!s) return { type: 'detail_fill', source: 'fallback' };

  // 1) 例证目的：问「举例是为了什么」，比「细节」更具体
  if (RE_EXAMPLE.test(s)) return { type: 'example', source: 'rule' };
  // 2) 主旨
  if (RE_GIST.test(s)) return { type: 'gist', source: 'rule' };
  // 3) 态度
  if (RE_ATTITUDE.test(s)) return { type: 'attitude', source: 'rule' };
  // 4) 词句含义
  if (RE_WORD.test(s)) return { type: 'word_sense', source: 'rule' };
  // 5) 因果
  if (RE_CAUSE.test(s)) return { type: 'cause', source: 'rule' };
  // 6) 推断
  if (RE_INFER.test(s)) return { type: 'inference', source: 'rule' };
  // 7) 观点归属：点名某人 + 认知动词
  const nameHit = NAME_THEN_VERB.exec(s);
  if (nameHit) {
    const who = nameHit[1].toLowerCase();
    if (!VIEW_HOLDER_STOP.has(who)) return { type: 'view_holder', source: 'rule' };
  }
  // 8) 是非判断：四选项分头验
  if (RE_JUDGE.test(s)) return { type: 'detail_judge', source: 'rule' };
  // 9) 细节补全：定位一处
  if (RE_FILL.test(s)) return { type: 'detail_fill', source: 'rule' };
  return { type: 'detail_fill', source: 'fallback' };
}

export function getQuestionTypeMeta(id: QuestionTypeId): QuestionTypeMeta {
  return QUESTION_TYPE_META[id] ?? QUESTION_TYPE_META.detail_fill;
}
