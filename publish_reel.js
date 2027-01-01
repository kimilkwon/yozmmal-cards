// 릴스 한 편을 인스타그램에 올립니다. 영상은 저장소 main에 올라가 있어야 합니다(git add -f).
// 사용법: node publish_reel.js data/reels/raureol.json            (미리보기)
//         node publish_reel.js data/reels/raureol.json --confirm  (실제 게시)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const IG_ID = '17841467256321960'; // @yozmmal
const API = 'https://graph.facebook.com/v23.0';
const RAW = 'https://raw.githubusercontent.com/kimilkwon/yozmmal-cards/main';

const [file, flag] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
if (d.posted) { console.log('이미 게시된 릴스입니다:', d.posted); process.exit(1); }
if (!d.caption) throw new Error('대본에 caption이 없습니다.');
const rel = path.relative(__dirname, path.resolve(file)).split(path.sep).join('/').replace(/\.json$/, '.mp4');
const url = `${RAW}/${rel}`;

function call(method, endpoint, params) {
  const args = ['-sS', '-m', '120', '-X', method, '-H', 'Authorization: Bearer proxy-injected', `${API}/${endpoint}`];
  for (const [k, v] of Object.entries(params || {})) args.push('--data-urlencode', `${k}=${v}`);
  if (method === 'GET') args.push('-G');
  const res = JSON.parse(execFileSync('curl', args).toString());
  if (res.error) throw new Error(`${endpoint}: ${res.error.message}`);
  return res;
}

console.log('게시 대상 릴스:', d.word, '\n영상:', url, '\n\n문구:\n' + d.caption + '\n');
if (flag !== '--confirm') { console.log('미리보기입니다. 실제로 올리려면 --confirm 을 붙이세요.'); process.exit(0); }

const container = call('POST', `${IG_ID}/media`, { media_type: 'REELS', video_url: url, caption: d.caption, share_to_feed: 'true', thumb_offset: '1500' }).id;
let status = '';
for (let i = 0; i < 60; i++) {                      // 영상 처리 대기 (최대 5분)
  const s = call('GET', container, { fields: 'status_code,status' });
  status = s.status_code;
  if (status === 'FINISHED') break;
  if (status === 'ERROR') throw new Error('영상 처리 실패: ' + (s.status || ''));
  execFileSync('sleep', ['5']);
}
if (status !== 'FINISHED') throw new Error('영상 처리가 끝나지 않았습니다: ' + status);
const t0 = Date.now();
let post = {}, link = '';
try { post = call('POST', `${IG_ID}/media_publish`, { creation_id: container }); } catch (e) {
  // 게시는 됐는데 응답만 오류(요청 한도 등)로 오는 일이 있음. 다시 올리면 중복이므로 방금 올라간 글이 있는지만 확인.
  console.error('media_publish 응답 오류:', String(e.message).split('\n')[0]);
  const last = call('GET', `${IG_ID}/media`, { fields: 'permalink,timestamp', limit: '1' }).data[0];
  if (!last || Date.parse(last.timestamp) < t0 - 60000) throw e;
  link = last.permalink;
}
if (!link) try { link = call('GET', post.id, { fields: 'permalink' }).permalink; } catch (e) {
  try { link = call('GET', `${IG_ID}/media`, { fields: 'permalink', limit: '1' }).data[0].permalink; } catch (e2) { link = '게시됨(주소 조회 실패)'; }
}
d.posted = link;
fs.writeFileSync(file, JSON.stringify(d, null, 2));
console.log('게시 완료:', link);
