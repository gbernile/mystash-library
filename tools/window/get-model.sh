#!/bin/sh
# Downloads the two language models (both Apache 2.0) into tools/window/model, and checks that they are the expected files:
# all-MiniLM-L6-v2 (80 MB) finds pairs, Gemma 4 E4B (5 GB) judges them.
set -eu
cd "$(dirname "$0")"
mkdir -p model

if [ ! -f model/onnx/model.onnx ]; then
  curl -fsSL --retry 3 -o model/onnx.tar.gz https://chroma-onnx-models.s3.amazonaws.com/all-MiniLM-L6-v2/onnx.tar.gz
  echo "913d7300ceae3b2dbc2c50d1de4baacab4be7b9380491c27fab7418616a16ec3  model/onnx.tar.gz" | sha256sum -c -
  tar xzf model/onnx.tar.gz -C model
  rm model/onnx.tar.gz
fi

if [ ! -f model/judge.gguf ]; then
  curl -fsSL --retry 3 -o model/judge.part https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf
  echo "85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87  model/judge.part" | sha256sum -c -
  mv model/judge.part model/judge.gguf
fi
