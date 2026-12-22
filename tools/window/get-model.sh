#!/bin/sh
# Downloads all-MiniLM-L6-v2 (Apache 2.0) into tools/window/model, and checks that it is the expected file.
set -eu
cd "$(dirname "$0")"
[ -f model/onnx/model.onnx ] && exit 0
mkdir -p model
curl -fsSL --retry 3 -o model/onnx.tar.gz https://chroma-onnx-models.s3.amazonaws.com/all-MiniLM-L6-v2/onnx.tar.gz
echo "913d7300ceae3b2dbc2c50d1de4baacab4be7b9380491c27fab7418616a16ec3  model/onnx.tar.gz" | sha256sum -c -
tar xzf model/onnx.tar.gz -C model
rm model/onnx.tar.gz
