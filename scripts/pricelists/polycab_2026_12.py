#!/usr/bin/env python3
"""Polycab price list (Keshava, list no. 8 w.e.f. 1 Dec 2026 and list no. 6 w.e.f. 24 Oct 2026) -> shop data.

Usage:  python3 -I scripts/pricelists/polycab_2026_12.py
Writes: supabase/data/polycab_2026_12.sql   (run once in the Supabase SQL editor, after the migrations and seed)
        data/polycab_2026_12.csv            (same prices as rows: code, size, brand, price, unit, product)

Figures are typed exactly from the PDF's text layer. Rates are per metre unless the product's unit says otherwise,
and are treated as BEFORE GST (GST 18% is added in the shop). "------" in the PDF = not offered, so left out.
"""
import csv, json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import taxonomy   # scripts/taxonomy.py: where each product sits in the catalogue

BRAND = "Polycab"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
NA = None
def nums(s):
    return [None if x.startswith("--") else float(x) for x in s.split()]
def sz(x):  # 0.50 -> "0.5", 16.00 -> "16"
    return ("%g" % x)

products = {}   # id -> dict(name, short, specs, unit, icon, sub, rows=[(option, price)])
def P(pid, **kw):
    products[pid] = dict(kw, rows=[])
def add(pid, option, price):
    if price is None: return
    products[pid]["rows"].append((option, round(price, 2)))

# ---------------------------------------------------------------- page 1: industrial flexible cables (per metre)
CORES_SMALL = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 19, 24]
LEFT_SMALL = """
0.50 20.90 53.50 75.05 98.45 125.90 150.05 169.75 199.00 245.75 287.75 332.50 383.00 449.50 565.00
0.75 30.20 76.10 104.90 138.85 181.30 216.35 248.75 285.75 353.00 420.00 488.00 555.00 657.00 825.00
1.00 38.75 95.10 135.80 178.85 236.85 282.15 323.75 372.50 461.25 547.00 623.00 729.00 859.00 1080.00
1.50 56.05 133.35 190.15 254.50 334.45 396.85 461.25 529.50 658.00 793.00 917.00 1045.00 1237.00 1562.00
2.50 93.30 214.00 305.50 413.50 545.00 658.00 760.00 870.00 1086.00 1297.00 1510.00 1722.00 2048.00 2586.00
4.00 148.00 323.00 471.00 618.25 889.00 1064.00 1293.00 ------ ------ ------ ------ ------ ------ ------
6.00 221.00 478.00 697.00 922.50 1317.00 1579.00 ------ ------ ------ ------ ------ ------ ------ ------
"""
LEFT_BIG = """
10.00 377.25 819.00 1203.00 1586.25 2275.00
16.00 587.00 1269.00 1858.00 2457.00 3448.00
25.00 954.00 2129.00 3114.00 4130.00 5484.00
35.00 1319.00 2959.00 4345.00 5755.00 7634.00
50.00 1882.00 4199.00 6189.00 8182.00 10897.00
70.00 2638.00 5897.00 8611.00 11424.00 15156.00
95.00 3489.00 ------ 11863.00 15700.00 ------
120.00 4506.00 ------ 15165.00 20185.00 ------
150.00 5642.00 ------ 19108.00 25251.00 ------
185.00 6989.00 ------ 23059.00 30485.00 ------
240.00 9063.00 ------ 30734.00 40361.00 ------
300.00 11333.00 ------ 37503.00 50576.00 ------
400.00 14934.00 ------ 49062.00 67439.00 ------
"""
# right-hand table on page 1: 1 core and 2/3/4 core, 0.5-10 sq mm (used for 1-4 core where it has a price)
RIGHT = """
0.50 21.30 57.00 78.00 101.35
0.75 30.70 79.10 107.85 142.20
1.00 39.50 98.00 139.00 181.65
1.50 56.75 136.50 193.05 258.00
2.50 95.00 217.00 309.00 420.00
4.00 151.40 329.00 479.00 626.00
6.00 223.30 485.00 706.00 930.00
10.00 381.25 833.00 1216.00 1600.00
"""
P("flex-cable", name="Flexible cable", short="Multi-core and single-core flexible copper cable, FRLS, 1100 V, IS 694.", unit="m", icon="wire", sub="control-cables",
  specs=[["Conductor", "Bright annealed bare copper, flexible"], ["Insulation", "PVC (FRLS), PVC round sheathed (multicore)"], ["Voltage", "Up to 1100 V"], ["Cores", "1 to 24"], ["Size", "0.5 to 400 sq mm"], ["Standard", "IS 694:1990"]])
right = {}
for line in RIGHT.strip().splitlines():
    v = nums(line); right[v[0]] = dict(zip([1, 2, 3, 4], v[1:]))
grid = {}
for line in LEFT_SMALL.strip().splitlines():
    v = nums(line); assert len(v) == 15, line
    for c, p in zip(CORES_SMALL, v[1:]): grid[(v[0], c)] = p
for line in LEFT_BIG.strip().splitlines():
    v = nums(line); assert len(v) == 6, line
    for c, p in zip([1, 2, 3, 4, 5], v[1:]): grid[(v[0], c)] = p
for (s, c), p in sorted(grid.items(), key=lambda k: (k[0][1], k[0][0])):
    if c <= 4 and s in right and right[s].get(c) is not None: p = right[s][c]
    add("flex-cable", f"{c}C x {sz(s)} sq mm", p)

# ---------------------------------------------------------------- page 2
P("telephone-cable", name="Telephone & switchboard cable", short="Multi-pair copper telephone and switchboard cable, unarmoured or armoured.", unit="m", icon="wire", sub="data-cables",
  specs=[["Conductor", "Annealed copper, 0.4 / 0.5 mm"], ["Pairs", "1 to 100"], ["Type", "Unarmoured or armoured"]])
for line in """1 16.40 11.95 ------
2 31.10 20.30 170.00
3 44.30 29.60 ------
4 58.75 39.70 ------
5 73.50 51.75 194.00
10 146.95 ------ 371.00
20 287.65 ------ 575.00
50 755.35 ------ ------
100 1510.70 ------ ------""".splitlines():
    v = nums(line); n = int(v[0])
    add("telephone-cable", f"{n} pair, 0.5 mm, unarmoured", v[1]); add("telephone-cable", f"{n} pair, 0.4 mm, unarmoured", v[2]); add("telephone-cable", f"{n} pair, 0.5 mm, armoured", v[3])

P("coaxial-cable", name="Co-axial cable (coils)", short="RG-59, RG-6 and RG-11 co-axial cable for CCTV and TV, unarmoured, in 100 m and 305 m coils.", unit="coil", icon="wire", sub="data-cables",
  specs=[["Types", "RG-59, RG-6, RG-11 (copper or CCS)"], ["Packing", "100 m and 305 m coils"], ["Sheath", "Unarmoured"]])
P("coaxial-cable-armoured", name="Co-axial cable, armoured", short="Armoured RG-6 and RG-11 co-axial cable, sold per metre.", unit="m", icon="wire", sub="data-cables",
  specs=[["Types", "RG-6, RG-11"], ["Sheath", "Armoured"]])
for t, c100, c305, arm in [("RG-59", 4135, 12620, None), ("RG-6", 4230, 12895, 100.79), ("RG-11", 9990, 30460, 183.81), ("RG-6 CCS", 2870, 8755, None), ("RG-11 CCS", 5625, 17150, None)]:
    add("coaxial-cable", f"{t}, 100 m coil", c100); add("coaxial-cable", f"{t}, 305 m coil", c305); add("coaxial-cable-armoured", t, arm)

P("screened-cable", name="Braided screened cable, unarmoured", short="Multi-core flexible copper control cable with braided screen, unarmoured.", unit="m", icon="drum", sub="control-cables",
  specs=[["Conductor", "Flexible copper"], ["Screen", "Braided"], ["Cores", "2 to 24"], ["Size", "0.5 to 6 sq mm"], ["Armour", "Unarmoured"]])
SC_SIZES = [0.5, 0.75, 1, 1.5, 2.5, 4, 6]
for line in """2 149.00 175.25 207.00 260.00 407.00 594.00 789.00
3 175.25 219.40 263.00 343.00 532.00 794.00 1129.00
4 210.00 265.75 330.50 431.00 678.00 1020.00 1466.00
5 268.75 332.00 412.00 538.00 821.00 ------ ------
6 305.00 385.00 483.75 621.00 961.00
7 330.00 425.00 526.00 701.00 1118.00
8 361.00 475.00 592.00 796.00 1293.00
10 430.00 571.00 710.00 964.00 1443.00
12 493.00 673.00 842.00 1160.00 1846.00
14 582.00 786.00 977.00 1323.00 2034.00
16 637.00 861.00 1099.00 1496.00 2394.00
19 730.00 994.00 1294.00 1736.00 3090.00
24 907.00 1216.00 1572.00 2178.00 3874.00""".splitlines():
    v = nums(line)
    for s, p in zip(SC_SIZES, v[1:]): add("screened-cable", f"{int(v[0])}C x {sz(s)} sq mm", p)
for opt, p in [("4C x 10 sq mm", 2459.00), ("4C x 16 sq mm", 3801.00), ("4C x 25 sq mm", 6583.00)]: add("screened-cable", opt, p)

P("cctv-cable", name="CCTV cable", short="3+1 and 4+1 CCTV cable (co-axial plus power cores), in 90, 180 and 300 m coils or cut length.", unit="m", icon="wire", sub="data-cables",
  specs=[["Types", "3+1, 4+1"], ["Packing", "90 / 180 / 300 m coils"], ["Sheath", "Unarmoured or armoured"]])
add("cctv-cable", "3+1, unarmoured", 54.06); add("cctv-cable", "4+1, unarmoured", 62.50); add("cctv-cable", "Armoured", 142.16)
P("cctv-cable-coil", name="CCTV cable (coils)", short="3+1 and 4+1 CCTV cable in 90, 180 and 300 m coils.", unit="coil", icon="wire", sub="data-cables",
  specs=[["Types", "3+1, 4+1"], ["Packing", "90 / 180 / 300 m coils"]])
for t, a, b, c in [("3+1", 4865, 9730, 16217), ("4+1", 5625, 11250, 18750)]:
    add("cctv-cable-coil", f"{t}, 90 m coil", a); add("cctv-cable-coil", f"{t}, 180 m coil", b); add("cctv-cable-coil", f"{t}, 300 m coil", c)

P("speaker-wire", name="Speaker wire, oxygen-free copper", short="Oxygen-free copper speaker wire for PA and public-address systems, 90 m coils.", unit="coil", icon="wire", sub="data-cables",
  specs=[["Conductor", "Oxygen-free copper"], ["Packing", "90 m coil"]])
for t, p in [("23/36", 2640), ("40/36", 4220), ("70/36", 6275), ("1 sq mm", 6185), ("1.5 sq mm", 8805), ("2.5 sq mm", 14615), ("23/38", 1745), ("40/38", 2945), ("70/38", 4595)]:
    add("speaker-wire", f"{t}, 90 m coil", p)

# house / panel wire, multistrand (coils) -> existing product frls-wire
for line in """0.75 2200 9545 9725
1.00 2960 12250 12470
1.50 4325 17945 18300
2.50 6825 29785 30285
4.00 9995 30970 31375
6.00 14945 46355 46930
10.00 ------ 79770 80690
16.00 ------ 125495 126745""".splitlines():
    v = nums(line); s = v[0]; big = "300 m" if s <= 2.5 else "200 m"
    products.setdefault("frls-wire", dict(existing=True, rows=[]))
    add("frls-wire", f"{sz(s)} sq mm, FR, 90 m coil", v[1]); add("frls-wire", f"{sz(s)} sq mm, FR, {big} coil", v[2]); add("frls-wire", f"{sz(s)} sq mm, FRLSH, {big} coil", v[3])

P("jelly-telephone-cable", name="Jelly-filled telephone cable", short="Jelly-filled multi-pair telephone cable for underground runs, 0.5 mm, unarmoured or armoured.", unit="m", icon="drum", sub="data-cables",
  specs=[["Conductor", "Copper, 0.5 mm"], ["Pairs", "5 to 200"], ["Filling", "Petroleum jelly"]])
for line in """5 170 222
10 264 341
20 ------ 602
50 ------ 1332
100 ------ 2541
200 ------ 4664""".splitlines():
    v = nums(line); n = int(v[0])
    add("jelly-telephone-cable", f"{n} pair, unarmoured", v[1]); add("jelly-telephone-cable", f"{n} pair, armoured", v[2])

P("service-cable", name="Service cable, 2 core", short="2-core service cable for meter and service connections.", unit="m", icon="drum", sub="special-cables",
  specs=[["Cores", "2"], ["Size", "2.5 to 16 sq mm"]])
for s, p in [(2.5, 106.40), (4, 143.00), (6, 188.00), (10, 274.00), (16, 399.00)]: add("service-cable", f"2C x {sz(s)} sq mm", p)

P("lan-cable", name="LAN cable, 305 m box", short="CAT-6 UTP and FTP data cable for networks, unarmoured, 305 m box.", unit="box", icon="wire", sub="data-cables",
  specs=[["Category", "CAT-6"], ["Type", "UTP or FTP"], ["Packing", "305 m box"]])
P("lan-cable-armoured", name="LAN cable, armoured", short="Armoured CAT-6 UTP and FTP data cable for outdoor and buried runs, per metre.", unit="m", icon="wire", sub="data-cables",
  specs=[["Category", "CAT-6"], ["Type", "UTP or FTP"], ["Sheath", "Armoured"]])
add("lan-cable", "CAT-6 UTP, 305 m", 19145); add("lan-cable", "CAT-6 FTP, 305 m", 23395)
add("lan-cable-armoured", "CAT-6 UTP", 126.00); add("lan-cable-armoured", "CAT-6 FTP", 144.55)

P("submersible-cable", name="3-core flat submersible cable", short="3-core flat copper cable for submersible pumps.", unit="m", icon="drum", sub="special-cables",
  specs=[["Cores", "3, flat"], ["Conductor", "Copper"], ["Size", "1.5 to 35 sq mm"]])
for s, p in [(1.5, 138.15), (2.5, 223.65), (4, 346.20), (6, 506.65), (10, 885.80), (16, 1314.25), (25, 2148.35), (35, 3008.40)]: add("submersible-cable", f"3C x {sz(s)} sq mm", p)

P("welding-cable", name="Welding cable", short="Highly flexible copper welding cable.", unit="m", icon="drum", sub="special-cables",
  specs=[["Conductor", "Fine-stranded copper"], ["Size", "16 to 120 sq mm"]])
for s, p in [(16, 729.00), (25, 1116.00), (35, 1566.00), (50, 2215.00), (70, 3128.00), (95, 4125.00), (120, 5285.00)]: add("welding-cable", f"{sz(s)} sq mm", p)

# ---------------------------------------------------------------- page 3: instrumentation (list no. 6) and BMS (list no. 8)
INS = [0.5, 0.75, 1, 1.5, 2.5]
products.setdefault("instr-cable", dict(existing=True, rows=[]))
for kind, block in [("pair", """1 161 186 209 251 386
2 244 312 353 438 694
3 302 398 476 610 954
4 366 497 598 774 1220
5 447 617 729 931 1489
6 514 710 858 1125 1901
7 621 810 1010 1385 2081
8 658 909 1093 1430 2265
10 833 1097 1377 1875 2874
12 895 1272 1500 2062 3460
14 1038 1439 1817 2533 3902
16 1183 1584 2054 2831 4431
19 1346 1876 2391 3308 5192
24 1680 2415 3148 4025 6216"""), ("triad", """1 199 244 277 358 514
2 347 453 504 653 995
3 501 630 721 947 1399
4 546 745 860 1115 1840
5 698 927 1077 1456 2166
6 804 1071 1267 1681 2547
7 891 1188 1412 1893 2900
8 951 1296 1465 2019 3342
10 1187 1620 1922 2645 4081
12 1349 1860 2251 3089 4828
14 1536 2127 2575 3548 5558
16 1703 2370 2895 4020 6303
19 1963 2754 3370 4696 7391
24 2430 3446 4212 5912 9300"""), ("quad", "1 233 302 341 448 674")]:
    for line in block.splitlines():
        v = nums(line); n = int(v[0])
        for s, p in zip(INS, v[1:]): add("instr-cable", f"{n} {kind} x {sz(s)} sq mm, overall shielded", p)

P("bms-cable", name="Building management system (BMS) cable", short="Multi-core copper cable for building management, fire alarm and control wiring.", unit="m", icon="wire", sub="data-cables",
  specs=[["Conductor", "Flexible copper"], ["Cores", "2 to 24"], ["Size", "0.5 to 2.5 sq mm"], ["Packing", "100 / 300 m coils, 2000 m drums (drum packing 3% extra)"]])
for line in """2 96.35 124.05 149.10 195.85 307.60
3 120.90 161.35 201.85 270.10 431.00
4 149.25 198.65 254.50 351.00 557.75
5 180.50 247.75 316.00 425.00 694.00
6 207.75 285.00 366.00 503.00 816.00
7 229.00 326.00 415.00 572.00 974.00
8 268.00 370.00 472.00 666.00 1091.00
10 322.00 447.00 577.00 809.00 1313.00
12 372.50 527.00 684.00 959.00 1582.00
14 434.00 611.00 805.00 1082.00 ------
16 484.00 695.00 901.00 1271.00 ------
19 560.00 812.00 1057.00 1389.00 ------
24 698.00 1016.00 1330.00 1878.00 ------""".splitlines():
    v = nums(line)
    for s, p in zip(INS, v[1:]): add("bms-cable", f"{int(v[0])}C x {sz(s)} sq mm", p)

# ---------------------------------------------------------------- page 4: armoured LT and HT cables (list no. 6)
products.setdefault("control-cable", dict(existing=True, rows=[]))
for line in """2 291.00 410.00
3 371.00 545.00
4 466.00 702.00
5 592.00 872.00
6 715.00 1023.00
7 745.00 1190.00
8 847.00 1372.00
10 1061.00 1629.00
12 1193.00 1929.00
14 1369.00 2262.00
16 1566.00 2556.00
19 1856.00 3003.00
24 2322.00 3783.00
27 2632.00 4312.00
30 2933.00 5185.00
37 3806.00 6054.00
44 4444.00 7072.00
61 6545.00 10254.00""".splitlines():
    v = nums(line); n = int(v[0])
    add("control-cable", f"{n}C x 1.5 sq mm", v[1]); add("control-cable", f"{n}C x 2.5 sq mm", v[2])

products.setdefault("lt-xlpe-cu", dict(existing=True, rows=[]))
for line in """4 565.00 784.00 1020.00 1423.00 1689.00
6 804.00 1135.00 1476.00 2115.00 2542.00
10 1304.00 1857.00 2458.00 3253.00 ------
16 1845.00 2759.00 3625.00 4846.00 ------""".splitlines():
    v = nums(line)
    for c, p in zip(["2C", "3C", "4C", "5C", "6C"], v[1:]): add("lt-xlpe-cu", f"{c} x {sz(v[0])} sq mm", p)
for line in """25 1796.00 4437.00 5384.00 5902.00 9105.00
35 2452.00 6401.00 7330.00 8469.00 12549.00
50 3434.00 8637.00 10169.00 11542.00 17256.00
70 4732.00 12525.00 14623.00 16773.00 ------
95 6460.00 17936.00 20780.00 23697.00 ------
120 8097.00 22120.00 26358.00 29496.00 ------
150 10062.00 27224.00 31536.00 36501.00 ------
185 12374.00 34480.00 40307.00 45666.00 ------
240 15960.00 44972.00 51947.00 59707.00 ------
300 19878.00 57441.00 65689.00 75772.00 ------
400 26416.00 74287.00 83161.00 103484.00 ------""".splitlines():
    v = nums(line)
    for c, p in zip(["1C", "3C", "3.5C", "4C", "5C"], v[1:]): add("lt-xlpe-cu", f"{c} x {sz(v[0])} sq mm", p)

products.setdefault("lt-xlpe-al", dict(existing=True, rows=[]))
for line in """2.5 ------ 220.00 236.00 ------ 261.00
4 ------ 236.00 278.00 ------ 309.00
6 ------ 297.00 346.00 ------ 387.00
10 ------ 342.00 409.00 ------ 535.00
16 237.00 398.00 455.00 ------ 580.00
25 296.00 410.00 545.00 640.00 688.00
35 368.00 525.00 746.00 826.00 941.00
50 469.00 709.00 966.00 1102.00 1241.00
70 596.00 903.00 1297.00 1501.00 1683.00
95 729.00 1168.00 1668.00 1902.00 2219.00
120 873.00 1439.00 2041.00 2384.00 2716.00
150 1040.00 1761.00 2528.00 2780.00 3281.00
185 1262.00 2150.00 3128.00 3535.00 4133.00
240 1568.00 2720.00 4047.00 4506.00 5345.00
300 1906.00 3346.00 5005.00 5589.00 6606.00
400 2461.00 4386.00 6351.00 7092.00 8494.00
500 2984.00 6090.00 8534.00 10050.00 11270.00
630 3684.00 7490.00 10849.00 12314.00 14794.00""".splitlines():
    v = nums(line)
    for c, p in zip(["1C", "2C", "3C", "3.5C", "4C"], v[1:]): add("lt-xlpe-al", f"{c} x {sz(v[0])} sq mm", p)

products.setdefault("ht-xlpe", dict(existing=True, rows=[]))
HT_COLS = ["6.6 kV (UE) / 11 kV (E), strip armoured", "6.6 kV (UE) / 11 kV (E), round wire armoured", "22 kV (E), strip armoured", "22 kV (E), round wire armoured", "33 kV (E), strip armoured", "33 kV (E), round wire armoured"]
for line in """35 1773.00 2216.00 ------ ------ ------ ------
50 2135.00 2669.00 ------ ------ ------ ------
70 2593.00 3241.00 ------ ------ ------ ------
95 3095.00 3869.00 3990.00 4988.00 5098.00 6373.00
120 3633.00 4541.00 4448.00 5560.00 5717.00 7146.00
150 4250.00 5313.00 5336.00 6670.00 6656.00 8320.00
185 4984.00 6230.00 5877.00 7346.00 7332.00 9165.00
240 6339.00 7924.00 7028.00 8785.00 8440.00 10550.00
300 7201.00 9001.00 8367.00 10459.00 9652.00 12065.00
400 9174.00 11468.00 10274.00 12843.00 11561.00 14451.00""".splitlines():
    v = nums(line)
    for col, p in zip(HT_COLS, v[1:]): add("ht-xlpe", f"3C x {sz(v[0])} sq mm Al, {col}", p)

# ---------------------------------------------------------------- Keshava's selling discount off the Polycab list (set 4 Dec 2026)
# The list rate is kept as the struck-through price (mrp); the shop price is list x (1 - discount).
DISCOUNT = {
  "frls-wire": 44,                                                                       # house wire
  "flex-cable": 54, "control-cable": 54, "instr-cable": 54, "screened-cable": 54, "bms-cable": 54,   # flexible / control / instrumentation
  "lt-xlpe-cu": 40, "lt-xlpe-al": 40, "ht-xlpe": 40,                                    # armoured power
  "telephone-cable": 40, "jelly-telephone-cable": 40, "coaxial-cable": 40, "coaxial-cable-armoured": 40, "cctv-cable": 40,
  "cctv-cable-coil": 40, "speaker-wire": 40, "lan-cable": 40, "lan-cable-armoured": 40, "submersible-cable": 40,
  "welding-cable": 40, "service-cable": 40,                                              # data & special
}
assert set(DISCOUNT) == set(products), set(products) ^ set(DISCOUNT)
def sale(pid, lp): return round(lp * (1 - DISCOUNT[pid] / 100), 2)

# ---------------------------------------------------------------- output
EXISTING_NOTE = {  # corrections to existing product texts so they match the price list
  "ht-xlpe": ("HT XLPE armoured cable, aluminium", "Medium-voltage aluminium cable for HT feeders and transformers: 6.6, 11, 22 and 33 kV.",
              [["Voltage", "6.6 kV (UE), 11 kV (E), 22 kV (E), 33 kV (E)"], ["Conductor", "Aluminium"], ["Cores", "3"], ["Size", "35 to 400 sq mm"], ["Armour", "Galvanised steel strip or round wire"], ["Standard", "IS 7098 (Part 2)"]]),
}

def q(s): return "null" if s is None else "'" + str(s).replace("'", "''") + "'"
counts = {pid: len(p["rows"]) for pid, p in products.items()}
total = sum(counts.values())
for pid, p in products.items():
    opts = [o for o, _ in p["rows"]]
    assert len(opts) == len(set(opts)), f"duplicate options in {pid}"
    assert all(pr > 0 for _, pr in p["rows"]), pid

icons = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))["icons"]
L = ["-- Polycab prices for Keshava Industrial Supplies, generated by scripts/pricelists/polycab_2026_12.py",
     "-- Source: Polycab price lists no. 8 (w.e.f. 1 Dec 2026) and no. 6 (w.e.f. 24 Oct 2026). Rates before GST.",
     "-- Shop price = list less Keshava's discount (44% house wire, 54% flexible/control/instrumentation, 40% the rest); list kept as mrp.",
     "-- Run once in the Supabase SQL editor after the migrations and seed.sql. Safe to re-run (updates in place).",
     f"-- {len(products)} products, {total} prices.", "begin;"]
# the catalogue structure (scripts/taxonomy.py), so every product's sub-category exists
for k, (cid, name, blurb, _) in enumerate(taxonomy.CATEGORIES):
    L.append(f"insert into categories (id,name,blurb,sort) values ({q(cid)},{q(name)},{q(blurb)},{k}) on conflict (id) do update set name=excluded.name, blurb=excluded.blurb, sort=excluded.sort;")
for sid, cid, name, desc, sort in taxonomy.SUBS:
    L.append(f"insert into subcategories (id,category_id,name,description,sort) values ({q(sid)},{q(cid)},{q(name)},{q(desc)},{sort}) "
             "on conflict (id) do update set category_id=excluded.category_id, name=excluded.name, description=excluded.description, sort=excluded.sort;")
for pid, p in products.items():
    opts = json.dumps([o for o, _ in p["rows"]], ensure_ascii=False)
    if p.get("existing"):
        extra = ""
        if pid in EXISTING_NOTE:
            n, s, sp = EXISTING_NOTE[pid]; extra = f", name={q(n)}, short={q(s)}, specs={q(json.dumps(sp, ensure_ascii=False))}::jsonb"
        cat, sub, sort = taxonomy.place(pid)
        L.append(f"update products set options={q(opts)}::jsonb, brands=(case when brands ? '{BRAND}' then brands else brands || '[\"{BRAND}\"]'::jsonb end){extra}, "
                 f"category_id={q(cat)}, subcategory_id={q(sub)}, sort={sort} where id={q(pid)};")
    else:
        cat, sub, sort = taxonomy.place(pid)
        L.append("insert into products (id,category_id,subcategory_id,name,short,specs,options,brands,unit,icon_svg,hsn,gst_rate,sort) values ("
                 f"{q(pid)},{q(cat)},{q(sub)},{q(p['name'])},{q(p['short'])},{q(json.dumps(p['specs'], ensure_ascii=False))}::jsonb,{q(opts)}::jsonb,'[\"{BRAND}\"]'::jsonb,"
                 f"{q(p['unit'])},{q(icons[p['icon']])},'8544',18,{sort}) on conflict (id) do update set category_id=excluded.category_id, subcategory_id=excluded.subcategory_id, sort=excluded.sort, name=excluded.name, short=excluded.short, "
                 "specs=excluded.specs, options=excluded.options, unit=excluded.unit;")
        L.append(f"update products set brands=(case when brands ? '{BRAND}' then brands else brands || '[\"{BRAND}\"]'::jsonb end) where id={q(pid)};")
for pid, p in products.items():
    vals = ",\n  ".join(f"({q(pid)},{q(o)},{q(BRAND)},{sale(pid, pr):.2f},{pr:.2f})" for o, pr in p["rows"])
    L.append(f"-- {pid}: {DISCOUNT[pid]}% off list")
    L.append(f"insert into list_prices (product_id,option,brand,price,mrp) values\n  {vals}\non conflict (product_id,option,brand) do update set price=excluded.price, mrp=excluded.mrp;")
L.append("commit;")
os.makedirs(os.path.join(ROOT, "supabase", "data"), exist_ok=True)
open(os.path.join(ROOT, "supabase", "data", "polycab_2026_12.sql"), "w", encoding="utf-8").write("\n".join(L) + "\n")
with open(os.path.join(ROOT, "data", "polycab_2026_12.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["code", "size", "brand", "price_before_gst", "mrp_list_before_gst", "discount_pct", "unit", "product"])
    for pid, p in products.items():
        unit = p.get("unit") or {"frls-wire": "coil"}.get(pid, "m")
        for o, pr in p["rows"]: w.writerow([pid, o, BRAND, f"{sale(pid, pr):.2f}", f"{pr:.2f}", DISCOUNT[pid], unit, p.get("name", pid)])
for pid, n in counts.items(): print(f"{pid:24s} {n:4d}")
print("total", total)
