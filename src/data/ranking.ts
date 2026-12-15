import { BRANDS } from './brands';

export interface EvaluationDimension {
  key: string;
  title: string;
  description: string;
}

export const EVALUATION_DIMENSIONS: EvaluationDimension[] = [
  {
    key: 'package-transparency',
    title: '套餐信息透明度',
    description: '核查官网或公开渠道是否明确列出各档位套餐名称、月付及长周期计费结构，避免模糊定价。',
  },
  {
    key: 'price-completeness',
    title: '价格完整程度',
    description: '统计月付、季付、半年付、年付及一次性不限时流量包的公开程度，缺项均如实标注「暂待核实」。',
  },
  {
    key: 'traffic-clarity',
    title: '流量规则清晰度',
    description: '核对每月流量配额、重置周期以及节点流量倍率（如 1.0x 透明倍率或节点实时倍率规则）。',
  },
  {
    key: 'line-verifiability',
    title: '线路资料可核验程度',
    description: '区分全线 IPLC 专线、IEPL 专线与 BGP 中转+专线架构，并如实注明未独立测速的现状。',
  },
  {
    key: 'protocol-compatibility',
    title: '协议兼容资料',
    description: '核对公开支持的代理协议（如 V2Ray / VLESS / Trojan / Shadowsocks / Hysteria2）。',
  },
  {
    key: 'client-support',
    title: '客户端支持资料',
    description: '确认对 Clash Verge Rev、Mihomo、Shadowrocket、sing-box、FlClash、v2rayN 等主流客户端的适配说明。',
  },
  {
    key: 'refund-policy',
    title: '退款和服务政策透明度',
    description: '重点核查是否提供免费试用、是否明确不支持无理由退款以及特定账号安全提示。',
  },
  {
    key: 'update-recency',
    title: '资料更新时间',
    description: '记录每家品牌档案与注册入口的核验日期（当前统一核验日期：2026-12-15）。',
  },
];

export const RANKING_DISCLOSURE = {
  headline: '本站 TOP 展示顺序不等于经过独立测速验证的客观性能排名',
  detail:
    '「边缘节点 EdgeNova」为魔法机场（mofajichang.top）全站唯一重点商业主推品牌（TOP 01）。其余 11 家品牌严格按既定收录顺序排列。本站不伪造延迟、速度、稳定性评分或虚假用户评论；所有第三方公开参考信息与待核实字段均分开标注。',
  totalBrands: BRANDS.length,
  lastUpdated: '2026-12-15',
};

export interface ConflictRecord {
  brand: string;
  field: string;
  userProvided: string;
  referenceFound: string;
  resolution: string;
}

export const CONFLICT_RECORDS: ConflictRecord[] = [
  {
    brand: '光年梯 Lightyear',
    field: '官方注册邀请码',
    userProvided: 'https://gnt001.gntvipaff.cc/#/?code=MGibKzrz',
    referenceFound: '部分第三方旧参考站保留 code==5bgItxnH',
    resolution: '严格以本次用户最新指定的 code=MGibKzrz 作为全站唯一注册入口。',
  },
  {
    brand: '榴莲云 LiuLianYun',
    field: '注册入口协议',
    userProvided: 'http://853vip01.liulianyunaff.com/#/?code=cFwn3C3v',
    referenceFound: 'HTTP 明文入口（非 HTTPS）',
    resolution: '严格保留用户提供的原始 URL 不作擅改，并在详情页与购买须知中增加独立密码安全提醒。',
  },
];
