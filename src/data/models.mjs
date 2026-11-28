/**
 * Models 模块的唯一数据源。
 *
 * 改价格、加模型，只动这个文件 —— 对比表和「新模型」时间线都由它渲染。
 * 以前同一行数据在页面上重复三遍（三个排序 tab 各一份），改一次价格要改三处；
 * 现在排序由组件算，数据只有一份。
 *
 * 字段说明见每条记录上方的注释。数据来源：原 docs/agent/model-comparison.mdx（2026-10 快照）。
 */

/**
 * 厂商：一个厂商一条记录。
 * 地区(region)：cn = 国内，global = 海外。用于筛选与展示。
 * 平台(platform)：去哪儿拿到 API。原文没写的留空字符串，**不编**。
 */
export const VENDORS = {
  DeepSeek: { region: 'cn', platform: 'DeepSeek 官方 API' },
  阿里: { region: 'cn', platform: '阿里云百炼 / PAI' },
  智谱: { region: 'cn', platform: '智谱开放平台（bigmodel.cn）' },
  字节: { region: 'cn', platform: '火山方舟' },
  月之暗面: { region: 'cn', platform: 'Kimi 开放平台' },
  快手: { region: 'cn', platform: '' },
  MiniMax: { region: 'cn', platform: '' },
  生数科技: { region: 'cn', platform: '' },
  OpenAI: { region: 'global', platform: '官方 API / AWS Bedrock / Azure' },
  Anthropic: { region: 'global', platform: '官方 API / AWS Bedrock / Vertex AI' },
  Google: { region: 'global', platform: '官方 API / Vertex AI' },
  'Black Forest Labs': { region: 'global', platform: '' },
  Runway: { region: 'global', platform: '' },
};

/**
 * 模型记录。
 *
 * id         模型 ID —— 调用时要粘贴的那个，表格第一列
 * name       展示名（目前与 id 相同，保留字段以便日后有中文名）
 * vendor     引用 VENDORS 的 key
 * modality   text | image | video
 * tier       质量档 —— 沿用原文的档位词，各模态的词不同（那些词本身有信息量，不强行统一）
 * tierRank   质量排序，1 = 最好。取自原文「按质量」tab 的顺序
 * priceText  价格原文 —— 原样展示，**不解析**（有「¥8（高峰）/ ¥4（空闲）」这类混合写法）
 * priceRank  价格排序，1 = 最便宜。取自原文「按价格」tab 的顺序
 * desc       一句话说明
 * releasedAt 发布日期 YYYY-MM 或 YYYY-MM-DD —— 【已填】首次公开发布日（预览/内测算首次公开）
 * dateNote   日期口径备注（如「预览版」「官方只公布到月」）—— 没有歧义就不写
 * sourceUrl  日期出处 —— 这些日期是联网查的，不是原文里的，所以把链接存下来以便核对
 * status     active | deprecated
 *
 * 注意 tierRank / priceRank 是**原文作者的排序**，不是算出来的数值。
 * 等价格逐个核对成真实数字后，可以把 priceRank 换成 priceValue。
 */
export const MODELS = [
  // ─────────────── 文本模型（11）───────────────
  {
    id: 'gpt-5.5',
    name: 'gpt-5.5',
    vendor: 'OpenAI',
    modality: 'text',
    tier: '旗舰',
    tierRank: 1,
    priceText: '$30',
    priceRank: 11,
    desc: '综合最强，最贵',
    releasedAt: '2026-04-23',
    sourceUrl: 'https://help.openai.com/gu-in/articles/6825453-chatgpt-release-notes',
    status: 'active',
  },
  {
    id: 'claude-opus-5-5',
    name: 'claude-opus-5-5',
    vendor: 'Anthropic',
    modality: 'text',
    tier: '旗舰',
    tierRank: 2,
    priceText: '$25',
    priceRank: 10,
    desc: '编程 / 长文最强',
    releasedAt: '2026-09-22',
    sourceUrl: 'https://platform.claude.com/docs/en/models/opus-5-5/overview',
    status: 'active',
  },
  {
    id: 'kimi-k3',
    name: 'kimi-k3',
    vendor: '月之暗面',
    modality: 'text',
    tier: '旗舰',
    tierRank: 3,
    priceText: '约 $14',
    priceRank: 7,
    desc: '国产旗舰，1M 上下文',
    releasedAt: '2026-07-16',
    sourceUrl: 'https://www.news.cn/20260722/b30488b885c348269c9aedc231145d05/c.html',
    status: 'active',
  },
  {
    id: 'qwen-max',
    name: 'qwen-max',
    vendor: '阿里',
    modality: 'text',
    tier: '旗舰',
    tierRank: 4,
    priceText: '中档',
    priceRank: 9,
    desc: 'benchmark 冠军',
    releasedAt: '',
    dateNote: '官方未公布首发日期，只有升级日与快照锚点',
    status: 'active',
  },
  {
    id: 'deepseek-v4-pro',
    name: 'deepseek-v4-pro',
    vendor: 'DeepSeek',
    modality: 'text',
    tier: '旗舰',
    tierRank: 5,
    priceText: '约 $4–5',
    priceRank: 6,
    desc: '综合旗舰、性价比之王',
    releasedAt: '2026-04-24',
    sourceUrl: 'https://m.cnstock.com/commonDetail/685343',
    status: 'active',
  },
  {
    id: 'claude-sonnet-5',
    name: 'claude-sonnet-5',
    vendor: 'Anthropic',
    modality: 'text',
    tier: '高端',
    tierRank: 6,
    priceText: '中档',
    priceRank: 8,
    desc: 'Claude 里的性价比',
    releasedAt: '2026-06-30',
    sourceUrl: 'https://platform.claude.com/docs/en/models/sonnet-5/overview',
    status: 'active',
  },
  {
    id: 'kimi-k2.6',
    name: 'kimi-k2.6',
    vendor: '月之暗面',
    modality: 'text',
    tier: '高性价比',
    tierRank: 7,
    priceText: '约 $3.5',
    priceRank: 5,
    desc: 'Agent 多步编排',
    releasedAt: '2026-04-20',
    sourceUrl: 'https://kw.beijing.gov.cn/xwdt/kcyx/xwdtyqqy/202604/t20260427_4616043.html',
    status: 'active',
  },
  {
    id: 'deepseek-v4-flash',
    name: 'deepseek-v4-flash',
    vendor: 'DeepSeek',
    modality: 'text',
    tier: '高性价比',
    tierRank: 8,
    priceText: '¥8（高峰）/ ¥4（空闲）',
    priceRank: 1,
    desc: '超便宜、吞吐高',
    releasedAt: '2026-04-24',
    dateNote: '与 V4 Pro 同批的预览版首发',
    sourceUrl: 'https://static.cdsb.com/micropub/Articles/202604/71595f474b46b4c78f6c92421d08df73.html',
    status: 'active',
  },
  {
    id: 'qwen-flash',
    name: 'qwen-flash',
    vendor: '阿里',
    modality: 'text',
    tier: '高性价比',
    tierRank: 9,
    priceText: '便宜',
    priceRank: 2,
    desc: '长上下文工程 Agent',
    releasedAt: '2025-07-28',
    dateNote: '官网文档的官方快照日',
    sourceUrl: 'https://www.alibabacloud.com/help/en/model-studio/qwen-flash.md',
    status: 'active',
  },
  {
    id: 'glm-flash',
    name: 'glm-flash',
    vendor: '智谱',
    modality: 'text',
    tier: '高性价比',
    tierRank: 10,
    priceText: '便宜',
    priceRank: 3,
    desc: '编程接近 Opus',
    releasedAt: '',
    dateNote: '智谱官方没有名为 glm-flash 的模型 ID，需先确认对应哪一代 Flash',
    status: 'active',
  },
  {
    id: 'doubao-seed-2.1-pro',
    name: 'doubao-seed-2.1-pro',
    vendor: '字节',
    modality: 'text',
    tier: '高性价比',
    tierRank: 11,
    priceText: '便宜',
    priceRank: 4,
    desc: '便宜量大',
    releasedAt: '2026-06-23',
    sourceUrl: 'https://baike.baidu.com/item/%E8%B1%86%E5%8C%85%E5%A4%A7%E6%A8%A1%E5%9E%8B2.1%20Pro/68086478',
    status: 'active',
  },

  // ─────────────── 图片模型（5）───────────────
  {
    id: 'flux-1.1-pro',
    name: 'flux-1.1-pro',
    vendor: 'Black Forest Labs',
    modality: 'image',
    tier: '写实强',
    tierRank: 1,
    priceText: '$0.04/张',
    priceRank: 4,
    desc: '可控、可本地部署',
    releasedAt: '2024-10-02',
    sourceUrl: 'https://bfl.ai/blog/24-10-02-flux',
    status: 'active',
  },
  {
    id: 'imagen-4',
    name: 'imagen-4',
    vendor: 'Google',
    modality: 'image',
    tier: '写实',
    tierRank: 2,
    priceText: '$0.02–0.04/张',
    priceRank: 2,
    desc: '照片级写实',
    releasedAt: '2025-06-24',
    dateNote: '首次公开为付费预览版；正式发布(GA) 为 2025-08-14',
    sourceUrl: 'https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/imagen/4-0-generate',
    status: 'active',
  },
  {
    id: 'seedream',
    name: 'seedream',
    vendor: '字节',
    modality: 'image',
    tier: '中文友好',
    tierRank: 3,
    priceText: '¥0.2/张',
    priceRank: 5,
    desc: '中文最强，即梦/豆包接入',
    releasedAt: '',
    dateNote: 'seedream 是系列名、不是模型 ID，确定到哪一代才能给日期',
    status: 'active',
  },
  {
    id: 'wan2.2-t2i',
    name: 'wan2.2-t2i',
    vendor: '阿里',
    modality: 'image',
    tier: '高性价比',
    tierRank: 4,
    priceText: '¥0.03–0.2/张',
    priceRank: 3,
    desc: '最便宜之一',
    releasedAt: '2025-07',
    dateNote: '官方只公布到月；日级日期来自第三方模型库',
    sourceUrl: 'https://developer.aliyun.com/article/1675344',
    status: 'active',
  },
  {
    id: 'flux-schnell',
    name: 'flux-schnell',
    vendor: 'Black Forest Labs',
    modality: 'image',
    tier: '草稿',
    tierRank: 5,
    priceText: '$0.003/张',
    priceRank: 1,
    desc: '最便宜草稿',
    releasedAt: '2024-08-01',
    sourceUrl: 'https://bfl.ai/blog/24-08-01-bfl',
    status: 'active',
  },

  // ─────────────── 视频模型（12）───────────────
  {
    id: 'kling-v3',
    name: 'kling-v3',
    vendor: '快手',
    modality: 'video',
    tier: '旗舰',
    tierRank: 1,
    priceText: '¥45/条起（积分）',
    priceRank: 12,
    desc: '旗舰',
    releasedAt: '2026-01-31',
    dateNote: '发布并内测日；全球上线 2026-02-05，全量开放 2026-03-05',
    sourceUrl: 'https://m.ithome.com/html/0918081.htm',
    status: 'active',
  },
  {
    id: 'veo-3.1',
    name: 'veo-3.1',
    vendor: 'Google',
    modality: 'video',
    tier: '出海精品',
    tierRank: 2,
    priceText: '$0.06/秒',
    priceRank: 6,
    desc: '148 秒、原生音频',
    releasedAt: '2025-10-15',
    dateNote: '首次公开为付费预览版；正式发布(GA) 为 2025-11-17',
    sourceUrl: 'https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/veo/3-1-generate',
    status: 'active',
  },
  {
    id: 'gen4',
    name: 'gen4',
    vendor: 'Runway',
    modality: 'video',
    tier: '专业',
    tierRank: 3,
    priceText: '$0.05/秒',
    priceRank: 3,
    desc: '4K、跨镜头一致',
    releasedAt: '2025-03-31',
    sourceUrl: 'https://exame.com/negocios/runway-startup-cinema-audiovisual-softbank-nvidia/',
    status: 'active',
  },
  {
    id: 'seedance-2.5',
    name: 'seedance-2.5',
    vendor: '字节',
    modality: 'video',
    tier: '长镜头',
    tierRank: 4,
    priceText: '$0.11/秒（480p）',
    priceRank: 10,
    desc: '30 秒长片',
    releasedAt: '2026-07-31',
    sourceUrl: 'https://m.ithome.com/html/984113.htm',
    status: 'active',
  },
  {
    id: 'seedance-2.0',
    name: 'seedance-2.0',
    vendor: '字节',
    modality: 'video',
    tier: '旗舰',
    tierRank: 5,
    priceText: '$0.07/秒（4K 最高 $1.37）',
    priceRank: 7,
    desc: '唯一支持 4K',
    releasedAt: '2026-02-12',
    sourceUrl: 'http://www.163.com/dy/article/KLLGL9MS0514BE2Q.html',
    status: 'active',
  },
  {
    id: 'kling-v2-6',
    name: 'kling-v2-6',
    vendor: '快手',
    modality: 'video',
    tier: '写实人物',
    tierRank: 6,
    priceText: '¥12/条起（积分）',
    priceRank: 11,
    desc: '中文口型最稳',
    releasedAt: '2025-12-01',
    sourceUrl: 'https://www.bianews.com/news/details?id=226873',
    status: 'active',
  },
  {
    id: 'MiniMax-H3',
    name: 'MiniMax-H3',
    vendor: 'MiniMax',
    modality: 'video',
    tier: '性价比',
    tierRank: 7,
    priceText: '$0.11/秒（768p）',
    priceRank: 9,
    desc: '2K、原生音频',
    releasedAt: '2026-07-31',
    dateNote: '发布日；开源权重 2026-08-03',
    sourceUrl: 'https://www.minimax.cn/news/minimax-h3-open-source',
    status: 'active',
  },
  {
    id: 'wan3.0',
    name: 'wan3.0',
    vendor: '阿里',
    modality: 'video',
    tier: '性价比',
    tierRank: 8,
    priceText: '$0.07/秒（480p）',
    priceRank: 8,
    desc: '30 秒、1080p',
    releasedAt: '2026-08-24',
    dateNote: '正式上线日；此前公测十余天',
    sourceUrl: 'https://news.qq.com/rain/a/20260824A05EWZ00',
    status: 'active',
  },
  {
    id: 'kling-v2-5-turbo',
    name: 'kling-v2-5-turbo',
    vendor: '快手',
    modality: 'video',
    tier: '性价比',
    tierRank: 9,
    priceText: '¥5/条起（积分）',
    priceRank: 4,
    desc: '快速便宜',
    releasedAt: '2025-09-23',
    sourceUrl: 'https://kuaishou.gcs-web.com/zh-hans/news-releases/news-release-details/kelingai-25-turboshipinmoxingshangxian',
    status: 'active',
  },
  {
    id: 'seedance-2.0-fast',
    name: 'seedance-2.0-fast',
    vendor: '字节',
    modality: 'video',
    tier: '性价比',
    tierRank: 10,
    priceText: '$0.06/秒（480p）',
    priceRank: 5,
    desc: '快速走量',
    releasedAt: '2026-02-12',
    dateNote: '与 Seedance 2.0 同日上线',
    sourceUrl: 'https://m.jiemian.com/article/14101134.html',
    status: 'active',
  },
  {
    id: 'seedance-2.0-mini',
    name: 'seedance-2.0-mini',
    vendor: '字节',
    modality: 'video',
    tier: '性价比',
    tierRank: 11,
    priceText: '$0.04/秒（480p）',
    priceRank: 2,
    desc: '草稿、试提示词',
    releasedAt: '2026-06-16',
    sourceUrl: 'http://www.iheima.com/article-398622.html',
    status: 'active',
  },
  {
    id: 'vidu',
    name: 'vidu',
    vendor: '生数科技',
    modality: 'video',
    tier: '性价比',
    tierRank: 12,
    priceText: '¥0.04/条起',
    priceRank: 1,
    desc: '批量预演、最便宜',
    releasedAt: '2024-04-27',
    dateNote: '首次发布日；全球上线 2024-07-30',
    sourceUrl: 'http://www.chinanews.com.cn/cj/2024/04-27/10207442.shtml',
    status: 'active',
  },
];

/** 模态的展示名 */
export const MODALITY_LABEL = {
  text: '文本',
  image: '图片',
  video: '视频',
};

/** 计价单位的说明（各模态口径不同，别混着比） */
export const PRICE_UNIT = {
  text: '元 / 百万 token（输出价为主）',
  image: '元 / 张（订阅制的标月费）',
  video: '元 / 秒（480p 起步价）或元 / 条',
};

/** 取某模态的模型，可按地区过滤 */
export function modelsOf(modality, region) {
  return MODELS.filter(
    (m) => m.modality === modality && (!region || VENDORS[m.vendor]?.region === region),
  );
}

/** 取有发布日期的模型，按日期倒序 —— 「新模型」时间线用 */
export function releasedModels() {
  return MODELS.filter((m) => m.releasedAt).sort((a, b) =>
    b.releasedAt.localeCompare(a.releasedAt),
  );
}

/**
 * 取还没填发布日期的模型。
 * 单独列在时间线末尾，**不能静默丢掉** —— 否则这 3 个模型在页面上会凭空消失。
 */
export function undatedModels() {
  return MODELS.filter((m) => !m.releasedAt);
}
