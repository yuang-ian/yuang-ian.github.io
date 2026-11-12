#!/usr/bin/env python3
"""
Build the per-scene results shown on the project page.

Reads the aggregated per-scene result files of the five methods
(<results_dir>/{vanilla,single,l3gs,lapis,hac_asymm}_results_aggregated_test.json,
each {dataset: {scene: {res<r>: {PSNR, SSIM, LPIPS, model_size[, memory_size]}}}})
and writes static/data/per_scene_results.json, which the interactive
scatter in index.html reads.

Level L0..L3 is res8, res4, res2, res1, each evaluated at its own resolution.
Storage is model_size (MB); memory is memory_size for LiftGS and equals
storage for the other methods. These are the files behind Table 1 of the
paper; the scenes are the 20 benchmark scenes (Mip-NeRF360 without stump).

Usage
    python tools/build_results.py --results-dir ~/Documents/PhD/3DGS/wavelet-gs/results_dir
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent

DATASETS = [
    ("nerf_synthetic", "Blender", ["chair", "drums", "ficus", "hotdog", "lego", "materials", "mic", "ship"]),
    ("360", "Mip-NeRF360", ["bicycle", "bonsai", "counter", "flowers", "garden", "kitchen", "room", "treehill"]),
    ("tandt", "Tanks&Temples", ["train", "truck"]),
    ("db", "Deep Blending", ["drjohnson", "playroom"]),
]
METHODS = [  # (name on the page, results file prefix)
    ("Monolithic", "vanilla"),
    ("Single", "single"),
    ("L3GS", "l3gs"),
    ("LapisGS", "lapis"),
    ("LiftGS", "hac_asymm"),
]
RES = ["res8", "res4", "res2", "res1"]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--results-dir", type=Path, required=True)
    ap.add_argument("--out-dir", type=Path, default=HERE / "static" / "data")
    args = ap.parse_args()

    values, missing = {}, []
    for name, prefix in METHODS:
        src = json.loads((args.results_dir.expanduser() / f"{prefix}_results_aggregated_test.json").read_text())
        values[name] = {}
        for ds, _, scenes in DATASETS:
            for sc in scenes:
                levels = []
                for r in RES:
                    e = src.get(ds, {}).get(sc, {}).get(r)
                    if not e:
                        missing.append(f"{name} {ds}/{sc}/{r}")
                        levels.append(None)
                        continue
                    storage = e["model_size"]
                    levels.append({
                        "psnr": round(e["PSNR"], 3), "ssim": round(e["SSIM"], 4), "lpips": round(e["LPIPS"], 4),
                        "storage": round(storage, 2), "memory": round(e.get("memory_size", storage), 2),
                    })
                values[name][sc] = levels
    if missing:
        print(f"WARNING: {len(missing)} missing entries, e.g. {missing[:5]}")

    out = {
        "levels": ["L0", "L1", "L2", "L3"],
        "datasets": [{"key": k, "name": n, "scenes": s} for k, n, s in DATASETS],
        "methods": [m for m, _ in METHODS],
        "values": values,
    }
    args.out_dir.mkdir(parents=True, exist_ok=True)
    (args.out_dir / "per_scene_results.json").write_text(json.dumps(out, separators=(",", ":")))
    print(f"Wrote {args.out_dir}/per_scene_results.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
