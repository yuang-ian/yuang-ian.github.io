#!/bin/bash

# Usage: ./tools/render_progressions.sh [scene ...]
#   ./tools/render_progressions.sh                     # renders the default scene
#   ./tools/render_progressions.sh bicycle             # one scene
#   ./tools/render_progressions.sh train bicycle room  # several, in sequence
#
# Run from the evogs/ directory (paths below are relative to it).

# Configuration
SCENES=("${@:-train}")
ROOT_DIR="/Volumes/research-backup/3dgs-models/progressive_rendering"
OUT_DIR="static/videos"

# Ensure output directory exists
mkdir -p "${OUT_DIR}"

# Use a space-separated list of "folder|Label" pairs for macOS Bash compatibility
CONFIGS=("lapis|LapisGS" "evogs|Ours")

for SCENE in "${SCENES[@]}"; do
BASE_DIR="${ROOT_DIR}/${SCENE}"

if [ ! -d "${BASE_DIR}" ]; then
    echo "⚠️  Skipping '${SCENE}': not found under ${ROOT_DIR}"
    echo "    Available: $(ls "${ROOT_DIR}" 2>/dev/null | tr '\n' ' ')"
    echo ""
    continue
fi

# Loop through each configuration to generate individual videos
for config in "${CONFIGS[@]}"; do
    # Extract the method and label using string manipulation
    method="${config%%|*}"
    label="${config##*|}"

    list_file="${method}_list_${SCENE}.txt"
    filter_file="${list_file}.vf.txt"
    out_video="${OUT_DIR}/${method}_progressive_${SCENE}.mp4"

    echo "========================================"
    echo "🎬 Processing ${label} for scene: ${SCENE}"
    echo "========================================"

    # 1. Generate FFmpeg concat list and filter file
    python3 tools/sync_progressive_videos.py \
        --csv "${BASE_DIR}/${method}/progressive_sweep/budgets.csv" \
        --frame-tmpl "${BASE_DIR}/${method}/progressive_sweep/budget_%03d/test/ours_30000/renders/00000.png" \
        --segment-secs 4 4 4 --hold-secs 1.5 \
        --annotate --psnr --method-label "${label}" \
        --out "${list_file}" || { echo "❌ ${label}/${SCENE} failed; skipping scene."; continue 2; }

    # 2. Render video (Added crop filter to ensure even dimensions)
    ffmpeg -f concat -safe 0 -i "${list_file}" \
        -vf "$(cat ${filter_file}),crop=trunc(iw/2)*2:trunc(ih/2)*2" \
        -r 30 -c:v libx264 -pix_fmt yuv420p -crf 18 -y \
        "${out_video}"

    echo "✅ Saved to ${out_video}"
    echo ""
done

# 3. Combine into a side-by-side comparison
echo "========================================"
echo "🎬 Stacking videos side-by-side for scene: ${SCENE}"
echo "========================================"

vid1="${OUT_DIR}/lapis_progressive_${SCENE}.mp4"
vid2="${OUT_DIR}/evogs_progressive_${SCENE}.mp4"
out_comparison="${OUT_DIR}/comparison_progressive_${SCENE}.mp4"

ffmpeg -i "${vid1}" -i "${vid2}" \
    -filter_complex "[0:v][1:v]hstack=inputs=2[v]" \
    -map "[v]" -c:v libx264 -pix_fmt yuv420p -crf 18 -y \
    "${out_comparison}"

echo "✅ Saved comparison to ${out_comparison}"
echo ""

done
