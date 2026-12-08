#!/usr/bin/env python3
"""대사 목록(JSON) -> 대사별 WAV. Supertonic 3 (한국어, 목소리 10개: sid 0~9) 사용.
준비: bash setup_tts.sh   (모델 내려받기 + sherpa-onnx 설치)
사용법: python3 -I tts.py <모델폴더> <lines.json> <출력폴더>   (표준출력: {id: 길이(초)})
lines.json 항목: {"id": "m0", "say": "읽을 문장", "sid": 9, "speed": 1.0}
"""
import json, sys, wave
import numpy as np
import sherpa_onnx as s

m, lines_path, out = sys.argv[1:4]
tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(
    duration_predictor=f"{m}/duration_predictor.int8.onnx", text_encoder=f"{m}/text_encoder.int8.onnx",
    vector_estimator=f"{m}/vector_estimator.int8.onnx", vocoder=f"{m}/vocoder.int8.onnx",
    tts_json=f"{m}/tts.json", unicode_indexer=f"{m}/unicode_indexer.bin", voice_style=f"{m}/voice.bin"), num_threads=2)))
dur = {}
for line in json.load(open(lines_path, encoding="utf-8")):
    g = s.GenerationConfig()
    g.sid = int(line.get("sid", 0)); g.speed = float(line.get("speed", 1.0)); g.extra = {"lang": "ko"}
    a = tts.generate(line["say"], g)
    x = np.clip(np.array(a.samples), -1, 1)
    with wave.open(f"{out}/{line['id']}.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(a.sample_rate)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    dur[line["id"]] = len(x) / a.sample_rate
print(json.dumps(dur))
