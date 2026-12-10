"""Keshava item ID, the same rule as lib/item-id.ts (see there). KIS-<brand><category>-<7 characters>, 16 in all."""

BRAND = {"ABB": "AB", "Siemens": "SI", "Legrand": "LG", "Bonfiglioli": "BF", "Polycab": "PC", "Finolex": "FX"}
CATEGORY = {"circuit-protection": "CP", "motor-control": "MC", "cables": "CB", "cable-management": "CM", "wiring-devices": "WD",
            "metering-power-quality": "MP", "lighting": "LT", "motors-pumps": "MO", "fire": "FF", "safety": "SF"}
CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def fnv1a64(s: str) -> int:
    h = 0xCBF29CE484222325
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return h


def item_id(product_id: str, option: str, brand: str, category_id: str) -> str:
    h, code = fnv1a64(f"{product_id}|{option}|{brand}"), ""
    for _ in range(7):
        code += CHARS[h % 32]
        h //= 32
    return f"KIS-{BRAND.get(brand, 'KS')}{CATEGORY.get(category_id, 'GN')}-{code}"


if __name__ == "__main__":   # print a few, for the cross-check in tests/lib.test.ts
    import sys
    for line in sys.stdin:
        p, o, b, c = line.rstrip("\n").split("\t")
        print(item_id(p, o, b, c))
