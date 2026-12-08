#!/usr/bin/env python3
"""오늘의 한국 급상승 검색어 수집 (Google Trends 공개 RSS, 키 불필요).

사용법:  python3 collect.py
결과:    data/YYYY-MM-DD/candidates.json  (검색량 순 정렬)
"""
import datetime, json, pathlib, re, urllib.request
import xml.etree.ElementTree as ET

URL = "https://trends.google.com/trending/rss?geo=KR"
NS = {"ht": "https://trends.google.com/trending/rss"}
KST = datetime.timezone(datetime.timedelta(hours=9))


def traffic_num(s):
    m = re.match(r"([\d,]+)", s or "")
    return int(m.group(1).replace(",", "")) if m else 0


def main():
    req = urllib.request.Request(URL, headers={"User-Agent": "trend-collector"})
    root = ET.fromstring(urllib.request.urlopen(req, timeout=30).read())
    items = []
    for it in root.iter("item"):
        items.append({
            "keyword": it.findtext("title"),
            "traffic": it.findtext("ht:approx_traffic", default="", namespaces=NS),
            "published": it.findtext("pubDate"),
            "news": [
                {"title": n.findtext("ht:news_item_title", namespaces=NS),
                 "source": n.findtext("ht:news_item_source", namespaces=NS),
                 "url": n.findtext("ht:news_item_url", namespaces=NS)}
                for n in it.findall("ht:news_item", NS)
            ],
        })
    items.sort(key=lambda x: traffic_num(x["traffic"]), reverse=True)
    today = datetime.datetime.now(KST).strftime("%Y-%m-%d")
    out = pathlib.Path(__file__).parent / "data" / today
    out.mkdir(parents=True, exist_ok=True)
    (out / "candidates.json").write_text(
        json.dumps({"date": today, "source": URL, "items": items}, ensure_ascii=False, indent=2),
        encoding="utf-8")
    print(f"{today} 급상승 검색어 {len(items)}건 -> {out/'candidates.json'}")
    for i in items:
        head = i["news"][0]["title"] if i["news"] else ""
        print(f"  {i['traffic']:>8}  {i['keyword']}  | {head}")


if __name__ == "__main__":
    main()
