// 손그림 느낌의 "한 장 한 칸" 만화(1080x1350)를 만듭니다. 캐릭터 '말풍이'를 코드로 그려 표정과 자세를 바꿉니다.
// 사용법: node maltoon.js data/toon/파일.json  → data/toon/파일_01.jpg, _02.jpg ...
// 장(page) 항목: bg(pink|gray|blue|yellow|mint|white|night), top, bottom(해설 상자), title(표지 큰 글자, [[강조]]),
//   맨 위 w,h(크기), 장마다 plain:true(테두리·출처 없음, 프로필용).
//   맨 위 char(mal 말풍이 | calc 계산이)로 캐릭터를 고릅니다.
//   mal{x,y,s,eyes,mouth,arms,flip,glasses,color}, notes[{x,y,text,size,color,hl,rot}], bubbles[{x,y,text,size,w}],
//   props[{type,x,y,s,rot}], list{x,y,head,items[]}, src
// eyes: dot|happy|sleepy|shock|sad|closed  mouth: smile|open|flat|frown|wavy  arms: down|up|cheek|point|head|think
// props: tooth|bowl|bottle|coin|bill|spark|heart|sweat|q|ex|ring|house|doc|arrowup|arrowdown|zzz
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const base = path.join(path.dirname(src), path.basename(src, '.json'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/Gaegu-Bold.ttf')).toString('base64');
const n = d.pages.length;
const W = d.w || 1080, H = d.h || 1350;
const K = '#1b1b1b';

const BG = {
  pink: 'radial-gradient(ellipse at 50% 55%,#fff 30%,#FFD9E4 100%)',
  gray: 'linear-gradient(#9a9a9a,#f4f4f4 70%)',
  blue: 'radial-gradient(ellipse at 50% 55%,#fff 25%,#CFE0FF 100%)',
  yellow: 'radial-gradient(ellipse at 50% 55%,#fff 30%,#FFF0A8 100%)',
  mint: 'radial-gradient(ellipse at 50% 55%,#fff 30%,#C9F3E1 100%)',
  night: 'linear-gradient(#4b55b8,#8f97e6)',
  white: '#fff',
};

const eye = (t, x) => {
  const g = (s) => `<g transform="translate(${x},172)">${s}</g>`;
  if (t === 'happy') return g(`<path d="M-24 8 Q0 -24 24 8" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/>`);
  if (t === 'closed') return g(`<path d="M-22 -4 Q0 18 22 -4" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/>`);
  if (t === 'sleepy') return g(`<path d="M-22 0 A22 22 0 0 0 22 0 Z" fill="${K}"/><path d="M-28 0 H28" stroke="${K}" stroke-width="8" stroke-linecap="round"/>`);
  if (t === 'shock') return g(`<circle r="28" fill="#fff" stroke="${K}" stroke-width="7"/><circle r="8" fill="${K}"/>`);
  if (t === 'sad') return g(`<circle r="21" fill="${K}"/><circle cx="-7" cy="-8" r="7" fill="#fff"/><path d="M${x < 200 ? '-30 -40 L18 -30' : '30 -40 L-18 -30'}" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M${x < 200 ? -14 : 14} 26 q-12 22 0 30 q12 -8 0 -30" fill="#7EC8FF" stroke="${K}" stroke-width="4"/>`);
  return g(`<circle r="22" fill="${K}"/><circle cx="-7" cy="-8" r="8" fill="#fff"/><circle cx="8" cy="8" r="4" fill="#fff"/>`);
};
const mouth = (t) => {
  const g = (s) => `<g transform="translate(200,222)">${s}</g>`;
  const st = `fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round"`;
  if (t === 'open') return g(`<path d="M-20 -6 Q0 -14 20 -6 Q16 30 0 30 Q-16 30 -20 -6 Z" fill="#E8556D" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`);
  if (t === 'flat') return g(`<path d="M-16 4 H16" ${st}/>`);
  if (t === 'frown') return g(`<path d="M-18 12 Q0 -8 18 12" ${st}/>`);
  if (t === 'wavy') return g(`<path d="M-26 6 q6.5 -12 13 0 t13 0 t13 0 t13 0" ${st}/>`);
  return g(`<path d="M-18 0 Q0 20 18 0" ${st}/>`);
};
const arms = (t, c, ch) => {
  const st = `fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"`;
  const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="${c}" stroke="${K}" stroke-width="8"/>`;
  const L = (dd, hx, hy) => `<path d="${dd}" ${st}/>${hand(hx, hy)}`;
  const left = { down: L('M46 230 Q14 262 30 300', 30, 300), up: L('M50 180 Q4 140 14 86', 14, 86), head: L('M50 170 Q0 110 62 58', 62, 58), cheek: hand(108, 262), think: L('M46 240 Q20 270 30 300', 30, 300), point: L('M46 230 Q14 262 30 300', 30, 300) };
  const right = { down: L('M354 230 Q386 262 370 300', 370, 300), up: L('M350 180 Q396 140 386 86', 386, 86), head: L('M350 170 Q400 110 338 58', 338, 58), cheek: hand(292, 262), think: hand(250, 268), point: L('M352 205 Q410 190 440 140', 440, 140) };
  if (ch === 'calc') { left.cheek = hand(58, 240); right.cheek = hand(342, 240); right.think = L('M346 200 Q398 150 352 62', 352, 62); }
  return (left[t] || left.down) + (right[t] || right.down);
};
const BODY = {
  mal: (c) => `<path d="M215 318 V372 M285 318 V372" stroke="${K}" stroke-width="9" stroke-linecap="round"/><ellipse cx="205" cy="380" rx="26" ry="13" fill="#FFB347" stroke="${K}" stroke-width="7"/><ellipse cx="275" cy="380" rx="26" ry="13" fill="#FFB347" stroke="${K}" stroke-width="7"/>
<path d="M130 40 H270 Q360 40 360 130 V230 Q360 320 270 320 H168 L96 378 L116 319 Q40 312 40 230 V130 Q40 40 130 40 Z" fill="${c}" stroke="${K}" stroke-width="10" stroke-linejoin="round"/>`,
  calc: (c) => `<path d="M165 318 V372 M235 318 V372" stroke="${K}" stroke-width="9" stroke-linecap="round"/><ellipse cx="155" cy="380" rx="26" ry="13" fill="#6BBF9B" stroke="${K}" stroke-width="7"/><ellipse cx="245" cy="380" rx="26" ry="13" fill="#6BBF9B" stroke="${K}" stroke-width="7"/><rect x="56" y="30" width="288" height="292" rx="40" fill="${c}" stroke="${K}" stroke-width="10" stroke-linejoin="round"/><rect x="72" y="100" width="256" height="176" rx="22" fill="#fff" stroke="${K}" stroke-width="7"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${92 + i * 46}" y="50" width="32" height="28" rx="8" fill="${i === 4 ? '#FF9A7B' : '#fff'}" stroke="${K}" stroke-width="5"/>`).join('')}<path d="M100 299 H300" stroke="${K}" stroke-width="6" stroke-linecap="round" stroke-dasharray="26 16"/>`,
};
const body = (ch, c) => (BODY[ch] || BODY.mal)(c);
const mal = (m) => {
  const ch = m.char || d.char || 'mal';
  const c = m.color || (ch === 'calc' ? '#BFEBD9' : '#fff');
  const s = m.s || 1;
  return `<svg class="mal" style="left:${m.x}px;top:${m.y}px;width:${400 * s}px;height:${440 * s}px" viewBox="0 0 400 440" overflow="visible"><g filter="url(#wob)" ${m.flip ? 'transform="translate(400,0) scale(-1,1)"' : ''}>
${body(ch, c)}
<ellipse cx="108" cy="222" rx="24" ry="15" fill="#FF9DB5" opacity=".85"/><ellipse cx="292" cy="222" rx="24" ry="15" fill="#FF9DB5" opacity=".85"/>
${eye(m.eyes, 150)}${eye(m.eyes, 250)}${mouth(m.mouth)}
${m.glasses ? `<g fill="none" stroke="${K}" stroke-width="8"><rect x="108" y="138" width="80" height="66" rx="16"/><rect x="212" y="138" width="80" height="66" rx="16"/><path d="M188 168 H212"/></g>` : ''}
${arms(m.arms, c, ch)}</g></svg>`;
};

const PROP = {
  coin: `<circle cx="50" cy="50" r="42" fill="#FFD23F" stroke="${K}" stroke-width="7"/><circle cx="50" cy="50" r="30" fill="none" stroke="${K}" stroke-width="3" stroke-dasharray="3 6"/><text x="50" y="68" font-size="52" text-anchor="middle" font-family="G" fill="${K}">₩</text>`,
  bill: `<rect x="4" y="22" width="92" height="56" rx="6" fill="#9BE3B0" stroke="${K}" stroke-width="7"/><circle cx="50" cy="50" r="15" fill="none" stroke="${K}" stroke-width="5"/><path d="M16 34 v8 M84 58 v8" stroke="${K}" stroke-width="5" stroke-linecap="round"/>`,
  spark: `<path d="M50 6 Q54 44 94 50 Q54 56 50 94 Q46 56 6 50 Q46 44 50 6 Z" fill="#FFE66D" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>`,
  heart: `<path d="M50 88 C-10 46 14 4 50 30 C86 4 110 46 50 88 Z" fill="#FF7B9C" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`,
  sweat: `<path d="M50 10 Q14 62 50 88 Q86 62 50 10 Z" fill="#8FD3FF" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`,
  q: `<text x="50" y="86" font-size="110" text-anchor="middle" font-family="G" fill="#E0312B">?</text>`,
  ex: `<text x="50" y="86" font-size="110" text-anchor="middle" font-family="G" fill="#E0312B">!</text>`,
  ring: `<circle cx="50" cy="62" r="28" fill="none" stroke="#E8B923" stroke-width="12"/><circle cx="50" cy="62" r="34" fill="none" stroke="${K}" stroke-width="4"/><circle cx="50" cy="62" r="22" fill="none" stroke="${K}" stroke-width="4"/><path d="M50 6 L68 24 L50 40 L32 24 Z" fill="#9EE6FF" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>`,
  house: `<path d="M8 50 L50 10 L92 50" fill="#FF9A7B" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><rect x="18" y="48" width="64" height="44" fill="#fff" stroke="${K}" stroke-width="7"/><rect x="42" y="62" width="18" height="30" fill="#C99A6B" stroke="${K}" stroke-width="5"/>`,
  doc: `<path d="M18 6 H66 L84 24 V94 H18 Z" fill="#fff" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="M30 38 H70 M30 54 H70 M30 70 H56" stroke="${K}" stroke-width="5" stroke-linecap="round"/>`,
  arrowup: `<path d="M50 92 V22 M22 48 L50 14 L78 48" fill="none" stroke="#E0312B" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
  arrowdown: `<path d="M50 8 V78 M22 52 L50 86 L78 52" fill="none" stroke="#2F6BFF" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
  bottle: `<path d="M40 24 Q50 0 60 24 Z" fill="#FFD9A8" stroke="${K}" stroke-width="6" stroke-linejoin="round"/><rect x="34" y="22" width="32" height="14" rx="4" fill="#FF9DB5" stroke="${K}" stroke-width="6"/><rect x="28" y="36" width="44" height="58" rx="12" fill="#fff" stroke="${K}" stroke-width="7"/><path d="M30 62 H70" stroke="#8FD3FF" stroke-width="26" opacity=".55"/><path d="M40 52 H52 M40 66 H52 M40 80 H52" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`,
  tooth: `<path d="M22 14 Q50 26 78 14 Q96 24 86 54 Q80 70 74 92 Q66 96 62 66 Q50 54 38 66 Q34 96 26 92 Q20 70 14 54 Q4 24 22 14 Z" fill="#fff" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="M30 30 Q36 24 44 28" fill="none" stroke="#8FD3FF" stroke-width="6" stroke-linecap="round"/>`,
  bowl: `<path d="M34 26 q-8 -10 0 -20 M50 26 q-8 -10 0 -20 M66 26 q-8 -10 0 -20" fill="none" stroke="#999" stroke-width="5" stroke-linecap="round"/><path d="M14 48 Q50 14 86 48 Z" fill="#fff" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="M8 48 H92 Q88 92 50 92 Q12 92 8 48 Z" fill="#FF9A7B" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`,
  zzz: `<text x="50" y="70" font-size="60" text-anchor="middle" font-family="G" fill="#555">z Z</text>`,
};
const prop = (p) => `<svg class="pr" style="left:${p.x}px;top:${p.y}px;width:${100 * (p.s || 1)}px;height:${100 * (p.s || 1)}px;transform:rotate(${p.rot || 0}deg)" viewBox="0 0 100 100" overflow="visible"><g filter="url(#wob)">${PROP[p.type]}</g></svg>`;

const css = `@font-face{font-family:G;src:url(data:font/ttf;base64,${font})}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;background:#fff;font-family:G;color:${K};position:relative;overflow:hidden}
.pg{position:absolute;inset:34px 34px 70px 34px}
.pg .bgc{position:absolute;inset:0}
.pg svg.bd{position:absolute;inset:-6px;width:calc(100% + 12px);height:calc(100% + 12px)}
.nb{position:absolute;left:50%;transform:translateX(-50%);min-width:60%;max-width:88%;padding:20px 40px;font-size:58px;line-height:1.22;text-align:center;white-space:nowrap}
.nb:before{content:'';position:absolute;inset:0;background:#fff;border:6px solid ${K};filter:url(#wob);z-index:-1}
.nb.t{top:60px}.nb.b{bottom:56px}
.nb em,.nt em,.bb em,.ls em{font-style:normal;color:#E0312B}
.nt{position:absolute;font-size:54px;line-height:1.2;white-space:nowrap;text-shadow:0 0 18px #fff,0 0 18px #fff,0 0 30px #fff}
.nt.hl span{background:linear-gradient(transparent 55%,#FFE66D 55%)}
.bb{position:absolute;isolation:isolate;font-size:46px;line-height:1.2;text-align:center;padding:34px 62px;white-space:nowrap}
.bb:before{content:'';position:absolute;inset:0;background:#fff;border:6px solid ${K};border-radius:50%/46%;filter:url(#wob);z-index:-1}
.mal,.pr{position:absolute;overflow:visible}
.ttl{position:absolute;left:70px;top:70px;font-size:150px;line-height:1.08;color:#555;-webkit-text-stroke:3px ${K};paint-order:stroke fill}
.ttl b{color:#7C6CF2;font-weight:400}
.ls{position:absolute;font-size:54px;line-height:1.5;white-space:nowrap}
.ls .h span{background:linear-gradient(transparent 50%,#CFC8FF 50%);padding:0 10px}
.ft{position:absolute;left:44px;right:44px;bottom:22px;display:flex;justify-content:space-between;font-size:28px;color:#777}`;

const defs = `<svg width="0" height="0" style="position:absolute"><filter id="wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter></svg>`;

const html = (c, i) => `<body>${defs}<div class="pg" ${c.plain ? 'style="inset:0"' : ''}><div class="bgc" style="background:${BG[c.bg] || c.bg || BG.white}"></div>
${c.plain ? '' : `<svg class="bd" viewBox="0 0 1024 1258" preserveAspectRatio="none"><rect x="6" y="6" width="1012" height="1246" fill="none" stroke="${K}" stroke-width="7" filter="url(#wob)"/></svg>`}
${c.title ? `<div class="ttl">${c.title.replace(/\[\[(.*?)\]\]/g, '<b>$1</b>')}</div>` : ''}
${c.top ? `<div class="nb t">${c.top}</div>` : ''}
${(c.props || []).filter(p => p.back).map(prop).join('')}
${c.mal ? mal(c.mal) : ''}
${(c.props || []).filter(p => !p.back).map(prop).join('')}
${(c.notes || []).map(t => `<div class="nt${t.hl ? ' hl' : ''}" style="left:${t.x}px;top:${t.y}px;font-size:${t.size || 54}px;color:${t.color || K};transform:rotate(${t.rot || 0}deg)"><span>${t.text}</span></div>`).join('')}
${(c.bubbles || []).map(t => `<div class="bb" style="left:${t.x}px;top:${t.y}px;font-size:${t.size || 46}px">${t.text}</div>`).join('')}
${c.list ? `<div class="ls" style="left:${c.list.x}px;top:${c.list.y}px"><div class="h"><span>${c.list.head}</span></div>${c.list.items.map(x => `<div>✓ ${x}</div>`).join('')}</div>` : ''}
${c.bottom ? `<div class="nb b">${c.bottom}</div>` : ''}
</div>${c.plain ? '' : `<div class="ft"><span>${c.src ? '출처: ' + c.src : ''}</span><span>${d.handle} · ${i + 1}/${n}</span></div>`}</body>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H } });
  for (let i = 0; i < n; i++) {
    await p.setContent(`<html><head><style>${css}</style></head>${html(d.pages[i], i)}</html>`);
    await p.evaluate(() => document.fonts.ready);
    const out = `${base}_${String(i + 1).padStart(2, '0')}.jpg`;
    await p.screenshot({ path: out, type: 'jpeg', quality: 92 });
    console.log(out);
  }
  await b.close();
})();
