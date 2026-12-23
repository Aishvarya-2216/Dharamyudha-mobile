"""Generate the original tiled basalt colour map with Pillow."""
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

size = 256
rng = Random(19)
texture = Image.new('L', (size, size), 188)
pixels = list(texture.getdata())
for grid, strength in ((5, 48), (15, 27), (39, 21), (128, 17), (256, 15)):
    layer = Image.new('L', (grid, grid))
    layer.putdata([rng.randrange(256) for _ in range(grid * grid)])
    samples = layer.resize(texture.size, Image.Resampling.BICUBIC).getdata()
    pixels = [base + round((sample - 128) * strength / 128) for base, sample in zip(pixels, samples)]
texture.putdata([max(58, min(245, value)) for value in pixels])
draw = ImageDraw.Draw(texture)
for _ in range(130):
    x, y = rng.randrange(size), rng.randrange(size)
    draw.ellipse((x, y, x + rng.randrange(1, 4), y + rng.randrange(1, 3)), fill=rng.randrange(108, 163))
destination = Path(__file__).resolve().parents[1] / 'prototype-assets' / 'art' / 'basalt.webp'
texture.convert('RGB').save(destination, quality=78, method=6)
