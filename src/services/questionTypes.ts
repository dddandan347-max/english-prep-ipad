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

export interface QuestionTypeExtraCard {
  title: string;
  items: string[];
}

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
  /** 扩展速查卡（如态度词库、因果信号词、考研大小作文实战模板） */
  extraCards?: QuestionTypeExtraCard[];
  /** chip 配色（Tailwind 类名，深浅色模式都可读） */
  tone: string;
}

/** 阅读方法论总纲（提炼自「先题后文 → 文章三层逻辑 → 选项规律」全流程心法） */
export const READING_METHODOLOGY_OVERVIEW = {
  title: '阅读方法论总纲 · 先题后文 × 三层逻辑 × 选项规律',
  mantra: '只看五题干串主旨，三层逻辑定态度，细节永远服从主旨！',
  sections: [
    {
      heading: '① 先题后文 · 题干内容分析',
      items: [
        '只看 5 道题干，坚决不看 20 个选项：避免被 15 个干扰选项提前污染判断，只保留最少、最准确的题干信息。',
        '利用定位词顺藤摸瓜：文章行文顺序与题干顺序大致一致（优先找大写/人名/地名/数字/年份，其次抓名词/形容词）。',
        '串联五题干推中心：命题人专在重点处出题；题干里反复出现的核心词就是文章主题词。',
        '特例：当某题问「Which of the following is true...」题干本身无有效定位词时，可扫一眼该题 4 个选项重复出现的共同主语名词作为中心锚。',
      ],
    },
    {
      heading: '② 文章三层逻辑分析 & 标点密码',
      items: [
        '三层逻辑：句内（主从/正反）→ 句间（仅「相同重复=中心」与「相反转折 but/yet/however」两种关系）→ 段间（总分/分总/例证/互文呼应）。',
        '抓态度两把钥匙：① 形容词与副词（判断感情正负 / 趋势升降 / 肯定否定）；② 情态动词后（should / must / may 常直接表作者或对象观点）。',
        '标点四法则：双逗号之间是非主干补充；冒号 = 等号（抽象 → 具体解释）；分号 = 并列关系；引号 = 引用、反语嘲讽或语义转移（切忌按字面直译！）。',
      ],
    },
    {
      heading: '③ 选项规律 · 正解 3 特征 vs 干扰 6 大坑',
      items: [
        '总铁律「细节服从主旨」；两遍刷题法：第一遍实战限时直做，第二遍对照笔记与逻辑结构重审复盘。',
        '正解 3 特征：1）同义改写（换词不换意）；2）紧贴文章中心主旨；3）语气缓和（some / may / partly 往往比绝对词更安全，但近几年也需防机械套用）。',
        '干扰 6 大坑：1）正反混淆；2）概念偷换（一半对一半错，最阴险！）；3）答非所问（选项对但没回答题干所问，先审题！）；4）不同内容嫁接（原文 `but` 关系改成 `or`）；5）非最佳/非主旨项；6）绝对化用词（`only / must / exclusively / never / all`，原文无对应即排）。',
        '反常小线索：两选项含义互为相反时，正解常在其中；题干/原文出现 `should` 常隐含与现实相反的逻辑（现实往往没做到）。',
      ],
    },
  ],
};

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
      '串线法（最通用）：串联各段首末句 + 首段转折处，尤其警惕第一段末尾常靠提问引出全文主旨（「开头提问的回答就是中心！」）以及「独句段」。',
      '中心词法：统计全文或五道题干高频复现的词（含同义改写）；注意近几年真题常有两三个高频中心词共同构成主旨。',
      '回头作文法（防「范围太大」杀手锏）：把 A/B/C/D 四个选项分别当作作文题目在脑海里快速构思提纲——写出来的东西跟原文没半毛钱关系的（范围过宽），直接砍掉！',
      '同时砍掉只涵盖局部某一段的「范围太小/以偏概全」项；当某观点有正反两面时，选作者真正强调的那一面。',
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
    trap: '用定位段周围的原词拼凑，却制造「一半对、一半错（概念偷换）」「不同内容嫁接（原文 but 变 or）」「答非所问（话在文中有、但不答所问）」或偷换主语/时态/限定范围。',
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
      '先看清问 TRUE 还是 NOT TRUE / EXCEPT，圈出否定词防看反；先仔细审题干，注意力别被四个选项带偏造成「答非所问」。',
      '给每个选项挑 1 个最硬的「核查点」：数字、人名、因果关系、比较级或绝对词（only / must / exclusively / never / all）。',
      '依次回原文定点验证；若出现两个含义互为相反的选项，重点先核查这两个（正解常藏其中）。',
      '选 TRUE 时找到 100% 原文同义改写即止；优先怀疑带绝对词或主被动/逻辑关系嫁接的选项。',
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
      '牢记口诀「反复出现的是重点，重点就是考点」与总原则「细节服从主旨」。',
      '精读定位段：若定位段里明确给出了对应依据，按同义改写直接当细节题秒选；若原文没直说，选与中心主旨一致且语气缓和（some / may / partly）的项。',
      '紧盯转折处与 `should` 逻辑：推论题最爱考「转折处逻辑取反」，以及从 `should` 反推「现实恰恰相反」。',
      '选项出现原文零提及的新概念或绝对化词（only / must / never）强行外推两步，直接排除。',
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
      '注意猜词对象既可能是单个熟词/生词，也可能是整句俗语或隐喻——解题逻辑完全一样：看定位句与上下句的正反逻辑（同义复现 vs 转折对比）。',
      '实操生词替换技巧：遇到不认识的名词先用 `sb / sth` 占位，遇到不认识的动词先用 `do` 占位，靠并列、冒号解释或 `while/unlike` 推褒贬与方向。',
      '遮住选项先自己定出方向再匹配，熟词僻义和加引号的词务必淘汰「最常见字面义」。',
      '代回原句复读一遍，确保指代对象与感情色彩（正面/负面）完全吻合。',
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
    extraCards: [
      {
        title: '📚 态度题高频选项词汇四大阵营（考前必背）',
        items: [
          '✅ 正面支持：positive / optimistic / approval / supportive / enthusiastic',
          '❌ 负面批判：negative / pessimistic / disapproval / critical / doubtful / suspicious / skeptical / questionable',
          '⚖️ 客观中立（慎选，有倾向不选）：neutral / objective / impartial / disinterested（公正无私≠不感兴趣）',
          '🚫 高频陪跑错项（见了几乎直接排）：uninterested / unconcerned / indifferent / puzzled / subjective / confused / biased / prejudice / contemptuous',
        ],
      },
    ],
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
      '三步定界：先判例证题标志（example / case / illustrate / to show）→ 标出例子开始和结束位置 → 确定它支持的观点在前还是在后（优先找情态动词句和强感情 adj./adv. 评价句）。',
      '利用 `this / that / such / these + n.` 排假观点：这些指代名词说明概念已在前文出现过，往往在承接例子，并非全新中心观点。',
      '对比四个选项：凡是「就事论事复述例子具体细节」或玩「主被动偷换」的选项直接淘汰（例子自身内容只用来做排除，不当答案选）。',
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
    extraCards: [
      {
        title: '🔗 阅读四大因果识别密码',
        items: [
          '1）因果连词（后接完整谓语句子全译「因为」）：because / since（作介词=自从，作连词=因为）/ as（作介词=作为，作连词=因为）/ for（作介词=为了，作连词=因为）',
          '2）表「源于……（后接原因）」：derive from / originate from / stem from / result from（+ lest 防备引发）',
          '3）表「归因于 / 促成（to 后接原因或结果看动词）」：owing to / due to / attribute A to B / contribute to',
          '4）隐性因果结构：定语从句与冒号常直接解释前句抽象结论的原因',
        ],
      },
    ],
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
    extraCards: [
      {
        title: '📝 考研大小作文 4 套考场万能结构骨架（已校对零拼写错误）',
        items: [
          '【① 正面品质/传统文化图画四段骨架】\n① 描图：This is a simple but enlightening and thought-provoking drawing. Inside this picture, ... Meanwhile, someone comments, "..."\n② 引出特征：Such a scene can apparently be associated with... / ..., characterized by its time-honored history and positive qualities...\n③ 意义+强调+比喻：This phenomenon deserves particular attention for the reason that ... can bring us ..., inspire our passion for ..., and help us ... A case in point is ... It is [this quality] that enables youngsters to ... Accordingly, ... can be likened to a bridge linking...\n④ 建议收尾：As a college student, I am convinced that society as a whole should foster a positive atmosphere to encourage... Everyone is supposed to bear in mind that...',
          '【② 负面现象/反思警示图画四段骨架】\n① 对比描图：In the drawing, there are ... discussing whether ... On the contrary, ...\n② 揭示问题：However, admittedly, in reality, a host of young people tend to focus merely on ..., ignoring the significance of ...\n③ 危害剖析：Such superficial and short-sighted behavior has constituted an obstacle that hinders ... Everyone is supposed to bear in mind that ... can be likened to a ladder leading to progress.\n④ 自身行动：As a student preparing for the postgraduate examination, I will do my utmost to ..., which brings unique experience and helps me grow comprehensively.',
          '【③ 图画+图表混合首段（如 2024 年公园数量增长）】\nIn the drawing, several youngsters are ... Meanwhile, a chart can be noticed, displaying that from [Year A] to [Year B], the number of ... increased sharply from ... to ... Undoubtedly, rapid economic progress has enabled ... to invest more in...',
          '【④ 小作文（建议/邀请/介绍/招聘）万能三段骨架】\n① 首段亮身份与目的：As [identity], I am pleased to hear that ... and today I am writing for the purpose of making several suggestions / inviting you to ... / introducing ...\n② 主体分条展开（To begin with / In addition）：说明时间地点、对方优势（possess richer experience in...）、具体做法与积极意义（will bring ..., inspire passion for ..., and help ...）。\n③ 礼貌收尾：We are looking forward to your favorable reply at your earliest convenience. If you have any further questions or requirements, please feel free to inform me. / Yours sincerely, Li Ming.',
        ],
      },
    ],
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
