// 계산이가 움직이며 말하는 릴스(1080x1920, 30fps)를 만듭니다. 입 모양은 목소리 크기에 맞춰 움직입니다.
// 사용법: node calcreel.js data/calcreel/파일.json [--silent] [--keep]  → 같은 폴더에 파일.mp4, 파일_scenes.jpg
// 맨 위: style(host 진행자형 | board 칠판형 | talk 문답형), handle, tag, voice{calc:{sid,speed}, mal:{sid,speed}}
// scenes[]: who(calc|mal, 문답형만), say, bg(pink|gray|blue|yellow|white), eyes, mouth, arms, head, big, bigSize, sub, src,
//   count{from,to,suf}(big 자리에 숫자가 올라감), bars[{label,val,text,hot}](칠판형 막대), prop(소품 이름)
// say 안의 {화면 글자|읽는 말}, ' / '(자막 끊는 자리)는 story.js 와 같습니다.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/Gaegu-Bold.ttf')).toString('base64');
const FPS = 30, K = '#1b1b1b';
const outBase = src.replace(/\.json$/, '');
const tmp = path.join(path.dirname(src), '.tts_' + path.basename(outBase));
const useVoice = !process.argv.includes('--silent') && fs.existsSync(path.join(__dirname, 'tts_model', 'voice.bin'));
const S = d.scenes;
if (S.some((s, i) => i && i < S.length - 1 && /[0-9]/.test((s.big || '') + (s.sub || '')) && !s.src)) throw new Error('숫자가 나오는 장면에는 src(출처)가 있어야 합니다.');

// ---- 대사 → 문장·낱말·자막 덩어리 ----
const BR = /\{([^|}]*)\|([^}]*)\}/g;
const syl = (s) => (s.match(/[가-힣]/g) || []).length + (s.match(/[0-9]/g) || []).length * 2;
for (const s of S) {
  const toks = s.say.match(/(?:\{[^}]*\}|[^\s{}])+/g) || [];
  const words = []; let k = -1;
  for (const w of toks) {
    if (w === '/') { if (k >= 0) words[k].brk = true; continue; }
    const spoken = w.replace(BR, '$2'), disp = w.replace(BR, '$1');
    words.push({ spoken, d: disp, w: Math.max(1, syl(spoken)) + (/,$/.test(w) ? 1.5 : 0), endS: /[.?!]$/.test(w) }); k++;
  }
  s.sents = []; let cur = [];
  for (const w of words) { cur.push(w); if (w.endS) { s.sents.push(cur); cur = []; } }
  if (cur.length) s.sents.push(cur);
  s.words = words;
}

// ---- 음성 ----
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const V = (who) => ({ sid: 1, speed: 1.25, ...((d.voice || {})[who] || {}) });
const lines = S.flatMap((s, i) => s.sents.map((ws, j) => ({ id: `g${i}_${j}`, who: s.who || 'calc', say: ws.map(w => w.spoken).join(' ') })));
let dur = {};
if (useVoice) {
  fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(lines.map(l => ({ id: l.id, say: l.say, ...V(l.who), raw: true }))));
  dur = JSON.parse(execFileSync('python3', ['-I', path.join(__dirname, 'tts.py'), path.join(__dirname, 'tts_model'), path.join(tmp, 'lines.json'), tmp], { stdio: ['ignore', 'pipe', 'inherit'] }).toString());
}
const LEAD = 0.06, TAIL = 0.22, SGAP = 0.02, GAP = d.gap ?? 0.28;
let t = 0.25; const lineAt = {};
S.forEach((s, i) => {
  s.t0 = t;
  s.sents.forEach((ws, j) => {
    const id = `g${i}_${j}`; const L = dur[id] !== undefined ? dur[id] : 0.5 + 0.17 * ws.reduce((a, w) => a + w.w, 0);
    lineAt[id] = t; const voiced = Math.max(0.2, L - LEAD - TAIL); const tot = ws.reduce((a, w) => a + w.w, 0); let acc = 0;
    for (const w of ws) { w.t = t + LEAD + voiced * acc / tot; acc += w.w; }
    t += L + SGAP;
  });
  s.sEnd = t; t += GAP; s.t1 = t;
  // 자막 덩어리: ' / ' 또는 문장 끝에서 끊음
  s.chunks = []; let c = [];
  for (const w of s.words) { c.push(w); if (w.brk || w.endS) { s.chunks.push(c); c = []; } }
  if (c.length) s.chunks.push(c);
  s.chunks = s.chunks.map((ws, k, all) => ({ t0: ws[0].t - 0.05, t1: k + 1 < all.length ? all[k + 1][0].t - 0.05 : s.t1, words: ws.map(w => ({ d: w.d, t: w.t })) }));
});
const duration = t + (d.tail ?? 1.6);
S[S.length - 1].t1 = duration + 1; S[S.length - 1].chunks.slice(-1)[0].t1 = duration + 1;
const frames = Math.round(duration * FPS);

// ---- 입 모양용 소리 크기(말하는 캐릭터별) ----
const env = { calc: new Array(frames).fill(0), mal: new Array(frames).fill(0) };
const audio = path.join(tmp, 'mix.wav');
if (useVoice) {
  for (const l of lines) {
    const b = fs.readFileSync(path.join(tmp, l.id + '.wav')); const o = b.indexOf('data') + 8; const n = (b.length - o) >> 1; const win = Math.round(44100 / FPS);
    for (let a = 0; a < n; a += win) {
      let e = 0, c = 0; for (let x = a; x < Math.min(n, a + win); x++) { const v = b.readInt16LE(o + x * 2) / 32768; e += v * v; c++; }
      const fi = Math.round(lineAt[l.id] * FPS) + Math.round(a / win); if (fi < frames) env[l.who][fi] = Math.sqrt(e / c);
    }
  }
  for (const who of ['calc', 'mal']) {
    const sorted = env[who].filter(x => x > 0).sort((a, b) => a - b); const top = sorted[Math.floor(sorted.length * 0.9)] || 1;
    env[who] = env[who].map(x => Math.min(1, x / top)).map((x, i, a) => +(((a[i - 1] ?? x) + x * 2 + (a[i + 1] ?? x)) / 4).toFixed(2));
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...lines.flatMap(l => ['-i', path.join(tmp, l.id + '.wav')]),
    '-filter_complex', lines.map((l, i) => `[${i}]adelay=${Math.round(lineAt[l.id] * 1000)}:all=1[a${i}]`).join(';') + ';' +
      lines.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${lines.length}:normalize=0,apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo`,
    '-t', duration.toFixed(2), '-ar', '44100', audio]);
} else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', duration.toFixed(2), audio]);
  for (const s of S) for (let f = Math.round(s.t0 * FPS); f < Math.round(s.sEnd * FPS) && f < frames; f++) env[s.who || 'calc'][f] = 0.5 + 0.5 * Math.sin(f * 1.3);
}

// ---- 화면 ----
const PROP = {
  coin: `<circle cx="50" cy="50" r="42" fill="#FFD23F" stroke="${K}" stroke-width="7"/><text x="50" y="68" font-size="52" text-anchor="middle" font-family="G" fill="${K}">₩</text>`,
  spark: `<path d="M50 6 Q54 44 94 50 Q54 56 50 94 Q46 56 6 50 Q46 44 50 6 Z" fill="#FFE66D" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>`,
  heart: `<path d="M50 88 C-10 46 14 4 50 30 C86 4 110 46 50 88 Z" fill="#FF7B9C" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`,
  sweat: `<path d="M50 10 Q14 62 50 88 Q86 62 50 10 Z" fill="#8FD3FF" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`,
  q: `<text x="50" y="86" font-size="110" text-anchor="middle" font-family="G" fill="#E0312B">?</text>`,
  ex: `<text x="50" y="86" font-size="110" text-anchor="middle" font-family="G" fill="#E0312B">!</text>`,
  doc: `<path d="M18 6 H66 L84 24 V94 H18 Z" fill="#fff" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="M30 38 H70 M30 54 H70 M30 70 H56" stroke="${K}" stroke-width="5" stroke-linecap="round"/>`,
  arrowup: `<path d="M50 92 V22 M22 48 L50 14 L78 48" fill="none" stroke="#E0312B" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
  arrowdown: `<path d="M50 8 V78 M22 52 L50 86 L78 52" fill="none" stroke="#2F6BFF" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const prop = (name, x, y, sz, dl) => name ? `<svg class="pr" data-d="${dl}" style="left:${x}px;top:${y}px;width:${sz}px;height:${sz}px" viewBox="0 0 100 100" overflow="visible"><g filter="url(#wob)">${PROP[name]}</g></svg>` : '';
const bigEl = (s, dl) => s.count
  ? `<span data-from="${s.count.from}" data-to="${s.count.to}" data-suf="${s.count.suf || ''}" data-cd="${dl + 0.15}">${s.big || ''}</span>` : (s.big || '');
const subAt = (s) => Math.max(0.9, (s.sEnd - s.t0) * 0.45).toFixed(2);
const barsEl = (s) => s.bars ? `<div class="bars">${s.bars.map((b, i) => `<div class="br"><div class="bl">${b.label}</div><div class="bt"><div class="bf${b.hot ? ' hot' : ''}" data-bar="${b.val}" data-bd="${0.5 + i * 0.5}"></div></div><div class="bv">${b.text}</div></div>`).join('')}</div>` : '';
const scene = (s) => {
  if (d.style === 'host') return `${s.head ? `<div class="head" data-d="0.05" data-tr="translateX(-50%)">${s.head}</div>` : ''}
${s.big ? `<div class="big" data-d="0.4" data-tr="translateX(-50%)" style="font-size:${s.bigSize || 150}px"><span>${bigEl(s, 0.4)}</span></div>` : ''}
${s.sub ? `<div class="sub" data-d="${subAt(s)}" data-tr="translateX(-50%)">${s.sub}</div>` : ''}${prop(s.prop, 850, 930, 170, 0.6)}`;
  if (d.style === 'board') return `<div class="bd-in">${s.head ? `<div class="head" data-d="0.05">${s.head}</div>` : ''}
${s.big ? `<div class="big" data-d="0.4" style="font-size:${s.bigSize || 160}px"><span>${bigEl(s, 0.4)}</span></div>` : ''}${barsEl(s)}
${s.sub ? `<div class="sub" data-d="${subAt(s)}">${s.sub}</div>` : ''}</div>${prop(s.prop, 880, 235, 130, 0.6)}`;
  return `${s.big ? `<div class="stk" data-d="0.5" data-tr="translateX(-50%) rotate(-3deg)" style="font-size:${s.bigSize || 120}px"><span>${bigEl(s, 0.5)}</span></div>` : ''}
${s.sub ? `<div class="sub" data-d="${subAt(s)}" data-tr="translateX(-50%)">${s.sub}</div>` : ''}`;
};
const css = `@font-face{font-family:G;src:url(data:font/ttf;base64,${font})}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;font-family:G;color:${K};position:relative;overflow:hidden;background:#fff}
.sc{position:absolute;inset:0;display:none}
.chip{position:absolute;left:60px;top:150px;font-size:44px;background:#fff;border:5px solid ${K};border-radius:40px;padding:8px 28px}
.bar{position:absolute;left:0;top:0;height:12px;background:#7C6CF2}
.ch,.pr{position:absolute;overflow:visible}
.wb:before{content:'';position:absolute;inset:0;background:#fff;border:7px solid ${K};filter:url(#wob);z-index:-1}
.head,.big,.sub,.stk{position:absolute;white-space:nowrap;text-align:center;isolation:isolate}
.big span,.stk span{background:linear-gradient(transparent 58%,#FFE66D 58%);padding:0 14px}
em{font-style:normal;color:#E0312B}
body.host .head{left:50%;top:300px;font-size:66px;padding:16px 44px}
body.host .head:before{content:'';position:absolute;inset:0;background:#fff;border:6px solid ${K};filter:url(#wob);z-index:-1}
body.host .big{left:50%;top:450px;line-height:1.1}
body.host .sub{left:50%;top:680px;font-size:58px;color:#444;line-height:1.25}
.wbd{position:absolute;left:60px;top:270px;width:960px;height:740px;isolation:isolate}
.wbd:before{content:'';position:absolute;inset:0;background:#fff;border:9px solid ${K};border-radius:28px;filter:url(#wob);z-index:-1;box-shadow:14px 16px 0 rgba(0,0,0,.12)}
.bd-in{position:absolute;left:60px;top:270px;width:960px;height:740px}
body.board .head{left:0;right:0;top:56px;font-size:64px;color:#555}
body.board .big{left:0;right:0;top:200px;line-height:1.1}
body.board .sub{left:0;right:0;bottom:60px;font-size:54px;color:#444;line-height:1.25}
.bars{position:absolute;left:70px;right:70px;top:230px}
.br{display:flex;align-items:center;gap:18px;margin-bottom:34px;font-size:50px}
.bl{width:170px;text-align:right;color:#555}.bt{flex:1;height:78px}.bv{width:250px;font-size:58px}
.bf{height:100%;width:0;background:#C9CED8;border:6px solid ${K};border-radius:14px}.bf.hot{background:#FF9A7B}
.bubble{position:absolute;left:70px;top:520px;width:940px;min-height:330px;display:flex;align-items:center;justify-content:center;isolation:isolate;transform-origin:50% 100%}
.bubble:before{content:'';position:absolute;inset:0;background:#fff;border:8px solid ${K};border-radius:70px;filter:url(#wob);z-index:-1}
.bubble:after{content:'';position:absolute;bottom:-58px;width:70px;height:70px;background:#fff;border-right:8px solid ${K};border-bottom:8px solid ${K};transform:skewX(20deg) rotate(45deg);z-index:-1}
.bubble.mal:after{left:170px}.bubble.calc:after{right:170px;transform:skewX(-20deg) rotate(45deg)}
.bubble .tx{font-size:78px;line-height:1.25;text-align:center;padding:40px 50px;word-break:keep-all}
.bubble .tx span{color:#bbb}.bubble .tx span.on{color:${K}}
body.talk .stk{left:50%;top:290px;line-height:1.1}
body.talk .sub{left:50%;top:440px;font-size:50px;color:#555}
#cap{position:absolute;left:50%;top:1500px;transform:translateX(-50%);max-width:980px;font-size:66px;line-height:1.2;text-align:center;white-space:nowrap;background:${K};color:#888;border-radius:22px;padding:14px 34px}
#cap span.on{color:#fff}
#src{position:absolute;left:0;right:0;top:1640px;text-align:center;font-size:30px;color:#777}
#fade{position:absolute;inset:0;background:#fff;opacity:0}`;
const DATA = { style: d.style, fps: FPS, frames, dur: duration, env, scenes: S.map(s => ({ t0: s.t0, t1: s.t1, sEnd: s.sEnd, who: s.who, bg: s.bg, eyes: s.eyes, mouth: s.mouth, arms: s.arms, src: s.src, chunks: s.chunks })) };
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body class="${d.style}">
<svg width="0" height="0" style="position:absolute"><filter id="wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter></svg>
${d.style === 'board' ? '<div class="wbd"></div>' : ''}
${S.map(s => `<div class="sc">${scene(s)}</div>`).join('\n')}
${d.style === 'talk' ? '<div id="bubble" class="bubble"><div class="tx"></div></div><svg id="mal" class="ch" viewBox="0 0 400 440"></svg>' : ''}
<svg id="calc" class="ch" viewBox="0 0 400 440"></svg>
${d.style === 'talk' ? '' : '<div id="cap"></div>'}<div id="src"></div>
<div class="chip">${d.tag || '💬 요즘 말말말'}</div><div id="prog" class="bar"></div><div id="fade"></div>
<script>window.DATA=${JSON.stringify(DATA)};</script><script>${fs.readFileSync(path.join(__dirname, 'calcreel_page.js'), 'utf8')}</script></body></html>`;

(async () => {
  const fdir = path.join(path.dirname(src), '.frames_' + path.basename(outBase));
  fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => { console.error('page error:', e.message); process.exit(1); });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  for (let i = 0; i < frames; i++) {
    await p.evaluate((tt) => window.draw(tt), i / FPS);
    await p.screenshot({ path: path.join(fdir, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 });
  }
  await b.close();
  const out = outBase + '.mp4';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fdir, '%05d.jpg'), '-i', audio,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', out]);
  const picks = S.map(s => path.join(fdir, String(Math.max(0, Math.min(frames - 1, Math.round((Math.min(s.sEnd, duration) - 0.15) * FPS)))).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap(x => ['-i', x]),
    '-filter_complex', picks.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${picks.length}`, outBase + '_scenes.jpg']);
  if (!process.argv.includes('--keep')) fs.rmSync(fdir, { recursive: true, force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done', out, duration.toFixed(1) + 's', useVoice ? '(음성)' : '(무음)');
})();
