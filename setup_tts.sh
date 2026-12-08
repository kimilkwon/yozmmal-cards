#!/bin/bash
# 릴스 음성용 Supertonic 3 모델 준비 (약 130MB, 저장소에는 넣지 않음)
set -e
cd "$(dirname "$0")"
pip install -q "sherpa-onnx==2.0.3" numpy
if [ ! -f tts_model/voice.bin ]; then
  mkdir -p tts_model
  curl -sSL -o /tmp/supertonic.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
  tar xjf /tmp/supertonic.tar.bz2 -C tts_model --strip-components=1 && rm /tmp/supertonic.tar.bz2
fi
echo "음성 모델 준비 완료"
