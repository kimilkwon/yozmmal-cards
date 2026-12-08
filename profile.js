// 프로필 이미지 생성 (1080x1080, 인스타에서 원형으로 잘림)
// 사용법: node profile.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');
const out = path.join(__dirname, 'profile');
const variants = { pink: '#FF5FA2', lime: '#C4F53A', lavender: '#A78BFF' };

const BUBBLE = 'M250 230H830A100 100 0 0 1 930 330V540A100 100 0 0 1 830 640H480L280 800L330 640H250A100 100 0 0 1 150 540V330A100 100 0 0 1 250 230Z';
const html = (a) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1080px;position:relative;overflow:hidden;
  background-color:${a};
  background-image:linear-gradient(#11111118 3px,transparent 3px),linear-gradient(90deg,#11111118 3px,transparent 3px);
  background-size:72px 72px;background-position:36px 36px}
svg{position:absolute;inset:0}
text{font-family:P,sans-serif;font-weight:900;text-anchor:middle;dominant-baseline:central}
</style></head><body>
<svg viewBox="0 0 1080 1080" width="1080" height="1080">
  <g transform="rotate(-4 540 540)">
    <path d="${BUBBLE}" transform="translate(22 22)" fill="#111" stroke="#111" stroke-width="16" stroke-linejoin="round"/>
    <path d="${BUBBLE}" fill="#fff" stroke="#111" stroke-width="16" stroke-linejoin="round"/>
    <text x="540" y="432" font-size="236" letter-spacing="-10" fill="#111">요즘말</text>
    <rect x="514" y="612" width="400" height="176" rx="88" fill="#fff" transform="translate(12 12)"/>
    <rect x="514" y="612" width="400" height="176" rx="88" fill="#111"/>
    <text x="714" y="698" font-size="118" letter-spacing="-3" fill="#fff">통역소</text>
  </g>
  <g fill="#fff" stroke="#111" stroke-width="10" stroke-linejoin="round">
    <path transform="translate(800 170) rotate(12) scale(1.5)" d="M0-50C6-14 14-6 50 0C14 6 6 14 0 50C-6 14-14 6-50 0C-14-6-6-14 0-50Z"/>
    <path transform="translate(190 720) rotate(-14) scale(0.8)" d="M0-50C6-14 14-6 50 0C14 6 6 14 0 50C-6 14-14 6-50 0C-14-6-6-14 0-50Z"/>
  </g>
</svg>
</body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const [k, a] of Object.entries(variants)) {
    await p.setContent(html(a));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, `profile_${k}.png`) });
  }
  // 원형으로 잘렸을 때 미리보기 (큰 크기 + 실제 피드 크기)
  const img = (k) => `data:image/png;base64,${fs.readFileSync(path.join(out, `profile_${k}.png`)).toString('base64')}`;
  await p.setViewportSize({ width: 1500, height: 640 });
  await p.setContent(`<body style="margin:0;background:#fff;font-family:sans-serif;display:flex;justify-content:space-around;align-items:center;height:640px">${
    Object.keys(variants).map(k => `<div style="text-align:center"><img src="${img(k)}" style="width:400px;height:400px;border-radius:50%;display:block">
      <div style="margin-top:30px;display:flex;gap:24px;justify-content:center;align-items:center">
      <img src="${img(k)}" style="width:110px;height:110px;border-radius:50%"><img src="${img(k)}" style="width:44px;height:44px;border-radius:50%"></div></div>`).join('')}</body>`);
  await p.screenshot({ path: path.join(out, 'preview_circle.png') });
  await b.close();
})();
