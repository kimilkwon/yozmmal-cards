#!/usr/bin/env python3
"""대사 목록(JSON) -> 대사별 WAV. 필요: pip install "sherpa-onnx<1.13"
사용법: python3 -I tts.py <모델폴더> <lines.json> <출력폴더>   (표준출력: {id: 길이(초)})
"""
import array, json, sys, wave
import sherpa_onnx

model, lines_path, out = sys.argv[1:4]
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    vits=sherpa_onnx.OfflineTtsVitsModelConfig(
        model=f"{model}/ko_KO-kss_low.onnx", tokens=f"{model}/tokens.txt", data_dir=f"{model}/espeak-ng-data"),
    num_threads=2)))
dur = {}
for line in json.load(open(lines_path, encoding="utf-8")):
    a = tts.generate(line["say"], sid=0, speed=line.get("speed", 1.0))
    with wave.open(f"{out}/{line['id']}.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(a.sample_rate)
        w.writeframes(array.array("h", [max(-32767, min(32767, int(x * 32767))) for x in a.samples]).tobytes())
    dur[line["id"]] = len(a.samples) / a.sample_rate
print(json.dumps(dur))
