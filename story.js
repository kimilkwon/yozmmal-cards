// 커뮤니티 핫이슈 릴스 생성: 대본 JSON -> MP4 (1080x1920, 30fps).
// 어두운 화면 + 사진 + 말에 맞춰 낱말이 켜지는 자막. 컷 종류: hook(제목), photo(사진), bars(막대 비교), comments(댓글 카드), points(요점 카드), end(정리).
// 사용법: node story.js data/story/파일.json [--youtube] [--silent]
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
const LOGO = d.logo !== undefined ? d.logo : (fs.existsSync(path.join(__dirname, 'profile/logo.jpg')) ? 'profile/logo.jpg' : '');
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

const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
:root{--a:${d.accent || '#FFD23F'};--b:${d.accent2 || '#FF6B6B'}}
body{width:1080px;height:1920px;font-family:P,'Noto Color Emoji',sans-serif;color:#fff;overflow:hidden;position:relative;word-break:keep-all;background:#0D0E12}
@keyframes cut{from{opacity:0}to{opacity:1}}
@keyframes gone{to{opacity:0;visibility:hidden}}
@keyframes rise{from{opacity:0;transform:translateY(60px) scale(.96)}to{opacity:1;transform:none}}
@keyframes pop{0%{opacity:0;transform:scale(.7)}60%{opacity:1;transform:scale(1.06)}100%{opacity:1;transform:none}}
@keyframes slide{from{opacity:0;transform:translateX(-90px)}to{opacity:1;transform:none}}
@keyframes kb0{from{transform:scale(1.03)}to{transform:scale(1.16)}}
@keyframes kb1{from{transform:scale(1.16) translateX(-2%)}to{transform:scale(1.04) translateX(2%)}}
@keyframes fill{from{width:0}to{width:100%}}
@keyframes grow{from{width:0}}
@keyframes beat{0%,100%{transform:none}50%{transform:scale(1.06)}}
.fade{position:absolute;inset:0;background:#000;opacity:0;z-index:20}
@keyframes won{from{color:#ffffff59;transform:none}60%{color:var(--a);transform:scale(1.07)}to{color:var(--a);transform:scale(1.02)}}
@keyframes wpast{to{color:#fff;transform:none}}
.sg{position:absolute;inset:0;opacity:0}
.bg{position:absolute;inset:-80px;background-size:cover;background-position:center;filter:blur(46px) brightness(.3) saturate(1.2)}
.bgp{position:absolute;inset:0;background:radial-gradient(circle at 30% 20%,#2A2E45 0,#0D0E12 60%)}
.segs{position:absolute;left:48px;right:48px;top:168px;display:flex;gap:8px;z-index:9}
.segs i{flex:1;height:8px;border-radius:8px;background:#ffffff40;overflow:hidden}
.segs i b{display:block;height:100%;width:0;background:#fff}
.chips{position:absolute;left:48px;right:48px;top:206px;display:flex;justify-content:space-between;align-items:center;z-index:9}
.chip{background:var(--a);color:#111;font-size:38px;font-weight:900;border-radius:999px;padding:10px 28px}
.tp{font-size:38px;font-weight:800;color:#fffc}
.frame{position:absolute;left:48px;top:330px;width:984px;height:720px;border-radius:40px;overflow:hidden;box-shadow:0 30px 80px #000a;background:#1B1D26}
.frame img{width:100%;height:100%;object-fit:cover;display:block}
.frame .pc{position:absolute;right:22px;top:20px;background:#000a;color:#fffd;font-size:28px;font-weight:700;border-radius:999px;padding:6px 18px}
.kick{position:absolute;left:48px;top:990px;max-width:960px;background:var(--a);color:#111;font-size:54px;font-weight:900;line-height:1.25;border-radius:22px;padding:14px 30px;box-shadow:0 12px 30px #0008;transform-origin:left center}
.hook .frame img{filter:brightness(.5)}
.frame .bb{position:absolute;left:30px;top:30px;max-width:600px;background:#fff;color:#111;border:6px solid #111;border-radius:44px 44px 44px 10px;padding:18px 34px;font-size:52px;font-weight:900;line-height:1.25;letter-spacing:-1px;box-shadow:0 10px 0 #0003}
.hook .ti{position:absolute;left:48px;top:330px;width:984px;height:720px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:${d.title_size || 128}px;font-weight:900;line-height:1.18;letter-spacing:-4px;text-shadow:0 8px 30px #000c}
.hook .ti b{color:var(--a)}
.heat{position:absolute;left:48px;top:1080px;width:984px;text-align:center;font-size:36px;font-weight:800;color:#fffc}
.heat span{display:inline-block;background:#ffffff1f;border:2px solid #ffffff40;border-radius:999px;padding:10px 28px}
.panel{position:absolute;left:48px;top:330px;width:984px;height:760px;border-radius:40px;background:#ffffff14;border:2px solid #ffffff2e;padding:50px 54px;display:flex;flex-direction:column;justify-content:center;gap:34px}
.panel .pt{font-size:50px;font-weight:900;color:var(--a);line-height:1.25}
.bar .bn{font-size:44px;font-weight:800;color:#fffd;margin-bottom:12px}
.bar .bw{display:flex;align-items:center;gap:24px}
.bar .bf{height:110px;border-radius:20px;background:var(--a)}
.bar .bv{font-size:104px;font-weight:900;letter-spacing:-3px;white-space:nowrap}
.bar.lo .bf{background:var(--b)}
.cm{background:#fff;color:#111;border-radius:14px 40px 40px 40px;padding:28px 36px;font-size:52px;font-weight:800;line-height:1.32;box-shadow:0 14px 34px #0007}
.cm.pn{border-radius:28px;font-size:48px;padding:22px 34px}
.cm.pn small{color:#C2410C}
.cm small{display:block;font-size:30px;font-weight:800;color:#777;margin-bottom:8px}
.cap{position:absolute;left:60px;right:60px;top:1150px;height:300px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:${d.caption_size || 84}px;font-weight:900;line-height:1.28;letter-spacing:-2px;opacity:0;text-shadow:0 6px 24px #000c}
.cap>div{text-wrap:balance}
.cap span{display:inline-block;color:#ffffff59;margin:0 11px}
.src{position:absolute;left:48px;right:48px;top:1470px;text-align:center;font-size:30px;font-weight:700;color:#ffffff8c}
.end .panel{align-items:center;text-align:center;gap:40px}
.end .ln{font-size:${d.end_size || 76}px;font-weight:900;line-height:1.3;letter-spacing:-2px}
.end .ln b{color:var(--a)}
.end .ask{background:var(--a);color:#111;font-size:50px;font-weight:900;border-radius:999px;padding:16px 44px}
.end .lg{display:flex;align-items:center;gap:28px}
.end .lg img{width:200px;height:200px;border-radius:50%;object-fit:cover;border:4px solid #ffffff59}
.end .fl{font-size:44px;font-weight:900;border:3px solid #fff;border-radius:999px;padding:12px 40px}
`;
const show = (s) => `animation:cut .16s ${s.t0}s both, gone .12s ${s.t1}s forwards`;
const caps = (s) => s.chunks.map((c, k) => {
  const a = k ? c[0].t - 0.04 : s.t0; const b = k < s.chunks.length - 1 ? s.chunks[k + 1][0].t - 0.04 : Math.min(s.t1, s.sEnd + 0.6);
  return `<div class="cap" style="animation:cut .08s ${a}s both, gone .01s ${b}s forwards"><div>${c.map((w) => {
    const all = s.words; const i = all.indexOf(w); const next = i < all.length - 1 ? all[i + 1].t : s.t1;
    return `<span style="animation:won .16s ${w.t}s both, wpast .1s ${Math.max(next, w.t + 0.18)}s forwards">${w.disp}</span>`; }).join('')}</div></div>`; }).join('');
const back = (s) => s.photo || s.bg ? `<div class="bg" style="background-image:url(${img(s.photo || s.bg)})"></div>` : '<div class="bgp"></div>';
const body = (s, i) => {
  const L = s.t1 - s.t0;
  if (s.type === 'hook') return `${back(s)}<div class="frame" style="animation:rise .4s ${s.t0}s both"><img src="${img(s.photo)}" style="animation:kb0 ${L}s ${s.t0}s linear both"></div>
    <div class="ti" style="animation:pop .4s ${s.t0 + 0.1}s both"><div>${s.title}</div></div>${s.heat ? `<div class="heat" style="animation:rise .35s ${s.t0 + 0.5}s both"><span>${s.heat}</span></div>` : ''}`;
  if (s.type === 'photo') return `${back(s)}<div class="frame" style="animation:rise .35s ${s.t0}s both"><img src="${img(s.photo)}" style="animation:kb${i % 2} ${L}s ${s.t0}s linear both">${s.cap ? `<div class="pc">${s.cap}</div>` : ''}${s.bubble ? `<div class="bb" style="animation:pop .35s ${s.t0 + 0.5}s both">${s.bubble}</div>` : ''}</div>
    <div class="kick" style="animation:slide .3s ${s.t0 + 0.25}s both">${s.label}</div>`;
  if (s.type === 'bars') { const mx = Math.max(...s.bars.map(b => b.value));
    return `${back(s)}<div class="panel" style="animation:rise .35s ${s.t0}s both"><div class="pt">${s.label}</div>${s.bars.map((b, k) => { const a = when(s, b.on, s.t0 + 0.4 + k * L / (s.bars.length + 1));
      return `<div class="bar${k ? ' lo' : ''}" style="animation:rise .3s ${a - 0.25}s both"><div class="bn">${b.name}</div><div class="bw"><div class="bf" style="width:${Math.round(560 * b.value / mx)}px;animation:grow .7s ${a - 0.1}s cubic-bezier(.2,.8,.2,1) both"></div><div class="bv">${b.text}</div></div></div>`; }).join('')}</div>`; }
  if (s.type === 'comments') return `${back(s)}<div class="panel" style="animation:rise .35s ${s.t0}s both"><div class="pt">${s.label}</div>${s.items.map((c, k) => {
      const a = when(s, c.on, s.t0 + 0.4 + k * L / (s.items.length + 1));
      return `<div class="cm" style="animation:slide .32s ${a - 0.15}s both"><small>💬 익명 댓글</small>${c.text}</div>`; }).join('')}</div>`;
  if (s.type === 'points') return `${back(s)}<div class="panel" style="animation:rise .35s ${s.t0}s both"><div class="pt">${s.label}</div>${s.items.map((c, k) => {
      const a = when(s, c.on, s.t0 + 0.4 + k * L / (s.items.length + 1));
      return `<div class="cm pn" style="animation:slide .32s ${a - 0.15}s both"><small>${c.tag || ''}</small>${c.text}</div>`; }).join('')}</div>`;
  return `${back(s)}<div class="panel" style="animation:rise .35s ${s.t0}s both"><div class="ln" style="animation:pop .4s ${s.t0 + 0.15}s both">${s.line}</div>
    ${s.ask ? `<div class="ask" style="animation:pop .35s ${when(s, s.ask_on, s.t0 + L * 0.6)}s both, beat .9s ${s.sEnd + 0.3}s 2 ease-in-out">${s.ask}</div>` : ''}
    <div class="lg" style="animation:rise .3s ${Math.min(s.t0 + L * 0.75, s.sEnd)}s both">${LOGO ? `<img src="${img(LOGO)}">` : ''}<div class="fl">${YT ? (d.channel || '') + ' 구독' : d.handle + ' 팔로우'}</div></div></div>`;
};
const srcLine = (s) => s.type === 'end' ? [...new Set(segs.filter(x => x.src).flatMap(x => x.src.split(' · ')))].join(' · ') : s.src;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
${segs.map((s, i) => `<div class="sg ${s.type}" style="${show(s)}">${body(s, i)}${caps(s)}${srcLine(s) ? `<div class="src">출처: ${srcLine(s)}</div>` : ''}</div>`).join('\n')}
<div class="segs">${segs.map(s => `<i><b style="animation:fill ${(Math.min(s.t1, duration) - s.t0).toFixed(2)}s ${s.t0}s linear both"></b></i>`).join('')}</div>
<div class="fade" style="animation:cut .8s ${duration - 0.8}s ease-in both"></div>
<div class="chips"><div class="chip">${d.tag || '🔥 요즘 커뮤니티'}</div><div class="tp">${d.topic}</div></div>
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
