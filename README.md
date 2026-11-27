# Truck-body control module family (tscircuit)

CAN-based I/O, master and display modules for special-purpose trucks
(fire trucks, refuse collectors, aerial platforms, municipal vehicles).
Everything is written in [tscircuit](https://tscircuit.com) and built from one
shared, automotive-grade block library.

| Board file | Module | Interfaces |
|---|---|---|
| `boards/slave-io-8.circuit.tsx` | Slave, 8 universal inputs | 1× CAN FD, I2C EEPROM |
| `boards/slave-io-16.circuit.tsx` | Slave, 16 universal inputs | 1× CAN FD, I2C EEPROM |
| `boards/slave-io-24.circuit.tsx` | Slave, 24 universal inputs | 1× CAN FD, I2C EEPROM |
| `boards/slave-io-32.circuit.tsx` | Slave, 32 universal inputs | 1× CAN FD, I2C EEPROM |
| `boards/master-controller.circuit.tsx` | Master | 3× CAN FD, RS-232 (TX/RX/RTS/CTS), 8 universal inputs, I2C EEPROM |
| `boards/display-4p3in-{touch,notouch}.circuit.tsx` | 4.3" 480×272 display | 1× CAN FD, I2C EEPROM, optional CTP |
| `boards/display-5in-{touch,notouch}.circuit.tsx` | 5" 800×480 display | 1× CAN FD, I2C EEPROM, optional CTP |
| `boards/display-7in-{touch,notouch}.circuit.tsx` | 7" 800×480 display | 1× CAN FD, I2C EEPROM, optional CTP |

## Universal input (every channel = 1 signal terminal + 1 ground terminal)
Configurable per channel in firmware:
* **Digital input** 12 V / 24 V (thresholds + debounce in firmware)
* **0–24 V analog** (0–28.6 V full scale)
* **4–20 mA** (252 Ω switchable burden, hardware current-limited, NAMUR NE 43 diagnostics)

Each input is read by two independent dividers into the two ADCs of the
S32K148 (primary + monitor) to support ISO 26262 / ISO 13849 diagnostics.

## Common platform
* NXP **S32K148** (AEC-Q100 Gr. 1, ISO 26262 ASIL-B SEooC) in every module: one firmware base.
* **TI TCAN1044AV-Q1** CAN FD transceivers with fail-silent STB gating from the external watchdog.
* **TI TPS3850H01-Q1** window watchdog + supervisor.
* **ST M24C64-DRMN3TP/K** automotive I2C EEPROM (write-protected by default).
* **LM74700-Q1** reverse polarity, **SMCJ33CA** TVS, **LM5164-Q1** 100 V buck → 12 V and 24 V systems (ISO 16750-2).
* Displays: **Bridgetek BT817** EVE4 graphics controller, **TPS61194-Q1** backlight driver, 40-pin RGB FPC.

## Build
```powershell
npm install
```
```powershell
bash scripts/build-all.sh
```
```powershell
npx tsci dev boards/master-controller.circuit.tsx
```
`build-all.sh` writes `dist/<board>/circuit.json` (netlist, schematic, packed PCB).
Routing is intentionally disabled until connector and custom footprints are final.

## Exports (schematic PDF + KiCad)
```powershell
bash scripts/export-docs.sh
```
Run after `build-all.sh`. It writes, per board:
* `docs/schematics/<board>.pdf`: one-page vector schematic (zoom in; the 24/32-I/O sheets are very wide).
* `docs/kicad/<board>/<board>.kicad_pro|.kicad_sch|.kicad_pcb`: KiCad project, PCB placed but unrouted.
* `docs/kicad/3dmodels/`: shared STEP models, referenced as `${KIPRJMOD}/../3dmodels`, so keep the folder structure.

## Documents
* [docs/SAFETY-CONCEPT.md](docs/SAFETY-CONCEPT.md) — standards, safety mechanisms, safe states, what is still needed for certification.
* [docs/VERIFICATION.md](docs/VERIFICATION.md) — mandatory pre-fab checklist (pinouts, footprints, values).
* [docs/BOM-RULES.md](docs/BOM-RULES.md) — automotive component rules.
