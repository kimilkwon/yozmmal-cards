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
// 말풍선(둥근 사각형 + 꼬리)과 사람 모양
const bub = (x, y, w, h, r, fill, tail) => `<path fill="${fill}" d="M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${tail === 'L' ? x + r + 150 : x + w - r - 60}L${tail === 'L' ? x + r + 10 : x + w - r + 10} ${y + h + 90}L${tail === 'L' ? x + r + 50 : x + w - r - 170} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z"/>`;
const dots = (cx, cy, g, r, fill) => [-1, 0, 1].map(i => `<circle cx="${cx + i * g}" cy="${cy}" r="${r}" fill="${fill}"/>`).join('');
const person = (cx, cy, k, fill) => `<g transform="translate(${cx} ${cy}) scale(${k})" fill="${fill}"><circle cx="0" cy="-95" r="62"/><path d="M-120 110V60A95 95 0 0 1 -25 -35H25A95 95 0 0 1 120 60V110Z"/></g>`;
const title = (y, c1, c2, size = 138) => `<text x="540" y="${y}" font-size="${size}" letter-spacing="-5"><tspan fill="${c1}">요즘 </tspan><tspan fill="${c2}">커뮤니티</tspan></text>`;
const variants = {
  // A: 겹친 말풍선 두 개(점 세 개 + 불꽃) + "요즘 커뮤니티"
  dark_a: head(DARK) + `<svg viewBox="0 0 1080 1080">${bub(215, 170, 450, 290, 80, Y, 'L')}${dots(440, 315, 95, 34, N)}
    ${bub(520, 330, 350, 240, 70, '#fff', 'R')}${title(760, '#fff', Y)}</svg>
    <div class="fire" style="left:620px;top:372px;font-size:150px">🔥</div></body></html>`,
  // B: 사람 셋 + 말풍선 + "요즘 커뮤니티"
  dark_b: head(DARK) + `<svg viewBox="0 0 1080 1080">${person(330, 520, 0.95, '#fff')}${person(750, 520, 0.95, '#fff')}${person(540, 500, 1.25, Y)}
    ${bub(585, 120, 300, 190, 60, '#FF6B6B', 'L')}${dots(735, 215, 62, 22, '#fff')}${title(790, '#fff', Y)}</svg>
    <div class="fire" style="left:215px;top:150px;font-size:150px;transform:rotate(-8deg)">🔥</div></body></html>`,
  // C: 노란 바탕 + 어두운 말풍선
  yellow_c: head(Y) + `<svg viewBox="0 0 1080 1080">${bub(215, 170, 450, 290, 80, N, 'L')}${dots(440, 315, 95, 34, Y)}
    ${bub(520, 330, 350, 240, 70, '#fff', 'R')}${title(760, N, N)}</svg>
    <div class="fire" style="left:620px;top:372px;font-size:150px">🔥</div></body></html>`,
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
