# Pre-fabrication verification checklist

These items **must** be closed in a design review before ordering PCBs. They
are listed honestly: each one is either an assumption or something that could
not be confirmed from vendor data while the design was generated.

## A. Pinouts

| Part | Source of pin numbers | Status |
|---|---|---|
| FS32K148 LQFP-144 | LCSC/EasyEDA symbol C1850196 (incl. alt-function list) | Cross-check against the S32K1xx IO signal-description spreadsheet |
| TCAN1044AVDRQ1 | LCSC C3234993 | OK |
| M24C64-DRMN3TP/K | LCSC C79988 (same die/pinout as M24C64-RMN6TP) | OK |
| LM74700QDBVRQ1 | LCSC C2941042 | OK |
| LM5164QDDARQ1 | LCSC C2072225 | OK |
| TPS3850H01QDRCRQ1 | LCSC C702210 | OK, confirm SENSE threshold for the H01 (adjustable) variant |
| REF3440QDGKRQ1 | LCSC C1518738 | OK |
| TPS61194QPWPRQ1 | LCSC C2678565 (non-Q pinout) | Confirm the -Q1 pinout is identical |
| BT817AQ VQFN-64 | Bridgetek datasheet DS_BT817/8 v1.4, pin table | Confirm the "AQ" automotive part number + AEC-Q100 grade with Bridgetek (BT817Q is industrial −40…85 °C) |
| TRS3232EQDRQ1 | Industry-standard x232 SOIC-16 pinout | Confirm the orderable part number and pinout with TI |
| 74LVC1G00GV-Q100, SN74LV1T34QDBVRQ1 | Standard single-gate SOT-23-5 pinout | Confirm |
| PESD2CANFD27U-TR | Symmetric (pin 1/2 lines, pin 3 GND) | Confirm AEC-Q101 suffix |
| ACT45B-510-2P | Windings assumed 1–4 and 2–3 | Confirm from TDK drawing |
| BUK7Y7R2-60E (LFPAK56) | pins 1–3 S, 4 G, tab D | Standard LFPAK56 |

## B. Custom footprints (lib/footprints.tsx)
VSON-10, SO-8 PowerPAD, HTSSOP-20, VQFN-64 (EP size assumed 6.0 mm), LFPAK56,
NX3225 crystal, ACT45B, 7×7 inductor, 6.3 mm hybrid-polymer cap, 0.5 mm FPC.
Replace each with the vendor land pattern (or verify dimensions) before layout.

## C. Connectors
Header footprints are 2-row 3.5 mm pin grids that stand in for the sealed
automotive headers. Choose the exact Molex MX150 / TE AMPSEAL / Deutsch DTM
PCB header and replace the footprint. The pin assignment (labels) stays the same.

## D. Component values to finalise from datasheet equations
* LM5164-Q1: R_ON (49.9 k → ≈ 400 kHz at 5 V), ripple-injection network, inductor saturation at 1 A.
* TPS3850H01-Q1: C_CWD (watchdog window), SET0/SET1 mode, SENSE divider (105 k / 10 k assumes V_IT = 0.4 V).
* TPS61194-Q1: R_FSET (target 2.2 MHz, above the AM band), R_ISET per panel LED current, OVP divider.
* BT817 crystal load capacitors (18 pF assumed) for the chosen NX3225GA-12M load capacitance.
* Backlight current per chosen panel (4.3" ≈ 20–40 mA, 7" ≈ 100–150 mA total).

## E. Layout rules (once routing starts)
* 4-layer: L1 signal, L2 solid GND, L3 power, L4 signal. No splits under ADC traces.
* Keep the two ADC paths of each channel physically separated (DFA).
* CAN pairs 120 Ω differential, CMC + ESD at the connector.
* LM5164 hot loop (VIN cap – IC – GND) < 5 mm; SW node minimal.
* Creepage/clearance ≥ 0.5 mm on KL30 nets (58 V suppressed load dump).
* Conformal coating (IPC-CC-830) for underhood / body-mounted locations.

## F. Build status
`bash scripts/build-all.sh` builds netlist, schematic and a packed (unrouted)
PCB for every board. Routing is done later, interactively (`npx tsci dev`) or
with an autorouter, after the footprints in B and C are final.

Last full build (tscircuit 0.0.3300, `--routing-disabled --disable-parts-engine`):

| Board | Result | Build time |
|---|---|---|
| slave-io-8 | PASS, 0 errors | 152 s |
| slave-io-16 | PASS | 275 s |
| slave-io-24 | PASS | 1220 s |
| slave-io-32 | PASS | 1118 s |
| master-controller | PASS | 363 s |
| display-4p3in-notouch / touch | PASS / PASS | 310 s / 304 s |
| display-5in-notouch / touch | PASS / PASS | 243 s / 297 s |
| display-7in-notouch / touch | PASS / PASS | 794 s / 348 s |

PASS means the netlist, schematic and packed PCB were generated with no
placement or courtyard errors. It does **not** mean the boards were routed,
passed DRC or met electrical requirements.
