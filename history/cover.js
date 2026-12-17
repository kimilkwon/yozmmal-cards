// 커버 이미지 생성: 배경 사진 + 문구 -> JPG (1080x1920)
// 사용법: node history/cover.js 배경.jpg 출력.jpg "배지" "줄1<br><em>강조</em> 줄2"
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const [bg, out, badge, title, top] = process.argv.slice(2); // top: 문구 상자의 세로 위치(px, 기본 400)
const font = fs.readFileSync(path.join(__dirname, '..', 'fonts/PretendardVariable.woff2')).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;font-family:P,sans-serif;position:relative;overflow:hidden;word-break:keep-all;background:#120e0a}
img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:contrast(1.06) saturate(1.05)}
.sh{position:absolute;inset:0;background:${top > 800 ? 'linear-gradient(#0f0a0770 0,#0f0a0720 30%,#0f0a07b8 52%,#0f0a07e0 80%,#0f0a07e0 100%)' : 'linear-gradient(#0f0a07d0 0,#0f0a07b8 46%,#0f0a0740 66%,#0f0a0790 100%)'};box-shadow:inset 0 0 260px #000b}
.box{position:absolute;left:0;right:0;top:${top || 400}px;display:flex;flex-direction:column;align-items:center;text-align:center}
.badge{font-size:50px;font-weight:900;color:#fff;background:#c8442d;padding:12px 36px;letter-spacing:6px}
.ttl{margin-top:44px;font-size:132px;line-height:1.2;font-weight:900;letter-spacing:-6px;color:#fbf1dd;text-shadow:0 10px 30px #000}
.ttl em{font-style:normal;color:#ffd35c}
.ttl small{display:block;font-size:84px;letter-spacing:-3px;color:#f3e6cf;margin-bottom:10px}
</style><img src="data:image/jpeg;base64,${fs.readFileSync(bg).toString('base64')}"><div class="sh"></div>
<div class="box">${badge ? `<div class="badge">${badge}</div>` : ''}<div class="ttl">${title}</div></div>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, type: 'jpeg', quality: 94 }); await b.close(); console.log('done', out); })();
