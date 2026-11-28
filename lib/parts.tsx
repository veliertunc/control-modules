/**
 * Automotive-grade active components (AEC-Q100 ICs / AEC-Q101 discretes).
 *
 * Pin numbers marked "[LCSC]" were taken from the LCSC/EasyEDA symbol data for
 * the exact orderable part and cross-checked against the datasheet pin names.
 * Pin numbers marked "[DS]" were taken from the manufacturer datasheet.
 * Pin numbers marked "[STD]" follow the industry-standard pinout of that
 * function (e.g. x232 transceivers) — verify against the chosen vendor.
 */
import { FP, crystal3225, act45b, lfpak56, fpc, lcscFp } from "./footprints"
import { S32K148_LQFP144_PINS } from "./parts/s32k148-pinmap"
import { S32K144_LQFP100_PINS } from "./generated/s32k144-lqfp100"
import { S32K146_LQFP144_PINS } from "./generated/s32k146-lqfp144"
import { S32K344_HDQFP172_PINS } from "./generated/s32k344-hdqfp172"
import { hdqfp172_s32k3, tsdso24_ep, wqfn16_3x3_ep, tssop56_6p1 } from "./generated/lcsc-footprints"

type Conn = Record<string, string>
type P = { name: string; connections?: Conn; pcbX?: number; pcbY?: number; schX?: number; schY?: number }

/** NXP S32K148 (FS32K148HAT0MLQT) — Cortex-M4F, AEC-Q100 Grade 1, ISO 26262 ASIL-B SEooC. [LCSC] */
export const S32K148 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="FS32K148HAT0MLQT"
    footprint="lqfp144_p0.5mm"
    pcbMarginX={1.5}
    pcbMarginY={1.5}
    pinLabels={S32K148_LQFP144_PINS as any}
  />
)

/** TI TCAN1044AV-Q1 CAN FD transceiver, 5 Mbps, VIO pin, ISO 11898-2:2016. [LCSC] */
export const TCAN1044AVQ1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="TCAN1044AVDRQ1"
    footprint="soic8"
    pinLabels={{ pin1: "TXD", pin2: "GND", pin3: "VCC", pin4: "RXD", pin5: "VIO", pin6: "CANL", pin7: "CANH", pin8: "STB" }}
  />
)

/** ST M24C64-DRMN3TP/K automotive I2C EEPROM, 64 kbit, -40..125 C. [LCSC] */
export const M24C64 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="M24C64-DRMN3TP/K"
    footprint="soic8"
    pinLabels={{ pin1: "E0", pin2: "E1", pin3: "E2", pin4: "VSS", pin5: "SDA", pin6: "SCL", pin7: "WC_N", pin8: "VCC" }}
  />
)

/** TI LM74700-Q1 ideal-diode controller (reverse polarity), 65 V. [LCSC] */
export const LM74700Q1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="LM74700QDBVRQ1"
    footprint="sot23_6"
    pinLabels={{ pin1: "VCAP", pin2: "GND", pin3: "EN", pin4: "CATHODE", pin5: "GATE", pin6: "ANODE" }}
  />
)

/** TI LM5164-Q1 100 V / 1 A COT synchronous buck. [LCSC] */
export const LM5164Q1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="LM5164QDDARQ1"
    footprint={FP.so8pp()}
    pinLabels={{ pin1: "GND", pin2: "VIN", pin3: "EN_UVLO", pin4: "RON", pin5: "FB", pin6: "PGOOD", pin7: "BST", pin8: "SW", pin9: "EP" }}
  />
)

/** TI TPS3850H01-Q1 supervisor + programmable WINDOW watchdog (ISO 26262 support docs). [LCSC] */
export const TPS3850Q1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="TPS3850H01QDRCRQ1"
    footprint={FP.vson10()}
    pinLabels={{ pin1: "VDD", pin2: "CWD", pin3: "SET0", pin4: "CRST", pin5: "GND", pin6: "SET1", pin7: "WDI", pin8: "WDO_N", pin9: "RESET_N", pin10: "SENSE", pin11: "EP" }}
  />
)

/** TI REF3440-Q1 4.096 V precision reference, 6 ppm/C. [LCSC] */
export const REF3440Q1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="REF3440QDGKRQ1"
    footprint="vssop8"
    pinLabels={{ pin1: "ENABLE", pin2: "GND_S", pin3: "GND_F", pin4: "NIC1", pin5: "NIC2", pin6: "OUT_F", pin7: "OUT_S", pin8: "IN" }}
  />
)

/** Nexperia 74LVC1G00GV-Q100 2-input NAND (SOT753). [STD] */
export const NAND1G = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="74LVC1G00GV-Q100H"
    footprint="sot23_5"
    pinLabels={{ pin1: "B", pin2: "A", pin3: "GND", pin4: "Y", pin5: "VCC" }}
  />
)

/** TI TRS3232E-Q1 2-driver / 2-receiver RS-232, +-15 kV IEC ESD. [STD x232 pinout] */
export const TRS3232EQ1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="TRS3232EQDRQ1"
    footprint="soic16"
    pinLabels={{
      pin1: "C1P", pin2: "VPOS", pin3: "C1N", pin4: "C2P", pin5: "C2N", pin6: "VNEG", pin7: "DOUT2", pin8: "RIN2",
      pin9: "ROUT2", pin10: "DIN2", pin11: "DIN1", pin12: "ROUT1", pin13: "RIN1", pin14: "DOUT1", pin15: "GND", pin16: "VCC",
    }}
  />
)

/** Bridgetek BT817AQ EVE4 graphics controller (RGB, SPI/QSPI host, CTP host). [DS v1.4] */
export const BT817 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="BT817AQ"
    footprint={FP.vqfn64()}
    pinLabels={{
      pin1: "R0", pin2: "VCC1V2_A", pin3: "SCK", pin4: "MISO", pin5: "MOSI", pin6: "CS_N", pin7: "GPIO0", pin8: "GPIO1",
      pin9: "VCCIO1", pin10: "GPIO2", pin11: "INT_N", pin12: "PD_N", pin13: "GPIO3", pin14: "SPIM_SCLK", pin15: "SPIM_SS_N",
      pin16: "SPIM_MOSI", pin17: "VCCIO3", pin18: "SPIM_MISO", pin19: "SPIM_IO2", pin20: "SPIM_IO3", pin21: "X1", pin22: "X2",
      pin23: "GND_A", pin24: "VCC", pin25: "VOUT1V2", pin26: "AUDIO_L", pin27: "VCCA", pin28: "VCCIO2", pin29: "CTP_RST_N",
      pin30: "CTP_INT_N", pin31: "CTP_SCL", pin32: "CTP_SDA", pin33: "GND_B", pin34: "BACKLIGHT", pin35: "DE", pin36: "VSYNC",
      pin37: "HSYNC", pin38: "DISP", pin39: "PCLK", pin40: "B7", pin41: "B6", pin42: "B5", pin43: "B4", pin44: "B3", pin45: "B2",
      pin46: "B1", pin47: "B0", pin48: "GND_C", pin49: "G7", pin50: "G6", pin51: "G5", pin52: "G4", pin53: "G3", pin54: "G2",
      pin55: "G1", pin56: "G0", pin57: "VCC1V2_B", pin58: "R7", pin59: "R6", pin60: "R5", pin61: "R4", pin62: "R3", pin63: "R2",
      pin64: "R1", pin65: "EP",
    }}
  />
)

/** TI TPS61194-Q1 4-channel automotive LED backlight driver with boost. [LCSC] */
export const TPS61194Q1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="TPS61194QPWPRQ1"
    footprint={FP.htssop20()}
    pinLabels={{
      pin1: "VIN_A", pin2: "LDO", pin3: "FSET", pin4: "VDDIO_EN", pin5: "FAULT", pin6: "SYNC", pin7: "PWM", pin8: "NC1",
      pin9: "GND_A", pin10: "ISET", pin11: "GND_B", pin12: "OUT4", pin13: "OUT3", pin14: "OUT2", pin15: "OUT1", pin16: "FB",
      pin17: "PGND", pin18: "SW", pin19: "NC2", pin20: "VIN_B", pin21: "EP",
    }}
  />
)

/** Nexperia PESD2CANFD27U CAN/CAN-FD ESD protection, AEC-Q101. pin1/pin2 lines, pin3 GND. */
export const PESD2CAN = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="PESD2CANFD27U-TR"
    footprint="sot23"
    pinLabels={{ pin1: "L1", pin2: "L2", pin3: "GND" }}
  />
)

/** TDK ACT45B-510-2P-TL003 CAN common-mode choke, AEC-Q200. Windings 1-4, 2-3. */
export const ACT45B = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="ACT45B-510-2P-TL003"
    footprint={act45b()}
    pinLabels={{ pin1: "A_IN", pin2: "B_IN", pin3: "B_OUT", pin4: "A_OUT" }}
  />
)

/** NDK NX3225GA automotive crystal (AEC-Q200). */
export const Crystal = (p: P & { freq: string; mpn: string }) => (
  <chip
    name={p.name}
    connections={p.connections}
    manufacturerPartNumber={p.mpn}
    footprint={crystal3225()}
    pinLabels={{ pin1: "X1", pin2: "GND1", pin3: "X2", pin4: "GND2" }}
  />
)

/** Nexperia BUK7Y7R2-60E N-MOSFET 60 V LFPAK56, AEC-Q101 (reverse-polarity FET). */
export const RevFet = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="BUK7Y7R2-60E"
    footprint={lfpak56()}
    pinLabels={{ pin1: "S1", pin2: "S2", pin3: "S3", pin4: "G", pin5: "D" }}
  />
)

/** Nexperia BAT54S (AEC-Q101) series Schottky pair: pin1 A1, pin2 K2, pin3 K1/A2. */
export const BAT54S = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="BAT54S,215"
    footprint="sot23"
    pinLabels={{ pin1: "A1", pin2: "K2", pin3: "MID" }}
  />
)

/** Generic FPC socket, 0.5 mm, bottom contact. */
export const FPC = (p: P & { pins: number; mpn: string; labels: Record<string, string> }) => (
  <chip
    name={p.name}
    connections={p.connections}
    manufacturerPartNumber={p.mpn}
    footprint={fpc(p.pins)}
    pinLabels={{ ...p.labels, [`pin${p.pins + 1}`]: "MNT1", [`pin${p.pins + 2}`]: "MNT2" }}
  />
)

/**
 * Sealed automotive wire-to-board header, 2 rows x 3.5 mm.
 * Footprint is a pin-grid placeholder: replace with the exact Molex MX150
 * (or TE AMPSEAL / Deutsch DTM) vendor land pattern for the chosen MPN.
 */
export const Header = (p: P & { labels: string[]; mpn: string }) => {
  const pinLabels: Record<string, string> = {}
  p.labels.forEach((l, i) => (pinLabels[`pin${i + 1}`] = l))
  return (
    <chip
      name={p.name}
      connections={p.connections}
      manufacturerPartNumber={p.mpn}
      footprint={`pinrow${p.labels.length}_rows2_p3.5mm_id1.3mm_od2.2mm`}
      pinLabels={pinLabels}
    />
  )
}

// ======================================================================
// Parts added in the per-variant redesign (see docs/VERIFICATION.md A)
// ======================================================================

/** NXP S32K144 (FS32K144HFT0MLLT) LQFP-100 — Cortex-M4F, AEC-Q100 Gr. 1. 8-I/O slave. [LCSC C1345729] */
export const S32K144 = (p: P) => (
  <chip {...p} manufacturerPartNumber="FS32K144HFT0MLLT" footprint="lqfp100_p0.5mm" pcbMarginX={1.5} pcbMarginY={1.5} pinLabels={S32K144_LQFP100_PINS as any} />
)

/** NXP S32K146 (FS32K146HAT0MLQT) LQFP-144 — Cortex-M4F, AEC-Q100 Gr. 1. 16-I/O slave. [LCSC C427701] */
export const S32K146 = (p: P) => (
  <chip {...p} manufacturerPartNumber="FS32K146HAT0MLQT" footprint="lqfp144_p0.5mm" pcbMarginX={1.5} pcbMarginY={1.5} pinLabels={S32K146_LQFP144_PINS as any} />
)

/**
 * NXP S32K344 (S32K344EHT1MPBST) 172 HDQFP — Cortex-M7 lockstep, ASIL-D capable,
 * 6x FlexCAN FD, HSE security engine. Master controller. [LCSC C5201242 + hal_nxp pinctrl]
 */
export const S32K344 = (p: P) => (
  <chip {...p} manufacturerPartNumber="S32K344EHT1MPBST" footprint={lcscFp(hdqfp172_s32k3)} pcbMarginX={1.5} pcbMarginY={1.5} pinLabels={S32K344_HDQFP172_PINS as any} />
)

/**
 * TI TPS65381A-Q1 multi-rail safety PMIC (ASIL-D): VDD6 buck pre-regulator,
 * VDD5 (CAN), VDD3/5 (MCU I/O), VDD1 core controller (ext. FET), VSOUT1 sensor
 * supply, Q&A watchdog, MCU error-pin monitor, ENDRV safe-state output. [DS SLVSDJ1A]
 */
export const TPS65381AQ1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="TPS65381AQDAPRQ1"
    footprint={FP.htssop32()}
    pinLabels={{
      pin1: "VBAT_SAFING", pin2: "VCP", pin3: "CP1", pin4: "CP2", pin5: "PGND_A", pin6: "NRES", pin7: "DIAG_OUT", pin8: "NCS",
      pin9: "SDI", pin10: "SDO", pin11: "SCLK", pin12: "RSTEXT", pin13: "ERROR_WDI", pin14: "CANWU", pin15: "VSFB1", pin16: "VSIN",
      pin17: "VSOUT1", pin18: "VTRACK1", pin19: "GND_A", pin20: "VDD5", pin21: "VDD3_5", pin22: "VDDIO", pin23: "GND_B", pin24: "VDD1_SENSE",
      pin25: "PGND_B", pin26: "VDD1_G", pin27: "VDD6", pin28: "SDN6", pin29: "VBATP", pin30: "IGN", pin31: "SEL_VDD3_5", pin32: "ENDRV",
      pin33: "EP",
    }}
  />
)

/**
 * Infineon BTS72220-4ESA SPOC+2 4-channel 220 mOhm smart high-side switch,
 * SPI control/diagnosis, multiplexed current sense (IS), ReverSave, AEC-Q100.
 * Exposed pad = VS (battery). [LCSC C2653423]
 */
export const BTS72220 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="BTS72220-4ESA"
    footprint={lcscFp(tsdso24_ep)}
    pinLabels={{
      pin1: "GND", pin2: "VDD", pin3: "SO", pin4: "SI", pin5: "SCLK", pin6: "CSN", pin7: "LHI", pin8: "IN0",
      pin9: "IN1", pin10: "IN2", pin11: "IN3", pin12: "IS", pin13: "OUT3_A", pin14: "OUT3_B", pin15: "OUT3_C", pin16: "OUT3_D",
      pin17: "OUT2_A", pin18: "OUT2_B", pin19: "OUT1_A", pin20: "OUT1_B", pin21: "OUT0_A", pin22: "OUT0_B", pin23: "OUT0_C", pin24: "OUT0_D",
      pin25: "VS",
    }}
  />
)

/** TI ADS7038-Q1 8-channel 12-bit 1 MSPS SAR ADC, SPI, AVDD = reference. [LCSC C2876384] */
export const ADS7038Q1 = (p: P) => (
  <chip
    {...p}
    manufacturerPartNumber="ADS7038QRTERQ1"
    footprint={lcscFp(wqfn16_3x3_ep)}
    pinLabels={{
      pin1: "AIN2", pin2: "AIN3", pin3: "AIN4", pin4: "AIN5", pin5: "AIN6", pin6: "AIN7", pin7: "AVDD", pin8: "DECAP",
      pin9: "GND", pin10: "DVDD", pin11: "CS_N", pin12: "SDO", pin13: "SCLK", pin14: "SDI", pin15: "AIN0", pin16: "AIN1", pin17: "EP",
    }}
  />
)

/**
 * TI SN65LVDS93A-Q1 24-bit RGB -> 4-pair FlatLink (LVDS) transmitter, 10-135 MHz.
 * Orderable automotive suffix to be confirmed with TI. [LCSC C131728 pinout]
 */
export const SN65LVDS93A = (p: P) => {
  const labels: Record<string, string> = {}
  const pins = "IOVCC_A D5 D6 D7 GND_A D8 D9 D10 VCC D11 D12 D13 GND_B D14 D15 D16 CLKSEL D17 D18 D19 GND_C D20 D21 D22 D23 IOVCC_B D24 D25 GND_D D26 CLKIN SHTDN_N GND_E PLLVCC GND_F GND_G Y3P Y3M CLKOUTP CLKOUTM Y2P Y2M GND_H LVDSVCC Y1P Y1M Y0P Y0M GND_I D27 D0 D1 GND_J D2 D3 D4".split(" ")
  pins.forEach((l, i) => (labels[`pin${i + 1}`] = l))
  return <chip {...p} manufacturerPartNumber="SN65LVDS93AIDGGRQ1" footprint={lcscFp(tssop56_6p1)} pinLabels={labels} />
}
