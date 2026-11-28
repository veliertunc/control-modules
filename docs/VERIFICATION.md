# Pre-fabrication verification checklist

These items **must** be closed in a design review before ordering PCBs. They
are listed honestly: each one is either an assumption or something that could
not be confirmed from vendor data while the design was generated.

## A. Pinouts

| Part | Source of pin numbers | Status |
|---|---|---|
| FS32K148 LQFP-144 | LCSC/EasyEDA symbol C1850196 (incl. alt-function list) | Pin functions used (ADC, CAN, LPI2C1, LPSPI0, SWD) checked against NXP hal_nxp pinctrl |
| FS32K144HFT0MLLT LQFP-100 (8-I/O slave) | LCSC C1345729 + NXP hal_nxp `S32K144_LQFP100-pinctrl.h` | All used functions checked by script; `lib/generated/slave-pins.ts` |
| FS32K146HAT0MLQT LQFP-144 (16-I/O slave) | LCSC C427701 + NXP hal_nxp `S32K146_LQFP144-pinctrl.h` | All used functions checked by script |
| S32K344EHT1MPBST 172 HDQFP (master) | LCSC C5201242 + NXP hal_nxp `S32K344_K324_K314_172HDQFP-pinctrl.h` | 48 signals checked. Confirm the temperature/qualification grade of the orderable part, RESET_B on PTA5, whether the package has an exposed pad (LCSC land pattern has none), and V11/V25/V15 decoupling against the S32K3 hardware design guide |
| TPS65381AQDAPRQ1 HTSSOP-32 | TI datasheet SLVSDJ1A pin table | OK. VDD1 = 1.51 V for S32K344 V15 (external supply mode) — confirm the S32K344 power-mode configuration |
| BTS72220-4ESA PG-TSDSO-24 | LCSC C2653423 | EP = VS. Confirm SPI daisy-chain not needed (one CS per chip used) and LHI behaviour |
| ADS7038QRTERQ1 WQFN-16 | LCSC C2876384 | OK |
| SN65LVDS93A TSSOP-56 | LCSC C131728 (SN65LVDS93ADGGR) | Confirm the automotive orderable part (SN65LVDS93A-Q1) and the D-input → LVDS bit map against the panel's VESA/JEIDA format |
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
HTSSOP-32 (TPS65381A) follows TI land pattern 4222438/A.
Converted from LCSC/EasyEDA land patterns (`lib/generated/lcsc-footprints.ts`):
S32K344 172 HDQFP (staggered MaxQFP rows), BTS72220 TSDSO-24 + EP, ADS7038 WQFN-16 + EP,
SN65LVDS93A TSSOP-56.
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
* Backlight current per chosen panel (4.3" 1 string, 5" 2 strings, 7" 4 strings; R_ISET 24k / 16k / 12k are placeholders).
* LM5164-Q1 12 V pre-regulator (master): R_ON 120 k, 47 µH, FB 100 k / 11 k, ripple injection.
* TPS65381A-Q1: VDD6 22 µF + 100 mΩ ESR (Eq. 21), VSOUT1 output capacitor range, R_RSTEXT (reset extension), VDD1 FET dissipation (≈ 0.7 W at 6 V → 1.5 V, 150 mA).
* BTS72220-4ESA: R_IS (1.2 k) for the IS full-scale at the chosen kILIS, output capacitors, KL30_OUT fuse rating in the harness.
* Master input dividers 120 k / 16.2 k (28.6 V → 3.40 V on a 4.096 V ADC, clamped to 3.3 V).
* LVDS panels: confirm 30-pin connector pinout, SEL68, scan-direction straps, BT817 PCLK polarity vs. CLKSEL.
* Display board outlines and M3 hole positions from the chosen panel drawings.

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

## G. Exported KiCad projects (docs/kicad)
Generated by tscircuit's `circuit-json-to-kicad` converter (`scripts/export-docs.sh`).
When opening them in KiCad:
* Symbols and footprints are embedded and not linked to KiCad libraries. Run ERC
  and DRC in KiCad and expect cosmetic warnings from the converter.
* Net classes use converter defaults (0.1 mm track). Set real rules (CAN 120 Ω
  differential, KL30 clearance ≥ 0.5 mm, power track widths) before routing.
* Schematics are hierarchical: a root sheet (`<board>.kicad_sch`) plus one
  sub-sheet per functional block (see the sheet list in README). Nets that cross
  sheets are joined by net labels. Placement inside each sheet is tscircuit's
  auto-layout: readable, but tidy it up by hand for a review-quality drawing.
