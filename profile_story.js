// 새 형식(커뮤니티 핫이슈)용 프로필 이미지 (1080x1080, 원형으로 잘림). 사용법: node profile_story.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');
const out = path.join(__dirname, 'profile');
const BUBBLE = 'M250 230H830A100 100 0 0 1 930 330V540A100 100 0 0 1 830 640H480L280 800L330 640H250A100 100 0 0 1 150 540V330A100 100 0 0 1 250 230Z';
const SMALL = 'M60 0H300A60 60 0 0 1 360 60V170A60 60 0 0 1 300 230H250L290 310L170 230H60A60 60 0 0 1 0 170V60A60 60 0 0 1 60 0Z';
const Y = '#FFD23F', N = '#0D0E12';
const head = (bg) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1080px;position:relative;overflow:hidden;background:${bg}}
svg{position:absolute;inset:0}
text{font-family:P,sans-serif;font-weight:900;text-anchor:middle;dominant-baseline:central}
.fire{position:absolute;font-family:'Noto Color Emoji';line-height:1}
</style></head><body>`;
const DARK = `radial-gradient(circle at 35% 25%,#2A2E45 0,${N} 70%)`;
const variants = {
  // A: 노란 말풍선 "요즘" + 흰 알약 "통역소"
  dark_a: head(DARK) + `<svg viewBox="0 0 1080 1080"><g transform="rotate(-4 540 540)">
    <path d="${BUBBLE}" fill="${Y}"/>
    <text x="540" y="432" font-size="300" letter-spacing="-12" fill="${N}">요즘</text>
    <rect x="500" y="610" width="410" height="176" rx="88" fill="#fff"/>
    <text x="705" y="696" font-size="118" letter-spacing="-3" fill="${N}">통역소</text></g></svg>
    <div class="fire" style="left:740px;top:120px;font-size:190px;transform:rotate(10deg)">🔥</div></body></html>`,
  // B: 노란 말풍선 "요즘" + 댓글 말풍선(점 세 개)
  dark_b: head(DARK) + `<svg viewBox="0 0 1080 1080"><g transform="translate(0 -30)">
    <path d="${BUBBLE}" fill="${Y}"/>
    <text x="540" y="432" font-size="300" letter-spacing="-12" fill="${N}">요즘</text>
    <g transform="translate(560 590)"><path d="${SMALL}" fill="#fff"/>
      <circle cx="100" cy="115" r="24" fill="${N}"/><circle cx="180" cy="115" r="24" fill="${N}"/><circle cx="260" cy="115" r="24" fill="${N}"/></g></g></svg>
    <div class="fire" style="left:150px;top:660px;font-size:200px;transform:rotate(-8deg)">🔥</div></body></html>`,
  // C: 노란 바탕 + 어두운 말풍선
  yellow_c: head(Y) + `<svg viewBox="0 0 1080 1080"><g transform="rotate(-4 540 540)">
    <path d="${BUBBLE}" fill="${N}"/>
    <text x="540" y="432" font-size="300" letter-spacing="-12" fill="${Y}">요즘</text>
    <rect x="500" y="610" width="410" height="176" rx="88" fill="#fff"/>
    <text x="705" y="696" font-size="118" letter-spacing="-3" fill="${N}">통역소</text></g></svg>
    <div class="fire" style="left:740px;top:120px;font-size:190px;transform:rotate(10deg)">🔥</div></body></html>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const [k, h] of Object.entries(variants)) {
    await p.setContent(h); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, `profile_${k}.png`) });
  }
  const img = (k) => `data:image/png;base64,${fs.readFileSync(path.join(out, `profile_${k}.png`)).toString('base64')}`;
  await p.setViewportSize({ width: 1500, height: 700 });
  await p.setContent(`<body style="margin:0;background:#fff;font-family:sans-serif;display:flex;justify-content:space-around;align-items:center;height:700px">${
    Object.keys(variants).map((k, i) => `<div style="text-align:center"><div style="font-size:40px;font-weight:bold;margin-bottom:16px">${'ABC'[i]}</div><img src="${img(k)}" style="width:400px;height:400px;border-radius:50%;display:block">
      <div style="margin-top:30px;display:flex;gap:24px;justify-content:center;align-items:center">
      <img src="${img(k)}" style="width:110px;height:110px;border-radius:50%"><img src="${img(k)}" style="width:44px;height:44px;border-radius:50%"></div></div>`).join('')}</body>`);
  await p.screenshot({ path: path.join(out, 'preview_story.png') });
  await b.close();
})();
