# 요즘말 통역소 (@yozmmal) 카드뉴스 제작 도구

윗세대를 위한 MZ 유행어 해설 채널의 카드뉴스를 만들고 올리는 스크립트입니다.

| 파일 | 하는 일 | 실행 |
|---|---|---|
| `collect.py` | Google Trends 한국 급상승 검색어 수집 | `python3 collect.py` |
| `render.js` | `cards.json` → 카드 JPG 15장 (1080×1350) | `node render.js data/날짜` |
| `publish.js` | 한 주제(5장)를 인스타그램에 게시 | `node publish.js data/날짜 주제 --confirm` |
| `profile.js` | 프로필 이미지 생성 | `node profile.js` |
| `reel.js`, `tts.py` | 단톡방 상황극 릴스 생성 (음성 모델은 저장소에 없음) | `node reel.js data/날짜/reel_*.json` |

- 카드 문안은 `data/날짜/cards.json`에서 고칩니다.
- 게시 전에 뜻·유래를 사람이 확인합니다. `publish.js`는 `--confirm` 없이는 미리보기만 합니다.
- 인스타 토큰은 저장소에 넣지 않습니다. 클라우드 환경의 네트워크 시크릿으로 주입됩니다.
- 글꼴: Pretendard (SIL Open Font License).
