// 투자 뉴스 릴스 생성(다른 계정용, story.js 와 다른 디자인): 대본 JSON -> MP4 (1080x1920, 30fps).
// 밝은 종이 바탕 + 남색 자막 띠 + 세로 막대. bars 의 dir(up/down)로 빨강·파랑을 정합니다. 컷 종류: hook(제목), photo(사진), bars(막대 비교), comments(댓글 카드), points(요점 카드), end(정리).
// 사용법: node invest.js data/invest/파일.json [--youtube] [--silent]
// 대사(say) 안의 {화면 글자|읽는 말} 은 자막에는 앞쪽을, 음성에는 뒤쪽을 씁니다. 예: {12분|십이 분}
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');
const FPS = 30;
const base = path.basename(src, '.json');
const YT = process.argv.includes('--youtube');
const outBase = YT ? path.join(__dirname, 'data', 'youtube', base) : src.replace(/\.json$/, '');
if (YT) fs.mkdirSync(path.dirname(outBase), { recursive: true });
const segs = d.segs;
if (segs.some(s => !['hook', 'end'].includes(s.type) && !s.src)) throw new Error('hook·end 말고는 모든 컷에 src(출처)가 있어야 합니다.');
const tmp = path.join(path.dirname(src), '.tts_' + base);
const useVoice = !process.argv.includes('--silent') && fs.existsSync(path.join(__dirname, 'tts_model', 'voice.bin'));
// 채널 로고(원형으로 잘라 마지막 화면에 표시). 대본에 logo 를 적으면 그 파일을 씁니다.
const LOGO = d.logo || '';
const img = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');

// ---- 대사를 낱말로 나누기 ----
const BR = /\{([^|}]*)\|([^}]*)\}/g;
const syl = (s) => (s.match(/[가-힣]/g) || []).length + (s.match(/[0-9]/g) || []).length * 2;
for (const s of segs) {
  let say = s.say; if (YT) say = say.replace('팔로우', '구독');
  // 대사 안의 ' / ' 는 자막을 끊을 자리(뜻 단위)입니다. 읽는 말에는 들어가지 않습니다.
  const toks = say.match(/(?:\{[^}]*\}|[^\s{}])+/g) || [];
  const words = toks.filter(w => w !== '/').map(w => {
    const spoken = w.replace(BR, '$2'), disp = w.replace(BR, '$1');
    return { spoken, disp: disp.replace(/[,.]+$/, ''), w: Math.max(1, syl(spoken)) + (/,$/.test(w) ? 1.5 : 0), endS: /[.?!]['"’”]?$/.test(w), comma: /,$/.test(w) };
  });
  { let k = -1; for (const w of toks) { if (w === '/') { if (k >= 0) words[k].brk = true; } else k++; } }
  s.manual = words.some(w => w.brk);
  s.sents = []; let cur = [];
  for (const w of words) { cur.push(w); if (w.endS) { s.sents.push(cur); cur = []; } }
  if (cur.length) s.sents.push(cur);
  s.words = words;
}

// ---- 음성: 문장마다 따로 만들어 낱말 시각이 덜 어긋나게 ----
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const lines = segs.flatMap((s, i) => s.sents.map((ws, j) => ({ id: `g${i}_${j}`, say: ws.map(w => w.spoken).join(' ') })));
let dur = {};
if (useVoice) {
  fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(lines.map(l => ({ ...l, sid: d.voice_sid ?? 1, speed: d.voice_speed || 1.25, raw: true }))));
  dur = JSON.parse(execFileSync('python3', ['-I', path.join(__dirname, 'tts.py'), path.join(__dirname, 'tts_model'),
    path.join(tmp, 'lines.json'), tmp], { stdio: ['ignore', 'pipe', 'inherit'] }).toString());
}
const LEAD = 0.06, TAIL = 0.22;            // tts.py 가 앞뒤에 남기는 여백
const SGAP = 0.02, GAP = 0.3;             // 문장 사이, 컷 사이
let t = 0.2; const lineAt = {};
segs.forEach((s, i) => {
  s.t0 = t;
  s.sents.forEach((ws, j) => {
    const id = `g${i}_${j}`; const L = dur[id] !== undefined ? dur[id] : 0.5 + 0.17 * ws.reduce((a, w) => a + w.w, 0);
    lineAt[id] = t; const voiced = Math.max(0.2, L - LEAD - TAIL); const tot = ws.reduce((a, w) => a + w.w, 0); let acc = 0;
    for (const w of ws) { w.t = t + LEAD + voiced * acc / tot; acc += w.w; }
    t += L + SGAP;
  });
  s.sEnd = t; t += GAP; s.t1 = t;
});
const TAILS = d.tail ?? 2.8;               // 말이 끝난 뒤 정리 화면이 머무는 시간(여운)
const duration = t + TAILS;
segs[segs.length - 1].t1 = duration + 1;

const audio = path.join(tmp, 'mix.wav');
if (useVoice) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...lines.flatMap(l => ['-i', path.join(tmp, l.id + '.wav')]),
    '-filter_complex', lines.map((l, i) => `[${i}]adelay=${Math.round(lineAt[l.id] * 1000)}:all=1[a${i}]`).join(';') + ';' +
      lines.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${lines.length}:normalize=0,apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo`,
    '-t', duration.toFixed(2), '-ar', '44100', audio]);
} else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', duration.toFixed(2), audio]);
}

// ---- 자막: 낱말을 두 줄 안쪽 묶음으로 ----
const MAXC = d.caption_chars || 15;
for (const s of segs) {
  s.chunks = []; let c = [], n = 0;
  const flush = () => { if (c.length) { s.chunks.push(c); c = []; n = 0; } };
  s.words.forEach((w, k) => {
    const L = [...w.disp].length;
    if (c.length && n + 1 + L > (s.manual ? 24 : MAXC)) flush();
    c.push(w); n += (n ? 1 : 0) + L;
    if (w.endS || (s.manual ? w.brk : w.comma && n >= 9)) flush();
  });
  flush();
}
const when = (s, key, fallback) => { const w = key && s.words.find(x => x.disp.includes(key)); return w ? w.t : fallback; };

// 색 묶음(theme). 대본의 theme 으로 고르고, colors 로 낱개 색을 덮어쓸 수 있습니다.
const THEMES = {
  green:  { paper: '#F5F7F1', ink: '#10231C', brand: '#0E7A4F', hl: '#C9F27A', capBg: '#10231C', capOn: '#C9F27A', endBg: '#0E7A4F', endHi: '#E6FF9E' },
  blue:   { paper: '#F2F5FB', ink: '#0B1B3A', brand: '#2456E6', hl: '#BFD4FF', capBg: '#2456E6', capOn: '#FFE45C', endBg: '#0B1B3A', endHi: '#8FB4FF' },
  orange: { paper: '#FFF8EC', ink: '#2B1D12', brand: '#F26B1D', hl: '#FFD9A8', capBg: '#2B1D12', capOn: '#FFB55C', endBg: '#2B1D12', endHi: '#FFB55C' },
};
const T = { ...THEMES[d.theme || 'green'], ...(d.colors || {}) };
const INK = T.ink, PAPER = T.paper, UP = '#D92D20', DOWN = '#1E5AD6';
const DATE = d.date || (base.match(/^\d{4}-\d{2}-\d{2}/) || [''])[0].replace(/-/g, '.');
const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
:root{--a:${T.brand};--ink:${INK};--hl:${T.hl};--cb:${T.capBg};--co:${T.capOn};--eb:${T.endBg};--eh:${T.endHi};--up:${UP};--dn:${DOWN}}
body{width:1080px;height:1920px;font-family:P,'Noto Color Emoji',sans-serif;color:var(--ink);overflow:hidden;position:relative;word-break:keep-all;background:${PAPER}}
@keyframes cut{from{opacity:0}to{opacity:1}}
@keyframes gone{to{opacity:0;visibility:hidden}}
@keyframes wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes drop{from{opacity:0;transform:translateY(-40px)}to{opacity:1;transform:none}}
@keyframes inl{from{opacity:0;transform:translateX(70px)}to{opacity:1;transform:none}}
@keyframes up{from{transform:scaleY(0)}to{transform:none}}
@keyframes line{from{width:0}to{width:100%}}
@keyframes zoom{from{transform:scale(1.02)}to{transform:scale(1.12)}}
@keyframes won{from{color:#ffffff66}to{color:var(--co)}}
@keyframes wpast{to{color:#fff}}
.sg{position:absolute;inset:0;opacity:0}
.hd{position:absolute;left:56px;right:56px;top:150px;z-index:9}
.hd .r1{display:flex;justify-content:space-between;align-items:flex-end}
.hd .br{font-size:44px;font-weight:900;letter-spacing:-1px;display:flex;align-items:center;gap:16px}
.hd .br i{width:26px;height:26px;background:var(--a);display:block}
.hd .dt{font-size:30px;font-weight:700;color:color-mix(in srgb,var(--ink) 60%,transparent)}
.hd .rl{height:6px;background:color-mix(in srgb,var(--ink) 15%,transparent);margin-top:18px;position:relative}
.hd .rl b{position:absolute;left:0;top:0;height:100%;background:var(--ink);width:0}
.hd .r2{display:flex;justify-content:space-between;margin-top:14px;font-size:32px;font-weight:700;color:color-mix(in srgb,var(--ink) 70%,transparent)}
.ti{position:absolute;left:56px;right:56px;top:330px;font-size:${d.title_size || 124}px;font-weight:900;line-height:1.16;letter-spacing:-4px}
.ti b{color:var(--a)}
.hp{position:absolute;left:56px;top:680px;width:968px;height:440px;overflow:hidden;border-left:16px solid var(--a)}
.hp img,.ph img{width:100%;height:100%;object-fit:cover;display:block}
.heat{position:absolute;left:56px;top:1140px;font-size:32px;font-weight:800;color:color-mix(in srgb,var(--ink) 70%,transparent)}
.ph{position:absolute;left:0;top:330px;width:1080px;height:640px;overflow:hidden}
.ph .pc{position:absolute;right:20px;bottom:16px;background:#fffc;color:var(--ink);font-size:26px;font-weight:700;padding:4px 14px}
.lb{position:absolute;left:56px;right:56px;top:1010px;font-size:62px;font-weight:900;line-height:1.25;letter-spacing:-2px}
.lb span{box-shadow:inset 0 -22px 0 var(--hl)}
.card{position:absolute;left:56px;top:330px;width:968px;height:840px;background:#fff;border-top:12px solid var(--ink);padding:44px 48px;display:flex;flex-direction:column;box-shadow:0 10px 30px color-mix(in srgb,var(--ink) 12%,transparent)}
.card .pt{font-size:46px;font-weight:900;line-height:1.25;letter-spacing:-1px}
.cols{flex:1;display:flex;align-items:flex-end;justify-content:space-around;gap:30px;border-bottom:4px solid var(--ink);margin-top:20px}
.col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;flex:1}
.col .bv{font-size:72px;font-weight:900;letter-spacing:-3px;white-space:nowrap;margin-bottom:14px}
.col .bf{width:230px;background:var(--ink);transform-origin:bottom}
.col.up .bf{background:var(--up)}.col.up .bv{color:var(--up)}
.col.down .bf{background:var(--dn)}.col.down .bv{color:var(--dn)}
.cols.n3 .bv{font-size:58px;letter-spacing:-2px}.cols.n3 .bf{width:190px}
.names{display:flex;justify-content:space-around;gap:30px;margin-top:16px}
.names div{flex:1;text-align:center;font-size:36px;font-weight:800;line-height:1.25;color:color-mix(in srgb,var(--ink) 80%,transparent)}
.rows{flex:1;display:flex;flex-direction:column;justify-content:space-around;margin-top:10px}
.row{display:flex;align-items:center;gap:36px;border-top:2px solid color-mix(in srgb,var(--ink) 15%,transparent);padding-top:18px}
.row .no{font-size:120px;font-weight:900;color:var(--a);line-height:1;width:90px;text-align:center;letter-spacing:-4px}
.row small{display:block;font-size:32px;font-weight:700;color:color-mix(in srgb,var(--ink) 60%,transparent);margin-bottom:4px}
.row .tx{font-size:54px;font-weight:900;line-height:1.25;letter-spacing:-1.5px}
.endc{position:absolute;left:56px;top:330px;width:968px;height:840px;background:var(--eb);color:#fff;padding:70px 60px;display:flex;flex-direction:column;justify-content:center;gap:50px}
.endc .k{font-size:34px;font-weight:800;color:var(--eh)}
.endc .ln{font-size:${d.end_size || 84}px;font-weight:900;line-height:1.25;letter-spacing:-3px}
.endc .ln b{color:var(--eh)}
.endc .ask{font-size:46px;font-weight:800;border:3px solid #fff;padding:18px 30px;align-self:flex-start}
.endc .lg{display:flex;align-items:center;gap:24px;font-size:40px;font-weight:800;color:#ffffffcc}
.endc .lg img{width:120px;height:120px;border-radius:50%;object-fit:cover}
.capbg{position:absolute;left:56px;right:56px;top:1225px;height:250px;background:var(--cb);z-index:1}
.cap{position:absolute;left:56px;right:56px;top:1225px;height:250px;z-index:2;display:flex;align-items:center;justify-content:center;text-align:center;font-size:${d.caption_size || 68}px;font-weight:800;line-height:1.3;letter-spacing:-1.5px;opacity:0;padding:0 30px}
.cap>div{text-wrap:balance}
.cap span{display:inline-block;color:#ffffff66;margin:0 9px}
.src{position:absolute;left:56px;right:56px;top:1492px;font-size:28px;font-weight:700;color:color-mix(in srgb,var(--ink) 60%,transparent);line-height:1.35}
.fade{position:absolute;inset:0;background:${PAPER};opacity:0;z-index:20}
`;
const show = (s) => `animation:cut .01s ${s.t0}s both, gone .01s ${s.t1}s forwards`;
const caps = (s) => s.chunks.map((c, k) => {
  const a = k ? c[0].t - 0.04 : s.t0; const b = k < s.chunks.length - 1 ? s.chunks[k + 1][0].t - 0.04 : Math.min(s.t1, s.sEnd + 0.6);
  return `<div class="cap" style="animation:cut .01s ${a}s both, gone .01s ${b}s forwards"><div>${c.map((w) => {
    const all = s.words; const i = all.indexOf(w); const next = i < all.length - 1 ? all[i + 1].t : s.t1;
    return `<span style="animation:won .12s ${w.t}s both, wpast .1s ${Math.max(next, w.t + 0.18)}s forwards">${w.disp}</span>`; }).join('')}</div></div>`; }).join('');
const body = (s, i) => {
  const L = s.t1 - s.t0;
  if (s.type === 'hook') return `<div class="ti" style="animation:drop .35s ${s.t0}s both"><div>${s.title}</div></div>
    <div class="hp" style="animation:wipe .45s ${s.t0 + 0.15}s both"><img src="${img(s.photo)}" style="animation:zoom ${L}s ${s.t0}s linear both"></div>${s.heat ? `<div class="heat" style="animation:cut .3s ${s.t0 + 0.5}s both">■ ${s.heat}</div>` : ''}`;
  if (s.type === 'photo') return `<div class="ph" style="animation:wipe .4s ${s.t0}s both"><img src="${img(s.photo)}" style="animation:zoom ${L}s ${s.t0}s linear both">${s.cap ? `<div class="pc">${s.cap}</div>` : ''}</div>
    <div class="lb" style="animation:inl .3s ${s.t0 + 0.25}s both"><span>${s.label}</span></div>`;
  if (s.type === 'bars') { const mx = Math.max(...s.bars.map(b => b.value));
    const at = s.bars.map((b, k) => when(s, b.on, s.t0 + 0.4 + k * L / (s.bars.length + 1)));
    return `<div class="card" style="animation:wipe .4s ${s.t0}s both"><div class="pt">${s.label}</div><div class="cols n${s.bars.length}">${s.bars.map((b, k) =>
      `<div class="col ${b.dir || ''}" style="animation:cut .2s ${at[k] - 0.25}s both"><div class="bv">${b.text}</div><div class="bf" style="height:${Math.max(14, Math.round(400 * b.value / mx))}px;animation:up .6s ${at[k] - 0.15}s cubic-bezier(.2,.8,.2,1) both"></div></div>`).join('')}</div>
      <div class="names">${s.bars.map(b => `<div>${b.name}</div>`).join('')}</div></div>`; }
  if (s.type === 'points' || s.type === 'comments') return `<div class="card" style="animation:wipe .4s ${s.t0}s both"><div class="pt">${s.label}</div><div class="rows">${s.items.map((c, k) => {
      const a = when(s, c.on, s.t0 + 0.4 + k * L / (s.items.length + 1));
      return `<div class="row" style="animation:inl .3s ${a - 0.15}s both"><div class="no">${s.type === 'comments' ? '“' : k + 1}</div><div>${c.tag ? `<small>${c.tag}</small>` : ''}<div class="tx">${c.text}</div></div></div>`; }).join('')}</div></div>`;
  return `<div class="endc" style="animation:wipe .45s ${s.t0}s both"><div class="k">오늘의 정리</div><div class="ln">${s.line}</div>
    ${s.ask ? `<div class="ask" style="animation:inl .35s ${when(s, s.ask_on, s.t0 + L * 0.6)}s both">${s.ask}</div>` : ''}
    <div class="lg" style="animation:cut .3s ${Math.min(s.t0 + L * 0.75, s.sEnd)}s both">${LOGO ? `<img src="${img(LOGO)}">` : ''}<div>${YT ? (d.channel || '') + ' 구독' : (d.handle ? d.handle + ' 팔로우' : '')}</div></div></div>`;
};
const srcLine = (s) => s.type === 'end' ? [...new Set(segs.filter(x => x.src).flatMap(x => x.src.split(' · ')))].join(' · ') : s.src;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
${segs.map((s, i) => `<div class="sg ${s.type}" style="${show(s)}">${body(s, i)}${srcLine(s) ? `<div class="src">출처: ${srcLine(s)}</div>` : ''}</div>`).join('\n')}
${segs.map(s => caps(s)).join('\n')}
<div class="hd"><div class="r1"><div class="br"><i></i>${d.channel || ''}</div><div class="dt">${DATE}</div></div>
<div class="rl"><b style="animation:line ${duration.toFixed(2)}s 0s linear both"></b></div>
<div class="r2"><div>${d.topic}</div><div>${d.note_top || '투자 권유 아님'}</div></div></div>
<div class="capbg"></div>
<div class="fade" style="animation:cut .8s ${duration - 0.8}s ease-in both"></div>
</body></html>`;

(async () => {
  const frames = path.join(path.dirname(src), '.frames_' + base);
  fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  const n = Math.round(duration * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((ms) => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }), (i / FPS) * 1000);
    await p.screenshot({ path: path.join(frames, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  await b.close();
  const out = outBase + '.mp4';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%05d.jpg'), '-i', audio,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', out]);
  const picks = segs.map(s => path.join(frames, String(Math.max(0, Math.min(n - 1, Math.round((Math.min(s.t1, duration) - 0.5) * FPS)))).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap(x => ['-i', x]),
    '-filter_complex', picks.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${picks.length}`,
    outBase + '_scenes.jpg']);
  if (!process.argv.includes('--keep')) fs.rmSync(frames, { recursive: true, force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done', out, duration.toFixed(1) + 's', useVoice ? '(음성)' : '(무음)');
  console.log(segs.map((s, i) => `${i}:${s.t0.toFixed(1)}`).join(' '));
})();
