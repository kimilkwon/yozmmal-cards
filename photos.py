# 저작권이 풀린 사진(CC0·퍼블릭 도메인) 후보 받기 - Openverse 공개 API
# 사용법: python3 -I photos.py "검색어(영어)" 저장폴더 [장수] [by]
# 끝에 by를 붙이면 CC BY(출처 표시 조건) 사진을 찾습니다. 쓸 때는 설명란과 CREDITS.md에 작가·라이선스를 꼭 적습니다.
# 받은 사진은 직접 열어 보고 고릅니다. list.json에 출처 주소와 라이선스가 남습니다.
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
q, out = sys.argv[1], sys.argv[2]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 6
LIC = 'by' if len(sys.argv) > 4 and sys.argv[4] == 'by' else 'cc0,pdm'
os.makedirs(out, exist_ok=True)
H = {'User-Agent': 'shorts-photo-picker/1.0'}


def get(u):
    for wait in (0, 20, 40):  # 요청이 많다고 하면(429) 쉬었다가 다시
        time.sleep(1.5 + wait)
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
    raise SystemExit('사진 검색 서비스가 요청을 잠시 받지 않습니다(429). 몇 분 뒤 다시 시도하세요.')


url = ('https://api.openverse.org/v1/images/?license=' + LIC + '&source=stocksnap,rawpixel,wikimedia,flickr&aspect_ratio=wide&page_size=20&mature=false&q='
       + urllib.parse.quote(q))
res = json.loads(get(url))['results']
got = []
for r in res:
    try:
        data = get(r['thumbnail'])
    except Exception:
        continue
    name = os.path.join(out, r['id'] + '.jpg')
    open(name, 'wb').write(data)
    got.append({'file': name, 'title': r.get('title'), 'by': r.get('creator'), 'license': r.get('license'), 'license_version': r.get('license_version'),
                'page': r.get('foreign_landing_url')})
    if len(got) >= n:
        break
json.dump(got, open(os.path.join(out, 'list.json'), 'w'), ensure_ascii=False, indent=1)
for g in got:
    print(g['file'], '|', g['license'], '|', g['by'], '|', g['title'])
