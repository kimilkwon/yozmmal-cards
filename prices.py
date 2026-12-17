# 종목(또는 KOSPI)의 두 날짜 종가와 등락률 보기 - 네이버 증권 공개 시세
# 사용법: python3 -I prices.py 20260601 20261216 047050 001120 KOSPI
# 장이 열려 있는 날의 값은 장중 값이니, 끝 날짜는 장이 끝난 날로 적습니다.
import json, sys, urllib.request
a, b, codes = sys.argv[1], sys.argv[2], sys.argv[3:]
for c in codes:
    kind = 'index' if c.isalpha() else 'item'
    u = f'https://api.stock.naver.com/chart/domestic/{kind}/{c}/day?startDateTime={a}0000&endDateTime={b}2359'
    d = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read())
    f, l = d[0], d[-1]
    print(c, f['localDate'], f['closePrice'], '->', l['localDate'], l['closePrice'], f"{(l['closePrice'] / f['closePrice'] - 1) * 100:+.1f}%")
