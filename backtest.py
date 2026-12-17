# 골든크로스 매매 검증: 단기 이동평균선이 장기선을 위로 뚫은 날 종가에 사고, 아래로 뚫은 날 종가에 팝니다.
# 사용법: python3 -I backtest.py KOSPI 20161216 20261216 [단기 20] [장기 60]
# 수수료·세금·배당은 넣지 않았습니다. 시세는 네이버 증권 일별 종가입니다.
import json, sys, urllib.request
c, a, b = sys.argv[1], sys.argv[2], sys.argv[3]
s = int(sys.argv[4]) if len(sys.argv) > 4 else 20
l = int(sys.argv[5]) if len(sys.argv) > 5 else 60
kind = 'index' if c.isalpha() else 'item'
seen = {}
for y in range(int(a[:4]) - 1, int(b[:4]) + 1):  # 이동평균을 내려고 한 해 앞부터 받습니다
    u = f'https://api.stock.naver.com/chart/domestic/{kind}/{c}/day?startDateTime={y}01010000&endDateTime={y}12312359'
    for r in json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read()):
        if r['localDate'] <= b:
            seen[r['localDate']] = r['closePrice']
ds = sorted(seen); px = [seen[k] for k in ds]
ma = lambda n, i: sum(px[i - n + 1:i + 1]) / n
i0 = next(i for i, x in enumerate(ds) if x >= a)
cash, pos, trades = 1.0, False, []
for i in range(max(i0, l), len(ds)):
    up, was = ma(s, i) > ma(l, i), ma(s, i - 1) > ma(l, i - 1)
    if not pos and up and not was:
        pos, buy, bd = True, px[i], ds[i]
    elif pos and not up and was:
        pos = False; cash *= px[i] / buy; trades.append((bd, ds[i], px[i] / buy))
if pos:
    cash *= px[-1] / buy; trades.append((bd, ds[-1] + '(보유 중)', px[-1] / buy))
for t in trades:
    print(t[0], '->', t[1], f'{t[2] * 100 - 100:+.1f}%')
print(f'{c} {ds[i0]}({px[i0]}) ~ {ds[-1]}({px[-1]}) 이동평균 {s}/{l}')
print(f'골든크로스 매매 {cash * 100 - 100:+.1f}% | 그냥 보유 {px[-1] / px[i0] * 100 - 100:+.1f}% | 거래 {len(trades)}회, 이익 {sum(t[2] > 1 for t in trades)}회')
