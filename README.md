# Truck-body control module family (tscircuit)

> [!WARNING]
> Due to improper NXL HAL layer the project is discontinued.

CAN-based I/O, master and display modules for special-purpose trucks
(fire trucks, refuse collectors, aerial platforms, municipal vehicles).
Everything is written in [tscircuit](https://tscircuit.com) and built from one
shared, automotive-grade block library.

| Board file                                         | MCU                              | Module                                              | Interfaces                                                                                                      |
| -------------------------------------------------- | -------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `boards/slave-io-8.circuit.tsx`                    | S32K144 LQFP-100                 | 8 universal inputs + 4 high-side outputs            | 1× CAN FD, I2C EEPROM                                                                                           |
| `boards/slave-io-16.circuit.tsx`                   | S32K146 LQFP-144                 | 16 universal inputs + 8 high-side outputs           | 1× CAN FD, I2C EEPROM                                                                                           |
| `boards/slave-io-24.circuit.tsx`                   | S32K148 LQFP-144                 | 24 universal inputs + 12 high-side outputs          | 1× CAN FD, I2C EEPROM                                                                                           |
| `boards/slave-io-32.circuit.tsx`                   | S32K148 LQFP-144                 | 32 universal inputs + 16 high-side outputs          | 1× CAN FD, I2C EEPROM                                                                                           |
| `boards/master-controller.circuit.tsx`             | S32K344 172 HDQFP + TPS65381A-Q1 | Master                                              | 3× CAN FD, RS-232 (TX/RX/RTS/CTS), 8 universal inputs (external ADCs), 5 V sensor supply, KL15 wake, I2C EEPROM |
| `boards/display-4p3in-{touch,notouch}.circuit.tsx` | S32K148                          | 4.3" 480×272, parallel RGB, 1 LED string, 106×68 mm | 1× CAN FD, I2C EEPROM, optional CTP                                                                             |
| `boards/display-5in-{touch,notouch}.circuit.tsx`   | S32K148                          | 5" 800×480, LVDS, 2 LED strings, 121×77 mm          | 1× CAN FD, I2C EEPROM, optional CTP                                                                             |
| `boards/display-7in-{touch,notouch}.circuit.tsx`   | S32K148                          | 7" 1024×600, LVDS, 4 LED strings, 165×100 mm        | 1× CAN FD, I2C EEPROM, optional CTP                                                                             |

## Universal input (every channel = 1 signal terminal + 1 ground terminal)

Configurable per channel in firmware:

- **Digital input** 12 V / 24 V (thresholds + debounce in firmware)
- **0–24 V analog** (0–28.6 V full scale)
- **4–20 mA** (252 Ω switchable burden, hardware current-limited, NAMUR NE 43 diagnostics)

Each input is read by two independent dividers into two ADCs (primary +
monitor): ADC0/ADC1 of the slave MCU, or two separate ADS7038-Q1 converters
with separate references on the master. This supports ISO 26262 / ISO 13849
diagnostics.

## High-side outputs (slaves)

Infineon BTS72220-4ESA (4 × 220 mΩ per chip, SPI control and diagnosis,
ReverSave), fed from separate KL30_OUT connector pins. Outputs are OFF unless
firmware keeps commanding them (LHI and IN pins held low).

## Common platform

- NXP **S32K1** (AEC-Q100 Gr. 1, ASIL-B SEooC) on slaves and displays, sized per variant (S32K144 / S32K146 / S32K148). Pin assignments are generated and checked against NXP's pin-mux data (`lib/generated/`).
- NXP **S32K344** (Cortex-M7 lockstep, ASIL-D capable) with the **TI TPS65381A-Q1** safety PMIC on the master.
- **TI TCAN1044AV-Q1** CAN FD transceivers with fail-silent STB gating (external watchdog on slaves/displays, PMIC ENDRV on the master).
- **TI TPS3850H01-Q1** window watchdog + supervisor on slaves and displays.
- **ST M24C64-DRMN3TP/K** automotive I2C EEPROM (write-protected by default).
- **LM74700-Q1** reverse polarity, **SMCJ33CA** TVS, **LM5164-Q1** 100 V buck → 12 V and 24 V systems (ISO 16750-2).
- Displays: **Bridgetek BT817** EVE4 graphics controller, **TPS61194-Q1** backlight driver; 40-pin RGB FPC (4.3") or **SN65LVDS93A** LVDS transmitter + 30-pin LVDS FPC (5" / 7").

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

- `docs/schematics/<board>.pdf`: multi-page vector schematic, one page per sheet.
- `docs/kicad/<board>/<board>.kicad_pro|.kicad_sch|.kicad_pcb`: KiCad project with a
  hierarchical schematic (root sheet + one `.kicad_sch` per sheet), PCB placed but unrouted.
- `docs/kicad/3dmodels/`: shared STEP models, referenced as `${KIPRJMOD}/../3dmodels`, so keep the folder structure.

Schematic sheets (`<schematicsheet>` in the board code):

| Board    | Sheets                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slaves   | Power · MCU (MCU, EEPROM) · CAN & Connector · Inputs, 2 channels per sheet (4/8/12/16 sheets) · Outputs, 1 switch chip per sheet (1/2/3/4 sheets) |
| Master   | Power · Safety PMIC · MCU · ADCs · CAN (3 channels) · RS-232 & Connector · Inputs 1–8 (4 sheets)                                                  |
| Displays | Power · MCU (MCU, EEPROM, address, SPI level shift) · CAN & Connector · Graphics (BT817) · Panel (RGB) or LVDS & Panel · Backlight                |

Power, MCU and connector sheets are A4. Input sheets are ANSI B (11×17″) because
one input channel is about 11 cm tall at tscircuit's symbol scale.

## Firmware (BSP)

`bsp/` holds a CMake board support package for all 11 boards: one S32K148 platform
layer, CAN FD / EEPROM / universal-input / supply / RS-232 / display drivers, and
an example application per family. SDK and driver libraries (CMSIS 6, NXP S32K148
headers + MCUXpresso drivers from hal_nxp, the BT817 EVE library) are downloaded
at configure time and wrapped as CMake targets.

```powershell
cmake --preset release -S bsp
```

```powershell
cmake --build bsp/build/release
```

See [bsp/README.md](bsp/README.md) for layout, safety mechanisms and open items.

> **Hardware changed since the BSP was written.** The BSP targets the earlier
> all-S32K148 hardware. It still needs porting to the S32K144 / S32K146 slaves,
> the slave high-side outputs (BTS72220 over LPSPI0), the S32K344 + TPS65381A-Q1
> master with external ADCs, and the LVDS displays. Pin assignments are in
> `lib/generated/slave-pins.ts` and `lib/master.tsx`.

## Documents

- [docs/SAFETY-CONCEPT.md](docs/SAFETY-CONCEPT.md) — standards, safety mechanisms, safe states, what is still needed for certification.
- [docs/VERIFICATION.md](docs/VERIFICATION.md) — mandatory pre-fab checklist (pinouts, footprints, values).
- [docs/BOM-RULES.md](docs/BOM-RULES.md) — automotive component rules.
