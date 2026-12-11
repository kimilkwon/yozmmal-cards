#!/usr/bin/env python3
"""대사 목록(JSON) -> 대사별 WAV. Supertonic 3 (한국어, 목소리 10개: sid 0~9) 사용.
준비: bash setup_tts.sh   (모델 내려받기 + sherpa-onnx 설치)
사용법: python3 -I tts.py <모델폴더> <lines.json> <출력폴더>   (표준출력: {id: 길이(초)})
lines.json 항목: {"id": "m0", "say": "읽을 문장", "sid": 9, "speed": 1.0, "tempo": 1.0}
"""
import json, re, subprocess, sys, wave
import numpy as np
import sherpa_onnx as s

m, lines_path, out = sys.argv[1:4]
tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
    duration_predictor=f"{m}/duration_predictor.int8.onnx", text_encoder=f"{m}/text_encoder.int8.onnx",
    vector_estimator=f"{m}/vector_estimator.int8.onnx", vocoder=f"{m}/vocoder.int8.onnx",
    tts_json=f"{m}/tts.json", unicode_indexer=f"{m}/unicode_indexer.bin", voice_style=f"{m}/voice.bin"), num_threads=2)))
SR = 44100
STEPS = 16          # 기본 5보다 높여 음질을 올림
SHORT_SYLL = 5      # 이 글자 수 이하의 짧은 외침은 너무 빨리 읽히므로 늘려 줌
TARGET = 0.25       # 짧은 외침의 글자당 목표 길이(초)


def trim(x, lead=0.06, tail=0.22):
    """앞뒤 무음을 잘라 내고 일정한 여백만 남김."""
    idx = np.where(np.abs(x) > 0.02)[0]
    if not len(idx):
        return x, 0.0
    a, b = max(0, idx[0] - int(lead * SR)), min(len(x), idx[-1] + int(tail * SR))
    return x[a:b], (idx[-1] - idx[0]) / SR


def stretch(x, factor, tmp):
    """음높이는 그대로 두고 길이만 늘림."""
    src, dst = f"{tmp}/_in.wav", f"{tmp}/_out.wav"
    save(src, x)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", FILTER.format(1 / factor), dst], check=True)
    with wave.open(dst) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32767


def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


has_rb = "rubberband" in subprocess.run(["ffmpeg", "-hide_banner", "-filters"], capture_output=True, text=True).stdout
FILTER = "rubberband=tempo={:.4f}:formant=preserved" if has_rb else "atempo={:.4f}"
dur = {}
for line in json.load(open(lines_path, encoding="utf-8")):
    g = s.GenerationConfig()
    g.sid = int(line.get("sid", 0)); g.speed = float(line.get("speed", 1.0)); g.extra = {"lang": "ko"}
    raw = bool(line.get("raw"))                          # raw: 늘리기·빨리 감기 없이 엔진이 낸 소리 그대로(더 자연스러움)
    g.num_steps = 32 if raw else STEPS
    x, voiced = trim(np.array(tts.generate(line["say"], g).samples, dtype=np.float32))
    syll = len(re.findall("[가-힣]", line["say"]))
    rate = voiced / syll if syll and voiced else 1
    if raw:
        pass
    elif syll <= SHORT_SYLL and rate < TARGET * 0.85:      # 짧은 외침: 넉넉하게 늘림
        x = stretch(x, min(2.2, TARGET / rate), out)
        x, voiced = trim(x)
    elif rate < 0.15:                                    # 급하게 읽힌 문장: 보통 말 속도로
        x = stretch(x, min(1.4, 0.17 / rate), out)
        x, voiced = trim(x)
    tempo = float(line.get("tempo", 1.0))                # 마지막에 전체 빠르기 조절(음높이 유지). 1.3 = 1.3배 빠르게
    if not raw and abs(tempo - 1.0) > 0.01:
        x = stretch(x, 1.0 / tempo, out)
        x, voiced = trim(x)
    save(f"{out}/{line['id']}.wav", x)
    dur[line["id"]] = len(x) / SR
    print(f"{line['id']:7} sid{g.sid} {syll:2}자 {voiced:.2f}s  {line['say']}", file=sys.stderr)
print(json.dumps(dur))
