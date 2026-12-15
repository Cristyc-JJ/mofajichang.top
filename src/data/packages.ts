import { BRANDS, type BrandInfo } from './brands';

export interface ComparisonRow {
  rank: number;
  slug: string;
  name: string;
  englishName: string;
  isPrimaryFeatured: boolean;
  logo: string;
  registerUrl: string;
  monthly: string;
  quarterly: string;
  semiannual: string;
  annual: string;
  onetime: string;
  trafficQuota: string;
  multiplierRule: string;
  lineType: string;
  lineCategory: BrandInfo['lineCategory'];
  protocols: string;
  deviceConcurrency: string;
  discountInfo: string;
  verificationStatus: string;
}

export const COMPARISON_ROWS: ComparisonRow[] = BRANDS.map((b) => ({
  rank: b.rank,
  slug: b.slug,
  name: b.name,
  englishName: b.englishName,
  isPrimaryFeatured: b.isPrimaryFeatured,
  logo: b.logo,
  registerUrl: b.registerUrl,
  monthly: b.pricingSummary.monthly,
  quarterly: b.pricingSummary.quarterly,
  semiannual: b.pricingSummary.semiannual,
  annual: b.pricingSummary.annual,
  onetime: b.pricingSummary.onetime,
  trafficQuota: b.trafficQuota,
  multiplierRule: b.multiplierRule,
  lineType: b.lineType,
  lineCategory: b.lineCategory,
  protocols: b.protocols.join(' / '),
  deviceConcurrency: b.deviceConcurrency,
  discountInfo: b.discountInfo,
  verificationStatus: b.verificationStatus,
}));
