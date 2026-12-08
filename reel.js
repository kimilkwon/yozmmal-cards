// 상황극 릴스 생성: reel_*.json -> MP4 (1080x1920, 30fps, 음성 포함)
// 사용법: node reel.js data/2026-12-08/reel_raureol.json
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');
const FPS = 30;

// ---- 음성 합성 + 대사 길이에 맞춘 타임라인 ----
const base = path.basename(src, '.json');
const tmp = path.join(path.dirname(src), '.tts_' + base);
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
const lines = [
  { id: 'intro', who: 'narr', say: d.voice.intro },
  ...d.messages.map((m, i) => ({ id: 'm' + i, who: m.who, say: m.say })),
  { id: 'explain', who: 'narr', say: d.explain.say },
  { id: 'end', who: 'narr', say: d.voice.end },
].filter(l => l.say);
fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(lines));
const dur = JSON.parse(execFileSync('python3', ['-I', path.join(__dirname, 'tts.py'), path.join(__dirname, 'tts_model'),
  path.join(tmp, 'lines.json'), tmp], { stdio: ['ignore', 'pipe', 'ignore'] }).toString());
const clips = [];
let t = 0.3;
clips.push({ id: 'intro', at: t }); t += dur.intro;
d.intro_end = Math.max(2.1, t + 0.3); t = d.intro_end + 0.5;
d.messages.forEach((m, i) => {
  m.at = t; clips.push({ id: 'm' + i, at: t + 0.15 }); t += dur['m' + i] + 0.5;
  if (i === d.explain.after) {
    d.explain.at = t; clips.push({ id: 'explain', at: t + 0.4 });
    d.explain.until = t + 0.4 + dur.explain + 0.5; t = d.explain.until + 0.4;
  }
});
d.end_at = t + 0.3;
clips.push({ id: 'end', at: d.end_at + 0.5 });
d.duration = d.end_at + 0.5 + dur.end + 0.9;
// 인물별 목소리 높낮이 조절 후 한 트랙으로 합치기
const who = Object.fromEntries(lines.map(l => [l.id, l.who]));
for (const c of clips) {
  const f = d.pitch[who[c.id]] || 1;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(tmp, c.id + '.wav'),
    '-af', `asetrate=${Math.round(22050 * f)},aresample=44100,atempo=${(1 / f).toFixed(4)}`, path.join(tmp, c.id + '_p.wav')]);
}
const audio = path.join(tmp, 'mix.wav');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...clips.flatMap(c => ['-i', path.join(tmp, c.id + '_p.wav')]),
  '-filter_complex', clips.map((c, i) => `[${i}]adelay=${Math.round(c.at * 1000)}:all=1[a${i}]`).join(';') + ';' +
    clips.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${clips.length}:normalize=0,apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo`,
  '-t', d.duration.toFixed(2), '-ar', '44100', audio]);

const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
:root{--ink:#111;--a:${d.accent}}
body{width:1080px;height:1920px;font-family:P,'Noto Color Emoji',sans-serif;color:var(--ink);overflow:hidden;position:relative;word-break:keep-all;
  background-color:#FBF7EE;background-image:linear-gradient(#11111112 2px,transparent 2px),linear-gradient(90deg,#11111112 2px,transparent 2px);background-size:54px 54px}
.layer{position:absolute;inset:0;display:flex;flex-direction:column}
@keyframes pop{0%{opacity:0;transform:translateY(60px) scale(.7)}60%{opacity:1;transform:translateY(-8px) scale(1.06)}100%{opacity:1;transform:none}}
@keyframes popR{0%{opacity:0;transform:scale(.3) rotate(-20deg)}60%{opacity:1;transform:scale(1.12) rotate(-2deg)}100%{opacity:1;transform:scale(1) rotate(-4deg)}}
@keyframes out{to{opacity:0;transform:scale(.9)}}
@keyframes fadeout{to{opacity:0;visibility:hidden}}
@keyframes fadein{from{opacity:0}to{opacity:1}}
@keyframes shake{0%,100%{transform:rotate(0)}25%{transform:rotate(-3deg) scale(1.05)}75%{transform:rotate(3deg) scale(1.05)}}
@keyframes wiggle{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.pop{opacity:0;animation:pop .5s cubic-bezier(.2,.9,.3,1.2) both}
/* 인트로 */
.intro{background-color:var(--a);background-image:inherit;background-size:54px 54px;align-items:center;justify-content:center;z-index:5;
  animation:fadeout .35s ${d.intro_end}s both}
.intro .tag{background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 40px;font-size:60px;font-weight:900;box-shadow:9px 9px 0 var(--ink);transform:rotate(-3deg)}
.intro .w{margin-top:70px;font-size:300px;font-weight:900;letter-spacing:-10px;color:#fff;-webkit-text-stroke:12px var(--ink);paint-order:stroke fill;text-shadow:16px 16px 0 var(--ink)}
.intro .s{margin-top:70px;background:var(--ink);color:#fff;font-size:72px;font-weight:900;padding:14px 44px;border-radius:20px}
/* 채팅 */
.head{margin:150px 56px 0;background:#fff;border:6px solid var(--ink);border-radius:36px;box-shadow:8px 8px 0 var(--ink);padding:30px 40px;
  display:flex;align-items:center;justify-content:space-between;font-size:50px;font-weight:900}
.head small{font-size:36px;font-weight:700;color:#777;margin-left:16px}
.head .ch{font-size:30px;font-weight:800;background:var(--a);border:4px solid var(--ink);border-radius:999px;padding:8px 22px}
.msgs{padding:50px 56px 0;display:flex;flex-direction:column;gap:30px}
.m{display:flex;gap:22px;align-items:flex-start;max-width:900px}
.m.me{align-self:flex-end;flex-direction:row-reverse}
.av{flex:none;width:110px;height:110px;border-radius:38px;border:6px solid var(--ink);display:flex;align-items:center;justify-content:center;font-size:66px;box-shadow:5px 5px 0 var(--ink)}
.nm{font-size:32px;font-weight:800;color:#555;margin-bottom:10px}
.m.me .nm{text-align:right}
.b{display:inline-block;background:#fff;border:6px solid var(--ink);border-radius:10px 40px 40px 40px;padding:26px 36px;font-size:54px;font-weight:700;line-height:1.35;box-shadow:7px 7px 0 var(--ink)}
.m.me .b{border-radius:40px 10px 40px 40px;background:var(--a)}
.b.big{background:var(--a);font-size:76px;font-weight:900}
.b.big.shk{animation:shake .5s .5s 3}
/* 해설 스티커 */
.dim{z-index:3;background:#111a;opacity:0}
.ex{position:absolute;z-index:4;left:90px;right:90px;top:640px;background:#fff;border:8px solid var(--ink);border-radius:50px;box-shadow:16px 16px 0 var(--ink);
  padding:70px 50px 60px;text-align:center;opacity:0}
.ex .lab{position:absolute;top:-52px;left:50%;margin-left:-190px;width:380px;background:var(--ink);color:#fff;font-size:44px;font-weight:900;padding:14px 0;border-radius:999px}
.ex .t{font-size:170px;font-weight:900;letter-spacing:-5px;line-height:1.1}
.ex .l1{margin-top:20px;display:inline-block;background:var(--a);border:6px solid var(--ink);border-radius:20px;padding:8px 30px;font-size:66px;font-weight:900}
.ex .l2{margin-top:30px;font-size:52px;font-weight:700}
/* 엔딩 */
.end{background-color:var(--a);background-image:inherit;background-size:54px 54px;align-items:center;justify-content:center;z-index:6;opacity:0}
.end .q{font-size:64px;font-weight:900;background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 44px;box-shadow:9px 9px 0 var(--ink)}
.end .v{margin-top:70px;width:560px;height:560px;border-radius:50%;background:#fff;border:10px solid var(--ink);box-shadow:16px 16px 0 var(--ink);
  display:flex;flex-direction:column;align-items:center;justify-content:center}
.end .v .i{font-size:190px;line-height:1.1}
.end .v .x{font-size:96px;font-weight:900;margin-top:10px}
.end .h{margin-top:90px;font-size:60px;font-weight:900;background:var(--ink);color:#fff;border-radius:999px;padding:18px 50px}
.end .f{margin-top:30px;font-size:44px;font-weight:800}
`;

const msg = (m) => {
  const p = d.people[m.who];
  return `<div class="m pop${m.me_style ? ' me' : ''}" style="animation-delay:${m.at}s">
    <div class="av" style="background:${p.bg}">${p.face}</div>
    <div><div class="nm">${p.name}</div><div class="b${m.big ? ' big shk' : ''}"${m.big ? ` style="animation-delay:${m.at + 0.5}s"` : ''}>${m.text}</div></div></div>`;
};
const e = d.explain;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="layer intro"><div class="tag">오늘의 요즘말 · 실전편</div><div class="w">${d.word}</div><div class="s">이럴 때 씁니다 👇</div></div>
<div class="layer"><div class="head"><span>${d.room}<small>${d.members}</small></span><span class="ch">${d.channel}</span></div>
  <div class="msgs">${d.messages.map(msg).join('')}</div></div>
<div class="layer dim" style="animation:fadein .3s ${e.at}s both, fadeout .3s ${e.until}s forwards"></div>
<div class="ex" style="animation:popR .5s ${e.at}s cubic-bezier(.2,.9,.3,1.2) both, out .3s ${e.until}s forwards">
  <div class="lab">통역해 드립니다</div><div class="t">${e.title}</div><div class="l1">${e.line1}</div><div class="l2">${e.line2}</div></div>
<div class="layer end" style="animation:fadein .35s ${d.end_at}s both">
  <div class="q pop" style="animation-delay:${d.end_at + 0.2}s">우리가 써도 될까?</div>
  <div class="v pop" style="animation-delay:${d.end_at + 0.7}s"><div class="i">${d.verdict_icon}</div><div class="x">${d.verdict}</div></div>
  <div class="h pop" style="animation-delay:${d.end_at + 1.3}s">${d.handle} 팔로우</div>
  <div class="f pop" style="animation-delay:${d.end_at + 1.6}s">${d.tagline}</div></div>
</body></html>`;

(async () => {
  const frames = path.join(path.dirname(src), '.frames_' + path.basename(src, '.json'));
  fs.rmSync(frames, { recursive: true, force: true });
  fs.mkdirSync(frames, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  const n = Math.round(d.duration * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => document.getAnimations().forEach(a => { a.pause(); a.currentTime = t; }), (i / FPS) * 1000);
    await p.screenshot({ path: path.join(frames, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  await b.close();
  const out = src.replace(/\.json$/, '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%05d.jpg'),
    '-i', audio,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-movflags', '+faststart', out]);
  // 확인용 장면 모음
  const picks = [d.intro_end - 0.6, d.messages[2].at + 0.9, d.explain.at + 1.2, d.messages[d.messages.length - 1].at + 1, d.end_at + 2.6].map(t => path.join(frames, String(Math.round(t * FPS)).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap(f => ['-i', f]),
    '-filter_complex', picks.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${picks.length}`,
    src.replace(/\.json$/, '_scenes.jpg')]);
  fs.rmSync(frames, { recursive: true, force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done', out);
})();
