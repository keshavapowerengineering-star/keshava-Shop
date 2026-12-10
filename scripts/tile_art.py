"""3D pictures for every sub-category tile on the home page; writes lib/tile-art.ts.

Original drawings in one style: isometric, three-tone shading, no brand marks. The Cables & wires ones are
cut-away cables (scripts/cable_art.py); the rest are built here from boxes and cylinders.
Run:  python3 scripts/tile_art.py
"""
import math
import colorsys
import cable_art

C, S = math.cos(math.radians(30)), math.sin(math.radians(30))


def shade(hex_, f):
    r, g, b = (int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = max(0, min(1, l + f * (1 - l) if f > 0 else l * (1 + f)))
    r, g, b = colorsys.hls_to_rgb(h, l, s)
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


def proj(p):
    x, y, z = p
    return ((x - y) * C, (x + y) * S - z)


def hull(pts):
    pts = sorted(set((round(a, 2), round(b, 2)) for a, b in pts))
    if len(pts) < 3:
        return pts
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


# palette
WHITE, LIGHT, GREY, DARK, BLACK = "#eef2f6", "#cbd5e1", "#94a3b8", "#475569", "#1f2937"
TEAL, RED, GREEN, YELLOW, BLUE, ORANGE = "#0e7490", "#dc2626", "#16a34a", "#facc15", "#2563eb", "#ea580c"
COPPER, STEEL, BRASS, GLASS = "#c8743a", "#a8b3c2", "#c9a227", "#bfe3f0"


class Art:
    def __init__(self, key):
        self.key, self.els, self.defs, self.pts, self.n = key, [], [], [], 0

    def _poly(self, pts2, fill, stroke=None, sw=0.7, op=None):
        self.pts += pts2
        d = " ".join(f"{a:.1f},{b:.1f}" for a, b in pts2)
        o = f' opacity="{op}"' if op else ""
        st = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"' if stroke else ""
        self.els.append(f'<polygon points="{d}" fill="{fill}"{st}{o}/>')

    def poly(self, pts3, fill, stroke=None, sw=0.7, op=None):
        self._poly([proj(p) for p in pts3], fill, stroke, sw, op)

    def line(self, a, b, color, w=1.2, op=None):
        (x1, y1), (x2, y2) = proj(a), proj(b)
        self.pts += [(x1, y1), (x2, y2)]
        o = f' opacity="{op}"' if op else ""
        self.els.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{w}" stroke-linecap="round"{o}/>')

    def box(self, x, y, z, w, d, h, col, edge=True):
        e = shade(col, -.45) if edge else None
        self.poly([(x, y, z + h), (x + w, y, z + h), (x + w, y + d, z + h), (x, y + d, z + h)], shade(col, .45), e)   # top
        self.poly([(x, y + d, z), (x + w, y + d, z), (x + w, y + d, z + h), (x, y + d, z + h)], col, e)                # front (lower left)
        self.poly([(x + w, y, z), (x + w, y + d, z), (x + w, y + d, z + h), (x + w, y, z + h)], shade(col, -.22), e)  # side (lower right)

    def front(self, x, y, z, w, h, col, edge=None, op=None):      # flat rectangle on a face that looks lower-left (y = const)
        self.poly([(x, y, z), (x + w, y, z), (x + w, y, z + h), (x, y, z + h)], col, edge, op=op)

    def side(self, x, y, z, d, h, col, edge=None, op=None):       # on a face that looks lower-right (x = const)
        self.poly([(x, y, z), (x, y + d, z), (x, y + d, z + h), (x, y, z + h)], col, edge, op=op)

    def topf(self, x, y, z, w, d, col, edge=None, op=None):       # on a top face
        self.poly([(x, y, z), (x + w, y, z), (x + w, y + d, z), (x, y + d, z)], col, edge, op=op)

    def _circle(self, c, axis, r, n=40):
        x, y, z = c
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            u, v = r * math.cos(a), r * math.sin(a)
            out.append({"x": (x, y + u, z + v), "y": (x + u, y, z + v), "z": (x + u, y + v, z)}[axis])
        return out

    def disc(self, c, axis, r, col, edge=None):
        self.poly(self._circle(c, axis, r), col, edge)

    def cyl(self, c, axis, r, length, col, cap=None, edge=True):
        """Cylinder from c along +axis; the far end (top / lower-right / lower-left) is the visible cap."""
        x, y, z = c
        end = {"x": (x + length, y, z), "y": (x, y + length, z), "z": (x, y, z + length)}[axis]
        a, b = self._circle(c, axis, r), self._circle(end, axis, r)
        self.n += 1
        gid = f"{self.key}g{self.n}"
        dirs = {"z": 'x1="0" y1="0" x2="1" y2="0"', "x": 'x1="0" y1="1" x2=".6" y2="0"', "y": 'x1=".4" y1="0" x2="1" y2="1"'}[axis]
        self.defs.append(f'<linearGradient id="{gid}" {dirs}><stop offset="0" stop-color="{shade(col, -.35)}"/>'
                         f'<stop offset=".35" stop-color="{shade(col, .35)}"/><stop offset=".7" stop-color="{col}"/>'
                         f'<stop offset="1" stop-color="{shade(col, -.4)}"/></linearGradient>')
        e = shade(col, -.5) if edge else None
        self._poly(hull([proj(p) for p in a + b]), f"url(#{gid})", e)
        self.poly(b, cap or shade(col, .3), e)

    def ring(self, c, axis, r_out, r_in, length, col, hole="#334155"):
        self.cyl(c, axis, r_out, length, col)
        x, y, z = c
        end = {"x": (x + length, y, z), "y": (x, y + length, z), "z": (x, y, z + length)}[axis]
        self.disc(end, axis, r_in, hole)

    def screen(self, pts, fill, stroke=None, sw=1):   # 2-D shapes in screen space
        self._poly(pts, fill, stroke, sw)

    def svg(self):
        xs, ys = [p[0] for p in self.pts], [p[1] for p in self.pts]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        w, h = x1 - x0, y1 - y0
        side = max(w, h) * 1.18
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        vb = f"{cx - side / 2:.1f} {cy - side / 2:.1f} {side:.1f} {side:.1f}"
        shadow = f'<ellipse cx="{cx:.1f}" cy="{y1 + side * .02:.1f}" rx="{w * .45:.1f}" ry="{side * .035:.1f}" fill="#0f172a" opacity=".08"/>'
        return (f'<svg viewBox="{vb}" xmlns="http://www.w3.org/2000/svg" role="img"><defs>{"".join(self.defs)}</defs>'
                f'{shadow}{"".join(self.els)}</svg>')


# ---------------------------------------------------------------- circuit protection
def din_rail(a, length):
    a.box(-6, 0, 38, length + 12, 5, 14, STEEL)


def mcb_module(a, x, w=18, toggle=DARK, label=BLUE):
    a.box(x, 5, 0, w, 36, 90, WHITE)
    a.box(x, 41, 22, w, 7, 46, WHITE)
    a.front(x + 3, 48, 58, w - 6, 6, label)
    a.box(x + w / 2 - 3.5, 48, 34, 7, 7, 14, toggle)


def mcb_rccb():
    a = Art("mc"); din_rail(a, 72)
    mcb_module(a, 0); mcb_module(a, 18)
    mcb_module(a, 36, w=36, toggle="#334155", label=YELLOW)
    a.cyl((62, 48, 26), "y", 3, 3, YELLOW)
    return a


def surge():
    a = Art("sp"); din_rail(a, 36)
    for x in (0, 18):
        mcb_module(a, x, label=GREEN)
        a.front(x + 4, 48, 40, 10, 8, "#22c55e", shade(GREEN, -.4))
    a.box(36, 5, 0, 18, 36, 90, WHITE)
    a.poly([(42, 41, 74), (49, 41, 74), (45, 41, 64), (50, 41, 64), (40, 41, 48), (44, 41, 60), (39, 41, 60)], YELLOW, shade(YELLOW, -.5))
    return a


def dist_board():
    a = Art("db")
    a.box(0, 0, 0, 90, 30, 110, "#e2e8f0")
    a.front(8, 30, 14, 74, 82, "#f8fafc", GREY)
    a.front(16, 30, 48, 58, 30, "#1e293b")
    for i in range(6):
        a.front(19 + i * 9, 30, 52, 7, 22, WHITE)
        a.front(21 + i * 9, 30, 60, 3, 5, DARK)
    a.front(16, 30, 84, 58, 5, TEAL)
    a.box(76, 30, 30, 4, 4, 14, DARK)
    return a


def mccb():
    a = Art("mb")
    a.box(0, 0, 0, 56, 44, 96, "#374151")
    a.box(10, 44, 26, 36, 9, 46, "#4b5563")
    a.box(22, 53, 40, 12, 9, 14, WHITE)
    a.front(12, 44, 6, 32, 10, "#111827")
    a.front(12, 44, 80, 32, 10, "#111827")
    a.front(14, 53, 66, 28, 4, TEAL)
    return a


def acb():
    a = Art("ac")
    a.box(0, 0, 0, 100, 60, 90, "#334155")
    a.box(8, 60, 8, 84, 6, 74, "#475569")
    a.front(16, 66, 56, 30, 18, YELLOW)
    a.front(16, 66, 60, 30, 3, BLACK)
    for i, col in enumerate((GREEN, RED)):
        a.cyl((60 + i * 16, 66, 64), "y", 5, 4, col)
    a.box(28, 66, 18, 44, 8, 10, "#111827")
    a.front(62, 66, 30, 22, 14, WHITE)
    return a


def rotary(a, x, y, z, base=YELLOW, handle=RED, size=1):
    a.front(x - 14 * size, y, z - 14 * size, 28 * size, 28 * size, base, shade(base, -.4))
    a.cyl((x, y, z), "y", 8 * size, 5, handle)
    a.box(x - 3 * size, y + 5, z - 14 * size, 6 * size, 6, 28 * size, handle)


def changeover():
    a = Art("co")
    a.box(0, 0, 0, 80, 46, 100, "#e2e8f0")
    rotary(a, 40, 46, 56, base="#cbd5e1", handle=BLACK, size=1.2)
    for i, t in enumerate(("I", "0", "II")):
        a.front(18 + i * 18, 46, 82, 8, 6, DARK)
    return a


def isolator():
    a = Art("is")
    a.box(0, 0, 0, 64, 44, 72, "#d1d5db")
    rotary(a, 32, 44, 38)
    return a


def fuse():
    a = Art("fu")
    a.box(-22, -3, -4, 14, 6, 8, STEEL)
    a.cyl((-10, 0, 0), "x", 15, 10, STEEL)
    a.cyl((0, 0, 0), "x", 13.5, 64, "#f5f0e6")
    a.cyl((64, 0, 0), "x", 15, 10, STEEL)
    a.box(74, -3, -4, 16, 6, 8, STEEL)
    a.front(20, 13.5, -3, 24, 6, RED)
    return a


def more_items():
    a = Art("mo")
    a.box(0, 0, 0, 70, 54, 40, "#d6b48a")
    a.box(0, 24, 40, 70, 6, 1, "#b88a5a", edge=False)
    a.box(10, 8, 40, 20, 16, 30, WHITE)
    a.front(14, 24, 50, 12, 6, BLUE)
    a.cyl((44, 10, 40), "z", 9, 26, "#f5f0e6")
    return a


# ---------------------------------------------------------------- motor control
def contactor():
    a = Art("ct")
    a.box(0, 0, 0, 50, 46, 64, "#e5e7eb")
    a.box(0, 0, 64, 50, 22, 10, "#d1d5db")
    for i in range(3):
        a.cyl((10 + i * 15, 11, 74), "z", 3.5, 2, STEEL)
        a.cyl((10 + i * 15, 36, 0 + 64), "z", 3.5, 2, STEEL)
    a.front(8, 46, 22, 34, 22, "#1f2937")
    a.front(18, 46, 28, 14, 10, YELLOW)
    return a


def overload():
    a = Art("ol")
    a.box(0, 0, 0, 50, 34, 44, "#e5e7eb")
    a.cyl((16, 34, 26), "y", 7, 4, BLUE)
    a.box(14, 38, 24, 4, 3, 10, WHITE)
    a.cyl((36, 34, 30), "y", 4, 6, BLUE)
    a.cyl((36, 34, 14), "y", 4, 4, RED)
    for i in range(3):
        a.box(8 + i * 14, 14, -16, 6, 4, 16, COPPER)
    return a


def mpcb():
    a = Art("mp")
    a.box(0, 0, 0, 46, 44, 96, "#e5e7eb")
    a.box(6, 44, 30, 34, 6, 40, "#d1d5db")
    a.cyl((23, 50, 50), "y", 12, 7, BLACK)
    a.box(21, 57, 40, 4, 3, 20, WHITE)
    a.front(10, 44, 80, 26, 6, TEAL)
    return a


def starter():
    a = Art("st")
    a.box(0, 0, 0, 70, 34, 92, "#e2e8f0")
    a.front(10, 34, 58, 50, 24, "#1e293b")
    a.front(14, 34, 62, 42, 16, "#64748b")
    a.cyl((22, 34, 30), "y", 8, 7, GREEN)
    a.cyl((48, 34, 30), "y", 8, 7, RED)
    return a


def relay():
    a = Art("rl"); din_rail(a, 36)
    a.box(0, 5, 0, 36, 36, 90, "#e2e8f0")
    a.box(0, 41, 24, 36, 6, 42, "#e2e8f0")
    a.cyl((18, 47, 50), "y", 8, 5, BLUE)
    a.box(16.5, 52, 44, 3, 2, 12, WHITE)
    a.cyl((10, 47, 32), "y", 2.5, 2, GREEN)
    a.cyl((26, 47, 32), "y", 2.5, 2, ORANGE)
    return a


def push_buttons():
    a = Art("pb")
    a.box(-10, -10, 0, 120, 40, 6, "#cbd5e1")
    for i, (col, r) in enumerate(((GREEN, 9), (RED, 14), (YELLOW, 9))):
        x = 10 + i * 40
        a.cyl((x, 10, 6), "z", 13, 8, STEEL)
        a.cyl((x, 10, 14), "z", r, 10 if r > 10 else 7, col)
    return a


def machine_safety():
    a = Art("ms")
    a.box(0, 0, 0, 36, 32, 60, "#64748b")
    a.box(4, 4, 60, 28, 24, 16, YELLOW)
    a.cyl((18, 16, 76), "z", 7, 6, BLACK)
    a.box(16, 14, 82, 4, 4, 34, STEEL)
    a.cyl((18, 10, 114), "y", 8, 12, BLACK)
    a.front(8, 32, 16, 20, 10, WHITE)
    return a


def power_supply():
    a = Art("ps"); din_rail(a, 54)
    a.box(0, 5, 0, 54, 40, 96, "#cbd5e1")
    for i in range(6):
        a.front(8, 45, 60 + i * 5, 38, 2, "#64748b")
    a.cyl((44, 45, 22), "y", 3, 2, GREEN)
    for i in range(4):
        a.cyl((8 + i * 12, 26, 96), "z", 3.5, 2, STEEL)
    return a


# ---------------------------------------------------------------- cable management
def terminations():
    a = Art("te")
    a.cyl((0, 0, 0), "x", 9, 34, "#d4dae2")
    a.box(34, -9, -3, 30, 18, 6, "#d4dae2")
    a.disc((54, 0, 3.2), "z", 4.5, DARK)
    a.cyl((-4, 40, -16), "z", 15, 10, "#9ca3af")
    a.cyl((-4, 40, -6), "z", 12, 10, BLACK)
    a.cyl((-4, 40, 4), "z", 9, 12, "#334155")
    return a


def trays():
    a = Art("tr")
    L = 130
    a.box(0, 0, 0, L, 4, 26, "#cfd6de")
    a.box(0, 4, 0, L, 52, 3, "#cfd6de")
    for i in range(12):
        for j in range(3):
            a.topf(6 + i * 10, 14 + j * 14, 3.1, 6, 3, "#64748b")
    a.cyl((0, 28, 16), "x", 6, L - 10, ORANGE)
    a.box(0, 56, 0, L, 4, 26, "#dbe1e8")
    for i in range(12):
        a.front(6 + i * 10, 60, 10, 6, 3, "#64748b")
    return a


def trunking():
    a = Art("tk")
    a.box(0, 0, 0, 140, 34, 30, "#f1f5f9")
    a.front(0, 34, 24, 140, 2, "#cbd5e1")
    a.box(56, 34, 4, 30, 6, 18, WHITE)
    a.front(62, 40, 8, 5, 10, DARK)
    a.front(75, 40, 8, 5, 10, DARK)
    return a


# ---------------------------------------------------------------- wiring devices
def modular():
    a = Art("mw")
    a.box(0, 0, 0, 96, 8, 64, "#f8fafc")
    a.front(6, 8, 6, 84, 52, "#e2e8f0")
    for i in range(2):
        a.box(10 + i * 18, 8, 14, 14, 5, 36, WHITE)
        a.front(14 + i * 18, 13, 40, 6, 3, TEAL)
    a.box(50, 8, 14, 34, 4, 36, WHITE)
    for px, pz in ((60, 34), (74, 34), (67, 22)):
        a.front(px - 2, 12, pz - 3, 5, 7, BLACK)
    return a


def industrial_plug():
    a = Art("ip")
    a.cyl((0, 0, 0), "x", 22, 50, BLUE)
    a.cyl((-26, 0, 0), "x", 10, 26, "#1e3a8a")
    a.cyl((50, 0, 0), "x", 18, 6, "#1d4ed8")
    for dy, dz in ((-9, 2), (9, 2), (0, -10)):
        a.cyl((56, dy, dz), "x", 2.5, 14, BRASS)
    return a


def door_entry():
    a = Art("de")
    a.box(0, 0, 0, 90, 10, 60, "#f8fafc")
    a.front(8, 10, 12, 52, 40, "#0f172a")
    a.front(12, 10, 16, 44, 32, "#1e3a5f")
    for i in range(3):
        a.cyl((74, 10, 44 - i * 12), "y", 4, 2, "#cbd5e1")
    a.box(100, -10, -10, 28, 10, 64, "#9ca3af")
    a.cyl((114, 0, 38), "y", 6, 2, BLACK)
    a.front(104, 0, 8, 20, 16, "#4b5563")
    return a


# ---------------------------------------------------------------- metering
def meters():
    a = Art("me")
    a.box(0, 0, 0, 64, 40, 64, "#374151")
    a.box(-4, 40, -4, 72, 4, 72, "#1f2937")
    a.front(8, 44, 30, 48, 24, "#a7c4a0")
    for i in range(4):
        a.front(13 + i * 11, 44, 36, 7, 12, "#1f3b2a")
    for i, col in enumerate((GREEN, RED, LIGHT)):
        a.cyl((14 + i * 16, 44, 14), "y", 4, 2, col)
    a.ring((100, 50, 0), "z", 20, 11, 12, BLACK, hole="#f1f5f9")
    return a


def power_quality():
    a = Art("pq")
    for i in range(3):
        x = i * 34
        a.cyl((x, 0, 0), "z", 14, 66, "#cbd5e1")
        a.cyl((x, 0, 66), "z", 10, 6, BLACK)
        for dx in (-5, 5):
            a.cyl((x + dx, 0, 72), "z", 2.2, 6, STEEL)
    return a


# ---------------------------------------------------------------- lighting
def high_bay():
    a = Art("hb")
    a.cyl((0, 0, 70), "z", 22, 22, "#334155")
    for i in range(12):
        ang = i * math.pi / 6
        a.line((22 * math.cos(ang), 22 * math.sin(ang), 70), (22 * math.cos(ang), 22 * math.sin(ang), 92), "#1f2937", .8, .6)
    a.cyl((0, 0, 92), "z", 4, 14, STEEL)
    top, bot = a._circle((0, 0, 70), "z", 18), a._circle((0, 0, 30), "z", 46)
    a._poly(hull([proj(p) for p in top + bot]), "#cbd5e1", "#64748b")
    a.poly(a._circle((0, 0, 30), "z", 46)[0:21], "none", "#64748b")
    return a


def area_light():
    a = Art("al")
    a.box(0, 0, 0, 80, 20, 60, "#374151")
    a.front(6, 20, 6, 68, 48, "#e0f2fe", "#94a3b8")
    for i in range(3):
        for j in range(2):
            a.disc((20 + i * 20, 20.5, 18 + j * 24), "y", 6, "#fde68a")
    a.box(36, 0, -24, 8, 8, 24, "#4b5563")
    return a


def hazardous():
    a = Art("hz")
    a.cyl((0, 0, 60), "z", 26, 20, "#475569")
    a.cyl((0, 0, 80), "z", 8, 10, "#475569")
    a.cyl((0, 0, 10), "z", 18, 50, GLASS)
    for i in range(6):
        ang = i * math.pi / 3 + .3
        x, y = 21 * math.cos(ang), 21 * math.sin(ang)
        a.line((x, y, 8), (x, y, 60), "#334155", 2)
    a.cyl((0, 0, 4), "z", 21, 4, "#334155")
    return a


def indoor():
    a = Art("in")
    a.box(0, 0, 0, 90, 90, 5, "#f1f5f9")
    a.topf(5, 5, 5.1, 80, 80, "#fffbeb", "#e5e7eb")
    a.box(100, 30, 0, 30, 12, 16, "#f8fafc")
    a.front(104, 42, 4, 22, 8, "#22c55e")
    return a


# ---------------------------------------------------------------- motors & pumps
def motor_body(a, x=0, col="#2b6cb0", L=70, r=26):
    a.box(x + 8, -20, -r - 6, L - 16, 40, 6, shade(col, -.3))
    a.cyl((x - 12, 0, 0), "x", r - 3, 12, "#64748b")
    a.cyl((x, 0, 0), "x", r, L, col)
    for i in range(5):
        a.line((x + 4, -r * .35 + i * 3, r * .93), (x + L - 4, -r * .35 + i * 3, r * .93), shade(col, -.35), .8, .7)
    a.box(x + L * .35, -10, r - 2, 22, 20, 12, shade(col, -.15))
    a.cyl((x + L, 0, 0), "x", 5, 16, STEEL)


def motors():
    a = Art("mt"); motor_body(a); return a


def gearbox():
    a = Art("gb")
    a.cyl((-50, 0, 10), "x", 18, 46, "#2b6cb0")
    a.box(0, -26, -20, 54, 52, 60, "#64748b")
    a.cyl((54, 0, 4), "x", 16, 6, "#475569")
    a.cyl((60, 0, 4), "x", 5, 16, STEEL)
    return a


def pumps():
    a = Art("pu")
    a.box(-14, -24, -32, 120, 48, 6, "#475569")
    motor_body(a, x=0, col="#2563eb", L=60, r=22)
    a.cyl((76, 0, 0), "x", 30, 18, "#1e40af")
    a.cyl((94, 0, 0), "x", 9, 14, "#64748b")
    a.cyl((85, 0, 26), "z", 8, 16, "#64748b")
    return a


def transmission():
    a = Art("tm")
    a.cyl((0, 0, 0), "y", 34, 18, STEEL)
    a.disc((0, 18, 0), "y", 26, "#64748b")
    for i in range(10):
        ang = i * math.pi / 5
        a.disc((22 * math.cos(ang) * 1, 18.2, 22 * math.sin(ang)), "y", 4.2, "#e5e7eb", "#475569")
    a.disc((0, 18.4, 0), "y", 18, STEEL)
    a.disc((0, 18.6, 0), "y", 12, "#1f2937")
    return a


def repair():
    a = Art("rp")
    a.cyl((0, 0, 0), "y", 34, 26, "#64748b")
    a.disc((0, 26, 0), "y", 26, "#334155")
    for i in range(12):
        ang = i * math.pi / 6
        a.disc((20 * math.cos(ang), 26.2, 20 * math.sin(ang)), "y", 6, COPPER, shade(COPPER, -.4))
    a.disc((0, 26.4, 0), "y", 11, "#1f2937")
    return a


# ---------------------------------------------------------------- fire
def hydrant():
    a = Art("hy")
    a.cyl((0, 0, 0), "z", 16, 70, RED)
    a.cyl((0, 0, 70), "z", 20, 6, shade(RED, -.2))
    a.cyl((0, 0, 76), "z", 8, 10, BRASS)
    a.cyl((0, 14, 40), "y", 7, 14, shade(RED, -.1))
    a.cyl((0, 28, 40), "y", 9, 4, BRASS)
    a.cyl((14, 0, 40), "x", 7, 14, shade(RED, -.1))
    a.cyl((28, 0, 40), "x", 9, 4, BRASS)
    return a


def sprinkler():
    a = Art("sk")
    a.cyl((-60, 0, 40), "x", 8, 120, RED)
    a.cyl((0, 0, 16), "z", 6, 20, BRASS)
    a.cyl((0, 0, 30), "z", 9, 4, BRASS)
    a.cyl((0, 0, 4), "z", 2.5, 12, "#ef4444")
    a.cyl((0, 0, 0), "z", 16, 3, BRASS)
    return a


def extinguisher():
    a = Art("ex")
    a.cyl((0, 0, 0), "z", 20, 76, RED)
    a.front(-10, 20, 30, 20, 22, WHITE)
    a.cyl((0, 0, 76), "z", 8, 10, BLACK)
    a.box(-4, -4, 86, 30, 8, 5, "#374151")
    a.box(-26, -3, 84, 22, 6, 4, "#374151")
    a.screen([(proj((8, 4, 86))), (proj((30, 10, 60))), (proj((34, 12, 30))), (proj((30, 12, 28))), (proj((26, 10, 58))), (proj((4, 4, 84)))], BLACK)
    return a


# ---------------------------------------------------------------- safety
def earthing():
    a = Art("ea")
    a.cyl((0, 0, 0), "z", 5, 110, COPPER)
    a.box(-9, -9, 88, 18, 18, 12, BRASS)
    a.cyl((9, 0, 94), "x", 4, 60, "#16a34a")
    for i in range(6):
        a.line((14 + i * 10, -3.8, 94), (18 + i * 10, 3.8, 94), YELLOW, 2.2)
    return a


def ppe():
    a = Art("pp")
    a.screen([(-52, 6), (52, 6), (40, 14), (-40, 14)], shade(YELLOW, -.25))
    pts = [(-40 * math.cos(t), -44 * math.sin(t) + 6) for t in [i * math.pi / 30 for i in range(31)]]
    a.screen(pts, YELLOW, shade(YELLOW, -.45), .8)
    a.screen([(-4, -38), (4, -38), (4, 6), (-4, 6)], shade(YELLOW, -.15))
    a.screen([(-26, -10), (-14, -30), (-12, -28), (-22, -8)], "#fffbeb")
    return a


def tools():
    a = Art("to")
    a.box(0, 0, 0, 50, 14, 86, ORANGE)
    a.box(4, 14, 4, 42, 3, 78, "#1f2937")
    a.front(10, 17, 56, 30, 18, "#a7c4a0")
    a.cyl((25, 17, 34), "y", 10, 4, "#374151")
    a.box(23.5, 21, 34, 3, 2, 10, WHITE)
    for i, col in enumerate((BLACK, RED)):
        a.cyl((15 + i * 20, 17, 12), "y", 3.5, 2, col)
    return a


ART = {
    "mcb-rccb": mcb_rccb, "distribution-boards": dist_board, "mccb": mccb, "acb": acb, "changeover": changeover,
    "switch-disconnectors": isolator, "fuses": fuse, "surge-protection": surge, "more-protection": more_items,
    "contactors": contactor, "overload-relays": overload, "mpcb": mpcb, "starters": starter, "relays-timers": relay,
    "push-buttons": push_buttons, "machine-safety": machine_safety, "power-supplies": power_supply,
    "terminations": terminations, "cable-trays": trays, "trunking": trunking,
    "modular-switches": modular, "industrial-plugs": industrial_plug, "door-entry": door_entry,
    "meters": meters, "power-quality": power_quality,
    "high-bay": high_bay, "area": area_light, "hazardous": hazardous, "indoor": indoor,
    "motors": motors, "gearboxes": gearbox, "pumps": pumps, "transmission": transmission, "repair": repair,
    "hydrant": hydrant, "sprinkler": sprinkler, "extinguishers": extinguisher,
    "earthing": earthing, "ppe": ppe, "tools": tools,
}

if __name__ == "__main__":
    import sys
    sys.path.insert(0, "scripts")
    import taxonomy
    svgs = {k: f().svg() for k, f in ART.items()}
    svgs.update({k: f().svg() for k, f in cable_art.ART.items()})
    ids = [s[0] for s in taxonomy.SUBS]
    missing = [s for s in ids if s not in svgs]
    assert not missing, f"no picture for {missing}"
    out = ["// Generated by scripts/tile_art.py: 3D pictures for the sub-category tiles on the home page.",
           "// Original drawings, no brand marks. Edit the script and run it again rather than this file.",
           "export const SUB_ART: Record<string, string> = {"]
    for k in ids:
        out.append(f'  "{k}": {svgs[k]!r},')
    out.append("};\n")
    open("lib/tile-art.ts", "w").write("\n".join(out))
    names = {s: n for c in taxonomy.TREE.values() for s, n, *_ in c}
    open("/tmp/shots/tile-art.html", "w").write(
        "<body style='margin:0;display:grid;grid-template-columns:repeat(8,150px);gap:10px;background:#eef8fa;padding:10px;font:11px sans-serif'>"
        + "".join(f"<div style='background:#fff;border-radius:12px;padding:6px;text-align:center'><div style='width:110px;height:110px;margin:auto'>{svgs[k]}</div>{names[k]}</div>" for k in ids) + "</body>")
    print(f"wrote lib/tile-art.ts with {len(svgs)} pictures")
