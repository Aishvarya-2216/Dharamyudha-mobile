#!/usr/bin/env bash
set -euo pipefail

if [[ "$#" -ne 3 ]]; then
  echo "Usage: bash tools/character/rig.sh <configured-UniRig-checkout> <cleaned.glb> <new-output-directory>" >&2
  exit 2
fi
if ! python -c 'import torch; assert torch.cuda.is_available() and torch.cuda.get_device_properties(0).total_memory >= 8_000_000_000' >/dev/null 2>&1; then
  echo "UniRig needs a CUDA-enabled PyTorch environment and a GPU with at least 8 GB of memory." >&2
  exit 1
fi
unirig="$(realpath "$1")"
input="$(realpath "$2")"
output="$(realpath -m "$3")"
mkdir -- "$output"
cd "$unirig"
bash launch/inference/generate_skeleton.sh --input "$input" --output "$output/rama-skeleton.fbx" --seed 42
bash launch/inference/generate_skin.sh --input "$output/rama-skeleton.fbx" --output "$output/rama-skin.fbx"
bash launch/inference/merge.sh --source "$output/rama-skin.fbx" --target "$input" --output "$output/rama-rigged.glb"
test -s "$output/rama-rigged.glb"
