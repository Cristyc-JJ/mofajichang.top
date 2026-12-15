import { BRANDS } from './brands';

export interface NavChildLink {
  label: string;
  href: string;
  desc?: string;
  badge?: string;
}

export interface NavGroup {
  groupTitle: string;
  items: NavChildLink[];
}

export interface PrimaryNavItem {
  id: string;
  label: string;
  href: string;
  summary: string;
  groups: NavGroup[];
}

export const PRIMARY_NAV: PrimaryNavItem[] = [
  {
    id: 'home',
    label: '首页',
    href: '/',
    summary: '魔法机场 mofajichang.top 首页：TOP 榜单、主推展台、对比工具与核心专题入口。',
    groups: [
      {
        groupTitle: '核心入口',
        items: [
          { label: '网站首页', href: '/', desc: '完整内容首页与核心入口' },
          { label: '最新机场推荐', href: '/#top-ranking', desc: '12 家收录机场即时推荐榜' },
          { label: 'TOP 01 边缘节点', href: '/brands/edge-node/', desc: '全站唯一重点主推品牌', badge: '主推' },
          { label: '最新品牌更新', href: '/#latest-updates', desc: '套餐与入口核验更新日志' },
          { label: '热门机场文章', href: '/#popular-guides', desc: '高阅读价值核心指南' },
        ],
      },
    ],
  },
  {
    id: 'magic-internet',
    label: '魔法上网',
    href: '/magic-internet/',
    summary: '围绕魔法上网的定义、工具与服务边界、入门路径及安全使用注意事项建立的知识专题。',
    groups: [
      {
        groupTitle: '概念与入门',
        items: [
          { label: '魔法上网知识专题', href: '/magic-internet/', desc: '专题总览与阅读路径' },
          { label: '什么是魔法上网', href: '/guides/what-is-magic-internet/' },
          { label: '魔法上网是什么意思', href: '/guides/magic-internet-meaning/' },
          { label: '魔法上网入门指南', href: '/guides/magic-internet-beginner-guide/' },
        ],
      },
      {
        groupTitle: '进阶与辨析',
        items: [
          { label: '魔法上网与机场的关系', href: '/guides/magic-internet-and-airports/' },
          { label: '魔法上网工具介绍', href: '/guides/magic-tools-vs-services/' },
          { label: '魔法上网常见误区', href: '/guides/magic-internet-myths/' },
          { label: '魔法上网使用场景', href: '/guides/magic-internet-use-cases/' },
        ],
      },
    ],
  },
  {
    id: 'recommend',
    label: '机场推荐',
    href: '/recommend/',
    summary: '魔法机场核心商业与决策导航：选型标准、榜单解读、套餐/线路对比与试错参考。',
    groups: [
      {
        groupTitle: '推荐与决策',
        items: [
          { label: '2026–2027 机场推荐', href: '/recommend/', desc: '机场推荐决策中心' },
          { label: '最新机场推荐', href: '/ranking/', desc: '12 家核验品牌完整榜单' },
          { label: '机场推荐完整指南', href: '/guides/top-ranking-complete-guide/' },
          { label: '新手机场推荐指南', href: '/guides/how-to-choose-airport/' },
        ],
      },
      {
        groupTitle: '评估与购买',
        items: [
          { label: '机场推荐选择标准', href: '/guides/what-to-look-for-in-airports/' },
          { label: '机场推荐榜单说明', href: '/guides/how-to-read-airport-ranking/' },
          { label: '机场推荐购买参考', href: '/guides/trial-and-refund-in-airports/' },
          { label: '机场推荐常见误区', href: '/guides/airport-recommendation-myths/' },
        ],
      },
    ],
  },
  {
    id: 'ranking',
    label: 'TOP排行榜',
    href: '/ranking/',
    summary: '按既定收录顺序展示的 12 家机场榜单，边缘节点为唯一重点主推位，不冒充独立测速排名。',
    groups: [
      {
        groupTitle: 'TOP 01 – 06',
        items: [
          { label: '全部机场 TOP 榜', href: '/ranking/', badge: '12家' },
          ...BRANDS.slice(0, 6).map((b) => ({
            label: `TOP ${String(b.rank).padStart(2, '0')} ${b.name}`,
            href: `/ranking/#rank-${b.rank}`,
            badge: b.isPrimaryFeatured ? '主推' : undefined,
          })),
        ],
      },
      {
        groupTitle: 'TOP 07 – 12',
        items: BRANDS.slice(6, 12).map((b) => ({
          label: `TOP ${String(b.rank).padStart(2, '0')} ${b.name}`,
          href: `/ranking/#rank-${b.rank}`,
        })),
      },
    ],
  },
  {
    id: 'brands',
    label: '机场品牌库',
    href: '/brands/',
    summary: '12 家收录机场的独立品牌档案库，涵盖套餐、倍率、协议、客户端与核验状态。',
    groups: [
      {
        groupTitle: '档案 01 – 06',
        items: [
          { label: '全部机场品牌', href: '/brands/', badge: '数据库' },
          ...BRANDS.slice(0, 6).map((b) => ({
            label: `${b.name}档案`,
            href: `/brands/${b.slug}/`,
            badge: b.isPrimaryFeatured ? '主推' : undefined,
          })),
        ],
      },
      {
        groupTitle: '档案 07 – 12',
        items: BRANDS.slice(6, 12).map((b) => ({
          label: `${b.name}档案`,
          href: `/brands/${b.slug}/`,
        })),
      },
    ],
  },
  {
    id: 'compare',
    label: '机场套餐对比',
    href: '/compare/',
    summary: '支持 2–5 家机场多维度并排比较，涵盖月付/季付/半年付/年付、一次性包、倍率与协议。',
    groups: [
      {
        groupTitle: '周期与价格',
        items: [
          { label: '全品牌套餐对比', href: '/compare/' },
          { label: '月付套餐对比', href: '/compare/#full-matrix' },
          { label: '季付套餐对比', href: '/compare/#full-matrix' },
          { label: '半年付套餐对比', href: '/compare/#full-matrix' },
          { label: '年付套餐对比', href: '/guides/monthly-vs-annual-plans/' },
          { label: '一次性流量套餐', href: '/guides/what-is-airport-package/' },
        ],
      },
      {
        groupTitle: '规格与规则',
        items: [
          { label: '流量规格对比', href: '/guides/how-to-compare-airport-plans/' },
          { label: '倍率规则对比', href: '/guides/airport-multiplier-in-recommendations/' },
          { label: '设备并发对比', href: '/compare/#interactive-compare' },
          { label: '线路类型对比', href: '/guides/how-to-compare-airport-lines/' },
        ],
      },
    ],
  },
  {
    id: 'reviews',
    label: '机场深度评测',
    href: '/reviews/',
    summary: '基于可核实公开资料与万字深度档案撰写的 12 家机场评测中心，绝不虚构亲测速度。',
    groups: [
      {
        groupTitle: '评测 01 – 06',
        items: [
          { label: '深度评测中心', href: '/reviews/', badge: '12篇' },
          ...BRANDS.slice(0, 6).map((b) => ({
            label: `${b.name}深度评测`,
            href: `/brands/${b.slug}/#deep-review`,
            badge: b.isPrimaryFeatured ? '主推' : undefined,
          })),
        ],
      },
      {
        groupTitle: '评测 07 – 12',
        items: BRANDS.slice(6, 12).map((b) => ({
          label: `${b.name}深度评测`,
          href: `/brands/${b.slug}/#deep-review`,
        })),
      },
    ],
  },
  {
    id: 'magic-navigation',
    label: '魔法导航',
    href: '/magic-navigation/',
    summary: '聚焦魔法导航的含义、与机场导航的区别、信息核查方法与防伪识别。',
    groups: [
      {
        groupTitle: '概念与边界',
        items: [
          { label: '魔法导航知识库', href: '/magic-navigation/' },
          { label: '什么是魔法导航', href: '/guides/what-is-magic-navigation/' },
          { label: '魔法导航是什么意思', href: '/guides/magic-navigation-meaning/' },
          { label: '魔法导航与机场导航的区别', href: '/guides/is-magic-nav-airport-directory/' },
        ],
      },
      {
        groupTitle: '实操与识别',
        items: [
          { label: '魔法导航如何使用', href: '/guides/what-to-check-on-magic-nav/' },
          { label: '品牌资料怎么看', href: '/guides/how-to-identify-brands-in-magic-nav/' },
          { label: '如何帮助选择机场', href: '/guides/magic-nav-and-airport-choice/' },
          { label: '魔法导航常见问题', href: '/guides/magic-navigation-faq/' },
        ],
      },
    ],
  },
  {
    id: 'knowledge',
    label: '机场科普',
    href: '/knowledge/',
    summary: '系统讲解机场原理、IPLC/IEPL/BGP 线路、流量倍率、套餐周期、节点地区与购买核对。',
    groups: [
      {
        groupTitle: '基础与线路',
        items: [
          { label: '机场基础知识', href: '/knowledge/' },
          { label: '机场线路知识', href: '/knowledge/lines/' },
          { label: 'IPLC 与 IEPL', href: '/guides/iplc-iepl-bgp-explained/' },
          { label: 'BGP 中转知识', href: '/guides/what-is-airport-line/' },
          { label: '节点地区知识', href: '/guides/how-to-choose-node-regions/' },
        ],
      },
      {
        groupTitle: '倍率与购买',
        items: [
          { label: '流量倍率知识', href: '/knowledge/traffic-multiplier/' },
          { label: '套餐周期知识', href: '/guides/what-is-airport-package/' },
          { label: '机场协议知识', href: '/guides/what-is-airport-proxy/' },
          { label: '设备并发知识', href: '/guides/how-to-read-brand-archive/' },
          { label: '机场购买注意事项', href: '/guides/pre-purchase-checklist/' },
        ],
      },
    ],
  },
  {
    id: 'guides',
    label: '使用教程',
    href: '/guides/',
    summary: '覆盖 Windows、macOS、iOS、Android 与主流代理客户端的订阅导入与故障排查教程。',
    groups: [
      {
        groupTitle: '操作系统',
        items: [
          { label: '全部使用教程', href: '/guides/' },
          { label: 'Windows 使用教程', href: '/guides/windows-import-subscription/' },
          { label: 'macOS 使用教程', href: '/guides/macos-import-subscription/' },
          { label: 'iOS 使用教程', href: '/guides/ios-import-subscription/' },
          { label: 'Android 使用教程', href: '/guides/android-import-subscription/' },
        ],
      },
      {
        groupTitle: '客户端与排查',
        items: [
          { label: 'Clash Verge Rev 教程', href: '/guides/clash-verge-rev-guide/' },
          { label: 'Mihomo 教程', href: '/guides/mihomo-subscription-setup/' },
          { label: 'Shadowrocket 教程', href: '/guides/shadowrocket-usage-guide/' },
          { label: 'sing-box 教程', href: '/guides/sing-box-subscription-guide/' },
          { label: '订阅更新教程', href: '/guides/subscription-update-troubleshooting/' },
          { label: '常见连接故障排查', href: '/guides/node-connection-troubleshooting/' },
        ],
      },
    ],
  },
  {
    id: 'faq',
    label: '常见问题',
    href: '/faq/',
    summary: '汇总魔法上网、机场推荐、套餐、流量倍率、线路、客户端与退款核验的真实问答。',
    groups: [
      {
        groupTitle: '选型与计费',
        items: [
          { label: '全部常见问题中心', href: '/faq/' },
          { label: '魔法上网常见问题', href: '/faq/#faq-magic-internet' },
          { label: '机场推荐常见问题', href: '/faq/#faq-recommend' },
          { label: '机场套餐常见问题', href: '/faq/#faq-package' },
          { label: '机场流量与倍率问题', href: '/faq/#faq-multiplier' },
        ],
      },
      {
        groupTitle: '技术与售后',
        items: [
          { label: '机场线路常见问题', href: '/faq/#faq-lines' },
          { label: '客户端与订阅问题', href: '/faq/#faq-client' },
          { label: '购买与退款问题', href: '/faq/#faq-refund' },
          { label: '品牌资料核验问题', href: '/faq/#faq-archive' },
        ],
      },
    ],
  },
];
