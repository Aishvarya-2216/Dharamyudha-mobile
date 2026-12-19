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
    skin = skin.point(
        [round(255 * ((index / 255) ** 1.23) * .86) for index in range(256)]
        + [round(255 * ((index / 255) ** 1.24) * .74) for index in range(256)]
        + [round(255 * ((index / 255) ** 1.14) * .71) for index in range(256)]
    )
    skin.save(work / "rama-skin.jpg", quality=90, optimize=True)
