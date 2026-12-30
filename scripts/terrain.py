"""Extract Santa Catarina Island from Copernicus GLO-30 tile S28 W049.
Usage: python3 scripts/terrain.py path/to/Copernicus_DSM_COG_10_S28_00_W049_00_DEM.tif
Dependencies: numpy, tifffile and imagecodecs. See site/assets/terrain.txt.
"""

from pathlib import Path
import sys

import imagecodecs
import numpy as np
import tifffile

with tifffile.TiffFile(sys.argv[1]) as tile:
    page = tile.pages[0]
    assert page.tags["ModelTiepointTag"].value[3:5] == (-49.0, -27.0)
    assert page.shape == (3600, 3600)
    dem = page.asarray()[1320:3097, 1440:2401]

# The sea and Lagoa da Conceição are at 0. Lagoa do Peri is level at 2 m.
mask = dem > 0
mask[1200:1450, 200:360] &= dem[1200:1450, 200:360] != 2
mask[:, [0, -1]] = False
mask[[0, -1], :] = False

# Keep the main connected component, excluding the mainland and offshore islands.
width = dem.shape[1]
available = bytearray(mask.tobytes())
land = bytearray(len(available))
stack = [840 * width + 450]
while stack:
    pos = stack.pop()
    if available[pos]:
        available[pos] = 0
        land[pos] = 1
        stack.extend((pos - 1, pos + 1, pos - width, pos + width))

inside = np.frombuffer(land, dtype=np.uint8).reshape(dem.shape).astype(bool)
assert inside[:100].any() and inside[-100:].any() and not inside[1300, 280]
assert 500 < dem[inside].max() < 570
# Code 0 means water. Each successive level from 1 represents 2.25 m.
raster = np.where(inside, 1 + np.rint(dem / 2.25), 0).astype(np.uint8)
target = Path(__file__).resolve().parents[1] / "site/assets/floripa.png"
target.write_bytes(imagecodecs.png_encode(raster, level=9))
print(target, raster.shape, inside.sum(), dem[inside].max())
