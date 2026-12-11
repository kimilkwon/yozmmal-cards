// 빠른 컷 쇼츠 생성(단톡방 없음): 대본 JSON -> MP4 (1080x1920, 30fps). 첫 화면 질문 -> 사진+핵심 문장 2~4컷 -> 한 줄 마무리.
// 사용법: node quick.js data/quick/파일.json [--youtube] [--silent]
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
if (YT) { fs.mkdirSync(path.dirname(outBase), { recursive: true }); d.end.say = d.end.say.replace('팔로우해 주세요', '구독해 주세요'); }
if (d.scenes.some(s => !s.src)) throw new Error('모든 컷에 src(출처)가 있어야 합니다. 근거 없이는 만들지 않습니다.');
const tmp = path.join(path.dirname(src), '.tts_' + base);
const useVoice = !process.argv.includes('--silent') && fs.existsSync(path.join(__dirname, 'tts_model', 'voice.bin'));
const img = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');

// ---- 음성 (조금 빠르게) ----
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const parts = [['hook', d.hook.say], ...d.scenes.map((s, i) => ['s' + i, s.say]), ['end', d.end.say]];
let dur = {};
if (useVoice) {
  fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(parts.map(([id, say]) => ({ id, say, sid: d.voice_sid ?? 1, speed: d.voice_speed || 1.25, tempo: d.voice_tempo || 1.0, raw: !d.voice_tempo }))));
  dur = JSON.parse(execFileSync('python3', ['-I', path.join(__dirname, 'tts.py'), path.join(__dirname, 'tts_model'),
    path.join(tmp, 'lines.json'), tmp], { stdio: ['ignore', 'pipe', 'inherit'] }).toString());
}
const D = (id) => (dur[id] !== undefined ? dur[id] : 0.8 + 0.07 * [...parts.find(p => p[0] === id)[1]].length);

// ---- 타임라인: 컷 사이 간격을 짧게 ----
const GAP = 0.22;
let t = 0.15; const at = {};
for (const [id] of parts) { at[id] = t; t += D(id) + GAP; }
const duration = t + 0.7;
const until = (id) => { const i = parts.findIndex(p => p[0] === id); return i < parts.length - 1 ? at[parts[i + 1][0]] : duration + 1; };

const audio = path.join(tmp, 'mix.wav');
if (useVoice) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...parts.flatMap(p => ['-i', path.join(tmp, p[0] + '.wav')]),
    '-filter_complex', parts.map((p, i) => `[${i}]adelay=${Math.round((at[p[0]] + 0.05) * 1000)}:all=1[a${i}]`).join(';') + ';' +
      parts.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${parts.length}:normalize=0,apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo`,
    '-t', duration.toFixed(2), '-ar', '44100', audio]);
} else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', duration.toFixed(2), audio]);
}

// ---- 화면 ----
const len = (s) => Math.max(...s.split('<br>').map(x => [...x.replace(/<[^>]+>/g, '')].length));
const titleSize = len(d.hook.title) <= 3 ? 300 : len(d.hook.title) <= 4 ? 230 : len(d.hook.title) <= 5 ? 190 : 150;
const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#111;--a:${d.accent}}
body{width:1080px;height:1920px;font-family:P,'Noto Color Emoji',sans-serif;color:var(--ink);overflow:hidden;position:relative;word-break:keep-all;
  background-color:#FBF7EE;background-image:linear-gradient(#11111112 2px,transparent 2px),linear-gradient(90deg,#11111112 2px,transparent 2px);background-size:54px 54px}
@keyframes pop{0%{opacity:0;transform:translateY(50px) scale(.8)}60%{opacity:1;transform:translateY(-6px) scale(1.04)}100%{opacity:1;transform:none}}
@keyframes cut{from{opacity:0}to{opacity:1}}
@keyframes gone{to{opacity:0;visibility:hidden}}
@keyframes bar{from{width:0}to{width:100%}}
.pop{opacity:0;animation:pop .32s cubic-bezier(.2,.9,.3,1.2) both}
.sc{position:absolute;inset:0;opacity:0;display:flex;flex-direction:column;align-items:center}
.full{background-color:var(--a);background-image:inherit;background-size:54px 54px;justify-content:center;text-align:center;z-index:3}
.tag{background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 40px;font-size:60px;font-weight:900;box-shadow:9px 9px 0 var(--ink);transform:rotate(-3deg)}
.w{margin-top:70px;font-size:${titleSize}px;line-height:1.14;font-weight:900;letter-spacing:-6px;color:#fff;-webkit-text-stroke:12px var(--ink);paint-order:stroke fill;text-shadow:14px 14px 0 var(--ink)}
.prog{position:absolute;left:0;top:0;height:14px;background:var(--ink);z-index:9;animation:bar ${duration}s linear both}
.top{margin-top:120px;background:var(--ink);color:#fff;font-size:44px;font-weight:900;border-radius:999px;padding:12px 40px}
.num{position:absolute;left:60px;top:230px;z-index:2;width:110px;height:110px;border-radius:50%;background:var(--a);border:7px solid var(--ink);font-size:64px;font-weight:900;
  display:flex;align-items:center;justify-content:center;box-shadow:6px 6px 0 var(--ink)}
.pic{margin-top:60px;background:#fff;border:7px solid var(--ink);border-radius:18px;padding:18px 18px 12px;box-shadow:12px 12px 0 var(--ink)}
.pic img{display:block;width:880px;height:600px;object-fit:cover;border:4px solid var(--ink);border-radius:8px}
.pic .c{font-size:32px;font-weight:700;color:#555;margin-top:8px;text-align:center}
.big{margin-top:90px;font-size:240px;line-height:1.1}
.hd{margin:56px 50px 0;background:var(--a);border:7px solid var(--ink);border-radius:26px;padding:16px 36px;font-weight:900;line-height:1.25;text-align:center;box-shadow:9px 9px 0 var(--ink)}
.sb{margin:34px 60px 0;font-size:54px;font-weight:800;line-height:1.35;text-align:center}
.src{margin-top:26px;font-size:34px;font-weight:700;color:#666}
.end .q{font-size:64px;font-weight:900;background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 44px;box-shadow:9px 9px 0 var(--ink)}
.end .v{margin-top:60px;width:600px;height:600px;border-radius:50%;background:#fff;border:10px solid var(--ink);box-shadow:16px 16px 0 var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center}
.end .v .i{font-size:180px;line-height:1.1}
.end .v .x{font-size:${[...d.end.verdict].length > 6 ? 66 : 92}px;font-weight:900;margin-top:10px;padding:0 30px;line-height:1.2}
.end .s2{margin-top:44px;font-size:36px;font-weight:700;color:#222}
.end .h{margin-top:44px;font-size:60px;font-weight:900;background:var(--ink);color:#fff;border-radius:999px;padding:18px 50px}
`;
const show = (id) => `animation:cut .12s ${at[id]}s both, gone .1s ${until(id)}s forwards`;
const scene = (s, i) => { const id = 's' + i, a = at[id]; const hs = len(s.head) > 11 ? 64 : len(s.head) > 8 ? 76 : 92;
  return `<div class="sc" style="${show(id)}"><div class="top">${d.tag} · ${d.topic}</div><div class="num pop" style="animation-delay:${a + 0.05}s">${i + 1}</div>
  ${s.photo ? `<div class="pic pop" style="animation-delay:${a}s;transform-origin:center"><img src="${img(s.photo)}">${s.cap ? `<div class="c">${s.cap}</div>` : ''}</div>` : `<div class="big pop" style="animation-delay:${a}s">${s.icon || '💡'}</div>`}
  <div class="hd pop" style="animation-delay:${a + 0.18}s;font-size:${hs}px">${s.head}</div>
  ${s.sub ? `<div class="sb pop" style="animation-delay:${a + 0.4}s">${s.sub}</div>` : ''}
  <div class="src pop" style="animation-delay:${a + 0.5}s">출처: ${s.src}</div></div>`; };
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="prog"></div>
<div class="sc full" style="${show('hook')}"><div class="tag pop" style="animation-delay:.05s">${d.tag}</div><div class="w pop" style="animation-delay:.15s">${d.hook.title}</div></div>
${d.scenes.map(scene).join('')}
<div class="sc full end" style="${show('end')}">
  <div class="q pop" style="animation-delay:${at.end + 0.05}s">${d.end.label}</div>
  <div class="v pop" style="animation-delay:${at.end + 0.25}s"><div class="i">${d.end.icon}</div><div class="x">${d.end.verdict}</div></div>
  <div class="s2 pop" style="animation-delay:${at.end + 0.6}s">출처: ${[...new Set(d.scenes.flatMap(s => s.src.split(' · ')))].join(' · ')}</div>
  <div class="h pop" style="animation-delay:${at.end + 0.8}s">${YT ? '요즘말 통역소 구독' : d.handle + ' 팔로우'}</div></div>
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
  const times = parts.map(([id]) => Math.min(until(id), duration) - 0.15);
  const picks = times.map(s => path.join(frames, String(Math.max(0, Math.min(n - 1, Math.round(s * FPS)))).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap(x => ['-i', x]),
    '-filter_complex', picks.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${picks.length}`,
    outBase + '_scenes.jpg']);
  fs.rmSync(frames, { recursive: true, force: true }); fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done', out, duration.toFixed(1) + 's', useVoice ? '(음성)' : '(무음)');
})();
