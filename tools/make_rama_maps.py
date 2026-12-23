"""Build restrained skin and cloth microdetail textures for the Rama GLB."""
from pathlib import Path
from random import Random
import os
from PIL import Image, ImageFilter

work = Path(os.environ["MPFB_WORK"])
work.mkdir(parents=True, exist_ok=True)
rng = Random(462)
n = 256
height = Image.new("L", (n, n))
height.putdata([rng.randrange(88, 168) for _ in range(n * n)])
height = height.filter(ImageFilter.GaussianBlur(.62))
values = height.load()
normals = [(128 + (values[(x-1)%n, y]-values[(x+1)%n, y])//2,
            128 + (values[x, (y-1)%n]-values[x, (y+1)%n])//2, 253)
           for y in range(n) for x in range(n)]
normal = Image.new("RGB", (n, n))
normal.putdata(normals)
normal.save(work / "micro-normal.png", optimize=True)
roughness = Image.new("L", (n, n))
roughness.putdata([169 + (value-128)//3 for value in height.get_flattened_data()])
roughness.convert("RGB").save(work / "skin-roughness.png", optimize=True)

source = os.environ.get("RAMA_SKIN_SOURCE")
if source:
    skin = Image.open(source).convert("RGB")
    skin.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    # Retain the source map's fine variation while shifting skin toward the
    # cool slate-blue in the supplied artwork and keeping warmth around the eyes and mouth.
    toned = []
    for r, g, b in skin.get_flattened_data():
        luminance = .31*r + .55*g + .14*b
        rose = max(0, r-g-21) * .29
        toned.append((min(255, round(luminance*.80+rose+7)),
                      min(255, round(luminance*.86+6)),
                      min(255, round(luminance*.98+8))))
    skin.putdata(toned)
    skin.save(work / "rama-skin.jpg", quality=90, optimize=True)
