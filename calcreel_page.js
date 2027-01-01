// calcreel.js 가 만드는 화면 안에서 도는 그리기 코드. draw(t) 가 t초 시점의 화면을 그립니다.
const K = '#1b1b1b';
const BG = {
  pink: 'radial-gradient(ellipse at 50% 55%,#fff 30%,#FFD9E4 100%)', gray: 'linear-gradient(#b5b5b5,#f4f4f4 70%)',
  blue: 'radial-gradient(ellipse at 50% 55%,#fff 25%,#CFE0FF 100%)', yellow: 'radial-gradient(ellipse at 50% 55%,#fff 30%,#FFF0A8 100%)',
  white: '#fff',
};
const clamp = (x) => Math.max(0, Math.min(1, x));
const back = (k) => { k = clamp(k); const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);

const eye = (t, x, blink) => {
  const g = (s) => `<g transform="translate(${x},172)">${s}</g>`;
  if (blink && (!t || t === 'dot' || t === 'shock' || t === 'sad')) return g(`<path d="M-22 2 H22" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/>`);
  if (t === 'happy') return g(`<path d="M-24 8 Q0 -24 24 8" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/>`);
  if (t === 'closed') return g(`<path d="M-22 -4 Q0 18 22 -4" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/>`);
  if (t === 'sleepy') return g(`<path d="M-22 0 A22 22 0 0 0 22 0 Z" fill="${K}"/><path d="M-28 0 H28" stroke="${K}" stroke-width="8" stroke-linecap="round"/>`);
  if (t === 'shock') return g(`<circle r="28" fill="#fff" stroke="${K}" stroke-width="7"/><circle r="8" fill="${K}"/>`);
  if (t === 'sad') return g(`<circle r="21" fill="${K}"/><circle cx="-7" cy="-8" r="7" fill="#fff"/><path d="M${x < 200 ? '-30 -40 L18 -30' : '30 -40 L-18 -30'}" stroke="${K}" stroke-width="7" stroke-linecap="round"/>`);
  return g(`<circle r="22" fill="${K}"/><circle cx="-7" cy="-8" r="8" fill="#fff"/><circle cx="8" cy="8" r="4" fill="#fff"/>`);
};
const mouth = (t, open) => {
  const st = `fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round"`;
  if (open > 0.1) return `<g transform="translate(200,222) scale(${0.8 + open * 0.3},${0.3 + open * 0.9})"><path d="M-20 -6 Q0 -14 20 -6 Q16 30 0 30 Q-16 30 -20 -6 Z" fill="#E8556D" stroke="${K}" stroke-width="7" stroke-linejoin="round"/></g>`;
  const g = (s) => `<g transform="translate(200,222)">${s}</g>`;
  if (t === 'flat') return g(`<path d="M-16 4 H16" ${st}/>`);
  if (t === 'frown') return g(`<path d="M-18 12 Q0 -8 18 12" ${st}/>`);
  return g(`<path d="M-18 0 Q0 20 18 0" ${st}/>`);
};
const arms = (t, c, ch, w) => {
  const st = `fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"`;
  const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="${c}" stroke="${K}" stroke-width="8"/>`;
  const L = (dd, hx, hy) => `<path d="${dd}" ${st}/>${hand(hx, hy)}`;
  const rot = (s, a, cx, cy) => `<g transform="rotate(${a.toFixed(1)} ${cx} ${cy})">${s}</g>`;
  const left = { down: rot(L('M46 230 Q14 262 30 300', 30, 300), w * 4, 46, 230), up: rot(L('M50 180 Q4 140 14 86', 14, 86), w * 9, 50, 180), cheek: hand(58, 240), think: L('M46 240 Q20 270 30 300', 30, 300), point: L('M46 230 Q14 262 30 300', 30, 300) };
  const right = { down: rot(L('M354 230 Q386 262 370 300', 370, 300), -w * 4, 354, 230), up: rot(L('M350 180 Q396 140 386 86', 386, 86), -w * 9, 350, 180), cheek: hand(342, 240), think: L('M346 200 Q398 150 352 62', 352, 62), point: rot(L('M352 205 Q410 190 440 140', 440, 140), w * 7, 352, 205) };
  if (ch === 'mal') { left.cheek = hand(108, 262); right.cheek = hand(292, 262); right.think = hand(250, 268); }
  return (left[t] || left.down) + (right[t] || right.down);
};
const BODY = {
  mal: (c) => `<path d="M215 318 V372 M285 318 V372" stroke="${K}" stroke-width="9" stroke-linecap="round"/><ellipse cx="205" cy="380" rx="26" ry="13" fill="#FFB347" stroke="${K}" stroke-width="7"/><ellipse cx="275" cy="380" rx="26" ry="13" fill="#FFB347" stroke="${K}" stroke-width="7"/>
<path d="M130 40 H270 Q360 40 360 130 V230 Q360 320 270 320 H168 L96 378 L116 319 Q40 312 40 230 V130 Q40 40 130 40 Z" fill="${c}" stroke="${K}" stroke-width="10" stroke-linejoin="round"/>`,
  calc: (c) => `<path d="M165 318 V372 M235 318 V372" stroke="${K}" stroke-width="9" stroke-linecap="round"/><ellipse cx="155" cy="380" rx="26" ry="13" fill="#6BBF9B" stroke="${K}" stroke-width="7"/><ellipse cx="245" cy="380" rx="26" ry="13" fill="#6BBF9B" stroke="${K}" stroke-width="7"/><rect x="56" y="30" width="288" height="292" rx="40" fill="${c}" stroke="${K}" stroke-width="10" stroke-linejoin="round"/><rect x="72" y="100" width="256" height="176" rx="22" fill="#fff" stroke="${K}" stroke-width="7"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${92 + i * 46}" y="50" width="32" height="28" rx="8" fill="${i === 4 ? '#FF9A7B' : '#fff'}" stroke="${K}" stroke-width="5"/>`).join('')}<path d="M100 299 H300" stroke="${K}" stroke-width="6" stroke-linecap="round" stroke-dasharray="26 16"/>`,
};
// m: {ch,x,y,s,eyes,mouth,arms,flip,open,blink,wave,sq}
function drawChar(el, m) {
  const c = m.ch === 'calc' ? '#BFEBD9' : '#fff';
  const sq = m.sq || 0;   // 말할 때 살짝 눌렸다 펴짐
  el.style.cssText = `left:${m.x}px;top:${m.y}px;width:${400 * m.s}px;height:${440 * m.s}px;transform-origin:50% 88%;transform:scale(${1 + sq * 0.03},${1 - sq * 0.04})`;
  el.innerHTML = `<g filter="url(#wob)" ${m.flip ? 'transform="translate(400,0) scale(-1,1)"' : ''}>${BODY[m.ch](c)}
<ellipse cx="108" cy="222" rx="24" ry="15" fill="#FF9DB5" opacity=".85"/><ellipse cx="292" cy="222" rx="24" ry="15" fill="#FF9DB5" opacity=".85"/>
${eye(m.eyes, 150, m.blink)}${eye(m.eyes, 250, m.blink)}${mouth(m.mouth, m.open || 0)}${arms(m.arms, c, m.ch, m.wave || 0)}</g>`;
}

const D = window.DATA, S = D.scenes, FPS = D.fps;
const $ = (q) => document.querySelector(q);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
function capHTML(s, t) {
  const c = s.chunks.find(c => t >= c.t0 && t < c.t1) || (t >= s.sEnd ? s.chunks[s.chunks.length - 1] : null);
  if (!c) return '';
  return c.words.map(w => `<span class="${t >= w.t ? 'on' : ''}">${w.d}</span>`).join(' ');
}
window.draw = function (t) {
  let i = S.findIndex(s => t >= s.t0 && t < s.t1); if (i < 0) i = t < S[0].t0 ? 0 : S.length - 1;
  const s = S[i], lt = Math.max(0, t - s.t0), f = Math.min(D.frames - 1, Math.round(t * FPS));
  document.body.style.background = BG[s.bg] || s.bg || BG.white;
  document.querySelectorAll('.sc').forEach((el, j) => { el.style.display = j === i ? 'block' : 'none'; });
  const sc = document.querySelectorAll('.sc')[i];
  sc.querySelectorAll('[data-d]').forEach(el => {
    const k = (lt - parseFloat(el.dataset.d)) / 0.35;
    el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `${el.dataset.tr || ''} scale(${k > 0 ? back(k) : 0})`;
  });
  sc.querySelectorAll('[data-from]').forEach(el => {
    const k = ease((lt - parseFloat(el.dataset.cd)) / 0.9);
    el.textContent = fmt(+el.dataset.from + (+el.dataset.to - +el.dataset.from) * k) + (el.dataset.suf || '');
  });
  sc.querySelectorAll('[data-bar]').forEach(el => { el.style.width = (+el.dataset.bar * ease((lt - parseFloat(el.dataset.bd)) / 0.7)) + '%'; });
  const blink = (t % 3.1) > 2.98, wave = Math.sin(t * 6.5), bob = Math.sin(t * 4.4) * 5;
  const env = (who) => (D.env[who] || [])[f] || 0;
  const hop = -Math.sin(Math.PI * clamp(lt / 0.35));
  if (D.style === 'host') {
    drawChar($('#calc'), { ch: 'calc', x: 230, y: 850 + bob + hop * 60, s: 1.55, eyes: s.eyes, mouth: s.mouth, arms: s.arms, open: env('calc'), blink, wave, sq: env('calc') });
  } else if (D.style === 'board') {
    const px = (j) => (j % 2 ? 610 : 70), k = i === 0 ? 1 : ease(lt / 0.5);
    const x = px(i - 1 < 0 ? 0 : i - 1) + (px(i) - px(i - 1 < 0 ? 0 : i - 1)) * k;
    const walk = k < 1 ? -Math.abs(Math.sin(lt * Math.PI * 6)) * 28 : 0;
    drawChar($('#calc'), { ch: 'calc', x, y: 1050 + bob + walk, s: 1.0, eyes: s.eyes, mouth: s.mouth, arms: s.arms || 'point', flip: k >= 0.5 ? i % 2 === 1 : (i - 1) % 2 === 1, open: env('calc'), blink, wave, sq: env('calc') });
  } else {
    const sp = s.who || 'calc';
    drawChar($('#mal'), { ch: 'mal', x: 50, y: 990 + bob + (sp === 'mal' ? hop * 40 : 0), s: 1.15, eyes: sp === 'mal' ? s.eyes : 'dot', mouth: 'smile', arms: sp === 'mal' ? s.arms : 'down', open: env('mal'), blink, wave, sq: env('mal') });
    drawChar($('#calc'), { ch: 'calc', x: 570, y: 990 - bob + (sp === 'calc' ? hop * 40 : 0), s: 1.15, eyes: sp === 'calc' ? s.eyes : 'dot', mouth: sp === 'calc' ? s.mouth : 'smile', arms: sp === 'calc' ? s.arms : 'down', flip: true, open: env('calc'), blink: (t % 3.7) > 3.58, wave, sq: env('calc') });
    const bb = $('#bubble'); bb.className = 'bubble ' + sp; bb.style.transform = `scale(${back(lt / 0.3)})`;
    bb.querySelector('.tx').innerHTML = capHTML(s, t);
  }
  const cap = $('#cap'); if (cap) { const h = capHTML(s, t); cap.innerHTML = h; cap.style.opacity = h ? 1 : 0; }
  $('#src').textContent = s.src ? '출처: ' + s.src : '';
  $('#prog').style.width = (100 * t / D.dur) + '%';
  $('#fade').style.opacity = clamp((t - (D.dur - 0.5)) / 0.5);
};
