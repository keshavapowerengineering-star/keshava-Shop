"""Draws the 3D cut-away cable pictures for the Cables & wires sub-categories and writes lib/cable-art.ts.

Each picture is an original drawing: a cable lying at an angle with its layers stripped back in steps
(sheath, armour or screen, insulation, copper), shaded so it reads as 3D. No brand marks.
Run:  python3 scripts/cable_art.py
"""
import colorsys

UID = 0


def shade(hex_, f):
    """Lighten (f > 0) or darken (f < 0) a colour."""
    r, g, b = (int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = max(0, min(1, l + f * (1 - l) if f > 0 else l * (1 + f)))
    r, g, b = colorsys.hls_to_rgb(h, l, s)
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


class Pic:
    def __init__(self, key):
        self.key, self.defs, self.body, self.grads = key, [], [], {}

    def grad(self, base):
        if base not in self.grads:
            gid = f"{self.key}{len(self.grads)}"
            self.grads[base] = gid
            self.defs.append(
                f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1">'
                f'<stop offset="0" stop-color="{shade(base, .55)}"/><stop offset=".3" stop-color="{shade(base, .18)}"/>'
                f'<stop offset=".65" stop-color="{base}"/><stop offset="1" stop-color="{shade(base, -.45)}"/></linearGradient>')
        return self.grads[base]

    def cyl(self, x0, x1, cy, d, color, face=None, texture=None, flat=False):
        g = self.grad(color)
        r = d / 2
        self.body.append(f'<rect x="{x0}" y="{cy - r}" width="{x1 - x0}" height="{d}" fill="url(#{g})"/>')
        if texture:
            self.body.append(f'<rect x="{x0}" y="{cy - r}" width="{x1 - x0}" height="{d}" fill="url(#{texture})" opacity=".55"/>')
        fc = face or shade(color, .25)
        if flat:   # flat cable: rounded-rectangle end
            self.body.append(f'<rect x="{x1 - d * .12}" y="{cy - r}" width="{d * .24}" height="{d}" rx="{d * .12}" fill="{fc}" stroke="{shade(color, -.35)}" stroke-width=".8"/>')
        else:
            self.body.append(f'<ellipse cx="{x1}" cy="{cy}" rx="{max(d * .2, 1.2)}" ry="{r}" fill="{fc}" stroke="{shade(color, -.35)}" stroke-width=".8"/>')

    def copper(self, x0, x1, cy, d, strands=True, metal="#c8743a"):
        self.cyl(x0, x1, cy, d, metal, face=shade(metal, .3))
        if strands and d >= 7:
            rx, r = max(d * .2, 1.2), d / 2
            for dy in (-.5, 0, .5):
                for dx in ((0,) if dy else (-.35, .35)):
                    self.body.append(f'<ellipse cx="{x1 + dx * rx}" cy="{cy + dy * r * .9}" rx="{rx * .3}" ry="{r * .22}" fill="{shade(metal, -.25)}" opacity=".55"/>')

    def svg(self):
        hatch = (f'<pattern id="{self.key}h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">'
                 f'<path d="M0 0V5M2.5 0V5" stroke="#000" stroke-width=".9" opacity=".45"/></pattern>'
                 f'<pattern id="{self.key}x" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
                 f'<path d="M0 0V4M0 0H4" stroke="#3b2a12" stroke-width=".7" opacity=".6"/></pattern>')
        return (f'<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img"><defs>{hatch}{"".join(self.defs)}</defs>'
                f'<ellipse cx="100" cy="172" rx="78" ry="9" fill="#0f172a" opacity=".08"/>'
                f'<g transform="translate(26 152) scale(.84) rotate(-32)">{"".join(self.body)}</g></svg>')


def house_wires():
    p = Pic("hw")
    for cy, col in ((-30, "#2563eb"), (0, "#facc15"), (30, "#dc2626")):
        p.cyl(0, 150, cy, 20, col)
        p.copper(150, 182, cy, 10)
    return p


def flexible():
    p = Pic("fx")
    p.cyl(0, 105, 0, 62, "#9ca3af")
    for cy, col in ((-17, "#dc2626"), (0, "#1f2937"), (17, "#16a34a")):
        p.cyl(105, 160, cy, 17, col)
        p.copper(160, 186, cy, 9)
    return p


def power():
    p = Pic("pw")
    p.cyl(0, 78, 0, 76, "#1f2937")
    p.cyl(78, 98, 0, 70, "#94a3b8", texture="pwh")
    p.cyl(98, 116, 0, 62, "#475569")
    for cy, col in ((-19, "#dc2626"), (0, "#facc15"), (19, "#2563eb")):
        p.cyl(116, 158, cy, 21, col)
        p.copper(158, 186, cy, 13)
    return p


def control():
    p = Pic("ct")
    p.cyl(0, 86, 0, 64, "#64748b")
    p.cyl(86, 108, 0, 58, "#b45309", texture="ctx", face="#d97706")
    for i, cy in enumerate((-22, -13, -4, 5, 14, 23)):
        p.cyl(108, 150 + (i % 2) * 10, cy, 9, "#f1f5f9" if i % 2 else "#334155")
        p.copper(150 + (i % 2) * 10, 172 + (i % 2) * 10, cy, 5, strands=False)
    return p


def data():
    p = Pic("dt")
    p.cyl(0, 108, 0, 46, "#2563eb")
    for k, (cy, col) in enumerate(((-15, "#ea580c"), (-5, "#16a34a"), (5, "#1d4ed8"), (15, "#78350f"))):
        x1 = 152 + k * 6
        p.cyl(108, x1, cy - 2.2, 5.4, col)
        p.cyl(108, x1 - 5, cy + 2.2, 5.4, "#f8fafc")
        p.copper(x1, x1 + 10, cy - 2.2, 3, strands=False)
    return p


def coax():
    p = Pic("cx")
    p.cyl(0, 96, 0, 44, "#111827")
    p.cyl(96, 122, 0, 39, "#c08a4b", texture="cxx", face="#d6a266")
    p.cyl(122, 152, 0, 30, "#f8fafc", face="#ffffff")
    p.copper(152, 186, 0, 8, strands=False)
    return p


def special():
    p = Pic("sp")
    p.cyl(0, 100, 0, 58, "#1e3a8a", flat=True)
    for cy, col in ((-17, "#dc2626"), (0, "#facc15"), (17, "#2563eb")):
        p.cyl(100, 154, cy, 15, col)
        p.copper(154, 182, cy, 8)
    return p


ART = {"house-wires": house_wires, "flexible-cables": flexible, "power-cables": power, "control-cables": control,
       "data-cables": data, "cctv-cables": coax, "special-cables": special}

if __name__ == "__main__":
    out = ["// Generated by scripts/cable_art.py: 3D cut-away cable drawings for the Cables & wires sub-categories.",
           "// Original drawings, no brand marks. Edit the script and run it again rather than this file.",
           "export const SUB_ART: Record<string, string> = {"]
    for k, f in ART.items():
        out.append(f"  {k!r}: {f().svg()!r},".replace("'", '"', 2))
    out.append("};\n")
    open("lib/cable-art.ts", "w").write("\n".join(out))
    open("/tmp/shots/cable-art.html", "w").write("<body style='display:flex;flex-wrap:wrap;gap:12px;background:#eef8fa;padding:12px'>" + "".join(
        f"<div style='background:#fff;border-radius:14px;width:180px;height:180px'>{f().svg()}</div>" for f in ART.values()) + "</body>")
    print("wrote lib/cable-art.ts")
