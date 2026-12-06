/**
 * 《给高水平同学的考研英语作文课（2027版）》背诵卡
 *
 * 来源：B 站 BV1xMxH6qEqr · UP「知经KNOWECON」（喵喵学长）· 29 集 / 8.95 小时
 * 采集：yt-dlp 下载音频 → faster-whisper large-v3 转写 → 人工精修（纠术语、回填英文例句）
 *
 * 课程结构（29 集全部覆盖）：
 *   第 0 讲  课程大纲（评分标准 / 分档 / 学习方法）              3 张
 *   第 1 讲  写数字：1.1 一个数 · 1.2 写变化 · 1.3 写比较 · 1.4 书面准确   20 张
 *   第 2 讲  写段落：2.1 描述段 · 2.2 句间衔接 · 2.3 原因段 · 2.4 评论建议段  16 张
 *   第 3 讲  五种图表：3.1 时间趋势 · 3.2 多选条形 · 3.3 两时点构成 · 3.4 表格 · 3.5 双图  26 张
 *   第 4 讲  七个话题：老龄化 · 健康 · 消费 · 城乡 · 教育 · 文化 · 科技      28 张
 *   第 5 讲  英语一大作文：5.1 三项任务与词数分配 · 5.2 图画作文 · 5.3 新题实战  35 张
 *   第 6 讲  英语二大作文：6.1 篇幅分配与五道真题 · 6.2 六步成稿          22 张
 *   第 7 讲  小作文：7.1 邮件与通知 · 7.2 回信 · 7.3 介绍中国的东西        34 张
 *   合计 185 张，100% 带 detail / source
 *
 * 字段约定：
 *   enTemplate  正面句架，[[双中括号]] 内为需背诵遮挡的高分表达
 *   detail      方法论详解（Markdown）—— UI 尚未渲染，数据先落盘
 *   source      来源集号，便于回溯课程原片
 *
 * ⚠️ 转写稿存在同音术语错，已在精修时校正：
 *   「实意见」→十亿件 / 「屏图·秉图」→饼图 / 「注状图」→柱状图 / 「遮线图」→折线图 /
 *   「乐卷老师」→阅卷老师 / 「纸袋」→指代 / 「不被整句模板」→不背整句模板 /
 *   「知经Noicon」→知经 KNOWECON / 「rows」→rose / 「mei」→may /
 *   「祖崇智」→祖冲之 / 「picking opera」→Peking Opera / 「简纸」→剪纸 /
 *   「月卷」→阅卷 / 「起底预算」→起笔预算 / 「动笛」→动笔 / 「论点」→评论
 */

import type { WritingReciteNote } from './writingNotes';

export const COURSE_WRITING_NOTES: WritingReciteNote[] = [
  // ══════════════════════════════════════════════════════════════
  // 第 0 讲 · 课程大纲（0.1）
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c00-rubric-band',
    category: 'course_guide',
    title: '0.1 · 阅卷先定档，再在档内给分（英一 / 英二 / 小作文分档表）',
    tag: '第0讲 · 评分标准',
    source: '0.1 课程大纲',
    enTemplate:
      'The examiner first [[assigns a band based on content and language]], and then [[awards a score within that band]].',
    zhMeaning:
      '阅卷老师先根据内容和语言定下这篇作文在哪一档，再在这一档的分数段里给分。',
    usageTip:
      '这是全课的起点：搞清「4 档升 5 档靠什么」，才知道该练什么。课程明确说：从 4 档到 5 档，标准里没有一条要求更长的句子、更多的模板。',
    detail: `### 分档分数表

| 题型 | 满分 | 第 5 档 | 第 4 档 |
|---|---|---|---|
| 英一大作文 | 20 | 17–20 | 13–16 |
| 英二大作文 | 15 | 13–15 | 10–12 |
| 小作文（两卷相同） | 10 | 9–10 | 7–8 |

**同样是第 4 档，英一是 13–16，英二是 10–12** —— 分数不可跨卷比较。

### 4 档 → 5 档，差在哪四条

| 维度 | 第 4 档 | 第 5 档 |
|---|---|---|
| 内容要点 | 允许漏掉一两个次要点 | **要包含所有内容要点** |
| 语言 | 基本准确，用复杂结构/高级词时有个别错误 | **自然流畅，语法错误极少** |
| 语法结构与词汇 | 比较丰富 | 丰富 |
| 衔接 | 用了适当的衔接手法 | **有效地用了多种衔接手法** |

### 关键结论

> 从第 4 档到第 5 档，标准里**没有一条**要求更长的句子、更多的模板。
> 多出来的要求是：**要点写全**、**每一句写准**、**句子和句子之间的关系写清楚**。

### 这门课面向谁

你已经能写出一篇完整、不跑题的作文，大作文大概在第 4 档，想进第 5 档。
英一英二都讲：第 1–4 讲和第 7 讲两卷都学，第 5 讲给英一，第 6 讲给英二。`,
  },
  {
    id: 'c00-part-ab',
    category: 'course_guide',
    title: '0.1 · 两道写作题的词数与分值（Part A 小作文 / Part B 大作文）',
    tag: '第0讲 · 题型',
    source: '0.1 课程大纲',
    enTemplate:
      'Part A is the short piece of writing, [[about 100 words]] and worth 10 points; Part B is the long one, [[160 to 200 words]] for English I and [[about 150 words]] for English II.',
    zhMeaning:
      'Part A 是小作文，约 100 词，满分 10 分；Part B 是大作文，英一 160–200 词，英二约 150 词。',
    usageTip:
      '每张卷子的写作都有两道题。英一大作文满分 20 分，英二大作文满分 15 分。',
    detail: `| | Part A 小作文 | Part B 大作文（英一） | Part B 大作文（英二） |
|---|---|---|---|
| 词数 | 约 100 词 | 160–200 词 | 约 150 词 |
| 满分 | 10 分 | 20 分 | 15 分 |

小作文两卷要求完全相同，是**两卷共性问题**；大作文英一英二要求不同，课程分开讲。`,
  },
  {
    id: 'c00-no-template',
    category: 'course_guide',
    title: '0.1 · 不背整句模板：判断标准是「写在别的图下面还对吗」',
    tag: '第0讲 · 方法',
    source: '0.1 课程大纲',
    enTemplate:
      'Do not memorize whole-sentence templates. Instead, [[learn the patterns that express relationships]], and fill in the objects and figures [[from the chart in front of you]].',
    zhMeaning:
      '不要背整句模板。要学的是表达关系的句型，对象和数字一定来自眼前这张图。',
    usageTip:
      '课程给的自检动作：每写一句就问「写在别的图下面还对吗？」——对，就说明你没写出这张图的具体内容，等于模板。',
    detail: `### 为什么要背句型而不是整句

一个句子如果**写在哪张图下面都对**，说明它没有写出任何一张图上的具体内容 —— 它是模板。
判断方法：**把这句话套到另一张图下面，还对吗？**

### 例子

❌ 模板句（哪张图都能用）：
\`the number of X increased a lot\`

✅ 只能写在这张图下面的句子：
\`From 2018 to 2020, the number of parcels delivered in China rose from 51 billion to 83 billion.\`

第二句写出了**什么在变**（快递件数）、**从多少变到多少**（51 → 83），换到别的图下面就错了 —— 所以它才是有效的。

### 学习动作

1. 每一集**先自己想、自己写**，再看讲解
2. 写完问一句：**写在别的图下面还对吗？**
3. 学表达关系的句型（the number of + 对象 + rose from … to …），对象和数字来自眼前这张图

### 课程布置的三稿对照练习

> 考英语一的，写 **2026 年养老机器人**那道；考英语二的，写 2026 年儿童户外活动那道。
> **先限时写一篇留着** → 学完第二讲再写一篇 → 学完全课再写一篇。
> 三篇放在一起对照，你自己就看得出哪些句子写准了。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 1 讲 · 1.1 一句话写一个数
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c11-four-questions',
    category: 'course_method',
    title: '1.1 · 写数字前先问四个问题：对象 / 范围 / 年份 / 单位',
    tag: '第1讲 · 写数字',
    source: '1.1 一句话写一个数',
    enTemplate:
      'Before writing a figure, ask four questions: [[what is counted]], [[in what scope]], [[in which year]], and [[in what unit]]. The answers are all [[in the chart]].',
    zhMeaning:
      '动笔之前先问四个问题：统计的对象是什么、统计的范围是什么、是哪一年、单位是什么。答案都在图上。',
    usageTip:
      '四个答案分别来自：标题（对象+范围）、横轴（年份）、标题后括号或表头（单位）、图例和注释。写完对每个数字问一句 of what。',
    detail: `### 四个问题的答案藏在哪

| 问题 | 答案位置 |
|---|---|
| 统计的**对象** | 标题 |
| 统计的**范围**（在哪些人里 / 哪个地方） | 标题 |
| **年份** | 横轴 |
| **单位** | 标题后的括号、表头 |
| 补充定义 | 图例、图下注释 |

### 错例

\`the number is 51 billion\`

读的人看到这句话：不知道这个数字说的是包裹、钱还是人；不知道是哪里的、哪一年的。\`the number\` 只告诉读者「这是一个数字」，没说它统计的是什么。

### 自检

写完对每一个数字问一句 **of what** —— 这个数字统计的是什么？读者能不能从你的句子里找到？`,
  },
  {
    id: 'c11-subject-choice',
    category: 'course_method',
    title: '1.1 · 主语两种写法：被统计的量 / 被统计的人或东西',
    tag: '第1讲 · 写数字',
    source: '1.1 一句话写一个数',
    enTemplate:
      '[[In 2018, the number of parcels delivered in China was 51 billion.]] / [[In 2018, China delivered 51 billion parcels.]]',
    zhMeaning:
      '2018 年，中国快递业务量为 510 亿件。／2018 年，中国递送了 510 亿件包裹。',
    usageTip:
      '两种主语都对：让「被统计的量」做主语（the number of + 复数名词，谓语用单数），或让「被统计的东西/人」做主语。',
    detail: `### 主语两种选法

**A · 让被统计的量做主语**
\`In 2018, the number of parcels delivered in China was 51 billion.\`

**B · 让被统计的东西做主语**
\`In 2018, China delivered 51 billion parcels.\`

### ⚠️ 主谓一致陷阱

\`the number of\` 后面的名词是复数（parks），但**整个主语说的是「数量」，一个数量是单数** → 动词用 \`was\`，不用 \`were\`。

\`In 2022, the number of parks in the city was 670.\` ✅
\`the city had 670 parks in 2022.\` ✅（让城市做主语也可以）`,
  },
  {
    id: 'c11-unit-conversion',
    category: 'course_method',
    title: '1.1 · 单位换算：万 / 亿 / 十亿，中文大单位必须先换算',
    tag: '第1讲 · 写数字',
    source: '1.1 一句话写一个数',
    enTemplate:
      '[[48,000]] older people were studying at universities for the elderly in the city in 2024.',
    zhMeaning:
      '2024 年，该市有 4.8 万名老人在老年大学就读。',
    usageTip:
      '英文里没有「万」这个单位。1 万 = 10,000；1 亿 = 100 million；10 亿 = 1 billion。照中文写成 4.810,000 读者看不懂。',
    detail: `### 中文大单位 → 英文

| 中文 | 英文 |
|---|---|
| 1 万 | 10,000 |
| 4.8 万 | 48,000 |
| 800 万 | 8 million |
| 1 亿 | 100 million |
| 6 亿 | 600 million |
| 10 亿 | 1 billion |
| 51 个十亿 | 51 billion |

### 数字里的逗号

英文里写 1900 要在 1 和 900 之间加逗号 → **1,900**。

### 中文量词不用译

「座」「台」这类量词英文里没有对应词，**数字后面直接写被统计的东西**：
- 670 座公园 → \`670 parks\`
- 145.9 台空调 → \`145.9 air conditioners\`

### 元 / 圆

「元」写成 \`yuan\`，**不加 s**。`,
  },
  {
    id: 'c11-percent-vs-proportion',
    category: 'course_method',
    title: '1.1 · 百分比 vs 比例：percent 跟数字，proportion 是量的名字',
    tag: '第1讲 · 写数字',
    source: '1.1 一句话写一个数',
    enTemplate:
      '[[In 2021, 25.4% of Chinese residents aged 15 to 69 had basic health literacy.]] / [[The proportion of residents aged 15 to 69 with basic health literacy was 25.4% in 2021.]]',
    zhMeaning:
      '2021 年，15 至 69 岁的中国居民中有 25.4% 具备基本健康素养。／2021 年，15 至 69 岁居民中具备基本健康素养者的比例为 25.4%。',
    usageTip:
      'percent 跟在数字后面再接 of 和人；proportion / percentage 是「量的名字」，后面接 was + 数字。percent 不加 s。',
    detail: `### 两种写法

**A · 数字做主语（percent 跟数字）**
\`In 2021, 25.4% of Chinese residents aged 15 to 69 had basic health literacy.\`

**B · 比例做主语（proportion 是量的名字）**
\`The proportion of residents aged 15 to 69 with basic health literacy was 25.4% in 2021.\`

### 规则

- \`percent\` 跟在**数字后面**，再接 \`of\` 和人；**不加 s**
- \`percentage\` / \`proportion\` 是**量的名字**，不跟在数字后面
- 句子一般**不用数字开头** → 用 \`Of the consumers surveyed, 39.3% …\` 把范围放句首

### ⚠️ 「每百户 145.9」不是百分比

表头单位是「台」，标题写「平均每百户年末拥有量」：
- ❌ \`145.9% of households had air conditioners\` —— 比例不会超过 100%
- ✅ \`In 2023, there were 145.9 air conditioners for every 100 households in China.\`
- ✅ \`The average number of air conditioners per 100 households was 145.9 in 2023.\`

**英文句子里不写百分号。**`,
  },
  {
    id: 'c11-four-ways',
    category: 'course_method',
    title: '1.1 · 数字写进句子的四种方式（只报 / with / 分词 / which 从句）',
    tag: '第1讲 · 写数字',
    source: '1.1 一句话写一个数',
    enTemplate:
      '[[Most of the consumers surveyed are open to elder care robots]], [[with 39.3% fully accepting them and 32.8% partly accepting them]].',
    zhMeaning:
      '大多数受访消费者对养老机器人持开放态度，其中 39.3% 完全接受，32.8% 部分接受。',
    usageTip:
      '主句先说结论，再用 with 把几个数字接在后面。with 后面是「人 + 这些人做的事」。',
    detail: `### 方式一 · 只报这一个数字 → 写一个完整句子

\`Of the consumers surveyed, 39.3% fully accept elder care robots.\`

### 方式二 · 先说结论，用 with 把几个数字接在后面

\`\`\`
Most of the consumers surveyed are open to elder care robots,
  with 39.3% fully accepting them, and 32.8% partly accepting them.
\`\`\`

\`with\` 后面结构 = **人 + 这些人做的事**。读者先知道你要说什么，再看到证明这个结论的数字。

### 方式三 · 说某项排第几，用分词短语写出有多少人选了它

\`\`\`
Gaining knowledge is the most common purpose of reading on phones,
  cited by 59.5% of the students surveyed.
\`\`\`

\`cited by\` 是过去分词短语。**59.5% 后面紧跟被统计的人**（of the students surveyed）。

### 方式四 · 主句说看法，数字放进 which 从句

\`\`\`
Rural deliveries, which reached 30 billion parcels in 2020,
  have become a major source of growth for the industry.
\`\`\`

两个逗号中间的 which 从句补充说明；拿掉它主句照样完整 → 读者知道**主要信息是主句里的看法**。

### 为什么不能一句一个数字

三句各报一个数字（39.3% / 32.8% / 27.9%）都没错，但**读者得自己把数字加起来**才知道这张图说明了什么。先算出结论（完全接受 + 部分接受 = 72.1%，超过一半 → 大多数受访者能接受），把结论写进主句。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 1 讲 · 1.2 写变化
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c12-five-questions',
    category: 'course_method',
    title: '1.2 · 一句写变化的话要回答五个问题',
    tag: '第1讲 · 写变化',
    source: '1.2 写变化',
    enTemplate:
      '[[The number of parks in the city rose steadily from 406 in 2020 to 670 in 2022.]]',
    zhMeaning: '该市公园数量从 2020 年的 406 座稳步增长到 2022 年的 670 座。',
    usageTip:
      '主语是在变的那个量，rose 说方向，steadily 说快慢，from 后是起点，to 后是终点，in 后是年份。',
    detail: `### 五个问题

| 问题 | 靠什么回答 |
|---|---|
| **什么量**在变 | 主语 |
| 往**哪个方向**变 | 动词（rose / fell / fluctuated） |
| 变得**多快** | 副词（steadily / slightly / rapidly） |
| **从多少到多少** | from … to … |
| 在**哪几年** | in 2020 / between 2020 and 2022 |

### 错例

\`the number of parks increased\`

这句话没有错，但一个没看过图的人读完**能把这三根柱子画出来吗**？画不出来 —— 不知道从多少涨到多少、不知道是哪几年、不知道涨得快还是慢。

### 自检

写完问一句：**读者不看图，读完这句话能把这条线画出来吗？** 能画出来，这一句就写准了。`,
  },
  {
    id: 'c12-shape-first',
    category: 'course_method',
    title: '1.2 · 先用中文说形状和幅度，再选英文词',
    tag: '第1讲 · 写变化',
    source: '1.2 写变化',
    enTemplate:
      '[[The number of parcels delivered in rural areas grew from 12 billion in 2018 to 15 billion in 2019, and then doubled to 30 billion in 2020.]]',
    zhMeaning:
      '农村地区快递量从 2018 年的 120 亿件增长到 2019 年的 150 亿件，随后翻了一番，2020 年达到 300 亿件。',
    usageTip:
      '这两年涨幅差别很大（+3 vs +15），一个副词没法同时描述两年 → 分两段写，中间用 and then 按时间先后接起来。',
    detail: `### 动笔顺序

1. **先用中文把形状和幅度说出来**：往哪个方向变、中间有没有拐弯、每一段变了多少
2. **算**：每段时间一样长时，比较每段变了多少
3. **按方向选动词**，**按快慢选副词** —— 算出了依据才加副词
4. **把数字写进句子**：from 起点 / to 终点（都带年份）/ by 变化量

### 为什么要分两段写

农村快递三年是 12、15、30：
- 2019 比 2018 只多 3（30 亿件）
- 2020 比 2019 多 15，从 15 变成 30 **正好翻了一番**

两年涨幅差别很大，**一个副词没法同时描述这两年** → 分两段，前一段写 from…to，后一段用 \`doubled\`（这个词本身就说出了涨了多少）。

### 副词对比的妙用

\`\`\`
The number of parcels delivered in rural areas grew from 12 billion in 2018 to 15 billion in 2019,
  and then doubled to 30 billion in 2020.
Over the same period, the total rose from 51 billion to 83 billion.
\`\`\`

农村那句用了 \`doubled\`，全国总量那句只用 \`rose\` 没加幅度词 → **读者比较这两个动词，就知道这三年涨得最快的是农村快递量。**

### 拿不准就别加副词

如果算完还拿不准快慢，**副词可以不加** —— 句子里写了起点和终点的数字，读者自己就能看出变了多少。`,
  },
  {
    id: 'c12-verb-adverb-table',
    category: 'course_method',
    title: '1.2 · 按线的形状选词表（动词定方向，副词定快慢）',
    tag: '第1讲 · 写变化',
    source: '1.2 写变化',
    enTemplate:
      '[[The number of births in the city rose slightly from 104,000 in 2016 to a peak of 112,000 in 2017. It then fell steadily, reaching 54,000 in 2023, less than half the peak.]]',
    zhMeaning:
      '该市出生人口从 2016 年的 10.4 万小幅上升到 2017 年 11.2 万的峰值，随后稳步下降，2023 年降至 5.4 万，不到峰值的一半。',
    usageTip:
      '先涨后跌的线，读者要画出来必须知道最高点在哪一年、是多少 → 用 a peak of 写出最高点，再用 fell 写后面的下降。',
    detail: `### 按形状选词

| 线的形状 | 英文写法 |
|---|---|
| 每年涨得差不多 | \`rose steadily\` / \`grew steadily\` |
| 每年跌得差不多 | \`fell steadily\` / \`declined steadily\` |
| 某一年突然涨很多 | \`jumped\` / \`surged\` / \`doubled\` / \`rose sharply\` |
| 几年里只变了一点点 | \`rose slightly\` / \`only slightly\` |
| 前后快慢不一样（先慢后快） | \`rose slowly, but then climbed rapidly\` |
| 越涨越慢 | \`growth slowed\` / \`leveled off\` |
| 先涨后跌，有最高点 | \`reached a peak of\` … \`then fell\` |
| 一上一下，无固定方向 | \`fluctuated between\` 最低值 \`and\` 最高值 |

### 关键：越涨越慢怎么判断

表里年份每隔三年一个（洗衣机 83.7 → 91.7 → 96.7 → 98.2）：
- 每三年多了 **8.0** → **5.0** → **1.5**
- 每一段都是三年，增加的数量越来越少 → **越涨越慢** → \`growth slowed\`、\`leveled off\`

**每段时间一样长时，比较每一段变了多少**，才看得出是越涨越快还是越涨越慢。表里没画线，算出每段增加量一样能写出形状。

### 波动线不能写 rose / fell

蔬菜价格六年是 4.6、5.3、4.4、5.1、4.5、4.7 —— 开头结尾差不多，中间一上一下，没有一直往一个方向变。

\`\`\`
Vegetable prices in the city fluctuated between 4.4 and 5.3 yuan per kilogram
  from 2019 to 2024, with no clear upward or downward trend.
\`\`\`

把最低和最高写出来，读者就能画出它在 4.4 到 5.3 之间上下变动。

### 峰值 + 算出来的对比

\`less than half the peak\` 是算出来的：5.4 ÷ 11.2 ≈ 0.48，不到一半。**这种算出来的对比是拿分点。**`,
  },
  {
    id: 'c12-percentage-points',
    category: 'course_method',
    title: '1.2 · 百分点 vs 相对变化：两个比例相减是百分点',
    tag: '第1讲 · 写变化',
    source: '1.2 写变化',
    enTemplate:
      '[[The share of graduates who started their own businesses doubled from 1.3% in 2013 to 2.6% in 2018, a rise of only 1.3 percentage points.]]',
    zhMeaning:
      '自主创业的毕业生比例从 2013 年的 1.3% 翻了一番到 2018 年的 2.6%，仅上升了 1.3 个百分点。',
    usageTip:
      'doubled 说相对变化（变成原来两倍），only 1.3 percentage points 说绝对差 —— 两个都写，读者不会误以为创业的人多了很多。',
    detail: `### 两个概念

| | 算法 | 单位 |
|---|---|---|
| **百分点**（绝对差） | 2.6 − 1.3 = 1.3 | percentage points |
| **相对变化** | 1.3 ÷ 1.3 = 100% | % |

### ⚠️ 不能写 rose by 1.3%

\`rose by 1.3%\` 的意思是「在原来那个比例的基础上再增加它自己的 1.3%」→ 1.3 × 1.013 ≈ 1.317，离 2.6 差得很远。

### 最不易误会的写法

**写出起点和终点两个百分比，再补上相差多少个百分点：**

\`\`\`
The share of graduates who started their own businesses doubled from 1.3% in 2013 to 2.6% in 2018,
  a rise of only 1.3 percentage points.
\`\`\`

- \`doubled\` → 相对变化
- \`only 1.3 percentage points\` → 实际只多了 1.3 个百分点，创业的人还是很少

### 下降同理

就业比例 68.1% → 60.7%：
- 百分点：68.1 − 60.7 = **7.4 个百分点**
- 相对变化：7.4 ÷ 68.1 ≈ **11%**

\`\`\`
The share of graduates who found jobs fell from 68.1% to 60.7%,
  a drop of 7.4 percentage points.
\`\`\`

想写相对变化就除以起点，并**在句子里写明是相对变化**：\`a relative drop of about 11%\`。

### 数量（不是比例）没有百分点

公园数量多了 264 座，相对变化 264 ÷ 406 ≈ 65% —— 数量本身不是比例，变化只能写「多了多少座」或写相对变化。`,
  },
  {
    id: 'c12-tense',
    category: 'course_method',
    title: '1.2 · 时态看图上的时间：过去 / 预测 / 无年份调查',
    tag: '第1讲 · 写变化',
    source: '1.2 写变化',
    enTemplate:
      'The share [[rose]] from 12.5% in 2010 to 22.0% in 2025, and [[is projected to reach]] 30.0% by 2035.',
    zhMeaning:
      '该比例从 2010 年的 12.5% 上升到 2025 年的 22.0%，预计到 2035 年达到 30.0%。',
    usageTip:
      '已发生的年份用一般过去时；图上标了预测的用 is projected to / is expected to / will；没有年份的调查用一般现在时，只写高低不写涨跌。',
    detail: `### 三种时态

| 图上的时间 | 时态 |
|---|---|
| 已经过去的年份（实线） | 一般过去时 \`rose\` / \`fell\` |
| 图上标明是预测（虚线） | \`is projected to\` / \`is expected to\` / \`will\` |
| 没有年份的调查 | 一般现在时，**只写高低，不写涨跌** |

### ⚠️ 只有图上标了预测才能用将来时

图上没有预测，**就不要自己编一个将来的数字**。

### ⚠️ 无年份调查图不能写涨跌

2025 年英二「某社区老年人主要日常休闲活动调查」：看电视 90.8%、散步 68.3%、养花 34.7%、阅读 31.8%、下棋 18.4%。

五根柱子**不是同一个量在几年里的数字**，是同一次调查里五种不同活动的比例 → 谈不上涨还是跌。

❌ \`fell from 90.8% to 18.4%\`
✅ \`Watching TV is chosen by 90.8% of the older residents surveyed, while playing chess is chosen by only 18.4%.\`

两处 \`is chosen\` 都是一般现在时。写成 \`was chosen\`（报告调查当时的结果）也不算错，**不对的是把这几项写成涨跌**。

> 英二 2024、2025、2026 年的大作文都是这种没有年份的调查图。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 1 讲 · 1.3 写比较
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c13-subtraction-division',
    category: 'course_method',
    title: '1.3 · 减法算差，除法算倍数：先算再写，别让读者自己算',
    tag: '第1讲 · 写比较',
    source: '1.3 写比较',
    enTemplate:
      '[[Rural deliveries doubled in 2020, from 15 billion to 30 billion parcels.]]',
    zhMeaning: '2020 年农村快递量翻了一番，从 150 亿件增至 300 亿件。',
    usageTip:
      '除出来接近 2、3 这样的整数 → 写倍数；只有 1.3 这样的一点几 → 用 by 直接写出多了多少，读者更容易想明白。',
    detail: `### 为什么写比较

只把两个数字写出来：
\`In 2019, rural areas handled 15 billion parcels, and in 2020, they handled 30 billion.\`

两个数字都对了，但**读者要自己去算** 2020 比 2019 多了多少，还要自己判断这个变化算大还是算小。

**阅卷的人想看的，是你从图上看出了什么。**

### 减法 vs 除法

农村 15 → 30，总体 64 → 83：

| | 减法（多了多少） | 除法（变成几倍） |
|---|---|---|
| 农村 | 30 − 15 = **15** | 30 ÷ 15 = **2**（翻一番） |
| 总体 | 83 − 64 = **19** | 83 ÷ 64 ≈ **1.3**（多 30% 左右） |

用减法比：农村 15、总体 19，**两个差不多**。
用除法比：农村翻一番、总体只多 30%，**差得远**。

→ **农村用倍数写，总体用 by 写出多了多少。** 两句放一起，读者看得出农村长得比总体快得多。

### 选哪种

- 除出来**接近 2、3 这样的整数** → 写倍数（\`doubled\` / \`tripled\`）
- 结果只有 **1.3 这样的一点几** → 写成倍数读者不容易想出多了多少，用 \`by\` 直接写出多了多少更清楚`,
  },
  {
    id: 'c13-nearly-more-than',
    category: 'course_method',
    title: '1.3 · 倍数写准：nearly / more than / 别用 times more than',
    tag: '第1讲 · 写比较',
    source: '1.3 写比较',
    enTemplate:
      '[[The number of air conditioners per 100 households nearly doubled between 2014 and 2023, rising from 75.2 to 145.9.]]',
    zhMeaning:
      '每百户空调拥有量在 2014 至 2023 年间几乎翻了一番，从 75.2 台升至 145.9 台。',
    usageTip:
      '写倍数前先做除法：比最近的整数小一点写 nearly / almost，大一点写 more than。倍数后面一定要写出被比的是哪一项。',
    detail: `### 先做除法，再决定用词

145.9 ÷ 75.2 ≈ **1.94** → 在数轴上 1.94 在 2 的左边，**还差一点才到 2** → 写 \`nearly doubled\`（直接写 doubled 就比实际说多了）

| 除法结果 | 写法 |
|---|---|
| 比最近整数**小一点** | \`nearly\` / \`almost\` |
| 比最近整数**大一点** | \`more than\` |
| 正好是整数 | \`doubled\` / \`tripled\` |

### 倍数后面必须写出被比的那一项

\`\`\`
Safety is the primary concern of 46.3% of consumers,
  nearly twice the figure for price.
This share is also more than 4 times the figure for convenience, which stands at 10.7%.
\`\`\`

- 46.3 ÷ 24.9 ≈ 1.86 → \`nearly twice the figure for price\`
- 46.3 ÷ 10.7 ≈ 4.33 → \`more than 4 times the figure for convenience\`

\`the figure for X\` = 「X 那一项的数字」，用来指明被比的是谁。

### ⚠️ 避开 4 times more than

\`4 times more than\` 有歧义：有人理解成是对方的四倍，有人理解成比对方多出四倍（也就是对方的五倍）→ **阅卷的人没法确定你说的是哪一个**。

✅ \`nearly twice the figure for price\` —— 意思只有一种。`,
  },
  {
    id: 'c13-decrease-fraction',
    category: 'course_method',
    title: '1.3 · 变少不说「几倍」，说剩下几分之几 / 减掉几分之几',
    tag: '第1讲 · 写比较',
    source: '1.3 写比较',
    enTemplate:
      '[[The number of letters sent fell to a quarter of the 2014 level]], [[a drop of three quarters]].',
    zhMeaning: '寄信数量降至 2014 年水平的四分之一，减少了四分之三。',
    usageTip:
      'times 说的是「乘以」，用在变少上读者不知道你是说降到了原来的四分之一还是别的意思。to 后面写剩下多少，by 后面写减掉多少。',
    detail: `### 为什么不能用 decreased 4 times

\`times\` 说的是**乘以**，用来写变大。用在变少上，读者不知道你是说「降到了原来的四分之一」还是别的意思。

### 正确做法：用除法算分数

800 万封 → 200 万封：
- 剩下：200 ÷ 800 = **四分之一** → \`to a quarter of the 2014 level\`
- 减掉：800 − 200 = 600，600 ÷ 800 = **四分之三** → \`by three quarters\`

### to 和 by 的分工（和写变化时一致）

| | 后面写 |
|---|---|
| \`to\` | 降到了多少（剩下的部分） |
| \`by\` | 降了多少（减掉的部分） |

### 单位也要换算

800 万封 → 英文 \`eight million\`（英文里没有「万」，要换成 million）。`,
  },
  {
    id: 'c13-majority-rule',
    category: 'course_method',
    title: '1.3 · 排第一 ≠ 大多数：超过一半才能用 majority / most',
    tag: '第1讲 · 写比较',
    source: '1.3 写比较',
    enTemplate:
      '[[Distinctive features were the most common factor, accounting for 36.3%, followed by service at 26.8%.]] [[Even so, the top factor was chosen by just over a third of the consumers, not by a majority.]]',
    zhMeaning:
      '特色是最常见的因素，占 36.3%，其次是服务，占 26.8%。即便如此，排名第一的因素也只被略超三分之一的消费者选择，并非多数。',
    usageTip:
      '排第一只能说它是 the largest share / the most common factor。majority 和 most 说的是超过一半的人 —— 36.3% 是每三个人里一个多一点。',
    detail: `### 判定规则

| 说法 | 门槛 |
|---|---|
| \`the largest share\` / \`the most common factor\` / \`the top concern\` | 排第一就够 |
| \`a majority\` / \`most\` | **必须超过 50%** |

### 错例

特色 36.3%（最大的一块），写 \`most consumers\` ❌
→ 36.3% 不到一半，**最大的一项不一定超过一半**。

### 正确写法

\`\`\`
Distinctive features were the most common factor, accounting for 36.3%, followed by service at 26.8%.
Even so, the top factor was chosen by just over a third of the consumers, not by a majority.
\`\`\`

\`followed by\` 用来接着写排第二的那一项，同时把它的百分比也写进同一句。

### 可以相加的情况

饼图三块 39.3% + 32.8% + 27.9% = 100%，**每个消费者只算在一块里** → 几块可以相加。
39.3 + 32.8 = **72.1%**，超过一半 → 可以说大多数消费者能接受，**但句子里要写清是完全接受和部分接受这两块加起来的**。

\`\`\`
Only 39.3% of consumers say they fully accept elderly care robots.
Together with the 32.8% who accept them partly, 72.1% are open to the idea, a clear majority.
\`\`\`

### 不能相加的情况（多选题）

2025 英二「老年人日常休闲活动」：90.8 + 68.3 + 34.7 + 31.8 + 18.4 = **244%** > 100%
→ 说明有人选了不止一项，一位老人可以既看电视又散步。

所以 90.8% **不是**看电视在所有活动里占的份额，而是**受访的老人里有 90.8% 选了看电视**。

**多选题里每个百分比的分母都是全体受访者，不能相加，也不能写成「占了所有活动的百分之多少」。**

但**同一批老人里两项的人数还是可以比**：90.8 ÷ 18.4 ≈ 4.93 → \`nearly 5 times\`

\`\`\`
Nearly five times as many older residents chose watching TV as chose playing chess.
\`\`\`

### 多选题里单项可以和 50% 比

2026 英二「儿童户外活动看法」：满足好奇心 54.6%、促进观察力 54.5%（四项加起来 179.5%，是多选）。
- 54.6 − 54.5 = 0.1 个百分点 → **不能说远远超过第二名**，只写它最高也不好（读者会以为比别的多出不少）→ 写 \`almost the same proportion\`
- 54.6% > 50% → **可以写 \`more than half of the respondents\`**

\`\`\`
More than half of the respondents say outdoor activities satisfy children's curiosity,
  and almost the same proportion say they sharpen children's observation, at 54.6% and 54.5% respectively.
Fewer mention physical fitness, at 37.2%, or closer bonds between parents and children, at 33.2%.
\`\`\``,
  },
  {
    id: 'c13-overtake-gap',
    category: 'course_method',
    title: '1.3 · 排名变化与差距变化：overtake / the gap narrowed',
    tag: '第1讲 · 写比较',
    source: '1.3 写比较',
    enTemplate:
      '[[Air conditioners overtook both washing machines and refrigerators in 2017, and have stayed in first place since then.]]',
    zhMeaning:
      '空调在 2017 年超过了洗衣机和电冰箱，此后一直位居第一。',
    usageTip:
      '一项超过另一项、排名换位置用 overtake；两项之间的差距变小用 the gap narrowed，变大用 the gap widened。',
    detail: `### 排名换位置

2014 年空调台数最少；2017 年空调 96.1 台，超过洗衣机 91.7 台和电冰箱 95.3 台，此后一直排第一。

\`\`\`
Air conditioners overtook both washing machines and refrigerators in 2017,
  and have stayed in first place since then.
\`\`\`

### 差距变化

就业 vs 升学（2013 → 2018）：
- 2013：68.1 − 26.3 = **41.8 个百分点**
- 2018：60.7 − 34.0 = **26.7 个百分点**
- 差距变小 → \`the gap narrowed\`

\`\`\`
Meanwhile, the gap between graduates who found jobs and those who went on to further study
  narrowed from 41.8 to 26.7 percentage points.
\`\`\`

**两个比例相比，相减的差写成百分点。**

### 自检

比较句写完，回到图上再算一遍：句子里写的倍数、写的 majority，用图上的数字能不能算出来。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 1 讲 · 1.4 书面、准确
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c14-three-checks',
    category: 'course_method',
    title: '1.4 · 写完一句问三个问题：用词 / 指代 / 一句一个判断',
    tag: '第1讲 · 书面准确',
    source: '1.4 书面、准确',
    enTemplate:
      '[[54.3% of the residents surveyed exercise alone, while only 15.8% joined group activities.]]',
    zhMeaning:
      '受访居民中 54.3% 独自锻炼，而只有 15.8% 参加团体活动。',
    usageTip:
      '准确 = 读者手里只有图和你的句子，也能知道你说的是哪一项、哪个数字。三个问题：这个词对着图知道是多少/是什么吗？这个代词马上找得到指什么吗？这一句是不是只说一个判断？',
    detail: `### 什么叫「准确」

> 读的人手里**只有图和你的句子**，也能知道你说的是哪一项、哪个数字。

### 开头那句错在哪

\`\`\`
A lot of people exercise alone, and this shows they are too busy to join group activities,
so the government should do something.
\`\`\`

阅卷老师手里只有这张图和你这一句，他读到哪里会停下来想问你一句「多少」「哪一个」？

| 位置 | 问题 |
|---|---|
| \`a lot of people\` | 多少人？图上有 54.3%，超过一半 |
| \`this\` | 指什么？独自锻炼的人多，还是参加团体活动的人少？ |
| \`do something\` | 政府该做什么？句子里没写 |
| 整句 | 写了三个判断：图上的事实 + 一个原因 + 一条建议。其中 \`too busy\` 这个原因**图上根本没有** |

### 三类问题

1. **用词** —— 这个词对着图，知不知道说的是多少、是什么？
2. **指代** —— it / which / they / this / that，读者能不能马上找到指什么？
3. **一句一个判断** —— 读者分不清哪部分是图上的、哪部分是你猜的

### 改后

\`\`\`
54.3% of the residents surveyed exercise alone, while only 15.8% joined group activities.
One likely reason is that group activities need a fixed time, which is hard for busy people to keep.
Community centers could offer group classes in the evenings when more residents are free.
\`\`\`

- \`a lot of people\` → 图上的数字 \`54.3%\`
- 图上两个数字放一句里比（\`while\`）= 一个判断
- \`too busy\` 图上没有 → 写成推测（\`One likely reason is that\`）
- \`do something\` → 说清谁来做（community centers）、做什么（evening group classes）
- 原来那句里的 \`this\` 和 \`they\` 都不需要了，因为每一句都把要说的人和事直接写了出来

> 书面、准确，**不靠难词，也不靠长句**，靠的是读的人对着图知道你说的是哪一项、哪个数字。`,
  },
  {
    id: 'c14-wording',
    category: 'course_method',
    title: '1.4 · 用词：把「多少」写进句子，不说图上没有的意思',
    tag: '第1讲 · 书面准确',
    source: '1.4 书面、准确',
    enTemplate:
      '[[The health literacy level of Chinese residents nearly tripled, from 8.8% in 2012 to 25.4% in 2021.]]',
    zhMeaning:
      '中国居民健康素养水平几乎增长了两倍，从 2012 年的 8.8% 升至 2021 年的 25.4%。',
    usageTip:
      '读者会问「多少」的地方，就把图上的数字写进去。改法相同：a lot → 具体数字，really fast → 和什么比快要说清。',
    detail: `### 原则一：读者会问「多少」的地方，把图上的数字写进去

❌ \`The health literacy level has improved a lot.\`
→ 好了多少？从哪一年到哪一年？读者只能自己回图上找。

✅ \`The health literacy level of Chinese residents nearly tripled, from 8.8% in 2012 to 25.4% in 2021.\`

### 「快」要有比较对象

❌ \`After 2016, the level went up really fast.\`
→ 快，是和什么比快？读者不知道。

✅ \`\`\`
The rise was much faster after 2016.
The level gained about 14 percentage points in 5 years,
  compared with fewer than 3 points in the 4 years before.
\`\`\`

后 5 年的 14 个百分点和前 4 年的不到 3 个百分点放一起，读者就知道「快」是和前 4 年比。
**比例的变化用百分点说。**

### 原则二：不说图上没有的意思

❌ \`Most consumers care about distinctive features.\`
→ \`most\` 要超过一半，特色只有 36.3%。

✅ \`Distinctive features were the top concern, chosen by 36.3% of consumers.\`
→ \`the top concern\` 说排第一，\`36.3%\` 说它占多大，两点图上都有。

❌ \`Price is not important to consumers.\`
→ 图上只统计「每个人最关注哪一个因素」，只有 8.4% 把价格放第一，**其他人也可能在乎价格，只是没排第一**。\`not important\` 比图说的多了。

✅ \`Price was the main concern for only 8.4% of consumers.\`

> 准确，不只是把数字写上，**还要不说图上没有的意思**。

### 原则三：主语写清「这是什么的数量」

❌ \`Air conditioners increased a lot.\`
→ 增加的是什么？价格、销量，还是每 100 户有几台？

✅ \`The number of air conditioners per 100 households nearly doubled, from 75.2 to 145.9.\`

### 原则四：别用口语词，别写缩写

| 口语 / 模糊 | 书面 / 准确 |
|---|---|
| \`crazy about\` | （图上没说着迷，删掉） |
| \`old people\` | \`older residents\`（既客气也说清是这个市的老年居民） |
| \`now\` | 具体年份 |
| \`didn't\` | \`did not\`（正式答卷不写缩写） |

> **书面不是换成难词。** \`share\`、\`more than doubled\` 都是很普通的词，它们写清了是什么比例、涨了多少。

### 原则五：建议要说清「谁来做、做什么」

❌ \`The government should do something to help them.\`

✅ \`\`\`
Since only 41% can book a hospital appointment online,
  communities could offer short classes on this skill.
\`\`\`

理由来自图上最低的那一项（41%），谁来做（communities）、做什么（开短期课程教网上挂号）都写清了。`,
  },
  {
    id: 'c14-reference',
    category: 'course_method',
    title: '1.4 · 指代：读者找得到就留，找不到就把名词写出来',
    tag: '第1讲 · 书面准确',
    source: '1.4 书面、准确',
    enTemplate:
      '[[This shift from jobs to further study deserves attention.]]',
    zhMeaning: '这种从就业转向升学的变化值得关注。',
    usageTip:
      '不是见到 this / that 就加名词，要问读者能不能马上找到它指什么。前面只有一个数字时 that 找得到，就留着。',
    detail: `### 判定标准

**读者能不能马上找到这个代词指什么？** 找得到就留着，找不到就把名词写出来。

### it 找不到 → 写出名词

❌ \`According to the chart, over half of the people think it can satisfy kids' curiosity.\`
→ 这是第一句，前面什么都没有，\`it\` 找不到可以指的东西。写的人心里想的是户外活动，可读者不知道。

✅ \`According to the survey, 54.6% of the respondents believe that outdoor activities satisfy children's curiosity.\`
- \`it\` → \`outdoor activities\`
- \`the people\` → \`the respondents\`（这是一项调查，选这一项的是参加调查的人）
- \`kids\` → \`children\`（偏口语）

### which 有歧义 → 用名词替代

❌ \`Physical fitness was chosen by 37.2%, and parent-child interaction by 33.2%, which is surprising.\`
→ \`which\` 前面有两个数字，读者不知道让你吃惊的是哪一个，还是两个都是。

✅ \`Physical fitness ranks only third, at 37.2%, a result that may seem surprising.\`
→ 用 \`a result\` 这个名词代替 \`which\`，指的就是「强身健体只排第三」这个结果。

### this 有歧义 → 后面加名词

❌ \`The share of graduates going on to further studies rose from 26.3% to 34%, while the share finding jobs fell from 68.1% to 60.7%. This deserves attention.\`
→ 前面有两个变化（升学多了、就业少了），\`this\` 指哪一个？还是两个一起？

✅ \`This shift from jobs to further study deserves attention.\`
→ \`shift\` = 转向，把两个变化合在一起说，读者知道 \`this\` 指两个变化一起。

### that 找得到 → 留着不改

✅ \`Only 2.6% of graduates started their own businesses in 2018, but that was twice the figure for 2013.\`
→ \`that\` 前面只有一个数字（2.6%），读者马上找得到 → 不用改。

### it 语法上两种都通 → 把名词再写一遍

❌ \`Mobile reading rose and paper reading fell, and it is becoming more and more popular.\`
→ \`it\` 离 \`paper reading\` 最近，读者会先把它和纸质书连起来，可写的人想说的是手机阅读。

✅ \`\`\`
Mobile reading is becoming more popular: the share of adults who read on phones rose from 62% to 78%.
\`\`\`

### they 有歧义 → 换成具体的量

❌ \`Paper books are still popular, but they decreased by 7%.\`
→ \`they\` 可以是纸质书、读纸质书的人、或那个比例。而且 \`by 7%\` 读者可能以为是相对降幅。

✅ \`The share of adults who read paper books fell by 7 percentage points, from 58% to 51%.\``,
  },
  {
    id: 'c14-one-judgment',
    category: 'course_method',
    title: '1.4 · 一句一个判断：图上的事实 / 你的推测 / 你的建议要分开',
    tag: '第1讲 · 书面准确',
    source: '1.4 书面、准确',
    enTemplate:
      '[[Of the students surveyed, 59.5% read on their phones to gain knowledge, while 21.3% do so to pass the time.]] [[This finding suggests that for most students, the phone is mainly a learning tool.]]',
    zhMeaning:
      '受访学生中 59.5% 用手机阅读来获取知识，而 21.3% 是为了消磨时间。这一发现表明，对大多数学生来说手机主要是学习工具。',
    usageTip:
      '图上两个数字放一句里比（while）是一个判断，没问题。看法单独成句用 suggests；建议留到评论段。learn knowledge → gain knowledge。',
    detail: `### 错例：一句里四个判断

\`\`\`
Most students read on phones to learn knowledge, which shows phones are useful,
but 21.3% just kill time, so schools should guide them.
\`\`\`

| 判断 | 性质 |
|---|---|
| 学习知识的人最多 | 图上的 |
| 手机有用 | 你的看法 |
| 21.3% 在消磨时间 | 图上的 |
| 学校该引导 | 建议 |

读者一会儿读到图上的数字，一会儿读到你的看法，读完不知道这一句主要想说什么。

### 改法

**第一步 · 图上的两个数字放一句里比**（这是一个判断）
\`\`\`
Of the students surveyed, 59.5% read on their phones to gain knowledge,
  while 21.3% do so to pass the time.
\`\`\`
> ⚠️ 英语里 \`knowledge\` 一般不和 \`learn\` 搭配 → 用 \`gain knowledge\`。

**第二步 · 看法单独成句，用 suggests**
\`\`\`
This finding suggests that for most students, the phone is mainly a learning tool.
\`\`\`
\`suggests\` 说明这是从数字推出来的看法，不是图上直接写的。
59.5% 超过一半，这里用 \`most\` 没错。

**第三步 · 建议留到后面的评论段单独写。**

### 另一个例子：逗号连两个完整句子

❌ \`The number of parks rose every year, it reached 670 in 2022.\`
→ 逗号两边各是完整句子，各有主语和动词。**英文里两个完整句子不能只用逗号连。**
→ 这两半说的是同一个判断（公园一年比一年多，到 2022 年达到 670 座）→ 并成一句，后半句 \`it reached\` 改成 \`reaching\`。

✅ \`The number of parks rose every year, reaching 670 in 2022.\`

### 两个判断 → 两句，句号隔开

❌ \`Parks increased quickly, this shows people need more green space.\`
→ 公园增加得快是图上的，人们需要更多绿地是你的推测，图上没有。

✅ \`\`\`
The number of parks grew quickly, by 264 in two years.
This may reflect residents' need for green space close to home.
\`\`\`
推测那一句用 \`may\`。这里的 \`this\` 读者找得到（指前一句说的公园增加）。

### 最复杂的例子：四个判断拆四句

❌ \`Only 39.3% fully accept elderly care robots, and safety is the biggest concern, because the robots are not safe enough, so companies should improve them.\`

图上有：39.3% 完全接受、46.3% 最关注安全。
图上没有：机器人不够安全（这是猜的）、公司该改进什么（\`improve them\` 没说改进什么）。

✅ \`\`\`
Only 39.3% of consumers fully accept elder care robots, while 27.9% do not accept them at all.
Safety is their top concern, named by 46.3% of the respondents.
Many consumers may worry that the robots could fail at critical moments.
Manufacturers could therefore put safety testing first.
\`\`\`

第三句是猜测用 \`may\`，第四句是建议说清了谁来做（manufacturers）、做什么（把安全测试放第一位）。

> **一个判断写一个句子，两个判断写两个句子，中间用句号。**`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 2 讲 · 2.1 描述段：先写主旨句，再挑数据
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c21-topic-sentence',
    category: 'course_method',
    title: '2.1 · 描述段第一句写主旨句，后面每个数字都用来证明它',
    tag: '第2讲 · 描述段',
    source: '2.1 描述段：先写主旨句，再挑数据',
    enTemplate:
      '[[The line chart shows that]] the proportion of Chinese residents with basic health literacy [[nearly tripled from 2012 to 2021]], [[rising much faster after 2016]].',
    zhMeaning:
      '该折线图显示，具备基本健康素养的中国居民比例在 2012 至 2021 年间几乎增长了两倍，2016 年之后上升明显加快。',
    usageTip:
      '开头 The line chart shows that 告诉读者这是什么图，后面接主要信息。量是什么、哪几年、调查的是谁，都要写准确。',
    detail: `### 为什么不能把数字全抄下来

2023 英二折线图有十个数字。左边那段把十个数字一个不落写下来，**每个数字都写对了** —— 可是读完你能马上说出这张图主要说明了什么吗？

读者得自己把十个数字排一排、比一比，才看得出「长到原来将近三倍，而且后几年长得更快」。

> **把数字排一排、比一比，找出最主要的变化 —— 这本来应该是写的人替读者做好的。**

### 主旨句 + 数据

1. **第一句 = 主旨句**：说出这张图最主要的信息
2. **后面挑数据**：只写能证明主旨句的那几个数字，其余不写
3. 主旨句在前、数据在后，**后面每一个数字都是用来证明主旨句里某一个说法的**

### 找主要信息的三条路

| 图的类型 | 怎么看 |
|---|---|
| 有年份的图 | 看**怎么变**、**哪几年变得快** |
| 有两组数据的 | 看**两组哪里不同** |
| 只有一个时间点的 | **排高低**、**找断层** |

### 挑数据的规则

**要写**：起点、转折点、终点、最高的一项、断层两边的数字
**不写 / 合起来写**：夹在中间一路往同方向变的、几项挨得很近的

### 例：为什么只写三个数字

主旨句说「将近三倍」+「2016 年后涨得更快」：
- 证明「将近三倍」需要**起点和终点**（8.8% / 25.4%）
- 证明「2016 年后更快」需要**2016 年那个数字**（11.58%）
- 其余七个数字夹在中间，只能说明「一直在涨」，而起点终点已经说明了 → **不写**

\`\`\`
The line chart shows that the proportion of Chinese residents with basic health literacy
  nearly tripled from 2012 to 2021, rising much faster after 2016.
The figure was 8.8% in 2012 and rose slowly to 11.58% in 2016,
  but then climbed quickly to 25.4% in 2021.
\`\`\`

### 自检两句

1. 一个只读你这一段的人，**能不能说出这张图主要说明了什么**？
2. 你写的每一个数字，**是不是都在证明主旨句里的某一个说法**？`,
  },
  {
    id: 'c21-two-groups',
    category: 'course_method',
    title: '2.1 · 两组数据：主旨句说出两组哪里不同，变化大的那组多写几个数字',
    tag: '第2讲 · 描述段',
    source: '2.1 描述段：先写主旨句，再挑数据',
    enTemplate:
      '[[The chart shows that the number of parcels delivered in China rose markedly from 2018 to 2020, and the number in rural areas grew even faster.]]',
    zhMeaning:
      '该图显示，2018 至 2020 年中国快递件数显著增长，农村地区的增长更快。',
    usageTip:
      '两组数据时主旨句要说出两组哪里不同。总体是用来对照的，写起点终点就够；农村是重点，三个数字都写，因为翻一番正好发生在 15→30 这一步。',
    detail: `### 两组图怎么找主要信息

2022 英二快递图：总体 51→64→83，农村 12→15→30

1. **先看整体怎么变**：两组都在涨
2. **再把两组比一比**：总体涨到原来 1.6 倍左右，农村涨到 2.5 倍
3. 而且光 2019→2020 这一年，农村就从 15 翻了一番变成 30

→ 主要信息：**快递件数都在增加，农村增加得更快**。

### 挑数据

| 组 | 写几个数字 | 为什么 |
|---|---|---|
| 总体（对照组） | 起点 + 终点（51、83） | 用来和农村对照就够 |
| 农村（重点） | 三个都写（12、15、30） | 翻一番正好发生在 15→30 这一步 |

**总体的 64 不写** —— 它在 51 和 83 中间，只能说明总体在涨，起点终点已经说明了。

### 规则

> 图上有两组数据时，主旨句要说出**两组哪里不同**；**变化更大的那一组多写几个数字**，把这个不同证明出来。`,
  },
  {
    id: 'c21-fault-line',
    category: 'course_method',
    title: '2.1 · 单时间点图：排高低、找断层，挨得近的合起来写',
    tag: '第2讲 · 描述段',
    source: '2.1 描述段：先写主旨句，再挑数据',
    enTemplate:
      '[[Satisfying curiosity and improving observation skills lead the list, well ahead of the other two.]] [[Each of them is chosen by about 55% of the respondents.]]',
    zhMeaning:
      '满足好奇心和提升观察力排在最前，远高于另外两项。它们各自被约 55% 的受访者选择。',
    usageTip:
      '前两项只差 0.1 个百分点 → 合起来写约 55%；后两项都在断层下面，放进同一句写。分成两组写，读者才看得出哪两项高、哪两项低。',
    detail: `### 断层是什么

2026 英二「儿童户外活动看法」：54.6% / 54.5% / 37.2% / 33.2%

按高低排一排：前两项都在 55% 左右、几乎一样高；后两项在 33%–37% 之间，比前两项低 17 个百分点以上。

**相邻两项之间突然差出一大截 —— 这样的地方叫断层。**

→ 主要信息：**满足好奇心和促进观察力并列第一，明显高于另外两项。**

### 写法

\`\`\`
The bar chart shows what people see as the main benefits of outdoor activities for children:
  satisfying curiosity and improving observation skills lead the list, well ahead of the other two.
Each of them is chosen by about 55% of the respondents.
Building physical fitness and strengthening parent-child interaction,
  by contrast, are chosen by only 37.2% and 33.2% respectively.
\`\`\`

- 调查没有年份 → **一般现在时**
- \`what people see as the main benefits\` 说清这次调查问的内容（**是看法，不是孩子实际参加了哪些活动**）
- \`lead the list\` = 排在最前面
- 四个数字都可以写，但**要分成两组写** —— 一项一项排下去，读者就看不出哪两项高哪两项低

### 多选题的百分比要写 of the respondents

四个百分比加起来超过 100%，说明是多选 → **每个百分比的意思是「选了这一项的人占全部受访者的多少」**，英文句子里要写 \`of the respondents\`。

### 规则

> 只有一个时间点的图：**先排高低，找断层，再按组写**。挨得很近的几项**合起来写一个数字**。`,
  },
  {
    id: 'c21-nearly-half',
    category: 'course_method',
    title: '2.1 · 最大的一项不一定超过一半：没超就写 nearly half',
    tag: '第2讲 · 描述段',
    source: '2.1 描述段：先写主旨句，再挑数据',
    enTemplate:
      '[[Short video platforms are the most common main news source among students at a university, chosen by nearly half of them.]]',
    zhMeaning:
      '短视频平台是某高校学生最主要的新闻来源，将近一半的学生选择它。',
    usageTip:
      '46% 接近一半又没超过一半 → 写 nearly half 是准确的；不能写 most students 或 the majority。很小的几项合起来写一个数字。',
    detail: `### 饼图例：新闻渠道

短视频平台 46%、新闻客户端 25%、社交媒体 16%、电视 8%、报纸 5%（每人只选一项，加起来 100%）

**主要信息**：短视频平台是最常用的新闻渠道，将近一半的学生选它；电视和报纸很少有人用。

### ⚠️ 46% 不到一半

最大的一项不一定占大多数 → **不能写 \`Most students\`，也不能写 \`The majority\`**。

✅ \`nearly half\`（将近一半）—— 46% 接近一半又没超过一半，这个说法是准确的。
✅ \`the largest share\` / \`the most common main news source\`

### 挑数据

- 最大的一块写准确数字（46%）
- 第二名第三名也写出来（25%、16%），读者才看得出第一名比别的多出多少
- 电视和报纸都很小 → **合起来写一个 13%**

\`\`\`
The pie chart shows that short video platforms are the most common main news source
  among students at a university, chosen by nearly half of them.
Short video platforms account for 46%, almost twice the share of news apps at 25%,
  and 16% of the students choose social media.
Only 13% of them mainly get their news from television or newspapers.
\`\`\`

### 表格：先算出变化再挑数据

2024 出行方式表（2015 vs 2024）：公交 38%→28%、私家车 30%→26%、骑行步行 20%→14%、地铁 12%→32%

**先在表格右边加一列，算出每种方式变了多少**（单位都是百分点）：
公交 −10、私家车 −4、骑行步行 −6、地铁 **+20**

→ 主要信息：**地铁从用的人最少变成用的人最多，其余三种用的人都少了。**

**主旨句只写变化的方向和排名，具体数字留到后面的句子。**

\`\`\`
The share of the subway rose from 12% to 32%, an increase of 20 percentage points.
The bus, which used to come first at 38%, fell to 28%,
  and private cars and cycling or walking each lost a few points.
\`\`\`

- 地铁变化最大 → 起点终点都写 + 涨了多少
- 公交从第一名降到第二名 → 也写两个数字
- 私家车和骑行步行减少得少 → **合起来写半句，不写具体数字**

> 表格里数字多的时候，**先算出变化，再挑数据**。变化最大的那一项多写几个数字，变化小的几项合起来写。`,
  },
  {
    id: 'c21-crossover',
    category: 'course_method',
    title: '2.1 · 两条线高低换位置：起点谁高、何时交叉、终点谁高',
    tag: '第2讲 · 描述段',
    source: '2.1 描述段：先写主旨句，再挑数据',
    enTemplate:
      '[[The line chart shows that from 2014 to 2024, the share of people aged 60 and over in a city kept rising, and overtook that of children aged 0 to 14.]]',
    zhMeaning:
      '该折线图显示，2014 至 2024 年某市 60 岁及以上人口占比持续上升，并超过了 0 至 14 岁儿童的占比。',
    usageTip:
      'that of children 里的 that 指前面的 the share —— 比的是两个比例，不是老人和儿童的人数。交叉的时间写在中间。',
    detail: `### 交叉图怎么找主要信息

老人比例 15.5%→21.0%，儿童比例 18.2%→14.6%，两条线在 2016–2018 年之间交叉。

1. **先看整体怎么变**：老人比例一直涨，儿童比例一直降
2. **再把两条线比一比**：2014 年儿童比例比老人高；2024 年反过来，老人比儿童高 6.4 个百分点

→ 主要信息：**老人的比例超过了儿童，两条线的高低换了位置。**

### 写法

\`\`\`
The line chart shows that from 2014 to 2024, the share of people aged 60 and over in a city
  kept rising, and overtook that of children aged 0 to 14.
In 2014, 18.2% of the population were children, and 15.5% were older people.
The two groups changed places between 2016 and 2018,
  and by 2024, older people accounted for 21%, compared with only 14.6% for children.
\`\`\`

### 挑数据

- **起点**两条线各写一个数字 → 说明一开始儿童比例高
- **终点**也各写一个数字 → 说明后来老人比例高
- **交叉的时间**写在中间
- 其余数字不写

### ⚠️ that of 的指代

\`that of children\` 里的 \`that\` 指前面的 \`the share\` —— **比的是两个比例，不是老人和儿童的人数**。

> 两条线的高低换了位置，就写清楚：**起点谁高，什么时候交叉，终点谁高**。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 2 讲 · 2.2 句与句怎么接
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c22-what-does-it-do',
    category: 'course_method',
    title: '2.2 · 写下一句之前先问：这一句对上一句做什么？',
    tag: '第2讲 · 句间衔接',
    source: '2.2 句与句怎么接',
    enTemplate:
      '[[By contrast, only 18.4% played chess, the least popular of the five activities.]]',
    zhMeaning: '相比之下，只有 18.4% 的人下棋，是五项活动里最不受欢迎的。',
    usageTip:
      '上一句说选的人最多的一项，下一句说选的人最少的一项 → 把两项放一起比较 = 对比 → 用 by contrast 放在下一句开头，后面跟逗号。',
    detail: `### 为什么 firstly / secondly 常常是错的

一段四句，每句单看都没有语法错误，可是连起来读，读者会停下来问：**这一句和上一句是什么关系？**

以快递那段为例：
1. 第一句写总量
2. \`firstly\` 写农村
3. \`secondly\` 写网购在村里流行起来
4. \`thirdly\` 写农民在网上卖农产品

真实关系是：
- 第 2 句是在第 1 句基础上**多说一层**（递进），不是列第一条
- 第 3 句是第 2 句的**原因**（因果）
- 第 4 句和第 3 句是**同一类**（并列）—— 只有这一处真的是「又一条」

> \`firstly\`、\`secondly\` 只告诉读者「下面又是一条」，可是这四句之间真的是「又一条」的**只有一处**。

### 六个关系

写下一句之前先问：**这一句对上一句做什么？**

| 关系 | 含义 | 另起一句的连接词 | 并成一句的连接词 |
|---|---|---|---|
| **因果** | 前句是原因 / 后句是原因 | \`as a result\` | \`because\` / \`probably because\` |
| **对比** | 两样东西放一起比 | \`by contrast\` | \`while\` |
| **让步** | 先承认一面，再说方向相反但同样成立的另一面 | \`even so\` | \`although\` |
| **递进** | 下句比上句多说一层 | — | \`even\`（放动词前）/ \`not only … but also\` |
| **举例** | 上句笼统，下句具体 | \`for example\` | \`such as\`（跟名词短语） |
| **并列** | 下句和上句是同一类 | \`in addition\` | — |

### 让步 vs 对比

- **对比**：把两样东西放在一起比较（最多的一项 vs 最少的一项）
- **让步**：说的是**同一个变化**，先承认它的一面，再说它相反的另一面

例：健康素养比例从 8.8% 涨到 25.4%（进步）→ 可是 2021 年每四个居民里也只有大约一个具备（仍然低）
→ 这是**让步**（同一个比例，承认进步、承认仍低），用 \`even so\`。`,
  },
  {
    id: 'c22-this-plus-noun',
    category: 'course_method',
    title: '2.2 · 句首指回上一句的两个办法：this + 名词 / 上一句的对象当主语',
    tag: '第2讲 · 句间衔接',
    source: '2.2 句与句怎么接',
    enTemplate:
      '[[This fourfold rise may be partly because charging stations have become much more common.]]',
    zhMeaning: '这一四倍的增长，部分原因可能是充电桩变得普遍得多。',
    usageTip:
      'this + 名词指回上一句说的那个变化，because 说清这是原因。原因是我们推出来的 → 加 may。',
    detail: `### 办法一 · this + 名词指回上一句

❌ 直接写「充电桩多了」：
\`Charging stations have become much more common.\`
这一句单看没有错，可是**句子里没有一个词说到销量** → 读者不知道充电桩和上一句的销量有什么关系。

✅ 在句首指回上一句：
\`\`\`
Sales of new energy vehicles in the city rose from 32,000 in 2020 to 128,000 in 2024.
This fourfold rise may be partly because charging stations have become much more common.
\`\`\`

读到 \`this fourfold rise\`，读者就知道它指上一句说的「涨到 4 倍」。

### 办法二 · 上一句的对象接着当主语

\`\`\`
The number of air conditioners per 100 households almost doubled from 75.2 in 2014 to 145.9 in 2023.
Air conditioners have even overtaken washing machines and refrigerators, topping the list since 2017.
\`\`\`

第二句主语还是 \`air conditioners\`（上一句说的对象）→ 读者一看主语就知道还在说同一样东西。

### 改造快递那一段

| 位置 | 关系 | 改法 |
|---|---|---|
| 第 1→2 句 | 递进 | 去掉 \`firstly\`，主语用 \`the number\` 指回上一句，用 \`even faster\` 说明农村涨得比总量还快 |
| 第 2→3 句 | 原因 | \`secondly\` → \`this rural boom\`（农村快递量的大幅增长）指回上一句，用 \`because\` 说原因，加 \`may\` |
| 第 3→4 句 | 并列 | 真的是又一条 → 用 \`in addition\`，同样加 \`may\` |

\`\`\`
In rural areas, the number grew even faster, from 12 billion to 30 billion.
This rural boom may be partly because online shopping has spread to many villages.
In addition, many farmers may have begun selling their produce online.
\`\`\`

### another 例子：图书馆那段

| 位置 | 关系 | 改法 |
|---|---|---|
| 第 1 句 | — | 只是描述变化，后面并没有要一条条列出的内容 → \`firstly\` 直接去掉 |
| 第 1→2 句 | 对比 | \`by contrast\`（放主语后面时前后各加逗号，句首也可以） |
| 第 2→3 句 | 原因 | \`this shift\`（这个转变）指回前两句的变化 + \`may be partly because\` |
| 第 3→4 句 | 让步 | \`even so\` |

\`\`\`
The number of paper books borrowed fell from 420,000 in 2019 to 180,000 in 2024.
E-book downloads, by contrast, rose fourfold, from 150,000 to 600,000.
This shift may be partly because students can read e-books on their phones at any time.
Even so, paper books are still borrowed 180,000 times a year.
\`\`\``,
  },
  {
    id: 'c22-punctuation-traps',
    category: 'course_method',
    title: '2.2 · 三个标点铁律：however 用句号、although 不加 but、such as 跟名词',
    tag: '第2讲 · 句间衔接',
    source: '2.2 句与句怎么接',
    enTemplate:
      '[[Although more than 70% of the respondents accept elder care robots, at least partly, 46.3% of all respondents still name safety as their top concern.]]',
    zhMeaning:
      '尽管超过 70% 的受访者至少部分接受养老机器人，仍有 46.3% 的受访者把安全列为首要关注点。',
    usageTip:
      '中文说「虽然…但是…」两个词都用，英文 although 和 but 只用一个。用了 although，后面就不再加 but。',
    detail: `### 铁律一 · however 前面用句号或分号

\`while\` 可以用逗号接在上一句后面，**\`however\` 不行**。

\`\`\`
✅ ...chosen by 54.6% and 54.5%, while only 37.2% chose physical fitness.
❌ ..., however, only 37.2% chose physical fitness.
✅ ...; however, only 37.2% chose physical fitness.
\`\`\`

> 用逗号把两个完整的句子连起来是常见的错误。

### 铁律二 · although 和 but 只用一个

中文说「虽然…但是…」，两个词都用；英文**只用一个**。

\`\`\`
✅ Although more than 70% of the respondents accept elder care robots, at least partly,
   46.3% of all respondents still name safety as their top concern.
❌ Although ..., but 46.3% ...
\`\`\`

### 铁律三 · such as 后面跟名词短语，不是完整句子

\`\`\`
✅ For example, booking a hospital appointment or paying at a market now often requires a phone.
✅ Phones are now needed for many daily tasks, such as booking hospital appointments and paying at markets.
❌ such as booking a hospital appointment now requires a phone.  （完整句子）
\`\`\`

### not only … but also 的位置

\`not only\` 放在**第一个动词前面**，\`but also\` 后面接多说的那一层。

\`\`\`
Among residents over 60, the share who mainly pay by phone
  not only rose from 22% to 68% between 2019 and 2024,
  but also overtook the share paying in cash in 2022.
\`\`\`

\`not only\` 后面是上一句已经说过的内容，\`but also\` 后面是新加的一层。

### probably because 并成一句

\`\`\`
Only 32.6% of the students felt their teamwork skills had improved,
  probably because many of the tasks could be done alone.
\`\`\`

上一句末尾句号改逗号，接 \`probably because\`。\`probably\` 说明这是推测，\`because\` 说明这是原因。

### 自检

写完回头查：**每两句之间是什么关系？你说得出来吗？你用的连接词，表示的是不是这个关系？**`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 2 讲 · 2.3 原因段
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c23-three-steps',
    category: 'course_method',
    title: '2.3 · 写原因的三步：说清解释什么 → 想具体的人和事 → 写成推测',
    tag: '第2讲 · 原因段',
    source: '2.3 原因段：从数据推原因、言之有物',
    enTemplate:
      '[[One likely reason is that]] delivery services reached many villages that previously had no reliable service, [[so rural families could shop online more easily]].',
    zhMeaning:
      '一个可能的原因是，配送服务覆盖到了许多此前没有可靠服务的村庄，因此农村家庭能更方便地网购。',
    usageTip:
      '好的原因要说清是谁在做（谁在收快递）、这几年什么条件变了。One likely reason 和 may 都表示推测 —— 图上只有数据变化，没有写原因。',
    detail: `### 为什么「社会发展了、意识提高了、政府更重视了」不行

这三句话**没有说是谁、因为什么、做了什么** → 读者看不出它们解释的是图上哪一个变化。

好的原因要说清：
- **是谁在做**（谁在收快递、谁在逛公园、谁在骑车）
- **这几年什么条件变了**

读者一看就知道他解释的是这张图。

### 三步法

**第一步 · 说清要解释什么**
图上最主要的**一个或两个**特点，不是每一个数字。

**第二步 · 想具体的人和事**
是谁在做？他们需要什么？这几年什么条件变了？
> 如果图上是「有的多、有的少」，就**比较这几项各自需要什么条件**。

**第三步 · 写成推测的英文**
用 \`may\` / \`probably\` / \`one likely reason\` / \`partly because\`。

> 图上只有数据的变化，**没有写变化的原因** → 原因是我们推出来的，所以要写成推测；**也不能编出图上没有的数据。**

### 例：为什么多出来的快递大部分在农村

2022 英二快递图：2020 年农村从 15 涨到 30 翻了一番；全国比上一年多出的 19 里有 15 是农村多出来的。

- **先想收快递的人**：很多村子原来快递很难送到，这几年可能新设了快递网点，村里的人第一次能方便地网购
- **再想寄快递的人**：可能有越来越多农民开始在网上卖自家农产品，每卖出一单就有一个快递从村里寄出去

**这两条原因说的都是农村才有的** → 所以它们能说明「为什么多出来的快递大部分在农村」，而不只是说明「全国快递为什么变多」。

\`\`\`
One likely reason is that delivery services reached many villages that previously had no reliable service,
  so rural families could shop online more easily.
Farmers may also have begun selling their produce online, which sends more parcels out of villages.
\`\`\`

### 一张图写两三条原因就够了

每一条都要能说明第一步找出的特点。

### 自检

对每一条原因问一句：**它能不能说明图上的主要特点？**（为什么这一项多、那一项少；或者为什么偏偏是这几年变的）

**说明不了的，是对哪一项都成立的共同原因** → 可以留一句，但**大部分篇幅要留给能说明特点的原因**。`,
  },
  {
    id: 'c23-condition-compare',
    category: 'course_method',
    title: '2.3 · 有的多有的少：比较各项各自需要什么条件',
    tag: '第2讲 · 原因段',
    source: '2.3 原因段：从数据推原因、言之有物',
    enTemplate:
      '[[Watching TV requires little effort and no companion, so almost every older resident can enjoy it at home.]] [[By contrast, playing chess requires a partner and some skill, which may explain why fewer than one in five choose it.]]',
    zhMeaning:
      '看电视几乎不费力、也不需要人陪，所以几乎每位老人都能在家看。相比之下，下棋需要对手和一定技巧，这可能解释了为什么不到五分之一的人选择它。',
    usageTip:
      '需要的条件越少，越容易做到，选的人就越多。By contrast 把两项放在一起比 —— 这一条原因同时说明了为什么多的多、少的少。',
    detail: `### 什么时候用「比较条件」

图上是**同一次调查里有的项多、有的项少**（没有年份、看不出变化）→ 要解释的是「为什么有的活动选的人多，有的少」。

### 例：老年人休闲活动

看电视 90.8%、下棋 18.4%

- **看电视需要什么**：在家里就能看、不费力气、不用找人陪、身体不好的老人也能看
- **下棋需要什么**：要找到一个对手、自己要会下、还要有下棋的地方 —— **三个条件少一个就下不成**

→ 原因就是**比较两项活动各自需要什么条件**：需要的条件越少，越容易做到，选的人就越多。

\`\`\`
Watching TV requires little effort and no companion, so almost every older resident can enjoy it at home.
By contrast, playing chess requires a partner and some skill,
  which may explain why fewer than one in five choose it.
\`\`\`

**这一个原因既说明了看电视为什么多，也说明了下棋为什么少。**

### 另一例：劳动实践课收获

学习知识 91.3%、动手能力 84.8%、心情舒畅 54.4%、合作能力 32.6%

- **前两项为什么高**：这门课让学生做的可能是种菜、修东西、做饭 —— 每次都要亲手做完一项具体劳动，做的时候既练了手也学到了知识
- **合作能力为什么低**：很多任务可能**一个人就能完成**，学生各做各的，不需要和别人配合

\`\`\`
Most tasks involve growing or making something by hand,
  so students naturally pick up both the skills and the knowledge behind them.
Cooperation may rank low simply because many of these tasks are done individually.
\`\`\`

### ⚠️ 别评价人本身

> 要是写「学生缺乏团队精神」，就是在**评价学生本身**，图上没有数据能证明这一点。
> 正确写法是从**课的做法**推出来：任务不需要配合，学生就没有机会练合作。`,
  },
  {
    id: 'c23-why-these-years',
    category: 'course_method',
    title: '2.3 · 解释「为什么偏偏是这几年」：一条说需求，一条说新出现的条件',
    tag: '第2讲 · 原因段',
    source: '2.3 原因段：从数据推原因、言之有物',
    enTemplate:
      '[[Residents may want somewhere nearby to walk and exercise after work, and the city has responded to this demand.]] [[The city has probably turned vacant land and riverbanks into parks.]]',
    zhMeaning:
      '居民可能想在下班后有个附近的地方散步锻炼，而城市回应了这一需求。该市很可能把闲置空地和河岸改造成了公园。',
    usageTip:
      '市民的需要早就有，能用的地是这几年才有的 —— 两条合起来才说明为什么公园偏偏是这两年多起来的。probably 因为图上没写这些公园建在哪里、地从哪来。',
    detail: `### 关键：区分「一直有的需求」和「这几年才有的条件」

**只有需求，没有新条件 → 解释不了「为什么偏偏是这几年变的」。**

### 例 1 · 公园数量两年多 264 座

- **需要公园的人**：市民下班后想在家附近走着就能到的地方散步、锻炼、带孩子 —— 这种需要**一直都有**
- **建公园的一方**：这几年城市可能把闲置空地和整治过的河边改成了公园 —— **有了能用的地，公园才建得起来**

> 市民的需要早就有，**能用的地是这几年才有的** → 两条合起来才说明为什么公园偏偏是这两年多起来。

\`\`\`
Residents may want somewhere nearby to walk and exercise after work,
  and the city has responded to this demand.
The city has probably turned vacant land and riverbanks into parks.
\`\`\`

### 例 2 · 健康素养 2016 年后涨得更快

- **健康知识从哪来**：这些年手机上、社区里到处都有健康知识，查一个症状、看一篇科普文章都很容易
- **谁需要**：家里有人得了高血压、糖尿病这类慢性病，这样的家庭不得不去了解病人该怎么吃饭、怎么运动

**用手机看科普是最近几年才普及的** → 所以第一条还能说明「为什么 2016 年以后涨得更快」。

### 例 3 · 共享单车骑行次数

- **谁在骑**：上班的人出了地铁站离公司还有一两公里，走路很久、打车又贵，骑共享单车又快又便宜
- **这几年什么条件变了**：街上投放的车更多了、手机扫码就能骑、城市可能修了专门的自行车道

**条件是新出现的** → 所以第二条能说明为什么骑的人一年比一年多，和图上骑行次数上涨的这几年对得上。

### 例 4 · 网购从 35% 涨到 58%

- **买东西的人**：用手机付款、东西送到家门口，比跑一趟商店省事，网上比较几家价格也很容易
- **这几年变了什么**：疫情那几年出门不方便，很多人就是在那时候养成了网购的习惯

**疫情那几年正好在 2019 和 2024 年之间** → 所以第二条能说明为什么网购比例偏偏是在这五年涨上来的。

\`\`\`
Mobile payment and home delivery make online shopping easier than a trip to the store.
The years of the pandemic may also have turned online shopping into a habit for many families.
\`\`\``,
  },
  {
    id: 'c23-certainty-level',
    category: 'course_method',
    title: '2.3 · 有多大把握就用多肯定的词（mostly because vs may）',
    tag: '第2讲 · 原因段',
    source: '2.3 原因段：从数据推原因、言之有物',
    enTemplate:
      '[[The fall in 2020 was mostly because of closures and travel restrictions.]] [[From 2023, popular exhibitions and easy online booking may have drawn many young people to museums.]]',
    zhMeaning:
      '2020 年的下降主要是由于闭馆和出行限制。从 2023 年起，受欢迎的展览和便捷的网上预约可能吸引了许多年轻人走进博物馆。',
    usageTip:
      'mostly because 用在原因很确定的地方；may 用在我们只是推测的地方。两个变化要各写一条原因 —— 只写「文化事业发展了」两个都说明不了。',
    detail: `### 有多大把握，就用多肯定的词

| 词 | 把握程度 |
|---|---|
| \`mostly because\` / \`largely because\` | 原因很确定 |
| \`probably\` / \`is likely to\` | 比较确定 |
| \`may\` / \`might\` / \`could\` | 只是推测 |
| \`one likely reason is that\` | 明确标出这是推测 |

### 例：博物馆参观人数

2019 年 120 万 → 2020 年 45 万（不到原来一半）→ 2023 年 150 万（超过 2019）→ 2024 年 175 万

**这张图有两个地方要解释**：2020 年为什么降？2023 年以后为什么反而比 2019 年还高？

\`\`\`
The fall in 2020 was mostly because of closures and travel restrictions.
From 2023, popular exhibitions and easy online booking may have drawn many young people to museums.
\`\`\`

- 2020 年下降 → 疫情期间博物馆闭馆、出行受限 → **很确定** → \`mostly because\`
- 涨的原因 → 展览在网上被很多人转发、不少年轻人周末专门去看展、网上预约方便 → **推测** → \`may\`

### ⚠️ 一句笼统的话盖不住两个变化

如果只写一句「文化事业发展了」：
- 既说明不了 2020 年为什么降
- 也说明不了后来为什么涨

### 推测词要加在哪

图上只有参加的比例、没写社区做了什么 → 两条都是推测 → 英文里要用 \`may\` 和 \`probably\`。

\`\`\`
The community may have installed sorting bins and set fixed collection times,
  which makes sorting part of the daily routine.
Rewards and volunteers at the bins probably encouraged residents in the first years.
\`\`\`

\`part of the daily routine\` = 成了每天都做的事 → 分类不再是额外的事，所以参加的人能一年比一年多。

### ⚠️ 推测 ≠ 评价

\`\`\`
✅ Only a minority mention academic interest,
   which suggests that most students treat graduate study as a path to a job rather than to research.
\`\`\`

\`which suggests\` = 这说明 —— 后面的话是从这个比例推出来的，**仍然是推测**，不是图上写的。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 2 讲 · 2.4 评论与建议段
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c24-three-steps',
    category: 'course_method',
    title: '2.4 · 评论段三步：评价（对谁好）→ 建议（谁做什么）→ 国家背景',
    tag: '第2讲 · 评论建议',
    source: '2.4 评论与建议段',
    enTemplate:
      '[[The doubling of rural deliveries in 2020 is good news for rural families and farmers.]] [[Couriers could open more outlets and hire local staff, so that delivery keeps pace with the growing volume.]]',
    zhMeaning:
      '2020 年农村快递量翻了一番，对农村家庭和农民是好消息。快递公司可以多开网点、招本地人，让送件速度跟上增长的包裹量。',
    usageTip:
      'good news for 后面直接写出对谁是好消息；could 是提建议的语气；so that 后面写做了以后的结果。',
    detail: `### 为什么「我们应该重视这一现象」不行

\`\`\`
我们应该重视这一现象，只有这样社会才能更好地发展，让我们共同努力。
\`\`\`

这几句话**放在哪一张图后面都能用** → 读者看完，不知道你评论的是图上哪一项，也不知道应该由谁去做什么。

### 三步法

**第一步 · 评价**
图上的这个变化是好事还是问题？**对谁好、或者对谁不好？**
评价的时候要说出是图上的**哪一项、哪个数字**。

**第二步 · 建议**
说清**谁来做、做什么**。先说**为什么值得做**，再说做了以后能解决图上反映的哪个问题。

**第三步 · 考虑要不要写国家背景**（乡村振兴、人口老龄化）
图上的数据和这个背景**真的有关系**，才用一句具体的话写。

### 篇幅

| | 词数 | 句数 |
|---|---|---|
| 英二 | 约 45 词 | 两三句 |
| 英一 | 约 50 词 | 两三句 |

> 好处和问题**不必都写**，挑合这张图关系最大的写。

### 例：农村快递翻一番

- **对谁好**：村里的人网购方便了，农民也能把农产品卖到远处 → 得到好处的是**农村家庭和农民**
- **谁该做什么**：包裹一年多了一倍，村里的网点和快递员可能不够用，送件会变慢 → 快递公司可以多开网点、招本地人当快递员

**这条建议针对的正是图上那根翻了一番的农村柱子** —— 包裹多了，送包裹的网点和人也要跟着多。

\`\`\`
The doubling of rural deliveries in 2020 is good news for rural families and farmers.
Couriers could open more outlets and hire local staff,
  so that delivery keeps pace with the growing volume.
\`\`\``,
  },
  {
    id: 'c24-good-trend-find-problem',
    category: 'course_method',
    title: '2.4 · 趋势是好的，也算一算还有多少没做到',
    tag: '第2讲 · 评论建议',
    source: '2.4 评论与建议段',
    enTemplate:
      '[[The rise from 8.8% to 25.4% is encouraging]], because more people can now make sound decisions about their own health. [[Yet, about three-quarters of residents aged 15 to 69 still lack basic health literacy.]]',
    zhMeaning:
      '从 8.8% 到 25.4% 的上升令人鼓舞，因为现在更多人能对自己的健康做出正确决定。然而，15 至 69 岁的居民中仍有约四分之三不具备基本健康素养。',
    usageTip:
      '100 − 25.4 = 74.6，差不多每 4 个人里 3 个 → 算出来的对比是拿分点。主语要照图下注释写全（15 到 69 岁的居民），不能换成全体居民。',
    detail: `### 思路

趋势是好的 → **但从里面也能找到问题：算一算还有多少人没达到。**

### 例 1 · 健康素养 8.8% → 25.4%

- **好在哪里**：懂得基本健康知识的人能看懂体检报告、知道什么时候该去看病，在自己的健康问题上能做出正确决定
- **问题在哪里**：100 − 25.4 = **74.6%** 的居民不具备基本健康素养，差不多每 4 个人里 3 个
- **谁该做什么**：居民看病体检时本来就要见社区医生 → 社区医生可以趁这个时候用简单的话讲一讲日常健康知识

\`\`\`
The rise from 8.8% to 25.4% is encouraging,
  because more people can now make sound decisions about their own health.
Yet, about three-quarters of residents aged 15 to 69 still lack basic health literacy.
Community doctors could explain everyday health knowledge in plain language during check-ups,
  so that this group keeps getting smaller.
\`\`\`

> ⚠️ 第二句主语要照图下注释写全 —— **15 到 69 岁的居民**。这个比例统计的就是这个年龄段的人，不能换成全体居民。

### 例 2 · 城乡宽带接入率

城镇 78% → 88% → 95%，农村 35% → 58% → 80%
城乡差距（城镇减农村）：43 → 30 → **15 个百分点**

- **好在哪里**：农村孩子能上网课、农民能在网上卖东西 → 得到好处的是**农村家庭**
- **问题在哪里**：100 − 80 = **20%** 的农村家庭还没接入宽带，可能大多在偏远村子
- **谁该做什么**：偏远村子接宽带花钱多 → 地方政府可以补贴这些村子的接入费

> 差距的单位用**个百分点**（percentage points），因为它是两个百分比相减得到的。

### 例 3 · 睡眠不足比例

初一 45% → 高三 88%

\`\`\`
This is worrying, because students who sleep less than 8 hours a night may struggle to concentrate in class.
The problem is most serious in the final year of senior high school, where 88% of students fall short.
Schools could cancel early morning self-study for these students, so that they get more rest before the exams.
\`\`\`

- 评价说出**对谁不好**（学生）
- 建议针对图上**最长的那一条**（高三 88%）
- 第三句 \`these students\` 指第二句里的高三学生 → 读者马上知道建议是给谁的`,
  },
  {
    id: 'c24-not-necessarily-bad',
    category: 'course_method',
    title: '2.4 · 评价前先问「这张图统计的是什么」：别把下降随手写成坏事',
    tag: '第2讲 · 评论建议',
    source: '2.4 评论与建议段',
    enTemplate:
      '[[The decline of paper books is not necessarily bad news]], since the chart shows how people read, not how much they read.',
    zhMeaning:
      '纸质书的减少不一定是坏消息，因为这张图统计的是人们怎么读，而不是读了多少。',
    usageTip:
      'not necessarily = 不一定。图上的数据证明不了这是坏事，就不说它是坏事，只说不一定。',
    detail: `### 关键动作：先问「这张图统计的是什么」

2018 vs 2024 阅读方式：纸质书 62%→41%，电子书 28%→39%，有声书 10%→20%

**这张图统计的是「居民主要用什么方式读书」，不是「读了多久」。**
→ 纸质书比例降了，**不等于大家读得少了**。

### 写法

\`\`\`
The decline of paper books is not necessarily bad news,
  since the chart shows how people read, not how much they read.
E-books and audio books let busy workers read on the subway or while doing housework.
Libraries could lend digital titles through their apps,
  so that they keep serving readers who have switched to e-books and audio books.
\`\`\`

- **对谁好**：有了电子书和有声书，上班的人在地铁上、做家务时也能读书听书
- **谁该做什么**：图书馆可以在自己的手机应用里出借电子书和有声书 —— 读者换了读书的方式，图书馆提供书的方式也跟着换

### 另一例：看电视 90.8% 算不算问题

- **看电视本身不是问题** —— 但电视常常是一个人在家里看的
- 对**独居**的老人来说，光看电视见不到人，他们也需要和邻居见面、说说话
- **下棋的人少，可能只是很多老人不爱下棋** → 不必非要让下棋比例涨上去

> 建议要解决的是「想找人一起玩的老人，有一个地方可以去」，不是「让下棋比例涨上去」。

\`\`\`
That 90.8% of older residents watch TV is not a problem in itself,
  but TV is often watched at home and alone.
For seniors who live alone, meeting neighbors matters.
The community could open an activity room with chess tables and newspapers,
  so that those who want company have somewhere to go.
\`\`\`

**中间那句写的是理由** —— 独居老人需要见到邻居，所以值得开活动室。先把理由写出来，读者知道为什么要这么做，才会接受后面的建议。

### ⚠️ 比例最低的一项，不一定要想办法让它涨上去

> 建议要针对图上的**主要特点**，不是针对「最低的那一项」。`,
  },
  {
    id: 'c24-national-context',
    category: 'course_method',
    title: '2.4 · 国家背景三个问题：答不上来就不写',
    tag: '第2讲 · 评论建议',
    source: '2.4 评论与建议段',
    enTemplate:
      '[[Since many of these parcels may carry farm produce out of villages, reliable delivery could give farmers a new source of income, which is one practical part of rural revitalization.]]',
    zhMeaning:
      '由于这些包裹中许多可能装着从村里运出的农产品，可靠的配送能给农民带来新的收入来源，这是乡村振兴的一个实际组成部分。',
    usageTip:
      '这一句从农村那根柱子说起 —— 包裹里可能有农产品、快递可靠农民就可能多一份收入，这才和乡村振兴有关。图上没有，所以用 may 和 could。',
    detail: `### 三个问题

1. 这个背景和**图上的哪一项**有关？
2. 这个关系能不能用**一句具体的话**说出来（谁因为什么所以会怎样）？
3. **把背景词去掉**，这句话还在说这张图吗？

> **三个问题里有一个答不上来，就不写国家背景。**

### ❌ 常见的假背景

\`This trend is of great significance to rural revitalization and common prosperity.\`

- 和图上的哪一项有关？说不清
- 说出了这个趋势对乡村振兴有什么意义吗？没有
- **把「乡村振兴共同富裕」这几个词去掉**，剩下的是「这一趋势意义重大」—— 这半句放在哪张图后面都能用
- 而且图上统计的是**包裹的数量，不是农民的收入** → 包裹多了不能直接说成农民富了

### ✅ 和数据有关系的写法

\`\`\`
Since many of these parcels may carry farm produce out of villages,
  reliable delivery could give farmers a new source of income,
  which is one practical part of rural revitalization.
\`\`\`

- 从**农村那根柱子**说起
- 农村包裹里可能有农民寄出的农产品 → 快递送得可靠，农民就可能多一份收入 → **这才和乡村振兴有关**
- 包裹里有农产品、农民多了收入，**这些图上没有，是我们推出来的** → 用 \`may\` 和 \`could\`
- 把「乡村振兴」这个词去掉，这一句还在说农村的包裹和农民 ✅

### ❌ 另一个假背景

\`China has become an aging society, so we must attach great importance to the elderly.\`

- 和图上的哪一项有关？**和哪一项都没有关系**
- 「中国进入老龄化社会」是图上没有的事实，只是被加在结尾
- 这张图统计的是**一个社区的老人怎样过闲暇时间**

### ✅ 老龄化和这张图的真实关系

> 像这样的社区里，老人会越来越多；需要地方活动、需要见人的老人也会越来越多。

\`\`\`
As China's population ages, more and more people will spend their retirement
  in communities like this one, so places where they can meet will be needed even more.
\`\`\`

这一句说到了图上的这个社区，也和前面的建议连了起来。

### 不写背景也完整

2026 英二「儿童户外活动看法」那张图**没有写任何国家背景**，评论照样完整 —— 因为评价和建议的每一句都对应着图上的一项。

> 很多同学听说评论段可以写国家背景，就在结尾加一句「乡村振兴共同富裕」，和前面的数据没有关系。**这是典型的模板句。**`,
  },
  {
    id: 'c24-opinion-vs-fact',
    category: 'course_method',
    title: '2.4 · 调查的是看法，就写有多少受访者这样认为',
    tag: '第2讲 · 评论建议',
    source: '2.4 评论与建议段',
    enTemplate:
      "[[It is good that more than half of the respondents recognize what outdoor play does for children's curiosity and observation skills.]] [[However, only 33.2% regard it as a chance for parents and children to spend time together.]]",
    zhMeaning:
      '超过一半的受访者认识到户外活动对孩子好奇心和观察力的作用，这是好事。然而，只有 33.2% 的人把它看作父母和孩子共度时光的机会。',
    usageTip:
      '这张图调查的是看法 → 写「有多少受访者这样认为」，不能写成「有多少孩子得到了这些好处」。',
    detail: `### ⚠️ 调查对象是「看法」时，主语要写 respondents

2026 英二「儿童户外活动看法」：满足好奇心 54.6%、促进观察力 54.5%、强身健体 37.2%、增强亲子互动 33.2%

**这张图统计的是受访者的看法**，不是孩子实际获得了多少好处。

- ❌ 「一半以上的孩子更有好奇心」
- ✅ 「一半以上的**受访者认为**户外活动能让孩子更有好奇心」

### 写法

\`\`\`
It is good that more than half of the respondents recognize
  what outdoor play does for children's curiosity and observation skills.
However, only 33.2% regard it as a chance for parents and children to spend time together.
Parents could take their children outdoors more often on weekends,
  so that outdoor time becomes family time as well.
\`\`\`

- **好的一面**：一半以上受访者看到了户外活动能让孩子更有好奇心、观察力更强
- **值得评论的一项**：只有 33.2% 把户外活动看成父母和孩子相处的机会（排最后）
- **谁来做**：父母 —— 周末多带孩子到户外，让户外时间也是和父母在一起的时间

### 这张图为什么不用写国家背景

评价和建议的**每一句都对应着图上的一项** → 内容照样完整。

### 篇幅提醒

| | 词数 |
|---|---|
| 英二评论段 | 约 45 词（两三句） |
| 英一评论段 | 约 50 词（两三句） |

### 收尾自检

写完回头看每一句：**读者知道它说的是图上哪一项吗？知道谁该去做什么吗？**
答不上来，就把那一句改得更具体 —— 写出图上的那一项和它的数字，写出由谁去做什么。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 3 讲 · 3.1 时间趋势图（横轴是年份的柱状图、折线图）
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c31-three-steps',
    category: 'course_method',
    title: '3.1 · 年份很多的时候：先看整体，再找「线变了样」的地方',
    tag: '第3讲 · 时间趋势图',
    source: '3.1 时间趋势图（柱状、折线）',
    enTemplate:
      '[[The number of parks in a city rose steadily from 406 in 2020 to 532 in 2021, and then to 670 in 2022.]] [[This means that the city gained 264 parks in just two years, an increase of about 65%.]]',
    zhMeaning:
      '某市公园数量从 2020 年的 406 座稳步增长到 2021 年的 532 座，再到 2022 年的 670 座。这意味着该市两年内新增了 264 座公园，增长约 65%。',
    usageTip:
      '只有三个年份时三个数字都可以写；每年增加的数量差不多 → 用 steadily。第二句把两年的变化算成一个总数，读者不用自己去减。',
    detail: `### 为什么「把每年数字都写上」是错的

某市小学生近视率 2016–2024 共 9 年、9 个数字。

❌ 写成「2016 年 30%，2017 年升到 33%，2018 年 36%……一直写到 2024 年的 32%」

9 个数字一个都没写错，**可是只读这一段、不看图，你说不出这条线是怎么变的**。读者得自己把 9 个数字在脑子里连成一条线，才看得出「先涨后跌」。

> 阅卷老师读到的只是一串数字。这条线先涨、哪一年开始降、最后降到多少 —— **一句也没有写**。

### 三步法

**第一步 · 从第一年看到最后一年**
升还是降？变了多少？是原来的几倍，还是几个百分点？

**第二步 · 找线「变了样」的地方**
也就是涨跌的**快慢或方向**改变的地方：

| 变了样的样子 | 英文 |
|---|---|
| 从平变抖（涨得更快） | \`grew much faster after 2016\` |
| 从抖变平 | \`the growth slowed\` |
| 到达最高点后下降 | \`a peak of 41%\` |
| 骤降 | \`plunged\` |
| 忽高忽低 | \`fluctuated\` |
| 两条线交叉 | \`overtook\` |

> **先用眼睛找，再算一算核对眼睛看得对不对。**

**第三步 · 挑数字**
看主旨句要证明什么。一般是**起点 + 变了样的那一年 + 终点**，其余年份不写。

### 主旨句要写两样

1. **整体怎么变**
2. **这张图最特别的变化**（哪一年开始变陡、哪一年到最高点、两条线在哪里交叉）

### 自检

> 别人只读你这一段、不看图，**能不能把这条线大致画出来**？

画不出来，多半是因为只写了起点和终点，或者把每一年的数字都写了。

### 篇幅

| | 描述写几句 |
|---|---|
| 英二（整篇只围绕一张图） | 三四句 |
| 英一（还有一幅图画要描述，图表只占一半） | 一两句 |

### 练手题

2010 英二大作文：2000–2008 年发达国家和发展中国家的手机用户数量，**9 个年份、两条线**。照这三步先用中文说出整体怎么变、哪里变了样，再写一段英文。`,
  },
  {
    id: 'c31-only-endpoints',
    category: 'course_method',
    title: '3.1 · 只写起点终点不够：两条线起点终点一样，读者分不出你说的是哪条',
    tag: '第3讲 · 时间趋势图',
    source: '3.1 时间趋势图（柱状、折线）',
    enTemplate:
      '[[The line chart shows that the proportion of Chinese residents with basic health literacy nearly tripled from 2012 to 2021, rising much faster after 2016.]]',
    zhMeaning:
      '该折线图显示，具备基本健康素养的中国居民比例在 2012 至 2021 年间几乎增长到三倍，2016 年之后上升明显加快。',
    usageTip:
      'nearly tripled 只说清了「整体涨到几倍」；rising much faster after 2016 才说出这条线的形状。两者合起来读者才画得出这条线。',
    detail: `### 反证：一条直线也能「nearly tripled」

2023 英二健康素养图：2012 年 8.80% → 2021 年 25.40%，共 10 年。

只写「十年里差不多涨到三倍」够不够？

**在图上画一条直线，起点终点和原来那条线一样** —— 这条直线每年长得一样多；而原来那条线前几年几乎是平的、长得很慢，后几年才抖起来、长得很快。

两条线的起点终点完全一样 → **\`nearly tripled\` 这句话对两条线都对** → 读者只读这一句，分不出你说的是哪一条线。

### 所以必须加上「哪里变了样」

\`\`\`
The line chart shows that the proportion of Chinese residents with basic health literacy
  nearly tripled from 2012 to 2021, rising much faster after 2016.
\`\`\`

### 怎么确认「2016 年开始变抖」

**先用眼睛看**：这条线大约从 2016 年开始变抖。

**再算一算核对**：
- 2013–2015 年，每年只比上一年涨了**不到 0.7 个百分点**
- 2017–2021 年，每年都比上一年涨了**两个百分点以上**
- 10 年一共涨了 16.6 个百分点，其中 **13.82 个百分点是 2016 年以后涨的**（占 8 成多）

### 挑哪几个数字

主旨句说了两点：「涨到 3 倍」+「2016 年后涨得更快」。

要证明这两点，就写**起点、2016 年这个转折点、终点** —— 10 个数字只写 3 个。

**其余 7 个不能帮主旨句证明什么，就不写。**

### 术语提醒

\`health literacy\` = 健康素养（具备基本健康素养的人所占的比例）。

❌ 不能写 \`health level\` —— 那说的是身体有多健康，图上统计的是有多少人具备基本健康素养。

图下注释里的「15 到 69 岁城乡居民」是这个比例的分母，评论段引用时要写全。`,
  },
  {
    id: 'c31-peak',
    category: 'course_method',
    title: '3.1 · 先涨后跌的图：挑起点、最高点、终点，最后补一句「终点只比起点高一点」',
    tag: '第3讲 · 时间趋势图',
    source: '3.1 时间趋势图（柱状、折线）',
    enTemplate:
      '[[The proportion of nearsighted primary school students in a city rose and then fell between 2016 and 2024.]] [[It climbed from 30% in 2016 to a peak of 41% in 2020, and then declined steadily to 32% in 2024, only slightly above where it started.]]',
    zhMeaning:
      '2016 至 2024 年间，某市小学生近视率先升后降。它从 2016 年的 30% 攀升至 2020 年 41% 的峰值，随后稳步下降到 2024 年的 32%，仅略高于起点。',
    usageTip:
      'a peak of 41% 让读者知道 2020 年是最高点、后面开始下降。only slightly above where it started 点出终点和起点几乎一样 —— 这是这张图最容易被漏掉的信息。',
    detail: `### 只看首尾会写错

小学生近视率：2016 年 30% → 2020 年 41% → 2024 年 32%

如果只看第一年和最后一年（30% → 32%），会写成「近视率略有上升」。

这句话不算错，**可是读者读了它，不会知道中间先涨了 11 个百分点、后来又降了 9 个百分点**。

### 整体变化 = 先升后降

- 2016–2020 一路上涨
- 2020–2024 一路下降
- **线变了样的地方就是最高点：2020 年的 41%** —— 从这一年起，线由上升变成了下降

### 挑三个数字：起点、最高点、终点

\`\`\`
The proportion of nearsighted primary school students in a city
  rose and then fell between 2016 and 2024.
It climbed from 30% in 2016 to a peak of 41% in 2020,
  and then declined steadily to 32% in 2024, only slightly above where it started.
\`\`\`

> \`a peak of\` = 最高点。用它来写 41%，读者读到这里就知道 2020 年是最高点、后面开始下降。

### 对比开头那种写法

| 写法 | 数字个数 | 读者能说出线怎么变吗 |
|---|---|---|
| 每年都写 | 9 个 | ❌ 要自己连 |
| 起点 + 最高点 + 终点 | 3 个 | ✅ 先涨到 41%，再降回 32% |

### 术语

\`the proportion of nearsighted primary school students\` = 小学生近视率（近视的小学生在全部小学生中所占的比例）。`,
  },
  {
    id: 'c31-fluctuate',
    category: 'course_method',
    title: '3.1 · 忽高忽低的中间几年：不逐个写数字，用 fluctuated 一个词带过',
    tag: '第3讲 · 时间趋势图',
    source: '3.1 时间趋势图（柱状、折线）',
    enTemplate:
      '[[The number of tourist visits to a scenic area rose from 3.2 million in 2017 to 4.6 million in 2024, but the rise was far from smooth.]] [[The figure plunged to 1.5 million in 2020 and fluctuated over the next two years.]] [[It then recovered strongly, and by 2023, it had risen above its 2019 level.]]',
    zhMeaning:
      '某景区年接待游客量从 2017 年的 320 万人次增至 2024 年的 460 万人次，但这一增长远非一帆风顺。该数字在 2020 年骤降至 150 万人次，随后两年起伏不定。此后它强劲回升，到 2023 年已超过 2019 年的水平。',
    usageTip:
      'but the rise was far from smooth 先告诉读者整体是涨的但中间有降有升；plunged 写骤降，fluctuated 一个词盖住忽高忽低的两年。',
    detail: `### 数据

某景区年接待游客量（万人次）：2017–2019 是 320、350、380 → 2020 掉到 150 → 接着 260、190 → 2023 年 420、2024 年 460

### 单位换算（英文里没有「万」）

320 万 → \`3.2 million\`；460 万 → \`4.6 million\`

> 「人次」统计的是游客来了多少次（两次算两人次），所以英文写 \`visits\`，不写 \`visitors\`。

### 三步

**整体**：320 万 → 460 万，涨了 4 成多，整体是上涨的。

**变了样的地方**：2020 年游客一下子掉到 150 万，**还不到前一年 380 万的一半**；后面两年先升后降；到 2023 年才超过 2019 年。

**挑数字**：起点 320、下降之前的 380、最低的 150、最后的 460。
中间 2021、2022 的 260 和 190 **不必一个一个写** —— 用 \`fluctuated\` 一个词，读者就知道这两年有升有降。

### 成段

\`\`\`
The number of tourist visits to a scenic area rose from 3.2 million in 2017
  to 4.6 million in 2024, but the rise was far from smooth.
After reaching 3.8 million in 2019, the figure plunged to 1.5 million in 2020
  and fluctuated over the next two years.
It then recovered strongly, and by 2023, it had risen above its 2019 level.
\`\`\`

### 关键句法

- 第一句末尾 \`but the rise was far from smooth\` —— **这半句先告诉读者：整体是涨的，但中间有降有升**
- 后面两句再写具体哪一年下降、哪一年回升
- \`by 2023, it had risen above its 2019 level\` —— **过去完成时**，到 2023 年的时候「超过」已经发生了

### 词汇

| 词 | 含义 |
|---|---|
| \`plunged\` | 骤降（突然大幅下降） |
| \`fluctuated\` | 忽高忽低、起伏不定 |
| \`recovered strongly\` | 强劲回升 |
| \`far from smooth\` | 远非一帆风顺 |`,
  },
  {
    id: 'c31-two-lines',
    category: 'course_method',
    title: '3.1 · 两条线交叉：写起点谁高、何时交叉、终点谁高',
    tag: '第3讲 · 时间趋势图',
    source: '3.1 时间趋势图（柱状、折线）',
    enTemplate:
      '[[Between 2016 and 2024, print reading and digital reading moved in opposite directions among adults in a city.]] [[The share of adults who read printed books fell from 58% to 41%, while the share who read digitally rose from 30% to 57%.]] [[Digital reading overtook print between 2020 and 2022.]] [[And by 2024, it was ahead by 16 percentage points.]]',
    zhMeaning:
      '2016 至 2024 年间，某市成年居民的纸质阅读与数字阅读呈相反方向变化。阅读纸质书的成年人比例从 58% 降至 41%，而数字阅读的比例从 30% 升至 57%。数字阅读在 2020 至 2022 年间超过了纸质阅读。到 2024 年，它领先 16 个百分点。',
    usageTip:
      '图上没有 2021 年的数字 → 只能说「在 2020 到 2022 年之间交叉」，不能说具体哪一年。overtaken 一个词就写出「超过了」。',
    detail: `### 数据

某市成年居民纸质阅读与数字阅读比例（每两年一个数字）：
- 纸质：58% → 41%（一路降）
- 数字：30% → 57%（一路升）

### 整体 + 变了样的地方

**整体**：两条线方向相反 —— 纸质降了 17 个百分点，数字升了 27 个百分点。

**变了样的地方**：两条线**交叉了**。2020 年纸质还高一点（49% 比 46%），到 2022 年数字已经超过纸质（52% 比 45%）。

### 挑数字

两条线的起点和终点 + 交叉的时间 + 2024 年两条线差多少（57 − 41 = 16 个百分点）。

### ⚠️ 交叉时间只能写区间

> 图上没有 2021 年的数字 → **只能说两条线在 2020 年到 2022 年之间交叉**，不能说具体是哪一年。

### 成段

\`\`\`
Between 2016 and 2024, print reading and digital reading moved in opposite directions
  among adults in a city.
The share of adults who read printed books fell from 58% to 41%,
  while the share who read digitally rose from 30% to 57%.
Digital reading overtook print between 2020 and 2022.
And by 2024, it was ahead by 16 percentage points.
\`\`\`

### 为什么要单写「交叉」

如果只分开写两条线各自怎么变，**读者看不出它们交叉过**。\`overtook\`（超过）这一个词就写出了数字阅读在这两年之间超过了纸质阅读。

### 两条线的量要写清分母

\`the share of adults who read printed books\` = 读纸质书的成年人所占的比例。
\`the share who read digitally\` = 用手机、电脑这些数字方式阅读的成年人所占的比例。

两条线各是一个比例，不要混成「读书的人数」。`,
  },
  {
    id: 'c31-two-groups',
    category: 'course_method',
    title: '3.1 · 一张图两组数据：比谁涨得快，看的是「涨了几成」不是「多了几件」',
    tag: '第3讲 · 时间趋势图',
    source: '3.1 时间趋势图（柱状、折线）',
    enTemplate:
      '[[The chart shows that the number of parcels delivered in China rose rapidly from 2018 to 2020, and the number in rural areas grew even faster.]]',
    zhMeaning:
      '该图显示，2018 至 2020 年中国快递业务量快速增长，农村地区的数量增长更快。',
    usageTip:
      '总体只写首尾两个数字（对照组），农村三个都写 —— 因为农村是在 2020 年才突然加快的，中间 2019 年的 15 写出来读者才看得出前慢后快。',
    detail: `### 数据（2022 英二）

我国快递业务量（单位：10 亿件），每年两根柱子：
- 总体：51 → 64 → 83
- 农村：12 → 15 → 30

### 单位

10 亿件 → \`billion\`，所以 51 写 \`51 billion parcels\`；总体写 \`in total\`，农村写 \`in rural areas\`。

### 整体 + 变了样的地方

**整体**：两组都在涨。总体从 51 涨到 83（两年涨了 6 成多），农村从 12 涨到 30（涨到原来的 2.5 倍）。

**变了样的地方在农村**：2019 年只比上一年多了 3，2020 年却从 15 一下子涨到 30 —— **一年就翻了一番**。

### ⚠️ 常见误判

> 「2020 年总体多了 19，比农村多的 15 还多，总体不是涨得更多吗？」

**错。** 农村本来就是总体快递量的一部分。农村只涨了一部分，件数当然比总体少得多。

**比谁涨得快，不能只比多了多少件，要看比上一年涨了几成：**
- 2020 年总体涨了**三成左右**
- 2020 年农村涨了**一倍**

### 挑数字

| 组 | 写几个 | 为什么 |
|---|---|---|
| 总体（对照组） | 首尾两个（51、83） | 用来和农村对照就够 |
| 农村（重点） | 三个都写（12、15、30） | 农村是在 2020 年才突然加快的 |

**中间 2019 年的 15 写出来**，读者才看得出前一年涨得慢、后一年涨得快。

### 关系句

\`rural areas grew even faster\` —— 这是把两组放在一起比出来的。

如果只分别写两组各涨了多少，**读者得自己去算**，才知道哪一组涨得快。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 3 讲 · 3.2 多选调查条形图
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c32-accounts-for-trap',
    category: 'course_method',
    title: '3.2 · 多选调查不能用 accounts for：分母是全体受访者，各项不能相加',
    tag: '第3讲 · 多选调查',
    source: '3.2 多选调查条形图',
    enTemplate:
      '[[The chart presents a survey of how residents of a city exercise.]] [[Exercising alone and exercising with friends are the two most common ways, chosen by 54.3% and 47.7% of the respondents, respectively.]] [[By contrast, only 23.9% exercise with their families, and 15.8% in organized groups, both fewer than a quarter.]]',
    zhMeaning:
      '该图呈现了一项关于某市居民如何锻炼的调查。独自锻炼和与朋友一起锻炼是最常见的两种方式，分别被 54.3% 和 47.7% 的受访者选择。相比之下，只有 23.9% 的人与家人一起锻炼，15.8% 的人参加团体活动，两项都不足四分之一。',
    usageTip:
      '先算百分比总和：超过 100% 就是多选 → 分母是全体受访者 → 写 of the respondents。chosen by 后面接百分比，分母自然就写清了。',
    detail: `### 为什么「五项各写一个 accounts for」是错的

2025 英二某社区老年人休闲活动调查，五个选项、五根条形。

❌ 每一项都写成 \`accounts for\` + 百分比，五个一个接一个排成一串。

**两个问题：**

**第一 · accounts for 的意思是「占整体的多少」**
读者会以为这五项合起来是一个整体、加起来应该是 100%。可这五个百分比加起来是 **244%** —— 说明有的人选了不止一项，这是**多选调查**。

> 多选调查里的每个百分比，**分母都是全体受访者**。英文要写成「多少受访者选了这一项」，几项之间**不能相加**。

**第二 · 五个百分比排成一串、每项写得一样长**
读者看不出哪几项多、哪几项少，也就看不出这张图主要说了什么。

### ✅ 分组写

第一步算差：相邻两项差 22.5、**33.6**、2.9、13.4 → 最大的差在「散步」和「养花」之间 → 从这里分成两组：前两项都在三分之二以上，后三项都不到 40%。

\`\`\`
The chart shows the main leisure activities of older residents in a community.
Watching TV is by far the most popular, chosen by 90.8% of the respondents,
  followed by walking, which is chosen by 68.3% of them.
By contrast, growing flowers and reading are each chosen by about one-third,
  at 34.7% and 31.8%, while playing chess, at only 18.4%, comes last.
\`\`\`

- 动名词做主语（\`watching TV\`、\`walking\`、\`growing flowers\`…）
- 后面接 \`chosen by\` + 百分比 → **分母是受访者就写清了**
- \`by far the most popular\` = 远远最受欢迎
- 后三项里养花和阅读只差 2.9 → **放在一起说**（\`each chosen by about one-third\`）
- 下棋最低也写进同一句、放句末，前面加 \`only\`

### 什么时候才能用 accounts for

> **只有各项合起来正好 100%（每人只选一项、是一个整体里的份额）才用 \`accounts for\`。**

比如 2020 英二手机阅读目的调查那张饼图 —— 各项合起来是全体受访学生，正好 100%。

### 考频

**英二 2021、2024、2025、2026 四年考的都是这种图。**`,
  },
  {
    id: 'c32-four-steps',
    category: 'course_method',
    title: '3.2 · 多选调查四步法：读标题 → 排序算差分组 → 定句型译标签 → 成段',
    tag: '第3讲 · 多选调查',
    source: '3.2 多选调查条形图',
    enTemplate:
      '[[The chart presents a survey of the main benefits that students at a university gained from a labor practice course.]] [[The vast majority say they acquired relevant knowledge and improved their practical skills, at 91.3% and 84.8% respectively.]] [[By contrast, just over half, 54.4%, say they felt more relaxed, and only 32.6% say they improved their teamwork skills.]]',
    zhMeaning:
      '该图呈现了一项关于某高校学生从劳动实践课中获得的主要收获的调查。绝大多数学生表示他们学到了相关知识并提升了动手能力，分别为 91.3% 和 84.8%。相比之下，略超过一半（54.4%）表示感到更放松，只有 32.6% 表示提升了合作能力。',
    usageTip:
      '先定句型 students say they + 过去时动词，再把同一组的四个标签都译成同一种语法形式 —— 形式一样，读者一看就知道这是并列的四种收获。',
    detail: `### 四步法

**第一步 · 读标题**
调查的是哪些人？问他们什么？再把百分比加起来 —— **超过 100% 就是多选**。

**第二步 · 从高到低排序，算相邻两项的差**
**哪两项之间差得最多，就从那里分组。**

> ⚠️ 原图不一定按高低排列 —— 条形的顺序是画图的人定的，**和百分比的高低无关**，要自己重新排。

**第三步 · 定句型，再译标签**
先把句型定下来，再把**同一组的标签译成同一种语法形式**（比如都用动名词、都用动词原形、都用名词短语）。

**第四步 · 成段**
第一句说这是一次什么调查；后面每一组写一句，组和组之间用 \`by contrast\`。

### 例：2024 英二劳动实践课收获

四项（加起来 263.1% → 多选，分母是上过这门课的全体学生）：
学习相关知识 91.3%、提升动手能力 84.8%、心情舒畅 54.4%、增强合作能力 32.6%

**排序算差**：从高到低排好后，相邻差是 6.5、**30.4**、**21.8** —— 后两处都比 6.5 大得多，是两处大间隔 → **分成三档**：
- 第一档：学习知识和动手能力都在 85% 左右
- 第二档：心情舒畅刚过一半
- 第三档：合作能力不到三分之一

> **三档不一定写三句。** 第一档写一句，后两档都比第一档低得多 → 放进同一句，开头用 \`by contrast\`。

**定句型**：这些标签说的都是学生自己觉得有什么收获 → 句型定成 \`students say they\` + 动词。
「提升、学习、增强、感觉到」说的都是上完课以后已经发生的事 → **四个动词都用过去时**：\`acquired\` / \`improved\` / \`felt\` / \`improved\`。
「感觉到心情舒畅」不逐字译 → \`felt more relaxed\`（感到更放松）。

\`\`\`
The chart presents a survey of the main benefits that students at a university
  gained from a labor practice course.
The vast majority say they acquired relevant knowledge and improved their practical skills,
  at 91.3% and 84.8% respectively.
By contrast, just over half, 54.4%, say they felt more relaxed,
  and only 32.6% say they improved their teamwork skills.
\`\`\`

### ⚠️ 不能写 decreased

排好以后条形一根比一根短，看起来像在下降 —— **可这是同一时间四个选项之间的比较，没有时间上的变化，所以不能写 \`decreased\`**。

### 写完自检

1. 分母是不是写成了受访者？
2. 有没有把百分比一个接一个罗列？
3. 同一组的标签是不是同一种形式？
4. 写 \`most\` / \`majority\` 之前 —— 那一项超过一半了吗？`,
  },
  {
    id: 'c32-group-patterns',
    category: 'course_method',
    title: '3.2 · 分组结果有四种写法：两组 / 三档 / 一项领先 / 差距均匀',
    tag: '第3讲 · 多选调查',
    source: '3.2 多选调查条形图',
    enTemplate:
      '[[Low prices are the leading reason, mentioned by 78.6% of the respondents, nearly twice the figure for the next reason.]] [[The other three, closeness to home, light meals and the chance to chat with neighbors, are close to one another, each chosen by roughly a third to two-fifths of the respondents.]]',
    zhMeaning:
      '价格实惠是首要原因，被 78.6% 的受访者提及，接近第二名原因的两倍。另外三项 —— 离家近、饭菜清淡、可以和邻居聊天 —— 彼此接近，各被约三分之一到五分之二的受访者选择。',
    usageTip:
      '一项远远高于其余、其余几项相差不大时：第一句写最高那项比第二名高出多少（先算 78.6÷41.2≈1.9 → nearly twice），第二句给其余几项一个范围，不逐个写百分比。',
    detail: `### 分组结果决定写法

| 分组结果 | 写法 |
|---|---|
| **两组**（一处大间隔） | 前一组一句，后一组一句，中间 \`by contrast\` |
| **三档**（两处大间隔） | 第一档一句，后两档合一句 |
| **一项领先**（第一名远高于其余，其余相差不大） | 一句写最高项高出多少，一句给其余项的范围 |
| **差距均匀**（没有大间隔） | 先用 \`at fairly even intervals\` 说出特点，再按顺序列出 |

### 例 A · 两组（2021 英二体育锻炼方式）

独自 54.3%、和朋友 47.7%、和家人 23.9%、团体 15.8%（加起来 141.7%）

相邻差：6.6、**23.8**、8.1 → 从第二项和第三项之间分成两组：前两种都在一半上下，后两种都不到四分之一。

句型：主语是居民，动词 \`exercise\`，后面接锻炼方式 → 四个标签都译成接在 \`exercise\` 后面的短语：\`alone\` / \`with friends\` / \`with their families\` / \`in organized groups\`。

\`\`\`
The chart presents a survey of how residents of a city exercise.
Exercising alone and exercising with friends are the two most common ways,
  chosen by 54.3% and 47.7% of the respondents, respectively.
By contrast, only 23.9% exercise with their families,
  and 15.8% in organized groups, both fewer than a quarter.
\`\`\`

### 例 B · 三档（2024 英二劳动实践课）

见「四步法」那张卡。

### 例 C · 一项领先（某社区老年人选择社区食堂的原因）

价格实惠 78.6%、离家近 41.2%、饭菜清淡 36.5%、可以和邻居聊天 33.0%

排序算差：37.4、4.7、3.5 → **只有一处大间隔**，在最高项和第二项之间。

- 第一组只有一项 → 写它**比第二名高出多少**（78.6 ÷ 41.2 ≈ 1.9 → \`nearly twice\`）
- 其余三项都在 33%–41% 之间 → **给一个范围，不逐个写百分比**

标签是「选择社区食堂的理由」→ 都译成名词短语：\`low prices\` / \`closeness to home\` / \`light meals\` / \`the chance to chat with neighbors\`。

\`\`\`
The chart shows why older residents choose to eat at a community dining hall.
Low prices are the leading reason, mentioned by 78.6% of the respondents,
  nearly twice the figure for the next reason.
The other three, closeness to home, light meals and the chance to chat with neighbors,
  are close to one another, each chosen by roughly a third to two-fifths of the respondents.
\`\`\`

### 例 D · 差距均匀（某社区居民希望增加的公共设施，表）

健身器材 46%、停车位 40%、儿童游乐场 33%、老年活动室 27%、自行车棚 20%

排序算差：6、7、6、7 —— **四个差都在 6 到 7 之间，没有哪一处特别大** → **不要勉强分组**。

这张表要写的是两个特点：
1. 五项从高到低，**每两项之间差得差不多**（\`at fairly even intervals\`）
2. **最高的一项也不到一半**（46%）→ 不能写 \`most residents\`，也不能写 \`a majority\`

\`\`\`
The table shows which public facilities residents of a community would like to see more of.
Fitness equipment tops the list, yet it is wanted by only 46% of the respondents, fewer than half.
The other choices follow at fairly even intervals:
  40% want parking spaces, 33% playgrounds,
  27% activity rooms for older residents, and 20% bicycle sheds.
\`\`\``,
  },
  {
    id: 'c32-almost-same',
    category: 'course_method',
    title: '3.2 · 前两项只差 0.1：合起来写「几乎一样多」，图上的 54.60% 写成 54.6% 就够',
    tag: '第3讲 · 多选调查',
    source: '3.2 多选调查条形图',
    enTemplate:
      "Satisfying children's curiosity and sharpening their powers of observation are mentioned by almost the same proportion of the respondents, 54.6% and 54.5% respectively, or just over half. Keeping children physically fit and strengthening parent-child interaction are mentioned by fewer respondents, 37.2% and 33.2% respectively.",
    zhMeaning:
      '满足孩子的好奇心和提升他们的观察力被几乎相同比例的受访者提及，分别为 54.6% 和 54.5%，即略超过一半。强身健体和增强亲子互动被较少的受访者提及，分别为 37.2% 和 33.2%。',
    usageTip:
      '前两项只差 0.1 → 用 almost the same proportion 放进同一句。54.6% 刚过一半 → 写 just over half。图上写 54.60%，句子里写 54.6% 就够，末尾的 0 不改变大小。',
    detail: `### 数据（2026 英二）

受访者认为户外活动对孩子有哪些好处：
满足好奇心 54.60%、促进观察力 54.50%、强身健体 37.20%、增强亲子互动 33.20%

### 分组

相邻差：**0.1**、17.3、4.0

- 前两项只差 0.1，几乎一样多 → **放在同一句里说**
- 17.3 是大间隔 → 后两项放另一句

### 标签译法（都译成动名词）

| 中文 | 英文 |
|---|---|
| 满足好奇心 | \`Satisfying children's curiosity\` |
| 促进观察力 | \`Sharpening their powers of observation\` |
| 强身健体 | \`Keeping children physically fit\` |
| 增强亲子互动 | \`Strengthening parent-child interaction\` |

> 「促进观察力」按意思译，不逐字译。\`sharpen\` = 让观察力更敏锐；\`powers of observation\` 是英语里说「观察力」的固定说法。

### 成段

\`\`\`
The chart presents a survey of people's views on outdoor activities for children.
Satisfying children's curiosity and sharpening their powers of observation
  are mentioned by almost the same proportion of the respondents,
  54.6% and 54.5% respectively, or just over half.
Keeping children physically fit and strengthening parent-child interaction
  are mentioned by fewer respondents, 37.2% and 33.2% respectively.
\`\`\`

### 两个细节

1. \`almost the same proportion\`（比例几乎相同）—— 把几乎一样多的两项放进一句
2. \`or just over half\` —— 54.6% 刚过一半，这个说法是准确的

### 小数位数

> 图上写的是 **54.60%**，句子里写 **54.6%** 就够了 —— 末尾的 0 不改变大小。`,
  },
  {
    id: 'c32-range-not-list',
    category: 'course_method',
    title: '3.2 · 六项塞进两三句：中间三项不逐个写百分比，只给一个范围',
    tag: '第3讲 · 多选调查',
    source: '3.2 多选调查条形图',
    enTemplate:
      '[[Most of them use these tools to look up information and translate foreign texts, at 71.5% and 64.2% respectively.]] [[Between a quarter and two-fifths use them to polish essays, write code, or prepare for job interviews, while only 12.4% practice speaking English with them.]]',
    zhMeaning:
      '大多数学生用这些工具查资料和翻译外文，分别为 71.5% 和 64.2%。四分之一到五分之二的学生用它们润色文章、写代码或准备面试，而只有 12.4% 用它们练习英语口语。',
    usageTip:
      '六个标签都接在 use them to 后面（同一语法形式）；中间三项不逐个写百分比，只给一个范围 between a quarter and two-fifths —— 两句话写完六个选项。',
    detail: `### 数据（某高校学生使用 AI 工具的主要用途，可多选，六项）

从上往下：查资料 71.5%、练口语 12.4%、翻译外文 64.2%、写代码 29.6%、润色文章 38.0%、准备面试 25.3%

⚠️ **图上没有按高低排** —— 从上到下的顺序是画图的人定的。

### 排序算差

从高到低：71.5、64.2、38.0、29.6、25.3、12.4
相邻差：7.3、**26.2**、8.4、4.3、**12.9**

26.2 和 12.9 是两处大间隔 → **分成三组**：
- 前两项都在 60% 以上
- 中间三项在四分之一到五分之二之间
- 练口语只有 12.4%

### 定句型

\`students use AI tools to\`（学生用 AI 工具来做什么）→ \`to\` 后面接动词原形 → 六个标签都译成动词原形：

\`look up information\` / \`translate foreign texts\` / \`polish essays\` / \`write code\` / \`prepare for job interviews\` / \`practice speaking English\`

### 成段（两句话写完六个选项）

\`\`\`
The chart shows what students at a university mainly use AI tools for.
Most of them use these tools to look up information and translate foreign texts,
  at 71.5% and 64.2% respectively.
Between a quarter and two-fifths use them to polish essays, write code,
  or prepare for job interviews,
  while only 12.4% practice speaking English with them.
\`\`\`

> **中间三项不逐个写百分比，只给一个范围。** 这样六个选项用两句话就写完了。

### 练手题

2020 英二手机阅读目的调查（饼图）—— 各项合起来正好 100%，**只有这种整体里的份额才用 \`accounts for\`**。`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 3 讲 · 3.3 两个时间点的构成对比
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c33-four-steps',
    category: 'course_method',
    title: '3.3 · 构成图四步：认图 → 看每年的格局 → 两年相减找那一对 → 成段',
    tag: '第3讲 · 构成对比',
    source: '3.3 两个时间点的构成对比',
    enTemplate:
      '[[The chart shows the market shares of three groups of car brands in China in 2008 and 2009.]] [[Japanese brands led the market in 2008 with about 35%, but their share dropped to around 26% a year later.]] [[Over the same period, domestic brands rose from about 26% to roughly 31%, and overtook Japanese brands as the largest group.]] [[American brands changed little, holding about 12% to 13% of the market.]]',
    zhMeaning:
      '该图显示了 2008 年和 2009 年中国三组汽车品牌的市场份额。日系品牌 2008 年以约 35% 领先市场，但一年后其份额降至约 26%。同期，国产品牌从约 26% 升至约 31%，超过日系品牌成为最大的一组。美系品牌变化不大，占据约 12% 至 13% 的市场。',
    usageTip:
      'overtook 写出「第一名换了」；the largest group 写出国产品牌排第一但不过半（31%）；about / around / roughly 表示数字是从图上估出来的。',
    detail: `### 这种图长什么样

两个时间点，每个时间点都把**同一个整体**分成几份。

例：2019 英二某高校 2013 年和 2018 年本科毕业生去向 —— 三种去向 × 两个年份 = 六个数字。

### ❌ 常见错法

三种去向一个一个写，每一项都写它从多少变到多少。三句话没有语法错误，数字也都对，**可是读完以后读者还是不知道这六个数字放在一起说明了什么**。

### 读者想知道两层

1. **每一年里这个整体是怎么分的** —— 哪一份最大？有没有超过一半？
2. **从前一年到后一年** —— 哪一份变大了，哪一份变小了？

> 这一点和趋势图不一样：**这种图上的几份合起来是同一个整体**，一份的比例变大了，别的份的比例就得变小 → **变化往往成对出现**，有一项涨就有一项跌。

### 四步法

**第一步 · 认图**
判断这几个数字是不是同一个整体分成的几份。

**第二步 · 看每一年的格局**
这一年整体是怎么分的？哪一项最大？有没有超过一半？

**第三步 · 两年相减**
算出每一项变了几个百分点，找出**涨得最多和跌得最多的两项**。

**第四步 · 成段**
1. 先用一个句子交代这张图比较的是什么
2. 再写主要的变化和格局
3. 最后用一个句子写完变化小的几项

### 例：2011 英二轿车市场份额

2008 年：国产约 26%、日系约 35%、美系约 12%
2009 年：国产约 31%、日系约 26%、美系约 13%

**变化最大的两项**：日系少了约 9 个百分点，国产多了约 5 个百分点 → **一项降一项升，结果第一名换了**。

⚠️ 排第一的国产品牌也只有 31% 左右，**没有超过一半** → 只能说是 \`the largest group\`（最大的一组），不能说「大多数」。

⚠️ 柱子上没有标数值，只能对着背景隔线估读 → **数字前面加 \`about\` / \`around\` / \`roughly\`**，告诉读者这是估计值。

⚠️ 标题写的是「部分品牌」→ 分母是整个轿车市场，图上只画了其中三组，所以三组加起来只有 70% 左右。

\`\`\`
The chart shows the market shares of three groups of car brands in China in 2008 and 2009.
Japanese brands led the market in 2008 with about 35%,
  but their share dropped to around 26% a year later.
Over the same period, domestic brands rose from about 26% to roughly 31%,
  and overtook Japanese brands as the largest group.
American brands changed little, holding about 12% to 13% of the market.
\`\`\``,
  },
  {
    id: 'c33-recognize-whole',
    category: 'course_method',
    title: '3.3 · 认图：合计不到 100% 也可能是同一个整体 —— 看分母是谁、每人算几项',
    tag: '第3讲 · 构成对比',
    source: '3.3 两个时间点的构成对比',
    enTemplate:
      '[[Finding a job remained the most common choice, chosen by more than half of the graduates in both years.]]',
    zhMeaning:
      '就业仍然是最常见的选择，两届毕业生中都有超过一半的人选择了它。',
    usageTip:
      'remained 是「保持不变」，in both years 是「两年都这样」—— 这两处写出了「就业两年都排第一、都过半」，也就是这张图里不变的部分。',
    detail: `### 合计不到 100% 怎么判断

2019 英二：2013 年就业 68.1%、升学 26.3%、创业 1.3%；2018 年就业 60.7%、升学 34.0%、创业 2.6%。

加起来：2013 年 95.7%，2018 年 97.3% —— **都不到 100%**。

那它是不是一个整体分成的几份？

> **合计是不是 100% 只是一条线索，要看的是：分母是谁？每个人算几项？**

这张图的分母是**全体本科毕业生**，每个毕业生只算一种去向 → **它是一个整体分成的几份**。

**没画出来的那一小部分，题目没说是什么，我们就不写。**

### 认清了是「一个整体」才能用的两件事

1. 才能说「某一项超过了一半」
2. 才能用那条道理：**一份的比例变大，别的份的比例就变小**

### 两年没变的部分要写出来

两届都是就业的比例最高，而且都超过了一半 —— **这一点在两年里没有变，是这张图里不变的部分**。

\`\`\`
Finding a job remained the most common choice,
  chosen by more than half of the graduates in both years.
\`\`\`

### 标签译法

| 中文 | 英文 |
|---|---|
| 升学 | \`go on to further study\` |
| 创业 | \`start a business\` |

### 成段顺序（四句）

1. 交代这张图比较的是什么
2. 写两年**没变**的部分（\`remained\`）
3. 写**变化最大的那一对**（\`while\` 连起来）
4. 最后一句写比例最小的创业

\`\`\`
The chart compares the choices of graduates in 2013 and 2018.
Finding a job remained the most common choice,
  chosen by more than half of the graduates in both years.
However, its share fell from 68.1% to 60.7%, a drop of 7.4 percentage points,
  while the share of graduates going on to further study
  rose from 26.3% to 34%, a gain of 7.7 points.
The share of those starting a business doubled, but it was still only 2.6% in 2018.
\`\`\`

### ⚠️ 两届是两批不同的人

图上能看到的只是**两届毕业生里各种去向所占的比例不一样**。图没有说同一批人从就业转去了升学。

→ 英文写 \`share\`（比例），**不写「某些人从就业转到了升学」**。

### 翻一番要和终点写在一起

创业的比例翻了一番，可是 2018 年也只有 2.6% → **把「翻了一番」和终点 2.6% 写在一起**，读者才不会以为创业的人很多。`,
  },
  {
    id: 'c33-biggest-pair',
    category: 'course_method',
    title: '3.3 · 找变化最大的那一对：一降一升放进同一句，用 while 连起来',
    tag: '第3讲 · 构成对比',
    source: '3.3 两个时间点的构成对比',
    enTemplate:
      '[[The biggest change was in food, whose share of spending fell from 38% to 27%, although it remained the largest item.]] [[Meanwhile, the share spent on education, culture and entertainment rose from 11% to 19%, the largest gain of all.]] [[The shares of housing, transport and communication and other items changed by no more than 2 percentage points.]]',
    zhMeaning:
      '变化最大的是食品，其占支出的比例从 38% 降至 27%，尽管它仍是最大的一项。同时，教育文化娱乐所占比例从 11% 升至 19%，是所有项目中增幅最大的。居住、交通通信和其他项目的比例变化均不超过 2 个百分点。',
    usageTip:
      'share of spending 写明降的是「食品占支出的比例」而不是「花在食品上的钱」；no more than 2 percentage points 一个句子写完三项小变化。',
    detail: `### 数据（某市居民家庭消费支出构成）

2015 年：食品 38%、居住 22%、交通通信 12%、教育文化娱乐 11%、其他 17%
2025 年：食品 27%、居住 24%、交通通信 14%、教育文化娱乐 19%、其他 16%

### 每一项相减

食品 −11、教育文化娱乐 +8、其余三项都只变了 1 到 2 个百分点。

→ **食品跌得最多、教育文化娱乐涨得最多，这两项就是先写的那一对**；其余三项变化很小，用一个句子写完就够了。

### ⚠️ 写之前先问：这些百分比是什么占什么的比例

是**食品占全部消费支出的比例**，不是花在食品上的钱。

十年里一家人的总支出很可能涨了 —— 总支出变大以后，食品的比例虽然降了，**花在吃上的钱却可能变多了**。

❌ \`people spent less on food\`（人们在吃上花的少了）
✅ \`the share of spending on food fell\`（食品在支出里占的比例变小了）

### 成段

\`\`\`
The chart compares how households in a city divided their spending in 2015 and 2025.
The biggest change was in food, whose share of spending fell from 38% to 27%,
  although it remained the largest item.
Meanwhile, the share spent on education, culture and entertainment
  rose from 11% to 19%, the largest gain of all.
The shares of housing, transport and communication and other items
  changed by no more than 2 percentage points.
\`\`\`

### 三个句法点

1. \`whose share of spending\` —— 关系从句，同时点明「降的是比例」
2. \`although it remained the largest item\` —— 让步：虽然降了，但仍排第一
3. \`the largest gain of all\` —— 明确写出「这是增幅最大的一项」
4. \`changed by no more than 2 percentage points\` —— 不超过 2 个百分点，**一个句子写完三项小变化**

### 涨的比例分在两项上 → 合起来写

某省发电量构成：煤电 68%→52%（−16）、水电 16%→17%、风电 7%→15%（+8）、太阳能 2%→11%（+9）、其他 7%→5%

单看风电或太阳能都只涨了 8–9 个百分点，和煤电少的 16 个百分点差得很远。
**把风电和太阳能合起来看**：从 9% 涨到 26%，多了 17 个百分点，和煤电少的 16 个差不多 → **放进同一句，用 \`together\`**。

\`\`\`
Coal remained the main source, but its share dropped sharply from 68% to 52%, just over half.
Over the same period, wind and solar power together rose from 9% to 26%,
  roughly matching the falling coal.
Hydro power stayed at about 1%.
\`\`\`

> \`just over half\` 写出煤电在 2025 年刚过一半（52%）。`,
  },
  {
    id: 'c33-only-two-items',
    category: 'course_method',
    title: '3.3 · 只有两项的图：一项多了多少、另一项就少了多少 —— 只写一遍',
    tag: '第3讲 · 构成对比',
    source: '3.3 两个时间点的构成对比',
    enTemplate:
      '[[Online shopping overtook physical stores during this period, as its share rose from 35% to 58% of residents.]] [[Physical stores, the main channel for nearly two-thirds of residents in 2019, were chosen by only 42% in 2024.]]',
    zhMeaning:
      '在此期间网购超过了实体店，其占居民的比例从 35% 升至 58%。实体店在 2019 年是将近三分之二居民的主要渠道，到 2024 年只有 42% 的人选择。',
    usageTip:
      '网购多了 23 个百分点、实体店正好少了 23 个百分点 —— 说的是同一个变化，写两遍读者得不到新信息。第二句只写实体店的起点和终点。',
    detail: `### 数据（某市居民主要购物渠道）

2019 年：实体店 65%、网购 35%
2024 年：实体店 42%、网购 58%

每一年两项加起来正好 100%。

### 两个变化写一遍就够

网购多了 23 个百分点，实体店**正好**少了 23 个百分点。

> 只有两项的时候，一项多了多少，另一项就少了多少 —— **这两个变化说的是同一个 23 个百分点**。写两遍，读者得不到新的信息。

### 写哪一项

- **只写一项的变化**（网购：35% → 58%）
- **另一项只写出它的起点和终点**（实体店：65% → 42%）
- **两条线交叉了** = 网购的比例超过了实体店 —— 这是这张图最主要的特点

### 成段

\`\`\`
The chart shows the main shopping channel of residents in a city in 2019 and 2024.
Online shopping overtook physical stores during this period,
  as its share rose from 35% to 58% of residents.
Physical stores, the main channel for nearly two-thirds of residents in 2019,
  were chosen by only 42% in 2024.
\`\`\`

- 第三句写实体店，**没有再说它少了 23 个百分点**，只写了起点和终点
- \`nearly two-thirds\`（将近三分之二）用来写 65%
- \`overtook\` 写出「第一名换了」`,
  },
  {
    id: 'c33-no-change',
    category: 'course_method',
    title: '3.3 · 变化都很小：主旨句就写「两年的构成几乎没变」，别把 3 个百分点写成 dramatically',
    tag: '第3讲 · 构成对比',
    source: '3.3 两个时间点的构成对比',
    enTemplate:
      '[[The pattern remained largely unchanged over the 10 years.]] [[The vast majority were still cared for at home, at 89% in 2012 and 86% in 2022.]] [[The shares in community care and in nursing homes rose by only 1 or 2 percentage points, to 9% and 5% respectively.]]',
    zhMeaning:
      '十年间这一格局基本没有变化。绝大多数老人仍在家养老，2012 年为 89%，2022 年为 86%。社区养老和机构养老的比例仅上升了 1 到 2 个百分点，分别达到 9% 和 5%。',
    usageTip:
      '变化小就照实写，用 only、slightly 这样表示变化小的词，再写出终点的数值。remained largely unchanged 是这一段的主旨句。',
    detail: `### 数据（某市老年人的养老方式，两个饼图）

2012 年：居家养老 89%、社区养老 7%、机构养老 4%
2022 年：居家养老 86%、社区养老 9%、机构养老 5%

### 这张图最主要的特点：几乎没变

三项的变化都只有 1 到 3 个百分点 → **这张图最主要的特点就是两年的构成几乎一样**：十年里，绝大多数老人还是在家养老。

### ⚠️ 别为了有东西可写而夸大

❌ 把三个百分点的变化写成 \`dramatically\` 或 \`sharply\` —— 这两个词表示变化很大。

✅ **变化小，就照实写**：用 \`only\`、\`slightly\` 这样表示变化小的词，再写出终点的数值。

### 成段

\`\`\`
The charts show how older people in a city were cared for in 2012 and 2022.
The pattern remained largely unchanged over the 10 years.
The vast majority were still cared for at home, at 89% in 2012 and 86% in 2022.
The shares in community care and in nursing homes rose by only 1 or 2 percentage points,
  to 9% and 5% respectively.
\`\`\`

> 第二句 \`remained largely unchanged\` 是这一段的主旨句 —— 两年的构成几乎没变，这就是图上最主要的信息，**所以要写出来**。

### 写完自检四条

1. 我写的是**比例**，还是不小心写成了人数、金额？
2. 两个年份是两次统计，**我有没有写成同一批人改变了选择**？
3. 用 \`most\` / \`majority\` 之前，**那一项过半了吗**？
4. 变化小的地方，**有没有用夸大的词**？`,
  },
  {
    id: 'c33-first-place-change',
    category: 'course_method',
    title: '3.3 · 第一名换了：写清「谁取代了谁」+「新的第一名有没有过半」',
    tag: '第3讲 · 构成对比',
    source: '3.3 两个时间点的构成对比',
    enTemplate:
      '[[The subway replaced the bus as the most common way, with its share rising from 10% to 30%, while that of the bus fell from 38% to 20% over the same period.]] [[However, the subway was used by fewer than a third of commuters, and private cars, at 25%, followed closely.]] [[Cycling and walking changed only slightly.]]',
    zhMeaning:
      '地铁取代公交成为最常见的方式，其比例从 10% 升至 30%，而同期公交的比例从 38% 降至 20%。然而，地铁的使用者不到通勤者的三分之一，私家车以 25% 紧随其后。骑车和步行仅略有变化。',
    usageTip:
      'replaced 写出「第一名换了」；fewer than a third 写出地铁不到三分之一（是用的人最多的方式，却不是大多数人用的方式）；followed closely 写出私家车只比地铁少一点。',
    detail: `### 数据（某市居民上班的主要出行方式）

2014 年 → 2024 年：公交 38%→20%、地铁 10%→30%、私家车 22%→25%、骑车 20%→18%、步行 10%→7%

### 找变化最大的那一对

地铁 +20 个百分点、公交 −18 个百分点 —— 这是变化最大的那一对，其余三项的变化都不超过 3 个百分点。

**第一名从公交换成了地铁。**

### 再看第一名比第二名多多少

- 2014 年：公交比第二名私家车多 **16 个百分点** → 一种方式明显比别的方式多
- 2024 年：地铁只比第二名私家车多 **5 个百分点** → 前几种方式的比例变得比较接近

### ⚠️ 地铁只有 30%，不到三分之一

→ 它是**用的人最多的方式**，却**不是大多数人用的方式**。

### 成段

\`\`\`
The chart compares how residents of a city traveled to work in 2014 and 2024.
The subway replaced the bus as the most common way, with its share rising from 10% to 30%,
  while that of the bus fell from 38% to 20% over the same period.
However, the subway was used by fewer than a third of commuters,
  and private cars, at 25%, followed closely.
Cycling and walking changed only slightly.
\`\`\`

### 三个关键表达

| 表达 | 作用 |
|---|---|
| \`replaced the bus as the most common way\` | 写出第一名换了 |
| \`fewer than a third\` | 写出地铁不到三分之一 —— 最多但不过半 |
| \`followed closely\` | 写出私家车只比地铁少一点 |
| \`that of the bus\` | \`that\` 指前面的 \`share\` —— 比的是两个比例 |`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 3 讲 · 3.4 表格：十几个数里挑出主要信息
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c34-four-steps',
    category: 'course_method',
    title: '3.4 · 读表四步：看清数字统计什么 → 决定沿哪个方向比 → 算出差和倍数 → 挑',
    tag: '第3讲 · 表格',
    source: '3.4 表格：十几个数里挑出主要信息',
    enTemplate:
      '[[The table shows the average number of three household appliances owned per 100 households in China at year-end from 2014 to 2023.]] [[All three figures rose, but the figure for air conditioners grew much faster than the other two.]] [[It almost doubled from 75.2 to 145.9, and by 2017 it had already overtaken the other two.]] [[By contrast, the figures for washing machines and for refrigerators and freezers rose by less than a quarter, to 98.2 and 103.4 respectively.]]',
    zhMeaning:
      '该表显示了 2014 至 2023 年中国居民平均每百户年末拥有的三种家电数量。三项数字都在上升，但空调的数字增长比其他两项快得多。它从 75.2 几乎翻倍到 145.9，到 2017 年已经超过了另外两项。相比之下，洗衣机和电冰箱冰柜的数字增长不到四分之一，分别达到 98.2 和 103.4。',
    usageTip:
      '一个量第一次出现就要写完整（average number … per 100 households at year-end），后面就可以用 figures 指它 —— 统计的对象没有换。',
    detail: `### 为什么表格比图难

柱状图有高有低、折线有升有降，**哪一项多、哪一年变了，看图就能看出来**。

表格把数字一格一格排好，没有柱子的高低，每个数字看上去都一样重要 —— **这些信息要我们自己读数字、自己算，才能找出来**。

### ❌ 常见错法：按表的顺序一行一行照抄

2025 英一：三种家电 × 四个年份 = 12 个数字。

先写 2014 年的三个数字，再写 2017 年的三个……一直抄到 2023 年。**12 个数字一个也没抄错**，可是读者只能自己拿后面的数字减前面的数字、再把三种家电放在一起比。

### 四步法

**第一步 · 看清表里的数字统计的是什么**
读标题和单位 —— 是平均数、比例、人次，还是个数？然后把表头写成英文。

**第二步 · 决定沿哪个方向比**
- 有年份 → 看同一项随时间怎么变。年份在左边一列就**竖着读**，在第一行就**横着读**
- 没有年份 → 比较组和组、项和项

**第三步 · 算**
相减（每年多了几个）、相除（是原来的几倍）、平均每个多少。**把算出的数字写在表的旁边** —— 哪项快、哪项慢、从哪一年变快，就看得出来了。

**第四步 · 挑**
**共同的趋势 + 最突出的差别** 写成主旨句。写进作文的数字，要选**能证明主旨句**的那几个；变化差不多的几项合在一句里写。

### 例：2025 英一家电表

表头：空调 / 洗衣机 / 电冰箱和冰柜（单位：台），年份在最左边一列。

**这个量第一次出现就要写完整**：
\`the average number of three household appliances owned per 100 households in China at year-end\`
（每百户人家在年底平均拥有几台）

⚠️ 标题里的「平均」要特别注意 —— 有的人家装了三台空调，有的人家一台也没有，合起来平均每户也有一台多。**这个数字说的是「平均每户有几台」，不告诉我们有多少户人家拥有空调** → 不能写成「百分之多少的人家有空调」。

**竖着读（同一列从上往下）**：同一种家电在这九年里怎么变化。
**横着读（同一行从左往右）**：同一年里三种家电谁多谁少。

**算**（只用首尾两年）：
- 空调 75.2 → 145.9，多了 70.7 台，是原来的 **1.94 倍**（接近两倍）
- 洗衣机 83.7 → 98.2，多了 14.5 台（不到原来的四分之一）
- 冰箱 85.5 → 103.4，多了 17.9 台（不到原来的四分之一）

**横着比**：2014 年空调 75.2 在三项里**最少**；到 2017 年空调 96.1，**已经比另外两项都多**。

> 表上每隔三年才有一个数字 → **只知道超过发生在 2014 到 2017 年之间**，具体哪一年表上没有给 → 只能写「到 2017 年，空调已经超过了另外两项」。

### 成段

\`\`\`
The table shows the average number of three household appliances
  owned per 100 households in China at year-end from 2014 to 2023.
All three figures rose, but the figure for air conditioners grew much faster than the other two.
It almost doubled from 75.2 to 145.9, and by 2017 it had already overtaken the other two.
By contrast, the figures for washing machines and for refrigerators and freezers
  rose by less than a quarter, to 98.2 and 103.4 respectively.
\`\`\`

- 12 个数字只写进去 4 个（空调起点终点、另外两项的终点）+ 一个年份（2017）
- **没写进去的数字也用上了** —— 空调哪一年已经最多、另外两项每三年多出的越来越少，都是从这些数字里看出来的
- \`had overtaken\` 是过去完成时：到 2017 年的时候「超过」已经发生了
- 时态用**一般过去时**：2014 到 2023 年的变化已经发生过了

### 写完自检

> 写进去的每一个数字，都在证明主旨句吗？**不能证明主旨句的数字，删掉。**
> 主旨句说了却没有数据证明的地方，**补上数据。**`,
  },
  {
    id: 'c34-percentage-points-vs-fold',
    category: 'course_method',
    title: '3.4 · 说「涨得最快」要写明按什么比：in percentage points 还是 in relative terms',
    tag: '第3讲 · 表格',
    source: '3.4 表格：十几个数里挑出主要信息',
    enTemplate:
      '[[The figure for mobile payment rose the most in percentage points, from 15% in 2018 to 64% in 2024.]] [[The figure for online hospital booking, though still the lowest, grew the fastest in relative terms, rising sixfold from 5% to 30% over the six years.]]',
    zhMeaning:
      '移动支付的数字按百分点计算增长最多，从 2018 年的 15% 升至 2024 年的 64%。网上挂号的数字虽然仍是最低的，但按相对比例增长最快，六年间从 5% 升至 30%，涨到原来的 6 倍。',
    usageTip:
      '按百分点比写 in percentage points，按倍数比写 in relative terms 或直接写 rose sixfold。两个「最」都写明按什么比，读者不管用哪种算法核对都能得出同样结论。',
    detail: `### 数据（某市 60 岁以上居民使用各类手机功能的比例）

| 功能 | 2018 | 2021 | 2024 |
|---|---|---|---|
| 视频通话 | — | — | — |
| 移动支付 | 15% | — | 64% |
| 网上挂号 | 5% | — | 30% |

### 两种算法得出不同结论

**相减（百分点）**：视频通话 +42、移动支付 **+49**、网上挂号 +25 → **移动支付涨得最多**

**相除（倍数）**：网上挂号 5% → 30% 是原来的 **6 倍**、移动支付 4 倍多、视频通话 2 倍多一点 → **网上挂号涨得最快**

### 两种都可以说，但必须写明按什么比

| 比法 | 写法 |
|---|---|
| 按百分点 | \`rose the most in percentage points\` |
| 按倍数 | \`grew the fastest in relative terms\` / \`rising sixfold\` |

### ⚠️ 两个比例相减得到的差，单位是「个百分点」

网上挂号从 5% 到 30% → **多了 25 个百分点**。

❌ 说「涨了 25%」—— 意思就成了在 5% 的基础上再加它的四分之一。

### ⚠️ 三项百分比不能加起来

一位老人可以同时用好几项功能 → 分母是「每 100 位老人里有多少人用这项功能」。

### 成段

\`\`\`
The table shows the proportion of residents aged 60 and over in a city
  who used three phone functions in 2018, in 2021, and in 2024.
All three proportions rose, and making video calls remained the most common use throughout.
The figure for mobile payment rose the most in percentage points,
  from 15% in 2018 to 64% in 2024.
The figure for online hospital booking, though still the lowest,
  grew the fastest in relative terms, rising sixfold from 5% to 30% over the six years.
\`\`\`

### 沿着一列比高低

三个年份里都是视频通话的比例最高 → **排在第一位一直没有变** → \`remained the most common use throughout\`。

### 标签译法

| 中文 | 英文 |
|---|---|
| 60 岁以上居民 | \`Residents aged 60 and over\` |
| 视频通话 | \`Making video calls\` |
| 移动支付 | \`Mobile payment\` |
| 网上挂号 | \`Online hospital booking\` |`,
  },
  {
    id: 'c34-no-year',
    category: 'course_method',
    title: '3.4 · 表上没有年份：不能写涨了跌了，只能比高低，用一般现在时',
    tag: '第3讲 · 表格',
    source: '3.4 表格：十几个数里挑出主要信息',
    enTemplate:
      '[[The table shows how satisfied employees of different ages in a company are with their jobs.]] [[Job satisfaction varies sharply with age.]] [[None of the employees aged 41 to 50 are satisfied, and as many as 64% are dissatisfied, whereas 40% of those over 50 are satisfied and only 10% are dissatisfied.]] [[Half of those aged 40 or under are unsure.]]',
    zhMeaning:
      '该表显示了某公司不同年龄员工对工作的满意程度。工作满意度随年龄差异很大。41 至 50 岁的员工中没有人满意，多达 64% 的人不满意；而 50 岁以上的员工中有 40% 满意，只有 10% 不满意。40 岁及以下的员工中有一半回答不清楚。',
    usageTip:
      '这张表没有年份 → 写的是这次调查时员工的情况 → 用一般现在时。每一行三个数字加起来正好 100%，说明每个人只选了一种回答。',
    detail: `### 数据（2012 英二，某公司员工工作满意度调查）

三行是三个年龄组，三列是满意 / 不清楚 / 不满意。

### 先看表上有没有时间

**这张表没有年份** → 没有变化可写，**不能写涨了还是跌了，只能比较高低**。

### 每一行加起来正好 100%

说明每个人只选了一种回答 → **一行数字说的是「一个年龄组的员工里回答满意、不清楚、不满意的各占多少」**。

### 可以从两个方向比

- **沿着一行**：比同一个年龄组里三种回答各占多少
- **沿着一列**：比同一种回答在不同年龄组里各占多少

### 最突出的数字

- 中间一行：41 到 50 岁的员工**满意的比例是 0**，不满意的高达 **64%**
- 50 岁以上**正好相反**：满意 40%（三组里最高），只有 10% 不满意
- 40 岁及以下：有一半人回答不清楚

**把这几个数字放在一起看 → 主要信息是：员工对工作满不满意，和年龄关系很大。**

### 标签译法

| 中文 | 英文 |
|---|---|
| 满意 | \`Satisfied\` |
| 不清楚 | \`Unsure\` |
| 不满意 | \`Dissatisfied\` |
| 40 岁及以下 | \`Aged 40 or under\` |

### 成段

\`\`\`
The table shows how satisfied employees of different ages in a company are with their jobs.
Job satisfaction varies sharply with age.
None of the employees aged 41 to 50 are satisfied, and as many as 64% are dissatisfied,
  whereas 40% of those over 50 are satisfied and only 10% are dissatisfied.
Half of those aged 40 or under are unsure.
\`\`\`

> **没有年份 → 用一般现在时。**

### 另一例：只有一年、比两组（某省 2024 年城镇和农村每百户耐用品拥有量）

五行：洗衣机、冰箱、空调、汽车、计算机。

**每一行相减**：洗衣机差 3.5 台、冰箱差 1.7 台、空调差 30.5 台、汽车差 17.5 辆、计算机差 40.3 台
**再相除**：计算机城镇是农村的两倍多；空调和汽车城镇比农村多 30%–45%；洗衣机和冰箱城乡几乎一样

→ **分成两组**：洗衣机和冰箱城乡几乎一样（平均每户 1 台左右）；计算机、空调和汽车城镇比农村多得多。

**主要信息**：五种耐用品都是城镇比农村多，**可是差距大小很不一样**，计算机差得最大。

\`\`\`
The table compares the average number of five durable goods
  owned per 100 urban and rural households in a province in 2024.
Urban households owned more of every item, but the size of the gap varied widely.
For washing machines and refrigerators, the two figures were almost the same,
  at around 1 per household.
The gap was widest for computers: urban households owned 68.2 per 100,
  more than twice the rural figure of 27.9.
\`\`\``,
  },
  {
    id: 'c34-one-row-trend',
    category: 'course_method',
    title: '3.4 · 只有一行的表：算出每年多了几个，找「线开始变陡」的那一年',
    tag: '第3讲 · 表格',
    source: '3.4 表格：十几个数里挑出主要信息',
    enTemplate:
      '[[The number of community canteens in the city rose from 12 in 2019 to 73 in 2024, about 6 times the original figure.]] [[Growth was slow at first: only 7 were added in the first two years, bringing the total to 19 in 2021.]] [[From 2022 on, however, the city added 15 to 21 canteens each year.]]',
    zhMeaning:
      '该市社区食堂数量从 2019 年的 12 家增至 2024 年的 73 家，约为原来的 6 倍。起初增长缓慢：前两年只增加了 7 家，到 2021 年总数为 19 家。然而从 2022 年起，该市每年新增 15 到 21 家食堂。',
    usageTip:
      '表格上「哪一年变陡」看不出来，要自己算每年比前一年多了几个。单位「家」不用另外翻译 —— canteens 说的就是一家一家的食堂。',
    detail: `### 数据（某市社区食堂数量，2019–2024，每年一个数字，共六个）

12 → 15 → 19 → 34 → 52 → 73

### 表格的难点：变陡看不出来

这一行数字一年比一年大，**可是每年增加的多还是少，表上直接看不出来**。

如果画成折线图，线在哪一年变陡，看图就知道。**在表上，要我们自己算出每年多了几家：**

3、4、15、18、21

- 前两年每年只多 3 家、4 家
- 从 2022 年起，每年多 **15 家以上**

把这六个数字画成一条折线 → **前面一段比较平，后面一段比较陡，2022 年是线开始变陡的地方**。

### 挑三个数字

起点 12 家、变陡之前的 19 家、终点 73 家。

### 单位「家」不用另外翻译

\`canteens\` 说的就是一家一家的食堂 → 写 \`12 canteens\`，读者就知道是 12 家。

### 成段

\`\`\`
The number of community canteens in the city rose from 12 in 2019 to 73 in 2024,
  about 6 times the original figure.
Growth was slow at first: only 7 were added in the first two years,
  bringing the total to 19 in 2021.
From 2022 on, however, the city added 15 to 21 canteens each year.
\`\`\`

第一句写从头到尾的变化，后两句分别写 2022 年以前增长慢、2022 年以后增长快 —— **读者照着这三句能大致画出这条折线。**

### 另一例：两张表合起来能算出一个新数字

某市公共文化场馆（2024 年）：博物馆 25 个 / 420 万人次；图书馆 12 个 / 860 万人次；美术馆 5 个 / 40 万人次。

⚠️ **两个数字统计的不是同一种东西**（个数 vs 人次），放在同一行比大小没有意义 → **每一列各自比**：
- 按数量排：**博物馆第一**（25 个）
- 按接待人次排：**图书馆第一**（860 万）

**把两列合起来用，还能算出一个表上没有的数字** —— 平均每个场馆一年接待多少人次：
- 图书馆：860 万 ÷ 12 ≈ **72 万人次/个**
- 博物馆：420 万 ÷ 25 ≈ 17 万人次/个
- 美术馆：40 万 ÷ 5 ≈ 8 万人次/个

→ **图书馆数量最少，可平均每个接待的人次是博物馆的 4 倍多** —— 这就是这张表最值得写的信息。

> **算出来的数字要写进作文。** 先核对一遍算得对不对，再看它是不是在证明主旨句。

单位换算：860 万 → \`8.6 million\`；人次写 \`visits\`。

\`\`\`
The table shows the number of public libraries, museums and art galleries in a city in 2024
  and the visits they received.
Museums were the most numerous, at 25, yet libraries, though only 12 in number,
  attracted the most visits, 8.6 million in total.
On average, a library received more than 4 times as many visits as a museum.
\`\`\``,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 3 讲 · 3.5 两张图、图画加图表
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c35-one-feature-plus-link',
    category: 'course_method',
    title: '3.5 · 两张图的描述段：每张图只写最主要的一个特点，再写一句连接句',
    tag: '第3讲 · 两张图',
    source: '3.5 两张图、图画加图表',
    enTemplate:
      '[[According to the pie chart, 39.3% of the respondents fully accept these robots, and another 32.8% accept them partly, so more than 70% are open to them.]] [[The bar chart, however, shows that safety is the primary concern, chosen by 46.3%, nearly twice the figure for price.]] [[Taken together, the charts suggest that acceptance is widespread, but safety is what consumers worry about most.]]',
    zhMeaning:
      '根据饼图，39.3% 的受访者完全接受这些机器人，另有 32.8% 部分接受，因此超过 70% 的人对它们持开放态度。然而柱状图显示，安全是首要顾虑，被 46.3% 的人选择，接近价格这一项的两倍。综合来看，这些图表表明接受度很高，但安全是消费者最担心的问题。',
    usageTip:
      'however 告诉读者柱状图说的是顾虑、和饼图的好消息方向相反；Taken together 告诉读者下面说的是两张图合起来的意思。',
    detail: `### 题型

题目给的不是一张图，而是**两张图**，或者**一幅图画加一张图表**。

- 2024 英一：一幅图画 + 一张柱状图
- 2026 英一：一张饼图 + 一张柱状图

> 题目里写 \`charts\`（复数）说明给了两张图，**两张图都要写到**。

### ❌ 常见错法：两张图各写一句，百分比全抄

第一句把饼图三个百分比写完，第二句把柱状图三个百分比写完。

两张图都写到了、每个百分比都抄对了，**可是读者不知道这两张图放在一起说明了什么**。

### 读者想知道的是「两张图的关系」

> 两张图合起来才看得出：**七成多的人至少部分接受养老机器人，可是将近一半的人最先考虑的是安全。**

题目第二项要求 \`interpret the charts\`（解释两张图合起来的意思）→ **第一段描述的时候就要先把两张图的关系写出来**，第二段才知道要解释的是什么。

### 写法

每张图只写它**最主要的一个特点**，再写一句**连接句**，说出两张图之间是什么关系。

### 例：2026 英一

**饼图**：消费者接不接受养老机器人 —— 完全接受 39.3%、部分接受 32.8%、不接受 27.9%
**柱状图**：消费者最先考虑的问题 —— 安全 46.3%、价格 24.9%、便利 10.7%

**每张图最主要的特点：**
- 饼图：完全接受 + 部分接受 = **72.1%**，七成多的人至少部分接受
  > 这两个百分比能相加，是因为每位受访者只选了一种态度，三块合起来正好 100%
- 柱状图：选安全的 46.3%，**差不多是选价格的两倍**，排第一

**两张图的关系**：饼图说的是人们**愿不愿意用**，柱状图说的是人们**担心什么**。愿意的人多，可是大家最担心的是安全 → **前面是好消息，后面是顾虑 → 转折关系**。

### 成段

\`\`\`
The charts show consumers' attitudes towards elderly care robots.
According to the pie chart, 39.3% of the respondents fully accept these robots,
  and another 32.8% accept them partly, so more than 70% are open to them.
The bar chart, however, shows that safety is the primary concern,
  chosen by 46.3%, nearly twice the figure for price.
Taken together, the charts suggest that acceptance is widespread,
  but safety is what consumers worry about most.
\`\`\`

- 第一句：交代两张图来自同一项调查
- 中间两句：每句写一张图的特点
- 最后一句：**连接句**，说出两张图合起来的意思

### ⚠️ 一个看起来对、但不能写的连接句

❌ 「接受机器人的这些人最担心安全。」

**为什么不能写？** 两张图统计的都是**全体受访者**。图上没有把接受机器人的人单独挑出来、统计他们担心什么 —— **我们不知道接受的人里面有多少人选了安全**。

→ 连接句里的两个判断都只能说全体受访者：**受访者里接受的人多，受访者最担心的是安全**。`,
  },
  {
    id: 'c35-five-relations',
    category: 'course_method',
    title: '3.5 · 两张图的五种关系：转折 / 个例与整体 / 同时变 / 现象与原因 / 总数与构成',
    tag: '第3讲 · 两张图',
    source: '3.5 两张图、图画加图表',
    enTemplate:
      "[[The bar chart suggests why so many older people have joined.]] [[When asked about their reasons, 63% of the students said they wanted to learn a new skill and 51% wanted to make friends, while only 12% had enrolled on their children's advice.]]",
    zhMeaning:
      '柱状图说明了为什么有这么多老人来上学。当被问及原因时，63% 的学员表示想学一门新技能，51% 想交朋友，而只有 12% 是听从子女建议报名的。',
    usageTip:
      '这里用 suggests 不用 proves —— 调查里只是学员自己说的理由，不能证明老人来上学就是因为这些；我们只是转述学员的说法，不替调查下结论。',
    detail: `### 五种关系

| 关系 | 什么样子 | 连接句怎么写 |
|---|---|---|
| **转折** | 一张图说人们愿意，另一张说人们担心 | \`however\` / \`but\` |
| **个例与整体** | 图画是一个场景，图表说明它不是个别的 | \`such parks\` / \`such canteens\`（指向图画里的那一个） |
| **同时变** | 两组数据在同一段时间一起涨 | 用 \`while\` 比一比谁涨得快 —— **不要写成一个导致另一个** |
| **现象与原因** | 一张图是变化，另一张是人们自己说的理由 | \`suggests why\` |
| **总数与构成** | 一张图是总数，另一张把这个总数分成几份 | \`the pie chart shows who these volunteers are\` |

### 例 · 现象与原因（老年大学）

**折线图**：某市老年大学在读学员人数 2020 年 1.2 万人 → 2024 年 3.4 万人（3.4÷1.2 ≈ 2.8，**四年里差不多涨到原来的 3 倍**）
**柱状图**：2024 年学员报名原因调查（可多选）—— 学一门新技能 63%、结交朋友 51%、充实退休生活 47%、子女建议 12%

**关系**：折线图是一个**变化**（学员越来越多），看到这个变化读者会问「为什么这么多老人去上学」；柱状图是学员自己说的报名原因，**正好回答这个问题**。

\`\`\`
The line chart shows that the number of students at senior colleges in a city
  almost tripled, from 12,000 in 2020 to 34,000 in 2024.
The bar chart suggests why so many older people have joined.
When asked about their reasons, 63% of the students said they wanted to learn a new skill
  and 51% wanted to make friends,
  while only 12% had enrolled on their children's advice.
\`\`\`

### 例 · 总数与构成（社区志愿者）

**柱状图**：某市注册社区志愿者人数 2020 年 2 万 → 2024 年 4.5 万（**增加到原来的两倍多**）
**饼图**：2024 年志愿者的年龄 —— 60 岁及以上 38%、40–59 岁 27%、18–39 岁 25%、18 岁以下 10%

**关系**：饼图把 2024 年的志愿者**总人数**按年龄分成了几份 → 总数与构成。

⚠️ 写最大的一块之前先看它有没有超过一半：**38% 是最大的一块，但是不到一半** → 写 \`the largest group\`（最大的一组），**不写 \`the majority\`**。

\`\`\`
According to the bar chart, the number of registered community volunteers in a city
  more than doubled between 2020 and 2024, reaching 45,000.
The pie chart shows who these volunteers are.
People aged 60 and above form the largest group, at 38%,
  followed by those aged 40 to 59 at 27%.
Older residents, in other words, make up a large part of this growing volunteer force.
\`\`\`

最后一句把两张图合起来：志愿者越来越多，**老人在里面占了很大一部分**。

### 写完连接句，对着它问三个问题

1. **连接句里的每个判断，都能在图上找到对应的数字或画面吗？**
2. **两张图统计的是不是同一批人？有没有把两个分开的统计写成了同一批人的结果？**（比如写「接受的人最担心安全」）
3. **有没有把两件同时发生的事，写成一件导致了另一件？**（比如写「博物馆多了，所以参观的人多了」）`,
  },
  {
    id: 'c35-picture-four-things',
    category: 'course_method',
    title: '3.5 · 描述图画写四样：在哪里、有谁、在做什么、说了什么 —— 用现在时',
    tag: '第3讲 · 两张图',
    source: '3.5 两张图、图画加图表',
    enTemplate:
      "The picture shows an older woman carrying a tray of rice, soup and two dishes in a community canteen for seniors, while two older men chat over their meal behind her. She says that the meals here, right by her home, are hot and good value. The bar chart shows that such canteens are spreading fast in one city: their number more than tripled from 180 in 2021 to 620 in 2024.",
    zhMeaning:
      '图画显示，一位老奶奶在社区长者食堂里端着一盘米饭、汤和两个菜，身后两位老爷爷边吃边聊。她说这里的饭菜就在家门口，热乎又实惠。柱状图显示，这样的食堂在某个城市里正快速普及：其数量从 2021 年的 180 家增加到 2024 年的 620 家，增长了两倍多。',
    usageTip:
      '描述图画用现在时（写的是画面上正在发生的事）；图表上的数字用过去时（2021 到 2024 已经过去了）。such canteens 指向图画里的那一家食堂。',
    detail: `### 图画要写四样

1. **在哪里**
2. **有谁**
3. **他们在做什么**
4. **说了什么**

**用现在时** —— 因为我们写的是画面上正在发生的事。

### 例：2024 英一（公园）

**图画**：几位市民在一个小公园里跑步、散步，横幅上写着「市民健身区」；前面一个男孩说「家门口新建的小公园真不错」。

**柱状图**：某市近三年的公园数量 —— 2020 年 406 座、2021 年 532 座、2022 年 670 座

**关系：个例与整体** —— 图画里的公园是新建的、就在男孩家门口；图表说明在这个城市里公园一年比一年多。**图画是一个例子，图表说明这个例子不是个别的。**

\`\`\`
The picture shows several citizens running and walking in a small park
  marked "Citizen's Fitness Zone".
A boy in the front says that the newly built park near his home is really nice.
Such parks are spreading fast in one city:
  their number rose from 406 in 2020 to 670 in 2022.
\`\`\`

### 三个细节

**① 横幅上的「市民健身区」是一个地方的名字**
→ 译成 \`Citizen's Fitness Zone\`，**三个词的首字母都大写**。

**② 男孩说的话用 \`says that\` 转述**

**③ 图表上的数字用过去时**
→ 因为 2020 到 2022 已经过去了。

**④ \`such parks\`（这样的公园）指的就是图画里那种家门口的新公园**

### ⚠️ \`in one city\` 不能省

图表统计的只是**某一个城市** → 英文也只说一个城市，**不能写成全国**。

### 练手题（长者食堂）

**图画**：社区长者食堂里，一位老奶奶端着一盘饭菜，后面两位老爷爷边吃边聊；老奶奶说「家门口吃饭，热乎又实惠」。
**柱状图**：某市社区长者食堂数量 —— 2021 年 180 家、2022 年 310 家、2023 年 460 家、2024 年 620 家

- 图画四样：社区长者食堂 / 一位老奶奶和两位老爷爷 / 端着饭菜边吃边聊 / 老奶奶说的话
- 图表特点：620 ÷ 180 ≈ 3.4 → **三年里食堂数量涨到原来的三倍多**
- 关系：和公园那一组一样，**个例与整体**

译法：
- 长者食堂 → \`a community canteen for seniors\`
- 热乎又实惠 → \`hot and good value\`（花的钱很值）

### 写完自检

1. **描述图画用的是现在时吗？**
2. **图表的数字和年份抄对了吗？用的是过去时吗？**
3. **连接句里说的内容，在图画上和图表上都找得到吗？**`,
  },
  {
    id: 'c35-same-period-not-cause',
    category: 'course_method',
    title: '3.5 · 同时变 ≠ 一个导致另一个：描述段只写「谁涨得快」，原因留到第二段加 may',
    tag: '第3讲 · 两张图',
    source: '3.5 两张图、图画加图表',
    enTemplate:
      '[[Both rose over the period.]] [[The number of museums grew from about 4,200 to about 4,600, while visits climbed from about 640 million to about 780 million.]] [[In other words, visits increased faster than the number of museums did.]]',
    zhMeaning:
      '两者在此期间都有增长。博物馆数量从约 4200 家增至约 4600 家，而参观人次从约 6.4 亿增至约 7.8 亿。换句话说，参观人次的增长比博物馆数量的增长更快。',
    usageTip:
      '两条线单位不同（家 vs 人次），不能拿两条线的高低来比。In other words 说出两组数据的关系：谁涨得快。',
    detail: `### 数据（2017 英二）

图上画的是 2013–2015 年我国博物馆的**数量**和**参观人次**。

- 菱形 = 博物馆数量（单位：家）
- 方块 = 参观人数（单位：10 万人次）

### ⚠️ 两条线的单位不一样

方块那条线画在上面，**只是因为单位不同** → **不能拿两条线的高低来比较**。

图上的点也没有标出数值，只能对着格线读出大概数值 → **数字前面加 \`about\`**。

### 单位换算（英文里没有「亿」）

6400 × 10 万 = 6.4 亿人次 → 1 亿 = \`100 million\` → **6.4 亿 = \`640 million\`**
7800 × 10 万 = 7.8 亿 → **\`780 million\`**

### 两组数据各自怎么变

- 博物馆：约 4200 家 → 约 4600 家，**涨了 10% 左右**
- 参观人次：约 640 million → 约 780 million，**涨了 22% 左右**

**关系**：在同一段时间里一起涨，**但一个涨得快、一个涨得慢**。

### ⚠️ 一个很容易写出来的错句

❌ \`More museums led to more visits.\`（博物馆多了，所以参观的人多了）

可是图上只看得出**两条线同时在涨**，看不出是博物馆变多才让参观的人变多。

> 这个原因如果要写，**就放到后面解释原因的那一段，并且用 \`may\` 表示只是可能。**

### 成段

\`\`\`
The chart shows the number of museums in China and the number of museum visits
  from 2013 to 2015.
Both rose over the period.
The number of museums grew from about 4,200 to about 4,600,
  while visits climbed from about 640 million to about 780 million.
In other words, visits increased faster than the number of museums did.
\`\`\`

- 第三句用 \`while\` 把两组数据放在同一句里对比
- 最后一句 \`In other words\`（换句话说）说出两条线的关系

### 英二的一张图里也可能有两组数据

英语二每年只给一张图，**可是有时候一张图里画了两组数据** —— 这时的写法和两张图一样：每组数据说一个特点，再写它们之间的关系。

### 练手题

2022 英二快递业务量柱状图 —— 一张图里有**全国总体**和**农村**两组数据。先比一比哪一组涨得快，再写一句连接句说出两组数据之间的关系。`,
  },
  {
    id: 'c35-identify-chart-type',
    category: 'course_method',
    title: '3.5 · 拿到新图先判断是哪一种：判断清楚就知道该先看什么、挑哪些数字',
    tag: '第3讲 · 图表总纲',
    source: '3.5 两张图、图画加图表',
    enTemplate:
      '[[The chart presents a survey of how residents of a city exercise.]] [[Exercising alone and exercising with friends are the two most common ways, chosen by 54.3% and 47.7% of the respondents, respectively.]]',
    zhMeaning:
      '该图呈现了一项关于某市居民如何锻炼的调查。独自锻炼和与朋友一起锻炼是最常见的两种方式，分别被 54.3% 和 47.7% 的受访者选择。',
    usageTip:
      '考场上题目不会告诉你这是哪一种图 —— 先看它的样子，判断类型，再决定该先看什么。',
    detail: `### 考场上的题目不会告诉你这是哪一种图

所以拿到一张新图，**先看它的样子，判断是哪一种**。

### 五种图各自的「先看什么」

| 图的样子 | 类型 | 先看什么 |
|---|---|---|
| 图上有很多个年份 | **时间趋势** | 先看整体是涨还是跌，再找涨跌突然变快、变慢或转了方向的那一年 |
| 只有一个时间点，各项百分比加起来超过 100% | **多选调查** | 先把各项从高到低排好，再找相邻两项差得特别多的地方，从那里分成几组 |
| 有两个时间点，各项是一个整体分成的几份 | **构成** | 看每一份的比例怎么变，先写变化最大的那一份 |
| 数据排成行和列 | **表格** | 先决定是比较不同的年份还是比较不同的项目，算出变化以后再挑变化最明显的写 |
| 有两张图 / 一张图里两组数据 / 一幅图画加一张图表 | **两张图** | 每张图说一个特点，再写一句连接句说出它们之间的关系 |

### 判断清楚，就知道该挑哪些数字

这就是第 3 讲五种图的全部要点：

1. **时间趋势**：起点 + 变了样的那一年 + 终点
2. **多选调查**：分母是受访者；分组写，不逐个罗列
3. **构成**：找变化最大的那一对；变化小的合一句
4. **表格**：先算差和倍数，再挑能证明主旨句的
5. **两张图**：每图一个特点 + 一句连接句`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.1 话题：老龄化与养老
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c41-paragraph-plan',
    category: 'course_topic',
    title: '4.1 · 动笔前先定词数：英一 60/65/50，英二 45/55/45',
    tag: '第4讲 · 话题写作',
    source: '4.1 话题：老龄化与养老',
    enTemplate:
      '[[One likely reason is that]] many adult children work in big cities [[or are busy with their jobs]], [[so their parents often stay at home alone]].',
    zhMeaning:
      '一个可能的原因是，许多成年子女在大城市工作或工作繁忙，因此他们的父母常常独自留在家里。',
    usageTip:
      'one likely reason 明确标出这是推测；adult children 指家里的成年子女。这两个词写出来，「是谁、处在什么情况」就交代清了。',
    detail: `### 一篇分几段、每段多少词

**英语一**（三项任务：描述图 / 解释图 / 给出评论，160–200 词）

| 段 | 词数 |
|---|---|
| 描述段 | 约 60 词（有两张图就约 70 词） |
| 解释段 | 约 65 词 |
| 评论段 | 约 50 词 |
| 合计 | 约 180 词 |

> **解释段最长** —— 因为每一条原因都要写清楚「是谁、处在什么情况、所以可能怎么做」，写一两条原因用的词就最多。

**英语二**（两项任务：描述并解释图表 / 给出评论，约 150 词）

常见写法也是三段：把第一项任务分成描述和解释两段，再加一段评论。

| 段 | 词数 |
|---|---|
| 描述段 | 约 45 词 |
| 解释段 | 约 55 词 |
| 评论段 | 约 45 词 |

> 这几个数字只是**动笔之前的大致计划**，阅卷不按这个比例给分。哪一段要说的内容多就多写一些，**最要紧的是题目要求的每一项任务都要写到**。

### 养老话题怎么考

| 年份 | 题目 |
|---|---|
| 2026 英一 | 两张图：饼图问消费者接不接受养老机器人，柱状图问首要关注哪一点 |
| 2025 英二 | 一张柱状图：某社区老年人平时做哪些休闲活动（多选） |
| 2005 英一 | 一幅图画「养老足球赛」：四个子女各守一个球门，把老父亲当成球往别人那边踢 |

**出题方式变了**：2005 年问的是「子女该不该赡养父母」，最近两年给的是调查数据，问的是「老人平时怎么过日子」「大家接不接受新的养老办法」。

→ **题目给了数据，原因段就要解释这些数据为什么是这样，评论段就要针对这些数据提建议。**

### ❌ 一写养老就只会这一句

> 「随着人口老龄化，老年人应该得到更多关注。」

**这句话放在任何一张养老的图下面都能用 —— 因为它没有解释图上的任何一个数字。**

它缺了两样：
1. 没有提到图上的**主要特点**
2. 没有写出**具体是哪些人、遇到了什么困难**

### 养老图的四张例题（下面三张卡分别展开）

1. 某市 60 岁以上老年人里**一个人住的比例**（2010 年 18% → 2025 年 34%）
2. 某市老年人选择的**养老方式**（居家 85%→72%、社区 6%→19%、机构 9%→9%）
3. 某市老年人使用智能手机遇到的**主要困难**（多选：操作步骤复杂 63.5%、字太小 57.2%、担心受骗 46.8%、没人教 31.4%）
4. 某市老年人每人每年花在**文娱和旅游上的钱**（2015 年 1850 元 → 2024 年 5300 元）`,
  },
  {
    id: 'c41-four-aspects',
    category: 'course_topic',
    title: '4.1 · 养老图找原因的四个方面：老人自己 / 家里 / 社区与服务 / 产品与技术',
    tag: '第4讲 · 话题写作',
    source: '4.1 话题：老龄化与养老',
    enTemplate:
      '[[The two most common difficulties both come from the phones themselves.]] [[Many apps are designed with young users in mind, so the text is small and a simple task can take many steps.]] [[Frequent updates may also move buttons that older users have just learned to find.]]',
    zhMeaning:
      '最常见的两种困难都来自手机本身。许多应用是按照年轻用户的使用习惯设计的，所以字很小，而一个简单的操作可能要好多步。频繁的更新还可能把老人刚学会找到的按钮挪走。',
    usageTip:
      '这一条是从「产品与技术」找到的原因 —— 排在前面的两项说的都是手机和应用本身有问题，不是老人愿不愿意学。',
    detail: `### 四个方面

| 方面 | 说的是什么 |
|---|---|
| **老人自己** | 手里有多少钱、身体怎么样、想怎样过退休以后的日子 |
| **家里** | 子女住在哪里，决定了老人能跟谁一起住 |
| **社区与服务** | 附近有了什么服务，老人才能选什么样的养老方式 |
| **产品与技术** | 老人手里用的东西设计得方不方便 |

> **每张图不用把四个方面都写上 —— 用哪一个，要看图上最主要的特点是什么。**

### 例 1 · 一个人住的比例 18% → 34%（从「家里」找）

很多人第一个想到的是人口老龄化，**可是人口老龄化说的是老人的人数越来越多**。图上的数字是一个**比例**（一个人住的老人 ÷ 全部老人）→ 老人的总数变多，并不能说明其中一个人住的为什么占得更多。

那就去想：**一位一个人住的老人，他的孩子在哪里？**
- 很多年轻人去了外地、去了大城市工作，父母留在老家
- 孩子也少，常常没有一个孩子留在身边

\`\`\`
One likely reason is that many adult children work in big cities or are busy with their jobs,
  so their parents often stay at home alone.
\`\`\`

**评论**：老人一个人住，最大的危险是**身体出了问题没有人知道**（比如在家里摔倒了，没有人发现）→ 建议社区工作人员定期上门看望。

### 例 2 · 社区养老从 6% 涨到 19%（从「社区与服务」找）

居家养老少了 13 个百分点，这些老人为什么选了社区养老而不是养老院？

- **附近有什么**：这几年很多小区附近可能开了日间照料中心和老年食堂 —— **以前附近没有这些地方，老人想选社区养老也选不了**
- **为什么选社区不选养老院**：社区养老不用离开家，白天子女上班的时候有人照看，晚上老人还能回家和家人在一起
- **住养老院一直是 9%**：可能是因为很多老人不愿意离开自己熟悉的家和邻居

\`\`\`
Community care has become an option only in recent years,
  as many neighborhoods have opened day-care centers and canteens for older residents.
Unlike a nursing home, it allows older people to stay in their own homes
  while being looked after during the day.
\`\`\`

**评论**：社区养老比例变高对老人有好处（不用离开家就能得到照顾）→ 建议更多的小区开设日间照料中心。

### 例 3 · 用智能手机的困难（从「产品与技术」找）

❌ 有的同学会写「老人学习能力差，不愿意学新东西」。

**可是排在前面的两项说的都是手机和应用本身有问题**，不是老人愿不愿意学。

- 很多应用是按照年轻人的使用习惯设计的，字很小
- 挂一个号、付一次钱，都要点开好几个页面
- 应用常常更新，老人刚学会的按钮，更新以后又换了位置

\`\`\`
The two most common difficulties both come from the phones themselves.
Many apps are designed with young users in mind,
  so the text is small and a simple task can take many steps.
Frequent updates may also move buttons that older users have just learned to find.
App developers could offer a simple mode with large text and fewer steps,
  so that older users can manage on their own.
\`\`\`

> **评论针对这两项困难来提：要改进的是手机和应用的设计，而不是要求老人去适应。**

### 例 4 · 文娱旅游花费 1850 → 5300 元（从「老人自己」+「产品」找）

- **老人自己**：这些年刚退休的人大多有稳定的养老金和一些积蓄，身体也比上一代老人好 → **有钱、有时间、身体也能出远门**
- **产品**：旅行社可能推出了节奏慢、适合老人的旅游线路 → 老人能选的线路多了
- **为什么最后三年涨得最多**：可能是因为前几年出门受到限制，老人想去的地方留到这几年才去

\`\`\`
A new generation of retirees, with steady pensions and better health,
  may have both the money and the energy to travel.
Travel agencies have probably also designed slower tours for them.
\`\`\`

**评论**：老人花钱去玩、去旅游，说明不少老人的退休生活不再只是待在家里 —— 这是好的变化。要提醒旅行社：给老人的行程要排得松一点，价格要写清楚。`,
  },
  {
    id: 'c41-four-terms',
    category: 'course_topic',
    title: '4.1 · 养老四个专用说法 + 每个说法适用的数据（用错就成模板句）',
    tag: '第4讲 · 话题写作',
    source: '4.1 话题：老龄化与养老',
    enTemplate:
      '[[As the population ages]], many families need help caring for older relatives, [[while adult children may be busy with work or live far away]]. [[For them, a robot that can watch over an older person may seem a useful helper.]]',
    zhMeaning:
      '随着人口老龄化，许多家庭需要人帮忙照顾年长的亲属，而成年子女可能工作繁忙或住得很远。对他们来说，一台能看护老人的机器人可能是个有用的帮手。',
    usageTip:
      'as the population ages 后面要马上写出「是哪些家庭、有什么困难」—— 只写这一句就是模板句。',
    detail: `### 四个专用说法

| 说法 | 含义 | 什么时候才能用 |
|---|---|---|
| \`empty nesters\` | 空巢父母 | 图上的数据讲**子女离家** |
| \`home-based care supported by community services\` | 居家社区养老 | 图上的数据讲**老人在哪里养老、社区提供什么服务** |
| \`age-friendly design\` | 适老化设计 | 图上的数据讲**一样东西老人用起来方不方便** |
| \`the silver economy\` | 银发经济 | 图上的数据讲**老人买什么、花多少钱** |

### ⚠️ empty nesters ≠ 一个人住的老人

\`empty nesters\` 指孩子长大离开家以后的父母 —— **可能是老两口一起住，也不一定是老人**。

所以它不等于 \`older people living alone\`（一个人住的老人）。**只有图上的数据讲的是子女离家才用这个词。**

### 说老人用哪个词

| 词 | 评价 |
|---|---|
| \`older people\` / \`older residents\` | ✅ 正式、礼貌 |
| \`the elder\` | ❌ 指两个人里年纪大的那一个，**不能用来泛指老人** |

### 说原因用哪个词

| 词 | 作用 |
|---|---|
| \`one likely reason is that\` | 明确标出这是推测 |
| \`may\` / \`perhaps because\` | 图上没有给出的原因，写成可能的解释 |
| \`as the population ages\` | 写人口老龄化 —— **后面要接着写出是哪些家庭、有什么困难** |

### 说建议用哪个词

\`could\` + 谁可以做什么，后面接 \`so that\` 说出这样做以后图上的哪一点能得到改善。

\`a supplement to … rather than a substitute for …\` —— 说一样东西是补充、不是替代。

### ⚠️ 「人口老龄化」的正确用法

在 2026 英一那篇里，「人口老龄化」**可以用**，但后面必须马上写出具体是哪些家庭、有什么困难：

\`\`\`
As the population ages, many families need help caring for older relatives,
  while adult children may be busy with work or live far away.
For them, a robot that can watch over an older person may seem a useful helper.
\`\`\`

> 只写「随着人口老龄化，老年人应该得到更多关注」—— 这句话放在任何一张养老图下面都能用，所以它什么也没解释。`,
  },
  {
    id: 'c41-full-essay-2026',
    category: 'kaoyan1_essay',
    title: '4.1 · 完整范文：2026 英一「养老机器人」（192 词，三段）',
    tag: '第4讲 · 英一范文',
    source: '4.1 话题：老龄化与养老',
    enTemplate:
      '[[Safety, however, is the concern named most often, perhaps because mistakes in care can be serious.]] [[A robot that fails to notice a fall could put an older person at risk.]]',
    zhMeaning:
      '然而，安全是被提到最多的顾虑，这或许是因为护理中出现的错误可能很严重。一台没能发现老人摔倒的机器人可能让老人陷入危险。',
    usageTip:
      '第二个特点要另找一条原因 —— 「家里」那条只说明了为什么很多家庭需要机器人，说明不了为什么人们最关心的是安全而不是价格。',
    detail: `### 题目（2026 英一，20 分）

> Write an essay based on the charts below. In your essay, you should **describe the charts briefly**, **interpret the charts**, and **give your comments**. Write your answer in 160–200 words.

**饼图**：养老机器人消费者接受度 —— 完全接受 39.3%、部分接受 32.8%、不接受 27.9%
**柱状图**：首要关注点 —— 安全 46.3%、价格 24.9%、便利 10.7%（加起来 81.9%，不到 100%，说明还有别的关注点，图上没画）

### 第一段 · 描述（63 词）

\`\`\`
The two charts show consumers' acceptance of elderly care robots
  and their primary concerns about them.
Over 70% of the respondents accept such robots at least partly,
  39.3% fully and 32.8% partially, while 27.9% do not accept them.
As for concerns, safety is named most often by 46.3%,
  nearly twice the figure for price at 24.9%
  and more than four times the 10.7% for convenience.
\`\`\`

⚠️ **两张图统计的都是全体受访者** → 不能写成「接受机器人的那些人最担心安全」，因为图上没有单独统计接受的人最关注什么。

### 第二段 · 解释（78 词）

**要解释的两个主要特点**：
1. 接受的人很多（72.1% 至少部分接受）→ 从「家里」找
2. 把安全当作首要关注点的人最多（46.3%，远高于价格和便利）→ 从「产品与技术」+「老人自己」找

\`\`\`
The wide acceptance is easy to understand.
As the population ages, many families need help caring for older relatives,
  while adult children may be busy with work or live far away.
For them, a robot that can watch over an older person may seem a useful helper.
Safety, however, is the concern named most often,
  perhaps because mistakes in care can be serious.
A robot that fails to notice a fall could put an older person at risk.
\`\`\`

- 第一句先说出要解释的特点
- \`As the population ages\` 后面**马上**写出是哪些家庭、有什么困难
- \`may\` 和 \`perhaps because\` 告诉读者这些是可能的解释，图上并没有给出这些原因

> **第二个特点必须另找一条原因** —— 「家里」那条只说明了为什么很多家庭需要机器人，说明不了为什么人们最关心的是安全而不是价格。

### 第三段 · 评论（51 词）

\`\`\`
The high acceptance shows that such robots may become useful helpers in elder care,
  but safety is what worries users most.
Manufacturers could run strict safety tests,
  and the industry could set clear safety standards.
Families should also remember that a robot is a supplement to
  rather than a substitute for family care and company.
\`\`\`

- 先说图上哪一点值得改善（安全是最大的顾虑）
- 再说谁来做：生产厂家做严格的安全测试、行业定出清楚的安全标准
- 还有家里人：机器能看着老人防止出事，**可是照顾老人不只是看着，还要有家人的陪伴**

### 三段合起来 192 词

**要不要加「银发经济」？** 这道题讲的是给老人用的产品，所以可以用 \`the silver economy\` 这个说法。**不过这一篇的三项任务都已经写到了，不加这个说法文章也是完整的。**

### 英二的同学用这道题练习

按 45 / 55 / 45 词来写短一些：
- 描述段只留最主要的几个数字
- 解释段每个特点只写一句原因
- 评论段的建议只留厂家和家里人这两条

### 写完检查三处

1. **原因段里的每一条原因，有没有写出「是谁、处在什么情况、所以可能怎么做」？**
2. **图上没有给出的原因，有没有用 may / perhaps 写成可能的解释？**
3. **每一条建议，有没有写清楚由谁来做、做什么？**`,
  },
  {
    id: 'c41-2025-chart-practice',
    category: 'course_topic',
    title: '4.1 · 拿 2025 英二休闲活动图练手：统计的是老人自己怎么挑，所以从「老人自己」找最直接',
    tag: '第4讲 · 话题写作',
    source: '4.1 话题：老龄化与养老',
    enTemplate:
      '[[Watching TV requires little effort and no company]], [[so nearly every older resident can enjoy it at home]]. [[By contrast, playing chess requires a partner and some skill, which may explain why fewer than one in five choose it.]]',
    zhMeaning:
      '看电视几乎不费力、也不需要人陪，所以几乎每位老人都能在家看。相比之下，下棋需要对手和一定技巧，这可能解释了为什么不到五分之一的人选择它。',
    usageTip:
      '「社区与服务」这个方面也可以用（比如社区里可能没有下棋的活动室），但图上没有给出社区有哪些设施 → 只能写成可能的原因。',
    detail: `### 数据（2025 英二）

某社区老年人主要日常休闲活动调查（多选）：
看电视 90.8%、散步 68.3%、养花 34.7%、阅读 31.8%、下棋 18.4%

### 主要特点

看电视的人最多（90.8%），下棋的人最少（18.4%）。

### 从哪个方面找原因最直接

**这张图统计的是老人自己挑选怎样度过空闲时间** → 从「老人自己」这个方面找最直接：

- **看电视**：不费力气，也不用找人陪
- **下棋**：要找一个对手，自己还得会下

\`\`\`
Watching TV requires little effort and no company,
  so nearly every older resident can enjoy it at home.
By contrast, playing chess requires a partner and some skill,
  which may explain why fewer than one in five choose it.
\`\`\`

### 四个方面里哪些能用、哪些不能

| 方面 | 能不能用 | 为什么 |
|---|---|---|
| **老人自己** | ✅ 最直接 | 图统计的就是老人自己怎么挑 |
| **社区与服务** | ⚠️ 可以，但要写成可能 | 比如社区里可能没有下棋的活动室 —— **图上没有给出社区有哪些设施** |
| **产品与技术** | ❌ 不写 | 这张图上没有哪一项和它有关 |
| **家里** | ❌ 不写 | 图上没有讲子女 |

### 评论：不用非得让下棋的人变多

> 下棋的只有 18.4%，**也可能只是很多老人不喜欢下棋** → 评论的时候不用非得建议让下棋的人变多。

### 遇到养老图的三步

1. 先定下图上**最主要的特点**
2. 再从「老人自己 / 家里 / 社区与服务 / 产品与技术」四个方面里，**找出最能解释这个特点的一个**
3. 最后写清楚**是谁、处在什么情况、所以可能怎么做**`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.2 话题：健康、运动与公共设施
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c42-four-directions',
    category: 'course_topic',
    title: '4.2 · 找条件的四个方向：想不想懂不懂 / 有没有时间 / 进不进有没有地方 / 有人组织有人陪',
    tag: '第4讲 · 话题写作',
    source: '4.2 话题：健康、运动与公共设施',
    enTemplate:
      '[[The main reason is time.]] [[As students move up through the grades, they have more classes and more homework, and those in senior high school also have to prepare for the college entrance examination.]] [[The time left for exercise therefore gets shorter, which explains why only 31% of high school students exercise for a full hour a day.]]',
    zhMeaning:
      '主要原因是时间。随着学生年级升高，课程和作业都更多，高中生还要准备高考。因此留给锻炼的时间越来越短，这解释了为什么只有 31% 的高中生每天锻炼满一小时。',
    usageTip:
      '先用四个方向挨个问一遍，选出能说明差别的那一个再展开写。四个方向里只有「时间」能说明「年级越高比例越低」。',
    detail: `### 两类图，原因段要回答的问题不一样

**这个话题近几年考过四次**：2021 英二（体育锻炼方式调查）、2023 英二（健康素养水平变化）、2024 英一（市民健身区图画 + 公园数量）、2026 英二（儿童户外活动看法调查）。

| 图的类型 | 原因段要回答 |
|---|---|
| **一次调查**（几个选项比例有高有低） | 为什么这一项选的人多，那一项选的人少？ |
| **一个量在几年里的变化** | 这几年里哪些条件变了，让这个量跟着变？ |

### 四个方向

| 方向 | 说的是什么 |
|---|---|
| **想不想、懂不懂** | 他自己要想去锻炼，也知道该怎么练 |
| **有没有时间** | 每天要有能用来锻炼的时间 |
| **进不进、有没有地方** | 附近要有能锻炼的地方 |
| **有人组织、有人陪** | 打球、集体跑步这类锻炼还需要有人组织、有人一起 |

> **拿这四个方向一个一个地问，哪一个能说明图上的差别？** 选出能说明的那一个，展开写。

### 例 1 · 中小学生每天锻炼满一小时的比例

2019 年：小学 55%、初中 41%、高中 23%
2024 年：小学 70%、初中 56%、高中 31%

**主要特点**：从小学到初中到高中，比例一路降低；到 2024 年高中也只有 31%。

❌ 如果你想到的是「高中生不重视锻炼」→ 再问自己一句：**小学生就比高中生更重视锻炼吗？** 这很难说清。

✅ **换一个问法：一个学生要每天锻炼满一小时，需要具备哪些条件？** —— 用四个方向挨个问：

| 方向 | 能说明差别吗 |
|---|---|
| 想不想、懂不懂 | ❌ 高中生懂的锻炼知识不会比小学生少 |
| 进不进、有没有地方 | ❌ 小学、初中、高中都有操场，也都有体育课，三个学段差不多 |
| 有人组织、有人陪 | ❌ 同上 |
| **有没有时间** | ✅ **年级越高课越多、作业越多，高三还要准备高考** |

→ 和图上的比例一样，**越往上越低** —— 所以原因段要展开写的是「时间」这一条。

\`\`\`
The main reason is time.
As students move up through the grades, they have more classes and more homework,
  and those in senior high school also have to prepare for the college entrance examination.
The time left for exercise therefore gets shorter,
  which explains why only 31% of high school students exercise for a full hour a day.
\`\`\`

### 例 2 · 健康素养水平 8.80% → 25.40%（从「懂不懂」找）

**健康素养衡量的是什么？** 衡量的是一个人能不能找到、看懂健康信息 —— 也就是四个方向里的「懂不懂」。

✅ 选「懂不懂」：健康信息越来越容易找到、也越来越容易看懂，具备基本健康素养的人就多了。
❌ 换成「有没有地方」就解释不了：公园多了，人们可能会多锻炼，**可是不会因为公园多了就看得懂体检报告**。

### 例 3 · 健身 APP 使用比例按年龄分组

18–29 岁 64%、30–44 岁 51%、45–59 岁 28%、60 岁以上 9%

**两种解释都有道理，图上的数据分不出是哪一种** → 两种都写进去：

- **懂不懂**：用 APP 要下载、要注册、要看清手机上的小字，这些对不少老人来说确实难
- **想不想**：很多老人锻炼是散步、打太极，**这些锻炼本来就用不着 APP**

\`\`\`
Older residents may find fitness apps hard to learn,
  but many of them also exercise in ways that need no app at all,
  such as walking or tai chi.
\`\`\`

### 例 4 · 最常去哪里锻炼（饼图）

小区健身点 36%、公园 27%、家中 16%、健身房 13%、学校操场 8%

**主要特点**：小区健身点和公园加起来 63%，超过六成；学校操场只有 8%，最少。

- **进不进（有没有地方）**：小区健身点下楼就到 → 人们去的是**离家近**的地方
- 健身房要交钱，还要专门花时间去一趟 → 选的人少
- **学校操场其实也常在家附近，可是很多学校放学以后操场不对外开放** → 去的人少，**可能不是大家不想去，而是进不去**

> 从「进不去」这条原因，可以直接想出一条建议：**学校在晚上和周末把操场向附近的居民开放。**`,
  },
  {
    id: 'c42-common-cause',
    category: 'course_topic',
    title: '4.2 · 「所有人都更关心健康」是共同原因：可以留一句，但大部分篇幅要留给能说明差别的那条',
    tag: '第4讲 · 话题写作',
    source: '4.2 话题：健康、运动与公共设施',
    enTemplate:
      '[[Exercising alone suits many people, so there is no need to push everyone into groups.]] [[However, some residents find it easier to keep exercising with company.]] [[For them, communities could run regular walking groups in nearby parks, which is in line with the national fitness program.]]',
    zhMeaning:
      '独自锻炼适合很多人，所以没有必要把每个人都推去参加团体活动。然而，有些居民觉得有人陪着更容易坚持锻炼。对他们来说，社区可以在附近的公园组织固定的步行小组，这与全民健身计划一致。',
    usageTip:
      'For them 指前面那些「要有人陪才能坚持」的居民 —— 建议只给需要的人。which is in line with the national fitness program 把这条建议和全民健身连起来。',
    detail: `### 共同原因是什么

很多同学写这个话题的原因段会写：「现在人们更关心健康了。」

这句话**没有错** —— 它说的是所有人都更关心健康。**像这样对每一项都成立的原因，我们叫它共同原因，可以写一句。**

### 可是对它问一句

> 它能不能说明**为什么独自锻炼的人多、参加团体活动的人少**？

**说明不了。** 更关心健康的人可以一个人去跑步，也可以去参加团体活动。

它也说明不了：**那个城市的公园为什么偏偏是这几年多起来。**

### 共同原因的正确用法

> **可以留一句，但大部分篇幅要留给能说明差别的那一条。**

### 例：2021 英二体育锻炼方式

独自锻炼 54.3%、和朋友一起 47.7%、和家人一起 23.9%、团体活动 15.8%

**要解释的主要特点**：独自锻炼的人最多，参加团体活动的人最少，前者是后者的三倍多。

**拿四个方向挨个问：**

| 方向 | 能说明差别吗 |
|---|---|
| 进不进、有没有地方 | ❌ 四种方式都可以在同一个公园里进行，离家远近一样 |
| **有人组织、有人陪** | ✅ 团体活动要有人来组织、要定一个大家都能来的时间、还要找好场地；独自锻炼这些都不需要，想去就去 |
| **有没有时间** | ✅ 独自锻炼可以利用零碎时间（下班后的半小时）；团体活动要大家在同一个时间都有一整块时间 |
| 想不想 | ⚠️ 个人偏好 —— 有多少人是因为喜欢才一个人练，**图上的数据看不出来** |

> 「有人组织、有人陪」这一个方向**能同时说明两头**：独自锻炼为什么多、团体活动为什么少。

### 评论段：建议只给需要的人

\`\`\`
Exercising alone suits many people, so there is no need to push everyone into groups.
However, some residents find it easier to keep exercising with company.
For them, communities could run regular walking groups in nearby parks,
  which is in line with the national fitness program.
\`\`\`

- **对谁值得改善**：那些要有人一起练才能坚持下去的人
- **由谁来做什么**：社区在附近的公园组织固定时间的步行小组
- **全民健身写在这条建议后面** —— \`which is in line with the national fitness program\`

### 写完问自己

> 每一条原因能不能说明**为什么这一项多、那一项少**？
> 说明不了差别的，是对每一项都成立的共同原因 → 可以留一句，大部分篇幅留给能说明差别的那一条。`,
  },
  {
    id: 'c42-lowest-not-problem',
    category: 'course_topic',
    title: '4.2 · 比例最低的一项不一定要提高：not necessarily a problem + For those who do want to try',
    tag: '第4讲 · 话题写作',
    source: '4.2 话题：健康、运动与公共设施',
    enTemplate:
      '[[The low figure for people aged 60 and over is therefore not necessarily a problem.]] [[For those who do want to try, the community could offer short lessons on using these apps.]]',
    zhMeaning:
      '因此，60 岁及以上人群的低比例不一定是问题。对那些确实想试一试的人，社区可以开设使用这些应用的短期课程。',
    usageTip:
      'not necessarily = 不一定；For those who do want to try = 对那些确实想试一试的人 —— 这样建议只针对想用 APP 的老人，不去要求所有人都用。',
    detail: `### 核心思路

> **选的人最少的那一项，不一定要想办法提高 —— 它可能只是大家不太喜欢。**

### 例 1 · 健身 APP（60 岁以上只有 9%）

**两种解释都有道理，图上的数据分不出是哪一种** → 两种都写进去，评论也分成两种情况来写：

- **不会用的老人** → 社区可以教他们用
- **用不着的老人** → 就不必非要让他们也用 APP

\`\`\`
Older residents may find fitness apps hard to learn,
  but many of them also exercise in ways that need no app at all,
  such as walking or tai chi.
The low figure for people aged 60 and over is therefore not necessarily a problem.
For those who do want to try, the community could offer short lessons on using these apps.
\`\`\`

### 例 2 · 下棋只有 18.4%

**也可能只是很多老人不喜欢下棋** → 评论的时候不用非得建议让下棋的人变多。

要解决的是「**想找人一起玩的老人，有一个地方可以去**」，不是「让下棋比例涨上去」。

### 例 3 · 学校操场只有 8%

这一项**不是不想去，而是进不去**（很多学校放学以后操场不对外开放）→ **这种情况就值得改善**：

\`\`\`
Only 8% choose school sports grounds, probably because many schools are closed to the public
  after class.
Schools could open their playgrounds in the evenings and at weekends,
  which is also recommended by the national fitness program.
\`\`\`

### 判断标准

| 情况 | 要不要提建议 |
|---|---|
| 比例低是因为**大家不喜欢** | ❌ 不用提高 |
| 比例低是因为**想去做不成**（进不去、不会用） | ✅ 值得改善，但要针对想试的人 |

### 三个常用句式

| 句式 | 含义 |
|---|---|
| \`is not necessarily a problem\` | 不一定是问题 |
| \`For those who do want to try\` | 对那些确实想试一试的人 |
| \`there is no need to push everyone into groups\` | 没有必要把每个人都推去参加团体活动 |`,
  },
  {
    id: 'c42-three-china-terms',
    category: 'course_topic',
    title: '4.2 · 三个中国语境词：全民健身 / 15 分钟健身圈 / 健康中国 —— 图上数据和它有关才写',
    tag: '第4讲 · 话题写作',
    source: '4.2 话题：健康、运动与公共设施',
    enTemplate:
      "[[Together, the picture and the chart suggest that places to exercise are not only growing in number but also moving closer to people's homes.]] [[This is the idea behind 15-minute fitness circles, a place to exercise within a 15-minute walk of home.]] [[The city could keep the new equipment in good repair and make sure that all the neighborhoods are not left out.]]",
    zhMeaning:
      '图画和图表合起来表明，锻炼的地方不仅在数量上增长，而且在向居民的家门口靠近。这正是「15 分钟健身圈」背后的理念 —— 从家出发走 15 分钟左右就有地方锻炼。城市可以让新装的器材保持完好，并确保所有小区都不被落下。',
    usageTip:
      '第一句写出图画和柱状图合起来的意思（锻炼的地方离家近了）；第二句用 15 分钟健身圈说明这个意思；第三句是建议。',
    detail: `### 三个中国语境词

| 词 | 英文 | 什么时候用 |
|---|---|---|
| **全民健身** | \`The National Fitness Program\` | 图上的数据讲**锻炼场地、健身设施、组织锻炼** |
| **15 分钟健身圈** | \`15-minute fitness circles\` | 图上的数据讲**公园、锻炼的地方离家近不近** |
| **健康中国** | \`Healthy China\` / \`The Healthy China 2030 Plan\` | 图上的数据讲**健康素养、健康知识** |

### 用之前先问一句

> **图上的数据和这个词说的是同一个话题吗？**

有关就把它**写在一条具体的原因或建议后面**；没有关系就不写。

### 例 1 · 全民健身（接在学校开放操场那条建议后面）

\`\`\`
Schools could open their playgrounds in the evenings and at weekends,
  which is also recommended by the national fitness program.
\`\`\`

> **全民健身写在学校开放操场这条建议的后面** —— 说清楚了这条建议正是全民健身计划提倡的做法。

### 例 2 · 健康中国（接在 2016 年后涨得更快那一句后面）

2016 年国家发布了《健康中国 2030 规划纲要》，里面专门提出要加强健康教育、提高全民健康素养。

**纲要发布的年份正好是比例开始涨得更快的时候**，而且纲要讲的健康素养正好是这张图衡量的东西 → 这里可以写健康中国。

⚠️ 不过只看这一条折线，我们没法确定这份纲要起了多大作用 → **英文里用 \`may\`**。

\`\`\`
Since health literacy is about finding and understanding health information,
  one likely explanation is that such information has become much easier to find,
  whether on phones or in community health talks.
The faster growth after 2016 may also be linked to the Healthy China 2030 Plan.
\`\`\`

### 例 3 · 15 分钟健身圈（2024 英一）

**图画**：一个市民健身区，有人说「家门口新建的小公园真不错」
**柱状图**：某市近三年的公园数量 406 → 532 → 670 座

**题目第二项要求 \`interpret the implied meaning\`** —— 解释图画和柱状图放在一起想表达的意思。

- 柱状图告诉我们：公园变多了，两年里多了 264 座
- 图画里那句话重点在「**家门口**」三个字：新建的公园就在家附近
- **两样合起来**：意思不只是公园多了，还有**锻炼的地方离家更近了** → 这又是「进不进」这个方向

\`\`\`
Together, the picture and the chart suggest that places to exercise
  are not only growing in number but also moving closer to people's homes.
This is the idea behind 15-minute fitness circles,
  a place to exercise within a 15-minute walk of home.
The city could keep the new equipment in good repair
  and make sure that all the neighborhoods are not left out.
\`\`\`

**评论就从「离家近」来写**：离家近对谁有好处？对下班以后想锻炼的人。

### 按四个方向整理的常用说法

| 方向 | 说法 |
|---|---|
| **时间** | \`with little time left for exercise\`（锻炼的时间所剩无几）/ \`busy work schedules\`（工作安排得很满） |
| **地方** | \`within walking distance\`（走路就能到）/ \`open school playgrounds to the public\`（把学校操场向公众开放） |
| **组织和陪伴** | \`need someone to organize them\`（需要有人组织）/ \`exercise with company\`（有人陪着锻炼） |
| **知识** | \`health information is easy to find\`（健康信息容易找到）/ \`health literacy\`（健康素养） |

### 评论用得上的

| 说法 | 含义 |
|---|---|
| \`is not necessarily a problem\` | 不一定是问题 |
| \`For those who want to\` | 给那些想做的人 |
| \`keep the equipment in good repair\` | 让器材保持完好 |`,
  },
  {
    id: 'c42-full-essay-2021',
    category: 'kaoyan2_chart',
    title: '4.2 · 完整范文：2021 英二「体育锻炼方式」（159 词，逐句讲解）',
    tag: '第4讲 · 英二范文',
    source: '4.2 话题：健康、运动与公共设施',
    enTemplate:
      '[[One likely reason is that exercising alone depends on no one else.]] [[Residents can go for a run whenever they have a free hour.]] [[Group activities, on the other hand, need someone to organize them, a fixed time and a place to meet, which may explain why so few join them.]]',
    zhMeaning:
      '一个可能的原因是，独自锻炼不依赖别人。居民只要有一小时空闲就能去跑步。另一方面，团体活动需要有人组织、需要固定的时间和集合地点，这可能解释了为什么参加的人这么少。',
    usageTip:
      'one likely reason 表示这是推测；on the other hand 转到另一头；which may explain why so few join them 把这条原因和图上的低比例连起来。',
    detail: `### 题目（2021 英二）

**图**：某市居民体育锻炼方式调查（多选）
独自锻炼 54.3%、和朋友一起 47.7%、和家人一起 23.9%、团体活动 15.8%

英二要求写 150 词左右，三段可以先按 **45 / 55 / 45** 词来安排。

### 第一段 · 描述

\`\`\`
The chart presents a survey of how residents of a city exercise.
Exercising alone and exercising with friends are the two most common ways,
  chosen by 54.3% and 47.7% of the respondents respectively.
By contrast, only 23.9% exercise with their families and 15.8% in organized groups,
  both fewer than a quarter.
\`\`\`

| 句 | 起什么作用 |
|---|---|
| 第一句 | 只说明这是一张什么图：一项调查，调查的是某市居民用什么方式锻炼 |
| 第二句 | 写比例高的两项。两个数字放在句子后面，用 \`respectively\`（分别）让两个数字按顺序对应前面的两种方式 |
| 第三句 | 用 \`by contrast\`（相比之下）转到比例低的两项。句末的 \`both fewer than a quarter\` 说这两项都不到四分之一 |

### 第二段 · 原因

\`\`\`
One likely reason is that exercising alone depends on no one else.
Residents can go for a run whenever they have a free hour.
Group activities, on the other hand, need someone to organize them,
  a fixed time and a place to meet, which may explain why so few join them.
Some people may simply prefer to exercise at their own pace.
\`\`\`

| 句 | 起什么作用 |
|---|---|
| 第一、二句 | 说独自锻炼为什么多：不用等别人，有时间就能去。\`one likely reason\` 表示这是推测 |
| 第三句 | 说团体活动为什么少：要有人组织、要定时间、要有地方 —— 用的是「有人组织、有人陪」这个方向。句末 \`which may explain why so few join them\` |
| 第四句 | 最后补一种可能：有些人就是喜欢按自己的节奏练。**这里用 \`may\`，因为图上的数据证明不了有多少人是这样** |

### 第三段 · 评论

\`\`\`
Exercising alone suits many people, so there is no need to push everyone into groups.
However, some residents find it easier to keep exercising with company.
For them, communities could run regular walking groups in nearby parks,
  which is in line with the national fitness program.
\`\`\`

| 句 | 起什么作用 |
|---|---|
| 第一句 | 先说我们的看法：独自锻炼适合很多人，没有必要让每个人都参加团体活动 |
| 第二句 | 说对谁值得改善：这些要有人陪才能坚持锻炼的居民 |
| 第三句 | 说由谁来做什么：社区在附近的公园组织固定的步行小组。句末说明这条建议符合全民健身计划 |

**全篇一共 159 个词**，在 150 词左右。

### 写完用三个问题检查

1. **原因段写的原因，能不能说明为什么独自锻炼的人多、参加团体活动的人少？**
2. **评论段有没有先说对谁值得改善，再说由谁来做什么？**
3. **哪些是图上的事实、哪些是我们的解释，读的人分得出来吗？**

### 这个话题的完整流程

1. **先看图是哪一类**：一次调查 → 问「为什么这一项多、那一项少」；几年的变化 → 问「哪些条件变了」
2. **拿四个方向一个一个地问**：想不想懂不懂 / 有没有时间 / 进不进有没有地方 / 有没有人组织有人陪
3. **选出能说明差别的那一个方向，展开写**；如果两种解释都有道理，就两种都写，用 \`may\` 表示这是推测
4. **评论段先说对谁值得改善，再说由谁来做什么**；选的人最少的那一项可能只是大家不太喜欢，不一定要提高
5. **全民健身、15 分钟健身圈、健康中国** —— 图上的数据和它有关才写，写在一条具体的原因或建议后面

### 练手题

2026 英二大作文：某项关于儿童户外活动看法的调查 —— 满足好奇心 54.6%、促进观察力 54.5%、强身健体 37.2%、增强亲子互动 33.2%

**拿四个方向问一问：增强亲子互动只有 33.2%，为什么最少？**`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.3 话题：消费与生活水平
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c43-four-directions',
    category: 'course_topic',
    title: '4.3 · 消费图找原因的四个方向：买不买得起 / 一家要几个 / 价格与供给 / 条件',
    tag: '第4讲 · 话题写作',
    source: '4.3 话题：消费与生活水平',
    enTemplate:
      '[[Rising incomes help explain why households own more of all three appliances.]] [[The difference in growth, however, may partly reflect how many units a household needs.]] [[Most homes need only one washing machine and one refrigerator, and by 2023, the averages for both had reached about one per household.]] [[Air conditioners, by contrast, are often installed room by room, so their number can keep climbing.]] [[Hotter summers may also have played a part.]]',
    zhMeaning:
      '收入提高有助于解释为什么家庭拥有更多这三样家电。然而，增长的差异可能部分反映了一个家庭需要多少台。大多数家庭只需要一台洗衣机和一台电冰箱，到 2023 年两者的平均数都已达到每户约一台。相比之下，空调往往是按房间安装的，所以其数量可以持续攀升。更热的夏天可能也起了一定作用。',
    usageTip:
      'help explain 意思是「收入能解释一部分原因，不是全部」；room by room 是「按房间」；may 也 have played a part 表示这只是我们推测的一个条件。',
    detail: `### 考过哪些题

| 年份 | 图 |
|---|---|
| 2025 英一 | 一张表：全国居民平均每百户拥有多少台空调、洗衣机和电冰箱 |
| 2018 英二 | 某市消费者选餐厅时最关注什么 |
| 2015 英二 | 某市居民春节假期的钱花在哪几项上 |
| 2016 英二 | 大学生旅游的目的 |
| 2011 英二 | 国产 / 日系 / 美系轿车的市场份额 |

### ❌ 只会写这两句

> 「生活水平提高了，人们买得起更多东西，这反映了我国的消费升级。」

**这两句没有说是哪一样东西、哪个数字变了，也没有说是谁因为什么买得更多** → 读者看不出你解释的是图上哪一项。

### 四个方向（写原因之前用来检查的清单）

| 方向 | 问什么 |
|---|---|
| **买不买得起** | 收入 |
| **一家要几个、谁在用** | 需要 |
| **要花多少钱、市场买得到什么** | 价格与供给 |
| **住房、天气、习惯、政策** | 条件 |

> **每个方向都问一遍，挑出能解释主要特点的那一条来写，不用每个方向都写进文章。**

### 例：2025 英一家电表（为什么空调涨得快得多）

空调 75.2 → 145.9（几乎翻倍）、洗衣机 83.7 → 98.2、电冰箱 85.5 → 103.4（都只多了不到四分之一）

**第一步 · 收入（共同原因）**

「收入提高了，家里买得起了」—— **这一条是对的，可是它对三样东西都成立**。钱多了，空调买得起，洗衣机、电冰箱也买得起。

→ **它能说明三样为什么都在增加，却说明不了为什么偏偏空调增加的多得多。**

> 写它不算错，**写一个句子就够了**。段落里的大部分篇幅要留给能说明差别的原因。

\`\`\`
Rising incomes help explain why households own more of all three appliances.
\`\`\`

**第二步 · 需要（能说明差别）**

一家要几台洗衣机、要几台空调？
- **洗衣机、电冰箱**：一家通常一台就够了
- **空调**：客厅一台、卧室一台、孩子的房间再一台 —— **它是按房间装的**

回到表上再验证：画一条横线表示「每 100 户 100 台」（平均每户一台）。
- 洗衣机和电冰箱**都已经涨到这条线附近，而且越涨越慢**（洗衣机每三年多 8 台、5 台，最后三年只多了 1.5 台）
- 空调在 2020 年就超过了这条线，到 2023 年平均每户接近一台，**而且还在往上涨**

> ⚠️ **平均每户一台不等于家家都有一台** —— 有的人家两台，有的人家一台也没有。所以不能写「家家都有洗衣机了」，能写的是「平均每户大约有一台，而且增长慢了下来」。

\`\`\`
The difference in growth, however, may partly reflect how many units a household needs.
Most homes need only one washing machine and one refrigerator,
  and by 2023, the averages for both had reached about one per household.
Air conditioners, by contrast, are often installed room by room,
  so their number can keep climbing.
\`\`\`

**第三步 · 条件（补一句，不展开）**

夏天越来越热 —— **可是表上没有气温的数据，所以只写一个句子提一下，不展开**。

\`\`\`
Hotter summers may also have played a part.
\`\`\`

**第四步 · 价格**

空调是不是变便宜了？**表上看不出来 → 表上看不出来的就不写，也不要自己编一个降价的数字。**

### 另一例：2018 英二选餐厅（为什么价格排最后、特色排第一）

特色 36.3%、服务 26.8%、环境 23.8%、价格 8.4%、其他 4.7%

- **收入**：现在在外面吃一顿饭，很多人已经花得起 → 所以选餐厅的时候，价格不一定是最先考虑的 → **解释了价格为什么排得靠后**
- **价格与供给**：同一个价位的餐厅有很多家，价钱差不多 → 顾客要从中挑一家，比的就是特色、服务和环境 → **解释了特色为什么排在最前**

> **图上排在两头的这两项，都有了原因。**

标签译法：特色 \`Distinctive Features\`（举例可说 \`Distinctive Dishes\`）、服务 \`Service\`、环境 \`Setting\`、价格 \`Price\`。

### 练手题

2016 英二：某高校学生旅游目的调查 —— 欣赏风景 37%、缓解压力 33%、广交朋友 9%、培养独立能力 6%、其他 15%

**缓解压力占了 33%，排在第二。** 从四个方向里选一个，说一说为什么有这么多学生是为了缓解压力去旅游。写下那一句原因以后，问自己：这句话能不能说明为什么缓解压力的比例这么高？`,
  },
  {
    id: 'c43-share-vs-amount',
    category: 'course_topic',
    title: '4.3 · 占比下降 ≠ 钱变少：把两根横条按真实长度画出来算一遍',
    tag: '第4讲 · 话题写作',
    source: '4.3 话题：消费与生活水平',
    enTemplate:
      '[[Food took up a smaller share of spending, falling from 33% to 27%, which means the city\'s Engel coefficient declined.]] [[Yet food spending per person still rose by nearly a third, because the total budget grew much faster.]] [[The larger share for health care may reflect greater attention to health, but it may also reflect an aging population or higher medical costs.]] [[Spending is shifting toward services.]]',
    zhMeaning:
      '食品在支出中占的比例变小了，从 33% 降至 27%，这意味着该市的恩格尔系数下降了。然而人均食品支出仍增长了将近三分之一，因为总预算增长得快得多。医疗保健占比变大可能反映出人们对健康更重视，但也可能反映出人口老龄化或医疗成本上升。支出正在向服务类转移。',
    usageTip:
      '第一句写占比（恩格尔系数），第二句写金额 —— 两句把「比例」和「钱」分开了。Spending is shifting toward services 不用硬译「消费升级」，直接写出意思更清楚。',
    detail: `### 数据（某市居民人均消费支出构成，2014 vs 2024）

每一根横条加起来都是 100%：
- 食品 33% → 27%
- 教育文化娱乐 10% → 13%
- 医疗保健 7% → 10%
- 居住和其他变化不大

**横条右边还写着人均消费支出：从 2 万元涨到 3.2 万元。**

### 三句话，图上的数据能不能证明？

**第一句 · 「恩格尔系数下降了」** → ✅ **能写**

恩格尔系数是**食品支出占消费支出的比例**。图上把食品单独列成了一项，从 33% 降到 27%，就是食品支出占消费支出 → 食品支出占消费支出的比例在下降。

> ⚠️ 要是图上把食品和衣着合成了一项，就算不出食品单独占多少，**这时就不能写恩格尔系数**。

**第二句 · 「人们花在吃上的钱少了」** → ❌ **不能写**

食品的占比降了，花在食品上的钱不一定少。

**按人均支出的多少，把两根横条划成真实的长度：**
- 2014 年只有 2 万元，横条短一些 → 食品是 2 万 × 33% = **6600 元**
- 2024 年是 3.2 万元 → 食品是 3.2 万 × 27% = **8640 元**

**反而多了将近三分之一。**

**第三句 · 「医疗占比升了说明生活变好了」** → ❌ **不能只凭这一句**

只看占比，分不出是哪一种情况：
- 可能是更重视健康，愿意多花钱
- 也可能是老人多了，看病贵了，不得不多花钱

**两种可能都要用 \`may\` 来写。**

### 成段

\`\`\`
Food took up a smaller share of spending, falling from 33% to 27%,
  which means the city's Engel coefficient declined.
Yet food spending per person still rose by nearly a third,
  because the total budget grew much faster.
The larger share for health care may reflect greater attention to health,
  but it may also reflect an aging population or higher medical costs.
\`\`\`

### 「消费升级」怎么写

教育文化娱乐的占比从 10% 升到 13%，说明钱更多地花在学习、文化这些服务上 —— 这就是常说的消费升级。

**写成英文不用硬译这个词，直接写出它的意思更清楚**：

\`\`\`
Spending is shifting toward services.
\`\`\`

> 用这类词之前先问一句：**这个词说的那个数字，图上有没有？**

### 另一例：出游花费构成（2019 vs 2024）

交通 28%→24%、住宿 24%→22%（变化不大）
购物 22%→**12%**、餐饮 18%→**24%**、门票与体验活动 8%→**18%**

**主要特点**：出游的钱从买东西，转到了吃饭和游玩上 —— 购物的份额差不多减了一半，门票与体验活动的份额翻了一倍多。

- **收入**：收入高了，出游花的钱整体会多，**可是它说明不了钱为什么从购物转到了体验上**
- **价格与供给**：现在各地的特产在网上就买得到，还能寄到家里，游客不必在景点买了、一路拎回来
- **需要**：出门的人更想吃当地的东西、看一场演出 —— **这些钱只能在当地花，网上买不来**

\`\`\`
Shopping fell from 22% to 12% of travel spending,
  perhaps because local specialties can now be bought online and delivered home.
Travelers may also prefer to spend on experiences such as local food and shows,
  which could explain why tickets and activities more than doubled their share.
\`\`\`

> ⚠️ 第二句说的是**门票与体验活动的份额翻了一倍多，不是花的钱翻了一倍** —— 图上给的只是占比，没有金额。

### 动笔前先看清每个数字统计的是什么

| 图上的数字 | 说的是什么 |
|---|---|
| 每百户有几台 | **平均值** —— 不是百分比，也不是「有多少户人家有」 |
| 占比下降 | **不等于**花的钱少 |
| 图上单独列出了食品 | 才能写恩格尔系数 |`,
  },
  {
    id: 'c43-china-terms',
    category: 'course_topic',
    title: '4.3 · 消费话题的五个中国语境词：用之前问「说的是图上哪个数字、年份对不对得上」',
    tag: '第4讲 · 话题写作',
    source: '4.3 话题：消费与生活水平',
    enTemplate:
      '[[Keeping cool in summer is no longer a luxury for many families.]] [[However, more air conditioners may also mean heavier electricity use.]] [[Families could therefore choose energy-efficient models, and trade-in programs can help them replace old, power-hungry units, so that greater comfort does not bring a matching rise in power consumption.]]',
    zhMeaning:
      '夏天保持凉爽对许多家庭来说已不再是奢侈的事。然而，更多的空调也可能意味着用电量更大。因此家庭可以选择节能型号，以旧换新计划可以帮他们换掉老旧、耗电的机器，这样更大的舒适就不会带来相应的耗电增长。',
    usageTip:
      'therefore 说明这条建议是从上一句来的（正因为用电可能变多，才建议选节能的）；so that 后面说的正是表上的空调。',
    detail: `### 五个中国语境词

| 词 | 英文 | 什么时候才能用 |
|---|---|---|
| **恩格尔系数** | \`Engel coefficient\` | 图上把**食品单独列成一项** |
| **消费升级** | \`spending is shifting toward services\` | 图上显示钱更多花在**服务和品质**上 |
| **适老化** | \`age-friendly\` | 图上**单独列出了老年人这一组** |
| **以旧换新** | \`trade-in programs\` | ⚠️ **图上的数据如果在 2024 年以前就不能用它来解释原因，只能放进建议里** |
| **美好生活的需要** | \`a better life\` | 用了这个词，**后面要写出具体是什么**（更凉快的夏天、更方便的购物） |

### 每个词用之前问两句

1. **它说的是图上哪个数字？**
2. **图上数据的年份和这个政策出现的时间对得上吗？**

### ⚠️ 以旧换新：2024 年才开始推行

2025 英一那张家电表的数据到 **2023 年**为止 → **2024 年才发生的事，解释不了 2023 年以前的数字**。

→ 所以以旧换新**不能当原因写进第二段**，只能放进第三段的建议里。

### 例：2025 英一第三段（评论）

**先想清楚三样**：好在哪里、对谁好；另一面是什么；建议怎么写。

- **好的一面**：夏天在家里能凉快一点，**这对很多家庭已经不是奢侈的事了**
- **另一面**：空调多了，用电就可能多 —— 夏天用电最多的那几天，电网的压力会更大，家里的电费也可能跟着涨
- **建议**：家庭可以选节能的型号；以旧换新可以帮大家把旧的、耗电的空调换掉

> ⚠️ 表上没有用电量的数据 → 说用电多的时候只能用 \`may\`。

\`\`\`
In my view, this is a welcome change.
Keeping cool in summer is no longer a luxury for many families.
However, more air conditioners may also mean heavier electricity use.
Families could therefore choose energy-efficient models,
  and trade-in programs can help them replace old, power-hungry units,
  so that greater comfort does not bring a matching rise in power consumption.
\`\`\`

### 按用途整理的英文说法

**写收入**（常常对每一项都成立，是共同原因 → 写一个句子就够了）：
\`Rising incomes help explain why…\`

**说需要**（问一家要几个、谁在用）：
\`only one per household\` / \`room by room\` / \`learned to use smartphones\`

**说价格与供给**：
\`With many restaurants charging similar prices, …\` / \`can now be bought online\`

**说条件**（图上没有说 → 只写一个句子提一下）：
\`Hotter summers may also have played a part.\`

**评论要想清楚三样**：
| | 说法 |
|---|---|
| 好在哪里、对谁好 | \`good news for\` / \`no longer a luxury\` |
| 另一面是什么 | \`may become a burden\` |
| 建议怎么写 | \`could\` + \`so that\` |`,
  },
  {
    id: 'c43-full-essay-2025',
    category: 'kaoyan1_essay',
    title: '4.3 · 完整范文：2025 英一「三种家电拥有量」（192 词，三段）',
    tag: '第4讲 · 英一范文',
    source: '4.3 话题：消费与生活水平',
    enTemplate:
      '[[The table shows the average number of air conditioners, washing machines, and refrigerators and freezers owned per 100 households in China at year-end from 2014 to 2023.]] [[All three figures rose, but the figure for air conditioners grew much faster, nearly doubling from 75.2 to 145.9.]] [[The other two rose by less than a quarter, to 98.2 and 103.4 respectively.]]',
    zhMeaning:
      '该表显示了 2014 至 2023 年中国居民平均每百户年末拥有的空调、洗衣机以及电冰箱和冰柜数量。三项数字都在上升，但空调的数字增长快得多，从 75.2 几乎翻倍到 145.9。另外两项增长不到四分之一，分别达到 98.2 和 103.4。',
    usageTip:
      '表头里「电冰箱」后面还有一个「柜」字，指的是冰柜 → 译成 refrigerators and freezers。表头写了的统计对象，译的时候不要漏掉。',
    detail: `### 题目（2025 英一，20 分）

三项任务：简要描述这张表 / 解释这张表（\`interpret\` —— 要写的是表上的数字为什么可能会这样变化）/ 给出评论。160–200 词。

英语一三段大约各写 **60 / 65 / 50** 词，写完争取在 180 词左右。

### 第一段 · 描述

\`\`\`
The table shows the average number of air conditioners, washing machines,
  and refrigerators and freezers owned per 100 households in China
  at year-end from 2014 to 2023.
All three figures rose, but the figure for air conditioners grew much faster,
  nearly doubling from 75.2 to 145.9.
The other two rose by less than a quarter, to 98.2 and 103.4 respectively.
\`\`\`

- **先交代这张表统计的是什么**，再写主要特点和几个关键数字
- 「电冰箱」后面还有一个「柜」字 → \`refrigerators and freezers\`

### 第二段 · 解释（73 词）

\`\`\`
Rising incomes help explain why households own more of all three appliances.
The difference in growth, however, may partly reflect how many units a household needs.
Most homes need only one washing machine and one refrigerator,
  and by 2023, the averages for both had reached about one per household.
Air conditioners, by contrast, are often installed room by room,
  so their number can keep climbing.
Hotter summers may also have played a part.
\`\`\`

| 句 | 作用 |
|---|---|
| 第一句 | 写收入是**共同原因**（写一句就够） |
| 第二句 | 用 \`however\` 转到差别 |
| 第三句 | 说洗衣机和电冰箱 |
| 第四句 | 说空调，\`by contrast\` 把两边放在一起比 |
| 最后一句 | 补上天气，用 \`may\` 表示这只是一种可能 |

> 这一段写了 73 个词，比起彼时的 65 个词多一些 —— **因为这道题最需要讲清的是空调问题**。三段加起来仍然不到 200 个词。

### 第三段 · 评论

\`\`\`
In my view, this is a welcome change.
Keeping cool in summer is no longer a luxury for many families.
However, more air conditioners may also mean heavier electricity use.
Families could therefore choose energy-efficient models,
  and trade-in programs can help them replace old, power-hungry units,
  so that greater comfort does not bring a matching rise in power consumption.
\`\`\`

### 三段合起来 192 词

描述、解释、评论三项任务都写到了。

### 英二的同学拿这张表练

三段都要写短一些，全文 150 词左右，**原因段只留收入一句、一家要几台一句**。

### 写完用这几个问题查一遍

1. **解释差别的原因，写得比共同原因多吗？**
2. **推测的地方，用 \`may\` 这类词表示只是可能了吗？**
3. **「每 100 户平均有多少台」有没有被写成百分比，或者写成「家家都有」？**
4. **用了带中国语境的词，说得出它说的是哪个数字、年份对不对得上吗？**`,
  },
  {
    id: 'c43-comment-two-sides',
    category: 'course_topic',
    title: '4.3 · 评论先想清楚三样：好在哪里对谁好 / 另一面是什么 / 建议针对另一面',
    tag: '第4讲 · 话题写作',
    source: '4.3 话题：消费与生活水平',
    enTemplate:
      '[[Gifts took up 40% of holiday spending, twice as much as any other item, because visiting relatives with gifts is a custom of the festival.]] [[Choosing gifts helps families stay close, but for some families the cost of gifts may become a burden.]] [[People could choose thoughtful rather than expensive gifts, so that the festival focuses on reunion.]]',
    zhMeaning:
      '礼物占了假期支出的 40%，是其他任何一项的两倍，因为带着礼物走亲访友是节日的习俗。挑选礼物有助于家人保持亲近，但对一些家庭来说，礼物的花费可能成为负担。人们可以选择用心而不昂贵的礼物，这样节日就会聚焦于团聚。',
    usageTip:
      '这张图只有占比、没有告诉我们每家花了多少钱 → 说负担的时候只能用 may，而且只说 some families，不说所有家庭。',
    detail: `### 数据（2015 英二）

我国某市居民春节假期花销比例：新年礼物 40%、聚会吃饭 20%、交通 20%、其他 20%

**主要特点**：新年礼物一项占了 40%，是其他每一项的两倍。

### 原因（从「需要」想）

过年走亲访友，很少有人空着手去，一家人往往要去好几家亲戚 → **所以礼物成了春节开支里最大的一项**。

### 评论：先想清楚三样

**① 好在哪里、对谁好**

大家带着礼物上门，亲戚之间常来常往，关系更亲近 —— **这是过年的人情味**。

**② 另一面是什么**

如果礼物越送越贵，**对一些家庭可能成了经济负担**。

> ⚠️ 这张图**只给了占比，没有告诉我们每家花了多少钱** → 说负担的时候只能用 \`may\`，而且**只说一些家庭，不说所有家庭**。

**③ 建议针对另一面来写**

先想清楚谁来做什么：送礼的人可以挑用心的、实用的礼物，不去比谁的礼物更贵 → 这样过年的时候，大家看中的又是一家人团聚，不是礼物的价钱。

### 成段

\`\`\`
Gifts took up 40% of holiday spending, twice as much as any other item,
  because visiting relatives with gifts is a custom of the festival.
Choosing gifts helps families stay close,
  but for some families the cost of gifts may become a burden.
People could choose thoughtful rather than expensive gifts,
  so that the festival focuses on reunion.
\`\`\`

- 这里有**好的一面，也有另一面**
- 第三句的建议，**解决的是负担这一面的问题**
- \`so that\` 写出这条建议对图上那一项有什么作用

### 春节那张图只有占比、没有金额；下面这张图既有占比、也有金额

**可以把两样分开来看** —— 这正是「占比下降 ≠ 钱变少」那张卡讲的方法。

### 评论段的通用三步

1. **好在哪里、对谁好** → \`good news for\` / \`no longer a luxury\`
2. **另一面是什么** → \`may become a burden\`
3. **建议针对另一面来写** → \`could\` + \`so that\``,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.4 话题：城乡发展与乡村振兴
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c44-three-causes',
    category: 'course_topic',
    title: '4.4 · 城乡图的三种原因：人进城 / 路和网通到村里 / 挣钱的办法多了',
    tag: '第4讲 · 话题写作',
    source: '4.4 话题：城乡发展与乡村振兴',
    enTemplate:
      '[[Since the urban population grew by 366 million, while the total grew by only 206 million, much of the urban growth probably came from the countryside.]] [[Millions of young villagers may have moved to cities for factory and construction jobs, and as cities expanded, many nearby villages probably became part of them.]]',
    zhMeaning:
      '由于城镇人口增加了 3.66 亿，而全国总人口只增加了 2.06 亿，城镇增长的大部分很可能来自乡村。数百万年轻村民可能为工厂和建筑工地的工作搬到了城市，而随着城市扩张，许多附近的村庄可能被并入了城市。',
    usageTip:
      '第一句先用 366 和 206 这两个数字说明城镇多出来的人从哪里来；第二句再写可能的原因，用 may 和 probably，因为原因是我们推出来的、图上没有。',
    detail: `### ❌ 开头那句模板句

> \`With the implementation of the rural revitalization strategy, the gap between urban and rural areas has narrowed.\`

**这句话没有说出村里具体什么变了，也没有说谁因此做了什么，所以放在哪一张城乡的图下面都能用。**

它还说「差距缩小了」—— **可是缩小的是什么的差距？** 快递图上的数字是包裹的件数，人口图上的数字是人数，**这两张图都没有给出收入，看不出收入的差距有没有缩小。**

### 每张图先问两件事

1. **图上的数字统计的是什么？**（件数 / 份额 / 人数 / 收入）
2. **村里具体是什么变了，谁因此怎样选择？**

### 三种原因

| 原因 | 英文 | 用在哪类图 |
|---|---|---|
| **人进城** | \`move to cities for work\` | 城镇人口、外出务工、家人在外地的图 |
| **路和网通到了村里** | \`better roads\` / \`internet access\` / \`delivery services reached villages\` | 快递、上网、乡村旅游的图 |
| **挣钱的办法多了** | \`earn money off the farm\` / \`sell produce online\` / \`run homestays\` | 收入的图 |

### 例 1 · 人进城（2014 英二，城镇与乡村人口）

1990 → 2010 年（单位：百万人）：
- 城镇：300 → 458 → 666（**多了 3.66 亿人**）
- 乡村：834 → 807 → 674（**少了 1.6 亿人**）

**再算一步**：把城镇和乡村加起来，全国人口 20 年里只多了 **2.06 亿人**。

> **城镇多出来的人比全国多出来的人还多 —— 这些人是从哪里来的？**
> 乡村这些年出生的人比去世的人多，乡村人口不会自己减少 1.6 亿 → **城镇多出来的人，有很大一部分是从乡村过来的。**

所以要找的原因，**要能说明人为什么从乡村到了城镇**：

- **第一种**：村里的年轻人到城里的工厂、工地打工，到城里上学，很多人后来就留在了城里
- **第二种**：城镇在变大 —— 城市往外扩，周边的村子划进了城镇，那里的人没有搬家，也算进了城镇人口

> ⚠️ 如果只写「城里出生的孩子多了」，**就解释不了乡村人口为什么少了 1.6 亿**。

\`\`\`
Since the urban population grew by 366 million, while the total grew by only 206 million,
  much of the urban growth probably came from the countryside.
Millions of young villagers may have moved to cities for factory and construction jobs,
  and as cities expanded, many nearby villages probably became part of them.
\`\`\`

### 例 2 · 路和网通到村里（某村村民家庭收入构成）

2015 年：种植养殖 58%、外出务工 32%、乡村旅游 4%、网上销售 2%、其他 4%
2024 年：种植养殖 30%、外出务工 34%、乡村旅游 20%、网上销售 10%、其他 6%

**先问数字统计的是什么**：是**每一项收入占全部收入的份额**，不是挣了多少钱。

**主要特点**：种植养殖的份额几乎减了一半；乡村旅游和网上销售的份额都涨到了原来的 5 倍。

- **乡村旅游** → 想「是谁来了村里」：城里人周末开车一两个小时就能到，来吃饭、摘果子、住农家院
- **网上销售** → 想「村里多了什么」：村里通了网，快递也送到了村里，农民拍一段视频就能把水果、腊肉卖到外地

> **这两条原因都是村里的条件变了** —— 路修到了村里，网也通到了村里，村民就多了挣钱的办法。

### ⚠️ 份额下降 ≠ 钱少了

种植养殖的份额从 58% 降到 30%，**能不能写成「村民种地挣的钱少了」？不能。**

份额下降，可能是因为别的收入多了 → 种地在全部收入里占的比例就小了。**这张图只给了份额，没有给每一项收入有多少钱。**

### 说人用哪个词

| 词 | 指的是谁 |
|---|---|
| \`rural residents\` | **村里所有的人** |
| \`farmers\` | 说到**种地、卖农产品**的人 |
| \`migrant workers\` | 到城里打工的人 |

### 说图上的数字统计的是什么

| 说法 | 统计的是 |
|---|---|
| \`the number of parcels\` | 包裹的**件数** |
| \`the share of income\` | 收入的**份额** |
| \`per capita income\` | **人均**收入 |`,
  },
  {
    id: 'c44-gap-which-kind',
    category: 'course_topic',
    title: '4.4 · 「差距缩小了」要说清是哪种差距：倍数变小了，差的钱反而变多了',
    tag: '第4讲 · 话题写作',
    source: '4.4 话题：城乡发展与乡村振兴',
    enTemplate:
      '[[In 2015, urban income was about 2.5 times rural income, and by 2024 the multiple had fallen to about 2.2.]] [[In yuan, however, the gap widened, from 18,000 to 26,000.]] [[Households in villages may have found more ways to earn money, such as working nearby, running homestays or selling produce online.]]',
    zhMeaning:
      '2015 年，城镇收入约为农村收入的 2.5 倍，到 2024 年这一倍数降至约 2.2。然而按金额算，差距反而扩大了，从 18000 元增至 26000 元。村里的家庭可能找到了更多挣钱的办法，比如在附近工作、开农家院或在网上卖农产品。',
    usageTip:
      '第二句用 however 把两个方向相反的变化放在一起 —— 倍数变小了、差的钱却变多了，读者就知道你说的是哪一种差距。',
    detail: `### 数据（某省城镇居民和农村居民的人均可支配收入）

2015 年：城镇 3 万元、农村 1.2 万元
2024 年：城镇 4.8 万元、农村 2.2 万元

**这张图的数字统计的是钱** —— 平均每个人一年可以拿来花、也可以存下来的收入。

**主要特点**：农村居民的收入涨了大约 83%，城镇居民涨了 60%，**农村涨得快**。

### 能不能写「城乡收入差距缩小了」？

**先要说清，差距指的是什么。**

| 算法 | 2015 年 | 2024 年 | 结论 |
|---|---|---|---|
| **按倍数** | 城镇是农村的 **2.5 倍** | 约 **2.2 倍** | 倍数**变小了** |
| **按差多少钱** | 差 **18000 元** | 差 **26000 元** | 差的钱反而**变多了** |

> 只笼统地写一句「差距缩小了」，**读的人不知道你说的是倍数变小还是差的钱变少** → 所以要写清楚是哪一种差距。

### 成段

\`\`\`
In 2015, urban income was about 2.5 times rural income,
  and by 2024 the multiple had fallen to about 2.2.
In yuan, however, the gap widened, from 18,000 to 26,000.
Households in villages may have found more ways to earn money,
  such as working nearby, running homestays or selling produce online.
\`\`\`

### 农村居民的收入为什么涨得快

上一张图里已经想过：**村里挣钱的办法多了** —— 比如在附近打工、开农家院、在网上卖农产品。

### 另一例：某县农村居民上网主要做什么（多选）

看短视频 81%、网上购物 66%、和外地家人视频通话 58%、网上卖农产品 19%、在线问诊 11%

**这是多选题** → 每个数字是受访者里选了这一项的人所占的比例，加起来超过 100%。

⚠️ 看短视频、网上购物，城里人也天天做 → **这张图里能看出农村特点的，是「和外地家人视频通话 58%」和「网上卖农产品只有 19%」**。

- **视频通话 58%** → 想「家里人在哪里」：很多家庭的子女、丈夫或者妻子在城里打工，一年见不了几面，视频通话就成了每天联系的办法 → **这又是「人进城」那一种原因**
- **网上卖农产品 19%** → 想「需要什么条件」：要有足够多的东西可卖、要会拍视频、会写介绍，还要有快递能把货收走

⚠️ **还要看清 19% 是谁的比例** —— 它是**受访的农村居民**里的比例，不是农民里的比例，因为村里的人不都种地。

> 两句英文的主语都是 \`rural respondents\` / \`of them\` —— **这个比例统计的是谁，从头到尾没有换。**

### 练手题

某县外出务工人员的去向：去省外的从 65% 降到 40%，留在本县的从 10% 涨到 28%。

**这张图最适合用哪一种原因来解释？**（去省外的少了 25 个百分点，留在本县的多了 18 个百分点 → 出去打工的人离家近了 → **最适合用「挣钱的办法多了」**：县里有了工厂、农家院和网店，不用走那么远也能挣到钱）`,
  },
  {
    id: 'c44-background-words',
    category: 'course_topic',
    title: '4.4 · 城乡三个背景词：乡村振兴 / 城镇化 / 留守儿童 —— 写在图上真有的那一项后面',
    tag: '第4讲 · 话题写作',
    source: '4.4 话题：城乡发展与乡村振兴',
    enTemplate:
      '[[Only 8% of the visitors were dissatisfied with parking, and 41% with toilets, both of which are problems of facilities.]] [[The county could open temporary parking lots at weekends and build more public toilets, so that visitors are more willing to come back.]] [[This matters to villagers too, because their income depends on returning visitors.]]',
    zhMeaning:
      '只有 8% 的游客对停车不满、41% 对厕所不满，这两项都是设施问题。县城可以在周末开放临时停车场、多建公共厕所，这样游客更愿意再来。这对村民也很重要，因为他们的收入要靠回头客。',
    usageTip:
      '这条建议针对的正是比例最高的两项（停车难 46%、厕所不足 41%）；价格偏高只有 18% 提到，不是现在最需要解决的问题。',
    detail: `### 三个背景词

| 词 | 英文 | 写在哪里 |
|---|---|---|
| **乡村振兴** | \`rural revitalization\` | 写在**村里的快递、乡村旅游、村民收入**这些具体的内容后面 |
| **城镇化** | \`urbanization\` | 写在**人口从乡村到城镇的变化**后面 |
| **留守儿童** | \`left-behind children\` | ⚠️ 这五张图上**都没有年龄和家庭的信息**，看不出有没有留守儿童 → 要写只能用 \`if\` 和 \`may\` 写成一种可能 |

### 例：乡村游游客最不满意的方面（多选，用来练评论段）

停车难 46%、厕所等设施不足 41%、游玩项目雷同 35%、价格偏高 18%

**主要特点**：比例最高的两项（停车难、厕所不足）**都是设施的问题**，价格偏高的比例反而最低。

**① 对谁是问题？**
- 游客玩得不满意，下次可能就不来了
- **受影响的还有开农家院卖土产的村民**，因为他们的收入要靠游客再来

**② 谁可以做什么？**
- 县里、村里可以在周末开放临时停车场，多建公共厕所 —— **这两条建议正好针对比例最高的两项**
- 价格偏高只有 18% 的游客提到 → **不是现在最需要解决的问题**

**③ 能不能写到乡村振兴？**

**能写** —— 因为这张图讲的就是村里的生意：游客愿意再来，农家院和土产就成了村民稳定的收入。**村民有了稳定的收入，就是乡村振兴里具体的一部分。**

### 评论段的通用写法

\`\`\`
Parking and toilets are the two most common complaints, mentioned by 46% and 41% of the visitors.
The county could open temporary parking lots at weekends and build more public toilets,
  so that visitors are more willing to come back.
This matters to villagers too, because their income depends on returning visitors,
  which is one concrete part of rural revitalization.
\`\`\`

### 写完检查三个问题

1. **每个数字统计的是什么？件数、份额、人数、收入，有没有混在一起？**
2. **原因有没有说出村里具体什么变了，谁因此做了什么？**
3. **乡村振兴、城镇化这些词，写在了图上的哪一项后面？**`,
  },
  {
    id: 'c44-full-essay-2022',
    category: 'kaoyan2_chart',
    title: '4.4 · 完整范文：2022 英二「快递业务量」（159 词，三段）',
    tag: '第4讲 · 英二范文',
    source: '4.4 话题：城乡发展与乡村振兴',
    enTemplate:
      '[[Online shopping may explain part of the overall rise, but not why villages grew so much faster.]] [[One likely reason is that delivery services reached many villages that had been poorly served, so rural families could shop online more easily.]] [[Farmers may also have begun selling their produce online, so parcels now leave villages as well.]]',
    zhMeaning:
      '网购可以解释总体增长的一部分，但解释不了为什么农村增长得快这么多。一个可能的原因是，配送服务覆盖到了许多此前服务不足的村庄，因此农村家庭能更方便地网购。农民可能也开始在网上卖农产品，所以现在也有包裹从村里寄出去。',
    usageTip:
      '第一句只写一句全国一起涨的原因（网购），后两句才解释农村为什么涨得更快：一条是快递进村，一条是农产品出村。',
    detail: `### 题目（2022 英二，15 分）

> Write an essay based on the following chart. In your writing, you should 1. **interpret the chart**, and 2. **give your comments**. You should write about 150 words.

**图**：2018–2020 年我国快递业务量变动情况（单位：10 亿件）
- 全国总体：51、64、83
- 农村：12、15、30

英二写三段：描述约 45 词、原因约 55 词、评论约 45 词。

> 题目里的 \`interpret\` 这一项**包括描述和原因两段**，\`comment\` 就是第三段的评论。

### 第一段 · 描述

**图上的数字是包裹的件数** —— 2020 年，农村的快递量从 15 翻到 30，而**农村以外的快递量只多了 4**。

> 农村以外的 4 是我们自己算出来的：2019 年 64 − 15 = 49，2020 年 83 − 30 = 53，53 比 49 多了 4。

\`\`\`
The chart shows the number of parcels delivered in China from 2018 to 2020.
The total rose from 51 billion to 83 billion.
Rural deliveries grew much faster, doubling from 15 billion to 30 billion in 2020,
  while deliveries elsewhere rose by only 4 billion.
\`\`\`

> 这一段的主语一直是包裹 —— \`The number of parcels\` / \`rural deliveries\` / \`deliveries elsewhere\`，**没有一句变成了钱或者人**。

### 第二段 · 原因

**要解释的是**：农村的快递量为什么涨得这么快。

\`\`\`
Online shopping may explain part of the overall rise,
  but not why villages grew so much faster.
One likely reason is that delivery services reached many villages
  that had been poorly served, so rural families could shop online more easily.
Farmers may also have begun selling their produce online,
  so parcels now leave villages as well.
\`\`\`

- 第一句：只写一句全国一起涨的原因（网购）
- 后两句：才解释农村为什么涨得更快 —— **一条是快递进村，一条是农产品出村**

### 第三段 · 评论

\`\`\`
This change is good news for rural residents, who can buy everyday goods more easily,
  and for farmers, who gain a new way to find buyers.
Better delivery services in villages are one concrete part of rural revitalization.
However, more parcels mean more packaging waste,
  so delivery companies could collect used boxes at village delivery points.
\`\`\`

⚠️ **写到农民的时候，很多同学会接着写一句「这缩小了城乡的收入差距」。**

**可是这张图给的是包裹的件数，没有给收入。** 农民多了一个找买家的办法，**最多只能说他们可能多一些收入**。

> 「乡村振兴」写在**村里的快递服务**后面 —— 快递服务是图上真有的内容。

问题和建议都是从「包裹多了」推出来的：包裹多了，包装垃圾就多 → 建议里**谁来做、在哪里做**都写出来了。

### 三段放在一起 159 词

**三段说的都是 2020 年农村的快递量翻了一番。**

### 写完检查三个问题

1. **每个数字统计的是什么？件数、份额、人数、收入，有没有混在一起？**
2. **原因有没有说出村里具体什么变了，谁因此做了什么？**
3. **乡村振兴、城镇化这些词，写在了图上的哪一项后面？**

### 另一道同话题的图画题

2023 英一：河边的两位老人说「咱们村的龙舟赛越来越热闹了」。

**想一想**：划船的是村里的年轻人，桥上站满了看比赛的人 —— 龙舟赛为什么越来越热闹？**这一节的三种原因里，哪一种用得上？**`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.5 话题：教育、劳动与成长
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c45-whose-choice',
    category: 'course_topic',
    title: '4.5 · 教育图先问一句「这是谁的选择」：学生自己 / 学校和课程 / 家庭 / 就业市场和政策',
    tag: '第4讲 · 话题写作',
    source: '4.5 话题：教育、劳动与成长',
    enTemplate:
      '[[In all four years, many students may work part-time simply to earn some money of their own.]] [[The sharp rise in the final year, however, probably has more to do with job hunting.]] [[Seniors have fewer classes, and work experience has become more valuable, so it helps them when they apply for jobs.]]',
    zhMeaning:
      '四个年级里，许多学生可能只是为了挣点自己的零花钱而做兼职。然而，最后一年的急剧上升可能更多与找工作有关。毕业班学生课更少，而工作经验变得更有价值，所以对申请工作有帮助。',
    usageTip:
      '第一句写四个年级都有的原因，写一句就够了；大部分篇幅留给第二句 —— 只有大四才有的条件，才能解释大四多出来的那 16.3 个百分点。',
    detail: `### 考过哪些题

**英语二**：2013 大学生做兼职、2019 本科毕业生去向、2024 劳动实践课收获
**英语一**：2018 选课（图画）、2022 要不要去听别的专业的讲座（图画）

### ❌ 只会写这一句

> 「随着社会的发展，教育越来越重要。」

**这句话放在哪一张和教育有关的图下面都能用，读者看不出你写的是哪一张图，所以它等于什么也没说。**

### 先问一句：这是谁的选择？

教育类的图，图上的数字背后几乎都是**一群人做的选择**，或者**一门课带来的结果**：
- 要不要做兼职
- 毕业以后先工作还是先读书
- 一门课让学生学到了什么

→ 所以想原因、写评论之前先问：**图上的数字是哪些人做决定的结果？**

### 四个方向

| 方向 | 说的是谁 |
|---|---|
| **学生自己** | 学生自己的选择和需要 |
| **学校和课程** | 这门课让学生做什么、怎么做 |
| **家庭** | 家里的情况和期望 |
| **就业市场和政策** | 找工作的条件、国家的规定 |

> 知道了是谁在做选择，再去找一个条件 —— **这个条件要能说明为什么图上这一项多、那一项少。**

### 例 1 · 兼职情况（2013 英二）

大一 67.77%、大二 71.13%、大三 71.93%、大四 **88.24%**

**主要特点**：每个年级做兼职的学生都超过了三分之二，到了大四升到将近九成，**比大三多了 16.3 个百分点**。

**这是谁的选择？** 做不做兼职是学生自己决定的。

❌ 最容易想到的原因是「想挣点钱，减轻家里的负担」—— **可是这个原因大一到大四的学生都有** → 它能说明为什么每个年级做兼职的学生都很多，**却说明不了为什么大四比大三多**。

✅ **那么大四和前三年有什么不一样？**
- 大四的课少了
- 马上要找工作
- **用人单位招人的时候又看重工作经验**

> **这些条件只有大四才有，所以只有它们才能解释大四比大三多出来的那 16.3 个百分点。**

\`\`\`
In all four years, many students may work part-time simply to earn some money of their own.
The sharp rise in the final year, however, probably has more to do with job hunting.
Seniors have fewer classes, and work experience has become more valuable,
  so it helps them when they apply for jobs.
\`\`\`

### 例 2 · 毕业生去向（2019 英二）

就业 68.1% → 60.7%、升学 26.3% → 34.0%、创业 1.3% → 2.6%

**这是毕业生自己的选择** → 这五年里变了的条件可能在**就业市场**：好工作的竞争更激烈了，不少岗位开始要求硕士学历。只有本科文凭找不到想要的工作，有的人就先去读书，晚几年再找工作。

> **这一条原因同时说明了两根柱子的变化** —— 升学为什么涨、就业为什么跌。

\`\`\`
As competition for good jobs grew, a bachelor's degree may no longer have been enough
  for many positions, so more graduates chose to continue their studies.
Since the rise in further study almost matches the fall in employment,
  many of these students may simply have put off entering the job market.
\`\`\`

> 创业从 1.3% 涨到 2.6%，翻了一番，**可是 2.6% 在毕业生里还是很少** → 所以不把它当成主要特点来解释。

### 例 3 · 作业时间（2021 年双减）

2018 年 52% → 2021 年 47% → **2022 年 21%** → 2024 年 13%

**主要特点**：前几年每年只降一两个百分点，**可是从 2021 年到 2022 年，一年就降了 26 个百分点**。

**作业是谁布置的？** 是学校和老师，他们布置多少作业又要看国家和教育部门的规定。

**2021 年国家出台了「双减」政策**，给小学生每天的书面作业时间定了上限。

> 政策是 2021 年出台的，图上降得最多的也正好是 2021 到 2022 年，**时间一致** → 所以在这里写国家背景是在解释图上的这次下降。

❌ 要是说「学生做作业越来越快了」—— 这个原因能解释前几年每年慢慢的降，**却解释不了一年降 26 个百分点**。

⚠️ **这张图统计的只是书面作业**，不能写成「学生的学习负担都没有了」。

### 按用途整理的四组说法

| 组 | 说法 |
|---|---|
| **学生的选择** | \`take part-time jobs\` / \`go on to further study\` / \`enter the job market\` / \`put off looking for work\` |
| **课程和学校** | \`hands-on tasks\` / \`put what they learn into practice\` / \`practical skills\` / \`teamwork\` / \`internship places\` |
| **成长** | \`look after themselves\` / \`become more independent\` / \`be better prepared for work\` |
| **评论** | \`It is worrying that…\` + 对谁是好消息；建议用 \`could\` + \`so that\` 写出这条建议针对图上的哪一项 |

### 练手题

2018 英一大作文《选课进行时》：一个学生坐在电脑前面，屏幕上是选课系统。左边的气泡写着「知识新、重创新、有难度」，右边的气泡写着「给分高、易通过、作业少」。

**先想一想：这是谁的选择？要解释学生为什么会被右边那种课吸引，你从哪个方向去想，为什么选这个方向？**`,
  },
  {
    id: 'c45-two-background-words',
    category: 'course_topic',
    title: '4.5 · 劳动教育 / 双减 —— 背景词只写在数据和它有关的地方，没有关系就不写',
    tag: '第4讲 · 话题写作',
    source: '4.5 话题：教育、劳动与成长',
    enTemplate:
      '[[The strongest demand is for internships, chosen by 71.5% of the respondents, which suggests that graduates value real work experience most.]] [[The university could work with local companies to offer more internship places, so that students can get a taste of working life before they graduate.]] [[Career planning classes, chosen by only 24.6%, are a lower priority.]]',
    zhMeaning:
      '最强烈的需求是实习机会，被 71.5% 的受访者选择，这表明毕业生最看重真实的工作经验。学校可以与本地企业合作，提供更多实习岗位，让学生在毕业前体验工作生活。职业规划课只有 24.6% 的人选择，优先级较低。',
    usageTip:
      '第三句没有说取消这门课，只说它可以排在后面 —— 图上的数据只能说明想要它的人少，所以评价也只写到这一步。',
    detail: `### 两个中国语境词

| 词 | 英文 | 什么时候用 |
|---|---|---|
| **劳动教育** | \`labor education\` | 图上统计的是**劳动课、做家务**这类劳动 |
| **双减** | \`the double reduction policy\` | 图上统计的是**中小学生的作业或者校外培训**，而且**变化发生在 2021 年前后** |

### ⚠️ 一个不能写的背景词

> 第二张图毕业生去向里，创业的比例翻了一番 —— **能不能写「大众创业、万众创新」？**

**不能。** 2.6% 在毕业生里还是很少，把这句背景写上去，**就把很少一部分人的选择说成了很多人都在做的事**。

> **背景词只写在图上的数据和它有关系的地方；没有关系就不写，这一段的内容照样是完整的。**

### 例 1 · 就业帮助需求（多选，用来练评论）

实习机会 71.5%、简历和面试指导 52.3%、招聘会 36.8%、职业规划课 24.6%

**主要特点**：七成多的人想要实习机会，比第二项高出 19.2 个百分点。

**① 评价**：选实习机会的人最多，说明毕业生觉得自己最缺的是**真实的工作**。
> 第一张图里大四学生做兼职，也是为了积累工作经验 —— 两张图说的是同一件事。

**② 谁来做**：学校和本地的企业合作，多提供一些实习岗位。
> **这条建议针对的，就是选的人最多的那一项。**

**③ 选的人最少的那一项要不要取消？**

职业规划课只有 24.6% → **说明想要它的人少，不说明这门课没有用** → 所以学校可以不先做它，**也不必取消它**。

⚠️ 这道题可以多选 → **百分比的分母是所有受访的毕业生，英文要写 \`of the respondents\`**。

\`\`\`
The strongest demand is for internships, chosen by 71.5% of the respondents,
  which suggests that graduates value real work experience most.
The university could work with local companies to offer more internship places,
  so that students can get a taste of working life before they graduate.
Career planning classes, chosen by only 24.6%, are a lower priority.
\`\`\`

> 第三句**没有说取消这门课**，只说它可以排在后面 —— **图上的数据只能说明想要它的人少，所以评价也只写到这一步。**

### 例 2 · 做家务的时间（评论段）

完全不做的 24%、不到一小时的 41%、一到三小时 27%、三小时以上 8%

**主要特点**：将近四分之一的学生完全不做家务；完全不做的和不到一小时的加起来有 65%。

**① 是不是问题、对谁不好？**

**是问题，受影响的是孩子自己** —— 洗衣服、做饭这些照顾自己的本事，要靠平时常做才学得会。

**② 谁能让孩子多做一些家务？**
- **父母**：孩子做不做家务，首先看家里给不给机会 → 每天给孩子一件固定的家务
- **学校**：这张图统计的就是家务劳动 → **所以在这里可以用「劳动教育」这个词**，建议学校把简单的家务放进劳动课

**③ 三小时以上的只有 8% → 不必要求每个孩子都做那么多。建议针对的是完全不做家务的那 24%。**

### 教育话题的完整流程

1. **先问「这是谁的选择」** —— 认清百分比统计的是谁（学生自己报告的收获？毕业生里各种去向的比例？受访者选了哪一项？）
2. **再选方向**：学生自己 / 学校和课程 / 家庭 / 就业市场和政策 —— **选那个能说明图上差别的方向**
3. **对差别问一句**：四个年级都有的原因，写一句就够了；**只有大四才有的条件，才能解释大四多出来的那 16.3 个百分点**
4. **评论先说对谁好、对谁不好，再说为什么值得改，最后说由谁来做什么**，用 \`so that\` 写出这条建议针对图上的哪一项
5. **背景词只写在数据和它有关的地方**`,
  },
  {
    id: 'c45-full-essay-2024',
    category: 'kaoyan2_chart',
    title: '4.5 · 完整范文：2024 英二「劳动实践课收获」（156 词，三段）',
    tag: '第4讲 · 英二范文',
    source: '4.5 话题：教育、劳动与成长',
    enTemplate:
      '[[Most tasks involve growing or making something by hand, so students naturally pick up both the skills and the knowledge behind them.]] [[Cooperation may rank low simply because many of these tasks are done individually.]] [[Teachers could design more group tasks with clear division of work, so that students learn to work with others while doing the job.]]',
    zhMeaning:
      '大多数任务都涉及亲手种植或制作某样东西，所以学生自然而然学到了技能和背后的知识。合作能力排名较低，可能只是因为这些任务中很多是各自独立完成的。老师可以设计更多有明确分工的小组任务，让学生在做事的同时学会与人合作。',
    usageTip:
      '第二段说合作低是因为任务一个人做，第三段就建议多设计几个人一起做的任务 —— 建议里的 group tasks 针对的正是第二段写的原因 done individually。',
    detail: `### 题目（2024 英二）

**图**：某高校劳动实践课学生主要收获调查（多选）
原图从上往下：提升了动手能力 84.8%、学习了相关知识 91.3%、增强了合作能力 32.6%、感觉到心情舒畅 54.4%

四项加起来 **263.1%**，超过 100% → 多选，**百分比的分母是上过这门课的学生**。

**主要特点**：学到知识和提升动手能力的都超过了八成；说合作能力增强了的不到三分之一。

### 第一段 · 描述（52 词）

先把四项从高到低排好，再分成三档：知识和动手能力超过八成、心情舒畅刚过一半、合作能力不到三分之一。

⚠️ **图上的标签是学生自己报告的收获** → 所以句子的主语是学生，动词用 \`say\`，写的是学生说自己有哪些收获。

\`\`\`
The chart presents a survey of the main benefits that students at a university
  gained from a labor practice course.
The vast majority say they acquired relevant knowledge and improved their practical skills,
  at 91.3% and 84.8% respectively.
By contrast, just over half, 54.4%, say they felt more relaxed,
  and only 32.6% say they improved their teamwork skills.
\`\`\`

### 第二段 · 原因（48 词）

**原因要针对最主要的特点**：两项很高，合作很低。

- **两项为什么高** → 要看这门课让学生做什么：种菜、修东西、做饭，**都要亲手做出点东西**，做的过程中就学到了知识和本事
- **合作为什么低** → ⚠️ **不说「学生不爱合作」，而是看这门课的任务怎么安排**：很多任务一个人就能做完，用不着和别人合作

> **这就是这一节练的「选方向」** —— 要解释一门课给学生带来的收获，**先看这门课本身让学生做什么、怎么做**。

\`\`\`
Most tasks involve growing or making something by hand,
  so students naturally pick up both the skills and the knowledge behind them.
Cooperation may rank low simply because many of these tasks are done individually.
\`\`\`

### 第三段 · 评论（56 词）

**要回答三个问题**：这门课好在哪里？哪里值得改？为什么值得改？由谁来做什么？

- **好的一面**：八成以上的学生说自己学到了知识、提升了动手能力 —— 劳动课主要就是要让学生学会动手，这个目的大体做到了
  > ⚠️ 这些百分比是**学生自己说的，不是考出来的成绩** → 所以英文写 \`seems to\`（看起来做到了），不写成「这门课一定成功了」
- **值得改的是合作能力** → **先说为什么值得改**：几乎所有的工作都要和别人一起做
  > **先把这个理由写出来，读者知道了合作为什么重要，才会接受后面的建议**
- **由谁来做**：任务是老师设计的 → 建议给老师，多设计有分工的小组任务，比如几个人一起做一顿饭
- **心情舒畅的比例超过了一半，不算问题** → 评论里不必每一项都去评

\`\`\`
The course seems to have achieved its main goal, since over 80% of the students
  report gaining knowledge and practical skills.
However, teamwork matters in almost every job.
Teachers could design more group tasks with clear division of work,
  so that students learn to work with others while doing the job.
\`\`\`

### 三段分别是 52 / 48 / 56 词，一共 156 词

> 和动笔前定的 45 / 55 / 45 词相比，每一段都有出入 —— **那只是动笔前的预算，整篇在 150 词左右就可以。**

### 对着题目检查四项

1. **描述和解释写在前两段，评论写在第三段** —— 题目要求的两项任务都写到了
2. **检查百分比**：每个百分比写的都是「有多少学生说自己有这项收获」，**没有写成学生的能力打了多少分**
3. **检查第二段和第三段**：第二段解释了合作为什么低，第三段的建议针对的也是合作 —— **两段讲的是同一个问题**
4. **检查背景词**：\`labor education\` 用在这里是合适的，因为这张图统计的就是劳动实践课的收获`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.6 话题：文化传承
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c46-three-questions',
    category: 'course_topic',
    title: '4.6 · 文化图想原因的三个问题：有人提供吗 / 想参与吗 / 能不能参与',
    tag: '第4讲 · 话题写作',
    source: '4.6 话题：文化传承',
    enTemplate:
      '[[Learning a traditional craft often takes years and pays little at first, so few young people may be able to afford it.]] [[If this continues, some crafts may disappear when the older masters retire.]] [[Local governments could give apprentices a living allowance, and online stores could help craftspeople sell their work, so that young people can make a living from a craft.]]',
    zhMeaning:
      '学一门传统手艺往往要好几年，起初挣的钱也很少，所以很少有年轻人负担得起。如果这样下去，一些手艺可能会在老艺人退休后消失。地方政府可以给学徒发放生活补助，网店可以帮手艺人卖作品，这样年轻人就能靠一门手艺谋生。',
    usageTip:
      '这两条建议针对的正是第三个问题（学手艺能不能养活自己）—— 学手艺能养活自己，年轻人才有条件来学。',
    detail: `### 考过哪些题

**大作文**：2017 英二（博物馆数量和参观人数）、2021 英一（孩子学唱戏）、2023 英一（村里的龙舟赛）
**小作文**：古代科学家、青年手艺人、手写家书、古镇老房子、古典小说 —— 写的都是中国的传统文化

### ❌ 开头那句模板句

> 「传统文化是一个民族的灵魂，所以我们应该保护它。」

**这句话本身没有错。** 一段里已经写了图上的具体原因，再用它补充一句也可以。

**问题出在一整段只有这类话** —— 读者不知道你说的是图上哪一项、哪个数字，也不知道该由谁去做什么。

### 三个问题

| 问题 | 说的是什么 |
|---|---|
| **有人提供吗？** | 要有人提供内容 / 有人能教 |
| **想参与吗？** | 这个学生自己想看 / 有人喜欢 |
| **能不能参与？** | 他看得到、有时间看、内容就在身边 |

> **拿这三个问题去比较两项，要找的是：在哪一个问题上两者的答案不一样** —— 这个问题才能说明为什么一个多、一个少。

### 例 1 · 了解传统文化的途径（多选）

短视频 72.4%、学校课程 58.6%、参观博物馆 41.2%、家人讲述 26.5%、阅读书籍 23.8%

**主要特点**：短视频最多，超过 70%；家人讲述和阅读书籍最少，都只有 25% 左右。

**拿三个问题比较「短视频」和「家人讲述」**：

| 问题 | 短视频 | 家人讲述 |
|---|---|---|
| 有人提供吗 | ✅ 有 | ✅ 有 |
| 想参与吗 | ✅ | ✅ |
| **能不能参与** | ✅ **手机一直在学生手里，课间花一分钟就能看一段** | ❌ **大学生大多住在学校、离家远，很少有时间坐下来听家里的老人讲** |

→ **差别出在第三个问题：有没有时间、方不方便。** 阅读书籍也是这样（读书要一整块时间，课间一分钟读不到几页）。

### 例 2 · 非遗传承人的年龄构成

60 岁及以上 57%、40–59 岁 34%、**40 岁以下只有 9%**

**主要特点**：接近 60% 的传承人在 60 岁以上，40 岁以下的还不到 10%。

**拿三个问题问一遍：**
- **第一问 · 有人提供吗？** ✅ 60 岁以上的老师傅占了 57%，能教手艺的人是有的
- **第二问 · 想参与吗？** 也许有不少年轻人喜欢这些手艺，**可是只有喜欢还不能让他们真的去学**
- **第三问 · 能不能参与？** ❌ **学一门手艺往往要好几年，刚开始挣的钱很少，年轻人要养活自己，很难拿出这几年去学**

→ **年轻传承人少的原因要在第三个问题里找。**

\`\`\`
Learning a traditional craft often takes years and pays little at first,
  so few young people may be able to afford it.
If this continues, some crafts may disappear when the older masters retire.
Local governments could give apprentices a living allowance,
  and online stores could help craftspeople sell their work,
  so that young people can make a living from a craft.
\`\`\`

### 例 3 · 春节过法（2015 vs 2025）

在家团聚 68% → 45%、外出旅游 14% → **33%**、其他 18% → 22%

**主要特点**：外出旅游从 14% 涨到 33%，多了 19 个百分点；在家团聚少了 23 个百分点，但仍然是最多的一项。

**先用第三问 · 能不能参与**：这十年里很多家庭的收入提高了，高铁通到了更多地方 → **春节带全家出门旅游比以前容易安排**。

**再用第二问 · 想参与吗**：很多家庭可能是全家一起出去旅游，一家人还是在一起过年，只是从家里换到了旅游的地方。

> ⚠️ **第二条原因只能用 \`may\` 来写**，因为图上没有说明出去旅游的人是不是全家一起去的。

\`\`\`
With higher incomes and high-speed rail, a family trip during a holiday
  has become easy to arrange.
Many families may now travel together, in which case the reunion has not disappeared,
  but simply moved somewhere else.
\`\`\``,
  },
  {
    id: 'c46-two-comment-questions',
    category: 'course_topic',
    title: '4.6 · 文化评论多问两句：多起来的是看的人还是能传下去的人？改变的是形式还是传统本身？',
    tag: '第4讲 · 话题写作',
    source: '4.6 话题：文化传承',
    enTemplate:
      '[[Tourist sites could hold spring festival fairs, so that families away from home can still write couplets and watch dragon dances.]] [[A custom survives only when people practice it, so villages could teach children to row and tell them the stories behind the race.]]',
    zhMeaning:
      '景区可以举办春节庙会，让在外地过年的家庭仍然能写春联、看舞龙。一个习俗只有在人们亲自实践时才能延续，所以村里可以教孩子们划船，并给他们讲龙舟赛背后的故事。',
    usageTip:
      '第一条建议针对的是图上外出旅游的那 33% 的人 —— 他们过年不在家，就把年俗活动办到他们去的地方。',
    detail: `### 评论多问两句

**第一句 · 多起来的是看的人，还是能传下去的人？**

> 超过 70% 的学生通过短视频了解传统文化，这是好事吗？
>
> **好处**是能接触到传统文化的学生多了。**可是一分钟的视频能让人产生兴趣，却很少能教会一个人一门手艺。**

**第二句 · 改变的是过节的形式，还是传统本身？**

> 春节那张图里，在家团聚的比例下降了 —— **这说明过春节的传统在消失吗？不一定。**
>
> **一家人团聚可能还在**，更可能减少的是贴春联、看舞龙这类**要在家乡、在过年那几天做的习俗**。

### 例 1 · 短视频了解传统文化（72.4%）

- **对谁好**：能接触到传统文化的学生多了
- **问题在哪里**：一分钟的视频能让人产生兴趣，**却很少能教会一个人一门手艺**
- **谁做什么**：短视频平台可以利用它随时能看的长处，把感兴趣的学生请到工作坊里，自己动手做

> **这条建议针对的是图上最多的那一项（短视频）** —— 利用它的长处，而不是反对它。

### 例 2 · 春节外出旅游（33%）

**该由谁做什么？** 景区可以在春节期间办年俗活动，让在外地过年的家庭也能写春联、看舞龙。

\`\`\`
Tourist sites could hold spring festival fairs,
  so that families away from home can still write couplets and watch dragon dances.
\`\`\`

> **这条建议针对的是图上外出旅游的那 33% 的人** —— 他们过年不在家，就把年俗活动办到他们去的地方。

### 例 3 · 龙舟赛（2023 英一图画）

图上两条龙舟，**划船的都是年轻人**，桥上站满了看比赛的人。右下角一对老人笑着说「真好啊，咱们村的龙舟赛越来越热闹了」。

**这幅图上没有数据，最主要的特点要从哪里看出来？**

→ 看老人那句话里的「**越来越**」三个字 —— **他说的是变化**：龙舟赛这个老习俗在村里一年比一年热闹。

**那三个问题里，图上画出了哪一个问题的答案？**
- 划船的是年轻人，看比赛的人站满了桥 → **这些画出来的是第二问的答案：有人想参与**，而且年轻人不只是看，自己上了船
- 第一问（有人组织吗）→ 很可能有，**可是图上看不到组织的人** → 所以这一条只能用 \`may\` 来写，而且放在后面

> **图画题也是这样：三个问题里，图上画出了答案的那一个先写。**

\`\`\`
The picture shows that the dragon boat race in the village is becoming livelier,
  and the old couple are delighted to see it.
The race stays alive because young villagers row the boats themselves instead of only watching.
A custom survives only when people practice it,
  so villages could teach children to row and tell them the stories behind the race.
\`\`\`

**写评论时再问第一句**：多起来的是看的人还是自己动手做的人？
→ 这幅图里两种人都有：桥上看的人多，**船上划的是年轻人** —— 年轻人自己划船，这个习俗才能传到下一代。

### ⚠️ 图画题定主题：看人物说的话和人物之间的对比，不看场景

2021 英一：孩子穿着戏服对爸爸说「爸爸，很多同学觉得学唱戏不好玩」。爸爸说「你自己不是喜欢吗？那就够了」。

❌ **这幅图的主题是「保护戏曲」吗？不是。**
孩子穿的戏服只是**场景**，它只告诉你孩子在学什么。

✅ **要评论的是爸爸说的那句话** —— 把孩子的话和爸爸的话放在一起看，主题就出来了：

> **自己喜欢的事，不必因为别人觉得没意思就放弃。**

\`\`\`
The father's answer carries the message.
If you love something, other people's opinions should not make you give it up.
This matters all the more for traditional arts such as Chinese opera,
  which need young learners who stay with them out of love.
\`\`\`

> **第一句写主题，第二句才说到传统艺术** —— 这幅图的主题是坚持自己喜欢的事，所以这个顺序不能颠倒。戏曲在这里作为补充，写一句就够了。`,
  },
  {
    id: 'c46-vocab-and-terms',
    category: 'course_topic',
    title: '4.6 · 文化话题的三个语境词：公共文化设施 / 文化遗产 / 非物质文化遗产 —— 要和图上的内容对应',
    tag: '第4讲 · 话题写作',
    source: '4.6 话题：文化传承',
    enTemplate:
      '[[More public money may have gone into cultural facilities, so new museums have been built.]] [[More importantly, museums seem to have become more attractive.]] [[They now hold livelier exhibitions, and more parents may bring their children at weekends.]] [[This would explain why visits grew faster than the number of museums.]]',
    zhMeaning:
      '更多的公共资金可能投入了文化设施，所以建起了新的博物馆。更重要的是，博物馆似乎变得更有吸引力。它们现在举办更生动的展览，更多家长可能在周末带孩子去。这可以解释为什么参观人次的增长比博物馆数量的增长更快。',
    usageTip:
      'may have gone / seem to have become / may bring / would explain —— 这些词表示这些原因是我们推测的。第一段的数字是从图上读出来的，不需要用这些词。',
    detail: `### 按用途整理的英文表达

| 用途 | 说法 |
|---|---|
| **说文化本身** | \`traditional festivals\` / \`folk customs\` / \`traditional crafts\` / \`Chinese opera\` |
| **说参与** | \`visit museums\` / \`learn a craft\` / \`take part in a dragon boat race\` |
| **只是看、不动手** | 用 \`watch\` |
| **说把文化传下去** | \`pass it on to the next generation\` / \`keep a tradition alive\` |

### 三个中国语境词

| 词 | 英文 | 用在哪类图 |
|---|---|---|
| **公共文化设施** | \`public cultural facilities\` | 图上统计的是**博物馆、图书馆这类场馆的数量** |
| **文化遗产** | \`cultural heritage\` | 泛指**文物、古迹和传统** |
| **非物质文化遗产** | \`intangible cultural heritage\` | 指**要靠人一代一代传下去的东西**，比如手艺、戏曲、节日习俗 |

> 第二张图统计的**传承人**，传的就是非物质文化遗产；端午节划龙舟这个习俗也属于非物质文化遗产。

⚠️ **这三个词要和图上的内容对应。** 图上是短视频的比例、是学唱戏的孩子 → 这三个词就用不上，**不要硬写进去**。

### 完整范文：2017 英二「博物馆」（159 词）

**图**：2013–2015 年我国博物馆的数量和参观人数（两条线）
- 靠下的线 = 博物馆数量（单位：家）：约 4200 → 约 4600
- 靠上的线 = 参观人数（单位：10 万人次）：约 6400 → 约 7800

⚠️ **两条线的单位不同，不能拿一条线的高低去和另一条比**，只能各自比较三年里的变化。
⚠️ 图上没有标出数字，我们按格线读出大概的数值。

**单位换算**：6400 个 10 万人次 = 6.4 亿人次 → \`640 million\`；7800 → \`780 million\`
**人次的意思**是一个人去了两次就算两次，统计的是**去的次数**，不是人的个数 → 英文写 \`visits\`，不写 \`visitors\`。

**再算一步**：博物馆从 4200 到 4600 多了大约 10%；参观从 6400 到 7800 多了 20% 以上。

> **参观人次比博物馆数量涨得快，能推出什么？**
> 平均每个博物馆接待的参观人次变多了，大约从 15 万增加到 17 万。
>
> **这一条是用图上的数据算出来的事实，不是猜测** → 后面第二段的原因、第三段的评论，都要围绕这个事实来写。

**第一段（62 词）**

\`\`\`
The line chart shows the number of museums in China and the number of museum visits
  from 2013 to 2015.
Museums increased slightly, from about 4,200 to about 4,600, a rise of roughly 10%.
Visits grew faster, from about 640 million to about 780 million, a rise of over 20%.
In other words, each museum, on average, received more visits.
\`\`\`

> 最后一句写的，就是刚才推出的事实。

**第二段（56 词）**

要解释的是两个变化：博物馆为什么多了？平均每个博物馆的参观人次为什么也多了？

- **博物馆变多** → 属于**第一问：有人提供** → 可能是政府在文化设施上投了更多的钱，建起了新的博物馆
- **平均每个馆的参观变多** → 属于**第二问：想参与** → 博物馆办了更有意思的展览，对人更有吸引力；周末带孩子去的家长可能也多了

> **第二条原因更重要**，因为它解释的是「参观人次比博物馆数量长得快」—— 这是第一段最后一句写的那个事实。

⚠️ **第三问（能不能参与）？** 图上没有门票价格、交通方面的信息 → **这一条不写，不编图上没有的内容。**

\`\`\`
More public money may have gone into cultural facilities, so new museums have been built.
More importantly, museums seem to have become more attractive.
They now hold livelier exhibitions, and more parents may bring their children at weekends.
This would explain why visits grew faster than the number of museums.
\`\`\`

> \`may have gone\` / \`seem to have become\` / \`may bring\` / \`would explain\` —— **这些词表示这些原因是我们推测的。第一段的数字是从图上读出来的，不需要用这些词。**

**第三段（40 词）**

- **好处**：更多的人能在博物馆里亲眼看到历史文物，不只是在课本里读到
- **可能的问题**：平均每个馆接待的人变多了 → **热门的博物馆到了节假日可能会拥挤** —— 这个问题是从第一段那个事实推出来的，和图上的数据有关，**它还没有发生，所以用 \`may\`**
- **谁做什么**：博物馆可以要求网上预约、晚上也开放，让参观的人不用挤着看

\`\`\`
This trend is encouraging, because more people can see history with their own eyes.
However, popular museums may become crowded on holidays.
Museums could require online booking and open in the evenings,
  so that visitors can enjoy the exhibits in comfort.
\`\`\`

**三段 62 / 56 / 40 词，一共 159 词。**

> **三段之间的关系是**：第二段的原因解释的是第一段算出来的那个事实，第三段的问题和建议又是从这个事实推出来的。

### 回到开头那句话

> 「传统文化是一个民族的灵魂，所以我们应该保护它。」

**这句话里没有图上的任何一项、任何一个数字。**

现在写原因和评论，我们有了具体的问题可以问：
- **写原因**：问三个问题 —— 有人提供吗？想参与吗？能不能参与？**哪个问题图上有证据、又能说明为什么这一项多那一项少，就写哪个。**
- **写评论**：多问两句 —— 多起来的是看的人还是能传下去的人？改变的只是形式还是传统本身？然后照评论段的写法，说清对谁好、该由谁做什么，建议要针对图上的那一项。
- **图画题定主题**：看图上人物说的话和人物之间的对比 —— **画里的场景（比如戏服）不等于主题。**`,
  },

  // ══════════════════════════════════════════════════════════════
  // 第 4 讲 · 4.7 话题：科技与生活
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c47-three-questions',
    category: 'course_topic',
    title: '4.7 · 科技图想原因的三个问题：便利 / 需要 / 代价',
    tag: '第4讲 · 话题写作',
    source: '4.7 话题：科技与生活',
    enTemplate:
      '[[Safety may rank first because these robots watch over older people, and a single failure could lead to a fall or a missed emergency.]] [[Price, by contrast, is something a family can work out before buying, so fewer people put it first.]]',
    zhMeaning:
      '安全排在第一，可能是因为这些机器人看护着老人，而一次失误就可能导致摔倒或错过急救。相比之下，价格是家庭在购买前就能算清楚的，所以较少有人把它排在首位。',
    usageTip:
      '把两种代价放在一起比：安全出了问题，后果事先算不到、也补不回来；价格买之前就知道。所以更多的人把安全排在价格前面。',
    detail: `### 考过哪些题

| 年份 | 图 | 问的是 |
|---|---|---|
| 2020 英二 | 某高校学生手机阅读目的调查 | 人们**拿新技术做什么** |
| 2026 英一 | 养老机器人接受度和首要关注点 | 人们**接不接受、担心什么** |
| 2022 英二 | 快递业务量（农村翻一番） | 一种**新方式用的人多了** |

### ❌ 开头那两句模板句

> 原因段：「技术发展了，手机普及了。」
> 评论段：「我们要合理利用科技，趋利避害。」

**这两句话放在三张图里的任何一张下面都说得通，所以读者看不出你写的是哪一张图。**

「技术发展了、手机普及了」本身没有错，**可它们是这几张图共有的背景，每张图都一样 → 所以写一句就够了。**

> 剩下的篇幅要用来解释**这张图和别的图不一样的地方**，也就是这张图的主要特点。

### 三个问题

| 问题 | 说的是什么 |
|---|---|
| **便利** | 这种新技术让什么事变容易了？**对谁**变容易了？ |
| **需要** | 人们用它来满足自己的什么需要？ |
| **代价** | 用它要付出什么？人们担心它出什么问题？**又有哪些人用不上它？** |

> **要解释一种新方式为什么用的人多了 → 多从「便利」和「需要」去想。**
> **要解释人们为什么担心、哪些人用得少 → 多从「代价」去想。**

### 例 1 · 养老机器人（为什么排在第一的是安全而不是价格）

饼图：完全接受 39.3%、部分接受 32.8%、不接受 27.9%
柱状图：安全 46.3%、价格 24.9%、便利 10.7%

**接近一半的人最关注安全**，选安全的人差不多是选价格的两倍、是选便利的四倍多。

**这要用第三问「代价」来想：**
- 机器人一旦出错，受到伤害的是**身体弱的老人** —— 没扶稳，老人可能摔一跤；没发现老人发病，可能耽误一次急救
- **这些伤害一旦发生，事后花多少钱都补不回来**

**价格也是一种代价**，可是机器人卖多少钱，买之前就知道，家里可以先算一算买不买得起。

> **把两种代价放在一起比**：安全出了问题，后果事先算不到、也补不回来；价格买之前就知道 → **所以更多的人把安全排在价格前面。**

\`\`\`
Safety may rank first because these robots watch over older people,
  and a single failure could lead to a fall or a missed emergency.
Price, by contrast, is something a family can work out before buying,
  so fewer people put it first.
\`\`\`

**评论**：既然最多的人关注安全，那么生产机器人的厂商，**首先要让消费者相信机器人是安全的** → 这条建议针对的就是「46.3% 的人最关注安全」这个数据。

### 例 2 · 手机支付（为什么老人涨得最多却还是最低）

2018 → 2024 年：18–29 岁 82%→96%、30–44 岁 76%→94%、45–59 岁 51%→85%、**60 岁以上 18%→57%**

**主要特点**：每个年龄段都涨了，**60 岁以上的老人涨得最多（涨了 39 个百分点），可是到 2024 年仍然是最低的，还有 43% 的老人不用手机支付**。

**① 每个年龄段都涨的原因 → 第一问「便利」**
这几年收款码几乎到处都有，连菜市场的小摊都能扫码付钱 → **付钱变容易了，所以每个年龄段用的人都多了**，老人买菜也跟着用了起来。

**② 老人为什么还是最低 → 第三问「代价」**
要用手机支付，先得绑银行卡、记住密码、在小屏幕上一步一步地点 —— **这些对很多老人都不容易**；老人还怕上当受骗。

> **这些困难，就是老人用手机支付之前要先跨过的门槛。**

> 第一条原因解释了为什么每个年龄段都涨了，第二条原因解释了为什么老人到现在还是用得最少。

### 例 3 · AI 工具用法（为什么前三种大部分学生接受，最后一种几乎没人接受）

用 AI 查找资料 81.6%、翻译外文 68.2%、修改语言 54.7%、**让 AI 直接生成整篇作业 9.3%**

**前三种用法 → 用第二问「需要」来想**：查资料、翻译外文是很费时间的杂活，学生需要省下这些时间 → AI 帮他们做了这些杂活，**可是读文章、写作业还是学生自己来做**。

**最后一种 → 用第三问「代价」来想**：整篇作业交给 AI 来写，交上去的**就不是自己写的作业了** → 可能违反学校的规定，自己也什么都没学到。

> **两条原因合起来看**：AI 帮学生做杂活，学生愿意接受；**AI 替学生把整篇作业写了，学生就不接受。**

**评论**：
- **是好事**：大部分学生自己就分得清什么是让 AI 帮忙、什么是让 AI 代写 → 作业还是自己写，对他们的学习有好处
- **问题在学校这一边**：要是学校没有写清楚哪些用法允许、哪些不允许，学生就只能自己猜

\`\`\`
This line between help and replacement is a healthy one for students' learning.
Universities could publish clear rules on which uses are allowed,
  so that students do not have to guess.
\`\`\`

### 例 4 · 在线学习时长（2019–2025）

2019 年 1.6 小时 → **2020 年 12.4 小时** → 2021 年降回 5.3 小时 → 之后每年都在 5 小时左右 → 2025 年 5.7 小时

**主要特点有两个**：① 2020 年猛涨 ② 降下来以后也没有回到 2019 年的水平，**一直是 2019 年的三倍多**。

- **2020 年猛涨的原因很确定** —— 那一年校园关闭，所有的课都改到网上上 → **用 \`was mostly because\`**（原因很确定）
- **后来留下的那一部分时间 → 用第二问「需要」** —— 考试前把录下来的课再看一遍、选修本校没有开的课 → **这些需要在恢复线下上课以后还在**

> **原因有多确定，就选多肯定的说法。**

**评论**：在线学习没有取代课堂，而是**课堂的补充** —— 学生已经回到教室上课，每周还在网上学五个小时左右，说明在线学习对他们有用。

### 按用途整理的英文说法

| 用途 | 说法 |
|---|---|
| **说便利** | \`accept QR-code payments\`（接受扫码付款）/ \`at their own pace\`（按自己的节奏） |
| **说需要** | \`meet real needs\`（满足真实的需要）/ \`save time on routine work\`（在杂活上省下时间） |
| **说代价和门槛** | \`a single failure could…\`（一次失误就可能…）/ \`be hard for them\`（对他们来说不容易）/ \`worry about scams\`（担心受骗）/ \`work that is not their own\`（不是自己做的作业） |
| **说评价和建议** | \`a healthy one\`（是健康的）/ \`a supplement rather than a replacement\`（是补充不是替代）；建议用 \`should\` / \`could\` + \`so that\` |

> ⚠️ **这些说法里都有具体的人和事** —— 比如老人、收款码、录下来的课。**换一张图，就要换上那张图里的人和事，不能把这些句子原样搬过去。**`,
  },
  {
    id: 'c47-three-china-terms',
    category: 'course_topic',
    title: '4.7 · 科技三个中国语境词：数字鸿沟 / 适老化 / 数字素养 —— 图上数据说的正是这个问题才用',
    tag: '第4讲 · 话题写作',
    source: '4.7 话题：科技与生活',
    enTemplate:
      '[[In 2024, 96% of people aged 18 to 29 paid by phone, compared with only 57% of those aged 60 and over.]] [[Shops could keep accepting cash, and app developers could build simpler, age-friendly versions, so that the 43% of older residents who do not pay by phone are not left behind.]]',
    zhMeaning:
      '2024 年，18 至 29 岁人群中有 96% 用手机支付，而 60 岁及以上人群中只有 57%。商店可以继续收现金，应用开发者可以开发更简单、适老化的版本，这样那 43% 不用手机支付的老年居民就不会被落下。',
    usageTip:
      '两条建议针对的都是那 43% 还不用手机支付的老人；so that 后面的 older residents 说的就是图上 60 岁及以上那一组。',
    detail: `### 三个中国语境词

| 词 | 英文 | 什么时候用 |
|---|---|---|
| **数字鸿沟** | \`the digital divide\` | 图上**某一群人用新技术明显比别人少**的时候 —— 像手机支付图里的老人 |
| **适老化** | \`age-friendly design\` | 图上显示**老人因为不会操作、看不清字而用不了**的时候 |
| **数字素养** | \`digital literacy\` | 图讲的是**人们怎样使用网上的信息、能不能分辨信息真假**的时候 |

> ⚠️ **图上的数据说的不是这些问题，就不要硬加这几个词。** 加上了，读者会觉得这句话和图没有关系。

### 例：手机支付图里的「数字鸿沟」

2024 年：18–29 岁 96% 用手机支付，**60 岁以上只有 57%** → **这就是数字鸿沟**。

**评论段**：
- **对谁是好事**：对大部分人，付钱更方便了
- **问题出在哪里**：出在那 **43% 还不用手机支付的老人**身上 —— 要是商店只收手机支付，他们买东西就难了
- **谁做什么**：商店继续收现金；手机软件的开发者做适老化的版本（字大、操作简单）

\`\`\`
In 2024, 96% of people aged 18 to 29 paid by phone,
  compared with only 57% of those aged 60 and over.
Shops could keep accepting cash, and app developers could build simpler,
  age-friendly versions,
  so that the 43% of older residents who do not pay by phone are not left behind.
\`\`\`

### 科技话题的完整流程

1. **先确定这张图的主要特点**
2. **「技术发展、手机普及」这样每张图都有的背景，写一句就够了**
3. **再用三个问题去想原因**：
   - **便利** —— 它让什么变容易了？
   - **需要** —— 人们用它满足什么需要？
   - **代价** —— 要付出什么、担心什么、哪些人用不上？
   - **一种新方式用的人多了 → 从便利和需要去想；人们担心什么、哪些人用得少 → 从代价去想**
4. **评论要说清对谁是好事、问题出在哪里；建议要说清谁去做什么，并且针对图上的某个数据**

### 写完检查一遍

> **读者看完你这一段，能不能知道你写的是哪一张图、哪一个数据？**

### 留一个问题

如果一张图说的是「越来越多的老人在手机上挂号看病」，你会先用哪一问去想？

- **用的人多了 → 可以从「便利」去想**：在手机上挂号，老人不用一大早去医院排队
- **如果图上还有很多老人不会用 → 就要从「代价」去想** —— **这正是「适老化」这个词用得上的时候**`,
  },
  {
    id: 'c47-full-essay-2020',
    category: 'kaoyan2_chart',
    title: '4.7 · 完整范文：2020 英二「手机阅读目的」（152 词，三段）',
    tag: '第4讲 · 英二范文',
    source: '4.7 话题：科技与生活',
    enTemplate:
      '[[Learning is by far the most common purpose.]] [[59.5% of the students read mainly to learn.]] [[Passing the time comes a distant second at 21.3%, closely followed by getting information at 17%.]] [[Phones are always at hand, so it is natural that students read on them.]] [[Yet learning probably comes first because study takes up most of a student\'s day.]]',
    zhMeaning:
      '学习是远远最常见的目的。59.5% 的学生阅读主要是为了学习。消磨时间以 21.3% 远远排在第二，紧随其后的是获取信息，占 17%。手机总在手边，所以学生用手机阅读是很自然的。然而学习之所以排在第一，可能是因为学习占据了学生一天中的大部分时间。',
    usageTip:
      'a distant second 说的是第二名和第一名差得很远；closely followed by 说的是后两项的比例挨得很近。第一句写共同的背景只写一句，第二句用 yet 转到差别。',
    detail: `### 题目（2020 英二，15 分）

> Write an essay based on the chart below. In your writing, you should 1. **interpret the chart**, and 2. **give your comments**. You should write about 150 words.

**图**：某高校学生手机阅读目的调查（饼图）
学习知识 59.5%、消磨时间 21.3%、获取信息 17.0%、其他 2.2%

> ⚠️ 2020 年的题目只要求 \`interpret the chart\`（解释这张图）—— **先把图上有什么说清楚，再说为什么会这样，都算在「解释」里面** → 所以我们分三段来写。

英二要求大约 150 词，三段分别写 **45 / 55 / 50** 词左右。

### 动笔前先把标签译成英文

| 中文 | 英文 |
|---|---|
| 学习知识 | \`to learn\` |
| 消磨时间 | \`to pass the time\` |
| 获取信息 | \`to get information\` |

**为什么都译成 \`to\` + 动词原形？** 因为要用同一个句型来写：**学生做主语，后面接 \`read on their phones\`，再接 \`to learn\` 这样的目的** —— 三个标签都能放进这个句型。

### 第一段 · 描述

**主要特点**：将近 60% 的学生用手机阅读是为了学习知识，差不多是消磨时间的三倍；消磨时间和获取信息差不多（21.3% 和 17.0%）。

\`\`\`
The pie chart shows why students at a university read on their phones.
Learning is by far the most common purpose.
59.5% of the students read mainly to learn.
Passing the time comes a distant second at 21.3%,
  closely followed by getting information at 17%.
\`\`\`

- 第二句先写主要特点：学习远远排在第一
- \`a distant second\` 说的是**第二名和第一名差得很远**
- \`closely followed by\` 说的是**后两项的比例挨得很近**

### 第二段 · 原因

\`\`\`
Phones are always at hand, so it is natural that students read on them.
Yet learning probably comes first because study takes up most of a student's day.
Course materials, e-books and exam preparation apps are all on the phone,
  so a bus ride or a wait in the canteen can become a short review session.
\`\`\`

- **第一句写共同的背景（手机随时在手边），只写这一句**
- **第二句用 \`yet\` 转到差别**：学习为什么排在第一 —— 因为学生一天里大部分时间在学习
- **第三句接着写机制**：学习资料都在手机上，所以学生在等车、在食堂排队的零碎时间里也拿手机复习

### 第三段 · 评论

\`\`\`
On the whole, these figures are encouraging.
For most students, the phone is first of all a tool for study.
Universities could build on this by putting more course materials online.
They could also teach students to check whether online information is reliable,
  since 17% of them read mainly to get information.
\`\`\`

- **第一句评价，说清了对谁是好事** —— 对大部分学生
- **21.3% 的学生用手机消磨时间，不必写成坏事** —— 课间用手机放松一下很平常
- **两条建议都说了谁去做什么**：学校把资料放到网上；学校教学生分辨信息
- **第二条建议用 \`since\` 接回了图上 17.0% 的学生是为了获取信息**

> 这就是「数字素养」（\`digital literacy\`）用得上的时候 —— 图讲的是人们怎样使用网上的信息、能不能分辨信息真假。

### 三段加起来 152 词

### 回到开头的问题

遇到科技与生活这一类图，原因段和评论段怎样写，**读者才知道你写的是这一张图、而不是随便哪一张图**？

1. **先确定这张图的主要特点**
2. **「技术发展、手机普及」这样每张图都有的背景，写一句就够了**
3. **再用三个问题去想原因**（便利 / 需要 / 代价）
4. **评论要说清对谁是好事、问题出在哪里；建议要说清谁去做什么，并且针对图上的某个数据**
5. **写完检查一遍：读者看完你这一段，能不能知道你写的是哪一张图、哪一个数据？**`,
  },
  // ══════════════════════════════════════════════════════════════
  // 第 5 讲 · 英语一大作文（5.1 三项任务与词数分配 · 5.2 图画作文 · 5.3 新题实战）
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c51-three-tasks',
    category: 'course_method',
    title: '5.1 · 英一大作文的三项任务：先把题目读成三个问题（describe / interpret / give comments）',
    tag: '第5讲 · 三项任务',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'You should [[describe the picture briefly]], [[interpret its meaning]] and [[give your comments]]. The word briefly [[applies only to the first task]], so you pick out the main figures [[instead of listing every number on the chart]].',
    zhMeaning:
      '你要简要描述图画、解释它的含义并给出评论。briefly 这个词只修饰第一项任务，所以你要挑出主要的数字，而不是把图上的数字一个一个列出来。',
    usageTip:
      '三项任务在题目里有编号、有先后顺序，阅卷老师也按这个顺序在你的作文里找这三项内容 —— 所以初学时先写成三段、一项任务写一段。',
    detail: `### 题目长什么样（2024 英一）

> Write an essay based on the picture and the chart below. In your essay, you should
> 1. **describe the picture and the chart briefly**,
> 2. **interpret the meaning**, and
> 3. **give your comments**.
> Write your answer in **160 to 200 words** on the answer sheet.

### 把三项任务读成三个问题

| 任务 | 题目里的词 | 要回答的问题 |
|---|---|---|
| ① 描述 | \`describe … briefly\` | **图上有什么？其中最主要的信息是什么？** |
| ② 解释 | \`interpret\` | **这些数字说明了什么？为什么会出现这种情况？** |
| ③ 评论 | \`give your comments\` | **你怎么看？应该怎么做？** |

### \`briefly\` 只修饰第一项

> \`briefly\` 这个词**只修饰第一项 describe**，意思是描述要简短 —— **只挑主要的数字来写，不把图上的数字一个一个全写出来。**

它不修饰第二项和第三项，**解释和评论要展开来写。**

### 三年题目说法不同，要求写的内容一样

| 年份 | 第二项的原话 |
|---|---|
| 2024 英一 | \`interpret the meaning\` |
| 2025 英一 | \`interpret the table\` |
| 2026 英一 | \`interpret the charts\` |

> 说法不同，**三年要求写的内容是一样的**：从图上的数据出发，写出这些数据说明了什么、为什么会这样。

### 三项任务有编号、有先后

阅卷老师会**按题目给的顺序**在你的作文里找这三项内容，所以初学的时候：

1. **先写成三段，一项任务写一段，按题目的顺序排。**
2. 写成三段是为了让你**把三项任务都写到** —— 它不是规定每个句子只能完成一项任务。
3. 一段里有一个过渡到下一段的句子、或者顺带提一下图，**都是正常的**。

### 判断一段写得对不对，只看一件事

> **这一段的大部分篇幅，是不是在回答这一段自己的那个问题？**

这就是「段落跑没跑偏」的判断标准 —— 不用逐句挑毛病，看**大部分篇幅**就够了。`,
  },
  {
    id: 'c51-bad-distribution',
    category: 'course_method',
    title: '5.1 · 两篇词数分配出问题的作文：110/40/30 和 50/105/15 各错在哪',
    tag: '第5讲 · 词数分配',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'The first draft [[lists almost every number on the chart]] and uses up 110 words, so the other two paragraphs are left with [[one or two sentences each]]. In the second draft, [[the comments have crept into the second paragraph]] and taken over the space meant for the explanation.',
    zhMeaning:
      '第一篇把图上的数字差不多全写了一遍，用掉了 110 个词，后两段各只剩一两句。第二篇里，评论混进了第二段，占掉了本该用来解释的篇幅。',
    usageTip:
      '这两篇的总词数都在 160–200 之间，问题不在总词数，而在于动笔以前没有先定下每一段回答什么问题、写多少个词。',
    detail: `### 两篇反例

两篇的**总词数都在 160 到 200 之间**，可是都没有写好。

| | 描述段 | 解释段 | 评论段 | 总词数 |
|---|---|---|---|---|
| 第一篇 | **110 词** | 40 词 | 30 词 | 在 160–200 内 |
| 第二篇 | 50 词 | **105 词** | 15 词 | 在 160–200 内 |

### 第一篇的问题：描述吃掉了后两段

- 把图上的数字**差不多全写了一遍**，用掉了 110 个词
- 后两段各只剩**一两句**
- **解释和评论都没有展开来写**

### 第二篇的问题：评论跑进了第二段

- 第三段**只有一句**
- 回头看第二段，**后半段写的已经是评论** —— 这些评论本该放在第三段，却占了第二段的篇幅
- 结果：**解释反而没有讲清楚**

### 共同的病根

> 这两篇的问题**都出在动笔以前**：写之前没有先定下每一段回答什么问题、写多少个词。

所以第 5 讲要做的事就是：**动笔之前先定词数预算，先列三行提纲。**`,
  },
  {
    id: 'c51-word-budget',
    category: 'course_method',
    title: '5.1 · 起底预算 60 / 65 / 50 词，目标定在 180 词（为什么不顶到 200）',
    tag: '第5讲 · 词数分配',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'Aim at [[about 180 words]] rather than nearly 200, because [[it is hard to count words accurately in the exam room]]; aiming at 180 leaves [[a margin of 20 words]] in either direction.',
    zhMeaning:
      '把目标定在 180 词左右，而不是接近 200 词，因为考场上很难把词数算准；定在 180，往上到 200、往下到 160，都还有 20 个词的余地。',
    usageTip:
      '60/65/50 是动笔之前给每一段定的计划词数（起底预算），不是阅卷老师评分的标准；写的时候要按这道题的内容来调整。',
    detail: `### 预算从「每段要说清几样内容」算出来

大作文里的英文句子，**一句大约 15 个词**。

| 段落 | 要说清几样内容 | 句数 | 计划词数 |
|---|---|---|---|
| **描述段** | 一句交代这是什么图 + 一到两句写主要信息和证明它的数字 | 3 句左右 | **约 60 词** |
| **解释段** | 一句说这些数字说明了什么 + 两到三句说为什么 | 4 句左右 | **约 65 词** |
| **评论段** | 一句评价 + 一到两句建议 | 3 句左右 | **约 50 词** |
| 合计 | | | **约 175 词** |

### 为什么把目标定在 180 词

> 三段加起来是 175 个词左右，我们**把目标定在 180 个词**。

**为什么不把目标定在接近 200 个词？**

- 考场上**很难把词数算得准**
- 目标定在 180，往上到 200、往下到 160，**都还有 20 个词的余地**
- 顶到 200 写，一超就出界，而且没有回旋空间

### 这三个数字叫什么

> 这三个数字是**动笔之前给每一段定的计划词数**，我们叫它**起底预算**。

**它不是阅卷老师评分的标准**，写的时候要按这道题的内容来调整 —— 哪一段内容多，就让哪一段多写几个词。`,
  },
  {
    id: 'c51-outline-three-lines',
    category: 'course_method',
    title: '5.1 · 动笔之前列三行提纲：要点 + 要用的数字或理由 + 计划词数',
    tag: '第5讲 · 提纲',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'Before you start writing, [[draw up a three-line outline]], one line for each paragraph, setting out [[the main point]], [[the figures or reasons you will use]] and [[how many words you plan to write]].',
    zhMeaning:
      '动笔之前先列一份三行的提纲，一段写一行，写清这一段的要点、要用的数字或理由、打算写多少个词。',
    usageTip:
      '提纲的真正作用是「提前定下每一段的中心内容」—— 这样写的时候就能看出哪一句不属于这一段（第二篇反例里评论混进第二段，列了提纲就看得出来）。',
    detail: `### 提纲长什么样

一共**三行，一段写一行**，每一行写三样东西：

\`\`\`
① 描述段｜要点：…… ｜数字：…… ｜约 __ 词
② 解释段｜要点：…… ｜理由：…… ｜约 __ 词
③ 评论段｜要点：…… ｜建议：…… ｜约 __ 词
\`\`\`

### 为什么必须列

> 刚才第二篇反例，**把评论写进了第二段** —— 列提纲时先定下每一段的中心内容，写的时候就能看出**哪一句不属于这一段**。

### 2024 英一这道题的提纲（课程原例）

| 段 | 要点 | 要用的数字或理由 | 计划词数 |
|---|---|---|---|
| ① 描述 | 两张图：图画写一句，柱状图写一句 | 406 / 532 / 670，再算增幅 **约 65%** | **70 词**（比 60 多，因为要交代两张图） |
| ② 解释 | 两张图合起来的意思 + 为什么这样做有用 | 想锻炼的人没时间去远处的大公园；家门口走几步就到 | **65 词** |
| ③ 评论 | 评价 + 提醒 + 建议 | 柱状图看不出建好以后有没有人用、维护得怎么样 → 建议维护好 | **55 词** |
| 合计 | | | **190 词**（在 160–200 内） |

### 两条提醒

1. **增幅要自己算出来**：670 ÷ 406 ≈ 1.65，也就是两年里**增加了 65% 左右** —— 这是「用数字证明主旨句」的好例子。
2. **第二段的意思要从图里读出来**：这道题除了图画还有柱状图，图画要表达的意思，柱状图的数字已经说明了（这座城市在多建公园）。**不用去联想图上没有的道理。**`,
  },
  {
    id: 'c51-adjust-budget',
    category: 'course_method',
    title: '5.1 · 词数按内容调整：两张图 → 第一段多写；数字多 → 挑着写；解释两样 → 第二段多写',
    tag: '第5讲 · 词数分配',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'When a question comes with [[two images]], the first paragraph needs more words; when the table [[carries a dozen figures]], the first paragraph must be selective; when the second paragraph has [[two things to explain]], it becomes the longest one.',
    zhMeaning:
      '题目给两张图时，第一段要多写几个词；表上有十几个数字时，第一段必须挑着写；第二段要解释两样内容时，它就成了三段里最长的一段。',
    usageTip:
      '三篇真题的总词数都在 180 词上下，变的只是三段之间的比例 —— 所以起底预算 60/65/50 只是起点，不是硬规定。',
    detail: `### 三篇真题放在一起看

| 年份 | 图 | 第一段 | 第二段 | 第三段 | 总词数 |
|---|---|---|---|---|---|
| 2024 英一 | 图画 + 柱状图 | **70** | 63 | 56 | **189** |
| 2025 英一 | 表格（12 个数字） | **61** | **71** | 53 | **185** |
| 2026 英一 | 饼图 + 柱状图 | **63** | **72** | 47 | **182** |

### 三种调整

**① 两张图 → 第一段多写（2024、2026）**

> 2024 年和 2026 年都有两张图，**第一段都在 60 多到 70 个词** —— 因为第一段要**各写一句主要信息**，交代两张图。

**② 表上数字多 → 第一段挑着写（2025）**

> 2025 年的表上有 **12 个数字**，全写进去 60 个词就用完了，而且这一段只是把数字一个一个念了出来。
> 所以第一段只有 61 个词，**只用了 6 个数字**（中间的年份只留 2017 年，因为空调正是从这一年开始排第一的）。

**③ 要解释两样内容 → 第二段最长（2025、2026）**

- **2025**：第二段要解释**差别** —— 涨得少的一边（洗衣机、冰箱）和涨得多的一边（空调）**都要说**，所以多写一点。
- **2026**：第二段要解释**两样内容** —— 为什么很多人愿意接受养老机器人 + 为什么大家最担心的是安全，**各写一句原因**，前面再加一句要点。
- **2026 的第三段因此要写短**（47 词）—— 前两段加起来已经有 130 多个词了。

### 结论

> 三篇的总词数都在 **180 个词上下**，变的是三段之间的比例。
> **起底预算是起点，不是硬规定** —— 哪一段内容多，就让哪一段多写几个词。`,
  },
  {
    id: 'c51-context-words',
    category: 'course_method',
    title: '5.1 · 三篇范文里的六个衔接表达：puts this scene in a wider context / taken together / far ahead of …',
    tag: '第5讲 · 高分表达',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      '[[The bar chart puts this scene in a wider context.]] [[Taken together, the two images suggest that …]] [[Safety is the top concern, far ahead of price.]] [[By contrast, washing machines rose only from 83.7 to 98.2.]]',
    zhMeaning:
      '柱状图把这一幕放到更大的背景里看。两张图合起来表明……安全是首要关注点，远远领先于价格。相比之下，洗衣机只从 83.7 台涨到 98.2 台。',
    usageTip:
      '这六个表达都在做同一件事：把「图上的一件事」和「更大的背景」连起来 —— 描述段用它们过渡到第二张图，解释段用它们说出要点句。',
    detail: `### 六个表达

| 表达 | 意思 | 用在哪 |
|---|---|---|
| \`puts this scene in a wider context\` | 把这一幕放到更大的背景里看 | **描述段**，从图画过渡到图表 |
| \`taken together\` | 两张图合起来看 | **解释段**第一句的要点句开头 |
| \`the chart suggests that …\` | 图表表明……（这是从图上**推断**出来的，图上并没有直接写） | 要点句 |
| \`far ahead of\` | 远远领先于 | 描述差距很大的两项 |
| \`by contrast\` | 相比之下 | 把两项放在**对比**的位置上 |
| \`removes this obstacle\` | 消除了这个障碍（\`this obstacle\` 指上一句说的困难） | 解释段，句间衔接 |

### 逐个看

**① \`puts this scene in a wider context\`**

> 图画只画了**一个小公园**，柱状图是**一整座城市**的公园数量。
> 这几个词告诉读的人：画里的这一幕是**全城公园变多的一个例子**。

\`\`\`
The bar chart puts this scene in a wider context.
\`\`\`

**② \`taken together\` + \`suggest\`**

\`\`\`
Taken together, the two images suggest that the city is bringing
  places to exercise closer to people's homes.
\`\`\`

- \`Taken together\`：把两张图**合起来**的意思
- \`suggest\`：表示这是**从图上推断出来的**，图上并没有直接写

**③ \`far ahead of\`（写差距）**

选安全的人（46.3%）差不多是选价格（24.9%）的 **1.9 倍** → 写成「安全远远领先」：

\`\`\`
The bar chart shows that safety is the top concern for 46.3% of respondents,
  far ahead of price at 24.9% and convenience at 10.7%.
\`\`\`

**④ \`by contrast\`（一句写完四个数字）**

\`\`\`
By contrast, washing machines rose only from 83.7 to 98.2,
  and refrigerators from 85.5 to 103.4.
\`\`\`

> \`By contrast\` 把洗衣机和冰箱放在**和空调对比**的位置上，**用一个句子写完了这两样东西的四个数字**。

**⑤ \`removes this obstacle\` + \`since\`**

\`\`\`
Many residents want to keep fit, but seldom have time to travel to a distant park.
A small park within walking distance removes this obstacle,
  since a few spare minutes are enough for a walk.
\`\`\`

- \`this obstacle\` 指的就是**上一句说的困难**
- \`since\` 后面说明小公园**怎样解决**这个困难`,
  },
  {
    id: 'c51-word-estimate',
    category: 'course_method',
    title: '5.1 · 考场没时间数词：挑三行算平均，再乘总行数',
    tag: '第5讲 · 考场技巧',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'Count the words in [[the first three lines]], work out [[the average number of words per line]], and [[multiply it by the total number of lines]] to estimate the length of the whole essay.',
    zhMeaning:
      '先统计前三行的词数，算出平均一行几个词，再乘以总行数，就能估出全篇的词数。',
    usageTip:
      '例如前三行分别是 9、11、10 个词，平均一行 10 个词，一共写了 19 行，全篇就是 190 个词左右。',
    detail: `### 方法

1. 在答题纸上**挑三行字**
2. 统计这三行一共有多少词
3. 求出**平均一行几个词**
4. 再乘上**一共写了几行**

### 例子

> 比如前三行分别是 9、11、10 个词 → **平均一行 10 个词**，一共写了 **19 行** → 全篇就是 **190 个词左右**。

### 两点提醒

- **词数只能说明写得够不够长。** 阅卷看的是三样：
  1. 三项任务**写全了没有**
  2. 段落的**条理清不清楚**
  3. 用词和语法**准不准确**
- 估出来的词数超过 200，就当场**删掉重复的句子**（见 5.3「超词数怎么删」）。`,
  },
  {
    id: 'c51-self-check',
    category: 'course_method',
    title: '5.1 · 写完检查三处：任务写全了吗 / 每段在回答自己的问题吗 / 理由和建议回到图上了吗',
    tag: '第5讲 · 自查',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      'Check three things when you finish: [[have all three tasks been covered]], [[does most of each paragraph answer its own question]], and [[do the reasons and suggestions go back to what is on the chart]].',
    zhMeaning:
      '写完以后检查三处：三项任务都写到了吗？每一段的大部分篇幅都在回答这一段自己的问题吗？理由和建议都回到图上的内容了吗？',
    usageTip:
      '这三条对应的是第 0 讲的分档标准：要点写全、每一句写准、句子之间的关系写清楚 —— 从 4 档到 5 档靠的就是这三条。',
    detail: `### 三条检查

| # | 检查什么 | 怎么查 |
|---|---|---|
| ① | **三项任务都写到了吗？** | 每一段你都能说出它完成的是哪一项任务 —— 第一段描述，第二段解释，第三段评论 |
| ② | **每一段的大部分篇幅，都在回答这一段自己的问题吗？** | 看这一段有没有哪一句明显属于另一段 |
| ③ | **理由和建议都回到图上的内容了吗？** | 理由要能从图上读出来；建议要针对图上的某个数据 |

### 和第 0 讲的分档标准对照

> 从第 4 档到第 5 档，标准里**没有一条**要求更长的句子、更多的模板。
> 多出来的要求是：**要点写全**、**每一句写准**、**句子和句子之间的关系写清楚**。

这三条检查，就是对着这三样来的。

### 一句话

> 拿到一道新题，**先花一两分钟列出这三行提纲，再动笔写。**`,
  },
  {
    id: 'c51-full-essay-2024',
    category: 'kaoyan1_essay',
    title: '5.1 · 完整范文：2024 英一「家门口的小公园」（图画 + 柱状图，约 189 词）',
    tag: '第5讲 · 英一范文',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      '[[The bar chart puts this scene in a wider context.]] [[Taken together, the two images suggest that the city is bringing places to exercise closer to people\'s homes.]] [[A small park within walking distance removes this obstacle.]] [[The city should maintain the paths and equipment so that every new park stays as lively as the one in the picture.]]',
    zhMeaning:
      '柱状图把这一幕放到更大的背景里看。两张图合起来表明，这座城市正在把锻炼的地方建到人们家门口。步行可达的小公园消除了这个障碍。市政府应该维护步道和健身器材，让每一座新公园都像画里的那一座一样热闹。',
    usageTip:
      '第三段第二句写的是柱状图，可它放在第三段是为了引出下面的建议 —— 它主要回答的是第三项「你怎么看」，所以不算跑段。',
    detail: `### 题目（2024 英一，20 分）

> Write an essay based on **the picture and the chart** below. In your essay, you should 1. describe the picture and the chart briefly, 2. interpret the meaning, and 3. give your comments. Write your answer in **160 to 200 words**.

**图画**：小公园挂着一条横幅「市民健身区」，几个人在公园里跑步、散步；图画前面一个男孩说「家门口新建的小公园真不错」。
**柱状图**：某市近三年的公园数量（座）—— 2020 年 406、2021 年 532、2022 年 670。

### 提纲（三行）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① | 图画一句，柱状图一句 | 406 / 532 / 670 + 增幅约 65% | 70 词 |
| ② | 两张图合起来的意思 + 为什么有用 | 想锻炼的人没时间去远处；家门口走几步就到 | 65 词 |
| ③ | 评价 + 提醒 + 建议 | 柱状图看不出有没有人用、维护得怎么样 → 建议维护好 | 55 词 |

### 全文

**第一段 · 描述（70 词）**

\`\`\`
In the picture, a banner reading "Public Fitness Area" hangs in a small park,
  where several people are jogging or strolling.
A boy in front of it says, "The new park near my home is really nice."
The bar chart puts this scene in a wider context.
The number of parks in a certain city rose from 406 in 2020 to 532 in 2021
  and 670 in 2022, an increase of about 65% in two years.
\`\`\`

**第二段 · 解释（63 词）**

\`\`\`
Taken together, the two images suggest that the city is bringing
  places to exercise closer to people's homes.
Many residents want to keep fit, but seldom have time to travel to a distant park.
A small park within walking distance removes this obstacle,
  since a few spare minutes are enough for a walk.
In this way, exercise can become a part of daily life.
\`\`\`

**第三段 · 评论（56 词）**

\`\`\`
In my view, this is a welcome change, as it makes keeping fit easier for busy people.
However, the chart shows how many parks there are,
  not how well they are maintained or used.
The city should maintain the paths and equipment
  so that every new park stays as lively as the one in the picture.
\`\`\`

**合计 189 词**（70 + 63 + 56），在 160–200 之间。

### 四处值得学的地方

**① 写 \`people\`，不写 \`residents\`**

> 图上看不出这些人是不是这座城市的居民，所以第一段写 \`people\`；第二段说「很多居民想锻炼」时才用 \`residents\`。

**② 男孩的话照原样引用**

> 里面有「家门口」「新建的」这两个意思，**后面两段都要用到**。

**③ \`since\` 说明「怎样解决困难」**

> \`A small park within walking distance removes this obstacle, since a few spare minutes are enough for a walk.\`
> —— 有几分钟空闲，就够散一次步。

**④ 第三段第二句写的是柱状图，却不算跑段**

> \`However, the chart shows how many parks there are, not how well they are maintained or used.\`
> 这一句说的是柱状图，**可它放在第三段是为了引出下面的建议**，所以它主要回答的是第三项「你怎么看」。

**⑤ 建议说清了「谁来做、做什么」，并且回到图画**

> 市政府维护步道和健身器材；\`so that\` 后面又回到了**图画里那个热闹的小公园**。`,
  },
  {
    id: 'c51-full-essay-2025',
    category: 'kaoyan1_essay',
    title: '5.1 · 完整范文：2025 英一「每百户耐用消费品」（表格，约 185 词）',
    tag: '第5讲 · 英一范文',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      '[[The table suggests that Chinese families are moving from basic needs toward greater comfort.]] [[By 2014, washing machines and refrigerators already numbered more than 80 per 100 households, and a family seldom needs more than one of each, so these numbers had little room to grow.]] [[A home, however, may need an air conditioner in every bedroom.]] [[Families should choose energy-saving models, so that greater comfort does not come at the cost of the environment.]]',
    zhMeaning:
      '这张表表明，中国家庭正在从基本需要走向更舒适的生活。到 2014 年，每百户已有 80 多台洗衣机和电冰箱，而一个家庭很少需要两台，所以这些数字的增长空间很小。可是，一户人家可能每个卧室都需要一台空调。家庭应该选择节能型号，让更高的舒适度不以环境为代价。',
    usageTip:
      '12 个数字只用了 6 个：空调写起点、终点和「从 2017 年起排第一」，洗衣机和冰箱合在一句里写起点和终点。',
    detail: `### 题目（2025 英一，20 分）

> Write an essay based on **the table** below. In your essay, you should 1. describe the table briefly, 2. **interpret the table**, and 3. give your comments. Write your answer in **160 to 200 words**.

**表**：近年来全国居民平均每百户年末主要耐用消费品（单位：台）
四个年份 2014 / 2017 / 2020 / 2023；三样东西：空调、洗衣机、电冰箱 —— **一共 12 个数字**。

| | 2014 | 2023 |
|---|---|---|
| 空调 | 75.2 | **145.9**（差不多翻了一番） |
| 洗衣机 | 83.7 | 98.2 |
| 电冰箱 | 85.5 | 103.4 |

> 中间两个年份（2017、2020）课程没有用数字，只用了「**从 2017 年起空调排第一**」这一个信息。

### ⚠️ 读表时最容易错的一点

> 这些数字是**每 100 户平均有几台**，不是「百分之几的家庭有这种家电」，也不是「花了多少钱」。
> 所以写 \`more than 80 per 100 households\`，**不能写成「80% 的家庭有洗衣机」**。

### 提纲（三行）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① | 空调涨得最快 | 空调 75.2→145.9；洗衣机、冰箱只写起止 | 60 词 |
| ② | 解释差别（两边都要说） | 洗衣机冰箱一家一台就够；空调可以每间房一台 + 收入高、夏天更热 | **70 词** |
| ③ | 评价 + 提醒 + 建议 | 空调多了用电也多 → 选节能空调 | 50 词 |

### 全文

**第一段 · 描述（61 词）**

\`\`\`
The table shows the average number of major durable consumer goods
  per 100 households at year-end in China from 2014 to 2023.
Air conditioners rose the fastest, from 75.2 to 145.9 units, nearly doubling,
  and have ranked first since 2017.
By contrast, washing machines rose only from 83.7 to 98.2,
  and refrigerators from 85.5 to 103.4.
\`\`\`

**第二段 · 解释（71 词）**

\`\`\`
The table suggests that Chinese families are moving
  from basic needs toward greater comfort.
By 2014, washing machines and refrigerators already numbered more than 80
  per 100 households, and a family seldom needs more than one of each,
  so these numbers had little room to grow.
A home, however, may need an air conditioner in every bedroom,
  and rising incomes and hotter summers may have led many families to add more.
\`\`\`

**第三段 · 评论（53 词）**

\`\`\`
In my view, this is a welcome sign of rising living standards,
  since keeping cool in summer is no longer a luxury.
However, more air conditioners also mean more electricity use.
Families should choose energy-saving models and use them sensibly,
  so that greater comfort does not come at the cost of the environment.
\`\`\`

**合计 185 词**（61 + 71 + 53），在 160–200 之间。

### 四处值得学的地方

**① 第一句把「每百户」「年末」都译出来了**

> \`per 100 households at year-end\` —— 表统里的「每百户」和「年末」，这一句都翻译出来了。

**② \`by contrast\` 一句写完四个数字**

> 洗衣机和冰箱放在和空调**对比**的位置上，一个句子写了这两样东西的四个数字。

**③ \`however\` 转折 + \`may\` 表推测**

> \`however\` 表示转折，**从洗衣机和冰箱转到空调**；\`may\` 表示推测，**因为表上没有写原因**。

**④ 评价可以说「另一面」**

> \`However, more air conditioners also mean more electricity use.\`
> 这一点是**从表上空调的数字直接想到的** —— 空调从 75.2 涨到 145.9，用电当然也会多。

### 和 2024 年那一篇比

> 这一篇的**第一段短了，第二段长了**。
> 原因是：**表上的数字多，第一段要挑着写；差别的两边都要解释，第二段就多写一点。**`,
  },
  {
    id: 'c51-full-essay-2026',
    category: 'kaoyan1_essay',
    title: '5.1 · 完整范文：2026 英一「养老机器人接受度与首要关注点」（饼图 + 柱状图，约 182 词）',
    tag: '第5讲 · 英一范文',
    source: '5.1 三项任务与词数分配',
    enTemplate:
      '[[Safety is the top concern for 46.3% of respondents, far ahead of price at 24.9%.]] [[Taken together, the charts suggest that many people are willing to accept robot care, but safety is what they worry about most.]] [[Older people are physically fragile, however, so a single mistake could cause serious harm.]] [[Robots should support family care rather than replace it, since older people also need company.]]',
    zhMeaning:
      '46.3% 的受访者把安全当作首要关注点，远远领先于价格的 24.9%。两张图合起来表明，很多人愿意接受机器人照护，可是安全是他们最担心的。老人身体弱，然而机器人出一次错就可能造成严重伤害。机器人应该支持家人的照护而不是取代它，因为老人也需要陪伴。',
    usageTip:
      '完全接受 39.3% 不到一半，所以不能写成「大多数人完全接受」；要写「完全接受 + 部分接受 = 72.1%，超过七成」。',
    detail: `### 题目（2026 英一，20 分）

> Write an essay based on **the charts** below. In your essay, you should 1. describe the charts briefly, 2. **interpret the charts**, and 3. give your comments. Write your answer in **160 to 200 words**.

**两张图的总标题**：一项关于养老机器人的消费者接受度和首要关注点调查。

**饼图（接受度）**：完全接受 39.3%、部分接受 32.8%、不接受 27.9%
**柱状图（首要关注点）**：安全 46.3%、价格 24.9%、便利 10.7%

### ⚠️ 写数字时的两个坑

**① 不能把 39.3% 说成「大多数」**

> 完全接受 + 部分接受 = **72.1%，超过七成**；可是**完全接受的 39.3% 不到一半**。
> 所以不能写成「大多数人完全接受」。

**② 比例要说清是谁里的比例**

> 三个数字都是**受访者里**的比例，所以写 \`of respondents\`，意思是「在受访者当中」。

### 提纲（三行）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① | 一句交代是什么调查，饼图一句，柱状图一句 | 72.1% / 46.3% vs 24.9%（1.9 倍） | 65 词 |
| ② | **两样内容各写一句原因** + 前面加一句要点 | 独居老人多了；老人身体弱，一次出错后果重 | **70 词** |
| ③ | 安全第一 + 机器人代替不了家人 | 厂家严格测试、行业定安全标准 | **45 词**（前两段已 130 多词） |

### 全文

**第一段 · 描述（63 词）**

\`\`\`
A survey looks at how far consumers accept elderly care robots
  and what concerns them most.
According to the pie chart, 39.3% of respondents fully accept such robots
  and another 32.8% accept them partly, while 27.9% do not accept them.
The bar chart shows that safety is the top concern for 46.3% of respondents,
  far ahead of price at 24.9% and convenience at 10.7%.
\`\`\`

**第二段 · 解释（72 词）**

\`\`\`
Taken together, the charts suggest that many people are willing to accept robot care,
  but safety is what they worry about most.
As more older people live alone, a robot that can remind them to take medicine
  or call for help may seem a practical helper.
Older people are physically fragile, however, so a single mistake could cause serious harm,
  which may explain why safety is named far more often than price.
\`\`\`

**第三段 · 评论（47 词）**

\`\`\`
In my view, if such robots are to be widely accepted, safety must come first.
Manufacturers should test them strictly,
  and clear safety standards should be set for the industry.
Even so, robots should support family care rather than replace it,
  since older people also need company.
\`\`\`

**合计 182 词**（63 + 72 + 47），在 160–200 之间。

### 四处值得学的地方

**① 第一句把中文总标题译了出来**

> 「接受度」→ \`how far consumers accept\`；「首要关注点」→ \`what concerns them most\`。

**② \`far ahead of\` 写的是算出来的差距**

> 选安全的人（46.3%）差不多是选价格（24.9%）的 **1.9 倍** → 「安全远远领先」。

**③ 要点句把「要解释的两样内容」都说了**

> \`many people are willing to accept robot care, but safety is what they worry about most\`
> —— 很多人愿意接受 + 最担心的是安全。**后面两句各解释一样。**

**④ 建议有两条，最后一句是提醒**

> 厂家严格测试；行业定出清楚的安全标准。
> \`Even so, robots should support family care rather than replace it\` —— 机器人是**帮着**家人照顾老人，**不能代替**家人，因为老人也需要有人陪伴。

### 三篇的词数对比

| 年份 | 第一段 | 第二段 | 第三段 | 总词数 |
|---|---|---|---|---|
| 2024 | 70 | 63 | 56 | 189 |
| 2025 | **61** | **71** | 53 | 185 |
| 2026 | 63 | **72** | **47** | 182 |

> 2026 年的第二段要解释两样内容，所以写得长；**第三段就写得短一点**。`,
  },
  {
    id: 'c52-cartoon-task-words',
    category: 'course_method',
    title: '5.2 · 图画作文的题目长什么样：describe the picture briefly / explain its intended meaning',
    tag: '第5讲 · 图画作文',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      'In your essay, you should [[describe the picture briefly]], [[explain its intended meaning]] and [[give your comments]]. Other years ask you to [[interpret the meaning]] or [[interpret the implied meaning]], which means the same thing.',
    zhMeaning:
      '在作文里，你要简要描述图画、说明它想表达的意思并给出评论。别的年份要求你 interpret the meaning 或 interpret the implied meaning，意思是一样的。',
    usageTip:
      '漫画上没有数字，画上有的是人、人在做的事、气泡里的一两句话，有时候下面还有一个标题 —— 三项任务和图表作文差不多：描述、解释、评论。',
    detail: `### 考过哪些题

| 年份 | 图 |
|---|---|
| 2018 – 2023 英一 | **连续 6 年都是一幅漫画** |
| 2024 英一 | 一幅漫画 + 一张柱状图 |

### 题目里的三项任务（2022 英一）

> 1. **describe the picture briefly** —— 简要地描述这幅画
> 2. **explain its intended meaning** —— 说出画家想让读的人读出来的意思，也就是这幅画的**寓意**
> 3. **give your comments** —— 给出评论

### 第二项的三种说法

| 年份 | 原话 |
|---|---|
| 2022 | \`explain its intended meaning\` |
| 其他年份 | \`interpret the meaning\` |
| 其他年份 | \`interpret the implied meaning\` |

> 要我们写的都是**画家没有直接画出来、藏在画面背后的意思**。

### 拿到一幅画，要回答两个问题

1. **图上没有数字，第一段写什么？写到多细？**
2. **寓意画上没有写出来，它从哪里来？** 怎样让读的人相信这句寓意是**从这幅画里读出来的**，而不是提前背好、放到哪幅画上都能用的句子？

### 这一节用六幅画来练

2018《选课进行时》· 2019《途中》· 2020《习惯》· 2021（唱戏）· 2022（公告栏）· 2023（龙舟赛）

> 每一幅都先停下来，**你自己说一说画了什么、想说什么**，再看怎么写。`,
  },
  {
    id: 'c52-desc-order',
    category: 'course_method',
    title: '5.2 · 第一段按看画的顺序写：场景和人物在做什么 → 他们说的话 → 标题',
    tag: '第5讲 · 描述段',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      'In the picture, [[two students are standing in front of a bulletin board]], reading a notice about a campus lecture. One of them says, "[[It has nothing to do with our major, so there\'s no point in going.]]"',
    zhMeaning:
      '画里，两个学生正站在公告栏前，看一张关于校园讲座的通知。其中一个说：「这和我们的专业没关系，去了也没用。」',
    usageTip:
      '第一段要做到的是：一个没看过这幅画的阅卷老师读完第一段，脑子里能大致想出这幅画的样子。画上画的是某一个时刻，所以用现在进行时 are standing，不用过去式。',
    detail: `### 第一段要达到什么效果

> 一个**没看过这幅画**的阅卷老师读完第一段，**脑子里能大致想出这幅画的样子**。

### 描述的顺序 = 看画的顺序

1. **场景和人物在做什么**
2. **他们说的话**（气泡里的话）
3. **标题**（有标题就写）

### 为什么用现在进行时

> 画上画的是**某一个时刻**，画上的人这时**正站着、正看着通知**，所以用现在进行时 \`are standing\`、\`are reading\`，**不用过去式**。

### 例：2022 年公告栏（第一段，48 词）

\`\`\`
In the picture, two students are standing in front of a bulletin board,
  reading a notice about a campus lecture.
One of them says, "It has nothing to do with our major, so there's no point in going."
The other replies, "Attending it will certainly do us good."
\`\`\`

- \`bulletin board\` 公告栏，\`campus lecture\` 校园讲座
- 原话里**没有「所以」**，我们加上 \`so\` —— 读的人就能看出「和专业没关系」是他不去听的理由

### 什么可以不写

> 两位同学的**头发、裙子**我们没写 —— **它们和这幅画要说的意思没有关系**。

题目里的 \`briefly\`（简要）要求的就是这一点：**只写读的人需要知道的内容，不写画上的每一个细节。**`,
  },
  {
    id: 'c52-no-invention',
    category: 'course_method',
    title: '5.2 · 描述段的禁区：不替画里的人编心思，不写对人物的评价',
    tag: '第5讲 · 描述段',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      'Every detail in the first paragraph must be [[either drawn in the picture, written on it, or directly provable from it]]. Do not [[make up what the people are thinking]], and leave [[judgements about them]] to the second paragraph.',
    zhMeaning:
      '第一段写进去的每一样东西，要么是画在画上、写在画上的，要么是画上的东西能直接证明的。不要替画里的人编心思；对人物的评价留到第二段写寓意的时候再说。',
    usageTip:
      '检查方法：对每一样写进去的东西问一句「画上有没有东西能直接证明它？」',
    detail: `### 两条禁令

**① 不替画里的人编心思**

**② 不写对人物的评价**

### 反例：2019《途中》的一句描述

很多同学会这样写：

\`\`\`
After climbing for hours, he feels he will never reach the top
  and gives up his dream.
\`\`\`

这一句里，**画上找不到**的有三处：

| 写进去的 | 画上有没有 |
|---|---|
| \`for hours\`（爬了几个小时） | ❌ 画上看不出他们爬了多久 |
| \`he feels he will never reach the top\`（觉得永远到不了山顶） | ❌ 这是写的人**替他编的心思**，画上的人没有这样说 |
| \`his dream\`（梦想） | ❌ 画上没有画出来，坐着的人也没有提到 |

### 反例：要不要写「左边的同学目光短浅」

> \`short-sighted\`（目光短浅）**不要写**。
> 目光短浅是**你对他的评价**，画上没有画出来，画家也没有直接说出来。
> **对人物的评价留到第二段写寓意的时候再说。**

### 标题怎么译：2019《途中》

| 译法 | 对不对 |
|---|---|
| \`On the Way\` | ✅ 标题「途中」只说明他们在路上，**路还没走完** |
| \`Halfway\` | ❌ 画上看不出他们是不是**正好走到一半** |

### 一句话检查法

> 检查第一段，就对每一样写进去的东西问一句：
> **画上有没有东西能直接证明它？**`,
  },
  {
    id: 'c52-translate-meaning',
    category: 'course_method',
    title: '5.2 · 画上的中文按意思译准，不一个字一个字地换（八个真题译法）',
    tag: '第5讲 · 高分表达',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[It has nothing to do with our major, so there\'s no point in going.]] [[Attending it will certainly do us good.]] [[I only feel at ease when I finish things early.]] [[I won\'t start until the last minute.]] [[Don\'t you like it yourself? Then that\'s enough.]]',
    zhMeaning:
      '这和我们的专业没关系，去了也没用。去听肯定对我们有好处。只有早点做完我才放心。不到最后我不动手。你自己不是喜欢吗？那就够了。',
    usageTip:
      '画上的字要按意思译成准确的英文，而不是一个字一个字地换成英文；语气也要对上 —— 「肯定」译成 certainly，「别呀」译成 don\'t stop now。',
    detail: `### 八个真题译法

| 画上的中文 | 英文 | 出处 |
|---|---|---|
| 不是我们专业的 | \`has nothing to do with our major\` | 2022 |
| 听了也没用 | \`there's no point in going\` | 2022 |
| 肯定有好处 | \`will certainly do us good\` | 2022 |
| 别呀（休息一下再接着爬） | \`Don't stop now. Take a rest and then keep climbing.\` | 2019 |
| 尽早完成才放心 | \`I only feel at ease when I finish things early.\` | 2020 |
| 不到最后不动手 | \`I won't start until the last minute.\` | 2020 |
| 很多同学觉得学唱戏不好玩 | \`many of my classmates think learning opera is no fun\` | 2021 |
| 你自己不是喜欢吗？那就足够了 | \`Don't you like it yourself? Then that's enough.\` | 2021 |

### 译的时候要注意三件事

**① 按意思译，不逐字换**

> 「不是我们专业的」意思是**这个讲座和我们的专业没有关系** → \`has nothing to do with our major\`
> 「听了也没用」意思是**去听这个讲座没有意义** → \`there's no point in going\`

**② 语气要对上**

- 「肯定」→ \`certainly\` —— 表示说话的人很确定，和原话的语气一样
- 「别呀」是**劝他别停下** → \`Don't stop now\`
- 「你自己不是喜欢吗？」是**反问句**，意思是你自己是喜欢的 → 英文也用反问句 \`Don't you like it yourself?\`

**③ 图上不是「人说的话」就不要写 \`says\`**

> 2018《选课进行时》里两个圈里是**两组词**，不是哪个人说的话，
> 所以我们不写 \`says\`，而写**这两个圈列出了两类课**（\`list two kinds of courses\`）。

### 另一处：2023 龙舟赛里的「咱们村的」

> \`our village's\` —— 这几个词说明**说话的是村里的老人**，后面找寓意要用到，所以要译出来。

### 2018《选课进行时》：六个词都译成名词短语

\`\`\`
One offers new knowledge, a focus on innovation and a real challenge,
while the other promises high grades, an easy pass and little homework.
\`\`\`

- 左边三个放在 \`while\` **前面**，右边三个放在 \`while\` **后面**
- \`while\` 表示前后两部分是**对比**`,
  },
  {
    id: 'c52-clue-four-steps',
    category: 'course_method',
    title: '5.2 · 寓意从哪来：找线索 → 往上走一层 → 写成一句寓意 → 放回画上检查',
    tag: '第5讲 · 寓意',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      'The picture suggests that [[we should not judge the value of knowledge only by whether it is related to our major]]. [[The word only cannot be dropped]]: the painter does not say that the major is unimportant, but that it is not the only standard.',
    zhMeaning:
      '这幅画表明，我们不应该只按「和我们的专业有没有关系」来判断知识的价值。only 这个词不能丢：画家没有说专业不重要，他说的是不能只按专业来判断。',
    usageTip:
      '寓意句的开头固定用 The picture suggests that …（这幅画暗示）。写完要放回画上检查：画上的人说的话，能不能用这句寓意来解释？',
    detail: `### 四步

> 画家没有把他想说的道理直接写在画上，**他在画上留了线索** —— 也就是一些能让读的人推出这个道理的地方。

| 步骤 | 做什么 |
|---|---|
| **① 找线索** | 画上哪一处能推出这个道理？ |
| **② 往上走一层** | 从画上的这两个人，说到**一类人、一类事**，再说到**一个道理** |
| **③ 写成一句寓意** | \`The picture suggests that …\` |
| **④ 放回画上检查** | 画上的**人**、**画**、**标题**能不能用它解释？ |

### ② 为什么要「往上走一层」

> 如果寓意只写「这两个同学应该去听讲座」，说的还只是**画上的这两个人**，算不上寓意。

以 2022 年公告栏为例，三层是这样的：

| 层 | 内容 |
|---|---|
| 画上的事 | 这两个同学对一场讲座态度相反 |
| 往上第一层 | **很多大学生**决定学什么，只看它和自己的专业有没有关系 |
| 往上第二层（道理） | **知识的价值不能只按和专业有没有关系来判断** |

### ③ 写成一句寓意

\`\`\`
The picture suggests that we should not judge the value of knowledge
  only by whether it is related to our major.
\`\`\`

- \`The picture suggests that\` 意思是「这幅画暗示」，这是**寓意句常用的开头**
- ⚠️ \`only\` 这个词**不能丢**：
  - 画家没有说专业不重要，他说的是**不能只按专业来判断**
  - 去掉 \`only\`，意思就变成了「专业不重要」

### ④ 放回画上检查

> 写完这一句寓意，还要把它放回画上检查 —— 看画上的人说的话，能不能用这句寓意来解释。

以 2022 年为例：

| 画上的人 | 这句寓意能解释吗 |
|---|---|
| 左边的同学（「不是我们专业的，所以没用」） | ✅ 他正是**只按专业**来判断讲座有没有用 |
| 右边的同学（「去听听，肯定有好处」） | ✅ 他看到的是讲座在**专业以外**带来的好处 |

> 两位同学的话**都能**用这句寓意解释 → 读的人就会相信这句寓意是**从这幅画里读出来的**，不是提前背好的。`,
  },
  {
    id: 'c52-clue-types',
    category: 'course_method',
    title: '5.2 · 画家留的线索有哪几种：两人对比 / 两幅图 / 两组想法 / 一句回答 / 变化词 / 标题',
    tag: '第5讲 · 寓意',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[The two students look at the same notice but react in opposite ways.]] [[One wants to give up, while the other suggests a short rest, and the title reminds us that they are still on the way.]] [[The father does not argue about whether opera is fun; he asks whether the child likes it.]]',
    zhMeaning:
      '两个学生看的是同一张通知，反应却相反。一个人想放弃，另一个人建议休息一下，而标题提醒我们他们还在路上。父亲没有争论唱戏好不好玩，他问的是孩子自己喜不喜欢。',
    usageTip:
      '线索句的任务是「把线索写成英文」—— 它是寓意句前面的那一句，让读者看到你是从画上哪一处读出这个道理的。',
    detail: `### 六种线索

| 线索 | 哪一幅画 | 线索句 |
|---|---|---|
| **两个人的对比** | 2022 公告栏 | \`The two students look at the same notice but react in opposite ways.\` |
| **两个人的对比** | 2019 途中 | \`One wants to give up, while the other suggests a short rest, and the title reminds us that they are still on the way.\` |
| **两幅图的对比** | 2020 习惯 | \`The two people deal with their work in opposite ways, and the title calls both ways habits.\` |
| **两组想法的对比** | 2018 选课 | \`The two bubbles show two different reasons for choosing a course.\` |
| **一句回答** | 2021 唱戏 | \`The father does not argue about whether opera is fun; he asks whether the child likes it.\` |
| **变化词（越来越）** | 2023 龙舟 | 说「越来越热闹」就是**拿今年的比赛和往年的比** |

### 逐个看

**① 2022 公告栏 —— 两人看同一张通知，说出来的话却相反**

> 一个说没用，一个说有好处。画家把两种相反的态度画在一起，**是要我们比较一下，哪一种态度更有道理**。
> 画上没有直接说画家同意哪一位，可是你看左边那位同学给的理由 —— 「不是我们专业的，所以没用」——
> **他只拿「和专业有没有关系」来衡量一场讲座值不值得听。** 这幅画要我们质疑的就是这种办法。

**② 2019 途中 —— 同样累了，一个要放弃，一个说休息一下再走**

> 标题「途中」提醒我们：**路还没走完**，要决定的是**停一会儿还是停下不走了**。

**③ 2020 习惯 —— 标题已经替我们往上走了一层**

> 左边的人尽早把事做完，右边的人拖到最后才动手，两种做事的方式正好相反。
> 标题「习惯」说的**不是这一次作业，而是一个人平时总是这样做事的习惯**。

**④ 2018 选课 —— 两组想法的对比**

> 左边看的是**能学到什么**，右边看的是**能不能容易地拿到学分**。
> 标题里的「进行时」告诉我们**他还在选** —— 画家画的就是**做选择**。

**⑤ 2021 唱戏 —— 这幅画里没有对比**

> 同学和孩子的看法不一样，**可是同学没有画在画上**；画上说出态度的是**爸爸那一句回答**。
> 爸爸没有和孩子争论唱戏好不好玩，**他问的是孩子自己喜不喜欢**。
> 所以线索就是爸爸这一句回答 —— 他让我们比较：**别人怎么看**和**自己喜不喜欢**，哪一个更重要。

**⑥ 2023 龙舟 —— 也没有对比，线索在「越来越」**

> 画里大家都在为同一场比赛高兴，**没有人反对**。
> 线索在老人那句话里的「**越来越**」—— 说「越来越热闹」，就是**拿今年的比赛和往年的比**。
> 说这句话的是**村里的老人**，他们见过这个村子从前的龙舟赛，**所以能拿今天和从前比**。`,
  },
  {
    id: 'c52-picture-2018',
    category: 'course_method',
    title: '5.2 · 2018《选课进行时》：两组想法的对比 → 选课要看能学到什么',
    tag: '第5讲 · 真题图画',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[The picture, titled Course Selection in Progress, shows a student sitting at a laptop with a course selection system on the screen.]] [[The picture suggests that students should choose courses for what they can learn, rather than for how easily they can get good grades.]]',
    zhMeaning:
      '这幅画题为《选课进行时》，画的是一个学生坐在笔记本电脑前，屏幕上是选课系统。这幅画表明，学生选课应该看能学到什么，而不是看拿分容不容易。',
    usageTip:
      '两个圈里是两组词，不是哪个人说的话，所以写 list two kinds of courses，不写 says。',
    detail: `### 画上有什么

- 标题：**《选课进行时》**
- 一个学生坐在电脑前，屏幕上是**选课系统**
- 左边一个圈里写着：知识、新、重创新、有难度
- 右边一个圈里写着：给分高、易通过、作业少

### 第一段 · 描述

> 描述还是按看画的顺序：**先写场景和人物在做什么 → 再写图上的字 → 最后写标题。**
> 标题也是图上的字，要**按意思译成英文**：「选课进行时」就是选课正在进行 → \`Course Selection in Progress\`。

\`\`\`
The picture, titled Course Selection in Progress, shows a student sitting at a laptop
  with a course selection system on the screen.
Two bubbles beside him list two kinds of courses.
One offers new knowledge, a focus on innovation and a real challenge,
while the other promises high grades, an easy pass and little homework.
\`\`\`

### 第二段 · 线索 + 寓意

**线索：两组想法的对比**

> 左边看的是**能学到什么**，右边看的是**能不能容易地拿到学分**。
> 标题里的「进行时」告诉我们**他还在选** —— 画家画的就是**做选择**。

**往上走一层**

> 从这一个学生选课，说到**大学生怎样选课**，再说到一个道理：**选一门课，要看能学到什么，不要看拿分容不容易。**

\`\`\`
The two bubbles show two different reasons for choosing a course.
The picture suggests that students should choose courses for what they can learn,
  rather than for how easily they can get good grades.
\`\`\`

### 放回画上检查

| 画上的东西 | 能用这句寓意解释吗 |
|---|---|
| 左边的圈（能学到的东西） | ✅ 选课看「能学到什么」 |
| 右边的圈（容易拿分的好处） | ✅ 不要看「拿分容不容易」 |
| 标题（选课） | ✅ 说的正是「选课」 |

> 三处都能用「选课要看能学到什么」来解释。`,
  },
  {
    id: 'c52-picture-2019',
    category: 'course_method',
    title: '5.2 · 2019《途中》：同样累了，一个要放弃一个说休息一下 → 累了要休息不要放弃',
    tag: '第5讲 · 真题图画',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[In the picture, titled On the Way, two hikers have stopped on a mountain path.]] [[The picture suggests that when we feel tired on the way to a goal, we should take a break rather than give up.]] [[Feeling tired is a normal part of any long effort. What matters is whether we stop for a while or stop for good.]]',
    zhMeaning:
      '画里，题为《途中》，两个徒步的人停在山路上。这幅画表明，当我们在通往目标的路上感到疲惫时，应该休息一下而不是放弃。感到疲惫是任何长期努力中正常的一部分，重要的是我们只是停一会儿，还是永远停下。',
    usageTip:
      'for a while 是停一会儿，for good 是永远停下 —— 站着的人劝的是停一会儿，坐着的人想的是永远停下。',
    detail: `### 画上有什么

- 标题：**《途中》**
- 山路的台阶上，一个人坐着，手托着下巴，说：「累了，我不爬了。」
- 另一个人站在旁边，手里拿着水瓶，对他说：「别呀，休息一下再接着爬。」

### 第一段 · 描述

> 标题「途中」就是在路上，译成 \`On the Way\` —— **不要写成 \`halfway\`**，因为画上看不出他们是不是正好走到一半。

\`\`\`
In the picture, titled On the Way, two hikers have stopped on a mountain path.
One of them is sitting on a step with his chin in his hand, saying,
  "I'm tired. I'm not climbing anymore."
The other, holding a water bottle, replies,
  "Don't stop now. Take a rest and then keep climbing."
\`\`\`

### 第二段 · 线索 + 寓意 + 补一句

**线索：又是两个人的对比**

> 同样累了，一个要放弃，一个说休息一下再走。
> 标题「途中」提醒我们：**路还没走完**，要决定的是**停一会儿还是停下不走了**。

\`\`\`
One wants to give up, while the other suggests a short rest,
  and the title reminds us that they are still on the way.
The picture suggests that when we feel tired on the way to a goal,
  we should take a break rather than give up.
Feeling tired is a normal part of any long effort.
What matters is whether we stop for a while or stop for good.
\`\`\`

- \`for a while\` 停一会儿
- \`for good\` **永远**停下

> 最后这一句是「补一句」：说清**为什么不能一累就放弃** —— 因为累是正常的，关键是停多久。

### 放回画上检查

| 寓意句里的词 | 来自画上哪里 |
|---|---|
| 「累了」 | 坐着那个人的话 |
| 「休息一下」 | 站着那个人的话 |
| \`on the way\` | **标题** |`,
  },
  {
    id: 'c52-picture-2020',
    category: 'course_method',
    title: '5.2 · 2020《习惯》：左右两幅图 → 早点完成是值得养成的习惯',
    tag: '第5讲 · 真题图画',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[On the left, a young woman is working at a desk piled with books.]] [[On the right, another person is leaning back in a chair with eyes closed.]] [[The picture suggests that finishing tasks early, rather than putting them off until the last minute, is a habit worth building.]]',
    zhMeaning:
      '左边，一位年轻女性正在一张堆满书的书桌前做事。右边，另一个人闭着眼靠在椅子上。这幅画表明，早点完成任务而不是拖到最后一刻，是一个值得养成的习惯。',
    usageTip:
      '右边这个人看不清是男是女，所以写 another person（另一个人），不替画家决定这个人是男是女。',
    detail: `### 画上有什么

- 标题：**《习惯》**，画面分成**左右两幅**
- **左边**：一个女生在书桌前写东西，桌上堆着两摞书本，她说：「尽早完成才放心。」
- **右边**：一个人靠在椅子上闭着眼，桌上只有一本打开的书，这个人说：「不到最后不动手。」

### 第一段 · 描述

> 画面分成两幅，描述就**先写左边再写右边**，分别用 \`On the left\` 和 \`On the right\` 开头。

\`\`\`
The picture, titled Habits, has two parts.
On the left, a young woman is working at a desk piled with books, saying,
  "I only feel at ease when I finish things early."
On the right, another person is leaning back in a chair with eyes closed, saying,
  "I won't start until the last minute."
\`\`\`

- 「才放心」译成 \`only feel at ease when\`
- 「不到最后」译成 \`until the last minute\`
- 这两处都是**按意思译**，不是一个字一个字地换
- 右边这个人看不清是男是女 → 写 \`another person\`，**不替画家决定**

### 第二段 · 线索 + 寓意

**线索：两幅图的对比**

> 左边的人尽早把事做完，右边的人拖到最后才动手，**两种做事的方式正好相反**。
> 标题「习惯」**已经替我们往上走了一层** —— 画家说的不是这一次作业，而是**一个人平时总是这样做事的习惯**。

\`\`\`
The two people deal with their work in opposite ways,
  and the title calls both ways habits.
The picture suggests that finishing tasks early,
  rather than putting them off until the last minute,
  is a habit worth building.
\`\`\`

### 放回画上检查

| 寓意句里的词 | 来自画上哪里 |
|---|---|
| 「早点完成」 | **左边那幅** |
| 「拖到最后」 | **右边那幅** |
| 「习惯」 | **标题** |`,
  },
  {
    id: 'c52-picture-2021',
    category: 'course_method',
    title: '5.2 · 2021（唱戏）：画里没有对比，线索在爸爸那一句回答',
    tag: '第5讲 · 真题图画',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[The father does not argue about whether opera is fun; he asks whether the child likes it.]] [[The picture suggests that when we choose what to learn, our own interest matters more than what others think of it.]]',
    zhMeaning:
      '父亲没有争论唱戏好不好玩，他问的是孩子自己喜不喜欢。这幅画表明，当我们选择学什么的时候，自己的兴趣比别人怎么看更重要。',
    usageTip:
      '这幅画里同学和孩子的看法不一样，可是同学没有画在画上 —— 画上说出态度的只有爸爸那一句回答，所以线索就在那一句。',
    detail: `### 画上有什么

- **没有标题**
- 一个孩子穿着戏服、拿着道具，对爸爸说：「爸爸，很多同学觉得学唱戏不好玩。」
- 爸爸回答：「你自己不是喜欢吗？那就足够了。」

### 第一段 · 描述

\`\`\`
In the picture, a child dressed in an opera costume is talking with a man.
"Dad," the child says, "many of my classmates think learning opera is no fun."
The father replies, "Don't you like it yourself? Then that's enough."
\`\`\`

- 「很多同学」是**孩子的同学** → \`many of my classmates\`
- 「不好玩」→ \`no fun\`
- 「你自己不是喜欢吗？」是**反问句**，意思是你自己是喜欢的 → 英文也用反问句 \`Don't you like it yourself?\`

### 第二段 · 线索 + 寓意

**这幅画里有对比吗？没有。**

> 同学和孩子的看法不一样，**可是同学没有画在画上**；画上说出态度的是**爸爸那一句回答**。
> 爸爸没有和孩子争论唱戏好不好玩，**他问的是孩子自己喜不喜欢**。

> 所以线索就是**爸爸这一句回答** —— 他让我们比较：**别人怎么看**和**自己喜不喜欢**，哪一个更重要。

**往上走一层**

> 从这个孩子学唱戏，说到**年轻人选择学什么**，再说到一个道理：**自己的兴趣比别人的看法更重要。**

\`\`\`
The father does not argue about whether opera is fun; he asks whether the child likes it.
The picture suggests that when we choose what to learn,
  our own interest matters more than what others think of it.
\`\`\`

### 放回画上检查

| 寓意句里的词 | 来自画上哪里 |
|---|---|
| 「别人的看法」 | 孩子**转述的同学的话** |
| 「自己的兴趣」 | **爸爸那一句回答** |`,
  },
  {
    id: 'c52-picture-2022',
    category: 'course_method',
    title: '5.2 · 2022（公告栏）：同一张通知、两种相反态度 → 知识不能只按专业来判断',
    tag: '第5讲 · 真题图画',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[The two students look at the same notice but react in opposite ways.]] [[The picture suggests that we should not judge the value of knowledge only by whether it is related to our major.]] [[Knowledge from another field may seem useless today, yet it often proves valuable later in ways we cannot predict.]]',
    zhMeaning:
      '两个学生看的是同一张通知，反应却相反。这幅画表明，我们不应该只按「和我们的专业有没有关系」来判断知识的价值。另一个领域的知识今天可能看起来没用，可它常常会在以后以我们无法预料的方式证明其价值。',
    usageTip:
      '寓意句后面补的这一句，说清了「为什么不能只按专业判断」—— 知识今天没用，不代表以后没用。',
    detail: `### 画上有什么

- 最上面是一块**公告栏**，上面贴着一张通知，标题是**校园讲座**
- 公告栏前面站着**两位同学**
- 左边的同学说：「不是我们专业的，听了也没用。」
- 右边的同学说：「去听听，肯定有好处。」
- **没有标题**，画上的字全是中文

### 第一段 · 描述（48 词）

\`\`\`
In the picture, two students are standing in front of a bulletin board,
  reading a notice about a campus lecture.
One of them says, "It has nothing to do with our major, so there's no point in going."
The other replies, "Attending it will certainly do us good."
\`\`\`

### 第二段 · 线索 + 寓意 + 补一句

**线索：两位同学的对比**

> 他们看的是**同一张通知**，说出来的话却**相反** —— 一个说没用，一个说有好处。
> 画家把两种相反的态度画在一起，**是要我们比较一下，哪一种态度更有道理**。

\`\`\`
The two students look at the same notice but react in opposite ways.
The picture suggests that we should not judge the value of knowledge
  only by whether it is related to our major.
Knowledge from another field may seem useless today,
  yet it often proves valuable later in ways we cannot predict.
\`\`\`

> 最后这一句是**补一句**：说清**为什么不能只按专业判断** —— 另一个领域的知识今天可能看起来没用，可它常常会在以后以我们无法预料的方式证明其价值。

### 放回画上检查

| 画上的人 | 这句寓意能解释吗 |
|---|---|
| 左边的同学（「不是我们专业的，所以没用」） | ✅ 他正是**只按专业**来判断讲座有没有用 |
| 右边的同学（「去听听，肯定有好处」） | ✅ 他看到的是讲座在**专业以外**带来的好处 |

> 两位同学的话**都能**用这句寓意解释 → 读的人就会相信这句寓意是**从这幅画里读出来的**。`,
  },
  {
    id: 'c52-picture-2023',
    category: 'course_method',
    title: '5.2 · 2023（龙舟赛）：没有对比，线索在老人那句「越来越热闹」',
    tag: '第5讲 · 真题图画',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[Two elderly people on the bank smile and say, "Our village\'s dragon boat race is getting livelier and livelier."]] [[The picture suggests that traditional customs such as dragon boat racing can attract more villagers and help keep these traditions alive.]]',
    zhMeaning:
      '岸边的两位老人笑着说：「咱们村的龙舟赛越来越热闹了。」这幅画表明，端午龙舟赛这样的传统习俗能够吸引更多村民参与，帮助这些传统延续下去。',
    usageTip:
      '「越来越热闹」就是拿今年的比赛和往年的比 —— 说这句话的是村里的老人，他们见过这个村子从前的龙舟赛，所以能拿今天和从前比。',
    detail: `### 画上有什么

- 两艘**龙舟**在一座**拱桥**前的河上比赛
- 桥上和岸边站满了人，举着手在欢呼
- 右下角岸边站着**两位老人**，笑着说：「真好啊，咱们村的龙舟赛越来越热闹了。」

### 第一段 · 描述

> 描述先写**比赛和观众**，再写**老人和他们的话**。
> 「热闹」译成 \`lively\`，「越来越热闹」就是 \`livelier and livelier\`；
> 「咱们村的」写成 \`our village's\` —— 这几个词说明**说话的是村里的老人**，后面找寓意要用到，**所以要译出来**。

\`\`\`
In the picture, two dragon boats are racing on a river in front of an arched bridge,
  while crowds on the bridge and along the banks cheer with raised hands.
Two elderly people on the bank smile and say,
  "How wonderful! Our village's dragon boat race is getting livelier and livelier."
\`\`\`

### 第二段 · 线索 + 寓意

**这幅画里有对比吗？没有。**

> 大家都在为同一场比赛高兴，**没有人反对**。

**线索在老人那句话里的「越来越」**

> 说「越来越热闹」，就是**拿今年的比赛和往年的比** —— 说的是这里的龙舟赛**变得比从前更热闹了**。
> 说这句话的是**村里的老人**，他们见过这个村子从前的龙舟赛，**所以能拿今天和从前比**。

**往上走一层**

> 从一个村子的龙舟赛，说到**传统习俗在乡村越来越受欢迎**，再说到一个道理：**传统习俗要有人参与，才能传下去**。

\`\`\`
The picture suggests that traditional customs such as dragon boat racing
  can attract more villagers and help keep these traditions alive.
\`\`\`

### 放回画上检查

| 画上的东西 | 能用这句寓意解释吗 |
|---|---|
| 比赛的龙舟 | ✅ 传统习俗的具体例子 |
| 欢呼的人群 | ✅ 「吸引更多村民」 |
| 老人说的「越来越热闹」 | ✅ 「传统要有人参与才能传下去」 |`,
  },
  {
    id: 'c52-comment-rules',
    category: 'course_method',
    title: '5.2 · 图画作文的评论段：接着寓意往下说 → 举具体的人和事 → 建议说清谁做什么',
    tag: '第5讲 · 评论段',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[Many students today choose lectures and courses only by whether they will help with exams or job hunting, just as the first student does.]] [[Yet a business student who attends a lecture on psychology may later understand customers better.]] [[Therefore, when a lecture outside our major catches our interest, we should go and listen with an open mind.]]',
    zhMeaning:
      '今天很多学生只按「对考试或找工作有没有帮助」来选讲座和课程，就像画里第一位同学那样。然而，一个学商科的学生去听一场心理学讲座，以后可能更懂顾客。所以，当一场专业以外的讲座引起我们的兴趣时，我们应该抱着开放的心态去听。',
    usageTip:
      '评论段有两条要求：说的是这张图里的事，不说和图无关的话；提建议要说清谁来做、做什么。',
    detail: `### 评论段的两条要求

1. **说的是这张图里的事，不说和图无关的话**
2. **提建议，要说清谁来做、做什么**

### 评论段的三步

> 图画作文的评论，**接着第二段的寓意往下说**：

| 步骤 | 做什么 | 2022 年的例子 |
|---|---|---|
| ① | 说这个道理**为什么和今天有关** | 现在很多学生的做法，和画上左边那位同学的想法一样 |
| ② | **举一个具体的人、具体的事** | 学商科的去听心理学讲座，以后可能更懂顾客 |
| ③ | 建议，**说清谁来做、做什么** | 我们自己遇到专业以外又感兴趣的讲座，就去听 |

### 例子（2022 公告栏）

\`\`\`
Many students today choose lectures and courses only by whether they will help
  with exams or job hunting, just as the first student does.
Yet a business student who attends a lecture on psychology
  may later understand customers better.
Universities offer lectures like this one so that students can look beyond their own field.
Therefore, when a lecture outside our major catches our interest,
  we should go and listen with an open mind.
\`\`\`

- 第一句说**现在很多学生的做法**，这个做法和画上左边那位同学的想法一样
- 第二句给一个**具体的例子**；用 \`may\` 因为好处是**可能有**，不是一定有
- 第三句说**学校**为什么开这样的讲座
- 最后一句是建议，说清了**谁来做**（我们）、**做什么**（去听）

### 2019 年《途中》的评论段

> 道理是「累了要休息，不要放弃」—— **这个道理今天谁最需要听？** → 准备考研的同学。

\`\`\`
This is especially true for students preparing for the postgraduate entrance exam.
After months of review, many of them feel exhausted and think about quitting.
A day of rest or a walk outside can restore their energy,
  while giving up throws away all the effort they have made.
So, when we feel tired, we should rest, adjust our plans, and keep going.
\`\`\`

> 第三段说的一直是**寓意里的那个道理** —— 累了是休息还是放弃，**只是把爬山的人换成了准备考研的同学。**`,
  },
  {
    id: 'c52-full-essay-2022',
    category: 'kaoyan1_essay',
    title: '5.2 · 完整范文：2022 英一「校园讲座」（图画，约 172 词）',
    tag: '第5讲 · 英一范文',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[In the picture, two students are standing in front of a bulletin board, reading a notice about a campus lecture.]] [[The picture suggests that we should not judge the value of knowledge only by whether it is related to our major.]] [[Knowledge from another field may seem useless today, yet it often proves valuable later in ways we cannot predict.]] [[When a lecture outside our major catches our interest, we should go and listen with an open mind.]]',
    zhMeaning:
      '画里，两个学生正站在公告栏前，看一张关于校园讲座的通知。这幅画表明，我们不应该只按「和我们的专业有没有关系」来判断知识的价值。另一个领域的知识今天可能看起来没用，可它常常会在以后以我们无法预料的方式证明其价值。当一场专业以外的讲座引起我们的兴趣时，我们应该抱着开放的心态去听。',
    usageTip:
      '全文 172 词：第一段描述 48 词，第二段线索 + 寓意 + 补一句，第三段评论（现在的做法 + 具体例子 + 建议）。',
    detail: `### 题目（2022 英一，20 分）

> Write an essay based on the picture below. In your essay, you should 1. describe the picture briefly, 2. explain its intended meaning, and 3. give your comments. Write your answer in 160 to 200 words.

**图画**：公告栏上贴着一张「校园讲座」通知，两位同学站在前面，一个说「不是我们专业的，听了也没用」，另一个说「去听听，肯定有好处」。

### 全文

**第一段 · 描述（48 词）**

\`\`\`
In the picture, two students are standing in front of a bulletin board,
  reading a notice about a campus lecture.
One of them says, "It has nothing to do with our major, so there's no point in going."
The other replies, "Attending it will certainly do us good."
\`\`\`

**第二段 · 线索 + 寓意 + 补一句**

\`\`\`
The two students look at the same notice but react in opposite ways.
The picture suggests that we should not judge the value of knowledge
  only by whether it is related to our major.
Knowledge from another field may seem useless today,
  yet it often proves valuable later in ways we cannot predict.
\`\`\`

**第三段 · 评论**

\`\`\`
Many students today choose lectures and courses only by whether they will help
  with exams or job hunting, just as the first student does.
Yet a business student who attends a lecture on psychology
  may later understand customers better.
Universities offer lectures like this one so that students can look beyond their own field.
Therefore, when a lecture outside our major catches our interest,
  we should go and listen with an open mind.
\`\`\`

**合计约 172 词**，在 160–200 之间。

### 结构表

| 段 | 句子 | 作用 |
|---|---|---|
| ① | \`In the picture, two students are standing …\` | 场景 + 人物在做什么 |
| ① | \`One of them says …\` / \`The other replies …\` | 两位同学说的话 |
| ② | \`The two students look at the same notice but react in opposite ways.\` | **线索句** |
| ② | \`The picture suggests that … only by …\` | **寓意句**（\`only\` 不能丢） |
| ② | \`Knowledge from another field may seem useless today, yet …\` | **补一句**：为什么不能只按专业判断 |
| ③ | \`Many students today … just as the first student does.\` | 道理和今天的关系 |
| ③ | \`Yet a business student who attends a lecture on psychology …\` | **具体的人和事** |
| ③ | \`Universities offer lectures like this one …\` | 学校为什么开 |
| ③ | \`Therefore, when a lecture outside our major …\` | **建议：谁做什么** |`,
  },
  {
    id: 'c52-full-essay-2019',
    category: 'kaoyan1_essay',
    title: '5.2 · 完整范文：2019 英一《途中》（图画，约 185 词）',
    tag: '第5讲 · 英一范文',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      '[[The picture suggests that when we feel tired on the way to a goal, we should take a break rather than give up.]] [[What matters is whether we stop for a while or stop for good.]] [[This is especially true for students preparing for the postgraduate entrance exam.]] [[A day of rest or a walk outside can restore their energy, while giving up throws away all the effort they have made.]]',
    zhMeaning:
      '这幅画表明，当我们在通往目标的路上感到疲惫时，应该休息一下而不是放弃。重要的是我们只是停一会儿，还是永远停下。这一点对准备考研的学生尤其成立。休息一天或者出去走走能恢复他们的精力，而放弃则把他们已经付出的全部努力都扔掉了。',
    usageTip:
      '第三段说的一直是寓意里的那个道理 —— 累了是休息还是放弃，只是把爬山的人换成了准备考研的同学。',
    detail: `### 题目（2019 英一，20 分）

> Write an essay based on the picture below. In your essay, you should 1. describe the picture briefly, 2. interpret the meaning, and 3. give your comments. Write your answer in 160 to 200 words.

**图画**：题为《途中》；山路的台阶上一个人坐着说「累了，我不爬了」，另一个人拿着水瓶说「别呀，休息一下再接着爬」。

### 全文

**第一段 · 描述**

\`\`\`
In the picture, titled On the Way, two hikers have stopped on a mountain path.
One of them is sitting on a step with his chin in his hand, saying,
  "I'm tired. I'm not climbing anymore."
The other, holding a water bottle, replies,
  "Don't stop now. Take a rest and then keep climbing."
\`\`\`

**第二段 · 线索 + 寓意 + 补一句**

\`\`\`
One wants to give up, while the other suggests a short rest,
  and the title reminds us that they are still on the way.
The picture suggests that when we feel tired on the way to a goal,
  we should take a break rather than give up.
Feeling tired is a normal part of any long effort.
What matters is whether we stop for a while or stop for good.
\`\`\`

**第三段 · 评论**

\`\`\`
This is especially true for students preparing for the postgraduate entrance exam.
After months of review, many of them feel exhausted and think about quitting.
A day of rest or a walk outside can restore their energy,
  while giving up throws away all the effort they have made.
So, when we feel tired, we should rest, adjust our plans, and keep going.
\`\`\`

**合计约 185 词**，在 160–200 之间。

### 这一篇最值得学的一点：评论段怎么选例子

> 寓意是「累了要休息，不要放弃」—— **这个道理今天谁最需要听？**

答案是**准备考研的同学**。于是评论段：

1. **点名这一类人**：\`This is especially true for students preparing for the postgraduate entrance exam.\`
2. **说他们的处境**：复习几个月以后，很多人觉得撑不住了、想放弃
3. **把寓意里的两个选项摆出来**：休息一天 / 出去走走 → 恢复精力；放弃 → 把已经付出的努力全扔掉
4. **给建议**：累了就休息、调整计划、继续走下去

> **评论段不用换话题，只要把画里的人换成今天的人。**`,
  },
  {
    id: 'c52-transfer-to-chart',
    category: 'course_method',
    title: '5.2 · 找线索、往上走一层、放回图上检查 —— 英二图表作文的第二段同样能用',
    tag: '第5讲 · 方法迁移',
    source: '5.2 图画作文：描述与寓意',
    enTemplate:
      'The steps of [[finding the clue]], [[going one level up]] and [[checking back against the picture]] also work when you explain a chart in the second paragraph of an English II essay.',
    zhMeaning:
      '找线索、往上走一层、放回图上检查这几步，在英语二大作文第二段解释图表的时候也一样能用。',
    usageTip:
      '英语二的大作文考图表，没有「寓意」，但第二段同样要回答：图上的数据说明了什么、为什么 —— 找线索这三步照样管用。',
    detail: `### 方法迁移

> 英语二的大作文考图表，**可是找线索、往上走一层、放回图上检查这几步，在第二段解释图表的时候也一样能用。**

| 步骤 | 图画作文 | 图表作文 |
|---|---|---|
| ① 找线索 | 两人对比、两组想法、一句回答、变化词、标题 | 图上最主要的特点、差别最大的两项 |
| ② 往上走一层 | 从画上的两个人说到一类人、一个道理 | 从图上的数字说到数字背后的意思 |
| ③ 写成一句 | \`The picture suggests that …\` | \`The chart suggests that …\` |
| ④ 放回图上检查 | 画上的人、画、标题能不能用它解释 | 理由和建议有没有回到图上的数据 |

### 练习：2017 英一《有书与读书》

> 你可以拿 2017 年英语一的大作文自己写。

**画上有什么**

- 标题：**《有书与读书》**
- **左边**一个人靠在书架前的椅子上说：「我有这么多书。」
- **右边**一个人坐在书桌旁说：「我争取今年读完 20 本书。」

**按四步自己走一遍**

1. **找线索** —— 同样是两个人的对比：左边比的是**拥有多少书**，右边比的是**读了多少书**
2. **往上走一层** —— 从这两个人说到一类人：很多人把**收藏**当成了**阅读**；再说到一个道理：**书的价值在于读，不在于拥有**
3. **写成一句寓意** —— \`The picture suggests that …\`
4. **放回画上检查** —— 「有这么多书」和「读完 20 本书」这两句话，能不能用你这句寓意解释？`,
  },
  {
    id: 'c53-five-steps',
    category: 'course_method',
    title: '5.3 · 拿到新题的五步：读题 → 读图 → 列提纲 → 写段落 → 自查',
    tag: '第5讲 · 实战流程',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      'The five steps are the same whatever kind of chart you get: [[read the question]], [[read the chart]], [[draw up a three-line outline]], [[write the paragraphs]] and [[check your work]].',
    zhMeaning:
      '不管拿到的是哪一种图，五步都是一样的：读题、读图、列三行提纲、写段落、自查。',
    usageTip:
      '三道题图的种类不一样（表 / 两张图 / 图画加饼图），可走的是同样的五步 —— 变的只是每一步里的具体内容。',
    detail: `### 五步

| 步 | 做什么 |
|---|---|
| **① 读题** | 题目给的是什么图、三项任务怎么说、要写多少词 |
| **② 读图** | 先决定**拿哪些数字来比** → 找出**最主要的特点** → 把**中文标签定成英文** |
| **③ 列提纲** | 三行，一段一行，每行写**要点、数字或理由、计划写多少词** |
| **④ 写段落** | 照着提纲写，**每写完一段统计一下词数**；超了就**当场删掉重复的句子** |
| **⑤ 自查** | 词数在 160–200 之间，最好在 180 左右；再用**五个问题**检查一遍 |

### 30 分钟怎么分

| 环节 | 时间 |
|---|---|
| 读题和读图 | **3 分钟** |
| 列提纲 | **5 分钟** |
| 写 | **18 分钟** |
| 自查 | **4 分钟** |

### 第 ② 步「读图」最容易被跳过

> 很多同学拿到题就**从第一句开始写**，写着写着第一段写到了 90 词，最后一段只剩两句话。
> 还有一种情况：第二段解释的是表上的**一个特点**，第三段评论的却是**另一个特点** —— 读的人看不出这两段之间有什么关系。

所以第 ② 步要做三件事：

1. **先决定拿哪些数字来比**（不是把数字一个一个看完）
2. **把最主要的特点用一句中文写在图的旁边** —— 后面写每一段时都回来对照它
3. **把表上的中文标签换成英文**，并且**全篇统一**

### 第 ④ 步「每写完一段统计词数」

> 每写完一段就统计一下词数 —— 超了就**当场**删，不要等到写完再回头找。`,
  },
  {
    id: 'c53-read-table-main-feature',
    category: 'course_method',
    title: '5.3 · 读表：先决定拿哪些数字来比，再用一句中文把主要特点写在旁边',
    tag: '第5讲 · 读图',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      '[[The figures changed little in the first five years but shifted sharply after 2020.]] [[Written homework fell from 104 to 58 minutes, while outdoor activities doubled from 41 to 83 minutes.]] [[Sleep also increased by 36 minutes to more than 9 hours.]]',
    zhMeaning:
      '前五年这些数字变化很小，2020 年以后却急剧转向。书面作业从 104 分钟降到 58 分钟，而户外活动从 41 分钟翻倍到 83 分钟。睡眠也增加了 36 分钟，达到 9 个多小时。',
    usageTip:
      '552 分钟读的人要自己换算才知道有多长，写成 more than 9 hours 读的人马上就明白。',
    detail: `### 表：某市小学生平日每天主要活动时间（单位：分钟）

三行（睡眠 / 书面作业 / 户外活动）× 三列（2015 / 2020 / 2025）= **九个数字**。

> 九个数字一个一个地看，很难看出它们合起来说明了什么 —— 所以**先决定拿哪些数字来比**。

### 怎么比：三列是三个年份 → 沿着每一行看变化

| 项目 | 前五年（2015→2020） | 后五年（2020→2025） |
|---|---|---|
| 书面作业 | **多了 12 分钟** | **少了 46 分钟**（104 → 58） |
| 户外活动 | **少了 5 分钟** | **多了 42 分钟**（41 → 83，翻一番） |
| 睡眠 | **少了 12 分钟** | **多了 36 分钟**（到 552 分钟） |

### 主要特点出来了

> 把这两列变化放在一起看：
> - **前五年，每一项最多只变了 12 分钟**
> - **2020 年以后，每一项都变了 36 分钟以上，而且变化的方向反了过来**
> - 前五年：作业在增加，户外活动和睡眠在减少
> - 后五年：正好相反 —— 作业少了，户外活动和睡眠多了

### 用一句中文把这个特点写在表的旁边

> **前五年变化小，2020 年以后方向反过来。**

第二段要解释的、第三段要评论的，**都是这个特点** —— 所以后面写每一段时都回来对照它。

### 中文标签先定好英文

| 中文 | 英文 |
|---|---|
| 小学生 | \`primary school students\` |
| 书面作业 | \`written homework\` |
| 户外活动 | \`outdoor activities\` |
| 平日每天 | \`a typical school day\`（平常上学的一天） |
| 睡眠 / 分钟 | \`sleep\` / \`minutes\` |

> ⚠️ **每个中文标签指定一个英文说法，全篇都用它。**
> 前面写了 \`written homework\`，后面又换成 \`assignments\` —— 读的人会以为你说的是另一样东西。

### 单位换算

> \`Sleep also increased by 36 minutes to more than 9 hours.\`
> 552 分钟读的人要自己换算才知道有多长，写成 \`more than 9 hours\`（9 个多小时）**读的人马上就明白**。

### 2015 年的数字为什么不写进第一段

> 因为题目要第一段写得**简要**。2015 到 2020 最多只变了 12 分钟 —— 写一句「前五年变化不大」，就把这五年交代清楚了。`,
  },
  {
    id: 'c53-may-vs-fact',
    category: 'course_method',
    title: '5.3 · 事实不用 may，推断用 may / probably / one likely reason',
    tag: '第5讲 · 语言的准确',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      '[[The timing suggests one likely reason.]] [[Since 2021, schools have been required to limit written homework.]] [[Schools may have added after-school sports, and parents may feel freer to let children play outside.]] [[Cars have probably multiplied faster than charging points.]]',
    zhMeaning:
      '这个时间点提示了一个可能的原因。从 2021 年起，学校被要求控制书面作业量。学校可能增加了课后体育活动，家长也可能更愿意让孩子出去玩。车增加得可能比充电桩快。',
    usageTip:
      '原因有多确定，就选多肯定的说法 —— 图上写了的事实不用 may；图上没写、靠我们推的，用 may / probably / one likely reason。',
    detail: `### 三档肯定程度

| 档 | 用什么 | 什么时候 |
|---|---|---|
| **事实** | 直接陈述（不用 may） | 图上写了，或者是有据可查的事实 |
| **较有把握的推测** | \`probably\` | 图上没给数据，但我们有理由这样推 |
| **一般推测** | \`may\` / \`might\` | 图上没写，是我们自己想出来的可能 |

### 例 1：小学生作息表

**事实（不用 may）**

\`\`\`
Since 2021, schools have been required to limit written homework,
  so students can finish it much earlier in the evening.
\`\`\`

> 「学校从 2021 年起被要求控制作业」**这是事实**，所以不用 \`may\`。
> 而且 **2021 年正好在 2020 年和 2025 年之间** —— 也就是表上作业开始减少的这五年。

**推断（用 may）**

\`\`\`
The timing suggests one likely reason.
Much of the time saved seems to have gone outdoors.
Schools may have added after-school sports,
  and parents may feel freer to let children play outside.
\`\`\`

> 「学校加了课后体育活动」「家长更愿意让孩子出去玩」—— **这两条表上都没有写，是我们推测的，所以用 \`may\`。**
> 前一句用 \`one likely reason\`，说明**这只是一个可能的原因**。

### 例 2：新能源车两张图

\`\`\`
Cars have probably multiplied faster than charging points,
  so drivers often queue at peak hours.
\`\`\`

> **充电桩有多少？图上没有给**，所以用 \`probably\`，说明这是推测。

### 为什么要这样分档

> 从第 4 档到第 5 档，语言上要求的是「**自然流畅，语法错误极少**」—— 推测定得太死（把猜测写成事实）会被当成**内容不准确**；
> 反过来，把图上明明白白写着的事写成 \`may\`，读的人会觉得你**连图都没读准**。`,
  },
  {
    id: 'c53-essay-table',
    category: 'kaoyan1_essay',
    title: '5.3 · 完整范文：小学生每日活动时间（表格，约 187 词）',
    tag: '第5讲 · 英一范文',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      '[[The figures changed little in the first five years but shifted sharply after 2020.]] [[The timing suggests one likely reason.]] [[With less homework at night, children can also go to bed earlier.]] [[The gain will last only if the time saved is not filled with private tutoring.]] [[Schools should keep homework short but useful, and parents should protect the time their children now spend outdoors and asleep.]]',
    zhMeaning:
      '前五年这些数字变化很小，2020 年以后却急剧转向。这个时间点提示了一个可能的原因。夜里作业少了，孩子也能早点上床。这一成果只有在省下来的时间不被课外补习占掉的情况下才能维持。学校应该让作业少而有用，家长应该保护孩子现在花在户外和睡眠上的时间。',
    usageTip:
      '句末的 outdoors and asleep 指的就是表上「户外活动」和「睡眠」这两行 —— 建议又回到了表上的数据。',
    detail: `### 题目

> Write an essay based on the table below. In your essay, you should 1. describe the table briefly, 2. interpret the table, and 3. give your comments. Write your answer in 160 to 200 words.

**表**：某市小学生平日每天主要活动时间（分钟）

| 项目 | 2015 | 2020 | 2025 |
|---|---|---|---|
| 睡眠 | 528 | 516 | **552** |
| 书面作业 | 92 | **104** | **58** |
| 户外活动 | 46 | **41** | **83** |

> 表上九个数字；课程用到的只是 2020 和 2025 两列（**加粗**），2015 那一列用一句「前五年变化不大」交代过去。

### 提纲（三行）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① | 前五年变化小，2020 年以后方向反过来 | 作业 104→58；户外 41→83；睡眠 +36 | 60 词 |
| ② | 2020 年以后为什么会反过来 | **先从时间上找**：2021 年起学校被要求控制作业量；省下的时间去了户外；作业写得早所以睡得早 | 65 词 |
| ③ | 是好事 + 另一面 + 建议 | 省下的时间可能又被课外补习占掉 → 学校管作业的量和质量，家长管孩子课外的时间 | 50 词 |

### 全文

**第一段 · 描述（63 词）**

\`\`\`
The table shows how many minutes primary school students in a certain city
  spent on three main activities on a typical school day in 2015, 2020 and 2025.
The figures changed little in the first five years but shifted sharply after 2020.
Written homework fell from 104 to 58 minutes,
  while outdoor activities doubled from 41 to 83 minutes.
Sleep also increased by 36 minutes to more than 9 hours.
\`\`\`

**第二段 · 解释（64 词）**

\`\`\`
The timing suggests one likely reason.
Since 2021, schools have been required to limit written homework,
  so students can finish it much earlier in the evening.
Much of the time saved seems to have gone outdoors.
Schools may have added after-school sports,
  and parents may feel freer to let children play outside.
With less homework at night, children can also go to bed earlier.
\`\`\`

**第三段 · 评论（60 词）**

\`\`\`
In my view, this is a welcome change,
  because children need time to move and rest as much as they need time to study.
However, the gain will last only if the time saved is not filled with private tutoring.
Schools should keep homework short but useful,
  and parents should protect the time their children now spend outdoors and asleep.
\`\`\`

**合计 187 词**（63 + 64 + 60），在 160–200 之间 —— 第三段比计划多 10 词，**全篇还在 200 以内，所以不用删。**

### 五处值得学的地方

**① 主旨句用两个对称的动词短语**

> \`changed little\`（前五年变化很小）+ \`shifted sharply\`（2020 年以后变化很大，**方向也变了**）
> 把数字盖住再读一遍，还剩下这一句 —— **它说出了主要特点。**

**② \`while\` 把一降一升放进同一句**

> \`Written homework fell from 104 to 58 minutes, while outdoor activities doubled from 41 to 83 minutes.\`
> 读的人读这一句就能把**一降一升**对比起来。

**③ 理由「先从时间上找」**

> \`The timing suggests one likely reason.\` —— 这一句先告诉读的人，**下面的理由是从时间上找出来的**。

**④ 三条理由解释的都是 2020 年以后的变化**

> 前五年每一项变化都很小，**就不用解释了**。

**⑤ 建议回到表上的两行**

> \`…protect the time their children now spend outdoors and asleep.\`
> 句末的 \`outdoors\` 和 \`asleep\` 指的就是表上**户外活动**和**睡眠**这两行 —— **建议又回到了表上的数据。**`,
  },
  {
    id: 'c53-essay-two-charts',
    category: 'kaoyan1_essay',
    title: '5.3 · 完整范文：新能源车占比 + 充电最不满意（折线图 + 柱状图，约 189 词）',
    tag: '第5讲 · 英一范文',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      '[[The line chart shows that new energy vehicles rose from 6% to 50% of new car sales between 2020 and 2025.]] [[Long queues at charging points were the most common complaint, chosen by 42% of the surveyed owners.]] [[One likely reason is cost.]] [[Local governments could add fast chargers where queues are longest, and property managers could set up shared chargers inside residential compounds.]]',
    zhMeaning:
      '折线图显示，2020 到 2025 年间新能源汽车占新车销量的比例从 6% 升到 50%。排队等候是车主最常见的不满意项，42% 的受访车主选了它。一个可能的原因是成本。地方政府可以在排队最长的地方增加快充桩，物业可以在小区里安装共享充电桩。',
    usageTip:
      '第二段原本 84 词，删掉第一句重复折线图变化的句子后剩 68 词 —— 删之前先问：删掉这一句，第二段的推理还讲得通吗？',
    detail: `### 题目

> Write an essay based on the charts below. In your essay, you should 1. describe the charts briefly, 2. interpret the charts, and 3. give your comments. Write your answer in 160 to 200 words.

**图一（折线图）**：某市新能源汽车占当年新车销量的比例，2020–2025：6%、14%、25%、32%、41%、**50%**
**图二（柱状图）**：2025 年该市新能源车主对充电最不满意的一方面（每人只选一项）—— 排队等候 **42%**、小区安装充电桩 **26%**、收费不透明 19%、其他 13%

### 读图：两张图之间是什么关系

| 问题 | 回答 |
|---|---|
| 第一张图回答什么？ | 新能源汽车**多了多少** —— 5 年里从 6% 升到 50%，**2025 年卖出的新车有一半是新能源汽车** |
| 第二张图回答什么？ | 车主对充电**最不满意什么** —— 选排队等候的最多（42%），其次是小区安装充电桩（26%），也就是**很难在自己家里充电** |
| 两张图放在一起？ | 新能源汽车增加得很快，**充电桩可能没有增加得这么快** —— 这可能就是排队等候排在第一的原因 |

> ⚠️ 这只是**推测**：第二张图只是 2025 年一年的调查，**看不出排队是不是一年比一年严重**。
> 所以这个关系放进第二段，**用 \`may\` 来写**。

### 中文标签先定好英文

| 中文 | 英文 | 注意 |
|---|---|---|
| 新能源汽车 | \`New Energy Vehicles\` | ⚠️ 它**也包括插电混动的车**，所以**不能都写成 \`Electric Cars\`** |
| 新车销量的比例 | \`share of new car sales\` | |

### 提纲（三行）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① | 两张图各写一句主要信息 | 6% → 50%；排队等候 42%、小区装桩 26% | **70 词**（两张图多给一点） |
| ② | 两个问题：为什么增加这么快 + 为什么排队排第一 | 用车便宜、免购置税；车比桩快、老小区没固定车位 | 65 词 |
| ③ | 值得支持 + 但可能慢下来 + 两条建议 | 建议针对**排队等候**和**在家充电**这两个问题 | 50 词 |

### 全文

**第一段 · 描述（76 词）**

\`\`\`
The line chart shows that new energy vehicles rose from 6% to 50% of new car sales
  in a certain city between 2020 and 2025,
  so half of the cars sold that year were new energy vehicles.
In 2025, long queues at charging points were the most common complaint,
  chosen by 42% of the surveyed owners,
  followed by difficulty installing a charger at home at 26%.
\`\`\`

> 第二句说清了第二张图**调查的是谁** —— 是**接受调查的车主**，不是全市所有的人。

**第二段 · 解释（68 词）**

\`\`\`
One likely reason is cost.
Running such a car is far cheaper than running a petrol car,
  and buyers have long been exempt from vehicle purchase tax.
The charging problems may be partly a result of this rapid growth.
Cars have probably multiplied faster than charging points,
  so drivers often queue at peak hours,
  and in older compounds, many owners have no fixed parking space for a charger.
\`\`\`

**第三段 · 评论（45 词）**

\`\`\`
This shift deserves support, as cleaner cars mean less pollution in our cities.
But it may slow down if charging does not become easier.
Local governments could add fast chargers where queues are longest,
  and property managers could set up shared chargers inside residential compounds.
\`\`\`

**合计 189 词**（76 + 68 + 45），在 160–200 之间。

### 这一篇最值得学的一点：超词数怎么删

第二段原本写完是 **84 词**，加上第一段 76 词已经 **160 词**，第三段还要 50 词 → **全篇会超过 200**。

多出来的词在哪里？

> 第二段的第一句是 \`As the line chart shows, the share climbed from 6% to 50% in just 5 years.\`
> **这个变化第一段已经写过了。**

**删之前先问自己一句：删掉这一句，第二段的推理还讲得通吗？**

> 讲得通 —— 「用车便宜」和「车比充电桩增加得快」**这两条理由一条都没少**，所以把这一句删掉。
> 删掉以后第二段剩 **68 词**，前两段一共 144 词。`,
  },
  {
    id: 'c53-essay-picture-pie',
    category: 'kaoyan1_essay',
    title: '5.3 · 完整范文：睡前手机（图画 + 饼图，interpret the implied meaning，约 181 词）',
    tag: '第5讲 · 英一范文',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      '[[A bubble beside the bed reads, "Just five more minutes."]] [[The pie chart shows that this student is far from alone.]] [[The picture points to a common habit: we keep allowing ourselves a few more minutes, and the minutes add up to hours.]] [[For the nearly half who stay on their phones for over an hour, a simple rule could help: keep the phone out of reach at bedtime.]]',
    zhMeaning:
      '床边的气泡里写着：「再看五分钟就睡。」饼图显示，这个学生远不是个例。这幅画指向一个常见的习惯：我们一次次允许自己多看几分钟，而几分钟加起来就成了几个小时。对那将近一半用手机超过一小时的人来说，一条简单的规则可能有用：睡前把手机放在够不着的地方。',
    usageTip:
      'The nearly half 说的就是饼图上用手机超过一小时的那 47% 的学生 —— 建议针对的是图上的一个具体数据。',
    detail: `### 题目

> Write an essay based on **the picture and the chart** below. In your essay, you should 1. describe the picture and the chart briefly, 2. **interpret the implied meaning**, and 3. give your comments. Write your answer in 160 to 200 words.

> ⚠️ 这次第二项任务是 \`interpret the implied meaning\` —— **第二段要读出这幅画想告诉我们的道理，不只是解释图表上的数字。**

**图画**：深夜，一个学生躺在床上看手机，墙上的钟是凌晨 **0:40**；床边的气泡里写着「再看 5 分钟就睡」。
**饼图**：某高校学生每晚睡前使用手机的时长（每人只选一项）—— 半小时以内 18%、半小时到一小时 35%、一到两小时 31%、两小时以上 16%。

### 读图：画和饼图是什么关系

| 问题 | 回答 |
|---|---|
| 画说了什么？ | 一个学生说好「再看 5 分钟就睡」，可到了凌晨 **0:40**，手机还没有放下 |
| 饼图说了什么？ | 每人只选一项，所以**几块的百分比可以相加**：超过半小时的一共 **82%**，超过一小时的一共 **47%** |
| 两者的关系？ | **画里这个学生不是个别的例子** —— 饼图上大多数学生睡前都要用手机半小时以上 |

### 描述画面时：只写画上有的东西

> 床、手机、钟、气泡里那句话。
> **不编画上没有的内容** —— 比如他心里在想什么、手机上在看什么。

### 提纲（三行）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① | 画面一句，画和饼图的关系一句，饼图一句 | **82%** 和 **47%** | 65 词 |
| ② | **寓意** + 为什么停不下来 | 说好只看几分钟，几分钟加起来就成了几个小时；短视频一条接一条；深夜是一天里唯一完全属于自己的时间 | 65 词 |
| ③ | 少睡一小时的后果 + 办法 + 学校能做的事 | 针对那**接近一半**用手机超过一小时的学生 | 50 词 |

### 全文

**第一段 · 描述（62 词）**

\`\`\`
In the picture, a student is lying in bed looking at a phone,
  and the clock on the wall shows 0:40 a.m.
A bubble beside the bed reads, "Just five more minutes."
The pie chart shows that this student is far from alone.
In a survey at a university, 82% of students said they used their phones
  for more than half an hour before sleep, and 47% for more than an hour.
\`\`\`

**第二段 · 寓意 + 原因（64 词）**

\`\`\`
The picture points to a common habit: we keep allowing ourselves a few more minutes,
  and the minutes add up to hours.
One likely reason is that short video apps are built around endless feeds,
  so there is always another clip to watch.
For many students, the late night hour is also the only time
  that feels like their own after a day of classes.
\`\`\`

**第三段 · 评论（55 词）**

\`\`\`
Losing an hour of sleep every night harms both health and study the next day.
For the nearly half who stay on their phones for over an hour,
  a simple rule could help: keep the phone out of reach at bedtime.
Universities might also offer evening activities
  that give students free time without a screen.
\`\`\`

**合计 181 词**（62 + 64 + 55），在 160–200 之间。

### 三处值得学的地方

**① \`is far from alone\` 把画和饼图连起来**

> 这一句说明**画里的情况在饼图上很普遍** —— 一句话就把两张图的关系交代清楚了。

**② 寓意句从画上的一个人说到很多人都有的习惯**

> \`we keep allowing ourselves a few more minutes, and the minutes add up to hours\`
> 「几分钟一次一次加起来就成了几个小时」—— **这就是寓意**，从画上这一个学生说到很多人都有的一个习惯。

**③ 两条理由回答的是同一个问题**

> **为什么说好的五分钟最后变成了一个多小时？**
> 一条是短视频的机制（\`endless feeds\`），一条是深夜的时间感（唯一属于自己的时间）。
> **两条理由回答的都是同一个问题** —— 不是各说各的。

**④ 建议针对的是饼图上那接近一半的学生**

> \`For the nearly half who stay on their phones for over an hour\` —— 说的就是饼图上那 **47%**。`,
  },
  {
    id: 'c53-five-questions',
    category: 'course_method',
    title: '5.3 · 写完用五个问题自查（附时态检查）',
    tag: '第5讲 · 自查',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      'Check five things when you finish: [[are all three tasks covered]], [[does the first paragraph state the main feature]], [[do the figures, units and years match the chart]], [[does the second paragraph explain what the first one stated]], and [[do the suggestions go back to the chart]].',
    zhMeaning:
      '写完检查五件事：三项任务都写到了吗？第一段有没有说出最主要的特点？数字、单位、年份和图上对得上吗？第二段解释的是不是第一段写的那个特点？建议有没有回到图上？',
    usageTip:
      '这五个问题对着的是阅卷看的三样：三项任务写全了没有、段落的条理清不清楚、用词和语法准不准确。',
    detail: `### 五个问题

| # | 问题 | 怎么查 |
|---|---|---|
| **①** | **三项任务都写到了吗？** | 每一段你都能说出它完成的是哪一项任务 —— 第一段描述，第二段解释，第三段评论 |
| **②** | **第一段里有没有哪一句，说出了图上最主要的特点？** | **把第一段里的数字盖住再读一遍**，看还剩下什么 |
| **③** | **数字、单位、年份，一个一个和图上对照，看有没有抄错** | 尤其是单位 —— 「每百户多少台」不能写成「百分之几的家庭」 |
| **④** | **第二段解释的，是不是第一段写的那个特点？** | 推测的地方用了 \`may\`；**没有编出图上没有的数字** |
| **⑤** | **第三段的建议有没有回到图上？** | 建议里有没有一个词，指的是图上的某一行、某一项、某个百分比 |

### ② 的用法（以小学生作息表为例）

> 把第一段里的数字盖住再读一遍，还剩下：
> \`The figures changed little in the first five years but shifted sharply after 2020.\`
> —— **它说出了主要特点。**

### ⑤ 的用法

| 范文 | 建议里回到图上的那个词 |
|---|---|
| 小学生作息表 | \`outdoors and asleep\` → 表上「户外活动」和「睡眠」两行 |
| 新能源车 | 排队等候 + 在家充电 → 柱状图上**最高的两项** |
| 睡前手机 | \`the nearly half\` → 饼图上用手机超过一小时的 **47%** |

### 最后再检查一遍时态

> - **图上是过去几年的数字 → 描述用过去时**，比如 \`spent\`、\`rose\`、\`fell\`
> - **说现在的情况、提建议 → 用现在时**，比如 \`should keep\`、\`could add\`

### 一句话

> **词数只能说明写得够不够长。** 阅卷看的是三样：**三项任务写全了没有、段落的条理清不清楚、用词和语法准不准确。**
> 这五个问题，就是对着这三样来检查的。`,
  },
  {
    id: 'c53-delete-repeat',
    category: 'course_method',
    title: '5.3 · 超词数了怎么删：删之前先问「删掉这一句，推理还讲得通吗」',
    tag: '第5讲 · 考场技巧',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      'Before you delete a sentence, ask yourself [[whether the reasoning in the paragraph still holds without it]]. If none of the reasons is lost, [[cut the sentence that merely repeats what has already been said]].',
    zhMeaning:
      '删句子之前先问自己：删掉这一句，这一段的推理还讲得通吗？如果一条理由都没少，就把那句只是重复已经说过的话删掉。',
    usageTip:
      '判断标准不是「哪一句最短」，而是「哪一句话没有承担推理」—— 重复第一段已经写过的变化，就是最该删的那一句。',
    detail: `### 现场（新能源车那一篇）

| 时刻 | 词数 |
|---|---|
| 第一段写完 | 76 词 |
| 第二段写完 | 84 词 → 前两段 **160 词** |
| 计划中的第三段 | 约 50 词 |
| → 全篇会 | **超过 200 词** |

### 多出来的词在哪里

> 第二段的第一句是：
> \`As the line chart shows, the share climbed from 6% to 50% in just 5 years.\`
> **可这个变化第一段已经写过了。**

### 删之前先问一句

> **删掉这一句，第二段的推理还讲得通吗？**

讲得通 ——「用车便宜」和「车比充电桩增加得快」**这两条理由一条都没少**，所以把这一句删掉。

| 删后 | 词数 |
|---|---|
| 第二段 | **68 词** |
| 前两段 | 144 词 |
| 加第三段 45 词 | **189 词** ✅ |

### 什么句子该删

| 类型 | 例子 |
|---|---|
| **重复第一段已经写过的变化** | \`As the line chart shows, the share climbed from 6% to 50%…\` |
| **每张图都有的背景** | 「技术发展了，手机普及了」（写一句就够，别反复写） |
| **和图无关的通用评论** | 「我们要合理利用科技，趋利避害。」 |

### 什么句子不能删

| 类型 | 例子 |
|---|---|
| **承担推理的句子** | \`The charging problems may be partly a result of this rapid growth.\`（把两张图连起来） |
| **要点句** | \`The figures changed little … but shifted sharply after 2020.\`（说出主要特点） |
| **建议里回到图上的那个词** | \`outdoors and asleep\` / \`the nearly half\` |

### 一句话

> 判断标准不是「哪一句最短」，而是 **「哪一句话没有承担推理」**。
> **每写完一段就统计词数，超了就当场删** —— 不要等写完再回头找。`,
  },
  {
    id: 'c53-practice-2024',
    category: 'course_method',
    title: '5.3 · 限时练习：2024 英一（图画 + 柱状图）按五步自己写一遍',
    tag: '第5讲 · 练习',
    source: '5.3 新题实战：三道题完整写一遍',
    enTemplate:
      'Take [[30 minutes]] and write the 2024 English I essay on your own: a bar chart of [[406, 532 and 670 parks]] and a picture of [[a small park near people\'s homes]], with [[interpret the implied meaning]] as the second task.',
    zhMeaning:
      '用 30 分钟自己写一遍 2024 年英语一的大作文：一张写着 406、532、670 座公园的柱状图，加一幅家门口小公园的图画，第二项任务是 interpret the implied meaning。',
    usageTip:
      '它的三项任务和第三道题一样，第二段也要读出图画的寓意 —— 照着这五步，限时 30 分钟，自己写一篇。',
    detail: `### 题目

> Write an essay based on the picture and the chart below. In your essay, you should 1. describe the picture and the chart briefly, 2. **interpret the implied meaning**, and 3. give your comments. Write your answer in 160 to 200 words.

**柱状图**：某市近三年公园数量（座）—— 2020 年 **406**、2021 年 **532**、2022 年 **670**
**图画**：标牌上写着「市民健身区」；图画里的人说：「家门口新建的小公园真不错。」

> 它的三项任务和第三道题一样 —— **第二段也要读出图画的寓意**（不只是解释柱状图上的数字）。

### 按五步做

| 步 | 你要做的 |
|---|---|
| ① 读题 | 图画 + 图表；三项任务；160–200 词 → 目标 180 |
| ② 读图 | 柱状图：406 → 532 → 670，**两年增加约 65%**；图画：家门口新建的小公园 |
| ③ 列提纲 | 三行：要点 / 数字或理由 / 计划词数 |
| ④ 写段落 | 每写完一段统计词数，超了就当场删 |
| ⑤ 自查 | 五个问题 + 时态 |

### 提醒：这道题的第二段和 5.1 里写过的 2024 不一样

> 5.1 里写的那一篇，题目第二项是 \`interpret the meaning\`，第二段解释的是**两张图合起来的意思**（这座城市把锻炼的地方建到了人们家门口）。
> 这里第二项换成了 \`interpret the implied meaning\`，**第二段要读出图画的寓意** —— 也就是从「家门口新建的小公园真不错」这句话里读出画家想说的道理。

### 限时 30 分钟的分配

| 环节 | 时间 |
|---|---|
| 读题和读图 | 3 分钟 |
| 列提纲 | 5 分钟 |
| 写 | 18 分钟 |
| 自查 | 4 分钟 |

> **照着这五步，限时 30 分钟，自己写一篇。**`,
  },
  // ══════════════════════════════════════════════════════════════
  // 第 6 讲 · 英语二大作文（6.1 篇幅分配与五道真题 · 6.2 六步成稿）
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c61-two-tasks-three-paras',
    category: 'course_method',
    title: '6.1 · 英二两项任务写成三段：describe and interpret 拆两段，comments 单独一段',
    tag: '第6讲 · 段落结构',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      'The first task, [[describe and interpret the chart]], is written as [[two paragraphs]]: one to describe and one to interpret. The second task, [[give your comments]], becomes the third paragraph.',
    zhMeaning:
      '第一项任务「描述并解释这张图」写成两段：一段描述，一段解释。第二项任务「给出你的评论」写成第三段。',
    usageTip:
      '不把描述和解释合成一段，是因为两段做的事不同 —— 分成两段写，读的人看到第二段的开头就知道你从这里开始解释了。',
    detail: `### 题目长什么样（2026 英二）

> Write an essay based on the chart below. In your essay, you should
> 1. **describe and interpret the chart**, and
> 2. **give your comments**.
> Write your answer in **about 150 words**. 15 points.

### 第一项任务里有两个动词

| 动词 | 要做什么 |
|---|---|
| **Describe**（描述） | 把图上**最主要的信息**写出来，让没看过这张图的人也知道图上有什么 |
| **Interpret**（解释） | 写出这些数据**说明了什么**，以及图上的情况**可能是什么原因**造成的 |

### 第二项任务

> \`Give your comments\` —— 写你**怎么看**图上反映的情况，以及**谁应该做些什么**。

### 为什么写成三段

> **第一项任务有两个动词，我们就把它分成两段**：第一段描述，第二段解释。
> 第二项任务是评论，单独写成第三段。

**不把描述和解释合成一段的理由**：两段做的事不同 —— 描述写**图上有什么**，解释写**这些数据说明什么、为什么会这样**。分成两段写，读的人**看到第二段的开头就知道你从这里开始解释了**。

### 写成三段的两个提醒

1. 首先看的是**两项任务有没有都写到** —— 描述、解释、评论各在一段里，阅卷老师一段一段往下看，就能找到每一项。
2. **写成三段是为了让初学的同学不漏掉任何一项任务，它不是考试的规定。** 写熟了以后，描述和解释也可以写在同一段里，中间用一个过渡句告诉读的人下面开始解释。

### ⚠️ 2016–2023 年的题目只写了 interpret

> 2016 年到 2023 年的题目，第一项任务**只写了 \`interpret the chart\`，没有写 \`describe\`**。
> **题目只写了 interpret，那第一段还要不要描述图上的数据？**
> **要。** 你要解释一张图，**先得让读的人知道图上有什么数据**，不然他不知道你在解释什么。
> 2024 年起题目把 \`describe\` 也写了出来 —— **我们的分法不变，还是写成三段。**`,
  },
  {
    id: 'c61-word-budget',
    category: 'course_method',
    title: '6.1 · 起笔预算 45 / 55 / 45 词：150 词约等于 9 句话，每段 3 句',
    tag: '第6讲 · 词数分配',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      'A 150-word essay is [[about nine sentences]], so each paragraph takes [[roughly three sentences]]: three to describe, three to interpret and two or three to comment. The budget is [[45, 55 and 45 words]].',
    zhMeaning:
      '150 个词的作文大约是九句话，所以每一段写三句左右：描述三句、解释三句、评论两到三句。预算是 45、55、45 个词。',
    usageTip:
      '解释这一段最长，因为每一条原因都要写出具体的人和事 —— 哪些人、他们需要什么、什么条件发生了变化，一条原因常常就要 20 个词左右。',
    detail: `### 预算从「一句话多少词」算出来

> 英文作文里，**一个句子大约 15 到 18 个词**，150 个词大约就是**九个句子**。
> 九个句子分给三段，**每一段写三句左右**。

| 段落 | 写几句 | 每句写什么 | 计划词数 |
|---|---|---|---|
| **描述段** | 3 句 | ① 一句说这是一项**什么调查**；②③ 两句写**图上最主要的信息**和从图上**挑出来的两三个数字** | **约 45 词** |
| **解释段** | 3 句 | ① 第一句**从第一段写出的主要信息说起**，说出这些数据说明了什么；②③ 后面两句**各写一条原因** | **约 55 词** |
| **评论段** | 2–3 句 | ① 一句说图上的**哪一项值得注意、为什么值得注意，并写出图上的数字**；② 再写建议，**谁去做什么、做了以后能改善图上的哪一种情况** | **约 45 词** |
| 合计 | 约 9 句 | | **约 145 词**（在 150 上下） |

### 挑哪几个数字

> 前面讲描述段的时候已经练过：**先写一句主旨句，说出图上最主要的信息，再挑出能证明这句主旨句的数字**，不把每一项的数字都写一遍。

### 为什么解释段最长

> 每一条原因都要写出**具体的人和事** —— 是哪些人、他们需要什么、什么条件发生了变化。
> 这样写，**一条原因常常就要 20 个词左右**。

### 不先算一算的常见后果

| 现象 | 后果 |
|---|---|
| 拿到图就从第一段写起，把图上的**每个数字都写一遍** | 第一段就写到了 **60 到 70 个词** |
| 第二段写原因又写了 **50 到 60 个词** | 前两段加起来**早就超过了 100 个词** |
| 到了第三段 | **评论只剩一两句总结** |

> 这一两句如果只是**把前面写过的数据再说一遍**，就没有写出你的看法和建议 —— **第二项任务就等于没有完成。**

### 这三个数字叫什么

> 45、55、45 这三个数字，是**动笔之前给每一段定的计划词数**，我们叫它**起笔预算**。
> **它不是阅卷老师评分的比例。** 图上要写的数字多，描述段就多写几个词，评论段相应少写几个词。

### 练习时的目标词数

| 区间 | 怎么办 |
|---|---|
| **140 – 160 词** | ✅ 目标区间 |
| **超过 165 词** | ⚠️ 回头看一看，是**哪一段写得比计划长了** |`,
  },
  {
    id: 'c61-first-sentences',
    category: 'course_method',
    title: '6.1 · 每段第一句的三个句式：The bar chart shows / These figures suggest that / In my view',
    tag: '第6讲 · 句式',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[The bar chart shows what people think children gain from outdoor activities.]] [[These figures suggest that people value outdoor time mainly as a way for children to learn about the world.]] [[In my view, the last benefit deserves more attention.]]',
    zhMeaning:
      '柱状图显示人们认为孩子能从户外活动中得到什么。这些数字表明，人们看重户外时间，主要是把它当作孩子认识世界的一种方式。在我看来，最后一项好处值得更多关注。',
    usageTip:
      '第二段用 These figures 开头 —— figures 指的就是第一段写的那几个数字，所以读的人立刻知道你要开始解释第一段写的东西了。',
    detail: `### 三个固定句式

| 段 | 句式 | 作用 |
|---|---|---|
| **描述段** | \`The bar chart shows what …\` | 说清**这是一项什么调查** |
| **解释段** | \`These figures suggest that …\` | 从第一段的数字说起，说出**这些数据说明了什么** |
| **评论段** | \`In my view, …\` | 表明这是**你的看法** |

> 黑板上给了这三个英文句式 —— **每一段的第一句先把这一段要写什么说出来，后面的句子就照着计划往下写。**

### 三个句式的价值

**① \`The bar chart shows what …\`**

\`\`\`
The bar chart shows what people think children gain from outdoor activities.
\`\`\`

一句就说清了**调查的对象和内容** —— 读的人不用看图也知道图上是什么。

**② \`These figures suggest that …\`**

\`\`\`
These figures suggest that people value outdoor time
  mainly as a way for children to learn about the world.
\`\`\`

- \`These figures\` 指的就是**第一段写的那几个数字** —— 读的人立刻知道你要开始解释了
- \`suggest\` 表示这是**从数字推断出来的**，图上并没有直接写

**③ \`In my view, …\`**

\`\`\`
In my view, the last benefit deserves more attention.
\`\`\`

> 评论段写的本来就是你的看法 —— 所以第一句直接给**评价**，不要绕。

### 第三段的第一句还可以怎么写（先说为什么重要）

2018 英二（餐厅关注因素）的第三段第一句：

\`\`\`
Teamwork matters in almost every job, yet only about a third of the students
  say the course improved it.
\`\`\`

> 这一句**没有一开头就说「合作能力的比例低」**：
> **前半句先说合作为什么重要**（几乎每份工作都需要），**后半句才写出只有大约三分之一的学生说这门课提高了合作能力。**
> 先说了合作为什么重要，读的人才知道这个比例低**为什么值得评论**。

### 第四种写法：把变化本身当主语

2023 英二（健康素养折线）的第二段第一句：

\`\`\`
The steady rise, especially the faster growth after 2016,
  suggests that health knowledge has become much easier to reach.
\`\`\`

> 主语不是「这些数字」，而是**「稳步上升，尤其是 2016 年以后更快的增长」** —— 直接把第一段写的主要特点接过来。`,
  },
  {
    id: 'c61-multi-choice',
    category: 'course_method',
    title: '6.1 · 多选调查：百分比加起来超过 100%，每个数字要写 of the respondents',
    tag: '第6讲 · 读图',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      'The four percentages add up to more than 100%, so this is [[a multiple-choice survey]] in which one person may pick several items. Each figure therefore means [[the share of all respondents who mentioned that benefit]], not a share of the whole.',
    zhMeaning:
      '四个百分数加起来超过了 100%，所以这是一项多选调查，一个人可以选好几项。因此每个数字表示的是「全体受访者里有多少人选了这一项」，而不是各占一部分的份额。',
    usageTip:
      '多选调查里的四个百分比不能加在一起当成份额 —— 写的时候要交代分母是「全体受访者」。',
    detail: `### 怎么认出多选调查

> **四个百分数加起来超过了 100%** → 说明这是**多选调查**，一个人可以选好几项。

### 多选调查里的百分比表示什么

> 每个百分比说的是：**在全体受访者里，有百分之多少的人提到了这一项。**

**所以要写成 \`of the respondents\`** —— 交代清楚这些百分比的分母是全体受访者。

**⚠️ 这四个百分比不能加在一起**，当成各占一部分的份额。

### 例：2026 英二（儿童户外活动看法）

| 项目 | 比例 |
|---|---|
| 满足好奇心 | 54.60% |
| 促进观察力 | 54.50% |
| 强身健体 | 37.20% |
| 增强亲子互动 | 33.20% |
| **合计** | **179.5%** > 100% → **多选** |

### 反过来：单选调查 / 饼图

| 题型 | 特征 | 怎么写 |
|---|---|---|
| **多选调查**（条形图） | 各项加起来 **> 100%** | \`… mentioned by X% of the respondents\` |
| **单选调查 / 饼图** | 各项加起来 **= 100%** | \`its share was X%\`（**份额**，可以相加） |

### 2023 英二（健康素养）里的 3 in 4

> 第三段第一句里的 \`3 in 4\` 是**我们自己算出来的**：
> 100% − 25.4% = **74.6%**，大约是**每 4 个人里有 3 个人**。
>
> 图上给了 25.4% 的人具备基本健康素养，**剩下的人没有** —— 74.6% 就是这么来的。

### 2019 英二里的 \`doubled, though only to 2.6%\`

> 创业从 1.3% 增加到 2.6% —— **「增加了一倍」是事实**，可是它**只有 2.6%**，所以后半句用 \`though only to\` 把这两个信息都交代清楚。`,
  },
  {
    id: 'c61-comment-choice',
    category: 'course_method',
    title: '6.1 · 评论段选哪一项来评论：不是选比例最低的，而是「说得清为什么值得注意」的那一项',
    tag: '第6讲 · 评论段',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[In my view, the last benefit deserves more attention.]] [[Exploring a park together gives parents and children plenty to talk about, yet only about a third of the respondents mention it.]] [[Parents could therefore join their children outdoors more often, so that play also becomes family time.]]',
    zhMeaning:
      '在我看来，最后一项好处值得更多关注。一起在公园里探索，给了父母和孩子很多可以聊的话题，可是只有大约三分之一的受访者提到它。所以父母可以更经常地陪孩子去户外，这样玩耍也就成了家庭时光。',
    usageTip:
      '选它不是因为它的比例最低 —— 比例最低的一项，也可能只是因为大家本来就不太在意，不一定需要改变。你说得清这一项为什么值得注意，才选它来评论。',
    detail: `### 选哪一项来评论

> **比例最低的一项，不一定是最值得评论的一项。**

- 比例最低，**也可能只是因为大家本来就不太在意** → 不一定需要改变
- 选它的理由必须是：**你说得清这一项为什么值得注意**

### 例：2026 英二（儿童户外活动）

图上四项：满足好奇心 54.6%、促进观察力 54.5%、强身健体 37.2%、**增强亲子互动 33.2%**。

**我们选最后一项「增强亲子互动」来评论：**

\`\`\`
In my view, the last benefit deserves more attention.
Exploring a park together gives parents and children plenty to talk about,
  yet only about a third of the respondents mention it.
Parents could therefore join their children outdoors more often,
  so that play also becomes family time.
\`\`\`

| 句子 | 作用 |
|---|---|
| \`In my view, the last benefit deserves more attention.\` | **评价**：最后一项值得更多注意 |
| \`Exploring a park together gives parents and children plenty to talk about, yet only about a third of the respondents mention it.\` | **为什么值得注意 + 写出图上的数字**（父母和孩子一起在公园里找虫子、看树叶，就有很多话可以聊；可是只有大约三分之一的人提到它） |
| \`Parents could therefore join their children outdoors more often, so that play also becomes family time.\` | **建议**：谁做什么；\`so that\` 后面写出这样做的结果，**回答的正是图上亲子互动这一项** |

### 评论段的三步（英二版）

1. **一句说图上的哪一项值得注意**
2. **为什么值得注意，并写出图上的数字**
3. **建议：谁去做什么，做了以后能改善图上的哪一种情况**

### 第三段的最后一问

> 写完以后检查一下第三段：**它是在写你的评论，还是只是把前面的数据和原因又说了一遍？**
> 如果只是把前面又说了一遍，就把它换成**一句你对图上情况的评价**，再加**一条具体的建议，谁去做什么**。`,
  },
  {
    id: 'c61-essay-2026',
    category: 'kaoyan2_chart',
    title: '6.1 · 完整范文：2026 英二「儿童户外活动看法」（多选条形图，149 词）',
    tag: '第6讲 · 英二范文',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[Satisfying children\'s curiosity and sharpening their powers of observation top the list, each mentioned by just over half of the respondents.]] [[These figures suggest that people value outdoor time mainly as a way for children to learn about the world.]] [[Fitness ranks lower, perhaps because many families count on school PE classes for exercise.]] [[Parents could therefore join their children outdoors more often, so that play also becomes family time.]]',
    zhMeaning:
      '满足孩子的好奇心和锻炼他们的观察力排在最前面，各有略多于一半的受访者提到。强身健体和增强亲子互动紧随其后，分别是 37.2% 和 33.2%。这些数字表明，人们看重户外时间，主要是把它当作孩子认识世界的一种方式。强身健体排在后面，可能是因为很多家庭把锻炼身体这件事指望在学校的体育课上。所以父母可以更经常地陪孩子去户外。',
    usageTip:
      '前两项的比例几乎一样（54.6% 和 54.5%），都比一半多一点 —— 所以用 just over half 把这两项放在一起写，四个数字分成两组，每组写一句。',
    detail: `### 题目（2026 英二，15 分）

> Write an essay based on the chart below. In your essay, you should 1. describe and interpret the chart, and 2. give your comments. Write your answer in about 150 words.

**图**：一项关于儿童户外活动看法的调查（多选）

| 项目 | 比例 |
|---|---|
| 满足好奇心 | 54.60% |
| 促进观察力 | 54.50% |
| 强身健体 | 37.20% |
| 增强亲子互动 | 33.20% |

> 四个百分数加起来超过 100% → **多选调查**，一个人可以选好几项。

### 三段计划

| 段 | 写什么 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① 描述（3 句） | ① 一句说这是什么调查；② 前两项合一句；③ 后两项合一句 | 前两项只差 0.1 个百分点，放同一句；后两项放同一句 | 45 词 |
| ② 解释（3 句） | ① 这些数字说明了什么；② 解释排在前面的两项；③ 解释排在后面的强身健体 | 户外能看到真的虫子、植物和天气变化，屏幕上看不全；很多家庭觉得锻炼靠学校体育课就够 | 55 词 |
| ③ 评论（3 句） | ① 选「增强亲子互动」；② 为什么值得注意 + 数字；③ 建议 | 只有约三分之一的受访者提到这一项 | 45 词 |

### 全文

**第一段 · 描述（46 词）**

\`\`\`
The bar chart shows what people think children gain from outdoor activities.
Satisfying children's curiosity and sharpening their powers of observation top the list,
  each mentioned by just over half of the respondents.
Keeping children physically fit and strengthening parent-child interaction
  follow at 37.2% and 33.2%.
\`\`\`

**第二段 · 解释（56 词）**

\`\`\`
These figures suggest that people value outdoor time
  mainly as a way for children to learn about the world.
Outdoors, children come across insects, plants, and changing weather
  that no screen can fully show, so new questions and close observation come naturally.
Fitness ranks lower, perhaps because many families count on school PE classes for exercise.
\`\`\`

**第三段 · 评论（47 词）**

\`\`\`
In my view, the last benefit deserves more attention.
Exploring a park together gives parents and children plenty to talk about,
  yet only about a third of the respondents mention it.
Parents could therefore join their children outdoors more often,
  so that play also becomes family time.
\`\`\`

**合计 149 词**（46 + 56 + 47），在 140–160 之间。

### 四处值得学的地方

**① \`just over half\` 把两个几乎一样的数字合在一起**

> 前两项的比例**几乎一样，都比一半多一点** → 用 \`just over half\` 把这两项放在一起写。
> 四个数字**分成两组，每组写一句**，加上第一句，一共三句约 45 词。

**② \`These figures\` 开头接第一段的数字**

> \`figures\` 指的就是**第一段写的那几个数字**。

**③ 第二段后面两句：一句解释高的，一句解释低的**

> 一句解释**比例高的两项**（户外能看到真的虫子、植物和天气变化，屏幕上看不全）；
> 一句解释**比例低的强身健体**（很多家庭觉得锻炼靠学校体育课就够了）。

**④ \`count on\` 表示「指望、依靠」**

> \`many families count on school PE classes for exercise\` —— 很多家庭把锻炼身体这件事**指望在**学校的体育课上。`,
  },
  {
    id: 'c61-plan-2024',
    category: 'course_method',
    title: '6.1 · 2024 英二「劳动实践课收获」：原图没按大小排 → 描述前先自己分组',
    tag: '第6讲 · 真题计划',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[The bar chart shows what students at a university gained from a labor practice course.]] [[These figures suggest that students value the course mainly for what they learn by doing.]] [[Teamwork matters in almost every job, yet only about a third of the students say the course improved it.]]',
    zhMeaning:
      '柱状图显示某高校学生从劳动实践课中得到了什么。这些数字表明，学生看重这门课，主要是因为他们在动手做的过程中学到了东西。团队合作在几乎每一份工作中都很重要，可是只有大约三分之一的学生说这门课提高了他们的合作能力。',
    usageTip:
      '这一道课程不写全文，只写出三段各自的第一句 —— 每一段的第一句说出这一段要写什么，后面的句子就照着计划往下写。',
    detail: `### 图：某高校劳动实践课学生主要收获调查（多选）

| 原图顺序 | 比例 |
|---|---|
| 提升了动手能力 | 84.8% |
| 学习了相关知识 | 91.3% |
| 增强了合作能力 | 32.6% |
| 感觉到心情舒畅 | 54.4% |

### ⚠️ 原图没有按比例从高到低排列

> 所以**描述之前，我们先自己排一下顺序**：

| 分组 | 项目 | 比例 |
|---|---|---|
| **比例高的两项**（都在 80% 以上） | 学习了相关知识、提升动手能力 | 91.3% / 84.8% |
| **一半多一点** | 感觉到心情舒畅 | 54.4% |
| **只有 30% 多** | 增强了合作能力 | 32.6% |

### 三段计划

| 段 | 写什么 |
|---|---|
| ① 描述 | 一句说这是什么调查；一句写**比例高的两项**；一句写**心情舒畅和合作能力**这两项 |
| ② 解释 | 学生看中这门课，**主要是因为他们在动手做的过程中学到了东西**；合作能力这一项低，**可能是因为课上很多任务一个人就能完成**，不需要和别人配合 |
| ③ 评论 | 评论**合作能力**这一项 —— 几乎每一份工作都要和别人配合，劳动实践课本来是练习合作的好机会 → 建议老师多安排一些**要几个人一起才能完成**的任务 |

### 三段各自的第一句

\`\`\`
The bar chart shows what students at a university gained from a labor practice course.

These figures suggest that students value the course mainly for what they learn by doing.

Teamwork matters in almost every job,
  yet only about a third of the students say the course improved it.
\`\`\`

### 第三段第一句的写法值得记

> 这一句**没有一开头就说「合作能力的比例低」**：
> **前半句先说合作为什么重要**（几乎每份工作都需要），**后半句才写出只有大约三分之一的学生说这门课提高了合作能力。**
>
> 先说了合作为什么重要，读的人才知道**这个比例低为什么值得评论**。`,
  },
  {
    id: 'c61-plan-2018',
    category: 'course_method',
    title: '6.1 · 2018 英二「选餐厅的关注因素」：五项不用写五句，挑数字时要想到后两段',
    tag: '第6讲 · 真题计划',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[The pie chart shows what consumers in a city cared about most when choosing a restaurant in 2017.]] [[These figures suggest that most diners care more about the experience of eating out than about the price.]] [[In my view, restaurants that compete only on price may be missing what most diners want.]]',
    zhMeaning:
      '饼图显示 2017 年某市消费者选餐厅时最看重什么。这些数字表明，大多数外出就餐的人更看重吃饭的体验，而不是价格。在我看来，只靠价格竞争的餐厅，可能没有抓住大多数就餐者想要的东西。',
    usageTip:
      '第一段挑数字的时候，就要想好后面两段会用到哪些数字 —— 这道题第一段写了价格，第二段才能解释价格为什么排得靠后，第三段才能评论只靠降价的做法。',
    detail: `### 图：2017 年某市消费者选择餐厅时的关注因素（饼图，单选）

| 项目 | 比例 |
|---|---|
| 特色 | 36.30% |
| 服务 | 26.80% |
| 环境 | 23.80% |
| 价格 | 8.40% |
| 其他 | 4.70% |
| **合计** | **100%** → 单选，各项是份额 |

### 第一段要写五句吗？不用

| 项目 | 怎么处理 | 为什么 |
|---|---|---|
| **其他 4.7%** | ❌ **不写** | 只有 4.7%，也看不出具体是哪些因素 |
| **特色 36.3%** | ✅ 单独写一句 | 比例最高，**可是它也只有 36.3%，不到一半** |
| **服务 26.8% + 环境 23.8%** | ✅ 放在**同一句**里写 | 只差三个百分点 |
| **价格 8.4%** | ✅ **单独写一句** | **第二段和第三段都要用到价格这个数字** |

### 三段计划

| 段 | 写什么 |
|---|---|
| ① 描述 | 一句说这是什么调查；特色单独一句；服务和环境同一句；价格单独一句 |
| ② 解释 | 大多数人看中的是**菜有特色、服务好、环境好** —— 这三项加起来是 **86.9%**；价格排得靠后，**可能是因为出来吃饭的人大多本来就打算多花一点钱** |
| ③ 评论 | 只靠降价来吸引顾客的餐厅，**可能没有抓住顾客最在意的特色、服务和环境** → 建议餐厅做出一两道自己的招牌菜，让顾客有特色可选 |

### 三段各自的第一句

\`\`\`
The pie chart shows what consumers in a city cared about most
  when choosing a restaurant in 2017.

These figures suggest that most diners care more about
  the experience of eating out than about the price.

In my view, restaurants that compete only on price
  may be missing what most diners want.
\`\`\`

### 这一道最值得学的一点

> **第一段写了价格的比例，第二段才能解释价格为什么排得靠后，第三段才能评论只靠降价的做法。**
> 所以，**第一段挑数字的时候，就要想好后面两段会用到哪些数字。**`,
  },
  {
    id: 'c61-plan-2023',
    category: 'course_method',
    title: '6.1 · 2023 英二「健康素养水平」：10 个数字只写 3 个，省下的词留给第二段',
    tag: '第6讲 · 真题计划',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[The line chart shows how the share of Chinese residents with basic health literacy changed from 2012 to 2021.]] [[The steady rise, especially the faster growth after 2016, suggests that health knowledge has become much easier to reach.]] [[This progress is encouraging, but about 3 in 4 people still lack basic health literacy.]]',
    zhMeaning:
      '折线图显示 2012 到 2021 年中国居民具备基本健康素养的比例怎样变化。稳步上升，尤其是 2016 年以后更快的增长，表明健康知识变得容易获取多了。这一进步令人鼓舞，可是大约每 4 个人里还有 3 个人不具备基本健康素养。',
    usageTip:
      '图上的数字多的时候，第一段只挑几个数字写，省下来的词留给第二段去解释图上的变化 —— 第一段写到 40 词就停，比预算的 45 词少写 5 个。',
    detail: `### 图：2012–2021 年我国居民健康素养水平（折线，10 个数字）

> 图下有一条注释：**健康素养水平指的是具备基本健康素养的人在 15 到 69 岁城乡居民中所占的比例。**

比例从 2012 年的 **8.80%** 涨到 2021 年的 **25.40%**，而且 **2016 年以后每年涨得明显比以前快**。

### 第一段写进去几个数字？3 个就够

| 挑哪个 | 数字 | 为什么挑它 |
|---|---|---|
| **起点** | 2012 年 **8.80%** | 和终点一起看，说出**一共涨了多少** |
| **转折点** | 2016 年 **11.58%** | 说出**从哪一年开始变快** |
| **终点** | 2021 年 **25.40%** | — |
| 其余 7 个 | ❌ 不写 | — |

> 第一段写到 **40 个词左右就停下**，比预算的 45 个词少写 5 个 —— **省下的词留给第二段。**

### 这张图有两处要解释 → 第二段写到 60 词左右

1. **这个比例为什么一直在涨**
2. **为什么 2016 年以后涨得更快**

### 第三段

> 比例上升是好事，**可是每 4 个人里还有大约 3 个人没有达到基本健康素养** → 建议医院和社区把常见病的知识写得更短、更好懂，让更多的人看得到。

### 三段各自的第一句

\`\`\`
The line chart shows how the share of Chinese residents
  with basic health literacy changed from 2012 to 2021.

The steady rise, especially the faster growth after 2016,
  suggests that health knowledge has become much easier to reach.

This progress is encouraging, but about 3 in 4 people still lack basic health literacy.
\`\`\`

### 两个细节

**① \`3 in 4\` 是自己算出来的**

> 100% − 25.4% = **74.6%**，大约是**每 4 个人里有 3 个人**。

**② 第二段第一句的主语是「变化本身」**

> 不是 \`These figures\`，而是 \`The steady rise, especially the faster growth after 2016\` ——
> **直接把第一段写的主要特点接过来。**

### 一句话

> **图上的数字多的时候，第一段只挑几个数字写，省下来的词留给第二段，去解释图上的变化。**`,
  },
  {
    id: 'c61-essay-2019',
    category: 'kaoyan2_chart',
    title: '6.1 · 完整范文：2019 英二「本科毕业生去向」（两时点条形图，149 词）',
    tag: '第6讲 · 英二范文',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      '[[Employment remained the main choice, but its share fell from 68.1% to 60.7%.]] [[Meanwhile, the share going on to further study rose from 26.3% to 34%, and the share starting a business doubled, though only to 2.6%.]] [[These changes suggest that by 2018, more graduates saw further study as a better first step than a job.]] [[Universities could offer career advice early, so that students choose study or work for clear reasons.]]',
    zhMeaning:
      '就业仍然是主要选择，可是它的比例从 68.1% 降到了 60.7%。与此同时，升学的比例从 26.3% 升到 34%，创业的比例翻了一倍，可也只有 2.6%。这些变化表明，到 2018 年，更多毕业生把继续读书看作比就业更好的第一步。大学可以尽早提供职业指导，让学生出于清楚的理由在读书和工作之间做选择。',
    usageTip:
      '写就业的那一句用了 but —— 前半句说就业仍然是最多的选择，后半句说它的比例下降了，读的人在一句里就知道了这两个信息。',
    detail: `### 题目（2019 英二，15 分）

> 2019 年的题目第一项任务**只写了 \`interpret the chart\`**（没有 describe）—— 但第一段**照样要描述数据**，因为你要解释一张图，先得让读的人知道图上有什么。

**图**：某高校 2013 年和 2018 年本科毕业生去向统计

| 去向 | 2013 | 2018 | 变化 |
|---|---|---|---|
| 就业 | 68.1% | **60.7%** | 下降 |
| 升学 | 26.3% | **34.0%** | 上升 |
| 创业 | 1.3% | **2.6%** | 增加了一倍 |

### 三段计划

| 段 | 写什么 | 计划 |
|---|---|---|
| ① 描述 | 三项去向都在变化，要写出每一项的变化，就要写出它**两个年份的数字** → **六个数字都要写进去**，所以第一段多写几个词 | **55 词**（比预算多 10） |
| ② 解释 | 两处：**升学的比例为什么增加了** + **创业的比例虽然增加了一倍，为什么还这么低** | 55 词 |
| ③ 评论 | 只写两句：一句评价升学的人变多，一句给一条建议 | **40 词**（比预算少 5） |

> 第一段比预算多写 10 个词，第三段比预算少写 5 个词 —— 55 + 55 + 40，**三段加起来还是 150 个词左右。**

### 全文

**第一段 · 描述（54 词）**

\`\`\`
The bar chart shows what the graduates of a university did
  after graduation in 2013 and 2018.
Employment remained the main choice, but its share fell from 68.1% to 60.7%.
Meanwhile, the share going on to further study rose from 26.3% to 34%,
  and the share starting a business doubled, though only to 2.6%.
\`\`\`

**第二段 · 解释（53 词）**

\`\`\`
These changes suggest that by 2018,
  more graduates saw further study as a better first step than a job.
As competition for good jobs grows, a bachelor's degree may no longer be enough
  for the positions many students want.
Starting a business, by contrast, takes money and experience
  that few new graduates have.
\`\`\`

**第三段 · 评论（42 词）**

\`\`\`
In my view, the rise in further study is reasonable,
  but it works best as a planned choice rather than a way to delay job hunting.
Universities could offer career advice early,
  so that students choose study or work for clear reasons.
\`\`\`

**合计 149 词**（54 + 53 + 42），在 140–160 之间。

### 四处值得学的地方

**① \`but\` 把两个信息放进一句**

> \`Employment remained the main choice, but its share fell from 68.1% to 60.7%.\`
> 前半句说**就业仍然是最多的选择**，后半句说**它的比例下降了** —— 读的人在一句里就知道了这两个信息。

**② \`doubled, though only to 2.6%\`**

> 「增加了一倍」是事实，「只有 2.6%」也是事实 —— \`though only to\` 把两个都交代了。

**③ \`by contrast\` 表示下面说的是相反的情况**

> 第二句解释**升学为什么增加**，第三句用 \`by contrast\` 转到**创业为什么还这么少**。

**④ 建议里的 \`study or work\` 说的正是图上的两项**

> \`so that students choose study or work for clear reasons\` ——
> \`study\` 和 \`work\` 说的正是图上**升学**和**就业**这两项。

### 两篇的词数分配对比

| 篇目 | 第一段 | 第二段 | 第三段 | 总词数 |
|---|---|---|---|---|
| 2026 英二 | 46 | 56 | 47 | 149 |
| 2019 英二 | **54** | 53 | **42** | 149 |

> **描述多写了，评论少写了** —— 原因是这一篇图上有两个年份、三项去向，**第一段要把六个数字都写进去**。
> **总词数不变，变的只是三段之间的分配。**`,
  },
  {
    id: 'c61-practice-2025',
    category: 'course_method',
    title: '6.1 · 练习：2025 英二「老年人日常休闲活动」（多选条形图）',
    tag: '第6讲 · 练习',
    source: '6.1 两项任务、三段与起笔预算',
    enTemplate:
      'A survey of [[the main daily leisure activities of older residents in a community]] shows watching TV at 90.8%, walking at 68.3%, [[growing flowers at 34.7%]], reading at 31.8% and playing chess at 18.4%.',
    zhMeaning:
      '一项关于某社区老年人主要日常休闲活动的调查显示：看电视 90.8%、散步 68.3%、养花 34.7%、阅读 31.8%、下棋 18.4%。',
    usageTip:
      '拿这道题，照着 6.1 的五步先列出三段的计划，再写成一篇 150 词左右的作文。',
    detail: `### 图：某社区老年人主要日常休闲活动调查（多选）

| 项目 | 比例 |
|---|---|
| 看电视 | **90.8%** |
| 散步 | 68.3% |
| 养花 | 34.7% |
| 阅读 | 31.8% |
| 下棋 | 18.4% |

> 五项加起来超过 100% → **多选调查**，每个百分比是「全体受访者里多少人选了这一项」。

### 按 6.1 的步骤自己走一遍

**① 读题**：\`describe and interpret the chart\` + \`give your comments\`；约 150 词 → 写成三段。

**② 译名**（一个标签一个英文说法，全篇统一）

| 中文 | 英文 |
|---|---|
| 看电视 | \`watching TV\` |
| 散步 | \`walking\` |
| 养花 | \`growing flowers\` |
| 阅读 | \`reading\` |
| 下棋 | \`playing chess\` |

**③ 找主要特点**（用一句中文说出来）

> 提示：前两项（看电视、散步）**远远高于**后三项 —— 老年人的休闲活动**集中在家里和家门口，种类偏少**。

**④ 列三段提纲**（45 / 55 / 45）

| 段 | 要点 | 数字 / 理由 | 计划 |
|---|---|---|---|
| ① 描述 | 一句说这是什么调查 + 主旨句 + 两组数字 | 看电视 90.8%、散步 68.3% 一组；养花、阅读、下棋一组 | 45 词 |
| ② 解释 | 为什么前两项这么多、后三项这么少 | 提示：出门方便、身体条件；后三项需要场地、需要花时间学 | 55 词 |
| ③ 评论 | 选一项值得注意的来评论 + 建议 | 提示：**评论不一定要选比例最低的** —— 你说得清哪一项为什么值得注意，才选它 | 45 词 |

**⑤ 写 + 统计词数 + 自查**

> 写完统计词数：**140–160 词**为合格，超过 165 就回头找是哪一段写长了。
> 再用 6.2 的五个问题查一遍。`,
  },
  {
    id: 'c62-six-steps',
    category: 'course_method',
    title: '6.2 · 英二大作文六步成稿：读题 → 译名 → 找主要特点 → 列提纲 → 写 → 删 → 自查',
    tag: '第6讲 · 实战流程',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      'The six steps are: [[read the question and translate the labels]], [[find the main feature]], [[draw up an outline]], [[write the first draft]], [[count the words and cut]], and [[check your work with five questions]].',
    zhMeaning:
      '六步是：读题并译名、找主要特点、列提纲、写第一稿、统计词数并删词、用五个问题自查。',
    usageTip:
      '练习的时候每一篇都照这样删一遍；写过几篇以后你就知道自己常写哪些多余的词，考场上落笔的时候就不写它们。',
    detail: `### 六步

| 步 | 做什么 |
|---|---|
| **① 读题 + 译名** | 画出题目的**两项任务**，定下写三段；把**中文标签译成英文**，一个标签只用一个说法 |
| **② 找主要特点** | 用**一句中文**说出来 —— 每段都写它：描述写它、原因解释它、评论从它出发 |
| **③ 列提纲** | 每段写几句、每句写什么、用哪个数字；计划词数按 **45 / 55 / 45** 来分 |
| **④ 写** | 照着提纲写，**先把要说的意思都写出来**（第一稿允许有套话） |
| **⑤ 统计词数 + 删词** | **一段一段地统计**；超过 **165** 就删；每删一处问一句「**删掉以后推理还讲得通吗**」；删开头的套话、说两遍的句型、空的过渡句，**理由留着** |
| **⑥ 自查** | 任务、主旨句、**每个数字统计的是谁**、原因、建议 —— 五个问题查完**再统计一遍词数** |

### 两种常见的失败

| 现象 | 后果 |
|---|---|
| 一拿到题就写第一段，**写着写着描述写到了 70 到 80 个词** | 评论只剩一句 |
| 写完才发现**一共将近 200 个词** | 字已经写在答题卡上，**很难再大改** |

### 关键的一句

> **提纲已经按计划词数定好了每段写几句，所以第一稿就在 140 到 160 之间，不用删。**
> 也就是说：**删词这一步能不能省，取决于提纲列得好不好。**`,
  },
  {
    id: 'c62-step1-translate-labels',
    category: 'course_method',
    title: '6.2 · 第一步：读题定三段 + 译名（一个标签一个说法，全篇统一）',
    tag: '第6讲 · 读题',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[Young people back in their hometowns for work]] chose [[lower living costs]] and [[being closer to family]] far more often than [[more job opportunities at home]] and [[startup support]].',
    zhMeaning:
      '返乡就业青年选择「生活成本较低」和「离家人更近」的比例，远远高于「家乡就业机会增多」和「有创业扶持政策」。',
    usageTip:
      '一个标签指定一个英文说法，全篇都用它 —— 读的人才知道你说的始终是同一项。',
    detail: `### ① 读题：先读任务，因为任务决定了要写几段

> 第一项任务 \`Describe and interpret the chart\` → 写成**第一段和第二段**
> 第二项任务 \`Give your comments\` → 写成**第三段**
> \`About 150 words\` 是整篇作文的**总预算** —— 三段的词数都从这 150 个词里分出来。

### ② 译名：图上是中文，动笔之前先译

| 中文 | 英文 |
|---|---|
| 返乡就业青年 | \`young people back in their hometowns for work\` |
| 生活成本较低 | \`lower living costs\` |
| 离家人更近 | \`being closer to family\` |
| 家乡就业机会增多 | \`more job opportunities at home\` |
| 有创业扶持政策 | \`startup support\` |

> **一个标签指定一个英文说法，全篇都用它** —— 读的人才知道你说的始终是同一项。

### ③ 多选 vs 份额

| 图 | 特征 | 怎么写 |
|---|---|---|
| **多选调查** | 各项加起来 **> 100%** | \`of the respondents\` —— 每个百分比说的是**在全体受访者里有多少人选了这一项**；**不能加在一起**当成份额 |
| **单选 / 饼图** | 各项加起来 **= 100%** | \`its share\` —— 这里的百分比是**份额**，可以相加 |

### ④ 第二道题里的一个坑：比例不是数量

> 「新能源汽车占汽车保有量的比例」→ \`the share of new energy vehicles among all cars\`
> **这个数字是一个比例，不是车的数量** —— 所以后面写句子主语要用 \`share\`，**不要习惯性写成 \`the number of\`**。
>
> 写得快的时候很容易习惯性地写成 \`the number of new energy vehicles\`（车的数量）—— 这是第三道自查问题要查的东西。`,
  },
  {
    id: 'c62-step2-main-feature',
    category: 'course_method',
    title: '6.2 · 第二步：找主要特点，用一句中文说出来 —— 三段都从它出发',
    tag: '第6讲 · 读图',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[Daily-life reasons far outweigh career reasons.]] [[Lower costs matter because high rents and long commutes in big cities may make a cheaper hometown attractive.]] [[Yet, with only about a third citing job opportunities, hometowns seem to attract them mainly through low costs.]]',
    zhMeaning:
      '生活上的理由远远超过工作上的理由。生活成本重要，是因为大城市房租高、通勤时间长，这可能让生活更便宜的家乡更有吸引力。可是，只有大约三分之一的人提到就业机会，家乡吸引他们的主要还是低成本。',
    usageTip:
      '为什么现在就要找主要特点？因为第一段的主旨句写的是它，第二段要解释的是它，第三段的评论也从它出发。',
    detail: `### 为什么现在就要找它

> **第一段的主旨句写的是这个特点，第二段要解释的是这个特点，第三段的评论也从这个特点出发。**

所以找不到主要特点，三段就会各说各的。

### 例 1：返乡青年（四项条形图）

| 项目 | 比例 | 分组 |
|---|---|---|
| 生活成本较低 | 63.5% | **生活上的两项**（都在 60% 左右） |
| 离家人更近 | 58.2% | |
| 家乡就业机会增多 | 34.7% | **工作上的两项**（只有 30% 多和 20% 多） |
| 有创业扶持政策 | 21.6% | |

> **主要特点**（用一句中文说出来）：
> **因为生活上的理由回乡的青年，远多于因为工作上的理由回乡的青年。**

写成英文主旨句：

\`\`\`
Daily-life reasons far outweigh career reasons.
\`\`\`

> \`far outweigh\` 意思是**远远超过** —— 这两个词说出的就是主要特点。

### 例 2：新能源车（折线，7 个年份）

7 个年份的比例：1.8%、2.6%、3.5%、5.9%、10.2%、15.8%、21.4%

> **主要特点**：**2020 年以前比例涨得很慢，2020 年以后比例涨得很快。**

**7 个年份不用每年都写，挑三个**：

| 挑哪个 | 数字 | 为什么 |
|---|---|---|
| **起点** | 2018 年 **1.8%** | 和终点一起看，说出**一共涨了多少** |
| **转折** | 2020 年 **3.5%** | 说出**从哪一年开始变快** |
| **终点** | 2024 年 **21.4%** | — |

> 算一算：**前两年只涨了 1.7 个百分点，后四年涨了 17.9 个百分点**；21.4 ÷ 1.8 ≈ **12 倍**。

### 例 3：新闻渠道（两个饼图）

2016：电视 45%、手机网络 30%、报纸 20%、广播 5%
2024：手机网络 65%、电视 22%、报纸 6%、广播 7%

> **主要特点**：**手机网络取代了电视，成了这个城市居民最主要的新闻渠道。**

- 标题说的是「主要渠道」，**每个人只算一种** → 两年各自加起来都是 100%
- 这里的百分比**是份额**，可以写 \`its share\`
- 手机网络从 30% 到 65%，**涨了 35 个百分点**，也可以说**翻了一番还多**
- 电视从 45% 降到 22%，**差不多减少了一半**`,
  },
  {
    id: 'c62-step3-outline',
    category: 'course_method',
    title: '6.2 · 第三步：列提纲 —— 每段写几句、每句写什么、用哪个数字',
    tag: '第6讲 · 提纲',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      'Before you write, [[spend a minute or two on an outline]]: [[how many sentences each paragraph has]], [[what each sentence says]], and [[which figure from the chart it uses]]. A few Chinese keywords are enough.',
    zhMeaning:
      '动笔之前先花一两分钟列一个提纲：每一段写几句、每一句写什么、每一句用图上的哪个数字。用中文写几个关键词就够了，不用写成完整的句子。',
    usageTip:
      '150 个词大约是 9 个句子 —— 如果不先定好每一句写什么，最常见的结果就是描述写得太长，写到评论的时候词数已经用完了。',
    detail: `### 为什么要列提纲

> 150 个词，**大约是 9 个句子**。
> 如果不先定好每一句写什么，最常见的结果是：**描述写得太长，写到评论的时候词数已经用完了，评论只剩一两句。**
> **等写到答题卡上才发现，就没办法大改了。**

### 提纲怎么写

> **用中文写几个关键词就够了，不用写成完整的句子。**
> 三样东西：**每一段写几句**、**每一句写什么**、**每一句用图上的哪个数字**。

### 例：返乡青年（四项条形图）

| 段 | 句 | 写什么 | 用哪个数字 | 计划 |
|---|---|---|---|---|
| **① 描述** | 1 | **主旨句**：对哪些人的调查 + 主要特点 | — | 45 词 |
| | 2 | 生活上的两项 | **63.5%**、**58.2%** | |
| | 3 | 工作上的两项 | **34.7%**、**21.6%** | |
| **② 解释** | 1 | 为什么生活上的理由多：生活成本 | — | 55 词 |
| | 2 | 为什么生活上的理由多：家人 | — | |
| | 3 | 为什么工作上的理由少 | — | |
| **③ 评论** | 1 | 青年回乡**为什么值得评论** | — | 45 词 |
| | 2 | 回到图上：只有 30% 多的人选了就业机会 | **34.7%** | |
| | 3 | 建议：谁来做、做什么、为了改变图上的哪一项 | — | |

> 三段的计划词数加起来大约是 **145 个词**。

### ② 解释段的三条理由是怎么想出来的

**为什么生活上的理由多？**

1. **生活成本** —— 大城市房租高，上下班路上花的时间长；回到家乡挣同样多的钱，日子过得宽裕一些
2. **家人** —— 很多人的父母年纪大了，住得近才能照顾父母

**为什么工作上的理由少？**

3. **家乡收入高的岗位可能还不多**；**创业扶持政策只对打算创业的人有用**，不打算创业的人当然不会选它

### 检查每一条原因的标准

> 写原因的时候，每一条原因都要问一句：
> **它能不能说明「为什么这几项选的人多，那几项选的人少」？**

> 我们这三条原因合起来：**前两条说明了生活上的两项为什么多，第三条说明了工作上的两项为什么少。**`,
  },
  {
    id: 'c62-delete-rules',
    category: 'course_method',
    title: '6.2 · 删词：每删一处先问「删掉以后推理还讲得通吗」（185 → 156 词实例）',
    tag: '第6讲 · 删词',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[As is shown in the bar chart above]] tells the reader nothing and can go. [[There are several reasons for this phenomenon]] is an empty transition, because the next sentence already says what it explains. [[To look after them]] must stay, because it is why they want to live nearby.',
    zhMeaning:
      '「正如上图柱状图所示」什么也没告诉读者，可以删。「造成这一现象有几个原因」是空的过渡句，因为下一句已经说出了要解释的是什么。「为了照顾他们」必须留，因为这句话说的是他们为什么想住得近。',
    usageTip:
      '讲得通就删，讲不通说明删掉的是理由，要留着 —— 判断标准不是「哪一句最长」，而是「哪一句没有承担推理」。',
    detail: `### 现场：第一稿 185 词

| 段 | 实际 | 计划 | 超出 |
|---|---|---|---|
| ① 描述 | **63 词** | 45 | **+18** |
| ② 解释 | **71 词** | 55 | **+16** |
| ③ 评论 | 51 词 | 45 | +6 |
| 合计 | **185 词** | 145 | **超过 165 → 要回头删** |

### 删之前先定一条规矩

> **每删一处先问一句：删掉以后这一句的推理还讲得通吗？**
> 讲得通就删，**讲不通说明删掉的是理由，要留着。**

### 逐处删改

| # | 位置 | 删 / 改什么 | 省几个词 | 讲得通吗 |
|---|---|---|---|---|
| ① | 第一段**开头** | 删掉「As is shown in the bar chart above,」 | **8** | ✅ 它告诉了读者什么？**什么也没有** —— 读者本来就知道你写的是这张图；删掉它，主旨句的意思**一点也没少** |
| ② | 第一段**第二、三句** | 两句**同一个句型连着说了两遍** → 把两项并成一句，在两个百分比后面加 \`respectively\`（分别） | **4** | ✅ 两个百分比都在，哪一项有多少人也都在 |
| ③ | 第二段**第一句** | 删掉「There are several reasons for this phenomenon.」 | **7** | ✅ \`This phenomenon\` 指的是什么？读者要**回到前一段去找**；而下一句一开头就是 \`Lower costs matter\`，**已经说出了要解释的是哪一项** |
| ④ | 第二段**第三句** | \`many of these young people\` → 只留 \`many\`（前面说的就是这些青年）；\`parents who are getting older\` → \`aging parents\` | 约 **5–6** | ✅ 意思一样，词更少 |
| ⑤ | 第二段**第三句**末 | \`to look after them\` | — | ❌ **不能删** —— 它说的是**为什么要住在父母附近**，是为了照顾他们。删了它，读者只知道这些青年想住得近，**不知道为什么，这条原因就只剩一半** |
| ⑥ | 第二段**第四句后半** | \`perhaps because\` 后面那一长串 | — | ❌ **不能删** —— 它是整段里**唯一解释工作上的两项为什么少**的话。它最长，看上去最应该删；删了它，这一段就只解释了生活上的两项为什么多 |
| ⑦ | 第三段开头 | 删掉 \`In my opinion,\` | **3** | ✅ 评论段写的本来就是你的看法 |

### 结果

> 三段变成 **51 / 57 / 48**，一共 **156 个词** —— 在 140 到 160 之间。

### 回头看删掉了哪些

| 删掉的 | 留下的 |
|---|---|
| **没有内容的开头** | **每一条理由** |
| **连着说两遍的句型** | |
| **空的过渡句** | |
| **啰嗦的名称** | |

### 一句话

> **删开头的套话、说两遍的句型、空的过渡句、啰嗦的名称 —— 理由留着。**
> 练习的时候每一篇都照这样删一遍；**写过几篇以后你就知道自己常写哪些多余的词，考场上落笔的时候就不写它们。**`,
  },
  {
    id: 'c62-essay-hometown-final',
    category: 'kaoyan2_chart',
    title: '6.2 · 完整范文：返乡青年为什么回乡（多选条形图，约 156 词）',
    tag: '第6讲 · 英二范文',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[The bar chart shows why young people in a city returned to their hometowns for work, and daily-life reasons far outweigh career reasons.]] [[Lower costs matter because high rents and long commutes in big cities may make a cheaper hometown attractive.]] [[Career reasons rank lower, perhaps because well-paid local jobs are still scarce, and startup support only helps those planning a business.]] [[Local governments and employers should create more skilled jobs so that young people return for careers and stay.]]',
    zhMeaning:
      '柱状图显示某市返乡青年为什么回到家乡工作，而且生活上的理由远远超过工作上的理由。生活成本重要，是因为大城市房租高、通勤时间长，这可能让生活更便宜的家乡更有吸引力。工作上的理由排在后面，可能是因为收入高的本地岗位仍然很少，而创业扶持只对打算创业的人有用。地方政府和用人单位应该多设需要技术的岗位，让青年为了事业回来，并且留下来。',
    usageTip:
      '三条原因都用了留有余地的说法（may 和 perhaps），因为图上只给了百分比，没有证明这些原因。',
    detail: `### 题目

> Write an essay based on the chart below. In your essay, you should 1. describe and interpret the chart, and 2. give your comments. Write your answer in about 150 words.

**图**：某市返乡就业青年选择回乡的主要原因调查（多选）

| 项目 | 比例 |
|---|---|
| 生活成本较低 | 63.5% |
| 离家人更近 | 58.2% |
| 家乡就业机会增多 | 34.7% |
| 有创业扶持政策 | 21.6% |

> 四项加起来超过 100% → **多选调查**；每个百分比是「全体受访者里有多少人选了这一项」→ 写 \`of the respondents\`，**不能加在一起当成份额**。

### 成稿

**第一段 · 描述（约 51–57 词）**

\`\`\`
The bar chart shows why young people in a city returned to their hometowns for work,
  and daily-life reasons far outweigh career reasons.
Lower living costs and being closer to family were chosen by 63.5% and 58.2%
  of the respondents respectively,
while more job opportunities at home and startup support
  were chosen by only 34.7% and 21.6%.
\`\`\`

**第二段 · 解释（约 57 词）**

\`\`\`
Lower costs matter because high rents and long commutes in big cities
  may make a cheaper hometown attractive.
Family matters too, as many have aging parents
  and may want to live nearby to look after them.
Career reasons rank lower, perhaps because well-paid local jobs are still scarce,
  and startup support only helps those planning a business.
\`\`\`

**第三段 · 评论（约 48 词）**

\`\`\`
Returning young people bring skills and new ideas, which benefits their hometowns.
Yet, with only about a third citing job opportunities,
  hometowns seem to attract them mainly through low costs.
Local governments and employers should create more skilled jobs
  so that young people return for careers and stay.
\`\`\`

**合计约 156 词**（课程成稿 51 + 57 + 48），在 140–160 之间。

> 这份成稿是按课程的删改步骤重建的，逐段词数与原片略有出入；**删改的账目见上一张卡。**

### 六处值得学的地方

**① 主旨句 \`far outweigh\` 一词说出主要特点**

> \`Daily-life reasons far outweigh career reasons.\` —— 生活上的理由**远远超过**工作上的理由。
> **这张图没有年份，是一次调查的结果，所以用一般现在时。**

**② \`only\` 放在两个百分比前面**

> \`… were chosen by only 34.7% and 21.6%\` —— \`only\` 告诉读者**这两个百分比比较小**。

**③ 三条原因都留有余地**

> \`may\` 和 \`perhaps\` —— 因为**图上只给了百分比，没有证明这些原因**。

**④ \`respectively\` 把两句合成一句**

> \`Lower living costs and being closer to family were chosen by 63.5% and 58.2% of the respondents respectively\`
> —— 意思是「分别」：两个百分比都在，哪一项有多少人也都在。

**⑤ 评论段的第二句回到图上**

> \`Yet, with only about a third citing job opportunities, hometowns seem to attract them mainly through low costs.\`
> —— **只有 30% 多的人选了就业机会**，说明家乡吸引这些青年**主要靠的还是生活成本低**。

**⑥ 建议的 \`so that\` 接回图上的那一项**

> \`so that young people return for careers and stay\` —— 接回的正是图上**只有 30% 多的人选的「就业机会」那一项**。`,
  },
  {
    id: 'c62-five-questions-e2',
    category: 'course_method',
    title: '6.2 · 英二大作文的五个自查问题（重点查「每个数字统计的是谁」）',
    tag: '第6讲 · 自查',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      'Check five things: [[have both tasks been covered]], [[does the first sentence of paragraph one state the main feature]], [[do the figures match the chart and is it clear whom each figure describes]], [[do the reasons explain why some items are high and others low]], and [[does the suggestion say who does what to change which item]].',
    zhMeaning:
      '检查五件事：两项任务都写了吗？第一段第一句说出主要特点了吗？每个数字都和图上一样吗、每个数字统计的是谁写清楚了吗？原因能不能说明为什么这几项选的人多、那几项选的人少？建议说出了谁来做、做什么、为了改变图上的哪一项吗？',
    usageTip:
      '删的时候可能把句子删坏了，写的时候也可能把数字写错了 —— 所以删完还要对着题目和提纲再查一遍。',
    detail: `### 五个问题

| # | 问题 | 返乡青年那一篇的答案 |
|---|---|---|
| **①** | **题目的两项任务都写了吗？** | ✅ 第一段描述，第二段解释，第三段评论 —— 三段各自完成了提纲上定下的那一项 |
| **②** | **第一段第一句说出主要特点了吗？** | ✅ \`Daily-life reasons far outweigh career reasons\` —— 生活上的理由远远超过工作上的理由 |
| **③** | **每个数字都和图上的一样吗？每个数字统计的是谁，写清楚了吗？** | ✅ 四个数字都和图上一样；\`of the respondents\` 交代了**这些百分比的分母是全体受访者** |
| **④** | **原因能不能说明为什么这几项选的人多，那几项选的人少？** | ✅ 生活成本和家人这两条，解释了**多的两项**；好岗位少、创业扶持只对打算创业的人有用，解释了**少的两项** |
| **⑤** | **建议说出了谁来做、做什么、为了改变图上的哪一项吗？** | ✅ 做的人是**地方政府和用人单位**，做的事是**多设技术岗位**，\`so that\` 后面接回的是**就业机会那一项** |

### ③ 是英二最容易出错的一问

> **「每个数字统计的是谁」** —— 多选调查要写 \`of the respondents\`；饼图 / 单选要写 \`its share\`；
> **比例和数量不能混**：\`the share of new energy vehicles among all cars\`（比例）**不能写成** \`the number of new energy vehicles\`（数量）。

### 为什么要查

> **删的时候可能把句子删坏了，写的时候也可能把数字写错了。**
> 所以删完以后，还要对着题目和提纲再查一遍。

### 顺序

> 五个问题查完，**再统计一遍词数**（156 词）。
> **这五个问题加上统计词数，以后每写完一篇作文都这样查一遍。**`,
  },
  {
    id: 'c62-background-vs-change',
    category: 'course_method',
    title: '6.2 · 解释「为什么 2020 年以后突然变快」：一直都在的背景写一句，篇幅留给变了的东西',
    tag: '第6讲 · 原因段',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[Growing concern for the environment may explain part of this rise.]] [[But the sharp increase after 2020 points to practical changes.]] [[Cheaper models with longer ranges probably came onto the market.]] [[Charging points may also have spread to more neighborhoods and parking lots, so drivers worried less about running out of power.]]',
    zhMeaning:
      '环保意识的提高可能解释了这一增长的一部分。可是 2020 年以后的急剧增长指向的是一些实际的变化。续航更长的便宜车型可能已经上市。充电桩也可能已经铺到了更多小区和停车场，所以车主不再那么担心电用完。',
    usageTip:
      '「环保意识提高了」是一条原因，可是它能说明「为什么偏偏是 2020 年以后变快」吗？说明不了 —— 环保意识在 2020 年以前也在提高，是一直都有的背景。',
    detail: `### 这张图要解释的是什么

> 折线图的主要特点是：**2020 年以前比例涨得很慢，2020 年以后比例涨得很快。**
> 所以第二段要解释的是：**为什么 2020 年以后突然变快。**

### 两条候选原因，先各问一句

| 候选原因 | 能说明「为什么偏偏是 2020 年以后变快」吗？ |
|---|---|
| **环保意识提高了** | ❌ **说明不了** —— 环保意识在 2020 年以前**也在提高**，是**一直都有的背景** |
| 车更便宜了、充一次电能开得更远了、充电桩装进了小区和停车场 | ✅ **这些是 2020 年前后变了的东西** |

### 所以怎么写

> **用一个句子把背景写出来就够了，不展开；篇幅要留给 2020 年前后变了的东西。**

\`\`\`
Growing concern for the environment may explain part of this rise.
But the sharp increase after 2020 points to practical changes.
Cheaper models with longer ranges probably came onto the market.
Charging points may also have spread to more neighborhoods and parking lots,
  so drivers worried less about running out of power.
\`\`\`

- **前半句**（\`Growing concern for the environment may explain part of this rise.\`）：把**一直都在的背景**写出来，一句就够
- **\`But\`** 把重点**转到 2020 年以后的变化上**
- 后面两句写**变了的东西**：车更便宜、续航更长；充电桩铺到更多小区和停车场
- 最后用 \`so that\` / \`so\` 写出**结果**：车主不再那么担心电用完

### 一句话

> **要解释「从某一年开始变快」，就要去找「那一年前后变了的东西」** ——
> 一直在慢慢变的背景（环保意识、经济发展、观念进步）**每张图都有，写一句就够，不能解释转折点。**`,
  },
  {
    id: 'c62-essay-nev',
    category: 'kaoyan2_chart',
    title: '6.2 · 完整范文：新能源汽车占比（折线图，约 152 词）',
    tag: '第6讲 · 英二范文',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[The share of new energy vehicles among all cars in a city grew slowly at first but rapidly after 2020.]] [[It edged up from 1.8% in 2018 to 3.5% in 2020, but then climbed to 21.4% in 2024, nearly 12 times the 2018 level.]] [[Still, nearly 4 in 5 cars are conventional ones, and residents of older neighborhoods often have nowhere to charge.]]',
    zhMeaning:
      '某市新能源汽车占全部汽车的比例起初增长缓慢，2020 年以后增长迅速。它从 2018 年的 1.8% 小幅涨到 2020 年的 3.5%，然后一路涨到 2024 年的 21.4%，接近 2018 年水平的 12 倍。不过，将近五分之四的车仍然是燃油车，老小区的居民常常没有地方充电。',
    usageTip:
      'edged up 是小幅上涨，climbed 是一路往上涨 —— 用这两个动词，读的人都知道前几年涨得慢、后几年涨得快。',
    detail: `### 题目

> Write an essay based on the chart below. In your essay, you should 1. describe and interpret the chart, and 2. give your comments. Write your answer in about 150 words.

**图**：2018–2024 年某市新能源汽车占汽车保有量的比例（折线）

| 年份 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 |
|---|---|---|---|---|---|---|---|
| 比例 | **1.8%** | 2.6% | **3.5%** | 5.9% | 10.2% | 15.8% | **21.4%** |

> **7 个年份不用每年都写，挑三个**：起点 2018 年 1.8%、转折 2020 年 3.5%、终点 2024 年 21.4%。
> 前两年只涨了 **1.7 个百分点**，后四年涨了 **17.9 个百分点**；21.4 ÷ 1.8 ≈ **11.9** → \`nearly 12 times\`。

### 全文

**第一段 · 描述（约 46 词）**

\`\`\`
According to the line chart, the share of new energy vehicles among all cars
  in a city grew slowly at first but rapidly after 2020.
It edged up from 1.8% in 2018 to 3.5% in 2020,
  but then climbed to 21.4% in 2024, nearly 12 times the 2018 level.
\`\`\`

**第二段 · 解释（约 52 词）**

\`\`\`
Growing concern for the environment may explain part of this rise.
But the sharp increase after 2020 points to practical changes.
Cheaper models with longer ranges probably came onto the market.
Charging points may also have spread to more neighborhoods and parking lots,
  so drivers worried less about running out of power.
\`\`\`

**第三段 · 评论（约 51 词）**

\`\`\`
This trend is encouraging, as these cars produce far less exhaust on city streets.
Still, nearly 4 in 5 cars are conventional ones,
  and residents of older neighborhoods often have nowhere to charge.
Local authorities and property managers should therefore install chargers there,
  so that more families can make the switch.
\`\`\`

**合计约 152 词**，在 140–160 之间。

### 这一篇最值得学的一点：自查查出了一个错

**第一稿的第一句写的是：**

\`\`\`
The number of new energy vehicles in a city grew slowly at first…
\`\`\`

**自查第三问「每个数字统计的是谁」查出了问题：**

> **1.8% 和 21.4% 是比例，主语却写成了 \`the number of new energy vehicles\`，意思是「车的数量」。**
> 写得快的时候很容易习惯性地写成 \`the number of\`。

**改成：**

\`\`\`
the share of new energy vehicles among all cars
\`\`\`

> **和读题时定下的译名一样。**

### 另外三处

**① \`edged up\` / \`climbed\`**

> \`edged up\` 是**小幅上涨**，\`climbed\` 是**一路往上涨** —— 用这两个动词，读者都知道前几年涨得慢、后几年涨得快。

**② \`nearly 12 times\` 也回去核对**

> 21.4 ÷ 1.8 ≈ 11.9 → 写 \`nearly 12 times\` **没有错**。

**③ 评论段的三步**

> 先说好处（新能源车尾气少）→ 再回到图上（**将近 80% 的车还是燃油车**，老小区常常没有地方充电）→ 最后是建议（**谁来做、做什么、为了什么**）：
> \`Local authorities and property managers should therefore install chargers there, so that more families can make the switch.\`
> \`so that\` 后面接回的是**将近 80% 的燃油车**。`,
  },
  {
    id: 'c62-essay-news',
    category: 'kaoyan2_chart',
    title: '6.2 · 完整范文：居民获取新闻的渠道（两个饼图，约 153 词）',
    tag: '第6讲 · 英二范文',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      '[[In this city, the mobile internet replaced television as the main source of news between 2016 and 2024.]] [[Its share rose from 30% to 65%, more than doubling.]] [[Even older residents who once relied on TV may have learned to read news on their phones.]] [[Platforms should label the sources of news clearly, so that readers can tell reliable reports from rumors.]]',
    zhMeaning:
      '在这个城市，2016 到 2024 年间手机网络取代电视，成了最主要的新闻来源。它的份额从 30% 升到 65%，翻了一番还多。电视的份额从 45% 降到 22%，报纸从 20% 降到 6%。就连原来靠看电视获取新闻的老年居民，也可能学会了在手机上看新闻。平台应该把新闻的来源标清楚，让读者分得清哪些是可靠的报道、哪些是谣言。',
    usageTip:
      'The share of television 的主语还是「份额」，没有换成「人数」—— 饼图里的百分比是份额，各项加起来是 100%。',
    detail: `### 题目

> Write an essay based on the charts below. In your essay, you should 1. describe and interpret the charts, and 2. give your comments. Write your answer in about 150 words.

**图**：2016 年与 2024 年某市居民获取新闻的渠道（两个饼图）

| 渠道 | 2016 | 2024 |
|---|---|---|
| 电视 | **45%** | **22%** |
| 手机网络 | **30%** | **65%** |
| 报纸 | 20% | 6% |
| 广播 | 5% | 7% |

> 标题说的是「主要渠道」，**每个人只算一种** → 两年各自加起来都是 **100%**。
> 这里的百分比**是份额**，可以写 \`its share\`。

### 主要特点

> **手机网络取代了电视，成了这个城市居民最主要的新闻渠道。**

- 手机网络从 30% 到 65%，**涨了 35 个百分点**，也可以说**翻了一番还多**
- 电视从 45% 降到 22%，**差不多减少了一半**

### 提纲

| 段 | 写什么 |
|---|---|
| ① 描述 | 先写主旨句（手机网络取代电视），再写手机网络这一组数字，然后写电视和报纸这一组 |
| ② 解释 | 手机为什么取代了电视：① 手机随时在手边，新闻一发生，新闻客户端就推送到手机上；② 短视频容易看懂；③ **年纪大的人也学会了用手机看新闻** |
| ③ 评论 | 先说好处（看新闻更方便），再说问题（网上的消息不一定都核实过），最后是建议（平台把新闻的来源标清楚） |

### 全文

**第一段 · 描述（约 54 词）**

\`\`\`
In this city, the mobile internet replaced television as the main source of news
  between 2016 and 2024.
Its share rose from 30% to 65%, more than doubling.
The share of television fell from 45% to 22%, and that of newspapers from 20% to 6%.
\`\`\`

**第二段 · 解释（约 55 词）**

\`\`\`
Phones are always at hand, so news apps can push a story the moment it breaks.
Short videos are easy to follow, even for people who are not used to
  reading long articles.
Even older residents who once relied on TV may have learned to read news on their phones.
\`\`\`

**第三段 · 评论（约 44 词）**

\`\`\`
Getting news is more convenient now, but not every message online has been checked.
Platforms should label the sources of news clearly,
  so that readers can tell reliable reports from rumors.
\`\`\`

**合计约 153 词**（54 + 55 + 44），在 140–160 之间。

### 四处值得学的地方

**① 主旨句说出两年之间最大的变化**

> \`In this city, the mobile internet replaced television as the main source of news between 2016 and 2024.\`
> —— 手机网络取代电视，成了最主要的新闻来源。

**② 主语始终是「份额」**

> \`The share of television fell from 45% to 22%\` —— **主语还是份额，没有换成人数。**

**③ 第二段三条原因，每一条都写出一个具体的变化**

> 手机随时在手边；新闻客户端马上推送；短视频容易看懂；
> **最后一句说的是这几年里变了的东西** —— 原来靠看电视获取新闻的老人也换到了手机上。

**④ 建议的 \`so that\` 接回图上的 65%**

> \`so that readers can tell reliable reports from rumors\`
> —— **将近三分之二的居民靠手机网络看新闻**，新闻来源标不清楚，**受影响的人最多**。`,
  },
  {
    id: 'c62-practice-2018',
    category: 'course_method',
    title: '6.2 · 练习：2018 英二「选餐厅的关注因素」（饼图）按六步自己写一篇',
    tag: '第6讲 · 练习',
    source: '6.2 从读题到成稿：三道新题',
    enTemplate:
      'A pie chart of [[what consumers in a city cared about most when choosing a restaurant in 2017]]: specialty 36.3%, service 26.8%, environment 23.8%, price 8.4% and others 4.7%.',
    zhMeaning:
      '2017 年某市消费者选择餐厅时的关注因素（饼图）：特色 36.3%、服务 26.8%、环境 23.8%、价格 8.4%、其他 4.7%。',
    usageTip:
      '照这六步自己写一篇，写完统计词数，再用五个问题查一遍 —— 6.1 里已经给过这道题的三段计划和三个第一句。',
    detail: `### 图：2017 年某市消费者选择餐厅时的关注因素（饼图，单选）

| 项目 | 比例 |
|---|---|
| 特色 | 36.3% |
| 服务 | 26.8% |
| 环境 | 23.8% |
| 价格 | 8.4% |
| 其他 | 4.7% |

> 五项加起来正好 100% → **单选**，各项是**份额**。

### 照六步自己写

| 步 | 你要做的 |
|---|---|
| **① 读题 + 译名** | 两项任务 → 写三段；把「特色 / 服务 / 环境 / 价格」定成英文，全篇统一 |
| **② 找主要特点** | 用一句中文说出来（提示：特色、服务、环境**三项加起来 86.9%**，价格只占 8.4%） |
| **③ 列提纲** | 45 / 55 / 45；每段几句、每句写什么、用哪个数字 |
| **④ 写** | 照着提纲写第一稿 |
| **⑤ 统计词数 + 删词** | 一段一段统计；超过 165 就删；每删一处问「删掉以后推理还讲得通吗」 |
| **⑥ 自查** | 五个问题 + 再统计一遍词数 |

### 6.1 里已经给过这道题的三段计划

| 段 | 写什么 |
|---|---|
| ① 描述 | 一句说这是什么调查；**特色**单独一句（36.3%，**不到一半**）；**服务和环境**同一句（只差三个百分点）；**价格**单独一句（第二、三段都要用到） |
| ② 解释 | 大多数人看中的是**菜有特色、服务好、环境好**（合计 86.9%）；价格排得靠后，**可能是因为出来吃饭的人大多本来就打算多花一点钱** |
| ③ 评论 | 只靠降价来吸引顾客的餐厅，**可能没有抓住顾客最在意的特色、服务和环境** → 建议餐厅做出一两道自己的招牌菜 |

### 三个第一句（6.1 给过）

\`\`\`
The pie chart shows what consumers in a city cared about most
  when choosing a restaurant in 2017.

These figures suggest that most diners care more about
  the experience of eating out than about the price.

In my view, restaurants that compete only on price
  may be missing what most diners want.
\`\`\`

### 提醒

> 「其他 4.7%」**不写** —— 只有 4.7%，也看不出具体是哪些因素。
> **第一段挑数字的时候，就要想好后面两段会用到哪些数字** —— 这道题第二段要解释价格为什么靠后，第三段要评论只靠降价的做法，所以第一段**必须写价格**。`,
  },
  // ══════════════════════════════════════════════════════════════
  // 第 7 讲 · 小作文（7.1 邮件与通知 · 7.2 回信 · 7.3 介绍中国的东西）
  // ══════════════════════════════════════════════════════════════
  {
    id: 'c71-small-essay-basics',
    category: 'letter_notice',
    title: '7.1 · 小作文怎么考：100 词 / 10 分 / 两卷都考，读者是题目指定的人',
    tag: '第7讲 · 小作文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      'The short piece of writing is [[about 100 words]] and worth 10 points, and it is set in both English I and English II. Unlike the long essay, it is written for [[a reader named in the question]], such as a professor, a friend or all the students on campus.',
    zhMeaning:
      '小作文要求写 100 词左右，满分 10 分，英语一和英语二两张卷子都考。和大作文不同，它要写给题目里指定的一个读者，比如一位教授、一个朋友或者全校的同学。',
    usageTip:
      '大作文是写给阅卷人看的，小作文要写给题目里指定的一个读者 —— 所以内容要从读者那里想。',
    detail: `### 基本信息

| | 小作文（Part A） |
|---|---|
| 词数 | **约 100 词** |
| 满分 | **10 分** |
| 卷子 | **英语一、英语二都考** |

### 考的是什么

| 卷子 | 2010–2023 | 2024 起 |
|---|---|---|
| **英语一** | 有 **4 年考的是通知**，其余年份写书信和邮件 | **连续 3 年都是读一封来信、写一封回信**（回信也是邮件） |
| **英语二** | **只考过一次通知**（2015 年），其余都是书信和邮件 | 邮件 / 回信 |

> 所以**邮件和通知，两种都要会写**。

### 和大作文最大的不同

> 大作文是写给**阅卷人**看的；小作文要写给**题目里指定的一个读者** ——
> 比如一位教授、一个朋友、或者全校的同学。

### 题目只有一两句话，这一百个词写什么

> 题目常常只有一两句话，那这一百个词里要写哪些内容？开头写什么、结尾写什么、用什么口气来写？
> **答案都要从读者那里想。**

### 这一节用七道题来练

> 每一道题都**先站在读者的位置想一想**：他读完要知道什么、要做什么，然后再写成英文。`,
  },
  {
    id: 'c71-three-questions',
    category: 'letter_notice',
    title: '7.1 · 拿到小作文题先问三个问题：写给谁 / 为什么写 / 读者读完要知道什么要做什么',
    tag: '第7讲 · 方法',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[Who is the reader and what is my relationship with them?]] That decides the salutation and the tone. [[Why am I writing?]] That decides the first sentence. [[What does the reader need to know, and what does the reader need to do?]] The first goes in the middle, the second at the end.',
    zhMeaning:
      '写给谁、读者是谁、和我是什么关系？这决定了信里怎么称呼他、用什么口气。为什么写、我写这封信是要读者做什么？这决定了第一句写什么。读者读完要知道什么、要做什么？要知道的写在中间，要做的写在结尾。',
    usageTip:
      '题目只列了一项任务，信里要写的内容却不止一项 —— 要写哪些内容，要从读者那里想。',
    detail: `### 为什么必须从读者那里想

以 2022 英一（邀请教授组队）为例：

> 题目要你做的**只有一项**：邀请他组队。
> 很多同学拿到这道题就只写三句：「我邀请您组队来参赛，希望您能来，期待您的回复。」

**这位教授读完这封信能不能给你答复？不能。** 因为他还有一串问题要回过头来问你：

| 教授要问的问题 | 信里必须回答的 |
|---|---|
| 这是个什么比赛？ | 比赛做什么 |
| 什么时候办？在哪里？ | 时间、地点 |
| 一支队伍几个人？ | 人数 |
| 住宿费谁出？ | 我们提供什么 |
| 为什么请我？ | 理由 |
| 我要在几号之前回复你？ | 截止日期 |

> 信里不回答这些问题，教授就**决定不了来还是不来**，只能写信回来再问你 —— 你的邀请就**没有得到答复**。

> **题目只列了一项任务，信里要写的内容却不止一项。要写哪些内容，要从读者那里想。**

### 三个问题

| # | 问题 | 决定了什么 |
|---|---|---|
| **①** | **写给谁？读者是谁？和我是什么关系？** | **称呼**和**口气** |
| **②** | **为什么写？我写这封信是要读者做什么？** | **第一句**写什么 |
| **③** | **读者读完要知道什么、要做什么？** | **要知道的写在中间，要做的写在结尾** |

### 用这三个问题问一遍「邀请教授组队」

| 问题 | 答案 |
|---|---|
| ① 写给谁？ | 一位英国大学的教授，**他不认识你** → 口气要**正式**，开头还要**先说清你是谁** |
| ② 为什么写？ | 邀请他组队来参赛 → **这是第一段要说的** |
| ③ 他读完要知道什么？ | 比赛做什么、什么时候、在哪里办、一队几个人、为什么请他、我们提供什么 |
| ③ 他要做什么？ | **回复你来还是不来** → 结尾请他在**某一天之前答复** |

### 写完以后用一个问题检查自己

> **读者读完还要回过头来问你什么吗？**
> 如果他还要问，就是你漏写了，**把它补上**。`,
  },
  {
    id: 'c71-email-invite-professor',
    category: 'letter_notice',
    title: '7.1 · 完整邮件：2022 英一「邀请教授组队参赛」（正式口气）',
    tag: '第7讲 · 邮件范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[I am Li Ming, a member of the organizing committee of the International Innovation Contest.]] [[I am writing to invite you to organize a team for the contest, which will be held at our university from May 10th to 14th.]] [[Your university\'s strong record in this field would make your team a valuable part of the contest.]] [[Could you let me know by March 31st whether you can join us?]]',
    zhMeaning:
      '我是李明，国际创新大赛组委会的一员。我写信是想邀请您为这次比赛组织一支队伍，比赛将于 5 月 10 日至 14 日在我校举办。贵校在这一领域的突出成绩，会让您的队伍成为比赛中很有价值的一部分。您能在 3 月 31 日之前告诉我您能否参加吗？',
    usageTip:
      'I am / I am writing 都写成完整形式，不缩写成 I\'m —— 写给不认识的教授，完整形式更正式。Could you 是礼貌地请对方做事的问法。',
    detail: `### 题目（2022 英一，10 分）

> Write an email to a professor at a British university, inviting him to organize a team to take part in the International Innovation Contest held at your university. Write about 100 words. Do not use your own name. Use Li Ming instead.

### 读者要问的六个问题 → 信里六处回答

| 教授会问 | 信里哪一句回答 |
|---|---|
| 你谁？ | \`I am Li Ming, a member of the organizing committee…\` |
| 什么事？ | \`I am writing to invite you to organize a team…\` |
| 什么时候、在哪里？ | \`…which will be held at our university from May 10th to 14th.\` |
| 比赛做什么、几个人？ | \`Teams of up to five students will design solutions to real problems in clean energy.\` |
| 为什么请我？ | \`Your university's strong record in this field would make your team a valuable part of the contest.\` |
| 住宿谁出？ | \`We will cover hotel costs for the whole team.\` |
| 几号前回复？ | \`Could you let me know by March 31st whether you can join us?\` |

### 全文

\`\`\`
Dear Professor,

I am Li Ming, a member of the organizing committee of the International Innovation Contest.
I am writing to invite you to organize a team for the contest,
  which will be held at our university from May 10th to 14th.

Teams of up to five students will design solutions to real problems in clean energy.
Your university's strong record in this field would make your team a valuable part of the contest.
We will cover hotel costs for the whole team.

Could you let me know by March 31st whether you can join us?

Sincerely,
Li Ming
\`\`\`

### 四处值得学的地方

**① 开头先说「我是谁」，再说「为什么写」**

> \`I am Li Ming, a member of the organizing committee of the International Innovation Contest.\`
> \`I am writing to invite you to organize a team for the contest, which will be held at our university from May 10th to 14th.\`
>
> **教授读完头两句，就知道是谁写的信、要他做什么、比赛在哪几天举办。**

**② \`up to five\` = 最多五个人**

**③ \`cover hotel costs\` = 承担住宿费**

> 他要带学生从英国飞过来，**住宿谁来付钱，是他一定会问的**。

**④ 结尾给一个日期**

> \`Could you let me know by March 31st whether you can join us?\`
> 有了这个日期，**他知道几号之前要回你，你也才知道什么时候能定下参赛名单。**

### 口气：正式

| 元素 | 写法 |
|---|---|
| 称呼 | \`Dear Professor\`（题目没有给教授的名字） |
| 动词 | \`I am\` / \`I am writing\` —— **完整形式，不缩写成 \`I'm\`** |
| 请求 | \`Could you …?\` —— 礼貌地请对方做事 |
| 结束语 | \`Sincerely\` |
| 署名 | \`Li Ming\`（题目指定） |`,
  },
  {
    id: 'c71-email-food-festival',
    category: 'letter_notice',
    title: '7.1 · 完整邮件：2022 英二「校园美食节」（写给一群人，热情口气）',
    tag: '第7讲 · 邮件范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[I am writing to invite you to our campus food festival, which will be held on the central square from 11am to 3pm on Saturday, May 18th.]] [[Entry is free, and most dishes cost under 10 yuan.]] [[You are also welcome to run a stall and share a dish from your own country.]] [[If you would like a stall, please reply to this email by May 10th.]]',
    zhMeaning:
      '我写信邀请你们参加我们的校园美食节，时间是 5 月 18 日星期六上午 11 点到下午 3 点，地点在中心广场。入场免费，大多数菜不到 10 元钱。也欢迎你们摆一个摊位，分享一道你们自己国家的菜。如果你们想摆摊，请在 5 月 10 日之前回复这封邮件。',
    usageTip:
      '要不要花钱，是留学生很可能会问的问题 —— Entry is free 这一句就回答了他。',
    detail: `### 题目（2022 英二，10 分）

> Suppose you are planning a campus food festival. Write an email to the international students in your university to introduce the food festival and invite them to participate. Write about 100 words.

> 这一次题目列了**两项任务**：介绍美食节 + 邀请他们参加。

### 三个问题

| 问题 | 答案 |
|---|---|
| ① 写给谁？ | **不是一个人，是全校的国际学生，一群人** → 称呼写 \`Dear International Students\`；口气要**热情**，时间地点要写清楚；他们很多人不认识你，所以**开头也要先说你是谁** |
| ② 为什么写？ | 介绍美食节，**请他们来参加** |
| ③ 他们读完要知道什么？ | **几号几点、在哪里、有什么吃的、要不要花钱、除了来吃还能怎么参加** |
| ③ 他们要做什么？ | 想来摆摊的同学，**要在几号之前告诉你** |

### 全文

\`\`\`
Dear International Students,

I am Li Ming from the Student Union.
I am writing to invite you to our campus food festival,
  which will be held on the central square from 11am to 3pm on Saturday, May 18th.

Students from more than 20 provinces will cook dishes from their hometowns,
  such as dumplings, hot pot and rice noodles.
Entry is free, and most dishes cost under 10 yuan.
You are also welcome to run a stall and share a dish from your own country.

If you would like a stall, please reply to this email by May 10th.

Sincerely,
Li Ming
\`\`\`

### 三处值得学的地方

**① 第一段把时间地点一起写出来**

> \`…which will be held on the central square from 11am to 3pm on Saturday, May 18th.\`
> **时间、地点用 \`which\` 接在邀请后面**，一句话交代完。

**② \`Entry is free\` 回答「要不要花钱」**

> 要不要花钱，是留学生很可能会问的问题 —— 这一句就回答了他。

**③ 结尾告诉读者下一步做什么**

> \`If you would like a stall, please reply to this email by May 10th.\`
> —— **想来摆摊的，在 5 月 10 日之前回复。**

### 口气：写给一群不认识的同学

| 元素 | 写法 |
|---|---|
| 称呼 | \`Dear International Students\`（一群人） |
| 开头 | 先说我是谁（\`I am Li Ming from the Student Union.\`） |
| 结束语 | \`Sincerely\` |`,
  },
  {
    id: 'c71-email-jack-survey',
    category: 'letter_notice',
    title: '7.1 · 完整邮件：2024 英二「和 Jack 商量调查计划」（写给朋友，随和口气）',
    tag: '第7讲 · 邮件范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[I\'ve worked out a plan for our survey on the old houses in the ancient town, and I\'d like to know what you think.]] [[On Saturday morning, we could photograph the houses along the two main streets.]] [[Do you think two days are enough? Is there anyone else we should interview?]] [[Please let me know by Thursday so that I can book our train tickets.]]',
    zhMeaning:
      '我已经为我们在古镇老房子的调查定了一个计划，想听听你的想法。星期六上午我们可以拍下两条主街上的房子。你觉得两天够吗？还有什么人我们应该采访吗？请在星期四之前告诉我，这样我好订火车票。',
    usageTip:
      'so that 后面写的是「为什么要他在周四之前回复」—— 你要订火车票。他知道了理由，更愿意按时回你。',
    detail: `### 题目（2024 英二，10 分）

> Suppose you and Jack are going to do a survey on the protection of old houses in an ancient town. Write him an email to put forward your plan and ask for his opinion. Write about 100 words.

### 三个问题

| 问题 | 答案 |
|---|---|
| ① 写给谁？ | **Jack，和你一起做调查的伙伴** → 你们是朋友，**口气可以随和**，像两个人在商量；**不用介绍自己**，因为他认识你 |
| ② 为什么写？ | 告诉他你的计划，**问他的意见** |
| ③ 他要知道什么？ | **计划本身** —— 什么时候去、每一步做什么 |
| ③ 他要做什么？ | **给意见** → 所以你要**问具体的问题**，他才知道该回答什么；还要告诉他**最晚哪一天回复** |

### ⚠️ 只写一句 What do you think? 是不够的

> 如果只写一句 \`What do you think?\` —— **他不知道你想听他对哪一方面的意见。**
> 所以结尾要问**两个具体的问题**。

### 全文

\`\`\`
Dear Jack,

I've worked out a plan for our survey on the old houses in the ancient town,
  and I'd like to know what you think.

On Saturday morning, we could photograph the houses along the two main streets.
In the afternoon, we could interview residents about how they repair and use their homes.
On Sunday, we would write up a short report.

Do you think two days are enough?
Is there anyone else we should interview?
Please let me know by Thursday so that I can book our train tickets.

Best wishes,
Li Ming
\`\`\`

### 四处值得学的地方

**① 第一句直接说写信的目的，不介绍自己**

> \`I've worked out a plan for our survey …, and I'd like to know what you think.\`
> —— 写给 Jack，**他认识你**，所以第一句直接说目的。

**② \`we could\` 是商量的口气**

> \`we could\` 的意思是「**我们可以这样做**」—— 这是我的想法，**你可以改**。

**③ 结尾问两个具体的问题**

> \`Do you think two days are enough?\` / \`Is there anyone else we should interview?\`
> —— **具体的问题**他才知道该回答什么。

**④ \`so that\` 给出理由**

> \`Please let me know by Thursday so that I can book our train tickets.\`
> \`so that\` 后面写的是**为什么要他在周四之前回复** —— 你要订火车票。
> **他知道了理由，更愿意按时回你。**

### 口气：写给朋友

| 元素 | 写法 |
|---|---|
| 开头 | **不介绍自己**，直接说目的 |
| 动词 | \`I've\` / \`I'd\` —— **缩写可以用** |
| 商量 | \`we could\` |
| 结束语 | \`Best wishes\`（**不是 Sincerely**） |`,
  },
  {
    id: 'c71-email-recommendation',
    category: 'letter_notice',
    title: '7.1 · 完整邮件：请王教授写推荐信（请人帮忙的写法）',
    tag: '第7讲 · 邮件范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[I am Li Ming, a student in your Principles of Economics class last year.]] [[I am writing to ask whether you would be willing to write a recommendation letter for my application to a summer exchange program in Canada.]] [[The letter needs to be submitted online by April 15th.]] [[If you agree, I will send you my transcript and the research paper I wrote for your class.]]',
    zhMeaning:
      '我是李明，去年上过您的《经济学原理》课。我写信是想问您是否愿意为我的加拿大暑期交换项目申请写一封推荐信。这封推荐信需要在 4 月 15 日之前在线提交。如果您同意，我会把我的成绩单和我为您那门课写的论文发给您。',
    usageTip:
      'whether you would be willing to 是请人帮忙的问法，给对方留了说不的余地；请人帮忙，最后要谢他一句。',
    detail: `### 题目

> Write an email to Professor Wong, who taught you economics last year, asking him to write a recommendation letter for your application to a summer exchange program. Write about 100 words.

> 这道题的任务**又只列了一项**：请他写推荐信。

### 三个问题

| 问题 | 答案 |
|---|---|
| ① 写给谁？ | **教过你的教授** —— 他教过的学生很多，**不一定记得你** → 口气要**正式**，开头**提醒他你是谁、上过他的哪门课** |
| ② 为什么写？ | 请他帮一个忙：写推荐信 |
| ③ 他要知道什么？ | **申请的是什么项目、为什么请他写、怎么交、几号截止** |
| ③ 他要做什么？ | 答应，然后写 → **你主动说会给他什么材料**，他写起来就容易 |

### 全文

\`\`\`
Dear Professor Wong,

I am Li Ming, a student in your Principles of Economics class last year.
I am writing to ask whether you would be willing to write a recommendation letter
  for my application to a summer exchange program in Canada.

The program focuses on development economics,
  a field I became interested in through your course.
The letter needs to be submitted online by April 15th.

If you agree, I will send you my transcript and the research paper I wrote for your class.

Thank you for considering my request.

Sincerely,
Li Ming
\`\`\`

### 四处值得学的地方

**① 开头提醒他你是谁**

> \`I am Li Ming, a student in your Principles of Economics class last year.\`
> —— **他不一定记得你**，所以要说清你是谁、上过他的哪门课。

**② \`whether you would be willing to\` 是请人帮忙的问法**

> \`I am writing to ask whether you would be willing to write a recommendation letter…\`
> **给对方留了说不的余地** —— 比 \`Please write me a recommendation letter\` 礼貌得多。

**③ 截止日期必须写**

> \`The letter needs to be submitted online by April 15th.\`
> **截止日期写出来，他才知道最晚哪一天要把信写好。**

**④ 最后一句主动给材料 + 谢一句**

> \`If you agree, I will send you my transcript and the research paper I wrote for your class.\`
> —— 这是**他的下一步**：他只要答应，写信要用的材料由你来准备。
> \`Thank you for considering my request.\` —— **请人帮忙，最后要谢他一句。**

### 一句话

> 请人帮忙的信，**三件事必须写清**：请他做什么、为什么请他、**几号之前要**。
> 再加一件：**你能提供什么** —— 让对方觉得答应你不会太麻烦。`,
  },
  {
    id: 'c71-notice-research-assistant',
    category: 'letter_notice',
    title: '7.1 · 完整通知：2023 英一「招研究助手」（职责与要求分开写）',
    tag: '第7讲 · 通知范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[Professor Smith is looking for a student assistant for a research project on campus sports activities.]] [[The assistant will hand out questionnaires, record how many students use the sports facilities, and help analyze the data.]] [[Applicants should be full-time students who are interested in sports and can use Excel.]] [[If you are interested, please send a short resume to Li Ming at the Sports Science Office, Room 305 by March 10th.]]',
    zhMeaning:
      '史密斯教授正在为一项校园体育活动研究项目招一名学生助手。助手要发放问卷、记录有多少学生使用体育设施，并帮助分析数据。申请人应是在读学生，对体育感兴趣，会用 Excel。如果你有兴趣，请在 3 月 10 日之前把一份简短的简历发给体育科学办公室 305 室的李明。',
    usageTip:
      '职责和要求各写一段 —— 读者就能分开看：看职责判断这些事自己做不做得了，看要求判断自己符不符合。',
    detail: `### 题目（2023 英一，10 分）

> Write a notice to recruit a student for Professor Smith's research project on campus sports activities. Specify the duties and requirements of the job. Write about 100 words. Use Li Ming as the signature.

### 通知和邮件最大的不同

> **写给所有看到它的同学 —— 你不知道谁会读到这则通知。**
> 所以**没有一个具体的收信人**：
> - **不写 \`Dear\`**（没有称呼）
> - **不写 \`I am writing\`**（没有「我」）
> - **开头换成一个标题** —— 路过的人看到标题，就知道这则通知是在招人
> - **标题下面靠左写发布日期** —— 这是一种常见的写法

### 三个问题

| 问题 | 答案 |
|---|---|
| ① 写给谁？ | **所有看到它的同学** → 没有收信人，**有标题、没有称呼** |
| ② 为什么写？ | **招一名研究助手** → 这是第一句要说的 |
| ③ 读者要知道什么？ | 被招上要做什么（**职责**）；想报名的人要具备什么（**要求**）；每周要花多少时间 |
| ③ 读者要做什么？ | **怎么报名、几号截止** —— 这一项题目没写，读者却一定要知道 |

### 全文

\`\`\`
Research Assistant Wanted
March 1st

Professor Smith is looking for a student assistant
  for a research project on campus sports activities.

The assistant will hand out questionnaires,
  record how many students use the sports facilities,
  and help analyze the data.
The job takes about six hours a week this semester.

Applicants should be full-time students
  who are interested in sports and can use Excel.
Good communication skills would be an advantage.

If you are interested, please send a short resume to Li Ming
  at the Sports Science Office, Room 305 by March 10th.

Li Ming
\`\`\`

### 四处值得学的地方

**① 标题的写法**

> \`Research Assistant Wanted\` —— 意思是「招研究助手」，**招人的告示常用这种写法**。

**② 第一句就说「谁在做什么」**

> \`Professor Smith is looking for a student assistant for a research project on campus sports activities.\`

**③ 职责和要求分开写，主语也分开**

| 段落 | 主语 | 内容 |
|---|---|---|
| **职责** | \`The assistant\`（被招上的助手） | 发放问卷、记录使用体育设施的学生人数、帮助分析数据；每周约六小时 |
| **要求** | \`Applicants\`（报名的人） | 在读学生、对体育感兴趣、会用 Excel |

> **职责和要求各写一段，读者就能分开看**：看职责，判断这些事自己做不做得了；看要求，判断自己符不符合。

**④ \`would be an advantage\`**

> 意思是「**有这个能力更好，没有也可以报名**」。

### 通知和邮件的不同，都是因为读者不同

| | 邮件 | 通知 |
|---|---|---|
| 读者 | **一个具体的收信人** | **所有看到它的人** |
| 开头 | 称呼 + 第一句说目的 | **标题 + 日期**，第一句说谁在做什么 |
| 中间 | 他要知道的 | **读者去行动要知道的** |
| 结尾 | 他下一步做什么 | **怎么报名 / 有问题找谁** |
| 落款 | 题目指定的署名 | 题目指定的署名 |`,
  },
  {
    id: 'c71-notice-library',
    category: 'letter_notice',
    title: '7.1 · 完整通知：2016 英一「欢迎新留学生用图书馆」（结尾不是报名）',
    tag: '第7讲 · 通知范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[The library is open from 8am to 10pm every day.]] [[To borrow books, please bring your student ID card to the front desk on the first floor.]] [[Each student may borrow up to 10 books for one month.]] [[If you have any questions, our staff at the front desk will be glad to help.]]',
    zhMeaning:
      '图书馆每天从上午 8 点开到晚上 10 点。要借书，请带学生证到一楼前台。每名学生最多可借 10 本，借期一个月。英文书和安静自习室在三楼。如果你有任何问题，前台的工作人员很乐意帮忙。',
    usageTip:
      '结尾写什么，要看读者读完要做什么 —— 不是每一则通知都写报名；这一则读者不用报名，结尾写「有问题可以去找谁」。',
    detail: `### 题目（2016 英一，10 分）

> Suppose you are a librarian in your university. Write a notice of about 100 words providing the newly enrolled international students with relevant information about the library.

> 题目只说 \`relevant information\`（有关的信息），**没说是哪些信息**。

### 三个问题

| 问题 | 答案 |
|---|---|
| ① 写给谁？ | **新来的国际学生** —— 他们对这个图书馆还什么都不知道 → 口气**友好**，信息**清楚** |
| ② 为什么写？ | 欢迎他们，介绍图书馆 |
| ③ 他们要知道什么？ | **几点开门、怎么借书、要带什么证件、能借几本、借多久、英文书在哪里** |
| ③ 他们要做什么？ | **不是报名** —— 读者不用报名 → 结尾写「**有问题可以去找谁**」 |

### 全文

\`\`\`
Welcome to the University Library
September 5th

The University Library would like to welcome all newly enrolled international students
  and share some basic information.

The library is open from 8am to 10pm every day.
To borrow books, please bring your student ID card to the front desk on the first floor.
Each student may borrow up to 10 books for one month.
English books and quiet study rooms are on the third floor.

If you have any questions, our staff at the front desk will be glad to help.

Li Ming
\`\`\`

### 两处值得学的地方

**① 中间几句的顺序 = 留学生用图书馆的顺序**

> 什么时候去（8am–10pm）→ 到了怎么借书（带学生证到一楼前台）→ 能借多少（10 本、一个月）→ 书在哪里（英文书在三楼）。
> **按读者实际会经历的顺序写**，他读一遍就记住了。

**② 结尾不是报名**

> \`If you have any questions, our staff at the front desk will be glad to help.\`
> **结尾写的，是读者下一步要做的事** —— 这一则不是报名，而是**有问题去前台问**。
>
> **所以结尾写什么，要看读者读完要做什么，不是每一则通知都写报名。**`,
  },
  {
    id: 'c71-notice-swimming-pool',
    category: 'letter_notice',
    title: '7.1 · 完整通知：游泳馆关闭维修（按读者会问的顺序写 + 一句致歉）',
    tag: '第7讲 · 通知范文',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      '[[The campus swimming pool will be closed for repairs from June 1st to June 30th.]] [[During this time, students can swim at the city sports center for half price by showing their student ID cards.]] [[All swimming cards will be extended by one month, so you do not need to do anything.]] [[We apologize for any inconvenience.]]',
    zhMeaning:
      '校园游泳馆将于 6 月 1 日至 6 月 30 日关闭维修。在此期间，学生凭学生证可以在市体育中心半价游泳。校园健身房和室外球场照常开放。所有游泳卡将延长一个月，你不需要做任何事。由此带来的不便，我们深表歉意。',
    usageTip:
      '通知的中间按读者会问的顺序写，一个问题回答一句；给同学们添了麻烦，所以通知里写一句致歉。',
    detail: `### 题目

> Suppose the swimming pool on your campus will be closed for repairs next month. Write a notice on behalf of the sports center to inform students of the closure. Write about 100 words. Use Sports Center as the signature.

### 先站在读者的位置想一想

> 平时去游泳的同学看到这则通知，**会先问什么？**

| 顺序 | 他会问 | 信里怎么答 |
|---|---|---|
| 1 | 几号关、几号再开？ | \`from June 1st to June 30th\` |
| 2 | 这一个月我去哪里游泳？ | 市体育中心半价；校园健身房和室外球场照常开放 |
| 3 | 我办的游泳卡这一个月用不了怎么办？ | **所有游泳卡延长一个月，你不需要做任何事** |
| 4 | 还有别的问题可以找谁？ | 体育中心办公室 102 室 |

> **通知的中间就按他问的顺序写，一个问题回答一句。**

### 全文

\`\`\`
Swimming Pool Closed for Repairs
May 20th

The campus swimming pool will be closed for repairs from June 1st to June 30th.

During this time, students can swim at the city sports center for half price
  by showing their student ID cards.
The campus gym and outdoor courts will remain open as usual.
All swimming cards will be extended by one month,
  so you do not need to do anything.

We apologize for any inconvenience.
If you have questions, please visit the sports center office in room 102.

Sports Center
\`\`\`

### 两处值得学的地方

**① \`so you do not need to do anything\`**

> 游泳卡自动延长一个月 —— **读者不用跑一趟办手续**，这一句直接写出来，省掉一堆问题。

**② 一句致歉**

> \`We apologize for any inconvenience.\`
> 游泳馆关门一个月，**给同学们添了麻烦，所以通知里写一句致歉。**

### 落款照题目

> 题目指定署名 \`Sports Center\` → 落款就写 \`Sports Center\`。
> **署名一律照当年题目的要求写。**`,
  },
  {
    id: 'c71-email-vs-notice',
    category: 'letter_notice',
    title: '7.1 · 邮件和通知的格式、语气总表（附 2015 英二练习）',
    tag: '第7讲 · 方法',
    source: '7.1 邮件与通知：三个问题',
    enTemplate:
      'An email has [[one reader]], so it opens with a salutation and a first sentence that states the purpose. A notice is for [[everyone who sees it]], so it opens with [[a title and a date]], and the first sentence says who is doing what.',
    zhMeaning:
      '邮件有一个收信人，所以先写称呼，第一句说写信的目的。通知写给所有人，所以先写标题和日期，第一句说谁在做什么。',
    usageTip:
      '用什么口气，看你和读者的关系：给不认识的人写、请人帮忙，用 could / would 和完整形式；写给朋友可以随和；通知陈述安排，把信息说清楚。',
    detail: `### 拿到题以后的做法

> **先问自己三个问题**：写给谁（决定称呼和口气）；为什么写（决定第一句）；读者读完要知道什么、要做什么（决定中间和结尾）。

### 邮件

\`\`\`
称呼
（写给不认识的人：先说我是谁）
第一句：说写信的目的
中间：他要知道的
结尾：他下一步做什么
结束语 + 署名
\`\`\`

| 元素 | 写给不认识的人 / 请人帮忙 | 写给朋友 |
|---|---|---|
| 开头 | **先说我是谁**，再说目的 | **直接说目的**，不介绍自己 |
| 动词 | \`I am\` / \`I am writing\`（完整形式） | \`I've\` / \`I'd\`（缩写） |
| 请求 | \`Could you …?\` / \`would you be willing to …?\` | \`we could\` / \`try\` |
| 结束语 | \`Sincerely\` | \`Best wishes\` |
| 署名 | 题目指定的 | 题目指定的 |

### 通知

\`\`\`
标题
日期（靠左）
第一句：谁在做什么
中间：读者去行动要知道的
结尾：怎么报名 / 有问题找谁
落款：题目指定的署名
\`\`\`

> **通知和邮件的这些不同，都是因为读者不同** —— 没有收信人，所以有标题、没有称呼；读者自己决定要不要报名，所以做什么、要什么人、怎么报名都要写清楚。

### 用什么口气，看你和读者的关系

| 关系 | 口气 |
|---|---|
| **给不认识的人写、请人帮忙** | \`could\`、\`would\`、**完整形式** |
| **写给朋友** | 可以随和，用缩写 |
| **通知（陈述安排）** | **把信息说清楚** |

### 写完以后用一个问题检查自己

> **读者读完还要回过头来问你什么吗？**
> 如果他还要问，就是你漏写了，**把它补上**。

### 练习：2015 英二

> 学校要给高中生办一个夏令营，题目要你写一则通知，**介绍夏令营的活动、招募志愿者**。

**拿到这道题，先把三个问题的答案列出来：**

| 问题 | 你要填的 |
|---|---|
| ① 这则通知写给谁？ | |
| ② 为什么写？ | |
| ③ 读者读完要知道什么、做什么？ | |

**然后再动笔写。**`,
  },
  {
    id: 'c72-reply-basics',
    category: 'letter_notice',
    title: '7.2 · 回信：英一 2024–2026 连续三年，题目只写 write a reply，要回应的地方全在来信里',
    tag: '第7讲 · 回信',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      'The question says only [[write him a reply]], so what you must answer is [[written in the incoming letter, not in the question]]. If even one point is left unanswered, [[the reply has not completed the task]], however flawless the grammar is.',
    zhMeaning:
      '题目只说「给他写一封回信」，所以你要回答什么都写在来信里，不在题目里。只要有一处没有回答，这封回信就没有完成题目的任务 —— 句子写得再没有语法错误，也补不上漏掉的那一处。',
    usageTip:
      '回信的格式和语气和上一节的邮件一样；不同的是：邮件的任务写在题目里，回信的任务写在来信里。',
    detail: `### 考情

> **英语一的小作文，2024 年、2025 年、2026 年连着三年，考的都是读一封来信再写一封回信。**

### 和邮件的区别

| | 邮件 | 回信 |
|---|---|---|
| 格式、语气 | 称呼 + 目的 + 正文 + 结尾 + 署名 | **完全一样** |
| 任务从哪来 | **写在题目里**（一项或两项） | **写在来信里** |

> 这三道题的题目都只说了一句 \`write him a reply\` 或者 \`write a reply\` ——
> **回信要回答哪些问题，题目里没有写。这些问题都写在来信里。**

### 漏一处就算没完成任务

> **来信里要回应的地方，只要有一处没有回答，这封回信就没有完成题目的任务。**
> 句子写得再没有语法错误，也补不上漏掉的那一处。

### 这一节要回答三个问题

1. **读一封来信，怎样把要回应的地方都找出来**
2. **写回信的时候，怎样把这些地方一处一处都回答到**
3. **来信请你提建议的时候，建议要写成什么样，对方读完才能照着去做**

### 一句话

> **读信 → 把要回应的地方画出来、编上号 → 回信的第一句回应他的心情 → 按编号一处一处回答 → 结尾写清接下来做什么 → 拿清单对一遍。**`,
  },
  {
    id: 'c72-four-types',
    category: 'letter_notice',
    title: '7.2 · 来信里要找的四类地方：心情和难处 / 问的问题 / 没有问号的请求 / 他想做的事',
    tag: '第7讲 · 回信',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      'The places to answer fall into four types: [[the writer\'s feelings or difficulties]], [[the questions asked]], [[requests without a question mark]], and [[things the writer says they want to do]]. Number them, and the list is your checklist for the reply.',
    zhMeaning:
      '要回应的地方分四类：他的心情和难处、他问的问题、没有问号的请求、他在信里说想做的事。给每一处编上号，这张清单就是回信的对账表。',
    usageTip:
      '最容易找到的是信里的问号 —— 可是只找问号会漏掉「没有问号的请求」和「他想做的事」这两类。',
    detail: `### 四类要回应的地方

| 类型 | 长什么样 | 例子 |
|---|---|---|
| **① 他的心情和难处** | 第一、二句，说自己的感受 | \`I was moved by…\` / \`They are priceless.\` / \`I can't wait.\` / \`I'm not sure how to prepare for it.\` |
| **② 他问的问题** | **有问号** | \`Could you please tell me a bit more about them?\` / \`How do I get from the airport to the campus?\` |
| **③ 没有问号的请求** | **句末是句号，意思是在问你** | \`Also, I'd like to help with your preparation work. Please let me know what I can do.\` |
| **④ 他想做的事** | 没有问号，说的是**愿望** | \`I'm keen to see them in person.\` / \`I'd love to join a student club.\` |

### 为什么只找问号会漏

以 2025 英一（Paul 的信）为例：

> 信里**只有一个问号**：\`May I know more about what they'll show?\`
> 可是后面两句说：\`Also, I'd like to help with your preparation work. Please let me know what I can do.\`
> **句末是句号，没有问号，可是意思是在问你：我能做什么？**
>
> 回信如果漏了这个请求，**Paul 主动提出要帮忙，却得不到答复，不知道从哪里帮起。**

### 每一处要标上编号

以 2026 英一（Paul 的信）为例：

| 编号 | 类型 | 来信里的原话 | 回信要写什么 |
|---|---|---|---|
| **1** | 心情 | \`I was moved by…\` / \`They are priceless.\` | 回应这份心情 |
| **2** | 问题 | \`Could you please tell me a bit more about them?\` | 介绍这些信：谁写的、写给谁、信里写了什么 |
| **3** | 问题 | \`And are they currently on public display somewhere?\` | **先答有还是没有，再说在哪里展出** |
| **4** | 想做的事 | \`I'm keen to see them in person.\` | **什么时候能去看、怎么去** |

> **最后的 \`Thanks\` 是客气话，不用另外回答。**

### 清单的用法

> 这四个编号列在一起就是**一张清单**，回信要把清单上的每一项都回答到。
> 回信里，**每个编号写成一段**。
> ⚠️ 这些编号只是我们对照清单用的，**考场上的回信不写编号**。`,
  },
  {
    id: 'c72-reply-2026-paul-letters',
    category: 'letter_notice',
    title: '7.2 · 完整回信：2026 英一「家书」（四个编号，101 词）',
    tag: '第7讲 · 回信范文',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[I was moved by these letters too, and I\'m glad you liked them.]] [[Most of them were written by ordinary people to family members far away.]] [[Yes, they\'re on public display.]] [[The museum is open from Tuesday to Sunday, and admission is free.]] [[If you like, we could go together this Saturday morning.]]',
    zhMeaning:
      '这些信也打动了我，很高兴你喜欢它们。它们大多是普通人写给远方家人的。父母叮嘱孩子好好学习、保重身体，年轻人讲自己在城里的工作和生活。是的，它们正在公开展出。它们是我市博物馆一个展览的一部分，展到下个月底。博物馆周二到周日开放，免费入场。如果你愿意，我们可以这个星期六上午一起去。',
    usageTip:
      '编号 4「想亲眼去看」没有问号，可是他想亲眼去看，就需要知道两样东西：什么时候能去看、怎么去。',
    detail: `### 来信（2026 英一）

> Hi Li Ming,
> I was moved by the Chinese family's handwritten letters you posted yesterday. They are priceless. Could you please tell me a bit more about them? And are they currently on public display somewhere? I'm keen to see them in person.
> Thanks, Paul.

### 清单（四个编号）

| 编号 | 类型 | 原话 | 回信要写什么 |
|---|---|---|---|
| **1** | 心情 | \`I was moved by…\` \`They are priceless.\` | 第一句回应这份心情 |
| **2** | 问题 | \`tell me a bit more about them\` | 介绍这些信：谁写的、写给谁、信里写了什么 |
| **3** | 问题 | \`on public display somewhere?\` | 先答有还是没有，再说在哪里展出 |
| **4** | 想做的事 | \`I'm keen to see them in person\` | 什么时候能去看、怎么去 |

### 两处容易漏的

**① 编号 3 只写一句 \`Yes, they are\` 是不够的**

> Paul 读完这一句，**只知道这些信正在展出，还是没法去看**。
> 因为他接着说 \`I'm keen to see them in person\` —— 他很想亲眼去看。

**② 编号 4 没有问号，可是必须回答**

> 他想亲眼去看，就需要知道两样东西：**什么时候能去看、怎么去。**

### 全文

\`\`\`
Dear Paul,

I was moved by these letters too, and I'm glad you liked them.

Most of them were written by ordinary people to family members far away.
Parents reminded their children to study hard and stay healthy,
  and young people shared news about their work and life in the city.

Yes, they're on public display.
They're part of an exhibition at our city museum,
  which runs until the end of next month.

The museum is open from Tuesday to Sunday, and admission is free.
If you like, we could go together this Saturday morning.

Best wishes,
Li Ming
\`\`\`

**一共 101 个词**，符合题目要求的 100 词左右。

### 逐段对照清单

| 段 | 回答的是 | 关键写法 |
|---|---|---|
| 1 | **编号 1**（心情） | \`I was moved by these letters too\` —— **用回他自己说的 \`moved\`**，他读了就知道你认真读了他的信 |
| 2 | **编号 2**（介绍信） | 两句回答三样：**谁写的**（普通人）、**写给谁**（远方的家人）、**写了什么**（父母叮嘱、年轻人讲工作和生活） |
| 3 | **编号 3**（有没有展出） | **先回答有**（\`Yes, they're on public display.\`），**再说在哪里展出**（市博物馆的展览，展到下个月底） |
| 4 | **编号 4**（想去看） | 博物馆**哪几天开门、要不要花钱** → 他就知道什么时候能去；**再约他星期六上午一起去** → 他也就不用自己找路了 |

### 写完以后

> **回头拿清单对一遍** —— 每一个编号，在回信里都能找到回答他的那一段。`,
  },
  {
    id: 'c72-reply-2025-paul-craftsmen',
    category: 'letter_notice',
    title: '7.2 · 完整回信：2025 英一「青年手艺人」（没有问号的请求，93 词）',
    tag: '第7讲 · 回信范文',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[Thank you for your interest and your kind offer.]] [[One makes paper cuts that show modern city life, another weaves bamboo into lamps, and the third uses traditional embroidery to decorate modern bags.]] [[Could you help us design an English poster for international students?]] [[We will meet in the library at 4 o\'clock tomorrow afternoon to discuss it.]]',
    zhMeaning:
      '谢谢你的关注，也谢谢你的好意。一个人做的是表现现代城市生活的剪纸，另一个人把竹子编成灯，第三个人用传统刺绣装饰现代包袋。至于准备工作，你能帮我们为国际学生设计一张英文海报吗？我们明天下午 4 点在图书馆见面讨论。如果可以，请带上你的笔记本电脑。',
    usageTip:
      'interest 回应他的兴奋，kind offer 是谢谢他主动提出帮忙 —— 一句话同时回应了心情和请求。',
    detail: `### 来信（2025 英一）

> Dear Li Ming,
> I was really excited to hear that you'd invite some young craftsmen to demonstrate their innovative craftmaking on campus. May I know more about what they'll show? Also, I'd like to help with your preparation work. Please let me know what I can do.
> Yours, Paul

### 清单（三个编号）

| 编号 | 类型 | 原话 | 回信要写什么 |
|---|---|---|---|
| **1** | 心情 | \`I was really excited to hear…\` | 开头回应他的兴奋 |
| **2** | 问题 | \`May I know more about what they'll show?\` | 说清手艺人要展示什么 |
| **3** | **没有问号的请求** | \`I'd like to help… Please let me know what I can do.\` | **给他一件具体的事：做什么、什么时候、在哪里** |

> ⚠️ **如果只找问号，这封信就只有编号 2 这一个问题要回答** ——
> 可是编号 3 是一个请求，句末是句号，意思是在问你「我能做什么」。
> 回信如果漏了它，**Paul 主动提出要帮忙，却得不到答复，不知道从哪里帮起。**

### 全文

\`\`\`
Dear Paul,

Thank you for your interest and your kind offer.

Three young craftsmen will come to our campus next Friday.
One makes paper cuts that show modern city life,
  another weaves bamboo into lamps,
  and the third uses traditional embroidery to decorate modern bags.
Visitors can also try making a simple paper cut themselves.

As for the preparation, could you help us design an English poster
  for international students?
We will meet in the library at 4 o'clock tomorrow afternoon to discuss it.
Please bring your laptop if you can.

Best wishes,
Li Ming
\`\`\`

**一共 93 个词。**

### 三处值得学的地方

**① 一句话同时回应心情和请求**

> \`Thank you for your interest and your kind offer.\`
> \`interest\` 回应他的**兴奋**，\`kind offer\` 是**谢谢他主动提出帮忙**。

**② 三个手艺人各做什么，每一样都是「用老手艺做出新东西」**

> 剪纸表现现代城市生活、竹子编成灯、传统刺绣装饰现代包袋 ——
> **回答了他心里说的 \`innovative\`（创新）**。

**③ 请求要写成「他做得到的事」**

| 要素 | 写法 |
|---|---|
| **做什么** | 设计一张英文海报 |
| **什么时候、在哪里** | 明天下午 4 点，在图书馆 |
| **要带什么** | 带上笔记本电脑 |

> **设计英文海报是 Paul 做得到的事。** 他读完这一段就知道明天几点去哪里、去做什么。

### 反例

> 假如回信只写一句 \`You can help us with many things.\`
> **Paul 读完还是不知道自己具体能帮什么忙。**`,
  },
  {
    id: 'c72-advice-2024-oral-report',
    category: 'letter_notice',
    title: '7.2 · 完整回信：2024 英一「准备口头报告」—— 建议要写到「他明天能照着去做」',
    tag: '第7讲 · 建议的写法',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[First, choose a scientist whose work is easy to explain, such as Zu Chongzhi, who calculated pi to seven decimal places more than 1,500 years ago.]] [[Then, read a short English biography of him and note down two or three stories that your classmates will remember.]] [[Finally, make a few slides with pictures and practice your talk aloud twice so that you can finish within the time limit.]]',
    zhMeaning:
      '第一，选一位工作好解释的科学家，比如祖冲之，他在 1500 多年前把圆周率算到了小数点后第七位。然后，读一篇关于他的简短的英文传记，记下两三个同学们会记住的故事。最后，做几张带图的幻灯片，把你的讲话大声练两遍，这样你就能在规定的时间里讲完。',
    usageTip:
      '建议要写得具体，具体到他能照着去做 —— 写出做什么、做到什么程度、为了什么。',
    detail: `### 来信（2024 英一）

> I've got a class assignment to make an oral report on an ancient Chinese scientist, but I'm not sure how to prepare for it. Can you give me some advice? Thank you for your help.

### 清单（两个编号）

| 编号 | 类型 | 原话 | 回信要写什么 |
|---|---|---|---|
| **1** | 心情 / 难处 | \`I'm not sure how to prepare for it.\` | 开头回应：对准备这个报告没有把握 |
| **2** | 问题 | \`Can you give me some advice?\` | **建议的内容是「怎样准备这个报告」** |

> 带问号的一句只说「请给我一些建议」，**可是在哪方面给建议，这一句没有说** —— 要往前看：
> \`I'm not sure how to prepare for it.\` **这一句既说出了他的心情，也说出了建议要回答的问题。**

### ❌ 一句常见的写法

\`\`\`
You should collect some materials and practice more.
\`\`\`

> 这句话**没有错**，可是他读完还是不知道**第一步该做什么**，查什么、查到什么程度，这句话都没有说。

### ✅ 建议要写清三样

> **做什么、做到什么程度、为了什么。**

### 准备一个报告本来就分三步

| 步 | 回答什么 | 建议 |
|---|---|---|
| 1 | **讲谁** | 选一位科学家 |
| 2 | **读什么** | 找材料 |
| 3 | **怎么讲** | 练习 |

> 他只问了一个问题，**回信的建议却可以分成这三条**，因为准备一个报告本来就要按这三步走。

### 全文

\`\`\`
Dear Chris,

I'd be glad to help you prepare for your oral report.

First, choose a scientist whose work is easy to explain,
  such as Zu Chongzhi, who calculated pi to seven decimal places
  more than 1,500 years ago.

Then, read a short English biography of him
  and note down two or three stories that your classmates will remember.

Finally, make a few slides with pictures
  and practice your talk aloud twice
  so that you can finish within the time limit.

If you need any Chinese sources, I'd be happy to translate them for you.

Best wishes,
Li Ming
\`\`\`

**一共 95 个词。**

### 三条建议各自写清了三样

| 建议 | 做什么 | 做到什么程度 / 选什么样的人 | 为了什么 |
|---|---|---|---|
| ① | 选一位科学家 | **工作好解释的人**；还给了例子（祖冲之，1500 多年前把圆周率算到小数点后第七位） | — |
| ② | 读一篇**短的英文传记** | **记下两三个故事** | **让同学们记得住**（\`that your classmates will remember\`） |
| ③ | 做几张**带图的幻灯片** | **大声练两遍** | **在规定的时间里讲完**（\`so that you can finish within the time limit\`） |

### \`First / Then / Finally\` 不是套话

> 这三个词是**准备报告时真实的想法、真实的先后顺序** —— 先选人，再读材料，最后练习。
> **写进这三个词，他就知道先做哪一步、后做哪一步。**

### 开头和结尾

- **开头**：他对准备报告没有把握 → 你第一句就说**愿意帮他**，他读到这里就放心了
- **结尾**：再提出**一件你能帮他做的事** —— \`If you need any Chinese sources, I'd be happy to translate them for you.\`

### 写完以后问自己一句

> **他明天能照着这三条去做吗？**
> 能照着做，说明这三条建议写得够具体了。`,
  },
  {
    id: 'c72-reply-emma-chinese',
    category: 'letter_notice',
    title: '7.2 · 完整回信：Emma 学中文（难处 + 建议 + 邀请，84 词）',
    tag: '第7讲 · 回信范文',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[It\'s normal to find fast speech hard at first.]] [[Outside class, try watching a short Chinese video every evening and repeating what the speaker says at the same speed.]] [[You could also chat with the shop owners near campus for a few minutes when you buy something, because they speak the way people really talk.]] [[As for Saturday, yes, I\'d love to come. Where shall we meet? And at what time?]]',
    zhMeaning:
      '一开始觉得别人说得快很难听懂，这是很正常的。我学英语的时候也遇到过同样的问题。课外，你可以每天晚上看一段中文短视频，用一样的语速跟着说。你也可以在买东西的时候和学校附近的店主聊几分钟，因为他们说话的样子就是平常人说话的样子。至于星期六，我很想来。我们在哪里见面？几点？',
    usageTip:
      '他在信里说在商店里听不懂，所以建议就要让他去商店里练 —— 建议要针对他的难处，不是给一条通用的建议。',
    detail: `### 来信

> My Chinese classes are going well. But I still can't follow people when they speak fast in shops or on the bus. Is there anything I can do outside class? By the way, my class is visiting the old market downtown next Saturday morning. Would you like to come with us?

### 清单（三个编号）

| 编号 | 类型 | 原话 | 回信要写什么 |
|---|---|---|---|
| **1** | 难处 | \`I still can't follow people when they speak fast in shops or on the bus.\` | 开头回应他的难处 |
| **2** | 问题 | \`Is there anything I can do outside class?\` | 建议，**要针对他的难处** |
| **3** | 邀请 | \`Would you like to come with us?\` | **先回答去还是不去**，如果去，再问清在哪里见面、几点见面 |

> 这一封信里有他的**难处**、有**请你给建议的问题**、还有**一个邀请** —— 回信要一处一处都回答到。

### 全文

\`\`\`
Dear Emma,

It's normal to find fast speech hard at first. I had the same problem with English.

Outside class, try watching a short Chinese video every evening
  and repeating what the speaker says at the same speed.
You could also chat with the shop owners near campus for a few minutes
  when you buy something, because they speak the way people really talk.

As for Saturday, yes, I'd love to come.
Where shall we meet? And at what time?

Best wishes,
Li Ming
\`\`\`

**一共 84 个词。**

### 四处值得学的地方

**① 第二句很短，可是很有用**

> \`I had the same problem with English.\`
> —— 你学英语的时候也遇到过同样的难处，**他就知道不是只有他一个人听不懂**。

**② 建议要针对他的难处**

> 他听不懂的是**商店里、公交车上说得很快的中文** → 所以建议就要让他**练习听这样的中文**。

| 建议 | 什么时候 | 做什么 | 做到什么程度 | 为什么 |
|---|---|---|---|---|
| ① | **每天晚上** | 看一段中文短视频，跟着说 | **用一样的语速** | — |
| ② | 买东西的时候 | 和学校附近的店主聊几分钟 | — | \`because they speak the way people really talk\` —— **店主说话的样子，就是平常人说话的样子** |

> 第二条针对他信里说的 \`shops\`：**他在商店里听不懂，就去商店里练。**

**③ 邀请先回答「去」，再问细节**

> \`As for Saturday, yes, I'd love to come. Where shall we meet? And at what time?\`
> 时间他已经说了（星期六上午），回信**再问清楚在哪里见面、几点见面**。

**④ 写给朋友的建议，用 \`try\` / \`you could\`**

> 读起来是**朋友在给他出主意**，不是在给他下命令。`,
  },
  {
    id: 'c72-reply-tom-exchange',
    category: 'letter_notice',
    title: '7.2 · 完整回信：Tom 九月来当交换生（交通 + 行李 + 社团，93 词）',
    tag: '第7讲 · 回信范文',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[From the airport, you can take the airport express to the city center, and then a taxi to the campus, which takes about an hour in total.]] [[Winter temperatures here often fall below zero, so bring a warm down coat, gloves and boots.]] [[Since you play the guitar, I think the music club would suit you well.]] [[I\'m a member, so I can take you to your first meeting.]]',
    zhMeaning:
      '从机场，你可以坐机场快线到市中心，再打车到学校，全程大约一个小时。这里冬天的气温常常降到零度以下，所以带一件保暖的羽绒服、手套和靴子。既然你弹吉他，我觉得音乐社很适合你。它每周三晚上活动，经常在校园活动上演出。我是社员，所以可以带你去第一次活动。',
    usageTip:
      '推荐社团的理由，就是他自己信里写的那一句 —— 他喜欢弹吉他。如果回信推荐他去篮球社，就说明没有读他这一句。',
    detail: `### 来信

> I'm coming to your university as an exchange student this September. I can't wait. How do I get from the airport to the campus? I've also heard that winters there are very cold. What should I bring? Finally, I'd love to join a student club. I enjoy playing the guitar, but I'm not good at sports.

### 清单（四个编号）

| 编号 | 类型 | 原话 | 回信要写什么 |
|---|---|---|---|
| **1** | 心情 | \`I can't wait.\`（盼着早点来） | 开头回应 |
| **2** | 问题 | \`How do I get from the airport to the campus?\` | 交通 |
| **3** | 问题 | \`What should I bring?\` | 行李 —— **要针对「冬天很冷」来写** |
| **4** | **想做的事** | \`I'd love to join a student club.\` | 帮他选一个**适合他的**社团 |

### 两处容易漏的

**① 编号 3 前面那一句是线索**

> \`I've also heard that winters there are very cold.\`
> 说的是**他为什么问带什么** —— 所以回信说带什么就要**针对冷来写，写能保暖的东西**。

**② 编号 4 的理由在下一句里**

> \`I'd love to join a student club\` 这一句**没有问号**，说的是他想做的事。
> **怎么选社团？他在下一句里已经告诉你了** —— 他**喜欢弹吉他，不擅长运动**。
> ⚠️ **如果回信推荐他去篮球社，就说明没有读他这一句。**

### 全文

\`\`\`
Dear Tom,

We're all looking forward to meeting you.

From the airport, you can take the airport express to the city center,
  and then a taxi to the campus, which takes about an hour in total.

Winter temperatures here often fall below zero,
  so bring a warm down coat, gloves and boots.

Since you play the guitar, I think the music club would suit you well.
It meets every Wednesday evening, and often performs at campus events.
I'm a member, so I can take you to your first meeting.

Best wishes,
Li Ming
\`\`\`

**一共 93 个词。**

### 三处值得学的地方

**① 交通写清三样**

> **坐什么车**（机场快线）、**到哪里换车**（市中心换出租车）、**一共要多久**（约一小时）——
> **都写出来了，他下了飞机就能照着走。**

**② 行李具体到羽绒服、手套、靴子**

> \`Winter temperatures here often fall below zero, so bring a warm down coat, gloves and boots.\`
> 前半句说**这里的气温常在零度以下**，回答的是他信里说的「冷」。

**③ 推荐社团的理由来自他自己信里写的那一句**

> \`Since you play the guitar, I think the music club would suit you well.\`
> 后两句写**音乐社什么时候活动**、**你能带他去第一次活动** ——
> 他想加入社团，**第一步该怎么走也就清楚了**。`,
  },
  {
    id: 'c72-e2-2023-david',
    category: 'letter_notice',
    title: '7.2 · 英二不印来信，要点写在题目里：2023 英二「替 David 选一个展览」',
    tag: '第7讲 · 英二小作文',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[I suggest that you go to the robot show.]] [[You have told me many times that you want to study engineering, and at the show you can watch robots at work, and even control some of them yourself.]] [[The art exhibition will stay open for a whole month, while the robot show is on for only one day.]]',
    zhMeaning:
      '我建议你去机器人展。你跟我说过很多次你想学工程，而在机器人展上你可以看到机器人工作，甚至可以自己操控其中一些。艺术展会开放整整一个月，而机器人展只有一天。',
    usageTip:
      '他问 which one，就要替他选定一个 —— 两个都介绍一遍、最后说「两个都很有趣，你随便选一个」，等于没有回答他的问题。',
    detail: `### 题目（2023 英二，10 分）

> An art exhibition and a robot show are to be held on Sunday, and your friend David asks you which one he should go to. Write him an email to make a suggestion, and give your reason or reasons. Write about 100 words.

> **英语二的小作文，题目里不印来信 —— 回信要回应的地方写在题目列出的要点里。**
> 所以 **英语二题目里的要点，和英语一来信里的问题一样：一个要点就是清单上的一个编号。**

### 清单（两个编号）

| 编号 | 题目里的要点 | 回信要写什么 |
|---|---|---|
| **1** | \`make a suggestion\`（他问 \`which one\`） | **替他选定一个** |
| **2** | \`give your reason or reasons\` | 理由 —— **最好从 David 自己的情况说起，再把两个展览比一比** |

### ❌ 常见写法：两个都介绍，最后说「随便选」

> 把两个展览都介绍一遍，最后说 \`Both are interesting, so you can choose either.\`
> 这样写，**David 读完还是不知道该去哪一个** —— 他问的问题，回信没有回答。

### 全文

\`\`\`
Dear David,

I suggest that you go to the robot show.

You have told me many times that you want to study engineering,
  and at the show you can watch robots at work,
  and even control some of them yourself.

Besides, the art exhibition will stay open for a whole month,
  while the robot show is on for only one day.

Best wishes,
Li Ming
\`\`\`

### 两条理由的写法

**① 从 David 自己的情况说起**

> \`You have told me many times that you want to study engineering\`
> —— 这一条理由说的是 **David 自己的兴趣**（他想学工程），所以机器人展对他更有用。

**② 把两个展览比一比**

> \`the art exhibition will stay open for a whole month, while the robot show is on for only one day\`
> 这一条比的是**两个展览开放多久**：
> 艺术展开一个月，**下周还能去**；**错过机器人展就再也看不到了**。

### 一句话

> **他问「哪一个」，就替他选定一个；他问「是不是」，先答是或者不是。**`,
  },
  {
    id: 'c72-e2-other-letters',
    category: 'letter_notice',
    title: '7.2 · 英二其他几类小作文：道歉 + 另约时间 / 接受邀请 / 感谢 / 投诉',
    tag: '第7讲 · 英二小作文',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      '[[I\'m very sorry to tell you that I have to cancel my visit to your university next week.]] [[My mother has just had an operation, and I need to stay at home to look after her.]] [[Would it be possible for us to meet in early July instead?]] [[If that does not suit you, we could also talk by video call next Friday afternoon.]]',
    zhMeaning:
      '很抱歉地告诉您，我不得不取消下周对贵校的访问。我母亲刚做了一个手术，我需要留在家里照顾她。我们改在七月初见面可以吗？如果那个时间对您不方便，我们也可以下周五下午视频通话。',
    usageTip:
      '另约时间最容易写得没有内容 —— I hope to see you in the future 里 future 是什么时候？另约要给出一个具体的时间，再问他方不方便。',
    detail: `### 2018 英二：取消拜访 + 道歉 + 另约

> Sometimes you have to cancel your travel plan and will not be able to visit Prof. Smith. Write him an email to apologize and explain the situation, and suggest a future meeting.

**Smith 教授读你的信需要知道什么？**

| 编号 | 要写清 | 例句 |
|---|---|---|
| **1** | **取消的是哪一次拜访** | \`I'm very sorry to tell you that I have to cancel my visit to your university next week.\` |
| **2** | **为什么取消**（写一句具体的原因就够了） | \`My mother has just had an operation, and I need to stay at home to look after her.\` |
| **3** | **另约一个见面的时间** —— ⚠️ **最容易写得没有内容** | \`Would it be possible for us to meet in early July instead?\` |

**❌ 常见的空写法**

> \`I hope to see you in the future.\`
> 教授读完，**没法回复你** —— \`future\` 是什么时候？

**✅ 另约要给出一个具体的时间，再问他方不方便；再留一个备选的时间**

\`\`\`
Would it be possible for us to meet in early July instead?
If that does not suit you, we could also talk by video call next Friday afternoon.
\`\`\`

> \`suit\` 在这里的意思是**这个时间对他方便**。

**最后再道一次歉 + 请他回复**

\`\`\`
I'm sorry for any trouble this may cause, and I look forward to your reply.
\`\`\`

**完整邮件（约 85 词）**

\`\`\`
Dear Professor Smith,

I'm very sorry to tell you that I have to cancel my visit to your university next week.
My mother has just had an operation, and I need to stay at home to look after her.
Would it be possible for us to meet in early July instead?
If that does not suit you, we could also talk by video call next Friday afternoon.
I'm sorry for any trouble this may cause, and I look forward to your reply.

Sincerely,
Li Ming
\`\`\`

### 2017 英二：接受邀请 + 介绍报告要点

> Williams 教授请你给国际学生做一次关于中国文化的报告，你要回信接受，再介绍报告的要点。

**接受邀请，要说清接受的是什么邀请：**

\`\`\`
I'm delighted to accept your invitation to give a presentation on Chinese culture
  to the international students.
\`\`\`

> **把邀请的内容写全**，教授一读就知道你答应的是**哪一次报告**。

### 2010 英二：感谢

> 你参加中美文化交流项目，刚从美国回来，要写信感谢那边的同事热情接待。

**感谢要写一件具体的事：**

\`\`\`
Thank you for meeting me at the airport and showing me around your city
  on my first weekend.
\`\`\`

> 比起只写 \`Thank you for everything\`，这一句写出了**他为你做过的两件事**（去机场接你、带你看这座城市）—— **他读了，记得起来。**

### 2012 英二：投诉

> 你在网上买的电子词典出了问题，要写信给客服投诉，要求尽快解决。

| 要求 | 例句 |
|---|---|
| **问题要具体** | \`The electronic dictionary I bought from your store last week turns itself off after five minutes.\` |
| **要求要明确** | \`Please send me a replacement by this Friday.\` |

> 客服读完，**知道词典坏在哪里，也知道你要他们做什么**（这个星期五之前寄一台新的来）。

### 署名

> 2010 年和 2012 年这两道题要求署名 \`Zhang Wei\` —— **署名一律照当年题目的要求写。**

### 一句话

> **写别的小作文，也可以问自己同一个问题：对方读你的信需要知道什么？**`,
  },
  {
    id: 'c72-reply-checklist',
    category: 'letter_notice',
    title: '7.2 · 回信四步 + 两条自查（每个编号都回答了吗 / 他明天能照着建议去做吗）',
    tag: '第7讲 · 方法',
    source: '7.2 回信：把来信里要回应的地方都找出来',
    enTemplate:
      'First, [[read the letter and number every point that needs answering]]. Second, [[open by responding to the writer\'s feelings]]. Third, [[answer the points one by one]]. Fourth, [[close by saying what happens next]]. Then check the list, and ask whether they could follow your advice tomorrow.',
    zhMeaning:
      '第一步，读信，把要回应的地方画出来、编上号。第二步，回信的第一句回应他的心情。第三步，按编号一处一处回答。第四步，结尾写清接下来做什么。然后拿清单对一遍，再问一句：他明天能照着这些建议去做吗？',
    usageTip:
      '篇幅在 100 词左右：开头一句，每个编号写一到三句，结尾一句，就够了。',
    detail: `### 四步

| 步 | 做什么 |
|---|---|
| **①** | **读信，把要回应的地方画出来，编上号** —— 要找的地方有四类：他的心情和难处、他问的问题、没有问号的请求、他在信里说想做的事 |
| **②** | **回信的第一句回应他的心情**，让他知道你认真读了他的信 |
| **③** | **按编号一处一处回答** |
| **④** | **结尾写清接下来做什么**，或者再提出一件你能帮他做的事 |

### 回答的三条规矩

| 他问什么 | 你怎么答 |
|---|---|
| **他问是不是** | **先答是或者不是** |
| **他问哪一个** | **就替他选定一个** |
| **他要建议** | 就写清**做什么、做到什么程度、为了解决他信里的哪个问题** |

### 结束语

| 写给谁 | 结束语 |
|---|---|
| **写给朋友** | \`Best wishes\` |
| **写给老师 / 教授** | \`Sincerely\` |
| 署名 | **照题目** |

### 两条自查

**① 拿清单对一遍**

> **每一个编号，回信里都能找到回答他的那一句吗？**

**② 回信里有建议的，再问自己一句**

> **他明天能照着这些建议去做吗？**
> 能照着做，说明这些建议写得够具体了。

### 篇幅

> **100 词左右：开头一句，每个编号写一到三句，结尾一句，就够了。**

### 英二的对应做法

> **英语二的小作文，题目里不印来信，回信要回应的地方写在题目列出的要点里。**
> 所以英语二题目里的要点，和英语一来信里的问题一样 —— **一个要点就是清单上的一个编号。**

### 一句话

> **题目只说 \`Write a reply\`，回信要回答什么都写在来信里。**`,
  },
  {
    id: 'c73-three-year-topics',
    category: 'letter_notice',
    title: '7.3 · 近三年小作文：读你这封信的大多是外国朋友，题目要你讲给他听的常常是一样中国的东西',
    tag: '第7讲 · 介绍中国',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[Chinese tea has a long history.]] [[It is a symbol of Chinese culture and is famous all over the world.]] Read as the foreign friend: after these two sentences you still do not know what kind of tea it is, where to drink it or how to try it.',
    zhMeaning:
      '中国茶历史悠久。它是中国文化的象征，举世闻名。站在那位外国朋友的位置读：读完这两句，他还是不知道这是一种什么样的茶，也不知道能去哪里喝到、怎么去尝。',
    usageTip:
      '历史悠久、文化的象征、世界闻名 —— 这几句把茶换成京剧、换成书法，一个字都不用改。这说明它们没有写出茶自己的任何特点。',
    detail: `### 2024–2026 三年小作文题目

| 卷子 | 年份 | 题目 |
|---|---|---|
| **英语一** | 2024 | 给一位国际学生出主意，**怎样准备介绍一位中国古代科学家** |
| | 2025 | 介绍来学校展示**创新手工艺的青年手艺人** |
| | 2026 | 介绍**中国家庭的手写家书** |
| **英语二** | 2024 | 和同学 Jack 商量**古镇老房子的调查** |
| | 2025 | 介绍一部**根据中国古典小说改编的短剧** |
| | 2026 | 回复朋友一家**在中国旅行的视频** |

> 这些题里，**读你这封信的人大多是外国朋友**，题目要你讲给他听的，**常常是一样中国的东西**。

### ❌ 很多同学一动笔写的就是这两句

\`\`\`
Chinese tea has a long history.
It is a symbol of Chinese culture and is famous all over the world.
\`\`\`

**假设你就是这位外国朋友，读完以后你知道了什么？**

> - 他**还是不知道这是一种什么茶**
> - 不知道**能去哪里喝到、怎么去尝**

### 这两句话的问题在哪

> **历史悠久、文化的象征、世界闻名** —— 这几句**把茶换成京剧、换成书法，一个字都不用改**。
> 这说明它们**没有写出茶自己的任何特点**。

### 这一节只练信的正文里「介绍东西的那几句」

> 邮件的格式和回答来信的办法，前面两节已经讲过。
> 这一节只练：**介绍一样东西要写什么，怎么写成英文。**

### 每介绍一样东西，先停下来自己想

1. **四样里要写哪几样？**
2. **这样东西的中文名字，怎么写成他读得懂的英文？**`,
  },
  {
    id: 'c73-four-things',
    category: 'letter_notice',
    title: '7.3 · 介绍一样东西的四样：是什么 / 从哪来 / 值得看在哪 / 怎么去看怎么试',
    tag: '第7讲 · 方法',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      'The four things are: [[what it is]], [[where it comes from and how old it is]], [[what makes it worth a look]], and [[how to see or try it]]. You do not have to write all four — write the ones the question asks for.',
    zhMeaning:
      '四样是：这是什么东西、它从哪里来、有多少年了、它值得看在哪里、怎么去看或怎么试。不是每道题都要四样写全 —— 题目问到哪一样，就写哪一样。',
    usageTip:
      '每道题都要四样写全？不一定 —— 题目问到哪一样，就写哪一样；读信的人自己见过的东西，就不用再介绍。',
    detail: `### 替那位外国朋友把问题一个一个问出来

| # | 问题 | 你要写到什么程度 |
|---|---|---|
| **①** | **这是什么东西？** | 他没见过，你要写到他**能想象出它的样子** |
| **②** | **它从哪里来？有多少年了？当初为什么会有它？** | 写**离现在多少年**，不写朝代；能说出**当初为什么会有它**就更好 |
| **③** | **它值得看在哪里？** | 给他**一个具体的画面、一个细节**，让他想去看；**只说一句「很有名」，他还是不知道有什么好看** |
| **④** | **怎么去看、怎么去试？** | 写出**在哪里、什么时候、做什么**，他读完就能自己去 |

### ⚠️ 第 ③ 样是最容易写空的

**❌ 常见的写法**

\`\`\`
Calligraphy is a treasure of Chinese culture.
\`\`\`

> 这一句，**把书法换成剪纸、换成京剧，照样能说** —— 它没有写出书法自己的任何特点。
> Emma 读完，**还是想象不出书法有什么好看。**

**✅ 要给他一个看得见的细节**

> 同一个字，**下笔用力一些，写出来就显得有力；轻一些，写出来就显得柔和。**
> 他再去图书馆看那些字，就可以看**每一笔是用力写的，还是轻轻写的**。

### 每道题都要四样写全吗？不一定

> **题目问到哪一样，就写哪一样。**

| 题目 | 读信的人 | 写哪几样 |
|---|---|---|
| 朋友 Tom 要去杭州，请你介绍龙井茶、再告诉他怎么去尝 | Tom 没喝过龙井 | **四样都用得上** |
| 交换生 Emma 看到了书法，想多了解、想学 | Emma 已经在图书馆看过了 | **④ 怎么学**要写具体；③ 要给看得见的细节 |
| 2026 英二：朋友 Jack 分享了他一家在中国旅行的视频 | **视频是 Jack 一家自己拍的，那些地方他们去过也看过** | **四样一样都用不上** |

> **读信的人自己去过看过的东西，就不用再介绍。**

### 写完问自己三句

1. **他读完想象得出这是什么吗？**
2. **「值得看」的那一句，有一个画面吗？**
3. **「怎么去」的那一句，他明天能照着去吗？**`,
  },
  {
    id: 'c73-name-three-ways',
    category: 'letter_notice',
    title: '7.3 · 中文名字写成英文的三种写法：通用译名 / 类别词加一个特点 / 拼音加一句解释',
    tag: '第7讲 · 译名',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[The Spring Festival]], [[the Dragon Boat Festival]], [[Peking Opera]] and [[Journey to the West]] already have standard English names. For the rest, say [[what kind of thing it is]] and add one feature: [[letters that family members wrote to each other by hand]].',
    zhMeaning:
      '春节、端午节、京剧、《西游记》已经有通用的英文名。其他的，就用一个他认识的词说出这是哪一类东西，再加一个特点：家人之间亲手写的信。',
    usageTip:
      '考场上拿不准一样东西有没有通用的英文名，就用第二种或第三种写法 —— 让他读懂这是什么东西，比写出一个标准的名字更要紧。',
    detail: `### 三种写法

| # | 写法 | 什么时候用 | 例子 |
|---|---|---|---|
| **①** | **有通用译名就照用** | 外国朋友很可能早就在书上、新闻里见过这些名字 | \`The Spring Festival\` / \`the Dragon Boat Festival\` / \`Peking Opera\` / \`Journey to the West\` |
| **②** | **类别词 + 一个特点** | 英文里**没有一个现成的词** | \`letters that family members wrote to each other by hand\`（家书）<br>\`the art of cutting patterns out of paper\`（剪纸） |
| **③** | **拼音 + 一句解释** | 想**保留中文的叫法** | \`zongzi, sticky rice wrapped in bamboo leaves\`（粽子）<br>\`siheyuan, a traditional house built around a courtyard\`（四合院） |

### 逐个看

**① 有通用译名的就照用**

> 春节 \`The Spring Festival\`、端午节 \`The Dragon Boat Festival\`、京剧 \`Peking Opera\`、《西游记》\`Journey to the West\`。
> **外国朋友很可能早就在书上、在新闻里见过这些名字。**

**② 类别词 + 一个特点**

**家书** —— 英文里没有一个现成的词。**一个字一个字直译成 \`homebook\`，他读不懂这是什么。**

> 办法是：**先用一个他认识的词说出这是哪一类东西，再加一个特点。**

\`\`\`
letters that family members wrote to each other by hand
\`\`\`

- \`letters\` 就是信，**这个词他认识**
- 后面的从句说出**这些信和别的信不一样的地方**：是家人之间写的，而且是**亲手**写的

**剪纸** 也这样写：

\`\`\`
paper cutting, the art of cutting patterns out of paper
\`\`\`

- \`the art\` 说出它**是一门手艺**
- 后面说出**这门手艺怎么做**：从纸上剪出图案

**③ 拼音 + 一句解释**

\`\`\`
zongzi, sticky rice wrapped in bamboo leaves
siheyuan, a traditional house built around a courtyard
\`\`\`

> **如果只写拼音，他读到这个词不知道它指什么。** 后面那一句解释，就是告诉他这个词指的是什么东西。

### 还有一种情况：用读者自己用过的词

> 2026 英一（家书）：Paul 在信里已经写了 \`handwritten letters\` ——
> **我们就用读者自己用过的词，他一定读得懂。**

### 考场上怎么选

> **拿不准一样东西有没有通用的英文名，就用第二种或第三种写法** ——
> **让他读懂这是什么东西，比写出一个标准的名字更要紧。**`,
  },
  {
    id: 'c73-longjing-tea',
    category: 'letter_notice',
    title: '7.3 · 例 1：龙井茶（四样全用得上）',
    tag: '第7讲 · 例句',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[Longjing is a green tea grown in the hills around West Lake in Hangzhou.]] [[People there have grown it for centuries.]] [[Farmers roast the fresh leaves by hand in a hot pan, and in a glass of hot water, the flat leaves slowly open and sink.]] [[If you visit Longjing village in April, you can watch the farmers at work and taste a cup of fresh tea.]]',
    zhMeaning:
      '龙井是杭州西湖边山上种的一种绿茶。那里的人种这种茶已经有好几百年了。我最喜欢的是它的做法：茶农用手在热锅里炒新摘的叶子；泡在玻璃杯的热水里，扁扁的叶子慢慢舒展开，沉到杯底。如果你四月去龙井村，可以看茶农炒茶，喝一杯新茶。',
    usageTip:
      '「龙井」在英文里一般就写拼音，后面跟一个他认识的词 a green tea —— 他就知道这是一种绿茶。',
    detail: `### 题目

> 朋友 Tom 下个月要去杭州，听说过中国茶，请你写信给他介绍龙井茶，再告诉他怎么去尝一尝。

### 四样里要写哪几样？

> Tom 没喝过龙井，要先知道**这是什么茶、从哪来、有什么好看**；题目还要你告诉他**怎么尝** → **四样都用得上**。

### 四句英文，一句写一样

\`\`\`
Longjing is a green tea grown in the hills around West Lake in Hangzhou.
People there have grown it for centuries.
What I love most is how it is made.
Farmers roast the fresh leaves by hand in a hot pan,
  and in a glass of hot water, the flat leaves slowly open and sink.
If you visit Longjing village in April, you can watch the farmers at work
  and taste a cup of fresh tea.
\`\`\`

### 逐句对照

| 四样 | 句子 | 写法 |
|---|---|---|
| **① 是什么** | \`Longjing is a green tea grown in the hills around West Lake in Hangzhou.\` | 拼音 + **一个他认识的词**（\`a green tea\`）+ 产地 |
| **② 从哪来** | \`People there have grown it for centuries.\` | **写离现在多少年**（\`for centuries\`） |
| **③ 值得看在哪** | \`Farmers roast the fresh leaves by hand in a hot pan, and in a glass of hot water, the flat leaves slowly open and sink.\` | **一个看得见的画面**：茶农用手在热锅里炒；泡在玻璃杯里，扁扁的叶子慢慢舒展、沉到杯底 |
| **④ 怎么去尝** | \`If you visit Longjing village in April, you can watch the farmers at work and taste a cup of fresh tea.\` | **在哪里**（龙井村）、**什么时候**（四月新茶下来）、**做什么**（看茶农炒茶、喝一杯新茶） |

### 名字的写法

> 「龙井」在英文里一般就写拼音 \`Longjing\`，**后面跟一个他认识的词 \`a green tea\`** —— 他就知道这是一种绿茶。

### 和开头那两句套话比一比

| | 读完知道什么 |
|---|---|
| ❌ \`Chinese tea has a long history. It is a symbol of Chinese culture…\` | **什么也不知道** |
| ✅ 上面这四句 | Tom 读完，**知道这是西湖边的一种绿茶**，也**知道四月可以去龙井村喝一杯新茶** |`,
  },
  {
    id: 'c73-calligraphy',
    category: 'letter_notice',
    title: '7.3 · 例 2：书法（最难写的是「值得看在哪」—— 要给一个看得见的细节）',
    tag: '第7讲 · 例句',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[Chinese calligraphy is the art of writing Chinese characters with a brush and ink.]] [[People have practiced it for more than 2,000 years.]] [[What makes it worth a close look is that the same character can look bold or gentle, depending on how hard the writer presses the brush.]] [[Our calligraphy club meets every Wednesday evening, and you can start by writing your Chinese name.]]',
    zhMeaning:
      '中国书法是用毛笔和墨写汉字的艺术。人们练习它已经有两千多年了。它值得细看的地方在于：同一个字可以显得有力，也可以显得柔和，取决于写字的人下笔用多大的力。我们学校的书法社每周三晚上活动，你可以从写自己的中文名字开始。',
    usageTip:
      '有了「下笔用力的大小不同，同一个字看起来就有力或者柔和」这一句，就不用再写「书法是文化瑰宝」了。',
    detail: `### 题目

> 交换生 Emma 在图书馆看到了中国书法，想多了解一些，请你写信介绍书法，告诉她怎么学。

### 四样里哪一样最难写？

> **「是什么」「从哪来」都好写** —— 书法是用毛笔和墨写汉字的艺术，已经有两千多年了。
> **最难写的是「值得看在哪」。**

### ❌ 很多同学会写

\`\`\`
Calligraphy is a treasure of Chinese culture.
\`\`\`

> 这一句，**把书法换成剪纸、换成京剧，照样能说** —— 它没有写出书法自己的任何特点。
> **Emma 读完，还是想象不出书法有什么好看。**

### ✅ 要给他一个看得见的细节

> 同一个字，**下笔用力一些，写出来就显得有力；轻一些，写出来就显得柔和。**
> 他再去图书馆看那些字，就可以看**每一笔是用力写的，还是轻轻写的**。

### 四句英文

\`\`\`
Chinese calligraphy is the art of writing Chinese characters with a brush and ink.
People have practiced it for more than 2,000 years.
What makes it worth a close look is that the same character can look bold or gentle,
  depending on how hard the writer presses the brush.
Our calligraphy club meets every Wednesday evening,
  and you can start by writing your Chinese name.
\`\`\`

### 逐句对照

| 四样 | 句子 |
|---|---|
| ① 是什么 | \`Chinese calligraphy is the art of writing Chinese characters with a brush and ink.\` |
| ② 从哪来 | \`People have practiced it for more than 2,000 years.\` |
| ③ **值得看在哪** | \`What makes it worth a close look is that the same character can look bold or gentle, depending on how hard the writer presses the brush.\` |
| ④ 怎么学 | \`Our calligraphy club meets every Wednesday evening, and you can start by writing your Chinese name.\` |

### ⚠️ 题目没给的细节，可以由我们设定

> 学校有没有书法社？书法社什么时候活动？**题目都没说。**
> 考场上**可以由我们来设定**，只要设定的**具体、前后说法一致、也不跟题目矛盾**。

### 一句话

> 有了第三句那个**看得见的细节**，就**不用再写「书法是文化瑰宝」了**。`,
  },
  {
    id: 'c73-dragon-boat-festival',
    category: 'letter_notice',
    title: '7.3 · 例 3：端午节（来历写「离现在多少年」，不写朝代）',
    tag: '第7讲 · 例句',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[The Dragon Boat Festival falls on the fifth day of the fifth month of the Chinese lunar calendar.]] [[According to legend, more than 2,000 years ago, people rowed boats to search for the poet Qu Yuan, after he drowned himself in a river.]] [[In a race, about 20 people sit in a long, narrow boat with a dragon\'s head and paddle together to the beat of a drum.]] [[We can also try zongzi, sticky rice wrapped in bamboo leaves.]]',
    zhMeaning:
      '端午节在农历五月初五。相传两千多年前，诗人屈原投江以后，人们划着船去找他。比赛时，大约二十个人坐在一条船头是龙头的又窄又长的船上，跟着鼓点一起划。我们也可以尝尝粽子，就是用竹叶包起来的糯米饭。',
    usageTip:
      '年代写成离现在多少年（more than 2000 years ago），David 一读就知道有多久；如果写「战国时期」，他不知道战国是什么时候，你还得再解释一句。',
    detail: `### 题目

> 朋友 David 看到了龙舟比赛的照片，问这是什么，请你写信介绍端午节，约他一起去看。

> 这一次重点想**「从哪来」** —— 端午节的来历怎么写，David 才读得懂。

### 介绍一个节日，先说它在哪一天

> 农历五月初五 → \`the fifth day of the fifth month of the Chinese lunar calendar\`

### 来历是一个传说

> 两千多年前，诗人屈原投江，人们划着船去找他。

**这个传说正好说明了端午节为什么要划船** —— 而 David 看到的照片就是划船比赛，**他最想知道的就是人们为什么划船。**

### ⚠️ 年代写「离现在多少年」，不写朝代

| 写法 | 效果 |
|---|---|
| ✅ \`more than 2000 years ago\` | David **一读就知道有多久** |
| ❌ \`during the Warring States period\` | 他**不知道战国是什么时候**，你还得再解释一句 |

### 四句英文

\`\`\`
The Dragon Boat Festival falls on the fifth day of the fifth month
  of the Chinese lunar calendar.
According to legend, more than 2,000 years ago, people rowed boats to search for
  the poet Qu Yuan, after he drowned himself in a river.
In a race, about 20 people sit in a long, narrow boat with a dragon's head
  and paddle together to the beat of a drum.
Would you like to watch one with me by the river this Saturday?
We can also try zongzi, sticky rice wrapped in bamboo leaves.
\`\`\`

### 逐句对照

| 四样 | 句子 |
|---|---|
| ① 是什么 | \`The Dragon Boat Festival falls on the fifth day of the fifth month of the Chinese lunar calendar.\`（**先说在哪一天**） |
| ② 从哪来 | \`According to legend, more than 2,000 years ago, people rowed boats to search for the poet Qu Yuan…\` |
| ③ 值得看在哪 | \`In a race, about 20 people sit in a long, narrow boat with a dragon's head and paddle together to the beat of a drum.\` |
| ④ 怎么去看 | \`Would you like to watch one with me by the river this Saturday?\` + \`We can also try zongzi…\` |

### 两处值得学的地方

**① \`According to legend\`**

> 这一句开头告诉 David **这是一个传说，不是历史记载**。

**② \`zongzi\` 用的是第三种写法**

> **拼音 + 一句解释**：\`zongzi, sticky rice wrapped in bamboo leaves\`。`,
  },
  {
    id: 'c73-paper-cutting',
    category: 'letter_notice',
    title: '7.3 · 例 4：剪纸（「怎么试」要写到她照着就能去）',
    tag: '第7讲 · 例句',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[Paper cutting is the art of cutting patterns out of red paper with scissors.]] [[For more than a thousand years, families have put these patterns on their windows to welcome the Spring Festival.]] [[The fun part is that you fold the paper a few times, make a few cuts, and then open it to find a perfectly symmetrical flower.]] [[The cultural center near our school offers a free class every Saturday morning, and in two hours you can make one to take home.]]',
    zhMeaning:
      '剪纸是一门用剪刀在红纸上剪出图案的手艺。一千多年来，人们过春节的时候把这些图案贴在窗户上。有意思的地方在于：你把纸对折几次，剪几刀，然后打开，就是一朵完全左右对称的花。我们学校旁边的文化中心每周六上午有一节免费的课，两个小时你就能剪出一朵带回家。',
    usageTip:
      'make one to take home 也回应了她在题目里的心愿 —— 从中国带一样手工作品回去。',
    detail: `### 题目

> 朋友 Anna 想从中国带一样有特色的手工作品回去，请你写信介绍剪纸，告诉她怎么学。

> 这一次重点想**「怎么试」要写到什么程度**，Anna 才能照着去做。

### ❌ 常见的写法

\`\`\`
You can learn paper cutting at the cultural center.
\`\`\`

> Anna 读完这一句，**还是不知道该去哪里学**。

### ✅ 要写出五样

| 要写的 | 例子 |
|---|---|
| **在哪里** | 学校旁边的文化中心 |
| **什么时候** | 每周六上午 |
| **要不要钱** | 免费 |
| **学多久** | 两个小时 |
| **学完能拿到什么** | 剪出一朵花带回家 |

### 四句英文

\`\`\`
Paper cutting is the art of cutting patterns out of red paper with scissors.
For more than a thousand years, families have put these patterns on their windows
  to welcome the Spring Festival.
The fun part is that you fold the paper a few times, make a few cuts,
  and then open it to find a perfectly symmetrical flower.
The cultural center near our school offers a free class every Saturday morning,
  and in two hours you can make one to take home.
\`\`\`

### 逐句对照

| 四样 | 句子 |
|---|---|
| ① 是什么 | \`Paper cutting is the art of cutting patterns out of red paper with scissors.\`（**名字用第二种写法**） |
| ② 从哪来 | \`For more than a thousand years, families have put these patterns on their windows to welcome the Spring Festival.\` —— **还说了当初为什么会有它**（过春节贴窗户） |
| ③ 值得看在哪 | \`The fun part is that you fold the paper a few times, make a few cuts, and then open it to find a perfectly symmetrical flower.\` |
| ④ 怎么去试 | \`The cultural center near our school offers a free class every Saturday morning, and in two hours you can make one to take home.\` |

### 两处值得学的地方

**① ③ 是「一个画面」，不是一句评价**

> 一张纸对折几次，剪几刀，打开就是一朵**左右对称**的花 —— Anna 读完，**想自己去剪。**

**② \`make one to take home\` 回应了题目里的心愿**

> Anna 想**从中国带一样手工作品回去** —— 最后一句告诉她：两个小时你就能剪出一朵带回家。`,
  },
  {
    id: 'c73-peking-opera',
    category: 'letter_notice',
    title: '7.3 · 例 5：京剧（读信的人听不懂中文，会改变其中两样）',
    tag: '第7讲 · 例句',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[Peking Opera is a traditional Chinese stage art that combines singing, acting and acrobatics.]] [[It took shape in Beijing about 200 years ago.]] [[During the show, watch the painted faces.]] [[A red face usually stands for a loyal and brave hero, while a white face often belongs to a cunning villain.]] [[Since you don\'t understand Chinese, I suggest a small theatre that shows English subtitles beside the stage, and the show lasts only about an hour.]]',
    zhMeaning:
      '京剧是一种中国传统舞台艺术，融合了唱、念、做、打。它大约两百年前在北京形成。演出的时候，看那些画在脸上的脸谱。红脸一般代表忠勇的英雄，白脸常常是奸诈的坏人。既然你听不懂中文，我建议去一家舞台旁边有英文字幕的小剧场，演出只有大约一个小时。',
    usageTip:
      '介绍同样的东西，要看读信的人是谁 —— Mike 听不懂中文，我们就写他看得懂的脸谱，给他找有字幕的剧场。',
    detail: `### 题目

> 朋友 Mike 要来北京待一个星期，请你写信向他推荐京剧，告诉他怎么去看。

### Mike 听不懂中文 —— 这一点会改变四样里的哪几样？

| 改哪一样 | 怎么改 |
|---|---|
| **④ 怎么去看** | 要给他找一个**有英文字幕的剧场**，挑一场**一个小时左右的短演出** |
| **③ 值得看在哪** | **唱词他听不懂，可是脸谱是画在演员脸上的颜色，他不懂中文也看得懂** —— 红脸一般是忠勇的英雄，白脸常常是奸诈的坏人，**看颜色就分得出谁是好人谁是坏人** |

### 四句英文

\`\`\`
Peking Opera is a traditional Chinese stage art that combines singing, acting and acrobatics.
It took shape in Beijing about 200 years ago.
During the show, watch the painted faces.
A red face usually stands for a loyal and brave hero,
  while a white face often belongs to a cunning villain.
Since you don't understand Chinese, I suggest a small theatre
  that shows English subtitles beside the stage,
  and the show lasts only about an hour.
\`\`\`

### 逐句对照

| 四样 | 句子 |
|---|---|
| ① 是什么 | \`Peking Opera is a traditional Chinese stage art that combines singing, acting and acrobatics.\`（**名字照用通用译名**） |
| ② 从哪来 | \`It took shape in Beijing about 200 years ago.\` |
| ③ **值得看在哪** | \`During the show, watch the painted faces. A red face usually stands for a loyal and brave hero, while a white face often belongs to a cunning villain.\` |
| ④ 怎么去看 | \`Since you don't understand Chinese, I suggest a small theatre that shows English subtitles beside the stage, and the show lasts only about an hour.\` |

### 一句话

> **介绍同样的东西，要看读信的人是谁。**
> Mike 听不懂中文，我们就写**他看得懂的脸谱**，给他找**有字幕的剧场**。`,
  },
  {
    id: 'c73-set-details',
    category: 'letter_notice',
    title: '7.3 · 题目没给的细节，考场上由我们设定：要具体、前后说法一致、不跟题目矛盾',
    tag: '第7讲 · 方法',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      'Details the question does not give can be [[set by you in the exam room]], as long as they are [[specific]], [[consistent from sentence to sentence]], and [[not in conflict with the question]].',
    zhMeaning:
      '题目没给的细节，考场上可以由我们来设定 —— 只要设定的具体、前后说法一致、也不跟题目矛盾。',
    usageTip:
      '如果在生活中真的给朋友写信介绍，就要去查真实的资料；考场上没有资料，就自己设定。',
    detail: `### 哪些细节题目不会给

以 2026 英一（家书）为例：

> 这些信是**哪些年写的**、**信里写了什么**、**现在在哪里展出** —— 题目都没有给。

考场上就由我们来设定：

| 细节 | 设定 |
|---|---|
| 这些信大多写于哪一年 | **20 世纪 70 年代和 80 年代** |
| 挑一封信里的什么内容 | **一封父亲写给女儿的信**：父亲问女儿新鞋合不合脚，提醒她穿外套 |
| 在哪里展出、展到什么时候 | **城市博物馆，展到月底** |
| 要不要门票 | **免费参观** |

### 设定要满足三条

1. **具体** —— 不写「很久以前」「某个博物馆」
2. **前后说法一致** —— 第一句说 70 年代，后文就不要说 90 年代
3. **不跟题目矛盾** —— 题目说「手写家书」，就不要写成「电子邮件」

### 另一个例子：书法社

> 题目没给「学校有没有书法社」「书法社什么时候活动」→ 我们设定：
> \`Our calligraphy club meets every Wednesday evening, and you can start by writing your Chinese name.\`

### 什么时候不能设定

> **如果在生活中真的给朋友写信介绍，就要去查真实的资料。**
> 考场上没有资料、只有 100 个词 —— 这时候设定是唯一可行的办法。

### 一句话

> **题目没给的细节，考场上由我们设定：要具体、前后说法一致、不跟题目矛盾。**`,
  },
  {
    id: 'c73-reply-2026-family-letters',
    category: 'letter_notice',
    title: '7.3 · 完整回信：2026 英一「家书」（四样全用得上，约 100 词）',
    tag: '第7讲 · 回信范文',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[I am glad the letters moved you.]] [[They are letters that members of ordinary Chinese families wrote to one another, mostly in the 1970s and 1980s, when few homes had a phone.]] [[In one of them, a father working far from home asks his daughter whether her new shoes fit, and reminds her to wear a coat.]] [[Small details like this are what make them priceless.]] [[Good news, about 200 of these letters are now on display at the City Museum until the end of this month, and entry is free.]]',
    zhMeaning:
      '很高兴这些信打动了你。它们是普通中国家庭的家人互相写的信，大多写于 20 世纪 70 年代和 80 年代，那时很少有人家里有电话。其中一封里，一位远离家乡工作的父亲问女儿新鞋合不合脚，提醒她穿外套。正是这样的小细节让它们无价。好消息：大约 200 封这样的信正在市博物馆展出，展到本月月底，免费入场。',
    usageTip:
      'members of 不能省掉 —— 如果写成 families wrote to one another，意思就成了一个家庭写信给另一个家庭，不是一家人之间互相写信。',
    detail: `### 来信（2026 英一）

> Hi Li Ming, I was moved by the Chinese family's handwritten letters you posted yesterday. They are priceless. Could you please tell me a bit more about them? And are they currently on public display somewhere? I'm keen to see them in person. Thanks, Paul.

### Paul 问了什么 → 四样里要写哪几样？

| Paul 问的 | 对应四样里的哪一样 |
|---|---|
| \`tell me a bit more about them\`（他只在网上看过你贴出来的这些信，**不知道是谁写的、什么时候写的**） | **① 是什么 + ② 从哪来** |
| 他自己已经说了 \`priceless\`（无价之宝）→ **你不用再说这些信很珍贵** | **③ 值得看在哪** —— 给他**一封信里的具体内容** |
| \`on public display somewhere\` + \`see them in person\` | **④ 怎么去看** —— 在哪里展出、展到什么时候、要不要门票 |

> 这样看下来，**四样在这道题里全都用得上。**

### 名字不用自己想定

> **Paul 信里已经写了 \`handwritten letters\`，我们就用读者自己用过的词** —— 他一定读得懂。

### 题目没给的细节由我们设定

> 这些信大多写于 **20 世纪 70 年代和 80 年代**；挑**一封父亲写给女儿的信**；**城市博物馆**展到月底，**免费参观**。

### 全文

\`\`\`
Dear Paul,

I am glad the letters moved you.

They are letters that members of ordinary Chinese families wrote to one another,
  mostly in the 1970s and 1980s, when few homes had a phone.

In one of them, a father working far from home asks his daughter whether her new shoes fit,
  and reminds her to wear a coat.
Small details like this are what make them priceless.

Good news, about 200 of these letters are now on display at the City Museum
  until the end of this month, and entry is free.

Shall we go together this Saturday?

Best wishes,
Li Ming
\`\`\`

**整封信 100 词左右**，Paul 问的两个问题都回答了。

### 五处值得学的地方

**① 开头用回 Paul 自己说的词**

> 他说 \`I was moved\` → 我们就用 \`moved\` 回他：\`I am glad the letters moved you.\`

**② 一句话同时写了「是什么」和「从哪来」**

> \`They are letters that members of ordinary Chinese families wrote to one another, mostly in the 1970s and 1980s, when few homes had a phone.\`
> —— 是普通中国家庭的**家人互相写的信**；大多写于 70、80 年代；
> **后面的 \`when few homes had a phone\` 说出了当时为什么要写信。**

**③ ⚠️ \`members of\` 不能省掉**

> 如果写成 \`families wrote to one another\`，意思就成了**一个家庭写信给另一个家庭**，
> **不是一家人之间互相写信。**

**④ 值得看在哪：写一封信里的细节**

> 父亲问女儿新鞋合不合脚，提醒她穿外套。
> 下一句**用回了 Paul 自己的词 \`priceless\`** —— 他读到就知道，你在回应他说的话。

**⑤ 在哪里展出、展到什么时候、要不要门票，三样都写了**

> \`about 200 of these letters are now on display at the City Museum until the end of this month, and entry is free.\`
> 最后一句约他这个周六一起去，**回应了他说的 \`see them in person\`（想亲眼去看）**。`,
  },
  {
    id: 'c73-reply-2025-craftsmen',
    category: 'letter_notice',
    title: '7.3 · 完整回信：2025 英一「青年手艺人」（篇幅主要给「新在哪里」和「Paul 能做什么」）',
    tag: '第7讲 · 回信范文',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[They will show bamboo weaving, a traditional craft of weaving thin strips of bamboo into baskets and mats.]] [[What is new is that these young craftsmen turn it into lampshades and phone stands for modern homes, and visitors can try weaving a small bookmark themselves.]] [[As for your help, could you set up the tables in the student center at 2 on Friday afternoon, and show visitors how to start?]]',
    zhMeaning:
      '他们会展示竹编，这是一门把细竹条编成篮子和席子的传统手艺。新鲜的地方在于，这些年轻手艺人把它做成了现代家庭的灯罩和手机支架，参观者还可以自己试着编一枚小书签。至于你的帮忙，周五下午两点你能在学生中心帮我们摆一下桌子，并教参观者怎么开始吗？',
    usageTip:
      '来信里还有一个词不能漏掉 —— innovative（创新的），所以还要写出这门手艺新在哪里。',
    detail: `### 来信（2025 英一）

> Dear Li Ming, I was really excited to hear that you'd invite some young craftsmen to demonstrate their **innovative** craftmaking on campus. May I know more about what they'll show? Also, I'd like to help with your preparation work. Please let me know what I can do. Yours, Paul

### 这封回信里介绍手艺的那几句，四样里要写哪几样？

| Paul 问的 / 信里的词 | 对应四样里的哪一样 |
|---|---|
| \`what they'll show\` | **① 是什么** |
| **\`innovative\`（创新的）不能漏掉** | **③ 值得看在哪 → 写成「这门手艺新在哪里」** |
| 从哪来 | **② 用一个词说明就够了** —— \`traditional\` |
| \`what I can do\` | **④ 怎么去试 → 在这道题里变成了「Paul 能帮什么忙」** |

### 题目没说是哪种手艺 → 我们设定

> 设定为**竹编** \`bamboo weaving\`，后面再跟一句说明竹编是什么。

### 全文

\`\`\`
Dear Paul,

They will show bamboo weaving,
  a traditional craft of weaving thin strips of bamboo into baskets and mats.

What is new is that these young craftsmen turn it into lampshades and phone stands
  for modern homes, and visitors can try weaving a small bookmark themselves.

As for your help, could you set up the tables in the student center
  at 2 on Friday afternoon, and show visitors how to start?

Best wishes,
Li Ming
\`\`\`

### 这道题的篇幅分配

> **篇幅主要给了两件事**：这门手艺**新在哪里**，和 **Paul 能做什么**。
> **「从哪来」只写了一个 \`traditional\`。**

### 三处值得学的地方

**① 名字用第二种写法**

> \`bamboo weaving, a traditional craft of weaving thin strips of bamboo into baskets and mats\`
> —— 类别词 \`a traditional craft\` + **这门手艺怎么做**（把细竹条编成篮子和席子）。

**② \`What is new is that …\` 直接对准 \`innovative\`**

> 老手艺做出新东西：把竹编做成**现代家庭的灯罩和手机支架**。
> 再加一句 **参观者可以自己试着编一枚小书签**。

**③ Paul 的请求要给具体的事**

> **什么时候**（周五下午两点）、**到哪里**（学生中心）、**做什么事**（摆桌子，并教参观者怎么开始）。`,
  },
  {
    id: 'c73-e2-2025-short-play',
    category: 'letter_notice',
    title: '7.3 · 完整邮件：2025 英二「改编自古典小说的短剧」（约 100 词）',
    tag: '第7讲 · 英二范文',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[It is based on Journey to the West, a classic Chinese novel about a monk and his three disciples on a long journey to India.]] [[Our play shows the famous story in which the monkey king sees through the white bone demon\'s tricks three times.]] [[Would you like to play Pigsy, the greedy but funny pig?]] [[We rehearse every Saturday afternoon. Please let me know by Friday.]]',
    zhMeaning:
      '它改编自《西游记》，这是一部讲一位和尚和他的三个徒弟长途跋涉去印度的中国古典小说。我们的短剧演的是那个有名的故事：孙悟空三次看穿白骨精的诡计。它用英语演出，时长约 15 分钟。你愿意演猪八戒吗，就是那个贪吃又滑稽的猪？我们每周六下午排练，请在周五之前告诉我。',
    usageTip:
      '《西游记》有通用的英文名 Journey to the West，后面再加一句说这部小说讲的是什么。',
    detail: `### 题目（2025 英二，10 分）

> Suppose you are planning a short play based on a classic Chinese novel. Write your friend John an email to 1. introduce the play and 2. invite him to take part in it. Write your answer in about 100 words.

### 四样里要写哪几样？

| 四样 | 这道题里对应什么 |
|---|---|
| **② 从哪来** | 这部短剧**改编自哪一部小说** |
| **① 是什么** | 短剧**演小说里的哪一段** |
| **④ 怎么去试** | 就是题目的第二项 —— **邀请 John 来演**：请他演什么角色、什么时候排练 |

### 小说的名字怎么写成英文

> 我们选《西游记》，它**有通用的英文名** \`Journey to the West\`。
> **后面再加一句，说这部小说讲的是什么。**

### 全文

\`\`\`
Dear John,

I'm planning a short play for our school's culture festival next month,
  and I would love you to join us.

It is based on Journey to the West, a classic Chinese novel about a monk
  and his three disciples on a long journey to India.

Our play shows the famous story in which the monkey king sees through
  the white bone demon's tricks three times.

It will be performed in English and lasts about 15 minutes.

Would you like to play Pigsy, the greedy but funny pig?

We rehearse every Saturday afternoon. Please let me know by Friday.

Best wishes,
Li Ming
\`\`\`

### 五处值得学的地方

**① 第一句同时交代了两件事**

> \`I'm planning a short play for our school's culture festival next month, and I would love you to join us.\`
> —— **为什么写**（下个月学校文化节的短剧）+ **邀请他参加**。

**② 通用译名 + 一句解释**

> \`Journey to the West, a classic Chinese novel about a monk and his three disciples on a long journey to India\`
> —— 名字他见过，**后面这半句说清这部小说讲的是什么**。

**③ 「是什么」写的是短剧演哪一段**

> \`the famous story in which the monkey king sees through the white bone demon's tricks three times\`
> —— 三打白骨精：白骨精三次变成人来骗唐僧，孙悟空三次都看穿了。

**④ 演出的语言和时长要交代**

> \`It will be performed in English and lasts about 15 minutes.\` —— **他才好判断自己能不能演。**

**⑤ 邀请要给三样**

| 要素 | 写法 |
|---|---|
| **演什么角色** | \`Pigsy, the greedy but funny pig\`（**后面加一个短语说明这个角色**） |
| **什么时候排练** | 每周六下午 |
| **几号前回复** | 周五之前 |

> **小说讲什么、短剧演哪一段、请他演谁、什么时候排练** —— 这封信都写了，他读完就能决定来不来。`,
  },
  {
    id: 'c73-e2-2026-travel-video',
    category: 'letter_notice',
    title: '7.3 · 完整邮件：2026 英二「朋友一家的中国旅行视频」（四样一样都用不上）',
    tag: '第7讲 · 英二范文',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      '[[I watched it twice, and I loved the part where your little sister watched the pandas eating bamboo in Chengdu, she looked so excited.]] [[Which city did you enjoy most, and how did you travel between cities?]] [[Did anything about daily life here surprise you?]]',
    zhMeaning:
      '我看了两遍，最喜欢的是你小妹妹在成都看大熊猫吃竹子的那一段，她看起来兴奋极了。我真的很想多知道一些你们的旅程。你最喜欢哪座城市？你们在城市之间是怎么走的？这里日常生活里有没有什么让你觉得意外？',
    usageTip:
      '读信的人自己去过看过的东西，就不用再介绍 —— 先看题目问什么，再决定介绍不介绍、介绍哪几样。',
    detail: `### 题目（2026 英二，10 分）

> Suppose your friend Jack has shared with you a video of his family's travel in China. Write an email to tell him 1. how you feel about the video, and 2. your wish to learn more about their travel. Write your answer in about 100 words.

### 这一次要给他介绍中国的景点吗？

> **不用。**
> **视频是 Jack 一家自己拍的，那些地方他们去过、也看过。**
> **读信的人自己去过看过的东西，就不用再介绍** —— 所以**四样在这道题里一样都用不上。**

### 题目要的是两件事

| # | 要写什么 | 怎么写 |
|---|---|---|
| **1** | **你看了视频的感受** | 要写出**视频里让你有这种感受的一个画面** |
| **2** | **你想多知道的是** | 要写成**几个具体的问题**，让他能回答 |

### 题目没给画面 → 我们设定

> 视频里拍了什么，题目没说。我们设定一个画面：**他妹妹在成都看大熊猫吃竹子。**

### 全文

\`\`\`
Dear Jack,

Thank you for sharing the video of your family's trip.

I watched it twice, and I loved the part where your little sister
  watched the pandas eating bamboo in Chengdu, she looked so excited.

I would really like to know more about your journey.
Which city did you enjoy most, and how did you travel between cities?
Did anything about daily life here surprise you?

Best wishes,
Li Ming
\`\`\`

### 三处值得学的地方

**① 感受要配一个画面**

> ❌ 只写 \`I think the video is very interesting.\` —— **他不知道你看到了什么。**
> ✅ \`I loved the part where your little sister watched the pandas eating bamboo in Chengdu, she looked so excited.\`
> —— **一个具体的画面**，他一看就知道你认真看了。

**② 想多知道的，要写成具体的问题**

> \`Which city did you enjoy most, and how did you travel between cities?\`
> \`Did anything about daily life here surprise you?\`
> —— **具体的问题他才能回答。**

**③ 落款照题目**

> 题目要求署名 \`Li Ning\` → 落款就写 \`Li Ning\`。

### 一句话

> **先看题目问什么，再决定介绍不介绍、介绍哪几样。**`,
  },
  {
    id: 'c73-summary-check',
    category: 'letter_notice',
    title: '7.3 · 收一页：介绍一样中国的东西怎么写（附三句自查）',
    tag: '第7讲 · 方法',
    source: '7.3 介绍一样中国的东西：四样',
    enTemplate:
      'Pick from the four things: [[what it is]], [[where it comes from]], [[what makes it worth a look]], and [[how to see or try it]]. For the name, [[use the standard English name if there is one]]; otherwise say [[what kind of thing it is]] and add one feature, or [[write the pinyin and explain it in a sentence]].',
    zhMeaning:
      '从四样里挑：是什么、从哪儿来、值得看在哪儿、怎么去看或怎么试。名字怎么写：有通用译名就照用；没有就用一个他认识的词说出这是哪一类东西、再加一个特点；想保留中文叫法，就写拼音加一句解释。',
    usageTip:
      '写完问自己三句：他读完想象得出这是什么吗？「值得看」的那一句有一个画面吗？「怎么去」的那一句，他明天能照着去吗？',
    detail: `### 四样

| 四样 | 怎么写 |
|---|---|
| **① 是什么** | 先用一个**他认识的词**说出这是哪一类东西，再说它的一个特点 |
| **② 从哪儿来** | 写**离现在多少年**，**不写朝代**；能说出**当初为什么会有它**，就更好 |
| **③ 值得看在哪儿** | 给**一个画面、一个细节**；**不写「很有名」「文化瑰宝」这种换一样东西也能说的话** |
| **④ 怎么去看 / 怎么试** | 写清**在哪里、什么时候、做什么**，他读完能照着去 |

### 中文名字三种写法

| 写法 | 什么时候 |
|---|---|
| **有通用译名就照用** | \`The Spring Festival\` / \`Peking Opera\` / \`Journey to the West\` |
| **类别词 + 一个特点** | \`letters that family members wrote to each other by hand\` |
| **拼音 + 一句解释** | \`zongzi, sticky rice wrapped in bamboo leaves\` |

### 题目没给的细节

> 考场上**由我们设定**：要**具体**、**前后说法一致**、**不跟题目矛盾**。

### 写哪几样，看题目问什么

> **读信的人自己见过的，就不介绍。**

### 写完问自己三句

1. **他读完想象得出这是什么吗？**
2. **「值得看」的那一句，有一个画面吗？**
3. **「怎么去」的那一句，他明天能照着去吗？**

### 回到开头那两句

| | 读完知道什么 |
|---|---|
| ❌ \`Chinese tea has a long history. It is famous all over the world.\` | 那位朋友读完，**什么也不知道** |
| ✅ 用四样写的龙井那一段 | Tom 读完，**知道这是西湖边的一种绿茶**，也**知道四月可以去龙井村喝一杯新茶** |`,
  },
];
