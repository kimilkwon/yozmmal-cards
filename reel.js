// 단톡방 상황극 릴스 생성: 대본 JSON -> MP4 (1080x1920, 30fps)
// 사용법: node reel.js data/reels/yareu.json
// 기본은 무음(음악은 인스타에서 추가). 대본에 "voice"와 "voices"가 있고 음성 모델(bash setup_tts.sh)이 있으면 음성을 입힙니다. --silent 를 붙이면 무음.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const font = fs.readFileSync(path.join(__dirname, 'fonts/PretendardVariable.woff2')).toString('base64');
const FPS = 30;
const SAFE_BOTTOM = 1500; // 이 아래는 인스타 화면의 문구·버튼에 가려짐
const base = path.basename(src, '.json');
// --youtube: 끝 멘트를 "구독"으로 바꾸고 data/youtube/ 에 따로 저장 (유튜브 쇼츠용)
const YT = process.argv.includes('--youtube');
const outBase = YT ? path.join(__dirname, 'data', 'youtube', base) : src.replace(/\.json$/, '');
if (YT) {
  fs.mkdirSync(path.dirname(outBase), { recursive: true });
  if (d.voice) d.voice.end = d.voice.end.replace('팔로우해 주세요', '구독해 주세요');
}
const tmp = path.join(path.dirname(src), '.tts_' + base);
const explains = d.explains || (d.explain ? [d.explain] : []);
const useVoice = !!d.voice && !!d.voices && !process.argv.includes('--silent') && fs.existsSync(path.join(__dirname, 'tts_model', 'voice.bin'));
const plain = (s) => s.replace(/<[^>]+>/g, ' ');
const readTime = (s) => 1.0 + 0.075 * [...plain(s)].length; // 무음일 때 읽는 시간

// ---- 대사 길이 (음성 합성 또는 읽는 시간 추정) ----
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
let dur = {};
const lines = [];
if (useVoice) {
  const V = d.voices, sp = d.voice_speed || 1.0;
  lines.push({ id: 'intro', sid: V.narr, say: d.voice.intro, speed: sp });
  d.messages.forEach((m, i) => m.say && lines.push({ id: 'm' + i, sid: V[m.who], say: m.say, speed: sp }));
  explains.forEach((e, i) => e.say && lines.push({ id: 'e' + i, sid: V.narr, say: e.say, speed: sp }));
  lines.push({ id: 'end', sid: V.narr, say: d.voice.end, speed: sp });
  fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(lines));
  dur = JSON.parse(execFileSync('python3', ['-I', path.join(__dirname, 'tts.py'), path.join(__dirname, 'tts_model'),
    path.join(tmp, 'lines.json'), tmp], { stdio: ['ignore', 'pipe', 'inherit'] }).toString());
}
const D = (id, fallback) => (dur[id] !== undefined ? dur[id] : fallback);

// ---- 타임라인 ----
const clips = [];
let t = 0.3;
clips.push({ id: 'intro', at: t }); t += D('intro', 1.7);
d.intro_end = Math.max(2.1, t + 0.3); t = d.intro_end + 0.5;
d.messages.forEach((m, i) => {
  m.at = t; clips.push({ id: 'm' + i, at: t + 0.15 });
  t += D('m' + i, readTime(m.text)) + (useVoice ? 0.5 : 0);
  explains.forEach((e, k) => {
    if (e.after !== i) return;
    e.at = t; clips.push({ id: 'e' + k, at: t + 0.4 });
    e.until = t + 0.4 + D('e' + k, 1.2 + readTime(e.line1 + (e.line2 || ''))) + 0.5; t = e.until + 0.4;
  });
});
d.end_at = t + 0.5;
clips.push({ id: 'end', at: d.end_at + 0.5 });
d.duration = d.end_at + 0.5 + D('end', 2.8) + 0.9;

// ---- 오디오 트랙 ----
const audio = path.join(tmp, 'mix.wav');
if (useVoice) {
  const have = clips.filter(c => dur[c.id] !== undefined);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...have.flatMap(c => ['-i', path.join(tmp, c.id + '.wav')]),
    '-filter_complex', have.map((c, i) => `[${i}]adelay=${Math.round(c.at * 1000)}:all=1[a${i}]`).join(';') + ';' +
      have.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${have.length}:normalize=0,apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo`,
    '-t', d.duration.toFixed(2), '-ar', '44100', audio]);
} else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', d.duration.toFixed(2), audio]);
}

const L = d.labels || {}; // 다른 코너용 고정 문구 바꾸기 (선택)
const introWord = d.intro_word || d.word;
const introLen = Math.max(...introWord.split('<br>').map(s => [...s].length));
const introSize = introWord.includes('<br>') ? 190 : introLen <= 3 ? 300 : introLen === 4 ? 230 : 180;

// 통역 스티커와 함께 뜨는 사진(최대 3장) 위치: 위 왼쪽, 위 오른쪽, 아래 가운데
const PH_POS = ['left:50px;top:170px;transform:rotate(-4deg)', 'right:50px;top:200px;transform:rotate(4deg)', 'left:300px;top:1330px;transform:rotate(-2deg)'];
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
.pop{opacity:0;animation:pop .5s cubic-bezier(.2,.9,.3,1.2) both}
.intro{background-color:var(--a);background-image:inherit;background-size:54px 54px;align-items:center;justify-content:center;z-index:5;text-align:center;
  animation:fadeout .35s ${d.intro_end}s both}
.intro .tag{background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 40px;font-size:60px;font-weight:900;box-shadow:9px 9px 0 var(--ink);transform:rotate(-3deg)}
.intro .w{margin-top:70px;font-size:${introSize}px;line-height:1.12;font-weight:900;letter-spacing:-8px;color:#fff;-webkit-text-stroke:12px var(--ink);paint-order:stroke fill;text-shadow:14px 14px 0 var(--ink)}
.intro .s{margin-top:70px;background:var(--ink);color:#fff;font-size:72px;font-weight:900;padding:14px 44px;border-radius:20px}
.head{position:relative;z-index:2;margin:170px 56px 0;background:#fff;border:6px solid var(--ink);border-radius:36px;box-shadow:8px 8px 0 var(--ink);padding:30px 40px;
  display:flex;align-items:center;justify-content:space-between;font-size:50px;font-weight:900}
.head small{font-size:36px;font-weight:700;color:#777;margin-left:16px}
.head .ch{font-size:30px;font-weight:800;background:var(--a);border:4px solid var(--ink);border-radius:999px;padding:8px 22px}
.view{position:absolute;left:0;right:0;top:330px;bottom:0;overflow:hidden}
.msgs{padding:40px 56px 0;display:flex;flex-direction:column;gap:30px}
.m{display:flex;gap:22px;align-items:flex-start;max-width:900px}
.m.me{align-self:flex-end;flex-direction:row-reverse}
.av{flex:none;width:110px;height:110px;border-radius:38px;border:6px solid var(--ink);display:flex;align-items:center;justify-content:center;font-size:66px;box-shadow:5px 5px 0 var(--ink)}
.nm{font-size:32px;font-weight:800;color:#555;margin-bottom:10px}
.m.me .nm{text-align:right}
.b{display:inline-block;background:#fff;border:6px solid var(--ink);border-radius:10px 40px 40px 40px;padding:26px 36px;font-size:54px;font-weight:700;line-height:1.35;box-shadow:7px 7px 0 var(--ink)}
.m.me .b{border-radius:40px 10px 40px 40px;background:var(--a)}
.b.big{background:var(--a);font-size:76px;font-weight:900}
.b.big.shk{animation:shake .5s .5s 3}
.dim{z-index:3;background:#111a;opacity:0}
.ex{position:absolute;z-index:4;left:90px;right:90px;top:640px;background:#fff;border:8px solid var(--ink);border-radius:50px;box-shadow:16px 16px 0 var(--ink);
  padding:70px 50px 60px;text-align:center;opacity:0}
.ex .lab{position:absolute;top:-52px;left:50%;margin-left:-190px;width:380px;background:var(--ink);color:#fff;font-size:44px;font-weight:900;padding:14px 0;border-radius:999px}
.ex .t{font-size:150px;font-weight:900;letter-spacing:-5px;line-height:1.1}
.ex .l1{margin-top:24px;display:inline-block;background:var(--a);border:6px solid var(--ink);border-radius:20px;padding:8px 30px;font-size:62px;font-weight:900;line-height:1.3}
.ex .l2{margin-top:30px;font-size:50px;font-weight:700;line-height:1.4}
.ex .src{margin-top:22px;font-size:34px;font-weight:700;color:#666}
.ph{position:absolute;z-index:5}
.ph .in{background:#fff;border:6px solid var(--ink);border-radius:14px;box-shadow:10px 10px 0 var(--ink);padding:16px 16px 10px;text-align:center}
.ph img{display:block;width:420px;height:280px;object-fit:cover;border:4px solid var(--ink);border-radius:6px}
.ph .c{font-size:34px;font-weight:800;margin-top:8px;width:420px;line-height:1.25}
.end{background-color:var(--a);background-image:inherit;background-size:54px 54px;align-items:center;justify-content:center;z-index:6;opacity:0;text-align:center}
.end .q{font-size:64px;font-weight:900;background:#fff;border:7px solid var(--ink);border-radius:30px;padding:18px 44px;box-shadow:9px 9px 0 var(--ink)}
.end .v{margin-top:70px;width:600px;height:600px;border-radius:50%;background:#fff;border:10px solid var(--ink);box-shadow:16px 16px 0 var(--ink);
  display:flex;flex-direction:column;align-items:center;justify-content:center}
.end .v .i{font-size:180px;line-height:1.1}
.end .v .x{font-size:${[...d.verdict].length > 6 ? 66 : 92}px;font-weight:900;margin-top:10px;padding:0 30px;line-height:1.2}
.end .h{margin-top:90px;font-size:60px;font-weight:900;background:var(--ink);color:#fff;border-radius:999px;padding:18px 50px}
.end .f{margin-top:30px;font-size:44px;font-weight:800}
`;

const msg = (m) => {
  const p = d.people[m.who];
  return `<div class="m pop${m.who === d.me ? ' me' : ''}" style="animation-delay:${m.at}s">
    <div class="av" style="background:${p.bg}">${p.face}</div>
    <div><div class="nm">${p.name}</div><div class="b${m.big ? ' big shk' : ''}"${m.big ? ` style="animation-delay:${m.at + 0.5}s"` : ''}>${m.text}</div></div></div>`;
};
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="layer intro"><div class="tag">${L.intro_tag || '오늘의 요즘말 · 실전편'}</div><div class="w">${introWord}</div><div class="s">${L.intro_sub || '이럴 때 씁니다 👇'}</div></div>
<div class="layer"><div class="head"><span>${d.room}<small>${d.members}</small></span><span class="ch">${d.channel}</span></div></div>
<div class="view"><div class="msgs">${d.messages.map(msg).join('')}</div></div>
${explains.map(e => `<div class="layer dim" style="animation:fadein .3s ${e.at}s both, fadeout .3s ${e.until}s forwards"></div>
<div class="ex" style="animation:popR .5s ${e.at}s cubic-bezier(.2,.9,.3,1.2) both, out .3s ${e.until}s forwards">
  <div class="lab">통역해 드립니다</div><div class="t"${[...e.title].length > 5 ? ' style="font-size:104px;letter-spacing:-3px"' : ''}>${e.title}</div><div class="l1">${e.line1}</div>${e.line2 ? `<div class="l2">${e.line2}</div>` : ''}${e.src ? `<div class="src">출처: ${e.src}</div>` : ''}</div>
${(e.photos || []).slice(0, 3).map((ph, i) => `<div class="ph" style="${PH_POS[i]}"><div class="in" style="animation:pop .45s ${e.at + 0.9 + i * 0.8}s both, out .3s ${e.until}s forwards">
  <img src="data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, ph.file)).toString('base64')}"><div class="c">${ph.cap || ''}</div></div></div>`).join('')}`).join('')}
<div class="layer end" style="animation:fadein .35s ${d.end_at}s both">
  <div class="q pop" style="animation-delay:${d.end_at + 0.2}s">${L.end_q || '우리가 써도 될까?'}</div>
  <div class="v pop" style="animation-delay:${d.end_at + 0.7}s"><div class="i">${d.verdict_icon}</div><div class="x">${d.verdict}</div></div>
  <div class="h pop" style="animation-delay:${d.end_at + 1.3}s">${YT ? '요즘말 통역소 구독' : d.handle + ' 팔로우'}</div>
  <div class="f pop" style="animation-delay:${d.end_at + 1.6}s">${d.tagline || '요즘말, 대신 통역해 드려요'}</div></div>
</body></html>`;

(async () => {
  const frames = path.join(path.dirname(src), '.frames_' + base);
  fs.rmSync(frames, { recursive: true, force: true });
  fs.mkdirSync(frames, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  // 대화가 화면 아래 안전 영역을 넘으면 그 말풍선이 나올 때 위로 밀어 올림
  await p.evaluate(({ ats, limit }) => {
    const box = document.querySelector('.msgs');
    const top = document.querySelector('.view').getBoundingClientRect().top;
    let prev = 0;
    [...box.children].forEach((el, i) => {
      const need = Math.max(prev, top + el.offsetTop + el.offsetHeight - limit);
      if (need > prev) {
        box.animate([{ transform: `translateY(${-prev}px)` }, { transform: `translateY(${-need}px)` }],
          { delay: ats[i] * 1000 - 150, duration: 400, easing: 'ease-out', fill: 'forwards' });
        prev = need;
      }
    });
  }, { ats: d.messages.map(m => m.at), limit: SAFE_BOTTOM });
  const n = Math.round(d.duration * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((ms) => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }), (i / FPS) * 1000);
    await p.screenshot({ path: path.join(frames, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  await b.close();
  const out = outBase + '.mp4';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%05d.jpg'), '-i', audio,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', out]);
  // 확인용 장면 모음
  const last = d.messages[d.messages.length - 1];
  const times = [d.intro_end - 0.6, ...explains.map(e => e.at + 1.2), last.at + 0.9, d.end_at + 2.6].slice(0, 6);
  const picks = times.map(s => path.join(frames, String(Math.min(n - 1, Math.round(s * FPS))).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...picks.flatMap(f => ['-i', f]),
    '-filter_complex', picks.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + picks.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${picks.length}`,
    outBase + '_scenes.jpg']);
  fs.rmSync(frames, { recursive: true, force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done', out, d.duration.toFixed(1) + 's', useVoice ? '(음성)' : '(무음)');
})();
