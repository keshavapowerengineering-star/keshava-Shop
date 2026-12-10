#!/usr/bin/env python3
"""Combined price list (ABB, Siemens, Legrand, Bonfiglioli, Finolex; 24,026 rows) -> shop data.

Usage:  python3 -I scripts/pricelists/combined_2026_12.py [path/to/combined.csv]
Reads:  data/pricelists/combined_price_list_all_brands.csv (default)
Writes: data/pricelists/combined_2026_12.json       loaded by `npm run load:prices` (scripts/load-prices.mjs)
        supabase/data/combined_2026_12_partNN.sql  the same data as SQL, for the Supabase SQL editor (run in order)
        data/combined_2026_12.csv                  every item as a row: product, catalogue no., price, list, pack
        data/combined_2026_12_report.txt           what was left out or held back, and why

How the rows become products
  * ABB, Siemens, Legrand and Bonfiglioli: catalogue numbers are grouped into product lines (for example
    "Siemens SENTRON 3VA MCCBs"). Each line is one product page; its options are the catalogue numbers, and each
    catalogue number keeps its description and standard pack (products.option_info).
  * Finolex: rows go into the matching existing cable products (house wire, flexible, submersible, telephone,
    CCTV, co-axial, LAN, speaker) as a second brand next to Polycab, per metre or per coil like Polycab.
    Industrial FR flexible and solar cable become two new products.

Prices
  * ABB, Siemens, Bonfiglioli, Finolex: the list price is taken as BEFORE GST (GST is added in the shop).
  * Legrand: the list gives MRP, which in India includes GST; the shop stores MRP / 1.18 as the price before GST.
  * DISCOUNT below is Keshava's selling discount off list, per brand (0 = sell at list). The list is kept as mrp
    and shows struck through when the discount is above 0.
  * Held back as "price on request": rows with no price, and catalogue numbers that appear more than once in the
    list with different prices (one of them is a reading error in the source; we do not publish a guess).
  * Left out: incomplete catalogue numbers (ending in "/"), rows from "Discontinued" sections, and page headers.
"""
import csv, json, os, re, sys, collections
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import taxonomy   # scripts/taxonomy.py: where each product sits in the catalogue

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "data", "pricelists", "combined_price_list_all_brands.csv")
TAG = "combined_2026_12"

# ---------------------------------------------------------------- Keshava's selling discount off list, per brand (%)
DISCOUNT = {"ABB": 0, "Siemens": 0, "Legrand": 0, "Bonfiglioli": 0, "Finolex": 0}
GST_IN_LIST = {"Legrand"}        # list price includes 18% GST (MRP)

# ---------------------------------------------------------------- product lines
# (brand, pattern on "group | description | catalogue no.", product id, name, sub-category (unused: scripts/taxonomy.py
#  places every product), HSN suggestion, icon)
# First match wins, so accessories and specific ranges come before the broad ones. HSN is a suggestion for the CA.
L = []
def line(brand, pat, pid, name, sub, hsn="", icon="breaker"):
    L.append((brand, re.compile(pat, re.I), pid, name, sub, hsn, icon))

# ABB electrification
line("ABB", r"9AKK|ELECTRICAL INSTALLATION SOLUTIONS? FOR BUILDINGS", "-skip-", "", "")
line("ABB", r"Arc Guard", "abb-arc-guard", "ABB Arc Guard system TVOC-2", "control", "8536", "button")
line("ABB", r"Accessories for Tmax|Tmax XT conversion kit|Tmax XT \(Withdrawable\)|Rotary handle|Motor operator with direct|Pad Lock|Key lock|Spreaded terminals", "abb-mccb-accessories", "ABB MCCB accessories (Tmax XT, Formula)", "mccb-acb", "8538", "breaker")
line("ABB", r"SACE Formula Air|Emax", "abb-acb", "ABB SACE air circuit breakers", "mccb-acb", "8536", "breaker")
line("ABB", r"Tmax|Formula DS|Molded case|Protection: |Ekip|MCCB ENCL|XT[1-7]", "abb-mccb", "ABB Tmax XT and SACE Formula MCCBs", "mccb-acb", "8536", "breaker")
line("ABB", r"transfer switch|TruONE|TruControl|Compact ATS|change-?over|OTM", "abb-changeover", "ABB changeover and automatic transfer switches", "mccb-acb", "8536", "breaker")
line("ABB", r"HRC fuse|OFAF|OFF HRC", "abb-fuses", "ABB HRC fuse links and bases", "fuses-isolators", "8536", "breaker")
line("ABB", r"OESA|OT Plus|OT switch|OT manual|InLine|ZLBM|Switch disconnectors, isolators|Safety switches & enclosed|DC switch disconnectors|Fusegear", "abb-switch-disconnectors", "ABB switch disconnectors and fuse switches", "fuses-isolators", "8536", "breaker")
line("ABB", r"Surge protection|OVR", "abb-spd", "ABB surge protection devices (OVR)", "fuses-isolators", "8535", "breaker")
line("ABB", r"IVIE|Tvisha|LIORA|Moon white|Stone grey|mechanisms|flush boxes|Surface boxes|Busch|Millenium|AMD|rocker|ITM2USBC|\bplate\b", "abb-wiring-devices", "ABB switches and sockets (IVIE, Tvisha, Liora)", "wiring-devices", "8536", "button")
line("ABB", r"RCCB|RCBO|Residual|AP-R|DSB201", "abb-rccb", "ABB RCCBs and RCBOs", "mcb-db", "8536", "breaker")
line("ABB", r"Auxiliary elements|operating and auto-reclosing|Rotary operating mechanism for SB", "abb-mcb-accessories", "ABB MCB and RCCB accessories", "mcb-db", "8538", "breaker")
line("ABB", r"\bDB\b|Distribution Board|consumer unit|enclosures|segment|SHPPI|SHDB|SVTDB|Mistral|Enclosures", "abb-distribution-boards", "ABB distribution boards and enclosures", "mcb-db", "8537", "db")
line("ABB", r"characteristic|SB20\dM|SB200|MCB|S800|ARC1", "abb-mcb", "ABB miniature circuit breakers (MCBs)", "mcb-db", "8536", "breaker")
line("ABB", r"Accessories for AF|Accessories for contactors|Spares for contactors|Adapter and accessories|Accessories for MS1", "abb-contactor-accessories", "ABB contactor and starter accessories", "starters", "8538", "contactor")
line("ABB", r"contactor", "abb-contactors", "ABB contactors (AF, AX, ESB, mini)", "starters", "8536", "contactor")
line("ABB", r"overload relay", "abb-overload-relays", "ABB thermal and electronic overload relays", "starters", "8536", "contactor")
line("ABB", r"MS116|MS132|MS165|MO132", "abb-mpcb", "ABB manual motor starters (MS / MO)", "starters", "8536", "contactor")
line("ABB", r"Softstarter|compact starters", "abb-softstarters", "ABB soft starters", "starters", "8504", "db")
line("ABB", r"starter|UMC100|motor starting portfolio", "abb-starters", "ABB DOL and star-delta starters, motor management", "starters", "8537", "db")
line("ABB", r"Sentry|Orion|JSHD|Safety mat|safety controller|Safety and process locks|MKey|Three positional|Pluggable safety", "abb-machine-safety", "ABB machine safety (Jokab: relays, light curtains, locks)", "control", "8536", "button")
line("ABB", r"relay|CT-X|ELR|Earth fault|Measuring and monitoring", "abb-relays", "ABB relays, timers and earth-leakage relays", "starters", "8536", "contactor")
line("ABB", r"Pilot|push|Emergency|selector|Joystick|Machine stop|Operator|CP1-|Modular • product", "abb-push-buttons", "ABB push buttons, selector switches and pilot lights", "control", "8536", "button")
line("ABB", r"M1M|M1A|M4M|Measurement|meter|DBT|time switch|Timer digital", "abb-meters", "ABB energy meters, network analysers and time switches", "control", "9028", "meter")
line("ABB", r"Input voltage range|Rated output", "abb-power-supplies", "ABB DIN-rail power supplies", "control", "8504", "meter")
line("ABB", r"Ethernet interfaces|Fieldbus", "abb-interfaces", "ABB communication interfaces", "control", "8517", "meter")
# ABB motors
line("ABB-M", r"Flame ?Proof|FLP", "abb-flameproof-motors", "ABB flameproof motors (IE2, IE3, IE4)", "motors", "8501", "motor")
line("ABB-M", r"Smoke Venting", "abb-smoke-venting-motors", "ABB smoke-venting motors", "motors", "8501", "motor")
line("ABB-M", r"Crane", "abb-crane-duty-motors", "ABB crane-duty motors (DOL and VFD)", "motors", "8501", "motor")
line("ABB-M", r"M3BP|HIOPT", "abb-m3bp-motors", "ABB M3BP cast-iron motors", "motors", "8501", "motor")
line("ABB-M", r".", "abb-tefc-motors", "ABB TEFC induction motors (IE2, IE3, IE4)", "motors", "8501", "motor")
# Bonfiglioli
line("Bonfiglioli", r"Motors", "bonfiglioli-motors", "Bonfiglioli AC motors (BN, BE, BX)", "motors", "8501", "motor")
line("Bonfiglioli", r"A Series Bevel", "bonfiglioli-a-series", "Bonfiglioli A series bevel-helical gearboxes", "gearboxes", "8483", "bearing")
line("Bonfiglioli", r"AS Series", "bonfiglioli-as-series", "Bonfiglioli AS series inline helical gearboxes", "gearboxes", "8483", "bearing")
line("Bonfiglioli", r"F Series", "bonfiglioli-f-series", "Bonfiglioli F series shaft-mounted gearboxes", "gearboxes", "8483", "bearing")
line("Bonfiglioli", r"TA Series", "bonfiglioli-ta-series", "Bonfiglioli TA series shaft-mounted speed reducers", "gearboxes", "8483", "bearing")
line("Bonfiglioli", r"Accessories for VF", "bonfiglioli-worm-accessories", "Bonfiglioli VF and W gearbox accessories", "gearboxes", "8483", "bearing")
line("Bonfiglioli", r"VF|W Series|Worm|Heliworm", "bonfiglioli-worm-gearboxes", "Bonfiglioli VF, W and VFR worm gearboxes", "gearboxes", "8483", "bearing")
# Siemens
line("Siemens", r"Discontinued", "-skip-", "", "")
line("Siemens", r"3MT7|3MH7|Capacitor Duty", "siemens-capacitor-contactors", "Siemens capacitor-duty contactors (3MT7, 3TS)", "starters", "8536", "contactor")
line("Siemens", r"SIECAP|Harmonics filter|Power Quality", "siemens-capacitors", "Siemens SIECAP capacitors and harmonic filters", "power-quality", "8532", "meter")
line("Siemens", r"3VA.*Accessor|Accessories.*3VA|Earth fault and Earth leakage protection for SENTRON 3VA|3VA27", "siemens-3va-accessories", "Siemens SENTRON 3VA and 3VM accessories", "mccb-acb", "8538", "breaker")
line("Siemens", r"3VJ.*ccessor|3VJ2 MCCB Internal", "siemens-3vj-accessories", "Siemens 3VJ MCCB accessories", "mccb-acb", "8538", "breaker")
line("Siemens", r"3VJ", "siemens-3vj-mccb", "Siemens 3VJ MCCBs", "mccb-acb", "8536", "breaker")
line("Siemens", r"3VA", "siemens-3va-mccb", "Siemens SENTRON 3VA MCCBs", "mccb-acb", "8536", "breaker")
line("Siemens", r"3VM", "siemens-3vm-mccb", "Siemens SENTRON 3VM MCCBs", "mccb-acb", "8536", "breaker")
line("Siemens", r"ACB|3WA|3WT|3WJ", "siemens-acb", "Siemens air circuit breakers (3WA, 3WT, 3WJ)", "mccb-acb", "8536", "breaker")
line("Siemens", r"3KJ|Changeover|Auto transfer|5TR4", "siemens-changeover", "Siemens changeover switches", "mccb-acb", "8536", "breaker")
line("Siemens", r"Superswitch|3KL|3KA|3NJ|3NP|Switch Disconnector|Spares for Open & enclosed", "siemens-switch-disconnectors", "Siemens switch disconnectors and fuse switches", "fuses-isolators", "8536", "breaker")
line("Siemens", r"fuse|3NA|3NW|3NE|SITOR", "siemens-fuses", "Siemens HRC and semiconductor fuses", "fuses-isolators", "8536", "breaker")
line("Siemens", r"Surge", "siemens-spd", "Siemens surge protection devices", "fuses-isolators", "8535", "breaker")
line("Siemens", r"8GB|DBs|Distribution Board", "siemens-distribution-boards", "Siemens Betagard distribution boards", "mcb-db", "8537", "db")
line("Siemens", r"Betagard Accessories|Remote control mechanism|Betagard Residual Current Breaker Operators", "siemens-mcb-accessories", "Siemens MCB and RCCB accessories", "mcb-db", "8538", "breaker")
line("Siemens", r"Residual|RCCB|IS 12640|smart solution|5SM|5SV", "siemens-rccb", "Siemens RCCBs and RCBOs", "mcb-db", "8536", "breaker")
line("Siemens", r"5SL|5SJ|5SP|Miniature Circuit|Betagard Circuit Breakers|60898|Isolators 5TL", "siemens-mcb", "Siemens Betagard MCBs and isolators", "mcb-db", "8536", "breaker")
line("Siemens", r"Insta Contactors", "siemens-insta-contactors", "Siemens Insta modular contactors", "mcb-db", "8536", "contactor")
line("Siemens", r"WHITE GREY|Glossy White|Contemporary Textures|Module Unit MRP|Switches Description", "siemens-wiring-devices", "Siemens switches and sockets", "wiring-devices", "8536", "button")
line("Siemens", r"Plug & Sockets|Simbox", "siemens-industrial-plugs", "Siemens industrial plugs and sockets", "wiring-devices", "8536", "button")
line("Siemens", r"[Ss]pares? |Accessories for 3|Accessories: |Interlock|Connector|spares", "siemens-contactor-accessories", "Siemens contactor and starter spares and accessories", "starters", "8538", "contactor")
line("Siemens", r"overload|3RU|3RB|3MU7|3UA|3UC", "siemens-overload-relays", "Siemens overload relays (3RU, 3RB, 3MU7, 3UA)", "starters", "8536", "contactor")
line("Siemens", r"3RV|Motor Protection Circuit", "siemens-mpcb", "Siemens SIRIUS 3RV motor protection circuit breakers", "starters", "8536", "contactor")
line("Siemens", r"3RW", "siemens-softstarters", "Siemens SIRIUS 3RW soft starters", "starters", "8504", "db")
line("Siemens", r"Starter|3RM|3RA|Load Feeder|SIMOCODE|3RC7|Raja|3TW|selection type 2|Fuseless selection|Water level", "siemens-starters", "Siemens starters, load feeders and motor management", "starters", "8537", "db")
line("Siemens", r"Contactor|3RT|3TF|3TS|3TC|3TH|SICOP|SICONT|SIRIUS 3RT14|IE3/IE4 ready|world.s first contactor", "siemens-contactors", "Siemens contactors (SIRIUS 3RT, 3TS, 3TF)", "starters", "8536", "contactor")
line("Siemens", r"relay|7RQ|3RP|3RR|7UG|3RN|3UG|3SK|Timing|3RF|Solid state", "siemens-relays", "Siemens relays, timers and monitoring relays", "starters", "8536", "contactor")
line("Siemens", r"Push button|Indicating Lamps|3SB|8WN|SIRIUS ACT", "siemens-push-buttons", "Siemens push buttons, stations and indicating lamps", "control", "8536", "button")
line("Siemens", r"Position Switch|3SE|Safety switch|Roller|Mechanical Safety", "siemens-position-switches", "Siemens position and safety switches (3SE)", "control", "8536", "button")
line("Siemens", r"3LD|Multistep|Control Switch", "siemens-control-switches", "Siemens 3LD control, cam and main switches", "control", "8536", "button")
line("Siemens", r"PAC|7KT|Meter|Power Monitoring|Energy Management|Time Switch", "siemens-meters", "Siemens energy meters, power monitoring and time switches", "control", "9028", "meter")
# Legrand
line("Legrand", r"Branch offices|Landmark Infrastructure|IPXX|AUDIO/VIDEO$", "-skip-", "", "")
line("Legrand", r"DMX", "legrand-dmx-acb", "Legrand DMX³ air circuit breakers", "mccb-acb", "8536", "breaker")
line("Legrand", r"Accessories DRX|Accessories of DPX|DPX.*Accessor", "legrand-mccb-accessories", "Legrand DPX³ and DRX MCCB accessories", "mccb-acb", "8538", "breaker")
line("Legrand", r"DRX", "legrand-drx-mccb", "Legrand DRX MCCBs", "mccb-acb", "8536", "breaker")
line("Legrand", r"DPX|MCCB|Ics=100%Icu|Protection Units MP4|Only Magnetic", "legrand-dpx-mccb", "Legrand DPX³ MCCBs", "mccb-acb", "8536", "breaker")
line("Legrand", r"TSE|Changeover", "legrand-changeover", "Legrand changeover switches (TSE, DX³)", "mccb-acb", "8536", "breaker")
line("Legrand", r"RCBO|RCCB|RCD", "legrand-rccb", "Legrand DX³ RCCBs, RCBOs and RCD add-ons", "mcb-db", "8536", "breaker")
line("Legrand", r"DX 3 Auxiliaries|Time Switches", "legrand-dx3-accessories", "Legrand DX³ auxiliaries and time switches", "mcb-db", "8538", "breaker")
line("Legrand", r"DX ?3|DX³|MCB", "legrand-dx3-mcb", "Legrand DX³ MCBs", "mcb-db", "8536", "breaker")
line("Legrand", r"Ekinox|NEO DB|DB's|Plexo|Alpx|Enclosure", "legrand-distribution-boards", "Legrand Ekinox³ distribution boards and enclosures", "mcb-db", "8537", "db")
line("Legrand", r"RTX|Thermal Relay", "legrand-overload-relays", "Legrand RTX³ thermal overload relays", "starters", "8536", "contactor")
line("Legrand", r"MPX|MPCB", "legrand-mpcb", "Legrand MPX³ motor protection circuit breakers", "starters", "8536", "contactor")
line("Legrand", r"CTX|Contactor|CX 3", "legrand-contactors", "Legrand CTX³ contactors", "starters", "8536", "contactor")
line("Legrand", r"SPD", "legrand-spd", "Legrand surge protection devices", "fuses-isolators", "8535", "breaker")
line("Legrand", r"Reactor|kVAr|Capacitor|CAST RESIN", "legrand-power-quality", "Legrand capacitors, reactors and power quality", "power-quality", "8532", "meter")
line("Legrand", r"EMDX|Panel Meter|EMS|Energy Management", "legrand-meters", "Legrand EMDX³ meters and energy management", "control", "9028", "meter")
line("Legrand", r"Hypra|P17|Tempra|Plugs and Sockets|Plugs & Sockets", "legrand-industrial-plugs", "Legrand industrial plugs and sockets (Hypra, P17)", "wiring-devices", "8536", "button")
line("Legrand", r"DLP|Trunking|Floor|Pop Up|Incara|Desktop Power|Column|Frame and Lid|Raceway", "legrand-trunking", "Legrand DLP trunking, floor boxes and desk power", "cable-mgmt", "3925", "tray")
line("Legrand", r"LCS|Cat\.? ?[56]|Category|Fibre|Patch|RJ ?45|PDU|Linkeo|e-?Communicat|COMMUNICATION|cabling|U/UTP", "legrand-structured-cabling", "Legrand LCS³ structured cabling and PDUs", "data-cables", "8544", "wire")
line("Legrand", r"Audio|Video|Door Entry|Movement Detector", "legrand-door-entry", "Legrand video door entry and movement detectors", "wiring-devices", "8517", "button")
line("Legrand", r"Arteor", "legrand-arteor", "Legrand Arteor switches and sockets", "wiring-devices", "8536", "button")
line("Legrand", r"Myrius", "legrand-myrius", "Legrand Myrius switches and sockets", "wiring-devices", "8536", "button")
line("Legrand", r"Britzy", "legrand-britzy", "Legrand Britzy switches and sockets", "wiring-devices", "8536", "button")
line("Legrand", r"Classic|Elite|Hybrid|Hospitality|Connected Home", "legrand-classic-elite", "Legrand Classic and Elite modular switches and plates", "wiring-devices", "8536", "button")
line("Legrand", r"Round|Square", "legrand-round-square", "Legrand round and square switches and cover plates", "wiring-devices", "8536", "button")
line("Legrand", r"Mechanism|Cover Plate|Plate|Mounting Box|Switch|Socket|Shaver|Buzzer|Protector|AC655|Ice|Sonic|Matt|Dimmer|Regulator", "legrand-wiring-devices", "Legrand switches, sockets and cover plates", "wiring-devices", "8536", "button")

# Breaker lines whose tables also list accessories: such rows move to the brand's accessory line, so a breaker
# line's "from ₹…" is a breaker's price.
ACC = re.compile(r"\bAUX|\bSOR\b|SOR-|\bUVR|Shunt|[Uu]ndervoltage|auxiliary (contact|switch)|[Ll]ock|terminal|[Ss]pread|[Ii]nterlock|"
                 r"[Mm]otor operat|[Rr]otary|[Hh]andle|[Ee]nclosure|[Cc]over|[Kk]it\b|[Ee]xtension|[Ss]ignal|[Cc]oil\b|[Pp]hase barrier|[Ff]ixing|"
                 r"^For |N/C|N/O|[Ll]inks? set|CBCT|[Bb]racket|[Ss]crew|[Ss]pacer")
ACC_CAT = re.compile(r"^3V[AJMT]9|^7UG")     # Siemens: 9-series numbers are breaker accessories; 7UG = CBCT / relays
ACC_OF = {"abb-mccb": "abb-mccb-accessories", "abb-acb": "abb-mccb-accessories", "siemens-3va-mccb": "siemens-3va-accessories",
          "siemens-3vj-mccb": "siemens-3vj-accessories", "siemens-3vm-mccb": "siemens-3va-accessories", "legrand-dpx-mccb": "legrand-mccb-accessories", "legrand-drx-mccb": "legrand-mccb-accessories"}

# Rows whose headings match no rule, placed by their catalogue-number series (checked against the brands' catalogues:
# ABB 1SYS27 = SB20x MCBs, 1SAM46 = MO165 starters, 1SFA898 = PSTX soft starters, 1SVR7 = CM relays; Siemens 3VS1 =
# motor protection breakers, 3SU1 = SIRIUS ACT push buttons; Legrand 420x/422x = DPX³ MCCBs, 0337/0327/0518 = LCS³).
BY_NUMBER = [(b, re.compile(p, re.I), pid) for b, p, pid in [
    ("ABB", r"1SYS27|1SYS42", "abb-mcb"), ("ABB", r"1SAM46", "abb-mpcb"), ("ABB", r"1SFA898", "abb-softstarters"),
    ("ABB", r"1SFA899", "abb-interfaces"), ("ABB", r"1SVR7", "abb-relays"), ("ABB", r"1SYK|2CLA", "abb-wiring-devices"),
    ("ABB", r"1SYP|1SYN", "abb-distribution-boards"), ("ABB", r"2CCA|2CCG|2CMA", "abb-meters"),
    ("Siemens", r"3VS1", "siemens-mpcb"), ("Siemens", r"3SU1", "siemens-push-buttons"), ("Siemens", r"7KN1", "siemens-meters"),
    ("Legrand", r"42(0|2)\d", "legrand-dpx-mccb"), ("Legrand", r"0337|0327|0518|0517", "legrand-structured-cabling"),
    ("Legrand", r"6540|0648", "legrand-wiring-devices"),
]]

FALLBACK = {  # brand -> catch-all line for rows no rule matched
    "ABB": ("abb-other", "ABB electrification: other items", "control", "", "tag"),
    "Siemens": ("siemens-other", "Siemens low-voltage: other items", "control", "", "tag"),
    "Legrand": ("legrand-other", "Legrand: other items", "control", "", "tag"),
    "Bonfiglioli": ("bonfiglioli-other", "Bonfiglioli: other items", "gearboxes", "8483", "bearing"),
}

SHORT = {  # one-line descriptions shown on cards; anything not listed gets a generated line
    "abb-mccb": "Moulded case circuit breakers with thermal-magnetic and Ekip electronic trip units, 3 and 4 pole.",
    "siemens-3vj-mccb": "Siemens 3VJ moulded case circuit breakers, thermal-magnetic and microprocessor trip units, 415 V AC.",
    "siemens-3va-mccb": "SENTRON 3VA moulded case circuit breakers, thermal-magnetic and electronic trip units, Ics = 100% Icu.",
    "siemens-3vm-mccb": "SENTRON 3VM moulded case circuit breakers with thermal-magnetic trip units, 415 V AC.",
    "legrand-dpx-mccb": "DPX³ moulded case circuit breakers, thermal-magnetic and electronic (S1, S2, S10, Sg) protection units.",
    "abb-tefc-motors": "Totally enclosed fan-cooled squirrel-cage induction motors, energy efficiency classes IE2, IE3 and IE4.",
}

# ---------------------------------------------------------------- Finolex -> cable products (per metre, per coil or per box, as the product sells)
def size(x): return "%g" % float(x)
def finolex(row):
    """Return (product id, option, price per product unit) or None."""
    c, p, basis = row["cat"], row["price"], row["basis"]
    m = re.search(r"Per (\d+) m", basis); per = int(m.group(1)) if m else None
    if (r := re.match(r"FR HW ([\d.]+) (\d+) m(?: (Silver|Gold))?$", c)):
        kind = "FR (Gold)" if r.group(3) == "Gold" else "FR"
        return "frls-wire", f"{size(r.group(1))} sq mm, {kind}, {r.group(2)} m coil", p
    if (r := re.match(r"FRLS HW ([\d.]+) (\d+) m$", c)):
        return "frls-wire", f"{size(r.group(1))} sq mm, FRLS, {r.group(2)} m coil", p
    if (r := re.match(r"FRLS-FLEX (\d+)C x ([\d.]+)$", c)):
        return "flex-cable", f"{r.group(1)}C x {size(r.group(2))} sq mm", round(p / per, 2)
    if (r := re.match(r"FR-FLEX (\d+)C x ([\d.]+)$", c)):
        return "fr-flex-cable", f"{r.group(1)}C x {size(r.group(2))} sq mm", round(p / per, 2)
    if (r := re.match(r"FLAT 3C x ([\d.]+)$", c)):
        return "submersible-cable", f"3C x {size(r.group(1))} sq mm", round(p / per, 2)
    if (r := re.match(r"SOLAR (EN|Nova) ([\d.]+)$", c)):
        return "solar-cable", f"{size(r.group(2))} sq mm, {r.group(1)} type", round(p / per, 2)
    if (r := re.match(r"SPEAKER ([\d.]+)$", c)):
        return "speaker-wire", f"{size(r.group(1))} sq mm, {per} m coil", p
    if (r := re.match(r"TEL (\d+)P ([\d.]+)mm$", c)):
        return "telephone-cable", f"{r.group(1)} pair, {r.group(2)} mm, unarmoured", round(p / per, 2)
    if (r := re.match(r"RG59 \((\d)\+1\)$", c)):
        return "cctv-cable-coil", f"{r.group(1)}+1, {per} m coil", p
    if (r := re.match(r"GEN Z \((\d)\+1\) (\d+) M$", c)):
        return "cctv-cable-coil", f"{r.group(1)}+1 Gen Z, {r.group(2)} m coil", p
    if (r := re.match(r"(RG-\d+) (COPPER|CCS)$", c)):
        return "coaxial-cable", f"{r.group(1)}{' CCS' if r.group(2) == 'CCS' else ''} jelly-filled, {per} m coil", p
    if c.startswith("CAT"):
        name = {"CAT 6 LITE": "CAT-6 Lite", "CAT-6": "CAT-6", "CAT-6A": "CAT-6A", "CAT-6 ARMD": "CAT-6 armoured"}[c]
        return "lan-cable", f"{name}, {per} m", p
    return None

FINOLEX_NEW = {  # products Finolex adds; existing ones only gain options and the brand
    "fr-flex-cable": dict(name="Industrial flexible cable, FR PVC", sub="control-cables", unit="m", icon="wire",
        short="Multi-core and single-core flexible copper cable with FR PVC insulation and sheath, 1100 V.",
        specs=[["Conductor", "Bright annealed bare copper, flexible"], ["Insulation", "FR PVC"], ["Cores", "1 to 19"], ["Size", "0.5 to 240 sq mm"], ["Voltage", "Up to 1100 V"]]),
    "solar-cable": dict(name="Solar DC cable", sub="special-cables", unit="m", icon="wire",
        short="Single-core tinned copper cable for solar PV strings, 4 and 6 sq mm.",
        specs=[["Size", "4 and 6 sq mm"], ["Use", "Solar PV DC wiring"]]),
}

# ---------------------------------------------------------------- read and clean
JUNK = [r"Description Reference No\.?", r"\bDescription Pack\b", r"^Description\b", r"Reference No\.?", r"Cat\.? ?Nos?\.?", r"\bMRP\*?(/ ?` ?/ ?Unit)?", r"Ordering code", r"L\.P\.? ?\( ?` ?\)",
        r"Type Pack size", r"Std\.? ?(pack|Pkg\.?)", r"Type reference and description", r"NEW!", r"\$", r"@", r"#", r"†", r"`"]
def clean(t):
    t = re.sub(r"\s+", " ", t or "").strip()
    for _ in range(2):                           # twice: removing one heading can join the words of another
        for j in JUNK: t = re.sub(j, " ", t, flags=re.I)
        t = re.sub(r"\s+", " ", t).strip(" -–:•,")
    w = t.split(" ")
    for n in range(len(w) // 2, 0, -1):            # "A B A B" -> "A B"
        if w[:n] == w[n:2 * n]: w = w[:n] + w[2 * n:]; break
    return " ".join(w).strip(" -–:•,")

BLURB = re.compile(r"Easy to handle|normally available|Continuing the Legacy|small selection of high demand|We are IE3|Widest range|"
                   r"Everything you need|Effortless Access|smart solution|One\.\.\. touch|world.s first contactor|Quality of life|An extensive portfolio|"
                   r"Features and Benefits|Selection & ordering data|Overall dimensions|Order example|Digitalize one of", re.I)
def detail(group, desc):
    """What to show next to the catalogue number: the description without the group heading it repeats."""
    g, d = clean(group), clean(desc)
    if BLURB.search(d) and (d == g or d.lower().startswith(g.lower())):     # a marketing line, not a description
        rest = d[len(g):].strip(" -–:,") if d.lower().startswith(g.lower()) else ""
        return rest[:180]
    if g and d.lower().startswith(g.lower()):
        rest = d[len(g):].strip(" -–:,")
        if rest and re.search(r"[A-Za-z]{2}|\d", rest): return (g + " - " + rest)[:180] if len(rest) < 4 else rest[:180]
    return d[:180]

rows = []
with open(SRC, encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        price = r["Price (INR)"].strip()
        rows.append(dict(sr=r["Sr No"], brand=r["Brand"].strip(), list=r["Price List"].strip(), date=r["Price List Date"].strip(),
                         group=r["Product Group"].strip(), cat=r["Catalogue / Type No."].strip(), desc=r["Description"].strip(),
                         price=float(price) if price else None, basis=r["Price Basis"].strip(), pack=r["Std Pack"].strip(),
                         page=r["Source Page"].strip(), remark=r["Remarks"].strip()))
assert len(rows) == 24026, len(rows)

report = collections.defaultdict(list)
def keep(r):
    if r["brand"] != "Finolex" and (r["cat"].endswith("/") or len(r["cat"]) < 4):
        report["Left out: incomplete catalogue number"].append(r); return False
    if r["group"] == "()":
        report["Left out: page header / not a product"].append(r); return False
    if re.search(r"^Discontinued|Discontinued Products|Discontinued Accessories", r["group"]):
        report["Left out: discontinued section"].append(r); return False
    return True
rows = [r for r in rows if keep(r)]

# ABB motors: the list repeats one type code for its IE2 / IE3 / IE4 (and other) variants, so the variant joins the code
for r in rows:
    if r["list"].startswith("ABB LV Motors"):
        v = re.findall(r"\(([^()]*)\)", r["group"])
        v = re.sub(r"\s*for 2 hrs|\s*-\s*", lambda m: "" if "hrs" in m.group(0) else " ", v[-1]).strip() if v else ""
        r["cat"] = f"{r['cat']} · {v}" if v else r["cat"]

# The price list's own section of each row, shown as a group heading on the product page ("g" in option_info).
# A heading that is only page noise ("Electrification products price list 201") takes the section of the row
# before it in the same price list.
NOISE = re.compile(r"(Electrification products )?price list( \d+)?|Selection (&|and) ordering data|Features and Benefits"
                   r"|\bApplications?:.*$|\bRange:.*$|\bStandards?:.*$|\bNEW!\s*|\bn$", re.I)
def section_name(g):
    s = re.split(r"\s*[•#^]\s*", clean(g))[0]
    s = re.sub(r"\s+", " ", NOISE.sub(" ", s)).strip(" -–:,.")
    w = s.split(" ")
    for n in range(len(w) // 2, 1, -1):              # "Fibre Optic Fibre Optic" -> "Fibre Optic"
        if w[:n] == w[n:2 * n]: w = w[:n] + w[2 * n:]; break
    s = " ".join(w)
    for long, short in ((r"Energy Efficient\s*", ""), (r"Totally Enclosed Fan Cooled \(TEFC\)", "TEFC"),
                        (r"Squirrel Cage Induction Motors", "motors"), (r"Molded case circuit breaker", "MCCB")):
        s = re.sub(long, short, s, flags=re.I).strip()
    if len(re.findall(r"[A-Za-z]", s)) < 4: return ""
    if len(s) <= 72: return s[:1].upper() + s[1:]
    tail = re.search(r"\s(\([^()]{1,24}\))$", s)                  # keep "(IE3)" and the like when shortening
    head = s[:72 - (len(tail.group(1)) + 2 if tail else 0)].rsplit(" ", 1)[0] + "…"
    return (head + (" " + tail.group(1) if tail else ""))[:1].upper() + (head + (" " + tail.group(1) if tail else ""))[1:]
last = {}
for r in rows:
    k, sec = (r["brand"], r["list"]), section_name(r["group"])
    if sec: last[k] = sec
    r["section"] = sec or last.get(k, "")

# same catalogue number twice: one row when the prices agree; "price on request" when they do not
by = collections.defaultdict(list)
for r in rows: by[(r["brand"], r["cat"].upper())].append(r)
uniq = []
for k, rs in by.items():
    prices = {x["price"] for x in rs if x["price"] is not None}
    first = next((x for x in rs if x["price"] is not None), rs[0])
    if len(prices) > 1:
        report["Held back (price on request): same catalogue number listed with different prices"].append(dict(first, note=", ".join(f"{p:g}" for p in sorted(prices))))
        first = dict(first, price=None)
    if len(rs) > 1: report["_merged"].append(k)
    uniq.append(first)

# ---------------------------------------------------------------- classify
icons = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))["icons"]
products = {}     # pid -> dict
prices = []       # (pid, option, brand, price, mrp)
info = collections.defaultdict(dict)
def product(pid, **kw):
    if pid not in products: products[pid] = dict(kw, options=[], brand=kw.get("brand"))
    return products[pid]

def unit_price(r):
    """List price before GST, and Keshava's selling price before GST."""
    lp = r["price"]
    if r["brand"] in GST_IN_LIST: lp = lp / 1.18
    lp = round(lp, 2)
    return round(lp * (1 - DISCOUNT[r["brand"]] / 100), 2), lp

for r in uniq:
    b = r["brand"]
    if b == "Finolex":
        f = finolex(r)
        assert f, r
        pid, opt, p = f
        pr = product(pid, brand="Finolex", finolex=True)
        if opt in pr["options"]: report["Left out: duplicate Finolex size"].append(r); continue
        pr["options"].append(opt)
        sale = round(p * (1 - DISCOUNT[b] / 100), 2)
        prices.append((pid, opt, b, sale, round(p, 2)))
        continue
    key = "ABB-M" if r["list"].startswith("ABB LV Motors") else b
    hay = f"{r['group']} | {r['desc']} | {r['cat']}"
    hit = next((x for x in L if x[0] == key and x[1].search(hay)), None)
    if hit and hit[2] in ACC_OF and (ACC.search(detail(r["group"], r["desc"])) or ACC_CAT.search(r["cat"])):      # an accessory listed inside a breaker table
        hit = next(x for x in L if x[2] == ACC_OF[hit[2]])
    if hit and hit[2] == "-skip-":
        report["Left out: page header / not a product"].append(r); continue
    if not hit:                                                  # no rule on the headings: try the catalogue number
        by_no = next((pid for b2, pat, pid in BY_NUMBER if b2 == key and pat.match(r["cat"].replace(" ", ""))), None)
        if by_no: hit = next(x for x in L if x[2] == by_no)
    if hit: _, _, pid, name, sub, hsn, icon = hit
    else:
        pid, name, sub, hsn, icon = FALLBACK[b]
        report["Not matched to a product line (put in the brand's 'other items')"].append(r)
    pr = product(pid, brand=b, name=name, sub=sub, hsn=hsn, icon=icon, lists=collections.Counter())
    pr["lists"][f"{r['list']}" + (f" ({r['date']})" if r["date"] != "Not stated" else "")] += 1
    opt = r["cat"]
    pr["options"].append(opt)
    note = []
    if ".." in opt: note.append("replace .. with the coil-voltage / variant code")
    if r["price"] is None and not r.get("note"): note.append("price on request")
    info[pid][opt] = {k: v for k, v in dict(d=detail(r["group"], r["desc"]), k=r["pack"], n="; ".join(note), g=r["section"]).items() if v}
    if r["price"] is not None:
        s, lp = unit_price(r)
        prices.append((pid, opt, b, s, lp))

# ---------------------------------------------------------------- product rows
UNIT = {"ABB-M": "nos"}
out_products, out_existing = [], []
for pid, p in products.items():
    if p.get("finolex"):
        if pid in FINOLEX_NEW:
            n = FINOLEX_NEW[pid]
            cat, sub, srt = taxonomy.place(pid)
            out_products.append(dict(id=pid, category_id=cat, subcategory_id=sub, name=n["name"], short=n["short"], specs=n["specs"],
                                     options=p["options"], brands=["Finolex"], unit=n["unit"], icon_svg=icons[n["icon"]], hsn="8544", gst_rate=18,
                                     sort=srt, option_info={}))
        else:
            out_existing.append(dict(id=pid, options=p["options"], brand="Finolex"))
        continue
    lists = "; ".join(p["lists"].keys())
    n = len(p["options"]); priced = sum(1 for x in prices if x[0] == pid)
    basis = "MRP less GST (the list's MRP includes 18% GST)" if p["brand"] in GST_IN_LIST else "List price, before GST"
    short = SHORT.get(pid) or f"{n} {p['brand']} catalogue numbers, priced from the {p['brand']} price list. Pick the catalogue number you need."
    specs = [["Catalogue numbers", f"{n} ({priced} with a list price)"], ["Brand", p["brand"]], ["Price list", lists], ["Price basis", basis]]
    cat, sub, srt = taxonomy.place(pid)
    out_products.append(dict(id=pid, category_id=cat, subcategory_id=sub, name=p["name"], short=short, specs=specs,
                             options=p["options"], brands=[p["brand"]], unit="nos", icon_svg=icons[p["icon"]], hsn=p["hsn"], gst_rate=18,
                             sort=srt, option_info=info[pid]))
for p in out_products: assert re.match(r"^[a-z0-9][a-z0-9-]{1,60}$", p["id"]), p["id"]; assert len(set(p["options"])) == len(p["options"]), p["id"]
lp_rows = [dict(product_id=a, option=o, brand=b, price=s, mrp=l) for a, o, b, s, l in prices]
assert all(x["price"] > 0 and x["mrp"] >= x["price"] for x in lp_rows)
assert len({(x["product_id"], x["option"], x["brand"]) for x in lp_rows}) == len(lp_rows)

# ---------------------------------------------------------------- write: JSON for the loader
os.makedirs(os.path.join(ROOT, "supabase", "data"), exist_ok=True)
# the whole catalogue structure travels with the data, so a product never points at a sub-category that is missing
cats = [dict(id=i, name=n, blurb=b, sort=k) for k, (i, n, b, _) in enumerate(taxonomy.CATEGORIES)]
subs = [dict(id=i, category_id=c, name=n, description=d, sort=s) for i, c, n, d, s in taxonomy.SUBS]
data = dict(source=os.path.basename(SRC), discount=DISCOUNT, categories=cats, subcategories=subs, products=out_products, existing=out_existing,
            catalogue_products=[p["id"] for p in out_products], list_prices=lp_rows)
with open(os.path.join(ROOT, "data", "pricelists", f"{TAG}.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

# ---------------------------------------------------------------- write: SQL in parts of about 700 KB
def q(s): return "null" if s is None else "'" + str(s).replace("'", "''") + "'"
def j(v): return q(json.dumps(v, ensure_ascii=False, separators=(",", ":"))) + "::jsonb"
stmts = [[]]
def add(sql):
    if sum(len(s) for s in stmts[-1]) + len(sql) > 700_000 and stmts[-1]: stmts.append([])
    stmts[-1].append(sql)
for c in cats:
    add(f"insert into categories (id,name,blurb,sort) values ({q(c['id'])},{q(c['name'])},{q(c['blurb'])},{c['sort']}) "
        "on conflict (id) do update set name=excluded.name, blurb=excluded.blurb, sort=excluded.sort;")
for s in subs:
    add(f"insert into subcategories (id,category_id,name,description,sort) values ({q(s['id'])},{q(s['category_id'])},{q(s['name'])},{q(s['description'])},{s['sort']}) "
        "on conflict (id) do update set category_id=excluded.category_id, name=excluded.name, description=excluded.description, sort=excluded.sort;")
for p in out_products:
    add("insert into products (id,category_id,subcategory_id,name,short,specs,options,brands,unit,icon_svg,hsn,gst_rate,sort,option_info) values ("
        f"{q(p['id'])},{q(p['category_id'])},{q(p['subcategory_id'])},{q(p['name'])},{q(p['short'])},{j(p['specs'])},{j(p['options'])},{j(p['brands'])},"
        f"{q(p['unit'])},{q(p['icon_svg'])},{q(p['hsn'])},{p['gst_rate']},{p['sort']},{j(p['option_info'])}) on conflict (id) do update set "
        "category_id=excluded.category_id, subcategory_id=excluded.subcategory_id, name=excluded.name, short=excluded.short, specs=excluded.specs, "
        "options=excluded.options, brands=excluded.brands, option_info=excluded.option_info, sort=excluded.sort;")
    add(f"delete from list_prices where product_id={q(p['id'])};")
for e in out_existing:
    add(f"update products set options=(select jsonb_agg(o order by n) from (select o, min(n) n from (select o, n from jsonb_array_elements_text(options) with ordinality t(o,n) "
        f"union all select o, 100000+n from jsonb_array_elements_text({j(e['options'])}) with ordinality t(o,n)) u group by o) v), "
        f"brands=case when brands ? 'Finolex' then brands else brands || '[\"Finolex\"]'::jsonb end where id={q(e['id'])};")
    add(f"delete from list_prices where product_id={q(e['id'])} and brand='Finolex';")
by_pid = collections.defaultdict(list)
for x in lp_rows: by_pid[x["product_id"]].append(x)
for pid, xs in by_pid.items():
    for i in range(0, len(xs), 400):
        vals = ",\n  ".join(f"({q(pid)},{q(x['option'])},{q(x['brand'])},{x['price']:.2f},{x['mrp']:.2f})" for x in xs[i:i + 400])
        add(f"insert into list_prices (product_id,option,brand,price,mrp) values\n  {vals}\non conflict (product_id,option,brand) do update set price=excluded.price, mrp=excluded.mrp;")
for old in [f for f in os.listdir(os.path.join(ROOT, "supabase", "data")) if f.startswith(TAG)]:
    os.remove(os.path.join(ROOT, "supabase", "data", old))
for i, part in enumerate(stmts, 1):
    head = [f"-- {TAG} part {i} of {len(stmts)}: ABB, Siemens, Legrand, Bonfiglioli and Finolex prices for Keshava Industrial Supplies.",
            "-- Generated by scripts/pricelists/combined_2026_12.py. Run migration 0003 first, then every part in order, in the Supabase SQL editor.",
            "-- Prices before GST. Safe to re-run.", "begin;"]
    open(os.path.join(ROOT, "supabase", "data", f"{TAG}_part{i:02d}.sql"), "w", encoding="utf-8").write("\n".join(head + part + ["commit;"]) + "\n")

# ---------------------------------------------------------------- write: CSV and report
names = {p["id"]: p["name"] for p in out_products}
with open(os.path.join(ROOT, "data", f"{TAG}.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["product", "product_name", "catalogue_no_or_size", "brand", "price_before_gst", "list_before_gst", "discount_pct", "description", "std_pack"])
    pmap = {(x["product_id"], x["option"]): x for x in lp_rows}
    for p in out_products + [dict(id=e["id"], options=e["options"]) for e in out_existing]:
        for o in p["options"]:
            x = pmap.get((p["id"], o)); i = info.get(p["id"], {}).get(o, {})
            b = p.get("brands", ["Finolex"])[0]
            w.writerow([p["id"], names.get(p["id"], p["id"]), o, b, f"{x['price']:.2f}" if x else "", f"{x['mrp']:.2f}" if x else "", DISCOUNT[b], i.get("d", ""), i.get("k", "")])

items = sum(len(p["options"]) for p in out_products) + sum(len(e["options"]) for e in out_existing)
R = [f"Combined price list import ({os.path.basename(SRC)})", "",
     f"Rows in the file:                    24026",
     f"Items loaded (catalogue nos / sizes): {items}",
     f"  with a price:                       {len(lp_rows)}",
     f"  price on request:                   {items - len(lp_rows)}",
     f"Repeated rows merged:                 {sum(len(by[k]) - 1 for k in report['_merged'])}",
     f"New products:                         {len(out_products)}",
     f"Existing cable products given Finolex prices: {', '.join(e['id'] for e in out_existing)}",
     f"Discount off list:                    {DISCOUNT}", ""]
for k, v in report.items():
    if k.startswith("_"): continue
    R.append(f"{k}: {len(v)}")
    for r in v[:400]: R.append(f"   {r['brand']:<11} {r['cat']:<24} p.{r['page']:<4} {clean(r['group'])[:50]:<50} {r.get('note', '') or (r['price'] if r['price'] is not None else '')}")
    if len(v) > 400: R.append(f"   ... and {len(v) - 400} more")
    R.append("")
R.append("Products:")
for p in sorted(out_products, key=lambda p: (p["category_id"], p["subcategory_id"], p["id"])):
    R.append(f"   {p['subcategory_id']:<16} {p['id']:<34} {len(p['options']):>5} items  {sum(1 for x in by_pid.get(p['id'], []))} priced   {p['name']}")
open(os.path.join(ROOT, "data", f"{TAG}_report.txt"), "w", encoding="utf-8").write("\n".join(R) + "\n")
print("\n".join(R[:12])); print(f"SQL parts: {len(stmts)}")
for k, v in report.items():
    if not k.startswith("_"): print(f"{k}: {len(v)}")
