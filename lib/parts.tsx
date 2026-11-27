/**
 * Automotive-grade active components (AEC-Q100 ICs / AEC-Q101 discretes).
 *
 * Pin numbers marked "[LCSC]" were taken from the LCSC/EasyEDA symbol data for
 * the exact orderable part and cross-checked against the datasheet pin names.
 * Pin numbers marked "[DS]" were taken from the manufacturer datasheet.
 * Pin numbers marked "[STD]" follow the industry-standard pinout of that
 * function (e.g. x232 transceivers) — verify against the chosen vendor.
 */
import { FP, crystal3225, act45b, lfpak56, fpc } from "./footprints"
import { S32K148_LQFP144_PINS } from "./parts/s32k148-pinmap"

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
