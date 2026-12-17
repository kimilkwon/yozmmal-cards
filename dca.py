# 적립식 매수 검증: 매달 첫 거래일 종가에 같은 금액을 사는 것과, 같은 돈을 첫날 한 번에 사는 것을 비교합니다.
# 사용법: python3 -I dca.py KOSPI 20161216 20261216
# 수수료·세금·배당·예금 이자는 넣지 않았습니다. 시세는 네이버 증권 일별 종가입니다.
import json, sys, urllib.request
c, a, b = sys.argv[1], sys.argv[2], sys.argv[3]
kind = 'index' if c.isalpha() else 'item'
seen = {}
for y in range(int(a[:4]), int(b[:4]) + 1):
    u = f'https://api.stock.naver.com/chart/domestic/{kind}/{c}/day?startDateTime={y}01010000&endDateTime={y}12312359'
    for r in json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read()):
        if a <= r['localDate'] <= b:
            seen[r['localDate']] = r['closePrice']
ds = sorted(seen); px = [seen[k] for k in ds]
buys = [0] + [i for i in range(1, len(ds)) if ds[i][:6] != ds[i - 1][:6]]  # 첫날과 매달 첫 거래일
if ds[buys[-1]][:6] == ds[-1][:6] and len(buys) > 1 and buys[-1] != 0 and ds[0][6:] != '01':
    buys = buys[:-1]  # 마지막 달은 한 달이 다 차지 않으니 뺍니다
n = len(buys); units = sum(1 / px[i] for i in buys); last = px[-1]
avg = n / units
dca = units * last / n - 1; lump = last / px[0] - 1
# 가는 길: 평가 손실이 가장 컸던 때
def worst(series):
    return min(series, key=lambda t: t[1])
dser, lser, u, k = [], [], 0.0, 0
for i in range(len(ds)):
    if k < n and buys[k] == i:
        u += 1 / px[i]; k += 1
    dser.append((ds[i], u * px[i] / k - 1)); lser.append((ds[i], px[i] / px[0] - 1))
print(f'{c} {ds[0]}({px[0]}) ~ {ds[-1]}({last}) | {n}번 매수')
print(f'적립식 {dca * 100:+.1f}% (평균 매수가 {avg:.2f}) | 한 번에 {lump * 100:+.1f}%')
print('적립식 가장 나빴던 때', worst(dser), '| 한 번에 가장 나빴던 때', worst(lser))
