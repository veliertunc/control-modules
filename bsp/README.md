# Board support packages (S32K148, CMake)

Firmware BSP for every board of the module family. All boards share one MCU
(NXP S32K148, Cortex-M4F), so there is one platform layer, one set of
drivers, three board families and eleven thin board directories.

```powershell
cmake --preset release
```
```powershell
cmake --build --preset release
```
```powershell
cmake --build --preset release --target slave-io-16
```

Needs CMake ≥ 3.25, Ninja, the Arm GNU Toolchain (`arm-none-eabi-gcc` on PATH or
`ARM_GCC_ROOT`), git, and Python 3 for the image CRC (optional). The first
configure downloads the SDK sources (see below). Presets: `debug` (`-Og -g3`)
and `release` (`-Os -g`, `NDEBUG`).

Per board, `build/<preset>/boards/<board>/` contains `<board>.elf`, `.hex` and
`.bin` (flash images with the start-up CRC patched in) and `.map`.

## Layout

| Path | Contents |
|---|---|
| `third_party/` | Downloaded SDK/driver sources, each wrapped as CMake targets |
| `platform/s32k148/` | `bsp::platform`: startup + ECC RAM init, linker script, clocks (16 MHz crystal → 80 MHz), pin mux/GPIO, SysTick, on-chip WDOG, CRC unit + flash self-test, fault handling |
| `drivers/` | `bsp::can` (FlexCAN FD + TCAN1044), `bsp::eeprom` (M24C64, redundant records), `bsp::inputs` (universal inputs), `bsp::supply` (KL30 via CMP0 DAC), `bsp::rs232`, display (BT817 + TPS61194) |
| `boards/common/` | Hardware every board has (MCU block, supervisor, EEPROM, CAN0), and `board_inputs.c` **generated from `lib/blocks.tsx`** |
| `boards/families/{slave,master,display}/` | Pin tables, `board_init()`, node address, safe state per family |
| `boards/<board>/` | `board_config.h` (name, channel/CAN count, panel, touch) + one-line `CMakeLists.txt` |
| `apps/` | Example application per family on a shared start-up/safety sequence |
| `cmake/` | Toolchain file, `bsp_add_board()`, third-party fetch, CRC patch step |
| `scripts/` | `gen_input_pins.js` (input pin tables from the hardware), `patch_image_crc.py` |

## Third-party libraries (downloaded, pinned)

`cmake -P cmake/fetch-third-party.cmake` (run automatically at configure time,
`-DBSP_FETCH_THIRD_PARTY=OFF` to disable) does a sparse, shallow checkout of
only the needed paths into `third_party/<name>/upstream/`. Upstream files are
not modified; our CMake wrappers sit next to them.

| Library | Source @ pin | License | CMake targets |
|---|---|---|---|
| CMSIS 6 Core | ARM-software/CMSIS_6 @ v6.4.0 | Apache-2.0 | `cmsis::core` |
| S32K148 device headers (RTD BaseNXP), MCUXpresso device layer, MCUXpresso drivers | zephyrproject-rtos/hal_nxp @ `eaffbf4` | BSD-3-Clause | `nxp::s32k148_device`, `nxp::mcux_common`, `nxp::mcux_{flexcan,lpuart,lpi2c,lpspi,adc12,wdog32,ewm}` |
| S32K148 pin-mux tables (pinctrl) | same | Apache-2.0 | part of `nxp::s32k148_device` |
| EVE library (BT817) | RudolphRiedel/FT800-FT813 @ `31ac9ff` | MIT | `eve_add_library(<t> PANEL 4p3\|5\|7)` |

NXP's official S32K1 SDK / RTD needs an NXP account; hal_nxp redistributes the
register headers and drivers under BSD-3-Clause. The MCUXpresso `gpio`, `port`,
`lpit`, `crc` and `cmp` drivers do not match the S32K1 register layout in that
device layer, so the platform layer drives those peripherals directly.

## Boards

| Board | Family | Inputs | CAN | Extra |
|---|---|---|---|---|
| slave-io-8/16/24/32 | slave | 8/16/24/32 | CAN0 | 3 address pins |
| master-controller | master | 8 | CAN0/1/2 | RS-232 + RTS/CTS console |
| display-{4p3,5,7}in-{notouch,touch} | display | – | CAN0 | BT817, backlight, touch, 2 address pins |

Pin tables use NXP's pinctrl macro names (`CAN0_TX_PTE5`, `ADC0_SE7_PTB3`, …),
whose encoding is the BSP pin handle, so mux numbers come from NXP data.
`_Static_assert`s tie the GPIO handles in the headers to those macros.
The 32-channel input table is generated from the hardware design:

```powershell
node bsp/scripts/gen_input_pins.js
```

It fails on any pin conflict or any ADC pin that NXP's data does not list as
`ADCx_SEn`. All 64 ADC assignments of the current design pass.

## Safety mechanisms in the BSP

| Mechanism | Where |
|---|---|
| ECC initialisation of all SRAM before first read; fault record in `.noinit` kept across warm resets | `startup.c`, `fault.c` |
| SOSC and SPLL clock monitors with reset on loss; fallback to FIRC reported as degraded | `clock.c` |
| Flash image CRC-32 (hardware CRC unit) checked at every start-up | `integrity.c`, `cmake/bsp.cmake` |
| On-chip WDOG (100 ms, configuration locked) + external TPS3850 window watchdog (WDI) with WDO_N read-back | `watchdog.c`, `board_common.c`, `app_common.c` |
| CAN transceivers only active while firmware enables them **and** WDO_N is high (hardware NAND) | `can.c`, board hardware |
| Dual-ADC plausibility per input; 4–20 mA burden switched off on overvoltage/overcurrent; NAMUR NE 43 | `inputs.c` |
| KL30 under/over-voltage, 12/24 V detection | `supply.c` |
| Defined safe state on any fault, unexpected interrupt, `assert()` or CAN command | `board_enter_safe_state()` per family |
| EEPROM: write-protect pin released per page only, read-back verify, A/B copies with CRC + sequence | `eeprom.c` |

## CAN protocol of the example apps

See `apps/common/app_common.h`: heartbeat `0x700+node`, slave inputs
`0x180+node` (CAN FD, 32 × int16) and status `0x280+node`, configuration
`0x600/0x580+node`, display touch `0x380+node`, safe-state broadcast `0x080`.
Nominal 500 kbit/s, data 2 Mbit/s. The master's RS-232 console (115200 8N1,
RTS/CTS) supports `status`, `safe` and `mode <slave> <channel> <d|v|i>`.

## Status and open items

Builds with zero warnings (`-Wall -Wextra -Werror` on BSP code) for all 11
boards in debug and release. **Nothing has run on hardware yet**: there are
no boards. Before first power-up, verify:

* **CMP0 DAC reference.** `supply.h` assumes `VRSEL=0` selects VREFH (4.096 V). If Vin1 is VDDA, set `BSP_SUPPLY_DAC_REF_MV` to 5000.
* **TPS3850 window.** Check the 20 ms kick period (`BSP_EXTWD_PERIOD_MS`) against the window set by C_CWD = 3.3 nF and SET0/SET1.
* **Panel timing.** `third_party/eve/port/eve_panel_*.h` holds generic 480×272 / 800×480 timings. Replace them with the chosen panels' values. Touch assumes the BT817's default capacitive mode (FocalTech-compatible controller).
* **CAN bit timing.** 500k/2M, sample point from the MCUXpresso calculator. Match the vehicle network (for example J1939 at 250k).
* **Digital-input thresholds and NE 43 limits** in `inputs.c` belong to the system requirements.
* **Debug access.** `FSEC` in `startup.c` leaves the device unsecured; secure it for production.
* **Example apps.** `apps/` are bring-up examples, not certified application software. A safety-relevant application needs the ISO 26262 software lifecycle (see `docs/SAFETY-CONCEPT.md`).
