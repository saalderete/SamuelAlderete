"""The view from the window: cut a wide picture of a skyline to the piece of sky the room can see.

    python make_view.py skyline.jpg          # writes ../app/room/tex/skyline.webp and prints VIEW for fx.js

The picture is drawn by direction (see SKY_FRAG in app/room/fx.js), so what matters is which angle
each of its edges sits at. Three things are measured on the source by hand and set here: the column
of the tallest spire, the row of its tip, and the row of the far waterline. Give the spire a bearing
and the tip and waterline their heights above the horizon, and the rest follows, because a level
picture of things far away is the same number of pixels per degree across and up.
The source is not kept in the repo (the README says what it is); the numbers below belong to it,
so a different picture needs its own.
Needs numpy and pillow.
"""
import os
import sys
import numpy as np
from PIL import Image

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "room", "tex", "skyline.webp"))

# measured on the source picture (4128 x 1024)
SPIRE_X, TIP_Y, WATER_Y = 2064, 57, 828
# where they sit, in degrees. Bearing 0 is straight at the back wall, negative to the left; the
# right-hand pane of the window, which is all of it a phone shows, is centred near -14.7.
SPIRE_AZ, TIP_EL, WATER_EL = -14.7, 9.2, -1.5
# the columns kept: wide enough that no place the camera can stand sees past either end
CROP_X0, CROP_X1 = 96, 3782
SCALE = 3072 / (CROP_X1 - CROP_X0)
# lights to flash on the roofs: the red ones the picture already has, and a few roofs that have none
BEACONS = [(2064, 56), (2303, 471), (2575, 334), (2776, 387), (2973, 406), (1847, 468), (1410, 445), (1126, 452)]


def main(src):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    per_deg = (WATER_Y - TIP_Y) / (TIP_EL - WATER_EL)                 # pixels per degree, both ways
    left = SPIRE_AZ - (SPIRE_X - CROP_X0) / per_deg
    width = (CROP_X1 - CROP_X0) / per_deg
    top = TIP_EL + TIP_Y / per_deg
    height = h / per_deg
    cut = im.crop((CROP_X0, 0, CROP_X1, h))
    out = cut.resize((round(cut.size[0] * SCALE), round(h * SCALE)), Image.LANCZOS)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    out.save(OUT, "WEBP", quality=86, method=6)

    # how the sky falls away above the picture: the slope of log(colour) over its top twentieth,
    # so the shader can carry each colour on upward at the rate it was already going
    a = np.asarray(cut).astype(np.float64)
    sky = np.median(a, axis=1)                                         # the sky's colour in each row
    r0, r1 = sky[:4].mean(0), sky[round(h * 0.05) - 2: round(h * 0.05) + 2].mean(0)
    fall = np.log(np.maximum(r1, 1) / np.maximum(r0, 1)) / 0.05

    print(f"{os.path.basename(OUT)}: {out.size[0]}x{out.size[1]}, {os.path.getsize(OUT) / 1e3:.0f} kB, {per_deg * SCALE:.1f} px per degree")
    print("const VIEW = {")
    print(f"  left: {left:.2f}, width: {width:.2f}, top: {top:.2f}, height: {height:.2f},        // degrees")
    print(f"  skyFall: [{fall[0]:.2f}, {fall[1]:.2f}, {fall[2]:.2f}],   // measured; see fx.js for what is used")
    print("  beacons: [" + ", ".join(f"[{(x - CROP_X0) / (CROP_X1 - CROP_X0):.4f}, {y / h:.4f}]" for x, y in BEACONS) + "],")
    print("};")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
