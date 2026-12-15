import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { BRANDS } from '@/data/brands';
import { SITE } from '@/data/seo';

export const GET: APIRoute = async () => {
  const guides = await getCollection('guides');
  const today = SITE.lastUpdated;

  const staticPages = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/ranking/', changefreq: 'daily', priority: '0.9' },
    { path: '/recommend/', changefreq: 'weekly', priority: '0.9' },
    { path: '/brands/', changefreq: 'weekly', priority: '0.9' },
    { path: '/compare/', changefreq: 'weekly', priority: '0.9' },
    { path: '/reviews/', changefreq: 'weekly', priority: '0.8' },
    { path: '/magic-internet/', changefreq: 'weekly', priority: '0.8' },
    { path: '/magic-navigation/', changefreq: 'weekly', priority: '0.8' },
    { path: '/knowledge/', changefreq: 'weekly', priority: '0.8' },
    { path: '/knowledge/lines/', changefreq: 'weekly', priority: '0.8' },
    { path: '/knowledge/traffic-multiplier/', changefreq: 'weekly', priority: '0.8' },
    { path: '/guides/', changefreq: 'weekly', priority: '0.8' },
    { path: '/faq/', changefreq: 'weekly', priority: '0.8' },
  ];

  const brandPages = BRANDS.map((b) => ({
    path: `/brands/${b.slug}/`,
    changefreq: 'weekly',
    priority: b.isPrimaryFeatured ? '0.9' : '0.8',
  }));

  const guidePages = guides.map((g) => ({
    path: `/guides/${g.id}/`,
    changefreq: 'monthly',
    priority: '0.7',
  }));

  const allUrls = [...staticPages, ...brandPages, ...guidePages];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    (u) => `  <url>
    <loc>${SITE.url}${u.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
