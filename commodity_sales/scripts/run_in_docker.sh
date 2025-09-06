#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"/..
IMAGE=commodity-sales:py311
docker build -t "$IMAGE" .
docker run --rm -v "$PWD/data:/app/data" -v "$PWD/models:/app/models" "$IMAGE"
