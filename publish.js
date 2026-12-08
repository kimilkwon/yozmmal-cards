// 카드뉴스 한 주제(5장)를 인스타그램에 여러 장 게시물로 올립니다.
// 사용법: node publish.js data/2026-12-08 01_raureol            (미리보기만: 주소와 문구 출력)
//         node publish.js data/2026-12-08 01_raureol --confirm  (실제 게시)
// 토큰은 환경의 네트워크 시크릿이 graph.facebook.com 요청에 자동으로 넣습니다. 코드에 넣지 마세요.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const IG_ID = '17841467256321960'; // @yozmmal
const API = 'https://graph.facebook.com/v23.0';
const RAW = 'https://raw.githubusercontent.com/kimilkwon/yozmmal-cards/main';

const [dir, slug, flag] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(path.join(dir, 'cards.json'), 'utf8'));
const topic = data.topics.find(t => t.slug === slug);
if (!topic) throw new Error('주제를 찾을 수 없습니다: ' + slug);
if (topic.posted) { console.log('이미 게시된 주제입니다:', topic.posted); process.exit(1); }
const rel = path.relative(__dirname, path.resolve(dir)).split(path.sep).join('/');
const urls = [1, 2, 3, 4, 5].map(i => `${RAW}/${rel}/cards/${slug}_${i}.jpg`);

// 세션의 프록시를 그대로 타도록 curl을 사용합니다.
function call(method, endpoint, params) {
  const args = ['-sS', '-m', '60', '-X', method, '-H', 'Authorization: Bearer proxy-injected', `${API}/${endpoint}`];
  for (const [k, v] of Object.entries(params || {})) args.push('--data-urlencode', `${k}=${v}`);
  if (method === 'GET') args.push('-G');
  const res = JSON.parse(execFileSync('curl', args).toString());
  if (res.error) throw new Error(`${endpoint}: ${res.error.message}`);
  return res;
}

console.log('게시 대상:', topic.word, '\n이미지:\n ' + urls.join('\n ') + '\n\n문구:\n' + topic.caption + '\n');
if (flag !== '--confirm') { console.log('미리보기입니다. 실제로 올리려면 --confirm 을 붙이세요.'); process.exit(0); }

const children = urls.map(u => call('POST', `${IG_ID}/media`, { image_url: u, is_carousel_item: 'true' }).id);
const carousel = call('POST', `${IG_ID}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: topic.caption }).id;
for (let i = 0; i < 20; i++) {                      // 컨테이너 준비될 때까지 대기
  const s = call('GET', carousel, { fields: 'status_code' }).status_code;
  if (s === 'FINISHED') break;
  if (s === 'ERROR') throw new Error('컨테이너 처리 실패');
  execFileSync('sleep', ['3']);
}
const post = call('POST', `${IG_ID}/media_publish`, { creation_id: carousel });
const link = call('GET', post.id, { fields: 'permalink' }).permalink;
topic.posted = link;
fs.writeFileSync(path.join(dir, 'cards.json'), JSON.stringify(data, null, 2));
console.log('게시 완료:', link);
