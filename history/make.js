// 역사 릴스 생성: 삽화 + 녹음된 나레이션 + 자막 -> MP4 (1080x1920, 30fps / "landscape": true 면 1920x1080)
// 사용법: node history/make.js history/폴더/reel.json
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2]);
const dir = path.dirname(src);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const font = fs.readFileSync(path.join(__dirname, '..', 'fonts/PretendardVariable.woff2')).toString('base64');
const FPS = d.fps || 30, FADE = 0.45, TAIL = 1.0;
const LAND = !!d.landscape, W = LAND ? 1920 : 1080, H = LAND ? 1080 : 1920; // landscape: 가로 롱폼
const VIDEO = d.video; // 이미 만들어진 영상 위에 자막·인트로만 입히는 방식
const duration = d.narration_end + (VIDEO ? (d.tail || 0) : TAIL);
const img = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
const hl = (s) => s.replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\|/g, '<br>');

const MOVES = { // [시작 transform, 끝 transform]
  in: ['scale(1.04)', 'scale(1.2)'], out: ['scale(1.22)', 'scale(1.05)'],
  down: ['scale(1.12) translateY(4.5%)', 'scale(1.12) translateY(-4.5%)'],
  left: ['scale(1.14) translateX(3.5%)', 'scale(1.14) translateX(-3.5%)'],
  right: ['scale(1.14) translateX(-3.5%)', 'scale(1.14) translateX(3.5%)'],
};
const S = d.scenes;
const endOf = (i) => (i < S.length - 1 ? S[i + 1].at : duration);

let kf = '', body = '';
S.forEach((s, i) => {
  if (!s.img) return;
  const t0 = Math.max(0, s.at - (s.cut || i === 0 ? 0 : FADE / 2)), t1 = endOf(i) + FADE, len = t1 - t0;
  const [a, b] = MOVES[s.move || 'in'];
  kf += `@keyframes mv${i}{from{transform:${a}}to{transform:${b}}}`;
  const shake = s.flash ? `<div class="flash" style="animation:flash .5s ease-out ${s.flash}s forwards"></div>` : '';
  body += `<div class="sc" style="animation:on ${len}s linear ${t0}s"><div class="in" style="animation:fade ${s.cut || i === 0 ? 0.01 : FADE}s linear ${t0}s both${s.flash ? `,shake .55s linear ${s.flash}s` : ''}">
    <img src="${img(s.img)}" style="animation:mv${i} ${len}s linear ${t0}s both">${shake}</div></div>`;
});
body += '<div class="shade"></div>';
const I = d.intro;
if (I) body += `<div class="vis intro" style="animation:on ${I.until}s linear 0s"><div class="iw" style="animation:fadeout .35s linear ${I.until - 0.35}s both">
  <div class="dim"></div>${I.badge ? `<div class="badge" style="animation:pop .3s ease-out .05s both">${I.badge}</div>` : ""}
  <div class="ttl" style="${I.size ? `font-size:${I.size}px;letter-spacing:-5px;` : ""}animation:pop .35s ease-out .18s both">${I.title}</div>
  ${I.sub ? `<div class="sub" style="animation:pop .3s ease-out .45s both">${I.sub}</div>` : ""}</div></div>`;
S.forEach((s, i) => {
  if (s.chip) { const t0 = Math.max(s.chip_at || s.at, i === 0 && d.intro ? d.intro.until : 0) + 0.15, t1 = (s.chip_end || endOf(i)) - 0.1;
    body += `<div class="vis" style="animation:on ${t1 - t0}s linear ${t0}s"><div class="chip" style="animation:fade .3s ease-out ${t0}s both">${s.chip}</div></div>`; }
  if (!s.img && s.flash) body += `<div class="flash" style="animation:flash .5s ease-out ${s.flash}s forwards"></div>`;
  for (const [t0, t1, text] of s.caps)
    body += `<div class="vis" style="animation:on ${t1 - t0}s linear ${t0}s"><div class="cap" style="animation:cap .16s ease-out ${t0}s both">${hl(text)}</div></div>`;
});
body += `${VIDEO && !d.tail ? "" : `<div class="black" style="animation:fade ${Math.max(0.05, duration - d.narration_end - 0.1)}s linear ${d.narration_end + 0.1}s both"></div>`}
<div class="prog" style="animation:bar ${duration}s linear both"></div>`;

const css = `
@font-face{font-family:P;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;font-family:P,sans-serif;background:${VIDEO ? 'transparent' : '#120e0a'};overflow:hidden;position:relative;word-break:keep-all}
@keyframes on{from{visibility:visible}to{visibility:visible}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes fadeout{from{opacity:1}to{opacity:0}}
@keyframes cap{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:translateY(40px) scale(.94)}to{opacity:1;transform:none}}
@keyframes flash{0%{opacity:.95}100%{opacity:0}}
@keyframes shake{0%,100%{transform:none}15%{transform:translate(-16px,10px)}30%{transform:translate(14px,-12px)}45%{transform:translate(-10px,-6px)}60%{transform:translate(8px,8px)}80%{transform:translate(-4px,2px)}}
@keyframes bar{from{width:0}to{width:100%}}
.sc,.vis{position:absolute;inset:0;visibility:hidden}
.in{position:absolute;inset:0;overflow:hidden}
.in img{width:100%;height:100%;object-fit:cover;display:block;filter:contrast(1.06) saturate(1.05)}
.flash{position:absolute;inset:0;background:#fff3d6;opacity:0}
.shade{position:absolute;inset:0;background:linear-gradient(#0008 0,#0000 16%,#0000 52%,#000b 74%,#000d 100%);box-shadow:inset 0 0 240px #000a}
.chip{position:absolute;left:64px;top:230px;font-size:40px;font-weight:800;color:#f3e6cf;background:#1b1410cc;border-left:10px solid #c8442d;padding:14px 28px 14px 22px;letter-spacing:-1px}
.cap{position:absolute;left:50px;right:50px;top:1290px;text-align:center;font-size:66px;line-height:1.32;font-weight:900;letter-spacing:-2.5px;color:#fff;
  -webkit-text-stroke:9px #17110c;paint-order:stroke fill;text-shadow:0 6px 18px #000c}
.cap em{font-style:normal;color:#ffd35c}
.intro .iw{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:330px}
.dim{position:absolute;inset:0;background:#0f0a07b0}
.badge{position:relative;font-size:52px;font-weight:900;color:#fff;background:#c8442d;padding:12px 38px;letter-spacing:6px}
.ttl{position:relative;margin-top:44px;text-align:center;font-size:150px;line-height:1.16;font-weight:900;letter-spacing:-7px;color:#fbf1dd;text-shadow:0 10px 30px #000}
.ttl em{font-style:normal;color:#ff5a3c}
.sub{position:relative;margin-top:50px;font-size:50px;font-weight:700;color:#e9d9bb;border-top:3px solid #e9d9bb88;padding-top:26px;letter-spacing:-1px}
.black{position:absolute;inset:0;background:#000;opacity:0}
.prog{position:absolute;left:0;top:0;height:10px;background:#c8442d}
${LAND ? `
.shade{background:linear-gradient(#0007 0,#0000 20%,#0000 60%,#000a 84%,#000d 100%);box-shadow:inset 0 0 200px #0008}
.chip{left:56px;top:54px;font-size:34px;padding:11px 24px 11px 18px;border-left-width:8px}
.cap{left:110px;right:110px;top:auto;bottom:64px;font-size:60px;line-height:1.3;-webkit-text-stroke:8px #17110c}
.intro .iw{padding-bottom:40px}
.badge{font-size:42px;padding:10px 32px}
.ttl{margin-top:34px;font-size:128px}
.prog{height:8px}` : ''}
${kf}`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}${d.css || ""}</style></head><body>${body}</body></html>`;

(async () => {
  const frames = path.join(dir, '.frames_reel');
  fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
  const ext = VIDEO ? 'png' : 'jpg';
  const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null; // 확인용: 지정한 초만 찍기
  const n = Math.round(duration * FPS);
  const list = only ? only.map(s => Math.round(s * FPS)) : [...Array(n).keys()];
  for (const i of list) {
    await p.evaluate((ms) => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }), (i / FPS) * 1000);
    await p.screenshot({ path: path.join(frames, String(i).padStart(5, '0') + '.' + ext), ...(VIDEO ? { type: 'png', omitBackground: true } : { type: 'jpeg', quality: 93 }) });
  }
  await b.close();
  if (only) { console.log('frames in', frames); return; }
  const out = path.join(dir, path.basename(dir) + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...(VIDEO ? ['-i', path.join(dir, VIDEO)] : []), '-framerate', String(FPS), '-i', path.join(frames, '%05d.' + ext), ...(VIDEO ? ['-filter_complex', '[0:v][1:v]overlay=eof_action=pass[v]', '-map', '[v]', '-map', '0:a'] : ['-i', path.join(dir, d.audio)]),
    '-af', 'apad,loudnorm=I=-16:TP=-1.5,aformat=channel_layouts=stereo', '-ar', '44100', '-t', duration.toFixed(2),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]);
  fs.rmSync(frames, { recursive: true, force: true });
  console.log('done', out, duration.toFixed(1) + 's');
})();
