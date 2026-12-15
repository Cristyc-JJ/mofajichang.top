import fs from 'fs';
import path from 'path';

const root = 'c:/Users/Administrator/Desktop/mofajichang.top';
const dist = path.join(root, 'dist');
const docsDir = path.join(root, 'docs');
fs.mkdirSync(docsDir, { recursive: true });

// 1. Parse navigation links from src/data/navigation.ts & check dist/
const navSrc = fs.readFileSync(path.join(root, 'src/data/navigation.ts'), 'utf8');
const hrefMatches = [...navSrc.matchAll(/href:\s*[`'"]([^`'"]+)[`'"]/g)].map((m) => m[1]);
const uniqueNavLinks = [...new Set(hrefMatches)];

function resolveDistFile(href) {
  const [urlPath, hash] = href.split('#');
  const clean = urlPath.replace(/^\/+|\/+$/g, '');
  const target = clean ? path.join(dist, clean, 'index.html') : path.join(dist, 'index.html');
  const exists = fs.existsSync(target);
  let anchorOk = true;
  if (exists && hash) {
    const html = fs.readFileSync(target, 'utf8');
    anchorOk = html.includes(`id="${hash}"`) || html.includes(`id='${hash}'`);
  }
  return { href, target: path.relative(root, target), exists, hash: hash || '', anchorOk };
}

// Also expand dynamic template literals from navigation.ts by reading dist/index.html nav links
const indexHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const headerMatch = indexHtml.match(/<header[\s\S]*?<\/header>/i);
const headerHtml = headerMatch ? headerMatch[0] : '';
const renderedNavHrefs = [...new Set([...headerHtml.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))].filter((h) => h.startsWith('/'));

const auditRows = renderedNavHrefs.map(resolveDistFile);
const brokenNav = auditRows.filter((r) => !r.exists || !r.anchorOk);

const auditCsv = [
  'href,dist_file,file_exists,anchor,anchor_exists,status',
  ...auditRows.map((r) => `"${r.href}","${r.target}",${r.exists},"${r.hash}",${r.anchorOk},${r.exists && r.anchorOk ? 'PASS' : 'FAIL'}`),
].join('\n');
fs.writeFileSync(path.join(docsDir, 'navigation-link-audit.csv'), auditCsv, 'utf8');

// 2. Content Category Map CSV
const guidesDir = path.join(root, 'src/content/guides');
const guideFiles = fs.readdirSync(guidesDir).filter((f) => f.endsWith('.md'));
const catRows = ['slug,category,title,url,chinese_chars'];
for (const f of guideFiles) {
  const raw = fs.readFileSync(path.join(guidesDir, f), 'utf8');
  const slug = f.replace(/\.md$/, '');
  const cat = (raw.match(/category:\s*"([^"]+)"/) || [, ''])[1];
  const title = (raw.match(/title:\s*"([^"]+)"/) || [, ''])[1];
  const body = raw.split(/^---\s*$/m).slice(2).join('---');
  const cn = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  catRows.push(`"${slug}","${cat}","${title.replace(/"/g, '""')}","/guides/${slug}/",${cn}`);
}
const brandsDir = path.join(root, 'src/content/brands');
for (const f of fs.readdirSync(brandsDir).filter((x) => x.endsWith('.md'))) {
  const raw = fs.readFileSync(path.join(brandsDir, f), 'utf8');
  const slug = f.replace(/\.md$/, '');
  const title = (raw.match(/title:\s*"([^"]+)"/) || [, ''])[1];
  const body = raw.split(/^---\s*$/m).slice(2).join('---');
  const cn = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  catRows.push(`"${slug}","品牌深度档案","${title.replace(/"/g, '""')}","/brands/${slug}/",${cn}`);
}
fs.writeFileSync(path.join(docsDir, 'content-category-map.csv'), catRows.join('\n'), 'utf8');

// 3. Topic Cluster Map CSV
const clusters = [
  ['首页支柱', '/', '魔法上网;机场推荐', '魔法机场 mofajichang.top 品牌支柱页'],
  ['魔法上网专题', '/magic-internet/', '魔法上网;魔法上网是什么意思', '8 篇魔法上网概念与入门长文'],
  ['机场推荐中心', '/recommend/', '机场推荐;2026机场推荐', 'TOP 01 主推与 10 篇选型指南'],
  ['TOP 排行榜', '/ranking/', '机场推荐榜单;TOP排行', '12 家机场排行与 8 项核验维度'],
  ['机场品牌库', '/brands/', '机场品牌;机场档案', '12 家机场数据库与 12 篇万字档案'],
  ['套餐对比中心', '/compare/', '机场套餐对比;机场价格', '2-5 家交互对比与全量参数表'],
  ['深度评测中心', '/reviews/', '机场深度评测;品牌评测', '12 家机场基于核实资料的评测索引'],
  ['魔法导航专题', '/magic-navigation/', '魔法导航;魔法导航是什么意思', '8 篇魔法导航与防伪识别长文'],
  ['机场科普中心', '/knowledge/', '机场科普;机场是什么', '10 篇机场原理、套餐与购买科普'],
  ['机场线路专题', '/knowledge/lines/', 'IPLC;IEPL;BGP线路', '三类线路对比与 12 家品牌归类'],
  ['流量倍率专题', '/knowledge/traffic-multiplier/', '机场倍率;1.0x倍率', '单GB折算公式与 12 家倍率核验表'],
  ['客户端教程', '/guides/', 'Clash Verge Rev;Shadowrocket;sing-box', '10 篇系统与客户端订阅排查教程'],
  ['常见问题中心', '/faq/', '机场常见问题;魔法上网FAQ', '8 大类真实高频问答与 FAQPage 结构化数据'],
];
const clusterCsv = [
  'cluster_name,hub_url,target_keywords,scope',
  ...clusters.map((c) => c.map((v) => `"${v}"`).join(',')),
].join('\n');
fs.writeFileSync(path.join(docsDir, 'topic-cluster-map.csv'), clusterCsv, 'utf8');

// 4. Navigation Architecture Markdown
const archMd = `# mofajichang.top 全站导航架构说明（V3.0）

## 一级导航结构（11 项，Mega Menu 分组展示）
1. 首页（\`/\`）
2. 魔法上网（\`/magic-internet/\`）
3. 机场推荐（\`/recommend/\`）
4. TOP排行榜（\`/ranking/\`）
5. 机场品牌库（\`/brands/\`）
6. 机场套餐对比（\`/compare/\`）
7. 机场深度评测（\`/reviews/\`）
8. 魔法导航（\`/magic-navigation/\`）
9. 机场科普（\`/knowledge/\`）
10. 使用教程（\`/guides/\`）
11. 常见问题（\`/faq/\`）

## 链接审计汇总
- Header 渲染导航去重链接总数：${auditRows.length}
- 失效链接或失效锚点数量：${brokenNav.length}
- 全部内容专题长文数：${guideFiles.length + 12}
`;
fs.writeFileSync(path.join(docsDir, 'navigation-architecture.md'), archMd, 'utf8');

console.log('Rendered nav links audited:', auditRows.length);
console.log('Broken nav links/anchors:', brokenNav.length, brokenNav);
console.log('Generated docs/navigation-architecture.md, content-category-map.csv, topic-cluster-map.csv, navigation-link-audit.csv');
