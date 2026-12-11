// "그때 vs 지금" 쇼츠 생성: 대본 JSON -> MP4 (1080x1920, 30fps). 단톡방·판정 없이 사진 두 장을 위아래로 비교합니다.
// 사용법: node versus.js data/versus/파일.json [--youtube] [--silent]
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
const tmp = path.join(path.dirname(src), '.tts_' + base);
const useVoice = !process.argv.includes('--silent') && fs.existsSync(path.join(__dirname, 'tts_model', 'voice.bin'));
const img = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');

// ---- 음성 ----
fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const parts = [['intro', d.intro.say], ['then', d.then.say], ['now', d.now.say], ['fact', d.fact.say], ['end', d.end.say]];
let dur = {};
if (useVoice) {
  fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(parts.map(([id, say]) => ({ id, say, sid: d.voice_sid ?? 1, speed: d.voice_speed || 1.25, tempo: d.voice_tempo || 1.0, raw: !d.voice_tempo }))));
  dur = JSON.parse(execFileSync('python3', ['-I', path.join(__dirname, 'tts.py'), path.join(__dirname, 'tts_model'),
    path.join(tmp, 'lines.json'), tmp], { stdio: ['ignore', 'pipe', 'inherit'] }).toString());
}
const D = (id) => (dur[id] !== undefined ? dur[id] : 1.2 + 0.08 * [...parts.find(p => p[0] === id)[1]].length);

// ---- 타임라인 ----
const T = {}; let t = 0.3;
T.intro = t; t += D('intro'); T.introEnd = t + 0.3; t = T.introEnd + 0.4;
T.then = t; t += D('then') + 0.5;
T.now = t; t += D('now') + 0.6;
T.fact = t; t += 0.4 + D('fact') + 0.5; T.factEnd = t; t += 0.3;
T.end = t; const duration = T.end + 0.5 + D('end') + 0.9;
const clips = [['intro', T.intro], ['then', T.then + 0.2], ['now', T.now + 0.2], ['fact', T.fact + 0.4], ['end', T.end + 0.5]];

const audio = path.join(tmp, 'mix.wav');
if (useVoice) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...clips.flatMap(c => ['-i', path.join(tmp, c[0] + '.wav')]),
    '-filter_complex', clips.map((c, i) => `[${i}]adelay=${Math.round(c[1] * 1000)}:all=1[a${i}]`).join(';') + ';' +
      clips.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${clips.length}:normalize=0,apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo`,
    '-t', duration.toFixed(2), '-ar', '44100', audio]);
} else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', duration.toFixed(2), audio]);
}

// ---- 화면 ----
const panel = (side, o, at, len) => `<div class="pn ${side} pop" style="animation-delay:${at}s">
  <div class="lab">${o.label}</div>
  <div class="row"><div class="pic"><img src="${img(o.photo)}"></div>
  <div class="tx"><div class="nm">${o.name}</div>
  ${o.points.map((p, i) => `<div class="pt pop" style="animation-delay:${at + 0.6 + (i * (len - 0.8)) / o.points.length}s">${p}</div>`).join('')}</div></div></div>`;
const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#111;--a:${d.accent};--b:${d.accent2}}
body{width:1080px;height:1920px;font-family:P,'Noto Color Emoji',sans-serif;color:var(--ink);overflow:hidden;position:relative;word-break:keep-all;
  background-color:#FBF7EE;background-image:linear-gradient(#11111112 2px,transparent 2px),linear-gradient(90deg,#11111112 2px,transparent 2px);background-size:54px 54px}
.layer{position:absolute;inset:0;display:flex;flex-direction:column}
@keyframes pop{0%{opacity:0;transform:translateY(60px) scale(.7)}60%{opacity:1;transform:translateY(-8px) scale(1.06)}100%{opacity:1;transform:none}}
@keyframes popR{0%{opacity:0;transform:scale(.3) rotate(-20deg)}60%{opacity:1;transform:scale(1.12) rotate(-2deg)}100%{opacity:1;transform:scale(1) rotate(-3deg)}}
@keyframes out{to{opacity:0;transform:scale(.9)}}
@keyframes fadeout{to{opacity:0;visibility:hidden}}
@keyframes fadein{from{opacity:0}to{opacity:1}}
.pop{opacity:0;animation:pop .5s cubic-bezier(.2,.9,.3,1.2) both}
.intro,.end{background-color:var(--a);background-image:inherit;background-size:54px 54px;align-items:center;justify-content:center;text-align:center}
.intro{z-index:7;animation:fadeout .35s ${T.introEnd}s both}
.tag{background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 40px;font-size:60px;font-weight:900;box-shadow:9px 9px 0 var(--ink);transform:rotate(-3deg)}
.w{margin-top:70px;font-size:${Math.max(...d.intro.title.split('<br>').map(x => [...x].length)) > 5 ? 140 : 170}px;line-height:1.15;font-weight:900;letter-spacing:-6px;color:#fff;-webkit-text-stroke:12px var(--ink);paint-order:stroke fill;text-shadow:14px 14px 0 var(--ink)}
.w small{display:block;font-size:110px;letter-spacing:0;color:var(--ink);-webkit-text-stroke:0;text-shadow:none}
.s{margin-top:70px;background:var(--ink);color:#fff;font-size:68px;font-weight:900;padding:14px 44px;border-radius:20px}
.top{position:absolute;left:0;right:0;top:120px;text-align:center;z-index:1}
.top span{display:inline-block;background:var(--ink);color:#fff;font-size:44px;font-weight:900;border-radius:999px;padding:12px 40px}
.pn{position:absolute;left:50px;right:50px;height:620px;border:8px solid var(--ink);border-radius:44px;box-shadow:14px 14px 0 var(--ink);padding:70px 36px 30px;z-index:2}
.pn.then{top:230px;background:var(--a)} .pn.now{top:900px;background:var(--b)}
.pn .lab{position:absolute;top:-46px;left:40px;background:#fff;border:7px solid var(--ink);border-radius:24px;padding:8px 34px;font-size:56px;font-weight:900;box-shadow:7px 7px 0 var(--ink);transform:rotate(-3deg)}
.vs{position:absolute;left:50%;top:812px;margin-left:-75px;width:150px;height:150px;border-radius:50%;background:var(--ink);color:#fff;font-size:64px;font-weight:900;
  display:flex;align-items:center;justify-content:center;z-index:3;border:8px solid #fff}
.row{display:flex;gap:30px;align-items:center;height:100%}
.pic{flex:none;background:#fff;border:6px solid var(--ink);border-radius:14px;padding:14px;box-shadow:8px 8px 0 var(--ink);transform:rotate(-3deg)}
.now .pic{transform:rotate(3deg)}
.pic img{display:block;width:400px;height:400px;object-fit:cover;border:4px solid var(--ink);border-radius:6px}
.tx{flex:1}
.nm{font-size:${Math.max(...[d.then.name, d.now.name].map(s => [...s].length)) > 4 ? 78 : 96}px;font-weight:900;letter-spacing:-3px;line-height:1.1;margin-bottom:26px}
.pt{background:#fff;border:5px solid var(--ink);border-radius:18px;padding:14px 20px;font-size:40px;font-weight:800;line-height:1.3;margin-top:16px;box-shadow:5px 5px 0 var(--ink)}
.dim{z-index:4;background:#111a;opacity:0}
.ex{position:absolute;z-index:5;left:80px;right:80px;top:700px;background:#fff;border:8px solid var(--ink);border-radius:50px;box-shadow:16px 16px 0 var(--ink);padding:70px 40px 44px;text-align:center;opacity:0}
.ex .lab{position:absolute;top:-52px;left:50%;margin-left:-190px;width:380px;background:var(--ink);color:#fff;font-size:44px;font-weight:900;padding:14px 0;border-radius:999px}
.ex .t{font-size:${[...d.fact.title].length > 5 ? 96 : 150}px;font-weight:900;letter-spacing:-3px;line-height:1.1}
.ex .l1{margin-top:24px;display:inline-block;background:var(--a);border:6px solid var(--ink);border-radius:20px;padding:8px 30px;font-size:62px;font-weight:900;line-height:1.3}
.ex .l2{margin-top:28px;font-size:48px;font-weight:700;line-height:1.4}
.ex .src{margin-top:22px;font-size:34px;font-weight:700;color:#666}
.fp{position:absolute;z-index:6;left:290px;top:200px;transform:rotate(3deg)}
.fp .in{background:#fff;border:6px solid var(--ink);border-radius:14px;box-shadow:10px 10px 0 var(--ink);padding:16px}
.fp img{display:block;width:460px;height:320px;object-fit:cover;border:4px solid var(--ink);border-radius:6px}
.end{z-index:8;opacity:0}
.end .q{font-size:84px;font-weight:900;line-height:1.25;background:#fff;border:8px solid var(--ink);border-radius:40px;padding:40px 50px;box-shadow:14px 14px 0 var(--ink);margin:0 70px}
.end .c{margin-top:60px;font-size:60px;font-weight:900}
.end .h{margin-top:90px;font-size:60px;font-weight:900;background:var(--ink);color:#fff;border-radius:999px;padding:18px 50px}
.end .f{margin-top:30px;font-size:44px;font-weight:800}
`;
const f = d.fact;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="layer intro"><div class="tag">${d.intro.tag}</div><div class="w">${d.intro.title}</div><div class="s">${d.intro.sub}</div></div>
<div class="top"><span>${d.intro.tag} · ${d.topic}</span></div>
${panel('then', d.then, T.then, D('then'))}
<div class="vs pop" style="animation-delay:${T.now - 0.2}s">VS</div>
${panel('now', d.now, T.now, D('now'))}
<div class="layer dim" style="animation:fadein .3s ${T.fact}s both, fadeout .3s ${T.factEnd}s forwards"></div>
${f.photo ? `<div class="fp"><div class="in" style="animation:pop .45s ${T.fact + 0.8}s both, out .3s ${T.factEnd}s forwards"><img src="${img(f.photo)}"></div></div>` : ''}
<div class="ex" style="animation:popR .5s ${T.fact}s cubic-bezier(.2,.9,.3,1.2) both, out .3s ${T.factEnd}s forwards">
  <div class="lab">${f.label || '알고 계셨나요?'}</div><div class="t">${f.title}</div><div class="l1">${f.line1}</div>${f.line2 ? `<div class="l2">${f.line2}</div>` : ''}<div class="src">출처: ${f.src}</div></div>
<div class="layer end" style="animation:fadein .35s ${T.end}s both">
  <div class="q pop" style="animation-delay:${T.end + 0.2}s">${d.end.question}</div>
  <div class="c pop" style="animation-delay:${T.end + 0.8}s">댓글로 알려 주세요 👇</div>
  <div class="h pop" style="animation-delay:${T.end + 1.3}s">${YT ? '요즘말 통역소 구독' : d.handle + ' 팔로우'}</div>
  <div class="f pop" style="animation-delay:${T.end + 1.6}s">${d.tagline}</div></div>
</body></html>`;

(async () => {
  if (!f.src) throw new Error('fact.src(출처)가 없습니다. 근거 없이는 만들지 않습니다.');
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
  const times = [T.introEnd - 0.5, T.now - 0.4, T.fact - 0.3, T.factEnd - 0.6, T.end + 2.5];
  const picks = times.map(s => path.join(frames, String(Math.min(n - 1, Math.round(s * FPS))).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap(x => ['-i', x]),
    '-filter_complex', picks.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${picks.length}`,
    outBase + '_scenes.jpg']);
  fs.rmSync(frames, { recursive: true, force: true }); fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done', out, duration.toFixed(1) + 's', useVoice ? '(음성)' : '(무음)');
})();
