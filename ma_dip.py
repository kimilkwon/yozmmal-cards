# 이동평균선 눌림 매수 검증: 매달 같은 돈을 모으다가, 주가가 100·150·200일선에 닿는 날에만 삽니다(긴 선일수록 더 많이).
# 같은 돈을 매달 첫 거래일에 바로 사는 적립식과 비교합니다.
# 사용법: python3 -I ma_dip.py QQQ.O 20161216 20261216 [1,2,3]
#   끝의 1,2,3 은 100·150·200일선에 닿았을 때 사는 양(한 달 적립금의 몇 배). 모아 둔 현금까지만 삽니다.
#   '닿았다' = 그날 저가가 이동평균선 이하이고, 전날 저가는 전날 이동평균선보다 위.
# 수수료·세금·배당·환율·현금 이자는 넣지 않았습니다. 시세는 네이버 증권 일별 시세(달러)입니다.
import json, sys, urllib.request
c, a, b = sys.argv[1], sys.argv[2], sys.argv[3]
mult = [float(x) for x in (sys.argv[4] if len(sys.argv) > 4 else '1,2,3').split(',')]
kind = 'foreign/item' if '.' in c else ('domestic/index' if c.isalpha() else 'domestic/item')
rows = {}
for y in range(int(a[:4]) - 1, int(b[:4]) + 1):
    u = f'https://api.stock.naver.com/chart/{kind}/{c}/day?startDateTime={y}01010000&endDateTime={y}12312359'
    for r in json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read()):
        if r['localDate'] <= b:
            rows[r['localDate']] = (r['closePrice'], r['lowPrice'])
ds = sorted(rows); cl = [rows[k][0] for k in ds]; lo = [rows[k][1] for k in ds]
ma = lambda n, i: sum(cl[i - n + 1:i + 1]) / n
i0 = next(i for i, x in enumerate(ds) if x >= a)
assert i0 >= 200, '200일선을 내려면 시작일 앞에 200거래일이 필요합니다'
months = [i0] + [i for i in range(i0 + 1, len(ds)) if ds[i][:6] != ds[i - 1][:6]]
paid = len(months)
dca_u = sum(1 / cl[i] for i in months)
cash, u, hits, spent_by = 0.0, 0.0, [0, 0, 0], [0.0, 0.0, 0.0]
ms = set(months)
for i in range(i0, len(ds)):
    if i in ms:
        cash += 1
    for k, n in enumerate((100, 150, 200)):
        if lo[i] <= ma(n, i) and lo[i - 1] > ma(n, i - 1) and cash > 0:
            amt = min(cash, mult[k]); u += amt / cl[i]; cash -= amt; hits[k] += 1; spent_by[k] += amt
last = cl[-1]
print(f'{c} {ds[i0]}({cl[i0]}) ~ {ds[-1]}({last}) | 적립 {paid}번')
print(f'적립식: {dca_u * last / paid * 100 - 100:+.1f}%')
print(f'이동평균선 매수({mult}): {(u * last + cash) / paid * 100 - 100:+.1f}% | 매수 횟수 100/150/200일선 {hits} | 쓴 돈 {[round(x, 1) for x in spent_by]} | 남은 현금 {cash:.1f}달치({cash / paid * 100:.0f}%)')
