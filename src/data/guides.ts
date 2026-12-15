import { BRANDS, PRIMARY_BRAND } from './brands';

export type GuideCategory = '核心榜单' | '套餐与选购' | '相关使用指南';

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface GuideArticle {
  slug: string;
  category: GuideCategory;
  title: string;
  description: string;
  updatedAt: string;
  readingTime: string;
  sections: GuideSection[];
  faqs: { q: string; a: string }[];
}

export const GUIDES: GuideArticle[] = [
  // 一、核心榜单类（4 篇）
  {
    slug: 'top-ranking-complete-guide',
    category: '核心榜单',
    title: '魔法上网机场推荐 TOP 榜完整指南：12 家品牌定位、线路与选型逻辑',
    description: '系统拆解魔法机场（mofajichang.top）收录的 12 家机场品牌定位、IPLC/IEPL/BGP 线路差异、倍率规则与新手避坑要点，边缘节点为全站唯一重点主推。',
    updatedAt: '2026-12-15',
    readingTime: '12 分钟',
    sections: [
      {
        heading: '一、为什么选择机场不能只看宣传口号？',
        paragraphs: [
          '在挑选魔法上网服务时，常见误区是只对比首页最显眼的起步月付价格，或者轻信来路不明的“全网第一测速截图”。事实上，机场服务受本地宽带运营商（电信、联通、移动）、晚高峰国际出口拥堵情况以及客户端内核版本影响极大，单一地区的单次测速并不具备普遍代表性。',
          '魔法机场（mofajichang.top）建立 12 家机场品牌档案库的核心目的，是把分散在各处、甚至互相冲突的套餐价格、流量配额、倍率规则、线路架构、协议支持与退款限制整理成可核查的结构化参考，帮助用户在下单前做出理性决策。',
        ],
        bullets: [
          '先看透明倍率：1.0x 倍率意味着消耗 1GB 实际流量只扣除 1GB 账面配额；若遇到 2.0x 或 3.0x 节点，实际可用流量会直接打折。',
          '再看计费周期：除极少数公开了季付/半年付/年付的品牌外，首次购买任何机场都应优先选择月付或小流量包试错，切忌未验证就直接年付。',
          '最后核对入口与政策：确认官方注册入口真实有效、核对是否支持无理由退款（绝大多数虚拟订阅商品均不支持），并避开不明来源的旧邀请码。',
        ],
      },
      {
        heading: '二、TOP 01 唯一重点主推：边缘节点 EdgeNova 解析',
        paragraphs: [
          `「${PRIMARY_BRAND.name}（${PRIMARY_BRAND.englishName}）」是魔法机场全站唯一重点主推品牌。从公开可核验的套餐结构来看，其采用全线 IPLC 专线传输并保持全节点 1.0x 统一倍率，避免了用户在使用高流媒体地区节点时遭遇隐形翻倍扣流。`,
          '在产品组合上，边缘节点同时提供月付标准套餐（120GB/月，¥22，参考 8 折码 xk808 折后 ¥17.6）、限时年付（¥89/年）以及 200GB 一次性不限时流量包，既能满足日常主力需求，也覆盖了低频备用场景。',
        ],
      },
      {
        heading: '三、12 家收录机场品牌核心参数总览',
        paragraphs: [
          '下表直接汇总本站统一数据库中的 12 家机场核心规格，未在公开资料中明确的字段均标注「暂待核实」。',
        ],
        table: {
          headers: ['TOP', '品牌', '月付起步', '线路类型', '流量倍率', '核验状态'],
          rows: BRANDS.map((b) => [
            String(b.rank).padStart(2, '0'),
            `${b.name}（${b.englishName}）`,
            b.pricingSummary.monthly,
            b.lineType,
            b.multiplierRule,
            b.verificationStatus,
          ]),
        },
      },
      {
        heading: '四、不同使用场景的选型建议',
        paragraphs: [
          '如果你需要全线 IPLC 与 1.0x 透明倍率且希望兼顾月付或一次性备用包，可优先查看 TOP 01 边缘节点；若偏好 100GB–1TB 大流量梯度与原生 IP 标注，可对比极连云与光年梯；若看重季付/半年付/年付全周期报价公开以及主机/路由器支持，可查看速界；预算在 ¥15 档位试错则可重点关注快狸与可信云。',
        ],
      },
    ],
    faqs: [
      {
        q: 'TOP 榜的先后顺序是否等于速度排名？',
        a: '不是。边缘节点为本站唯一重点商业主推位（TOP 01），其余 11 家品牌按既定收录顺序排列。本站未开展且不虚构跨地区统一测速排名。',
      },
      {
        q: '为什么光年梯在本站特别强调邀请码 MGibKzrz？',
        a: '核验过程中发现部分第三方旧站仍保留历史邀请码，本站已按最新指定入口修正为 code=MGibKzrz 并记录在冲突清单中。',
      },
    ],
  },
  {
    slug: 'brand-directory-overview',
    category: '核心榜单',
    title: '机场推荐完整品牌目录：12 家收录机场架构与适用人群梳理',
    description: '按 IPLC 专线、IEPL 专线与 BGP+专线三大架构分类梳理 12 家机场品牌，快速定位适合个人办公、4K 影音或移动切换的备选品牌。',
    updatedAt: '2026-12-15',
    readingTime: '8 分钟',
    sections: [
      {
        heading: '一、按线路架构划分的 12 家机场目录',
        paragraphs: [
          '魔法机场收录的 12 家品牌主要分布在 IPLC 专线、IEPL 专线与 BGP 中转+专线三大技术路线中：',
        ],
        bullets: [
          'IPLC 专线阵营：边缘节点 EdgeNova（TOP 01 主推，全线 IPLC 1.0x）、极连云（全 IPLC + 多站 BGP）、光年梯（全程 IPLC 物理专线 + 可选独享）、榴莲云（IPLC/IEPL 组合）。',
          'IEPL 专线阵营：速界（IEPL 企业级专线，四周期价格全公开）、可信云（IEPL + VLESS/Trojan）、云界线（IEPL 基础专线）、大佬云（多线 IEPL + 多地 BGP）、闪电鼠（IEPL 双入口冗余）、神行加速（IEPL 移动端智能选路）。',
          'BGP 中转 + 专线阵营：快狸（BGP 三网优化 + 专线备份，¥15 起）、环球梯（BGP 中转 + IEPL 专线）。',
        ],
      },
      {
        heading: '二、按预算与周期需求快速筛选',
        paragraphs: [
          '预算在 ¥15–¥18 起步的入门档包括：快狸（¥15/50GB）、可信云（¥15/60GB）、极连云（¥18/100GB）、光年梯（¥18/110GB），以及叠加参考 7 折码后约 ¥15.40–¥16.80 起的云界线、大佬云、环球梯、闪电鼠、榴莲云、神行加速。唯一重点主推边缘节点月付原价 ¥22（8 折码后 ¥17.6），并兼具 ¥89 限时年付与 200GB 一次性包。',
        ],
      },
    ],
    faqs: [
      {
        q: '12 家品牌是否都提供独立档案页？',
        a: '是的，每家品牌在 /brands/ 目录下均设有独立深度档案，包含套餐明细表、协议支持与官方注册直达入口。',
      },
    ],
  },
  {
    slug: 'pricing-comparison-guide',
    category: '核心榜单',
    title: '机场推荐与套餐价格对比：月付、年付及不限时流量包怎么选更划算',
    description: '横向对比 12 家机场的月付起步价、年付方案与一次性不限时流量包，揭示单 GB 成本计算时必须注意的流量倍率陷阱。',
    updatedAt: '2026-12-15',
    readingTime: '9 分钟',
    sections: [
      {
        heading: '一、账面月付价格 vs 实际有效成本',
        paragraphs: [
          '计算机场真实性价比时，不能只用“月付价格 ÷ 账面 GB 数”，而应当使用公式：实际每 GB 成本 = 折后价格 ÷（账面流量 ÷ 常用节点倍率）。例如 100GB 月付 ¥18 若全线 1.0x 倍率，实际每 GB 约 ¥0.18；若某低价机场节点普遍为 2.0x 倍率，则有效流量直接减半。',
        ],
      },
      {
        heading: '二、12 家品牌已知年付与一次性流量包汇总',
        paragraphs: [
          '目前公开资料中明确标注了年付或一次性流量包的品牌包括：边缘节点（限时年付 ¥89；200GB 一次性包）、极连云（年付 ¥172.8 起；600GB 不限时 ¥399）、光年梯（年付 ¥172.8 起；限时 ¥89）、速界（极速版年付 ¥255）、可信云（轻量年付 ¥96）。其余品牌长周期报价暂待核实，需在官方注册面板内查看。',
        ],
      },
    ],
    faqs: [
      {
        q: '不限时一次性流量包适合什么人？',
        a: '适合日常消耗极低（每月不足 20GB）、仅在临时查资料或主线路检修时作为备用线路的用户。',
      },
    ],
  },
  {
    slug: 'ranking-criteria',
    category: '核心榜单',
    title: '机场推荐榜单评价标准：8 项透明度维度与商业披露规则',
    description: '公开魔法机场（mofajichang.top）如何收集、核验 12 家机场品牌资料，以及商业主推与资料完整度的严格边界。',
    updatedAt: '2026-12-15',
    readingTime: '7 分钟',
    sections: [
      {
        heading: '一、8 项资料透明度评价维度',
        paragraphs: [
          '本站从套餐信息透明度、价格完整程度、流量规则清晰度、线路资料可核验程度、协议兼容资料、客户端支持资料、退款与服务政策透明度、资料更新时间 8 个维度评估品牌公开资料的完整度。',
          '需要特别强调：资料完整度不等于网络速度评分。在未进行多地长期实测前，本站绝不编造延迟毫秒数、Mbps 峰值或虚假好评率。',
        ],
      },
      {
        heading: '二、资料来源优先级与冲突处理',
        paragraphs: [
          '当参考站点与用户最新提供的官方入口存在冲突时（例如光年梯的旧邀请码问题），本站一律以最新指定入口为准，并在榜单页公开冲突记录。',
        ],
      },
    ],
    faqs: [
      {
        q: '为什么部分字段标注“暂待核实”？',
        a: '因为公开资料未明确披露该品牌季付、半年付或全部节点倍率规则，本站坚持宁缺毋滥原则，不进行猜测或补全。',
      },
    ],
  },

  // 二、套餐与选购类（6 篇）
  {
    slug: 'monthly-vs-annual-plans',
    category: '套餐与选购',
    title: '机场套餐月付与年付对比：如何平衡折扣优惠与试错风险？',
    description: '分析机场月付试错与年付折扣的利弊，结合绝大多数品牌不支持无理由退款的现状，给出分阶段购买策略。',
    updatedAt: '2026-12-15',
    readingTime: '7 分钟',
    sections: [
      {
        heading: '一、首次购买为什么几乎总是建议月付？',
        paragraphs: [
          '在本站核验的 12 家机场中，极连云、光年梯明确标注不提供退款服务，其余品牌也无公开的无理由退款承诺。如果在未确认本地宽带晚高峰连通性的情况下直接购买年付，一旦出现线路不兼容或协议受限，沉没成本将难以挽回。',
        ],
      },
      {
        heading: '二、什么时候可以考虑季付或年付？',
        paragraphs: [
          '建议在月付稳定使用 1–2 个账单周期、确认常用地区（如香港、日本、新加坡、美国）在本地宽带晚高峰（20:00–23:30）表现符合预期后，再结合自身预算考虑速界、极连云、光年梯或边缘节点限时年付等长周期方案。',
        ],
      },
    ],
    faqs: [
      {
        q: '限时年付 ¥89 和常规月付折算有什么区别？',
        a: '限时年付通常流量配额低于常规主力月付档位，属于轻量保号或低频访问定位，购买前需看清每月具体 GB 配额。',
      },
    ],
  },
  {
    slug: 'traffic-multiplier-explained',
    category: '套餐与选购',
    title: '机场流量倍率解析：1.0x、2.0x 与节点倍率对实际成本的影响',
    description: '详细解释机场流量倍率的计算逻辑，以及如何对比全线 1.0x 机场与动态倍率机场的真实性价比。',
    updatedAt: '2026-12-15',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '一、什么是流量倍率？',
        paragraphs: [
          '流量倍率是指客户端通过某个节点消耗 1GB 实际网络数据时，机场后台从你的套餐剩余流量中扣除的数值。1.0x 代表 1:1 扣除；0.5x 代表半价扣流；而 2.0x 或 3.0x 则意味着实际用 1GB 会扣除 2GB 或 3GB 配额。',
        ],
      },
      {
        heading: '二、哪些品牌明确标注了 1.0x 倍率？',
        paragraphs: [
          '在本站核验的 12 家品牌中，边缘节点 EdgeNova、极连云、光年梯在公开参考资料中明确标注了 1.0x 流量倍率；其余 9 家品牌的节点倍率规则暂待在官网面板节点列表内逐一核实。',
        ],
      },
    ],
    faqs: [
      {
        q: '高倍率通常出现在哪些节点上？',
        a: '部分机场会对高成本专线节点、稀缺原生 IP 节点或大带宽流媒体解锁节点设置 1.5x–3.0x 倍率，下单后请在订阅节点名称后缀中留意标识。',
      },
    ],
  },
  {
    slug: 'line-architecture-guide',
    category: '套餐与选购',
    title: '机场线路选择指南：IPLC 专线、IEPL 专线与 BGP 中转有什么区别？',
    description: '通俗拆解 IPLC、IEPL 与 BGP 三网优化中转的技术路径差异，帮助用户根据日常办公、4K 视频或移动场景选型。',
    updatedAt: '2026-12-15',
    readingTime: '8 分钟',
    sections: [
      {
        heading: '一、BGP 中转、IEPL 与 IPLC 的基本差异',
        paragraphs: [
          'BGP 中转通常利用国内多线机房作为入口跳板，再通过公网或优化路由转发至海外落地机，成本相对可控（如快狸 ¥15 入门档），但在极端国际出口波动时仍可能受公网影响。',
          'IEPL（国际以太网专线）与 IPLC（国际私有租用线路）则属于跨境内网专线通道，绕过了公网拥堵段，通常在晚高峰抗丢包与延迟抖动控制上更具结构优势，但传输成本也更高。',
        ],
      },
    ],
    faqs: [
      {
        q: 'IPLC 一定比 BGP 快吗？',
        a: '不一定绝对更快，因为最终体验还取决于国内入口到用户本地宽带的接入质量、落地服务器负载以及同时在线人数，因此仍需月付实测。',
      },
    ],
  },
  {
    slug: 'pre-purchase-checklist',
    category: '套餐与选购',
    title: '机场购买前核对事项：避免踩坑的 6 项实用检查清单',
    description: '下单购买机场订阅前必看的 6 项核对清单：入口协议安全性、流量倍率、设备并发数、退款条款、客户端内核与优惠码有效性。',
    updatedAt: '2026-12-15',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '一、下单前必查的 6 个问题',
        paragraphs: [
          '无论选择 TOP 01 边缘节点还是其他 11 家品牌，建议在付款前完成以下 6 项自检：',
        ],
        bullets: [
          '1. 核对入口链接与 HTTPS 状态：确认从本站指定入口进入；如遇 HTTP 明文入口（如榴莲云），切勿复用核心常用密码。',
          '2. 核对月付试错门槛：首次优先选 ¥15–¥25 月付档位。',
          '3. 核对流量倍率：确认常用地区节点是否为 1.0x，避免实际流量缩水。',
          '4. 核对设备并发限制：家庭多设备或路由器用户需确认是否不限设备数。',
          '5. 核对协议与客户端：例如光年梯、可信云使用 VLESS/Hysteria2 时需确认客户端为较新的 Mihomo 或 sing-box 内核。',
          '6. 核对退款政策：默认视为不支持无理由退款，理性评估后再支付。',
        ],
      },
    ],
    faqs: [
      {
        q: '优惠码在所有套餐上都能用吗？',
        a: '不一定。部分限时特价年付或一次性流量包可能不参与优惠码折上折，请以官网结算页实际抵扣金额为准。',
      },
    ],
  },
  {
    slug: 'package-cost-per-gb',
    category: '套餐与选购',
    title: '机场套餐价格对比：入门小包、主力月付档与大流量档成本拆解',
    description: '按月流量需求（50GB、100GB–150GB、250GB+）对比 12 家机场的常见定价区间，帮你在预算内匹配最合适的档位。',
    updatedAt: '2026-12-15',
    readingTime: '7 分钟',
    sections: [
      {
        heading: '一、三档常见流量需求怎么选？',
        paragraphs: [
          '轻度网页与文字类 AI 查询（每月 50GB–60GB）：快狸 ¥15（50GB）、可信云 ¥15（60GB）门槛最低。',
          '常规主力办公与适度视频（每月 100GB–150GB）：极连云 ¥18（100GB）、光年梯 ¥18（110GB）、边缘节点 ¥22（120GB，8 折码 ¥17.6）、速界 ¥25（150GB）。',
          '高频 4K 影音与多端共享（每月 200GB 以上）：极连云 200GB/500GB 档、快狸 250GB 档（¥35）、速界 300GB/600GB 档等。',
        ],
      },
    ],
    faqs: [
      {
        q: '普通用户一个月大概需要多少 GB 流量？',
        a: '日常网页浏览、收发邮件与文字 AI 对话每月通常在 30GB–60GB 左右；若每天观看 1080P/4K 视频，建议从 100GB–150GB 起步。',
      },
    ],
  },
  {
    slug: 'how-to-choose-plan',
    category: '套餐与选购',
    title: '如何判断机场套餐是否适合自己：按终端、网络与用途决策',
    description: '从本地运营商环境、常用设备平台、AI/流媒体需求三个维度，教你快速锁定最匹配的机场套餐方案。',
    updatedAt: '2026-12-15',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '一、先看终端数量与设备类型',
        paragraphs: [
          '若需手机、电脑、平板甚至路由器多端同时在线，应优先选择明确标注“不限同时在线设备数”或支持多端共享的品牌（如边缘节点、极连云、光年梯、速界、快狸、大佬云）。若仅为单人手机通勤使用，可关注移动端切换优化的神行加速或轻量年付档。',
        ],
      },
    ],
    faqs: [
      {
        q: '需要同时保留两家机场作为主备吗？',
        a: '对于重度依赖网络的工作者，采用“一家主力月付（如边缘节点）+ 一家一次性不限时流量包”的双保险组合是常见且稳妥的做法。',
      },
    ],
  },

  // 三、相关使用指南类（6 篇）
  {
    slug: 'clash-verge-rev-guide',
    category: '相关使用指南',
    title: 'Clash Verge Rev 机场订阅教程：Windows 与 macOS 快速配置步骤',
    description: '面向桌面端用户的 Clash Verge Rev 订阅导入、Mihomo 内核切换、系统代理与 TUN 模式开启指南。',
    updatedAt: '2026-12-15',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '一、导入机场订阅链接的基本流程',
        paragraphs: [
          '1. 在机场官网面板复制「Clash / Mihomo 通用订阅链接」。',
          '2. 打开 Clash Verge Rev，进入左侧「订阅（Profiles）」页面，将链接粘贴至顶部输入框并点击「导入」。',
          '3. 导入成功后点击该订阅卡片使其激活，随后在「代理（Proxies）」中选择「规则（Rule）」模式，并打开「系统代理」开关。',
        ],
      },
      {
        heading: '二、遇到特定应用不走代理怎么办？',
        paragraphs: [
          '部分命令行工具或桌面软件默认不读取系统代理，此时可在 Clash Verge Rev 设置中开启「虚拟网卡模式（TUN Mode）」（Windows 需以管理员权限安装服务模式）。',
        ],
      },
    ],
    faqs: [
      {
        q: '本教程适用于哪些收录机场？',
        a: '本站收录的全部 12 家机场品牌均支持 Clash Verge Rev 订阅格式导入。',
      },
    ],
  },
  {
    slug: 'mihomo-subscription-setup',
    category: '相关使用指南',
    title: 'Mihomo 机场订阅配置要点：内核优势与新协议兼容说明',
    description: '介绍 Mihomo（原 Clash.Meta）内核在 VLESS、Hysteria2 等现代协议上的兼容性优势与常用配置建议。',
    updatedAt: '2026-12-15',
    readingTime: '5 分钟',
    sections: [
      {
        heading: '一、为什么主流客户端都在转向 Mihomo 内核？',
        paragraphs: [
          '原版 Clash 内核早已停止维护，无法解析 VLESS Reality、Hysteria2 等新协议。像光年梯、可信云等提供 VLESS 或 Hysteria2 节点的品牌，必须使用基于 Mihomo 或 sing-box 的现代客户端才能完整拉取全部节点。',
        ],
      },
    ],
    faqs: [
      {
        q: 'Mihomo 内核支持哪些图形界面客户端？',
        a: '桌面端常见 Clash Verge Rev、FlClash；Android 端常见 FlClash、Clash Meta for Android；iOS 端可使用 Stash 或 Shadowrocket。',
      },
    ],
  },
  {
    slug: 'shadowrocket-usage-guide',
    category: '相关使用指南',
    title: 'Shadowrocket 订阅使用教程：iOS 端导入节点与分流模式说明',
    description: '详解 iPhone / iPad 上使用 Shadowrocket（小火箭）导入机场订阅、开启连通性测试与选择配置模式的实用方法。',
    updatedAt: '2026-12-15',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '一、iOS 端一键导入与手动添加',
        paragraphs: [
          '在机场官网面板中，点击「一键导入 Shadowrocket」或复制通用订阅链接后打开 Shadowrocket，系统通常会自动弹窗提示添加；也可点击右上角「+」，类型选择「Subscribe」，粘贴 URL 后保存并下拉刷新节点列表。',
        ],
      },
      {
        heading: '二、全局路由选“配置”还是“代理”？',
        paragraphs: [
          '日常使用建议在「全局路由」中选择「配置（Config）」，以实现国内直连、海外走代理的分流效果，避免国内应用绕远或流量浪费。',
        ],
      },
    ],
    faqs: [
      {
        q: 'Shadowrocket 下载需要注意什么？',
        a: 'Shadowrocket 为 iOS 付费应用，需使用非中国大陆区的 Apple ID 在 App Store 正版购买下载，切勿轻信网上来源不明的共享账号。',
      },
    ],
  },
  {
    slug: 'sing-box-subscription-guide',
    category: '相关使用指南',
    title: 'sing-box 机场订阅指南：轻量化多协议内核使用参考',
    description: '面向进阶用户的 sing-box 订阅转换、规则集（rule-set）与 Hysteria2 / VLESS 协议适配说明。',
    updatedAt: '2026-12-15',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '一、sing-box 的适用场景',
        paragraphs: [
          'sing-box 以低内存占用与原生支持 VLESS、Hysteria2、TUIC 等现代协议著称，适合路由器软路由环境及 Hiddify、SFI/SFA 等客户端。若机场本身已下发 sing-box 专用订阅格式，可直接导入；否则需使用官方提供的订阅转换功能。',
        ],
      },
    ],
    faqs: [
      {
        q: '新手建议一上来就用 sing-box 吗？',
        a: '新手桌面端通常建议先用 Clash Verge Rev，iOS 先用 Shadowrocket；有折腾需求或软路由场景再切入 sing-box。',
      },
    ],
  },
  {
    slug: 'subscription-update-troubleshooting',
    category: '相关使用指南',
    title: '机场订阅更新失败排查：超时、证书报错与节点空白的 5 个原因',
    description: '快速定位机场订阅链接无法更新、导入后节点为空或 SSL 握手失败的常见原因及对应解决办法。',
    updatedAt: '2026-12-15',
    readingTime: '5 分钟',
    sections: [
      {
        heading: '一、常见排查步骤',
        paragraphs: [
          '1. 检查机场订阅域名是否因地区 DNS 污染无法直连拉取，可尝试在客户端勾选“通过代理更新订阅”或使用官方备用订阅域名。',
          '2. 核对系统时间是否准确，本地时间偏差过大也会导致 TLS 证书校验失败。',
          '3. 确认套餐是否已过期或流量已耗尽，部分面板在过期后会返回空节点列表。',
          '4. 检查客户端版本是否过旧，老版本客户端无法解析新协议字段时会跳过节点显示。',
        ],
      },
    ],
    faqs: [
      {
        q: '更新订阅时提示 403 或 404 怎么办？',
        a: '通常表示当前订阅 Token 已重置或旧订阅地址失效，请登录机场官网面板重新复制最新订阅链接。',
      },
    ],
  },
  {
    slug: 'client-compatibility-guide',
    category: '相关使用指南',
    title: '机场客户端兼容问题汇总：为什么部分节点显示不支持或无法连接？',
    description: '解释不同机场采用的 V2Ray、VLESS、Trojan、Shadowsocks 与 Hysteria2 协议对客户端版本的兼容要求。',
    updatedAt: '2026-12-15',
    readingTime: '5 分钟',
    sections: [
      {
        heading: '一、协议与客户端匹配对照',
        paragraphs: [
          '目前 Shadowsocks 与 Trojan 几乎被所有主流客户端兼容；而 VLESS 与 Hysteria2（如光年梯、可信云部分节点）则要求客户端使用 Mihomo、sing-box 或新版 Shadowrocket / v2rayN。若导入后发现节点缺失，优先升级客户端版本即可解决大多数兼容问题。',
        ],
      },
    ],
    faqs: [
      {
        q: '多个客户端同时登录同一订阅算几台设备？',
        a: '多数机场按同时在线的出口 IP 数量或客户端连接数判定；标明“不限同时在线设备数”的品牌（如边缘节点、极连云、光年梯、速界、快狸）通常限制更宽松。',
      },
    ],
  },
];

export function getGuideBySlug(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
