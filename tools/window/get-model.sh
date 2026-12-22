#!/bin/sh
# Downloads the two language models (both Apache 2.0) into tools/window/model, and checks that they are the expected files:
# all-MiniLM-L6-v2 (80 MB) finds pairs. Gemma 4 26B A4B (11 GB, only with the argument "judge") reads them.
set -eu
cd "$(dirname "$0")"
mkdir -p model

if [ ! -f model/onnx/model.onnx ]; then
  curl -fsSL --retry 3 -o model/onnx.tar.gz https://chroma-onnx-models.s3.amazonaws.com/all-MiniLM-L6-v2/onnx.tar.gz
  echo "913d7300ceae3b2dbc2c50d1de4baacab4be7b9380491c27fab7418616a16ec3  model/onnx.tar.gz" | sha256sum -c -
  tar xzf model/onnx.tar.gz -C model
  rm model/onnx.tar.gz
fi

if [ "${1:-}" = judge ] && [ ! -f model/judge.gguf ]; then
  curl -fsSL --retry 3 -o model/judge.part https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF/resolve/c099eb48e663fd284577b04978a94ffccb261841/gemma-4-26B-A4B-it-UD-IQ3_S.gguf
  echo "878be93f9c238ea853b3fd1eb602637ce3cf1cddea56dc345d9a7bf2d6093e29  model/judge.part" | sha256sum -c -
  mv model/judge.part model/judge.gguf
fi
