"""Run a single Rama candidate build with local files or an official demo."""
import argparse
import subprocess
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
PROJECT = TOOLS.parents[1]


def run(*command):
    subprocess.run([str(arg) for arg in command], cwd=PROJECT, check=True)


def blender(source, output, *options):
    run("blender", "-b", "-t", 2, "--python-exit-code", 1,
        "--python", TOOLS / "blender.py", "--", source, output, *options)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--input", type=Path, help="Downloaded textured GLB.")
    source.add_argument("--provider", choices=("trellis", "hunyuan"))
    parser.add_argument("--front", type=Path)
    parser.add_argument("--side", type=Path)
    parser.add_argument("--side-view", choices=("left", "right"))
    parser.add_argument("--rear", type=Path)
    parser.add_argument("--face", type=Path)
    parser.add_argument("--confirm-hunyuan-territory", action="store_true")
    parser.add_argument("--output", type=Path, required=True, help="New working directory for this candidate.")
    parser.add_argument("--rotate", type=float, default=0)
    parser.add_argument("--unirig", type=Path, help="A configured UniRig checkout in the active CUDA environment.")
    parser.add_argument("--bone-map", type=Path)
    parser.add_argument("--clip", action="append", default=[], nargs=2, metavar=("NAME", "FBX"))
    parser.add_argument("--protect", action="append", default=[], help="Retain this mesh at full resolution in the optional LOD.")
    parser.add_argument("--require-rig", action="store_true", help="Require a humanoid rig and all viewer clips.")
    args = parser.parse_args()
    if args.provider and not args.front:
        parser.error("--provider needs --front.")
    if args.clip and not args.bone_map:
        parser.error("--clip needs --bone-map.")
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    raw = args.input.resolve() if args.input else output / "generated.glb"
    if args.provider:
        generation = [sys.executable, TOOLS / "generate.py",
                      args.provider, args.front.resolve(), raw]
        for name in ("side", "rear", "face", "side_view"):
            value = getattr(args, name)
            if value is not None:
                generation.extend(("--" + name.replace("_", "-"),
                                   value.resolve() if isinstance(value, Path) else value))
        if args.confirm_hunyuan_territory:
            generation.append("--confirm-hunyuan-territory")
        run(*generation)
    run("node", TOOLS / "glb.mjs", "review", raw, output / "source-report.json")
    cleaned = output / "cleaned.glb"
    blender(raw, cleaned, "--rotate", args.rotate)
    packaged = cleaned
    if args.unirig:
        stages = output / "unirig"
        run("bash", TOOLS / "rig.sh", args.unirig.resolve(), cleaned, stages)
        packaged = stages / "rama-rigged.glb"
    if args.clip:
        retargeted = output / "retargeted.glb"
        options = ["--keep-transform", "--bone-map", args.bone_map.resolve()]
        for name, path in args.clip:
            options.extend(("--clip", name, Path(path).resolve()))
        blender(packaged, retargeted, *options)
        packaged = retargeted
    assets = output / "viewer"
    run("node", TOOLS / "glb.mjs", "optimize", packaged, assets, *args.protect)
    files = ["rama-candidate.glb"]
    if args.protect:
        files.append("rama-candidate-lod.glb")
    for name in files:
        run("node", TOOLS / "glb.mjs", "ready" if args.require_rig else "review",
            assets / name, assets / name.replace(".glb", "-validation.json"))
    print(f"Candidate files and validation reports: {assets}")


if __name__ == "__main__":
    main()
