"""The shop's catalogue structure: categories, sub-categories, and which sub-category each product sits in.

Single source of truth, read by scripts/export_catalog.py, scripts/pricelists/*.py and scripts/make_structure_sql.py
(which writes supabase/migrations/0006_catalogue_structure.sql for databases loaded before this structure).

How it is organised (December 2026):
  * By what a buyer is looking for, not by brand: "MCCBs" holds the any-brand MCCB first, then ABB, Legrand and
    Siemens ranges, then their accessories.
  * Switchgear, which had grown to 98 product lines in 7 sub-categories, is split into Circuit protection,
    Motor control & automation, Metering & power quality, and Switches & sockets.
  * Cable accessories and cable management get their own category; cables are grouped by use.
  * Each sub-category holds roughly 3 to 12 product lines.
  * Product pages keep their addresses (/p/<id>). Old category and sub-category addresses redirect (OLD_CATEGORY,
    OLD_SUB, used by lib/catalogue-redirects.ts).
"""

# id, name, blurb, art taken from the main site's category (art_svg)
CATEGORIES = [
    ("circuit-protection", "Circuit breakers & protection",
     "MCBs, RCCBs, MCCBs, ACBs, distribution boards, changeovers, fuses, isolators and surge protection.", "switchgear"),
    ("motor-control", "Motor control & automation",
     "Contactors, overload relays, MPCBs, starters, soft starters, relays, push buttons and machine safety.", "switchgear"),
    ("cables", "Cables & wires",
     "House wires, flexible, power, control, instrumentation, data, CCTV, solar and submersible cables.", "cables"),
    ("cable-management", "Cable accessories & management",
     "Lugs, glands, joints and terminations; cable trays, conduits, trunking and floor boxes.", "cables"),
    ("wiring-devices", "Switches, sockets & door entry",
     "Modular switches and sockets, cover plates, industrial plugs and sockets, video door entry.", "switchgear"),
    ("metering-power-quality", "Metering & power quality",
     "Energy meters, network analysers, current transformers, capacitors and harmonic filters.", "switchgear"),
    ("lighting", "Industrial lighting",
     "LED fittings for sheds, yards, roads, control rooms and hazardous areas.", "lighting"),
    ("motors-pumps", "Motors, gearboxes & pumps",
     "Motors, gearboxes, pump sets, bearings and transmission spares, plus rewinding and overhaul.", "motors-pumps"),
    ("fire", "Fire-fighting",
     "Hydrant, sprinkler and extinguisher equipment for plants, depots and buildings.", "fire"),
    ("safety", "Earthing, safety & tools",
     "Earthing and lightning protection, PPE, test instruments and site consumables.", "safety"),
]

# category -> [(sub id, name, description, [product ids in display order])]
# Order inside a sub-category: the any-brand product first, then brand ranges, then accessories and spares.
TREE = {
    "circuit-protection": [
        ("mcb-rccb", "MCBs, RCCBs & RCBOs", "Miniature circuit breakers, residual current breakers and their add-ons, 1 to 4 pole.",
         ["mcb", "rccb", "abb-mcb", "abb-rccb", "legrand-dx3-mcb", "legrand-rccb", "siemens-mcb", "siemens-rccb",
          "abb-mcb-accessories", "legrand-dx3-accessories", "siemens-mcb-accessories"]),
        ("distribution-boards", "Distribution boards & enclosures", "SPN and TPN distribution boards, consumer units and modular enclosures.",
         ["dist-board", "abb-distribution-boards", "legrand-distribution-boards", "siemens-distribution-boards"]),
        ("mccb", "MCCBs & accessories", "Moulded case circuit breakers with thermal-magnetic and electronic releases, and their accessories.",
         ["mccb", "abb-mccb", "legrand-dpx-mccb", "legrand-drx-mccb", "siemens-3va-mccb", "siemens-3vj-mccb", "siemens-3vm-mccb",
          "abb-mccb-accessories", "legrand-mccb-accessories", "siemens-3va-accessories", "siemens-3vj-accessories"]),
        ("acb", "Air circuit breakers (ACB)", "Air circuit breakers for main incomers and bus couplers, fixed and draw-out.",
         ["acb", "abb-acb", "legrand-dmx-acb", "siemens-acb"]),
        ("changeover", "Changeover & transfer switches", "Manual changeover switches and automatic transfer switches for DG and mains.",
         ["changeover", "abb-changeover", "legrand-changeover", "siemens-changeover"]),
        ("switch-disconnectors", "Isolators & switch disconnectors", "Isolators, load-break switch disconnectors and switch-fuse units.",
         ["isolator", "abb-switch-disconnectors", "siemens-switch-disconnectors"]),
        ("fuses", "HRC & semiconductor fuses", "HRC fuse links, fuse bases and semiconductor fuses.",
         ["abb-fuses", "siemens-fuses"]),
        ("surge-protection", "Surge protection (SPD)", "Type 1, 2 and 3 surge protection devices for panels and distribution boards.",
         ["abb-spd", "legrand-spd", "siemens-spd"]),
        ("more-protection", "More catalogue items", "Further ABB, Legrand and Siemens catalogue numbers: search by catalogue number.",
         ["legrand-other"]),
    ],
    "motor-control": [
        ("contactors", "Contactors & accessories", "Power contactors, modular contactors, auxiliary blocks, coils and spares.",
         ["contactor", "abb-contactors", "legrand-contactors", "siemens-contactors", "siemens-insta-contactors",
          "abb-contactor-accessories", "siemens-contactor-accessories"]),
        ("overload-relays", "Overload relays", "Thermal and electronic overload relays matched to contactors.",
         ["olr", "abb-overload-relays", "legrand-overload-relays", "siemens-overload-relays"]),
        ("mpcb", "Motor protection breakers (MPCB)", "Manual motor starters and motor protection circuit breakers.",
         ["mpcb", "abb-mpcb", "legrand-mpcb", "siemens-mpcb"]),
        ("starters", "Starters & soft starters", "DOL and star-delta starters, soft starters, load feeders and motor management.",
         ["dol-starter", "star-delta", "abb-starters", "abb-softstarters", "siemens-starters", "siemens-softstarters"]),
        ("relays-timers", "Relays & timers", "Timer relays, monitoring relays and earth-leakage relays.",
         ["timer", "abb-relays", "siemens-relays"]),
        ("push-buttons", "Push buttons, pilot lights & cam switches", "Push buttons, selector switches, indicating lamps, stations and cam switches.",
         ["push-button", "lamp", "abb-push-buttons", "siemens-push-buttons", "siemens-control-switches"]),
        ("machine-safety", "Machine safety & position switches", "Safety relays, light curtains, interlocks, position switches and arc protection.",
         ["abb-machine-safety", "siemens-position-switches", "abb-arc-guard"]),
        ("power-supplies", "Power supplies & interfaces", "DIN-rail power supplies and communication interfaces.",
         ["abb-power-supplies", "abb-interfaces"]),
    ],
    "cables": [
        ("house-wires", "House wires", "FR, FRLS and earthing wires in 90 m and 180 m coils.",
         ["frls-wire", "earth-wire"]),
        ("flexible-cables", "Flexible cables", "Single and multi-core flexible copper cables, FR and FRLS.",
         ["flex-cable", "fr-flex-cable"]),
        ("power-cables", "LT & HT power cables", "Armoured XLPE power cables, aluminium and copper, 1.1 kV to 33 kV.",
         ["lt-xlpe-al", "lt-xlpe-cu", "ht-xlpe"]),
        ("control-cables", "Control & instrumentation cables", "Armoured control cables, instrumentation pairs and triads, screened cables.",
         ["control-cable", "instr-cable", "screened-cable"]),
        ("data-cables", "Data & communication cables", "LAN, structured cabling, telephone and building management cables.",
         ["lan-cable", "lan-cable-armoured", "legrand-structured-cabling", "telephone-cable", "jelly-telephone-cable", "bms-cable"]),
        ("cctv-cables", "CCTV, co-axial & speaker cables", "CCTV, co-axial and speaker cables, in coils and by the metre.",
         ["cctv-cable-coil", "cctv-cable", "coaxial-cable", "coaxial-cable-armoured", "speaker-wire"]),
        ("special-cables", "Submersible, solar & welding cables", "Flat submersible, solar DC, welding and 2-core service cables.",
         ["submersible-cable", "solar-cable", "welding-cable", "service-cable"]),
    ],
    "cable-management": [
        ("terminations", "Lugs, glands & terminations", "Cable lugs, glands, heat-shrink terminations, joint kits, ties and markers.",
         ["lugs", "glands", "heat-shrink", "joint-kit", "ties-ferrules"]),
        ("cable-trays", "Cable trays & conduits", "Ladder and perforated cable trays, conduits and fittings.",
         ["ladder-tray", "perforated-tray", "conduit"]),
        ("trunking", "Trunking, floor boxes & desk power", "Trunking, raceways, floor boxes and desk power units.",
         ["legrand-trunking"]),
    ],
    "wiring-devices": [
        ("modular-switches", "Modular switches & sockets", "Modular switches, sockets, regulators, plates and boxes for homes and offices.",
         ["legrand-classic-elite", "legrand-round-square", "legrand-arteor", "legrand-myrius", "legrand-britzy", "legrand-wiring-devices",
          "abb-wiring-devices", "siemens-wiring-devices"]),
        ("industrial-plugs", "Industrial plugs & sockets", "IP44 and IP67 industrial plugs, sockets and couplers.",
         ["legrand-industrial-plugs"]),
        ("door-entry", "Video door entry & sensors", "Video door phones, intercoms and movement detectors.",
         ["legrand-door-entry"]),
    ],
    "metering-power-quality": [
        ("meters", "Meters & current transformers", "Multifunction meters, energy meters, network analysers, time switches and CTs.",
         ["mfm", "ct", "abb-meters", "legrand-meters", "siemens-meters"]),
        ("power-quality", "Capacitors & harmonic filters", "LV power capacitors, capacitor-duty contactors, detuned reactors and filters.",
         ["siemens-capacitors", "legrand-power-quality", "siemens-capacitor-contactors"]),
    ],
    "lighting": [
        ("high-bay", "High-bay & well-glass", "LED high-bays and well-glass fittings for sheds and warehouses.",
         ["led-high-bay", "led-well-glass"]),
        ("area", "Flood, street & area lighting", "LED flood and street lights, poles, timers and photocells.",
         ["led-flood", "led-street", "light-pole", "photocell"]),
        ("hazardous", "Hazardous-area lighting", "Flameproof LED fittings and junction boxes for gas and dust zones.",
         ["flp-well-glass", "flp-tube", "flp-junction"]),
        ("indoor", "Indoor & emergency", "LED battens, panels, emergency lights and exit signs.",
         ["led-batten", "led-panel", "emergency-light"]),
    ],
    "motors-pumps": [
        ("motors", "Electric motors", "TEFC, flameproof, crane-duty, smoke-venting and geared motors.",
         ["tefc-motor", "flp-motor", "geared-motor", "abb-tefc-motors", "abb-m3bp-motors", "abb-flameproof-motors",
          "abb-crane-duty-motors", "abb-smoke-venting-motors", "bonfiglioli-motors"]),
        ("gearboxes", "Gearboxes & speed reducers", "Worm, helical, bevel-helical and shaft-mounted gearboxes and their accessories.",
         ["bonfiglioli-worm-gearboxes", "bonfiglioli-as-series", "bonfiglioli-a-series", "bonfiglioli-f-series",
          "bonfiglioli-ta-series", "bonfiglioli-worm-accessories"]),
        ("pumps", "Pumps", "Centrifugal, monoblock and dewatering pumps.",
         ["centrifugal-pump", "monoblock-pump", "dewatering-pump"]),
        ("transmission", "Bearings & transmission", "Bearings, couplings, V-belts, pulleys and mechanical seals.",
         ["bearings", "couplings", "v-belts", "mech-seals"]),
        ("repair", "Rewinding & overhaul services", "Motor rewinding and pump overhaul by our own workshop.",
         ["motor-rewinding", "pump-overhaul"]),
    ],
    "fire": [
        ("hydrant", "Hydrant system", "Landing valves, hoses, branch pipes, hose reels and hose boxes.",
         ["hydrant-valve", "fire-hose", "branch-pipe", "hose-reel", "hose-box"]),
        ("sprinkler", "Sprinklers & valves", "Sprinkler heads, valves and pressure gauges.",
         ["sprinkler-head", "butterfly-valve", "gate-valve", "pressure-gauge"]),
        ("extinguishers", "Fire extinguishers", "ABC, CO₂, foam and modular extinguishers.",
         ["abc-extinguisher", "co2-extinguisher", "foam-extinguisher", "modular-extinguisher"]),
    ],
    "safety": [
        ("earthing", "Earthing & lightning protection", "Earth electrodes, compound, strips, pit covers and lightning arresters.",
         ["earth-electrode", "earth-compound", "earth-strip", "pit-cover", "ese-arrester", "air-terminal"]),
        ("ppe", "Personal protective equipment", "Helmets, safety shoes, electrical gloves, harnesses, mats and jackets.",
         ["helmet", "safety-shoes", "elec-gloves", "harness", "insulating-mat", "reflective-jacket"]),
        ("tools", "Test instruments & tools", "Insulation and earth testers, clamp meters, crimping tools and consumables.",
         ["insulation-tester", "earth-tester", "clamp-meter", "crimping-tool", "insulation-tape"]),
    ],
}

# Product lines that no longer exist: their catalogue numbers now sit in the right ranges. Hidden (active = false).
RETIRED = ["abb-other", "siemens-other"]

# Where old addresses go. Category pages: /<old> -> /<new>. Sub-category filters: ?sub=<old> -> /<cat>?sub=<new>.
OLD_CATEGORY = {"switchgear": "circuit-protection"}
OLD_SUB = {"mcb-db": "mcb-rccb", "mccb-acb": "mccb", "control": "push-buttons", "fuses-isolators": "switch-disconnectors",
           "wires": "house-wires", "accessories": "terminations", "cable-mgmt": "cable-trays", "wiring-devices": "modular-switches"}

# ---------------------------------------------------------------- derived
SUBS = []          # (id, category, name, description, sort)
PLACE = {}         # product id -> (category, sub, sort)
for cat, subs in TREE.items():
    for si, (sid, name, desc, pids) in enumerate(subs):
        SUBS.append((sid, cat, name, desc, si))
        for pi, pid in enumerate(pids):
            assert pid not in PLACE, f"{pid} placed twice"
            PLACE[pid] = (cat, sid, pi)
SUB_CAT = {s[0]: s[1] for s in SUBS}
assert len({s[0] for s in SUBS}) == len(SUBS), "duplicate sub-category id"
assert set(TREE) == {c[0] for c in CATEGORIES}
for old, new in OLD_SUB.items():
    assert new in SUB_CAT, new
    assert old not in SUB_CAT, f"old sub id {old} is still in use"


def place(pid, default=None):
    """(category, sub-category, sort) for a product; default if the product is not in the tree."""
    if pid in PLACE: return PLACE[pid]
    if default is None: raise KeyError(f"product {pid} is not placed in scripts/taxonomy.py")
    return default
