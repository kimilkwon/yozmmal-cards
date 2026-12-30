// 인스타 넘겨 보는 게시물용 만화 컷(1080x1350)을 만듭니다.
// 사용법: node toon.js data/toon/파일.json  → data/toon/파일_01.jpg, _02.jpg ...
// 컷 종류: cover(표지), panel(그림 + 말풍선 + 해설), strip(한 장에 2~3칸), grid(한 장에 4칸), end(정리)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const base = path.join(path.dirname(src), path.basename(src, '.json'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');
const img = (p) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, p)).toString('base64');
const A = d.accent || '#3FE0A5';
const n = d.cuts.length;

const css = `@font-face{font-family:P;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1350px;background:#FFFDF7;font-family:P;color:#151515;position:relative;overflow:hidden;letter-spacing:-1px}
.top{position:absolute;left:54px;right:54px;top:44px;display:flex;justify-content:space-between;align-items:center;font-size:30px;font-weight:800}
.top .tg{background:#151515;color:#fff;border-radius:999px;padding:8px 22px}
.top .no{color:#888}
.nar{position:absolute;left:54px;right:54px;top:118px;height:230px;display:flex;align-items:center;font-size:58px;font-weight:900;line-height:1.3;text-wrap:balance}
.nar b{background:linear-gradient(transparent 58%,${A} 58%)}
.fr{position:absolute;left:54px;top:372px;width:972px;height:729px;border:7px solid #151515;border-radius:26px;overflow:hidden;background:#eee}
.fr img{width:100%;height:100%;object-fit:cover;display:block}
.bb{position:absolute;left:26px;top:26px;max-width:560px;background:#fff;border:6px solid #151515;border-radius:46px 46px 46px 10px;padding:18px 34px;font-size:52px;font-weight:900;line-height:1.25}
.bb.r{left:auto;right:26px;border-radius:46px 46px 10px 46px}
.ai{position:absolute;right:16px;bottom:14px;background:#000a;color:#fff;font-size:22px;font-weight:700;border-radius:999px;padding:4px 14px}
.box{position:absolute;left:54px;right:54px;top:1128px;height:130px;background:${A};border:6px solid #151515;border-radius:24px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:48px;font-weight:900;padding:0 24px}
.ft{position:absolute;left:54px;right:54px;bottom:34px;display:flex;justify-content:space-between;font-size:24px;font-weight:600;color:#888}
.cv .nar{top:110px;height:300px;font-size:92px;line-height:1.18}
.cv .fr{top:440px;height:690px}
.cv .box{top:1160px;height:100px;font-size:40px;background:#151515;color:#fff}
.en .ttl{position:absolute;left:54px;right:54px;top:130px;font-size:76px;font-weight:900;line-height:1.2}
.en .ttl b{background:linear-gradient(transparent 58%,${A} 58%)}
.en ul{position:absolute;left:54px;right:54px;top:360px;list-style:none}
.en li{border:6px solid #151515;border-radius:24px;padding:26px 32px;margin-bottom:24px;font-size:46px;font-weight:800;line-height:1.3;background:#fff}
.en li small{display:block;font-size:28px;color:${'#0a8f63'};font-weight:800;margin-bottom:4px}
.en .ask{position:absolute;left:54px;right:54px;top:1010px;background:${A};border:6px solid #151515;border-radius:24px;padding:24px;text-align:center;font-size:46px;font-weight:900}
.en .sr{position:absolute;left:54px;right:54px;top:1150px;font-size:26px;line-height:1.45;color:#666;font-weight:600}
.st .hd{position:absolute;left:54px;right:54px;top:104px;height:150px;display:flex;align-items:center;font-size:76px;font-weight:900;line-height:1.15}
.st .hd b{background:linear-gradient(transparent 58%,${A} 58%)}
.st .ps{position:absolute;left:54px;right:54px;bottom:84px;display:flex;flex-direction:column;gap:18px}
.st .pn{position:relative;flex:1;border:7px solid #151515;border-radius:22px;overflow:hidden;background:#eee}
.st .pn img{width:100%;height:100%;object-fit:cover;display:block}
.st .pn .bb{font-size:44px;padding:14px 28px;max-width:520px;left:22px;top:20px}
.st .pn .bb.r{left:auto;right:22px}
.st .pn .nb{position:absolute;left:0;bottom:0;background:#FFE66D;border-top:6px solid #151515;border-right:6px solid #151515;border-radius:0 20px 0 0;padding:10px 24px;font-size:36px;font-weight:900;max-width:80%}
.gr .hd{position:absolute;left:54px;right:54px;top:100px;height:120px;display:flex;align-items:center;font-size:64px;font-weight:900;line-height:1.15}
.gr .hd b{background:linear-gradient(transparent 58%,${A} 58%)}
.gr .hd.two{top:112px;height:176px;font-size:58px}
.gr .ps{position:absolute;left:54px;right:54px;bottom:84px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:16px}
.gr .pn{position:relative;border:6px solid #151515;border-radius:20px;overflow:hidden;background:#eee}
.gr .pn img{width:100%;height:100%;object-fit:cover;display:block}
.gr .pn .num{position:absolute;left:0;top:0;background:#151515;color:#fff;font-size:26px;font-weight:900;padding:4px 14px;border-radius:0 0 14px 0}
.gr .pn .bb{left:14px;right:14px;top:auto;bottom:14px;max-width:none;font-size:36px;padding:10px 18px;border-width:5px;border-radius:26px;text-align:center;line-height:1.22}
.gr .pn .bb.t{bottom:auto;top:44px}
.gr .pn .mk{position:absolute;right:14px;top:50px;font-size:92px;font-weight:900;color:#FF3B30;-webkit-text-stroke:5px #fff;paint-order:stroke fill;transform:rotate(10deg);line-height:1}
.gr .pn.gloom img{filter:saturate(.35) brightness(.72) hue-rotate(200deg)}
.gr .pn.gloom::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,#0b1a4455 0 6px,transparent 6px 26px);height:45%}
.gr .pn.shock::before{content:'';position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 32%,#ffe66d88 0 4deg,transparent 4deg 12deg);z-index:0;mix-blend-mode:multiply}
.gr .pn.ch{background:#fff;display:flex;flex-direction:column;padding:54px 22px 20px}
.gr .ch .ct{font-size:32px;font-weight:900;margin-bottom:8px;text-align:center}
.gr .ch .cs{font-size:22px;font-weight:700;color:#888;text-align:center;margin-top:auto}
.gr .ch .bars{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:34px;padding:6px 0 0}
.gr .ch .bars.many{gap:8px}
.gr .ch .col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;flex:1;max-width:150px}
.gr .ch .col i{display:block;width:100%;background:#cfd6dd;border:5px solid #151515;border-bottom:0;border-radius:12px 12px 0 0}
.gr .ch .col.on i{background:${A}}
.gr .ch .col b{font-size:38px;font-weight:900;margin-bottom:6px;white-space:nowrap}
.gr .ch .many .col b{font-size:22px}
.gr .ch .many .col i{border-width:4px;border-radius:8px 8px 0 0}
.gr .ch .col span{font-size:26px;font-weight:800;border-top:5px solid #151515;width:118%;text-align:center;padding-top:6px;white-space:nowrap}
.gr .ch .many .col span{font-size:19px;border-top-width:4px}
.gr .ch .slip{flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px}
.gr .ch .row{display:flex;justify-content:space-between;align-items:center;font-size:30px;font-weight:800;border-bottom:3px dashed #bbb;padding:8px 6px}
.gr .ch .row.hl{background:#FFE66D;border:5px solid #151515;border-radius:14px;font-size:34px;font-weight:900;padding:10px 12px}
.gr .ch .row em{font-style:normal;color:#E0312B}
.gr .pn .nb{position:absolute;right:0;top:0;background:#FFE66D;border-left:5px solid #151515;border-bottom:5px solid #151515;border-radius:0 0 0 16px;padding:6px 16px;font-size:28px;font-weight:900;max-width:86%}
.st .pn .nb.r{left:auto;right:0;border-right:0;border-left:6px solid #151515;border-radius:20px 0 0 0}`;

const top = (i) => `<div class="top"><span class="tg">${d.tag}</span><span class="no">${i + 1} / ${n}</span></div>`;
const foot = (c) => `<div class="ft"><span>${c.src ? '출처: ' + c.src : ''}</span><span>${d.handle}</span></div>`;
const frame = (c) => `<div class="fr"><img src="${img(c.photo)}">${c.bubble ? `<div class="bb${c.right ? ' r' : ''}">${c.bubble}</div>` : ''}<div class="ai">AI로 만든 이미지</div></div>`;
const chart = (x) => { const c = x.chart; const tag = `${x.no ? `<div class="num">${x.no}</div>` : ''}`;
  if (c.type === 'slip') return `<div class="pn ch">${tag}<div class="ct">${c.title}</div><div class="slip">${c.rows.map(r => `<div class="row${r.hl ? ' hl' : ''}"><span>${r.k}</span><span>${r.v}</span></div>`).join('')}</div>${c.note ? `<div class="cs">${c.note}</div>` : ''}</div>`;
  const mx = Math.max(...c.items.map(v => v.value)), mn = c.base || 0;
  return `<div class="pn ch">${tag}<div class="ct">${c.title}</div><div class="bars${c.items.length > 4 ? ' many' : ''}">${c.items.map(v => `<div class="col${v.on ? ' on' : ''}"><b>${v.text}</b><i style="height:${Math.round(20 + 62 * (v.value - mn) / (mx - mn))}%"></i><span>${v.name}</span></div>`).join('')}</div>${c.note ? `<div class="cs">${c.note}</div>` : ''}</div>`; };
const html = (c, i) => {
  if (c.type === 'cover') return `<body class="cv">${top(i)}<div class="nar"><div>${c.title}</div></div>${frame(c)}<div class="box">${c.sub || '넘겨서 보기 👉'}</div>${foot(c)}</body>`;
  if (c.type === 'end') return `<body class="en">${top(i)}<div class="ttl">${c.title}</div><ul>${c.items.map(x => `<li><small>${x.tag}</small>${x.text}</li>`).join('')}</ul>${c.ask ? `<div class="ask">${c.ask}</div>` : ''}<div class="sr">${c.note || ''}</div>${foot(c)}</body>`;
  if (c.type === 'grid') return `<body class="gr">${top(i)}${c.title ? `<div class="hd${/<br/.test(c.title) ? ' two' : ''}"><div>${c.title}</div></div>` : ''}<div class="ps" style="top:${c.title ? (/<br/.test(c.title) ? 300 : 232) : 110}px">${c.panels.map(x => x.chart ? chart(x) : `<div class="pn ${x.fx || ''}"><img src="${img(x.photo)}" style="object-position:${x.pos || '50% 25%'}">${x.mark ? `<div class="mk">${x.mark}</div>` : ''}${x.no ? `<div class="num">${x.no}</div>` : ''}${x.nar ? `<div class="nb">${x.nar}</div>` : ''}${x.bubble ? `<div class="bb${x.top ? ' t' : ''}">${x.bubble}</div>` : ''}</div>`).join('')}</div><div class="ft"><span>${c.src ? '출처: ' + c.src : 'AI로 만든 이미지'}</span><span>${d.handle}</span></div></body>`;
  if (c.type === 'strip') return `<body class="st">${top(i)}${c.title ? `<div class="hd"><div>${c.title}</div></div>` : ''}<div class="ps" style="top:${c.title ? 270 : 110}px">${c.panels.map(x => `<div class="pn"><img src="${img(x.photo)}" style="object-position:${x.pos || '50% 20%'};${x.zoom ? `transform:scale(${x.zoom});transform-origin:${x.pos || '50% 20%'}` : ''}">${x.bubble ? `<div class="bb${x.right ? ' r' : ''}">${x.bubble}</div>` : ''}${x.nar ? `<div class="nb${x.right ? '' : ' r'}">${x.nar}</div>` : ''}</div>`).join('')}</div><div class="ft"><span>${c.src ? '출처: ' + c.src : 'AI로 만든 이미지'}</span><span>${d.handle}</span></div></body>`;
  return `<body>${top(i)}<div class="nar"><div>${c.text}</div></div>${frame(c)}${c.box ? `<div class="box">${c.box}</div>` : ''}${foot(c)}</body>`;
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (let i = 0; i < n; i++) {
    await p.setContent(`<html><head><style>${css}</style></head>${html(d.cuts[i], i)}</html>`);
    await p.evaluate(() => document.fonts.ready);
    const out = `${base}_${String(i + 1).padStart(2, '0')}.jpg`;
    await p.screenshot({ path: out, type: 'jpeg', quality: 92 });
    console.log(out);
  }
  await b.close();
})();
