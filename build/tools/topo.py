"""Contour and halftone art for the 'topo' panels (join page, news page).
The contours are the magnetic scalar potential a few lattice spacings above a square
artificial spin ice array in a domain state: each island is a dipole, modelled as a pair
of opposite magnetic charges at its ends. The field is periodic in y so the art tiles."""
import numpy as np, os, math
from scipy import ndimage as ndi
from skimage import measure
from PIL import Image, ImageDraw

OUTD = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "site", "assets", "topo")
os.makedirs(OUTD, exist_ok=True)
BLUE = "#3f5fd6"
rng = np.random.default_rng(7)

# lattice: N x M vertices, spacing a; horizontal and vertical islands of length 0.8a
a, N, M = 1.0, 30, 20                         # x extent 30a, y period 20a
Wd, Hd = N * a, M * a
# domain state: smooth random fields decide the island orientations (big domains, some walls)
dx = ndi.gaussian_filter(rng.standard_normal((M, N)), 3, mode="wrap")
dy = ndi.gaussian_filter(rng.standard_normal((M, N)), 3, mode="wrap")
charges = []
L = .8 * a
for j in range(M):
    for i in range(N):
        x, y = (i + .5) * a, j * a                      # horizontal island centred on the edge
        s = 1 if dx[j, i] > 0 else -1
        charges += [(x + s * L / 2, y, 1), (x - s * L / 2, y, -1)]
        x, y = i * a, (j + .5) * a                      # vertical island
        s = 1 if dy[j, i] > 0 else -1
        charges += [(x, y + s * L / 2, 1), (x, y - s * L / 2, -1)]
Q = np.array(charges)

# potential on a grid at height z above the array, with periodic images in y
gx, gy = 600, 400
X, Y = np.meshgrid(np.linspace(0, Wd, gx), np.linspace(0, Hd, gy, endpoint=False))
z = 1.6 * a
phi = np.zeros_like(X)
for shift in (-Hd, 0, Hd):
    for qx, qy, q in Q:
        phi += q / np.sqrt((X - qx) ** 2 + (Y - qy - shift) ** 2 + z * z)
phi = ndi.gaussian_filter(phi, 1.2, mode="wrap")
phi /= np.abs(phi).max()

# contours -> SVG (1600 x 1067 px viewBox), tiling vertically
VW, VH = 1600, round(1600 * Hd / Wd)
sx, sy = VW / (gx - 1), VH / gy
levels = np.linspace(-.9, .9, 15)
paths, labels = [], []
phw = np.vstack([phi, phi[:1]])                          # close the period for contouring
for k, lv in enumerate(levels):
    for c in measure.find_contours(phw, lv):
        if len(c) < 12: continue
        # split where the contour runs along the left/right edge of the grid
        seg, segs = [], []
        for p in np.vstack([c[::2], c[-1:]]):          # keep the end point so tiles join
            if p[1] < 1.5 or p[1] > gx - 2.5:
                if len(seg) > 4: segs.append(seg)
                seg = []
            else: seg.append((p[1] * sx, p[0] * sy))
        if len(seg) > 4: segs.append(seg)
        for sg in segs: paths.append("M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in sg))
        if len(c) > 160 and abs(lv) > .05 and rng.random() < .35:            # a few height labels, as on a survey map
            m = len(c) // 2; (y0, x0), (y1, x1) = c[m], c[m + 4]
            ang = math.degrees(math.atan2((y1 - y0) * sy, (x1 - x0) * sx))
            if ang > 90: ang -= 180
            if ang < -90: ang += 180
            labels.append((x0 * sx, y0 * sy, ang, f"{abs(lv) * 2.4:.2f}".rstrip("0").rstrip(".")))
svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VW} {VH}" preserveAspectRatio="xMidYMin slice">',
       f'<g fill="none" stroke="{BLUE}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">']
svg += [f'<path d="{d}"/>' for d in paths]
svg.append('</g>')
svg.append('</svg>')
open(f"{OUTD}/contours.svg", "w").write("\n".join(svg))

# halftone fade: coarse, irregular dots growing downward into solid blue
HW, HH, cell = 1600, 640, 9
im = Image.new("RGBA", (HW, HH), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
noise = ndi.gaussian_filter(rng.standard_normal((HH // cell + 2, HW // cell + 2)), 2.2)
noise /= np.abs(noise).max()
r, g, b = int(BLUE[1:3], 16), int(BLUE[3:5], 16), int(BLUE[5:7], 16)
for j in range(HH // cell + 1):
    t = j / (HH / cell)                                   # 0 at top, 1 at bottom
    for i in range(HW // cell + 1):
        v = t ** 2.1 + .3 * noise[j, i] * min(1, t * 2.5) + rng.normal(0, .06) - .04
        if v <= .06: continue
        rad = cell * .78 * min(1.25, math.sqrt(max(v, 0)))
        cx = i * cell + cell / 2 + rng.normal(0, .9); cy = j * cell + cell / 2 + rng.normal(0, .9)
        d.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(r, g, b, 255))
im.save(f"{OUTD}/halftone.png", optimize=True)
print("topo:", len(paths), "contours,", len(labels), "labels")

# field for the live canvas: 150 x 100 samples spanning the SVG box (x inclusive, y periodic), 8-bit
import base64
fw, fh = 150, 100
ry = np.arange(fh) * gy / fh; rx = np.arange(fw) * (gx - 1) / (fw - 1)
RY, RX = np.meshgrid(ry, rx, indexing="ij")
samp = ndi.map_coordinates(phi, [RY, RX], order=1, mode="grid-wrap")
q = np.clip(np.round((samp + 1) * 127.5), 0, 255).astype(np.uint8)
open(f"{OUTD}/field.js", "w").write("window.TOPO_FIELD={w:%d,h:%d,W:%d,H:%d,levels:15,d:'%s'};\n" % (fw, fh, VW, VH, base64.b64encode(q.tobytes()).decode()))
print("field.js", len(q.tobytes()), "bytes")
