# Functional safety & automotive compliance concept

Product family: CAN I/O slaves (8/16/24/32 universal inputs + 4/8/12/16
smart high-side outputs), master controller (3× CAN FD + RS-232, S32K344 +
safety PMIC), CAN displays (4.3" RGB / 5" and 7" LVDS, touch / no touch).
Application: special-purpose truck bodies (fire trucks, refuse collectors,
aerial platforms, municipal vehicles).

> **Read this first.** A schematic cannot *guarantee* functional safety or
> standards compliance on its own. ISO 26262 / ISO 13849 / IEC 61508 compliance
> comes from a full safety lifecycle: hazard analysis (HARA), safety goals, a
> safety plan, hardware metrics (FMEDA: SPFM/LFM/PMHF), DFA, software developed
> to ASIL / PL requirements, verification, validation, and an independent
> assessment. These designs are built so that ASIL B (ISO 26262) / PL d,
> Cat. 2 (ISO 13849) is *achievable*: they use qualified safety-element parts
> and include the diagnostic hardware that the metrics need. The rest of the
> lifecycle is still required before a safety claim can be made.

## 1. Applicable standards (design targets)

| Topic | Standard | How the design addresses it |
|---|---|---|
| Functional safety, road vehicles | ISO 26262:2018 (slaves/displays ASIL B, master up to ASIL D) | Slaves/displays: S32K14x SEooC (ASIL B) + TPS3850-Q1 window watchdog. Master: S32K344 lockstep (ASIL D capable) + TPS65381A-Q1 safety PMIC (ASIL D). Dual-path input acquisition, fail-silent CAN, de-energise-to-safe outputs |
| Functional safety, machinery (body hydraulics, platforms) | ISO 13849-1 PL d / Cat. 2, ISO 25119 | Test-equipment equivalent = independent ADC path + watchdog; safe state defined in hardware |
| Component qualification | AEC-Q100 (ICs), AEC-Q101 (discretes), AEC-Q200 (passives), AEC-Q102 (LEDs) | All MPNs chosen from automotive-qualified lines; see BOM-RULES.md |
| Electrical environment | ISO 16750-2 (12 V & 24 V systems), ISO 7637-2 | Bidirectional SMCJ33CA TVS, LM74700-Q1 reverse polarity, 100 V buck, ≥ 60 V rated front-end |
| EMC | CISPR 25 class 3 target, ISO 11452-2/-4, ISO 10605 ESD | Pi filter on KL30, CAN CMC + ESD, input TVS, 4-layer board with solid GND |
| CAN physical layer | ISO 11898-2:2016 (CAN FD, 5 Mbit/s) | TCAN1044AV-Q1, split termination, CMC |
| Commercial-vehicle protocols | SAE J1939 / CANopen (EN 50325-4) | Firmware; 250/500 kbit/s and CAN FD supported |
| Environment / mechanical | ISO 16750-3/-4, IP6K9K (enclosure) | Sealed MX150/AMPSEAL/DTM connectors, conformal coat |
| Displays | ISO 15008, ISO 2575 telltales | Frozen-image detection, blanking on fault |
| Fire-truck specific | EN 1846-3, NFPA 1900 | Requirements to be allocated in the HARA |

## 2. Safety architecture

Slaves and displays (S32K144 / S32K146 / S32K148, right-sized per variant):
```
KL30 ─TVS─[LM74700 + FET]─π-filter─ LM5164-Q1 ──5 V──┬─ S32K14x (ECC, LVD, CMU, WDOG, EWM, CRC)
                                                     ├─ TPS3850-Q1 (independent window WD + 5 V UV)
                                                     │     RESET_N ─► MCU reset
                                                     │     WDO_N ──► NAND gates ─► every CAN STB
                                                     └─ REF3440-Q1 4.096 V ─► ADC VREFH
KL30_OUT (separate connector pins) ─TVS─► BTS72220-4ESA VS   (slave outputs, SPI-controlled)
```

Master (S32K344 + TPS65381A-Q1):
```
KL30 ─TVS─[LM74700 + FET]─π-filter─ LM5164-Q1 ─12 V─► TPS65381A-Q1 ─┬─ VDD6 6 V buck
                                                                     ├─ VDD1 1.5 V (ext. FET) ─► S32K344 V15
                                                                     ├─ VDD3/5 3.3 V ─► S32K344 I/O, ADCs, RS-232
                                                                     ├─ VDD5 5 V ─► CAN transceivers, references
                                                                     ├─ VSOUT1 5 V sensor supply (tracks VDD5)
                                                                     ├─ Q&A watchdog (SPI), FCCU EOUT monitor (ERROR)
                                                                     ├─ NRES ─► S32K344 RESET_B
                                                                     └─ ENDRV ─► NAND gates ─► every CAN STB
Inputs: path A ─► ADS7038-Q1 #A (REF3440 #A, LPSPI2)   path B ─► ADS7038-Q1 #B (REF3440 #B, LPSPI3)
Housekeeping ADS7038-Q1 #C (LPSPI4): KL30, KL15, PMIC DIAG_OUT, VSOUT1, VDD5, VDD3/5, V15, board NTC
```

### Safe states
| Module | Safe state | How it is reached in hardware (no software needed) |
|---|---|---|
| Slave | Bus-silent node, inputs high-impedance, all 4-20 mA shunts off, all outputs OFF | MCU reset → GPIO hi-Z → 100 k gate pull-downs; WDO_N → CAN STB; BTS72220 LHI and IN pins held low, so outputs drop when SPI is not refreshed |
| Master | Bus-silent node, inputs high-impedance, 4-20 mA shunts off | PMIC NRES holds the MCU in reset; ENDRV low → all CAN STB; 100 k gate pull-downs |
| Display | Bus-silent, screen blank | MCU reset → BT817 PD_N pulled low (100 k) → DISP low, backlight EN pulled low |

The receivers of these messages (master / VCU) must treat a timeout of a
safety-relevant signal (E2E-protected, see §4) as its safe value.

### Safety mechanisms in hardware

| ID | Mechanism | Detects | Notes |
|---|---|---|---|
| SM01 | Independent dual divider + ADC0/ADC1 per input | Resistor drift/open, ADC fault, mux fault, stuck pin | Separate resistors, clamps and ADC converters; compare within tolerance every cycle |
| SM02 | External window watchdog TPS3850H01-Q1 | Program-flow / clock errors, too-fast or too-slow task | Independent RC timebase; trigger from the safety task only |
| SM03 | 5 V supervisor (TPS3850 SENSE) + S32K LVD | Supply UV | Holds MCU in reset |
| SM04 | WDO_N → STB of every CAN transceiver | Babbling-idiot | Pure hardware path |
| SM05 | KL30 monitor on CMP0 | Supply UV/OV → input plausibility | An input above KL30 is implausible |
| SM06 | Hardware current limit on each 4-20 mA burden (NPN clamp, ~27–50 mA) | Short-to-battery in current mode | Firmware switches the burden off when > 22 mA (NAMUR NE 43) |
| SM07 | 4-20 mA range check | Open wire < 3.6 mA, short > 21 mA | NE 43 |
| SM08 | Mode read-back: switch burden → reading must change by the expected ratio | Stuck FET, missing shunt | Run periodically and at start-up |
| SM09 | S32K148 ECC on flash/SRAM, CMU on SOSC, CRC unit, MPU | Memory / clock faults | NXP Safety Manual |
| SM10 | EEPROM write protect (WC_N pull-up) + data stored twice with CRC | Corrupt configuration | MCU drives WC_N low only during a write |
| SM11 | Display frame-counter / CRC read-back from BT817, backlight FAULT pin | Frozen or missing image | Display blanks |
| SM12 | Output switches: SPI status (open load on/off, overload, over-temperature, latch-off) + IS current sense to a spare ADC | Load faults, stuck channel | 32-I/O has no spare ADC: SPI diagnosis only |
| SM13 | Output safe state: LHI/IN low, outputs only via SPI; separate KL30_OUT feed | Lost MCU control | Outputs de-energise; load current never shares the logic supply path |
| SM14 | Master: TPS65381A-Q1 Q&A watchdog, FCCU error-pin monitor, rail UV/OV monitoring, ENDRV + NRES | Program flow, MCU self-detected faults, supply faults | ASIL D PMIC; independent of the MCU clock |
| SM15 | Master: input paths on two separate ADCs with separate references and SPI buses | ADC / reference / SPI common-cause faults | Stronger DFA than two ADCs on one die |
| SM16 | Master: housekeeping ADC reads all rails, PMIC DIAG_OUT mux, KL30/KL15, board temperature | Latent supply faults | Cross-check against PMIC SPI status |

### Universal input channel

```
INx ──┬── SMBJ36CA (bidir) ── GND
      ├── 10 k pull-down (wetting current, defined state)
      ├── 120 k / 20 k + 10 nF + BAT54S ─► ADC0_SEx  (primary)
      ├── 120 k / 20 k + 10 nF + BAT54S ─► ADC1_SEx  (monitor)
      └── 237 Ω 0.1 % ── PMV37ENEA ── 15 Ω 0.1 % ── GND    (4-20 mA burden, 252 Ω)
                           gate ◄ 1 k ◄ MODEx,  100 k to GND
                           BC847B Vbe across 15 Ω → hardware current limit
```

* Digital input: threshold in firmware with hysteresis (e.g. 12 V system: low < 3.5 V,
  high > 8 V; 24 V system: low < 7 V, high > 16 V), debounce configurable.
* 0–24 V analog: full scale 28.6 V (4.096 V × 7), 12-bit → 7 mV/LSB.
* 4-20 mA: burden 252 Ω (+ 10 k‖140 k‖140 k in parallel, compensated in firmware); 20 mA = 5.04 V at the terminal.
* Input impedance (V mode): ≈ 8.75 kΩ (10 kΩ ‖ 140 kΩ ‖ 140 kΩ).

## 3. Hardware metrics — what is still to be done

1. HARA per vehicle function (e.g. "unintended aerial platform movement") → ASIL / PLr.
2. FMEDA on the final BOM (failure rates from SN 29500 / IEC 61709); target for ASIL B:
   SPFM ≥ 90 %, LFM ≥ 60 %, PMHF < 100 FIT for each safety goal.
3. DFA: the two input paths share the input terminal, TVS and the 10 k pull-down → those are
   common-cause elements; their failure modes must be covered by SM05/SM07/SM08.
4. EMC pre-scan (CISPR 25) and ISO 7637-2 / ISO 16750-2 pulse testing on prototypes.
5. Thermal analysis: 32-channel board at 85 °C ambient with all channels at 32 V.

## 4. Software requirements derived from the hardware

* AUTOSAR E2E profile (or J1939-76 / CANopen Safety) for every safety-relevant CAN message.
* Window-watchdog service from the highest-ASIL task only; check program flow before triggering.
* Compare ADC0 vs ADC1 per channel: |a − b| < 2 % FS + 20 LSB, else channel fault + DTC.
* Shunt FET on > 22 mA for > 5 ms → switch off, report short-to-battery, retry with back-off.
* Start-up test: each burden on/off, VREF via ADC internal bandgap, EEPROM CRC, RAM/flash ECC tests.
* Read KL30 (CMP0 + DAC on slaves, housekeeping ADC on the master) before trusting any input; 12/24 V system detected automatically.
* Outputs: refresh each BTS72220 over SPI within its watchdog time; read status every cycle; never enable limp-home.
* Master: serve the PMIC Q&A watchdog from the safety task; route FCCU faults to EOUT; read PMIC status and DIAG_OUT at start-up and periodically.
