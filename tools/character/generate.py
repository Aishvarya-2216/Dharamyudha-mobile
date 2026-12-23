"""Call the public Gradio endpoints without credentials or retries."""
import argparse
import json
import os
import shutil
import struct
from pathlib import Path

# Configure anonymous Hub requests before the client imports its constants.
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"

from gradio_client import Client, handle_file
from PIL import Image


def require_textured_glb(path):
    with path.open("rb") as stream:
        magic, version, total, size, chunk = struct.unpack("<5I", stream.read(20))
        if (magic, version, total, chunk) != (0x46546C67, 2, path.stat().st_size, 0x4E4F534A):
            raise ValueError("Demo output is not a complete GLB 2.0 file.")
        document = json.loads(stream.read(size))
    if not document.get("images") or not any(
        "baseColorTexture" in material.get("pbrMetallicRoughness", {})
        for material in document.get("materials", [])
    ):
        raise ValueError("Demo output has no mapped base-color texture.")


def trellis(args):
    client = Client("https://microsoft-trellis-2.hf.space")
    with Image.open(args.front) as image:
        transparent = "A" in image.getbands() and image.getchannel("A").getextrema()[0] < 255
    image = args.front
    if not transparent:
        result = client.predict(handle_file(str(image)), api_name="/preprocess_image")
        image = result["path"] if isinstance(result, dict) else result
    if not isinstance(image, (str, Path)) or not Path(image).is_file():
        raise RuntimeError("TRELLIS.2 image preprocessing did not return a local image file.")
    return client.predict(
        image=handle_file(str(image)), seed=args.seed, resolution=args.resolution,
        decimation_target=220000, texture_size=2048, api_name="/generate_glb",
    )


def hunyuan(args):
    client = Client("https://tencent-hunyuan3d-2-1.hf.space")
    # The demo labels side inputs subject-left and subject-right.
    images = {"image": handle_file(str(args.front))}
    if args.rear or args.side:
        images = {
            "image": None,
            "mv_image_front": handle_file(str(args.front)),
            "mv_image_back": handle_file(str(args.rear)) if args.rear else None,
            f"mv_image_{args.side_view}": handle_file(str(args.side)) if args.side else None,
        }
    shape, textured, *_ = client.predict(
        **images, steps=30, seed=args.seed, octree_resolution=384,
        randomize_seed=False, api_name="/generation_all",
    )
    if not textured:
        raise RuntimeError("Hunyuan did not return a textured result.")
    textured_path = Path(textured)
    if textured_path.suffix.lower() == ".glb":
        return textured_path
    _, glb = client.predict(
        file_out=handle_file(shape) if shape else None, file_out2=handle_file(textured),
        file_type="glb", reduce_face=False, export_texture=True, api_name="/on_export_click",
    )
    return glb


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("provider", choices=("trellis", "hunyuan"))
    parser.add_argument("front", type=Path, help="Full-body front reference. No concept substitutes.")
    parser.add_argument("output", type=Path)
    parser.add_argument("--side", type=Path, help="Single subject side view for Hunyuan.")
    parser.add_argument("--side-view", choices=("left", "right"))
    parser.add_argument("--rear", type=Path)
    parser.add_argument("--face", type=Path, help="Face reference retained for visual QA only.")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--resolution", choices=("512", "1024", "1536"), default="1024")
    parser.add_argument("--confirm-hunyuan-territory", action="store_true")
    args = parser.parse_args()
    for image in (args.front, args.side, args.rear, args.face):
        if image is not None and not image.is_file():
            parser.error(f"Missing image: {image}")
    if args.output.suffix.lower() != ".glb" or args.output.exists():
        parser.error("Specify a new .glb output path.")
    if args.side and not args.side_view:
        parser.error("--side requires --side-view left or right.")
    if args.provider == "hunyuan" and not args.confirm_hunyuan_territory:
        parser.error("Confirm the Hunyuan 2.1 license permits inference and comparison in your territory.")
    # Gradio may use a saved HF token by default. Explicitly run anonymously.
    try:
        result = Path(trellis(args) if args.provider == "trellis" else hunyuan(args))
        require_textured_glb(result)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(result, args.output)
    except Exception as error:
        raise SystemExit(f"{args.provider} failed: {error}") from error
    print(args.output)


if __name__ == "__main__":
    main()
