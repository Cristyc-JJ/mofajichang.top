import fs from 'fs';
import path from 'path';

const roots = [
  'c:/Users/Administrator/Desktop/mofajichang.top/src/content/guides',
  'c:/Users/Administrator/Desktop/mofajichang.top/src/content/brands',
];

const aiCliches = [
  '随着互联网的发展',
  '在如今这个数字化时代',
  '本文将为你详细介绍',
  '综上所述',
  '值得一提的是',
  '不难发现',
  '全面解析一切',
  '一站式解决所有问题',
];

const fantasyBuzz = ['紫星云', '魔法水晶', '梦幻星环', '奇幻晶石', '星尘宝石', '宇宙魔晶'];
const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

let totalFiles = 0;
let under10k = [];
let clichéHits = [];
let emojiHits = [];
let buzzHits = [];
const paragraphMap = new Map();
let dupParagraphs = 0;

for (const dir of roots) {
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  for (const f of files) {
    totalFiles++;
    const full = path.join(dir, f);
    const raw = fs.readFileSync(full, 'utf8');
    const parts = raw.split(/^---\s*$/m);
    const body = parts.length >= 3 ? parts.slice(2).join('---') : raw;
    const cnChars = (body.match(/[\u4e00-\u9fff]/g) || []).length;
    if (cnChars < 10000) {
      under10k.push({ file: `${path.basename(dir)}/${f}`, cnChars });
    }
    for (const c of aiCliches) {
      if (body.includes(c)) clichéHits.push({ file: f, phrase: c });
    }
    for (const b of fantasyBuzz) {
      if (body.includes(b)) buzzHits.push({ file: f, word: b });
    }
    if (emojiRegex.test(raw)) {
      emojiHits.push(f);
    }
    for (const p of body.split(/\r?\n\r?\n/)) {
      const clean = p.trim();
      if (clean.length < 120 || clean.startsWith('#') || clean.startsWith('|')) continue;
      if (paragraphMap.has(clean)) {
        dupParagraphs++;
      } else {
        paragraphMap.set(clean, f);
      }
    }
  }
}

console.log('Total Markdown articles:', totalFiles);
console.log('Under 10,000 Chinese chars:', under10k.length);
if (under10k.length > 0) console.log(under10k);
console.log('AI cliché hits:', clichéHits.length, clichéHits.slice(0, 10));
console.log('Fantasy buzzword hits:', buzzHits.length, buzzHits.slice(0, 10));
console.log('Emoji hits:', emojiHits.length, emojiHits);
console.log('Exact duplicate long paragraphs across articles:', dupParagraphs);
