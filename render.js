// cards.json -> 인스타그램 카드뉴스 JPG (1080x1350, 주제당 5장). 인스타 API는 JPEG만 받습니다.
// 사용법: node render.js data/2026-12-08
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || '.');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'cards.json'), 'utf8'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');

const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
:root{--ink:#111;--sh:10px 10px 0 var(--ink)}
body{width:1080px;height:1350px;font-family:P,sans-serif;color:var(--ink);word-break:keep-all;position:relative;overflow:hidden;
  display:flex;flex-direction:column;padding:64px 64px 56px;
  background-color:#FBF7EE;
  background-image:linear-gradient(#11111112 2px,transparent 2px),linear-gradient(90deg,#11111112 2px,transparent 2px);
  background-size:54px 54px}
.top{display:flex;justify-content:space-between;align-items:center;font-size:30px;font-weight:800}
.chip{background:#fff;border:4px solid var(--ink);border-radius:999px;padding:10px 24px;box-shadow:5px 5px 0 var(--ink)}
.chip.step{background:var(--ink);color:#fff}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;font-size:30px;font-weight:800}
.foot .next{background:var(--a);border:4px solid var(--ink);border-radius:999px;padding:10px 26px;box-shadow:5px 5px 0 var(--ink)}
.spark{position:absolute;font-size:110px;line-height:1;font-weight:900;-webkit-text-stroke:5px var(--ink);color:#fff}
/* 본문 카드 */
.panel{position:relative;margin-top:86px;background:#fff;border:6px solid var(--ink);border-radius:44px;box-shadow:var(--sh);
  padding:96px 60px 64px;flex:0 1 auto}
.label{position:absolute;top:-46px;left:44px;transform:rotate(-3deg);background:var(--a);border:6px solid var(--ink);
  font-size:46px;font-weight:900;padding:12px 34px;border-radius:22px;box-shadow:6px 6px 0 var(--ink)}
.small{font-size:38px;font-weight:800;color:#777}
.body{margin-top:34px;font-size:52px;line-height:1.5;font-weight:600;letter-spacing:-0.5px}
.body b{font-weight:900;background:var(--a);padding:0 8px;border-radius:10px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
/* 표지 */
.cover{background-color:var(--a)}
.cover .q{margin-top:120px;align-self:flex-start;transform:rotate(-2deg);background:#fff;border:6px solid var(--ink);border-radius:26px;
  padding:16px 34px;font-size:50px;font-weight:900;box-shadow:7px 7px 0 var(--ink)}
.cover .word{margin-top:60px;font-size:270px;font-weight:900;letter-spacing:-10px;line-height:1.05;color:#fff;
  -webkit-text-stroke:10px var(--ink);paint-order:stroke fill;text-shadow:14px 14px 0 var(--ink)}
.cover .hook{margin-top:48px;font-size:58px;font-weight:900}
.cover .hook span{background:var(--ink);color:#fff;padding:6px 22px;border-radius:14px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.stamp{position:absolute;right:70px;bottom:190px;width:300px;height:300px;border-radius:50%;background:#fff;border:7px solid var(--ink);
  box-shadow:var(--sh);transform:rotate(10deg);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.stamp .k{font-size:30px;font-weight:800;line-height:1.25}
.stamp .v{margin-top:8px;font-size:52px;font-weight:900;background:var(--a);padding:2px 16px;border-radius:12px;border:4px solid var(--ink)}
/* 예문: 말풍선 */
.ex{margin-top:38px;max-width:86%}
.ex:nth-of-type(odd){align-self:flex-start}
.ex.r{margin-left:auto}
.ex .say{background:var(--a);border:5px solid var(--ink);border-radius:36px 36px 36px 8px;padding:30px 38px;font-size:48px;font-weight:800;
  line-height:1.4;box-shadow:7px 7px 0 var(--ink)}
.ex.r .say{background:#fff;border-radius:36px 36px 8px 36px}
.ex .when{margin-top:20px;font-size:32px;font-weight:800;color:#666;padding-left:10px}
.ex.r .when{text-align:right;padding-right:10px}
.badge{display:inline-block;transform:rotate(-2deg);font-size:50px;font-weight:900;padding:14px 32px;border-radius:20px;border:6px solid var(--ink);
  background:var(--a);box-shadow:6px 6px 0 var(--ink)}
`;

const page = (t, cls, inner, n) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body class="${cls}" style="--a:${t.accent}">
<div class="top"><span class="chip">${data.channel}</span><span class="chip step">${n} / 5</span></div>
${inner}
<div class="foot"><span class="chip">${data.handle}</span>${n < 5 ? '<span class="next">넘겨보기 →</span>' : '<span class="next">저장해두기 ♥</span>'}</div></body></html>`;

const icon = { ok: '🙆', warn: '⚠️', no: '🙅' };

function slides(t) {
  const panel = (label, inner) => `<div class="panel"><div class="label">${label}</div><div class="small">「${t.word}」</div>${inner}</div>
    <div class="spark" style="right:70px;bottom:150px;transform:rotate(12deg)">✦</div>`;
  return [
    page(t, 'cover', `<div class="q">이게 무슨 말이에요?</div><div class="word" style="font-size:${[...t.word].length <= 3 ? 270 : [...t.word].length === 4 ? 215 : 170}px">${t.word}</div>
      <div class="hook"><span>${t.hook}</span></div>
      <div class="spark" style="right:90px;top:210px;transform:rotate(-10deg)">✦</div>
      <div class="stamp"><div class="k">우리가<br>써도 될까?</div><div class="v">${t.verdict}</div></div>`, 1),
    page(t, '', panel('뜻', `<div class="body">${t.meaning}</div>`), 2),
    page(t, '', panel('어디서 나왔나', `<div class="body">${t.origin}</div>`), 3),
    page(t, '', panel('이렇게 써요', `<div style="display:flex;flex-direction:column">${t.examples.map((e, i) =>
      `<div class="ex${i % 2 ? ' r' : ''}"><div class="say">${e[0]}</div><div class="when">${e[1]}</div></div>`).join('')}</div>`), 4),
    page(t, '', panel('쓰기 전에', `<div style="margin-top:30px"><span class="badge">${icon[t.verdict_level] || ''} ${t.verdict}</span></div>
      <div class="body">${t.caution}</div>`), 5),
  ];
}

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const out = path.join(dir, 'cards');
  fs.mkdirSync(out, { recursive: true });
  for (const t of data.topics) {
    const s = slides(t);
    for (let i = 0; i < s.length; i++) {
      await p.setContent(s[i]);
      await p.evaluate(() => document.fonts.ready);
      const overflow = await p.evaluate(() => {
        const f = document.querySelector('.foot').getBoundingClientRect();
        const pn = document.querySelector('.panel');
        return f.bottom > 1300 || (pn && pn.getBoundingClientRect().bottom > f.top - 20);
      });
      const f = path.join(out, `${t.slug}_${i + 1}.jpg`);
      await p.screenshot({ path: f, type: 'jpeg', quality: 95 });
      console.log((overflow ? 'OVERFLOW ' : 'ok ') + f);
    }
  }
  // 한눈에 보는 미리보기 시트
  const imgs = fs.readdirSync(out).filter(f => /_\d\.jpg$/.test(f)).sort();
  await p.setViewportSize({ width: 5 * 440 + 40, height: data.topics.length * 550 + 40 });
  await p.setContent(`<body style="margin:20px;background:#222;display:grid;grid-template-columns:repeat(5,432px);gap:8px">${
    imgs.map(f => `<img width=432 src="data:image/jpeg;base64,${fs.readFileSync(path.join(out, f)).toString('base64')}">`).join('')}</body>`);
  await p.screenshot({ path: path.join(dir, 'preview.png') });
  await browser.close();
})();
