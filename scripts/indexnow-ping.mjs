/**
 * Bing / IndexNow 主动推送脚本（仅在授权部署后手动执行，默认不自动运行）
 * 使用前请将您的 IndexNow Key 放入 public/<INDEXNOW_KEY>.txt
 */
import fs from 'fs';

const HOST = 'mofajichang.top';
const KEY = process.env.INDEXNOW_KEY || 'REPLACE_WITH_YOUR_32_HEX_KEY';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const urls = [
  `https://${HOST}/`,
  `https://${HOST}/ranking/`,
  `https://${HOST}/brands/`,
  `https://${HOST}/compare/`,
  `https://${HOST}/guides/`,
  `https://${HOST}/brands/edge-node/`,
  `https://${HOST}/brands/jilianyun/`,
  `https://${HOST}/brands/guangnianti/`,
  `https://${HOST}/brands/sujie/`,
  `https://${HOST}/brands/kuaili/`,
  `https://${HOST}/brands/kexinyun/`,
  `https://${HOST}/brands/yunjiexian/`,
  `https://${HOST}/brands/dalaoyun/`,
  `https://${HOST}/brands/huanqiuti/`,
  `https://${HOST}/brands/shandianshu/`,
  `https://${HOST}/brands/liulianyun/`,
  `https://${HOST}/brands/shenxing/`,
];

console.log('IndexNow payload ready for host:', HOST);
console.log('Total URLs:', urls.length);
console.log('Key location:', KEY_LOCATION);
if (process.argv.includes('--submit') && KEY !== 'REPLACE_WITH_YOUR_32_HEX_KEY') {
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: urls }),
  });
  console.log('IndexNow response status:', res.status);
} else {
  console.log('Dry-run only. Pass --submit with INDEXNOW_KEY env var after production deploy.');
}
