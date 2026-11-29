"""Prepare collaborator photos for the network page.

Put any photos in assets/network/incoming/, named by slug (e.g. tom-hayward.png,
rayd-technologies.jpg). Run from the site root:

    python3 tools/network_photos.py

Each is centre-cropped to 4:5, resized to 600x750 and saved as
assets/network/<slug>.jpg, which the network page picks up automatically.
Slugs are the first field of each entry in tools/network.py.
"""
import pathlib
from PIL import Image, ImageOps

src = pathlib.Path("assets/network/incoming")
dst = pathlib.Path("assets/network")
for f in sorted(src.iterdir()):
    if f.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp", ".heic", ".tif", ".tiff"}:
        continue
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    im = ImageOps.fit(im, (600, 750), Image.LANCZOS, centering=(0.5, 0.35))
    out = dst / (f.stem.lower() + ".jpg")
    im.save(out, quality=86, optimize=True, progressive=True)
    print(f"{f.name} -> {out}")
