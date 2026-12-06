export type WritingNoteCategory =
  | 'kaoyan1_essay'
  | 'kaoyan2_chart'
  | 'letter_notice'
  | 'cet6_essay'
  | 'custom';

export interface WritingReciteNote {
  id: string;
  category: WritingNoteCategory;
  title: string;
  tag: string;
  /** 支持用 [[短语]] 标记需要背诵自测遮挡的高分表达 */
  enTemplate: string;
  zhMeaning: string;
  usageTip: string;
}

export const WRITING_CATEGORY_LABELS: { key: 'all' | WritingNoteCategory; label: string }[] = [
  { key: 'all', label: '全部笔记' },
  { key: 'kaoyan1_essay', label: '英一图画' },
  { key: 'kaoyan2_chart', label: '英二图表' },
  { key: 'letter_notice', label: '应用文小作文' },
  { key: 'cet6_essay', label: '六级作文' },
  { key: 'custom', label: '我的笔记' },
];

export const BUILTIN_WRITING_NOTES: WritingReciteNote[] = [
  {
    id: 'w-k1-open',
    category: 'kaoyan1_essay',
    title: '英一大作文 · 图画描述万能开篇（人物动作/双图对比）',
    tag: '第1段 · 描图',
    enTemplate:
      '[[As is vividly depicted in the cartoon]], a thought-provoking scene unfolds before our eyes: [[what strikes us most is that]] the protagonist is endeavoring to pursue his goal [[despite the formidable obstacles ahead]].',
    zhMeaning:
      '正如漫画中生动描绘的那样，一幅发人深省的画面展现在我们眼前：最令我们触动的是，尽管前方障碍重重，主人公仍在努力追求自己的目标。',
    usageTip: '替换 the protagonist 与具体动作即可套用绝大多数个人品质、坚持奋斗类图画题。',
  },
  {
    id: 'w-k1-meaning',
    category: 'kaoyan1_essay',
    title: '英一大作文 · 寓意揭示与原因剖析模板',
    tag: '第2段 · 析意',
    enTemplate:
      '[[Simple as the drawing may seem]], its symbolic meaning [[merits our deep reflection]]. [[What the cartoonist intends to convey is that]] genuine progress [[hinges not merely on]] external conditions, [[but rather on]] persistent dedication and inner resilience.',
    zhMeaning:
      '尽管这幅画看似简单，但其象征意义值得我们深思。漫画作者想要传达的是，真正的进步不仅取决于外部条件，更取决于持续的投入与内在的韧性。',
    usageTip: '适合第2段首句破题，使用倒装 Simple as... 与 not merely... but rather... 提升句式得分。',
  },
  {
    id: 'w-k1-end',
    category: 'kaoyan1_essay',
    title: '英一大作文 · 辩证总结与呼吁升华结尾',
    tag: '第3段 · 升华',
    enTemplate:
      '[[Taking all these factors into account]], we may safely arrive at the conclusion that [[it is high time that we attached greater importance to]] cultivating such virtues. [[Only in this way can we]] embrace a brighter and more sustainable future.',
    zhMeaning:
      '综合以上因素，我们可以有把握地得出结论：现在正是我们更加重视培养这种美德的时候了。唯有如此，我们才能拥抱更加光明且可持续的未来。',
    usageTip: '虚拟语气 it is high time that + 过去式，搭配 Only 倒装句收尾，考场稳拿结构高分。',
  },
  {
    id: 'w-k2-bar-line',
    category: 'kaoyan2_chart',
    title: '英二大作文 · 柱状图 / 折线图数据描述黄金句架',
    tag: '第1段 · 趋势/极值',
    enTemplate:
      '[[The bar chart clearly illustrates]] the striking changes in [[the targeted survey]] over the specified period. [[Noticeably, the figure for X surged dramatically from]] A to B, [[whereas Y witnessed a steady decline]], accounting for [[merely C% of the total]].',
    zhMeaning:
      '柱状图清晰地展示了该调查在特定时期内的显著变化。值得注意的是，X 的数值从 A 急剧攀升至 B，而 Y 则呈稳步下降趋势，仅占总数的 C%。',
    usageTip: '数据段务必“先总述主题，再挑最大值/最小值/反差最明显的两组数据对比”，切忌流水账全抄。',
  },
  {
    id: 'w-k2-pie-table',
    category: 'kaoyan2_chart',
    title: '英二大作文 · 饼图占比与表格分组对比句式',
    tag: '第1段 · 占比/对比',
    enTemplate:
      '[[As can be observed from the pie chart]], respondents choosing X [[constitute the largest proportion]], [[reaching up to A%]], [[followed closely by]] Y at B%. [[By stark contrast]], Z [[occupies a negligible share]] of only C%.',
    zhMeaning:
      '从饼图中可以看出，选择 X 的受访者占比最大，高达 A%，紧随其后的是占 B% 的 Y。形成鲜明对比的是，Z 仅占微不足道的 C%。',
    usageTip: '替换 X/Y/Z 与数字，灵活使用 constitute the largest proportion / by stark contrast。',
  },
  {
    id: 'w-k2-reason',
    category: 'kaoyan2_chart',
    title: '英二大作文 · 社会/科技/消费类双原因剖析段',
    tag: '第2段 · 归因',
    enTemplate:
      '[[A multitude of factors can account for]] this phenomenon. [[First and foremost]], the rapid advancement of digital technology [[has reshaped people’s daily habits]]. [[On top of that]], growing public awareness and shifting lifestyle preferences [[have also contributed substantially to]] this trend.',
    zhMeaning:
      '多种因素可以解释这一现象。首先，数字技术的快速发展重塑了人们的日常习惯。此外，公众意识的提升与生活方式偏好的转变也极大地推动了这一趋势。',
    usageTip: '英二 90% 图表题都可以从「技术进步/政策支持」+「观念/需求变化」两个维度展开。',
  },
  {
    id: 'w-letter-suggest',
    category: 'letter_notice',
    title: '小作文 · 建议信 / 回复信（表达喜悦 + 礼貌提建议）',
    tag: '建议/回复信',
    enTemplate:
      '[[I am writing to express my sincere gratitude]] for your invitation and offer several practical suggestions. [[To begin with, it would be advisable if you could]] arrange interactive sessions. [[Furthermore, I wonder if we might]] publicize the event in advance [[so as to attract more participants]].',
    zhMeaning:
      '我写信是为了对您的邀请表达诚挚感谢，并提出几条实用建议。首先，若能安排互动环节将会非常合适。此外，不知我们是否可以提前宣传该活动以吸引更多参与者。',
    usageTip: '小作文第一段必须点明写信目的（1–2句），第二段 2–3 条建议用 To begin with / Furthermore 分点。',
  },
  {
    id: 'w-letter-apology',
    category: 'letter_notice',
    title: '小作文 · 道歉信 / 邀请信 / 投诉信万能过渡与结尾',
    tag: '道歉/邀请/投诉',
    enTemplate:
      '[[Please accept my sincerest apologies for]] any inconvenience caused by my unexpected absence. [[To make up for it]], I would be more than delighted to [[reschedule a meeting at your earliest convenience]]. [[Your kind understanding would be greatly appreciated]].',
    zhMeaning:
      '对于我意外缺席给您带来的任何不便，请接受我最诚挚的歉意。为了弥补这一点，我非常乐意在您方便的时候尽快重新安排一次会面。若蒙谅解，不胜感激。',
    usageTip: '结尾套用 Your kind understanding / prompt reply would be greatly appreciated，注意署名用题目要求的人名（如 Li Ming / Zhang Wei）。',
  },
  {
    id: 'w-letter-notice',
    category: 'letter_notice',
    title: '小作文 · 通知 / 告示（Notice）格式与高频句架',
    tag: '通知 Notice',
    enTemplate:
      '[[This notice is intended to inform you that]] our annual campus cultural festival [[is scheduled to take place]] in the auditorium next Friday. [[All students interested in participating are cordially invited to]] submit their applications before May 10th.',
    zhMeaning:
      '本通知旨在告知大家，一年一度的校园文化节定于下周五在礼堂举行。诚挚欢迎所有有意参加的同学于 5 月 10 日前提交申请。',
    usageTip: 'Notice 首行居中写标题 Notice，落款右下角写举办单位（如 The Students’ Union），无需写 Dear。',
  },
  {
    id: 'w-cet6-contrast',
    category: 'cet6_essay',
    title: '六级作文 · 现象议论与观点对比万能主体段',
    tag: '六级 · 对比立论',
    enTemplate:
      '[[When it comes to]] this issue, opinions vary from person to person. [[Some hold the view that]] it brings undeniable convenience, [[while others contend that]] over-reliance may [[undermine our independent thinking]]. [[From my perspective, a balanced approach is essential]].',
    zhMeaning:
      '谈到这一问题，人们观点各异。一些人认为它带来了不可否认的便利，而另一些人则主张过度依赖可能会削弱我们的独立思考能力。在我看来，采取平衡的态度至关重要。',
    usageTip: '六级 150–200 词议论文通用三段式：引出话题 → 正反观点对比 → 个人立场与做法。',
  },
];
