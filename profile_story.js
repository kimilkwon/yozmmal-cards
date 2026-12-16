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
const R = '#FF5A5F', G = '#C9CDD8';
const rr = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const tx = (x, y, size, fill, t, anchor = 'middle', ls = -4) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" letter-spacing="${ls}" style="text-anchor:${anchor}">${t}</text>`;
const variants = {
  // A: 게시판 목록 - 맨 윗글이 불타는 인기글
  board: head(DARK) + `<svg viewBox="0 0 1080 1080">${rr(200, 150, 680, 500, 60, '#fff')}
    ${rr(235, 185, 610, 130, 36, Y)}${rr(385, 228, 300, 44, 22, N)}${tx(765, 250, 60, R, '999', 'middle', -2)}
    ${rr(270, 370, 360, 40, 20, G)}${tx(790, 392, 54, '#8A90A0', '57', 'middle', -2)}
    ${rr(270, 470, 290, 40, 20, G)}${tx(790, 492, 54, '#8A90A0', '31', 'middle', -2)}
    ${rr(270, 570, 330, 40, 20, G)}${tx(790, 592, 54, '#8A90A0', '12', 'middle', -2)}
    ${tx(540, 790, 138, '#fff', '요즘 <tspan fill="' + Y + '">커뮤니티</tspan>')}</svg>
    <div class="fire" style="left:262px;top:196px;font-size:104px">🔥</div></body></html>`,
  // B: 댓글 타래 - ㅋㅋㅋ와 답글
  thread: head(DARK) + `<svg viewBox="0 0 1080 1080">${rr(190, 150, 560, 210, 70, Y)}${tx(470, 258, 170, N, 'ㅋㅋㅋ', 'middle', -8)}
    <path d="M250 390V490H330" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
    ${rr(370, 400, 520, 190, 64, '#fff')}${tx(630, 498, 130, N, 'ㄹㅇ', 'middle', -4)}
    ${tx(540, 790, 138, '#fff', '요즘 <tspan fill="' + Y + '">커뮤니티</tspan>')}</svg>
    <div class="fire" style="left:740px;top:120px;font-size:170px;transform:rotate(10deg)">🔥</div></body></html>`,
  // C: 추천 버튼 - 위로 화살표와 HOT 딱지
  upvote: head(DARK) + `<svg viewBox="0 0 1080 1080">${rr(300, 140, 480, 500, 110, Y)}
    <path d="M540 215L700 400H605V470H475V400H380Z" fill="${N}" stroke="${N}" stroke-width="24" stroke-linejoin="round"/>
    ${tx(540, 560, 120, N, '추천', 'middle', -4)}
    <g transform="rotate(12 800 190)">${rr(660, 130, 280, 120, 60, R)}${tx(800, 192, 84, '#fff', 'HOT', 'middle', 0)}</g>
    ${tx(540, 790, 138, '#fff', '요즘 <tspan fill="' + Y + '">커뮤니티</tspan>')}</svg></body></html>`,
  // D: 실시간 순위 - 1·2·3위 막대
  rank: head(DARK) + `<svg viewBox="0 0 1080 1080">
    ${rr(250, 400, 170, 250, 34, '#fff')}${tx(335, 525, 130, N, '2', 'middle', 0)}
    ${rr(455, 270, 170, 380, 34, Y)}${tx(540, 460, 150, N, '1', 'middle', 0)}
    ${rr(660, 470, 170, 180, 34, G)}${tx(745, 560, 120, N, '3', 'middle', 0)}
    ${tx(540, 790, 138, '#fff', '요즘 <tspan fill="' + Y + '">커뮤니티</tspan>')}</svg>
    <div class="fire" style="left:462px;top:95px;font-size:156px">🔥</div></body></html>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const [k, h] of Object.entries(variants)) {
    await p.setContent(h); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, `profile_${k}.png`) });
  }
  const img = (k) => `data:image/png;base64,${fs.readFileSync(path.join(out, `profile_${k}.png`)).toString('base64')}`;
  await p.setViewportSize({ width: 1900, height: 700 });
  await p.setContent(`<body style="margin:0;background:#fff;font-family:sans-serif;display:flex;justify-content:space-around;align-items:center;height:700px">${
    Object.keys(variants).map((k, i) => `<div style="text-align:center"><div style="font-size:40px;font-weight:bold;margin-bottom:16px">${'ABCD'[i]}</div><img src="${img(k)}" style="width:400px;height:400px;border-radius:50%;display:block">
      <div style="margin-top:30px;display:flex;gap:24px;justify-content:center;align-items:center">
      <img src="${img(k)}" style="width:110px;height:110px;border-radius:50%"><img src="${img(k)}" style="width:44px;height:44px;border-radius:50%"></div></div>`).join('')}</body>`);
  await p.screenshot({ path: path.join(out, 'preview_story.png') });
  await b.close();
})();
