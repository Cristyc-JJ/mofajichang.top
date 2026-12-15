import { BRANDS } from './brands';

export const SITE = {
  domain: 'mofajichang.top',
  url: 'https://mofajichang.top',
  brandName: '魔法机场',
  title: '魔法上网与机场推荐 TOP 榜｜魔法机场',
  description:
    '魔法机场专注魔法上网与机场推荐，整理12家机场品牌资料、套餐价格、流量倍率、线路信息与品牌评测，提供清晰的TOP榜单、套餐对比和选购参考，边缘节点为本站唯一重点主推品牌。',
  ogImage: 'https://mofajichang.top/images/og-cover.png',
  locale: 'zh_CN',
  lastUpdated: '2026-12-15',
};

export function buildOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.brandName,
    url: SITE.url,
    logo: `${SITE.url}/logos/magic-airport-logo.svg`,
    description: SITE.description,
  };
}

export function buildWebsiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.brandName,
    url: SITE.url,
    inLanguage: 'zh-CN',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE.url}/brands/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE.url}${item.url}`,
    })),
  };
}

export function buildBrandItemListSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '魔法上网机场推荐 TOP 榜（12家收录品牌）',
    description: '按本站收录与展示顺序排列的 12 家机场品牌档案列表，其中边缘节点为唯一重点主推品牌。',
    numberOfItems: BRANDS.length,
    itemListElement: BRANDS.map((b) => ({
      '@type': 'ListItem',
      position: b.rank,
      name: `${b.name}（${b.englishName}）`,
      url: `${SITE.url}/brands/${b.slug}/`,
    })),
  };
}

export function buildFaqSchema(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export function buildArticleSchema(opts: {
  title: string;
  description: string;
  url: string;
  datePublished: string;
  dateModified: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: opts.title,
    description: opts.description,
    url: opts.url.startsWith('http') ? opts.url : `${SITE.url}${opts.url}`,
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    author: {
      '@type': 'Organization',
      name: SITE.brandName,
      url: SITE.url,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE.brandName,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE.url}/logos/magic-airport-logo.svg`,
      },
    },
  };
}
