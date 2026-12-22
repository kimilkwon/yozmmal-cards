// 가로 썸네일 생성: 배경 사진 + 문구 -> JPG (1920x1080)
// 사용법: node history/cover_wide.js 배경.jpg 출력.jpg "배지" "줄1<br><em>강조</em>" [left|right]
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const [bg, out, badge, title, side = 'right'] = process.argv.slice(2);
const font = fs.readFileSync(path.join(__dirname, '..', 'fonts/PretendardVariable.woff2')).toString('base64');
const R = side === 'right';
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1920px;height:1080px;font-family:P,sans-serif;position:relative;overflow:hidden;word-break:keep-all;background:#120e0a}
img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:contrast(1.08) saturate(1.08)}
.sh{position:absolute;inset:0;background:linear-gradient(${R ? 90 : 270}deg,#0f0a0720 0,#0f0a0750 34%,#0f0a07d8 62%,#0f0a07f0 100%);box-shadow:inset 0 0 220px #000a}
.box{position:absolute;${R ? 'right' : 'left'}:90px;top:0;bottom:0;width:1020px;display:flex;flex-direction:column;justify-content:center;align-items:${R ? 'flex-end' : 'flex-start'};text-align:${R ? 'right' : 'left'}}
.badge{font-size:50px;font-weight:900;color:#fff;background:#c8442d;padding:12px 36px;letter-spacing:6px}
.ttl{margin-top:40px;font-size:150px;line-height:1.16;font-weight:900;letter-spacing:-7px;color:#fbf1dd;text-shadow:0 10px 30px #000}
.ttl em{font-style:normal;color:#ffd35c}
.ttl small{display:block;font-size:84px;letter-spacing:-3px;color:#f3e6cf;margin-bottom:14px}
</style><img src="data:image/jpeg;base64,${fs.readFileSync(bg).toString('base64')}"><div class="sh"></div>
<div class="box">${badge ? `<div class="badge">${badge}</div>` : ''}<div class="ttl">${title}</div></div>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, type: 'jpeg', quality: 93 }); await b.close(); console.log('done', out); })();
