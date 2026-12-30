// 계산이 만화(여러 장)를 인스타그램에 넘겨 보는 게시물로 올립니다.
// 사용법: node publish_toon.js data/toon/파일.json            (미리보기만: 주소와 문구 출력)
//         node publish_toon.js data/toon/파일.json --confirm  (실제 게시)
// 대본에 caption이 있어야 하고, 완성 JPG(파일_01.jpg …)가 main에 푸시돼 있어야 합니다(주소가 main 기준).
// 토큰은 환경의 네트워크 시크릿이 graph.facebook.com 요청에 자동으로 넣습니다. 코드에 넣지 마세요.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const IG_ID = '17841467256321960'; // @yozmmal
const API = 'https://graph.facebook.com/v23.0';
const RAW = 'https://raw.githubusercontent.com/kimilkwon/yozmmal-cards/main';

const [file, flag] = process.argv.slice(2);
const src = path.resolve(file);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
if (d.posted) { console.log('이미 게시된 편입니다:', d.posted); process.exit(1); }
if (!d.caption) throw new Error('대본에 caption이 없습니다.');
const n = (d.pages || d.cuts).length;
if (n < 2 || n > 20) throw new Error('장 수는 2~20장이어야 합니다: ' + n);
const base = path.join(path.dirname(src), path.basename(src, '.json'));
const rel = path.relative(__dirname, base).split(path.sep).join('/');
const names = Array.from({ length: n }, (_, i) => `_${String(i + 1).padStart(2, '0')}.jpg`);
for (const s of names) if (!fs.existsSync(base + s)) throw new Error('완성 JPG가 없습니다: ' + base + s);
const urls = names.map(s => `${RAW}/${rel}${s}`);

// 세션의 프록시를 그대로 타도록 curl을 사용합니다.
function call(method, endpoint, params) {
  const args = ['-sS', '-m', '60', '-X', method, '-H', 'Authorization: Bearer proxy-injected', `${API}/${endpoint}`];
  for (const [k, v] of Object.entries(params || {})) args.push('--data-urlencode', `${k}=${v}`);
  if (method === 'GET') args.push('-G');
  const res = JSON.parse(execFileSync('curl', args).toString());
  if (res.error) throw new Error(`${endpoint}: ${res.error.message}`);
  return res;
}

console.log(`게시 대상: ${path.basename(src)} (${n}장)\n이미지:\n ` + urls.join('\n ') + '\n\n문구:\n' + d.caption + '\n');
if (flag !== '--confirm') { console.log('미리보기입니다. 실제로 올리려면 --confirm 을 붙이세요.'); process.exit(0); }

// main에 올라간 그림이 방금 만든 것과 같은지 확인합니다(푸시 전이면 게시하지 않음).
for (let i = 0; i < n; i++) {
  const size = Number(execFileSync('curl', ['-sSL', '-m', '60', '-o', '/dev/null', '-w', '%{size_download}', urls[i]]).toString());
  if (size !== fs.statSync(base + names[i]).size) throw new Error('main의 그림이 로컬과 다릅니다(푸시 확인 필요): ' + urls[i]);
}
const children = urls.map(u => call('POST', `${IG_ID}/media`, { image_url: u, is_carousel_item: 'true' }).id);
const carousel = call('POST', `${IG_ID}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: d.caption }).id;
for (let i = 0; i < 20; i++) {                      // 컨테이너 준비될 때까지 대기
  const s = call('GET', carousel, { fields: 'status_code' }).status_code;
  if (s === 'FINISHED') break;
  if (s === 'ERROR') throw new Error('컨테이너 처리 실패');
  execFileSync('sleep', ['3']);
}
const t0 = Date.now();
let post = {}, link = '';
try { post = call('POST', `${IG_ID}/media_publish`, { creation_id: carousel }); } catch (e) {
  // 두 번(12/30, 12/31) 게시는 됐는데 여기서 오류가 났음. 다시 올리면 중복이므로, 방금 올라간 글이 있는지만 확인.
  console.error('media_publish 응답 오류:', String(e.message).split('\n')[0]);
  const last = call('GET', `${IG_ID}/media`, { fields: 'permalink,timestamp', limit: '1' }).data[0];
  if (!last || Date.parse(last.timestamp) < t0 - 60000) throw e;   // 올라간 글이 없으면 실패로 처리
  link = last.permalink;
}
if (!link) try { link = call('GET', post.id, { fields: 'permalink' }).permalink; } catch (e) {   // 게시는 끝났으니 주소 조회 실패로 멈추지 않음(다시 올리면 중복)
  try { link = call('GET', `${IG_ID}/media`, { fields: 'permalink', limit: '1' }).data[0].permalink; } catch (e2) { link = '게시됨(주소 조회 실패: ' + e.message + ')'; }
}
d.posted = link;
fs.writeFileSync(src, JSON.stringify(d, null, 2) + '\n');
console.log('게시 완료:', link);
