/**
 * Reusable circuit blocks shared by every module of the truck-body control family.
 * All passives must be AEC-Q200 (see docs/BOM-RULES.md); MPNs are given for
 * every part whose value/rating is safety- or accuracy-relevant.
 */
import {
  S32K144, S32K146, S32K148, TCAN1044AVQ1, M24C64, LM74700Q1, LM5164Q1, TPS3850Q1, REF3440Q1, NAND1G,
  PESD2CAN, ACT45B, Crystal, RevFet, BAT54S, BTS72220, Header,
} from "./parts"
import { S32K148_LQFP144_PINS } from "./parts/s32k148-pinmap"
import { S32K144_LQFP100_PINS } from "./generated/s32k144-lqfp100"
import { S32K146_LQFP144_PINS } from "./generated/s32k146-lqfp144"
import { SLAVE_PINS, type SlavePins } from "./generated/slave-pins"
import { FP } from "./footprints"
import { Fragment } from "react"

const n = (s: string) => `net.${s}`
export const GND = n("GND")
export const V5 = n("V5")
export const V5A = n("V5A")
export const VREF = n("VREF")

// ---------------------------------------------------------------- passives
export const R = (name: string, v: string, a: string, b: string, fp = "0603", mpn?: string) => (
  <resistor name={name} resistance={v} footprint={fp} manufacturerPartNumber={mpn} connections={{ pin1: a, pin2: b }} />
)
export const C = (name: string, v: string, a: string, b: string, fp = "0603", mpn?: string) => (
  <capacitor name={name} capacitance={v} footprint={fp} manufacturerPartNumber={mpn} connections={{ pin1: a, pin2: b }} />
)

// ------------------------------------------------------------ power input
/**
 * KL30 entry: bidirectional TVS (ISO 7637-2 pulses, suppressed load dump per
 * ISO 16750-2 for 12 V and 24 V systems), LM74700-Q1 ideal-diode reverse
 * polarity protection (ISO 16750-2 4.7), CISPR 25 pi filter.
 */
export const PowerInput = () => (
  <group name="PWR_IN">
    <diode name="D_TVS1" footprint="smc" manufacturerPartNumber="SMCJ33CAQ-13-F" connections={{ anode: GND, cathode: n("KL30") }} />
    <RevFet name="Q_REV1" connections={{ S1: n("KL30"), S2: n("KL30"), S3: n("KL30"), G: n("REV_GATE"), D: n("VBAT_P") }} />
    <LM74700Q1
      name="U_REV1"
      connections={{ ANODE: n("KL30"), CATHODE: n("VBAT_P"), GATE: n("REV_GATE"), VCAP: n("REV_VCAP"), EN: n("KL30"), GND }}
    />
    {C("C_REV1", "100nF", n("REV_VCAP"), n("KL30"), "0603", "GCM188R71H104KA57D")}
    {C("C_IN1", "2.2uF", n("VBAT_P"), GND, "1210", "GCM32DC72A225KE02L")}
    {C("C_IN2", "2.2uF", n("VBAT_P"), GND, "1210", "GCM32DC72A225KE02L")}
    <inductor name="L_EMI1" inductance="4.7uH" footprint={FP.ind7x7()} manufacturerPartNumber="CLF7045NIT-4R7N-D" connections={{ pin1: n("VBAT_P"), pin2: n("VBAT_F") }} />
    {C("C_F1", "2.2uF", n("VBAT_F"), GND, "1210", "GCM32DC72A225KE02L")}
    {C("C_F2", "2.2uF", n("VBAT_F"), GND, "1210", "GCM32DC72A225KE02L")}
    <capacitor name="C_BULK1" capacitance="47uF" polarized footprint={FP.ecap6x6()} manufacturerPartNumber="EEH-ZA1J470P" connections={{ pin1: n("VBAT_F"), pin2: GND }} />
    {/* KL30 monitor -> CMP0_IN3 (8-bit DAC compare: UV/OV plausibility for all inputs) */}
    {R("R_KL30A", "100k", n("VBAT_P"), n("KL30_MON"), "0603")}
    {R("R_KL30B", "10k", n("KL30_MON"), GND, "0603")}
    {C("C_KL30", "10nF", n("KL30_MON"), GND, "0603")}
  </group>
)

/**
 * LM5164-Q1 COT buck, ~400 kHz, from VBAT_F. Type-3 ripple injection.
 * EN/UVLO = 1.5 V * (1 + 100k/22.1k) ~= 8.3 V start-up (12 V and 24 V systems).
 */
export const Buck = (p: { id: string; vout: "12V" | "5V" | "3V3"; out: string; pg: string }) => {
  const is5 = p.vout === "5V"
  const is12 = p.vout === "12V"
  const id = p.id
  return (
    <group name={`BUCK_${id}`}>
      <LM5164Q1
        name={`U_BUCK_${id}`}
        connections={{
          VIN: n("VBAT_F"), GND, EP: GND, EN_UVLO: n(`EN_${id}`), RON: n(`RON_${id}`), FB: n(`FB_${id}`),
          PGOOD: p.pg, BST: n(`BST_${id}`), SW: n(`SW_${id}`),
        }}
      />
      {C(`C_VIN_${id}`, "2.2uF", n("VBAT_F"), GND, "1210", "GCM32DC72A225KE02L")}
      {C(`C_VINHF_${id}`, "100nF", n("VBAT_F"), GND, "0603", "GCM188R72A104KA64D")}
      {R(`R_EN1_${id}`, "100k", n("VBAT_F"), n(`EN_${id}`))}
      {R(`R_EN2_${id}`, "22.1k", n(`EN_${id}`), GND)}
      {R(`R_RON_${id}`, is12 ? "120k" : is5 ? "49.9k" : "33.2k", n(`RON_${id}`), GND)}
      {C(`C_BST_${id}`, "2.2nF", n(`BST_${id}`), n(`SW_${id}`), "0603", "GCM188R71H222KA37D")}
      <inductor
        name={`L_BUCK_${id}`}
        inductance={is12 ? "47uH" : is5 ? "22uH" : "15uH"}
        footprint={FP.ind7x7()}
        manufacturerPartNumber={is12 ? "CLF7045NIT-470M-D" : is5 ? "CLF7045NIT-220M-D" : "CLF7045NIT-150M-D"}
        connections={{ pin1: n(`SW_${id}`), pin2: p.out }}
      />
      {/* ripple injection */}
      {R(`R_RR_${id}`, "61.9k", n(`SW_${id}`), n(`RR_${id}`))}
      {C(`C_RR_${id}`, "3.3nF", n(`RR_${id}`), p.out)}
      {C(`C_AC_${id}`, "100pF", n(`RR_${id}`), n(`FB_${id}`))}
      {/* feedback: VREF(FB)=1.2 V */}
      {R(`R_FB1_${id}`, "100k", p.out, n(`FB_${id}`), "0603", "ERJ-PA3F1003V")}
      {R(`R_FB2_${id}`, is12 ? "11k" : is5 ? "31.6k" : "57.6k", n(`FB_${id}`), GND, "0603")}
      {C(`C_OUT1_${id}`, is12 ? "10uF" : "22uF", p.out, GND, "1210", is12 ? "GCM32EC71E106KA03L" : "GCM32ER71C226ME19L")}
      {C(`C_OUT2_${id}`, is12 ? "10uF" : "22uF", p.out, GND, "1210", is12 ? "GCM32EC71E106KA03L" : "GCM32ER71C226ME19L")}
      {R(`R_PG_${id}`, "10k", p.pg, p.out)}
    </group>
  )
}

// ------------------------------------------------- safety supervisor
/**
 * Independent window watchdog + 5 V supervisor (TPS3850H01-Q1).
 * RESET_N resets the MCU (all GPIOs -> hi-Z -> all 4-20 mA shunts off,
 * all CAN transceivers to standby). WDO_N additionally gates every CAN
 * transceiver's STB pin in hardware => fail-silent node (no babbling idiot).
 */
export const Supervisor = () => (
  <group name="SUPERVISOR">
    <TPS3850Q1
      name="U_WD1"
      connections={{
        VDD: V5, GND, EP: GND, SENSE: n("WD_SENSE"), CWD: n("WD_CWD"), SET0: GND, SET1: V5,
        WDI: n("WDI"), WDO_N: n("WDO_N"), RESET_N: n("WD_RST_N"),
      }}
    />
    {C("C_WD1", "100nF", V5, GND)}
    {R("R_WDS1", "105k", V5, n("WD_SENSE"), "0603", "ERJ-PA3F1053V")}
    {R("R_WDS2", "10k", n("WD_SENSE"), GND, "0603", "ERJ-PA3F1002V")}
    {C("C_CWD1", "3.3nF", n("WD_CWD"), GND, "0603", "GCM1885C1H332JA16D")}
    {R("R_WDO1", "10k", n("WDO_N"), V5)}
    {R("R_RST1", "1k", n("WD_RST_N"), n("MCU_RESET_N"))}
  </group>
)

// ------------------------------------------------------------------- MCU
export type SlaveMcu = "S32K144" | "S32K146" | "S32K148"
const MCU_PARTS = { S32K144, S32K146, S32K148 }
const MCU_PINMAPS: Record<SlaveMcu, Record<string, string>> = {
  S32K144: S32K144_LQFP100_PINS, S32K146: S32K146_LQFP144_PINS, S32K148: S32K148_LQFP144_PINS,
}
/** Slave family: smallest S32K1 with enough ADC channels for both input paths. */
export const slaveMcuFor = (channels: number): SlaveMcu => (channels <= 8 ? "S32K144" : channels <= 16 ? "S32K146" : "S32K148")
export const slavePins = (channels: number): SlavePins => SLAVE_PINS[`${slaveMcuFor(channels)}_${channels}`]
/** S32K148 core pins for boards outside the slave table (displays). */
export const K148_FIXED = SLAVE_PINS.S32K148_24.fixed

/**
 * S32K1 core: decoupling, ADC reference (REF3440-Q1 4.096 V), crystal,
 * SWD debug header, reset, status LEDs. `fixed` gives the port of each core
 * signal (lib/generated/slave-pins.ts); `pins` maps further ports to nets.
 */
export const McuCore = (p: { kind?: SlaveMcu; fixed?: Record<string, string>; pins: Record<string, string> }) => {
  const kind = p.kind ?? "S32K148"
  const f = p.fixed ?? K148_FIXED
  const Mcu = MCU_PARTS[kind]
  const power: Record<string, string> = {}
  for (const l of Object.values(MCU_PINMAPS[kind])) {
    if (/^VDD_?\d+$/.test(l)) power[l] = V5
    if (/^VSS_?\d+$/.test(l)) power[l] = GND
  }
  const nVdd = Object.values(power).filter((v) => v === V5).length
  const core: Record<string, string> = {
    [f.RESET]: n("MCU_RESET_N"), [f.SWDIO]: n("SWDIO"), [f.SWCLK]: n("SWCLK"),
    [f.EXTAL]: n("EXTAL"), [f.XTAL]: n("XTAL"), [f.KL30_MON]: n("KL30_MON"),
    [f.WDI]: n("WDI"), [f.WDO_N]: n("WDO_N"), [f.I2C_SDA]: n("I2C_SDA"), [f.I2C_SCL]: n("I2C_SCL"),
    [f.EE_WC_N]: n("EE_WC_N"), [f.LED_STAT]: n("LED_STAT"), [f.LED_FAULT]: n("LED_FAULT"), [f.PG_5V]: n("PG_5V"),
  }
  return (
    <group name="MCU">
      <Mcu name="U_MCU1" connections={{ ...power, VDDA: V5A, VREFH: VREF, VREFL: GND, ...core, ...p.pins }} />
      {Array.from({ length: nVdd }, (_, i) => C(`C_VDD${i + 1}`, "100nF", V5, GND, "0402", "GCM155R71C104KA55D"))}
      {C("C_VDDB1", "10uF", V5, GND, "0805", "GCM21BR71A106KE22L")}
      {C("C_VDDB2", "10uF", V5, GND, "0805", "GCM21BR71A106KE22L")}
      {/* analog supply */}
      <inductor name="FB_VDDA1" inductance="1uH" footprint="0603" manufacturerPartNumber="BLM18KG601SN1D" connections={{ pin1: V5, pin2: V5A }} />
      {C("C_VDDA1", "10uF", V5A, GND, "0805", "GCM21BR71A106KE22L")}
      {C("C_VDDA2", "100nF", V5A, GND, "0402", "GCM155R71C104KA55D")}
      {/* ADC reference */}
      <REF3440Q1
        name="U_REF1"
        connections={{ IN: V5A, ENABLE: V5A, GND_S: GND, GND_F: GND, OUT_F: VREF, OUT_S: VREF }}
      />
      {C("C_REFIN", "100nF", V5A, GND, "0402", "GCM155R71C104KA55D")}
      {C("C_REFOUT", "1uF", VREF, GND, "0603", "GCM188R71C105KA64D")}
      {C("C_VREFH", "100nF", VREF, GND, "0402", "GCM155R71C104KA55D")}
      {/* reset */}
      {R("R_RST2", "10k", n("MCU_RESET_N"), V5)}
      {C("C_RST2", "100nF", n("MCU_RESET_N"), GND, "0402", "GCM155R71C104KA55D")}
      {/* 16 MHz SOSC */}
      <Crystal name="Y1" freq="16MHz" mpn="NX3225GA-16.000M-STD-CRG-2" connections={{ X1: n("EXTAL"), X2: n("XTAL"), GND1: GND, GND2: GND }} />
      {C("C_XT1", "12pF", n("EXTAL"), GND, "0402", "GCM1555C1H120JA16D")}
      {C("C_XT2", "12pF", n("XTAL"), GND, "0402", "GCM1555C1H120JA16D")}
      {/* SWD: ARM Cortex 10-pin 1.27 mm */}
      <chip
        name="J_SWD1"
        manufacturerPartNumber="FTSH-105-01-L-DV-K"
        footprint="pinrow10_rows2_p1.27mm_id0.6mm_od1.0mm"
        pinLabels={{ pin1: "VTREF", pin2: "SWDIO", pin3: "GND1", pin4: "SWCLK", pin5: "GND2", pin6: "SWO", pin7: "KEY", pin8: "NC", pin9: "GNDD", pin10: "NRESET" }}
        connections={{ VTREF: V5, SWDIO: n("SWDIO"), GND1: GND, SWCLK: n("SWCLK"), GND2: GND, GNDD: GND, NRESET: n("MCU_RESET_N") }}
      />
      {R("R_SWCLK", "10k", n("SWCLK"), GND)}
      {/* status LEDs (AEC-Q102) */}
      <led name="LED1" color="green" footprint="0603" manufacturerPartNumber="LG Q396-PS-25" connections={{ anode: n("LED1_A"), cathode: GND }} />
      {R("R_LED1", "1k", n("LED_STAT"), n("LED1_A"))}
      <led name="LED2" color="red" footprint="0603" manufacturerPartNumber="LS Q976-NR-1" connections={{ anode: n("LED2_A"), cathode: GND }} />
      {R("R_LED2", "1k", n("LED_FAULT"), n("LED2_A"))}
    </group>
  )
}

// ------------------------------------------------------------------- CAN
/**
 * One CAN FD channel: TCAN1044AV-Q1, CMC, ESD, split termination brought to a
 * connector pin (bridge CANx_TERM -> CANx_L in the harness at bus ends).
 * STB = NAND(WDO_N, CANx_EN): transceiver can only drive the bus while the
 * window watchdog is healthy AND firmware enables it (default: standby).
 */
export const CanChannel = (p: { idx: number; gate?: string; vio?: string; vcc?: string }) => {
  const k = `CAN${p.idx}`
  const gate = p.gate ?? n("WDO_N")
  const vio = p.vio ?? V5
  const vcc = p.vcc ?? V5
  return (
    <group name={`${k}_PHY`}>
      <TCAN1044AVQ1
        name={`U_${k}`}
        connections={{
          TXD: n(`${k}_TXD`), RXD: n(`${k}_RXD`), VCC: vcc, VIO: vio, GND,
          CANH: n(`${k}_HT`), CANL: n(`${k}_LT`), STB: n(`${k}_STB`),
        }}
      />
      {C(`C_${k}_VCC`, "100nF", vcc, GND, "0402", "GCM155R71C104KA55D")}
      {C(`C_${k}_VCC2`, "4.7uF", vcc, GND, "0805", "GCM21BR71C475KA73L")}
      {vio !== vcc && C(`C_${k}_VIO`, "100nF", vio, GND, "0402", "GCM155R71C104KA55D")}
      <NAND1G name={`U_${k}_GATE`} connections={{ A: gate, B: n(`${k}_EN`), Y: n(`${k}_STB`), VCC: vio, GND }} />
      {C(`C_${k}_G`, "100nF", vio, GND, "0402", "GCM155R71C104KA55D")}
      {R(`R_${k}_EN`, "10k", n(`${k}_EN`), GND)}
      <ACT45B name={`L_${k}`} connections={{ A_IN: n(`${k}_HT`), A_OUT: n(`${k}_H`), B_IN: n(`${k}_LT`), B_OUT: n(`${k}_L`) }} />
      <PESD2CAN name={`D_${k}`} connections={{ L1: n(`${k}_H`), L2: n(`${k}_L`), GND }} />
      {R(`R_${k}_T1`, "60.4", n(`${k}_H`), n(`${k}_MID`), "1206", "CRCW120660R4FKEAHP")}
      {R(`R_${k}_T2`, "60.4", n(`${k}_MID`), n(`${k}_TERM`), "1206", "CRCW120660R4FKEAHP")}
      {C(`C_${k}_SPLIT`, "4.7nF", n(`${k}_MID`), GND, "0603", "GCM188R72A472KA37D")}
    </group>
  )
}

// ---------------------------------------------------------------- EEPROM
/** M24C64 automotive I2C EEPROM at 0x50; write-protected unless MCU drives WC_N low. */
export const Eeprom = (p: { vcc?: string } = {}) => {
  const vcc = p.vcc ?? V5
  return (
    <group name="EEPROM">
      <M24C64
        name="U_EE1"
        connections={{ E0: GND, E1: GND, E2: GND, VSS: GND, VCC: vcc, SDA: n("I2C_SDA"), SCL: n("I2C_SCL"), WC_N: n("EE_WC_N") }}
      />
      {C("C_EE1", "100nF", vcc, GND, "0402", "GCM155R71C104KA55D")}
      {R("R_SDA", "4.7k", n("I2C_SDA"), vcc)}
      {R("R_SCL", "4.7k", n("I2C_SCL"), vcc)}
      {R("R_WC", "10k", n("EE_WC_N"), vcc)}
    </group>
  )
}

// --------------------------------------------------- universal input channel
/**
 * One universal input (12/24 V DI | 0..28.6 V AI | 4..20 mA AI).
 *
 *  INx --+-- TVS (bidir 36 V) -- GND
 *        +-- 10k wetting / defined-state pull-down
 *        +-- 120k/20k + 10n -> ADC0 (primary)      } two independent dividers
 *        +-- 120k/20k + 10n -> ADC1 (monitor)      } on two independent ADCs
 *        +-- 237R 0.1% -- NFET -- 15R 0.1% -- GND  (4-20 mA burden, 252 R total)
 *                          ^ gate <- 1k <- MODEx (MCU), 100k pull-down
 *                          NPN (Vbe across 15R) = hardware current limit ~27..50 mA
 *
 * Default (reset / MCU dead): FET off -> high-impedance voltage input.
 */
export const InputChannel = (p: { i: number; adc0: string; adc1: string; mode: string; r2?: [string, string]; clamp?: string }) => {
  const k = `IN${p.i}`
  const IN = n(k)
  const [r2, r2mpn] = p.r2 ?? ["20k", "ERA-3ARB203V"]
  const clamp = p.clamp ?? V5A
  return (
    <group name={`CH_${k}`}>
      <diode name={`D_${k}_TVS`} footprint="smb" manufacturerPartNumber="SMBJ36CAQ-13-F" connections={{ anode: GND, cathode: IN }} />
      {R(`R_${k}_PD`, "10k", IN, GND, "1206", "CRCW120610K0FKEAHP")}
      {/* primary path -> ADC0 */}
      {R(`R_${k}_A1`, "120k", IN, p.adc0, "0603", "ERA-3ARB124V")}
      {R(`R_${k}_A2`, r2, p.adc0, GND, "0603", r2mpn)}
      {C(`C_${k}_A`, "10nF", p.adc0, GND, "0603", "GCM188R71H103KA37D")}
      <BAT54S name={`D_${k}_A`} connections={{ A1: GND, K2: clamp, MID: p.adc0 }} />
      {/* independent monitor path -> ADC1 */}
      {R(`R_${k}_B1`, "120k", IN, p.adc1, "0603", "ERA-3ARB124V")}
      {R(`R_${k}_B2`, r2, p.adc1, GND, "0603", r2mpn)}
      {C(`C_${k}_B`, "10nF", p.adc1, GND, "0603", "GCM188R71H103KA37D")}
      <BAT54S name={`D_${k}_B`} connections={{ A1: GND, K2: clamp, MID: p.adc1 }} />
      {/* switchable 4-20 mA burden with hardware current limit */}
      {R(`R_${k}_SH`, "237", IN, n(`${k}_D`), "1206", "TNPW1206237RBEEA")}
      <mosfet
        name={`Q_${k}`}
        channelType="n"
        mosfetMode="enhancement"
        footprint="sot23"
        manufacturerPartNumber="PMV37ENEAR"
        connections={{ drain: n(`${k}_D`), source: n(`${k}_S`), gate: n(`${k}_G`) }}
      />
      {R(`R_${k}_SNS`, "15", n(`${k}_S`), GND, "1206", "TNPW120615R0BEEA")}
      <transistor
        name={`Q_${k}_LIM`}
        type="npn"
        footprint="sot23"
        manufacturerPartNumber="BC847B,215"
        connections={{ base: n(`${k}_B`), collector: n(`${k}_G`), emitter: GND }}
      />
      {R(`R_${k}_BL`, "1k", n(`${k}_S`), n(`${k}_B`))}
      {R(`R_${k}_G`, "1k", p.mode, n(`${k}_G`))}
      {R(`R_${k}_GPD`, "100k", n(`${k}_G`), GND)}
    </group>
  )
}

// ---------------------------------------------------- MCU pin assignment
/**
 * Inputs 1..count + their MCU pin connections. `pins` comes from
 * lib/generated/slave-pins.ts (ADC channel per input, checked against NXP
 * pinctrl data). Without `pins` the ADC nets are left for external ADCs.
 */
export const InputBank = (
  count: number,
  pins?: Pick<SlavePins, "adc0" | "adc1" | "mode">,
  opts?: { r2?: [string, string]; clamp?: string },
) => {
  const map: Record<string, string> = {}
  const blocks = []
  for (let i = 1; i <= count; i++) {
    const adc0 = n(`IN${i}_ADC0`)
    const adc1 = n(`IN${i}_ADC1`)
    const mode = n(`IN${i}_MODE`)
    if (pins) {
      map[pins.adc0[i - 1]] = adc0
      map[pins.adc1[i - 1]] = adc1
      map[pins.mode[i - 1]] = mode
    }
    blocks.push(<InputChannel key={i} i={i} adc0={adc0} adc1={adc1} mode={mode} r2={opts?.r2} clamp={opts?.clamp} />)
  }
  return { pins: map, blocks }
}

/** One 16-pin I/O header per 8 channels: pin 2k-1 = INk, pin 2k = GND. */
export const IoHeaders = (count: number) => {
  const out = []
  for (let h = 0; h < count / 8; h++) {
    const labels: string[] = []
    const conn: Record<string, string> = {}
    for (let j = 1; j <= 8; j++) {
      const ch = h * 8 + j
      labels.push(`IN${ch}`, `GND${ch}`)
      conn[`IN${ch}`] = n(`IN${ch}`)
      conn[`GND${ch}`] = GND
    }
    out.push(<Header key={h} name={`J${h + 2}`} mpn="Molex MX150 16-pos sealed PCB header (0194xx-series) — select MPN" labels={labels} connections={conn} />)
  }
  return out
}

/**
 * Input channels split over schematic sheets, 2 channels per ANSI B (11x17")
 * sheet. tscircuit stacks channel groups vertically (~11 units each), so more
 * than 2 overflow the sheet; schGrid overlaps the groups and is very slow in
 * tscircuit 0.0.3300, so it is not used.
 * Each 16-pin I/O header goes on the sheet holding its first channels.
 */
const CH_PER_SHEET = 2
export const InputSheets = (count: number, blocks: React.ReactElement[]) => {
  const headers = IoHeaders(count)
  const perHeader = 8 / CH_PER_SHEET
  const sheets = []
  for (let s = 0; s < count / CH_PER_SHEET; s++) {
    const first = s * CH_PER_SHEET + 1
    const name = `Inputs ${first}-${first + CH_PER_SHEET - 1}`
    sheets.push(
      <Fragment key={name}>
        <schematicsheet name={name} sheetSize="ANSI_B">
          {s % perHeader === 0 ? headers[s / perHeader] : null}
          {blocks.slice(s * CH_PER_SHEET, (s + 1) * CH_PER_SHEET)}
        </schematicsheet>
      </Fragment>,
    )
  }
  return sheets
}

// ------------------------------------------------------- high-side outputs
/**
 * Output power feed: separate KL30_OUT pins on the output connector, so load
 * current never flows through the module's logic supply path. Ceramic only
 * (BTS72220 ReverSave tolerates reverse battery; a polarised cap would not).
 */
export const OutputFeed = () => (
  <group name="KL30_OUT_IN">
    <diode name="D_TVS_OUT" footprint="smc" manufacturerPartNumber="SMCJ33CAQ-13-F" connections={{ anode: GND, cathode: n("KL30_OUT") }} />
    {C("C_KO1", "2.2uF", n("KL30_OUT"), GND, "1210", "GCM32DC72A225KE02L")}
    {C("C_KO2", "2.2uF", n("KL30_OUT"), GND, "1210", "GCM32DC72A225KE02L")}
    {C("C_KO3", "100nF", n("KL30_OUT"), GND, "0603", "GCM188R72A104KA64D")}
  </group>
)

/**
 * One BTS72220-4ESA (4 x 220 mOhm smart high-side switch). SPI control and
 * diagnosis (open load, overload, over-temperature, latch-off). LHI (limp home)
 * and IN0..3 are held low, so every output is OFF unless firmware keeps
 * commanding it over SPI: the safe state is "de-energised". IS (multiplexed
 * current sense) goes to a spare MCU ADC where the MCU has one, otherwise to a
 * test point (diagnosis then relies on the SPI status registers).
 */
export const OutputChip = (p: { c: number; isAdc: boolean }) => {
  const id = p.c + 1
  const out = (ch: number) => n(`DO${p.c * 4 + ch + 1}`)
  const IS = n(`HSD${id}_IS`)
  return (
    <group name={`HSD_${id}`}>
      <BTS72220
        name={`U_HSD${id}`}
        connections={{
          GND, VDD: V5, VS: n("KL30_OUT"), SO: n("HSD_MISO"), SI: n("HSD_MOSI"), SCLK: n("HSD_SCK"), CSN: n(`HSD${id}_CS_N`),
          LHI: n(`HSD${id}_LHI`), IN0: n(`HSD${id}_IN`), IN1: n(`HSD${id}_IN`), IN2: n(`HSD${id}_IN`), IN3: n(`HSD${id}_IN`), IS,
          OUT0_A: out(0), OUT0_B: out(0), OUT0_C: out(0), OUT0_D: out(0), OUT1_A: out(1), OUT1_B: out(1),
          OUT2_A: out(2), OUT2_B: out(2), OUT3_A: out(3), OUT3_B: out(3), OUT3_C: out(3), OUT3_D: out(3),
        }}
      />
      {C(`C_HSD${id}_VDD`, "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
      {C(`C_HSD${id}_VS`, "100nF", n("KL30_OUT"), GND, "0603", "GCM188R72A104KA64D")}
      {R(`R_HSD${id}_LHI`, "10k", n(`HSD${id}_LHI`), GND)}
      {R(`R_HSD${id}_IN`, "10k", n(`HSD${id}_IN`), GND)}
      {R(`R_HSD${id}_CS`, "10k", n(`HSD${id}_CS_N`), V5)}
      {R(`R_HSD${id}_IS`, "1.2k", IS, GND, "0603", "ERA-3ARB122V")}
      {p.isAdc && R(`R_HSD${id}_ISF`, "1k", IS, n(`HSD${id}_IS_ADC`))}
      {p.isAdc && C(`C_HSD${id}_ISF`, "10nF", n(`HSD${id}_IS_ADC`), GND, "0603", "GCM188R71H103KA37D")}
      {[0, 1, 2, 3].map((ch) => C(`C_DO${p.c * 4 + ch + 1}`, "10nF", out(ch), GND, "0603", "GCM188R72A103KA37D"))}
    </group>
  )
}

/**
 * Outputs for a slave: count/4 switch chips on a shared LPSPI0 bus with one
 * chip select each, plus one output connector per 8 outputs (4 on the 8-I/O).
 * Returns the MCU pin map and one A4 schematic sheet per switch chip.
 */
export const OutputBank = (count: number, sp: SlavePins) => {
  const chips = count / 4
  const map: Record<string, string> = {
    [sp.fixed.SPI_SCK]: n("HSD_SCK"), [sp.fixed.SPI_SOUT]: n("HSD_MOSI"), [sp.fixed.SPI_SIN]: n("HSD_MISO"),
    [sp.fixed.SPI_PCS0]: n("HSD1_CS_N"),
  }
  for (let c = 1; c < chips; c++) map[sp.cs[c - 1]] = n(`HSD${c + 1}_CS_N`)
  sp.isPins.forEach((pin, c) => (map[pin] = n(`HSD${c + 1}_IS_ADC`)))
  const perConn = Math.min(8, count)
  const connectors = Array.from({ length: count / perConn }, (_, h) => {
    const labels: string[] = []
    const conn: Record<string, string> = { KL30_OUT_A: n("KL30_OUT"), KL30_OUT_B: n("KL30_OUT"), KL31_A: GND, KL31_B: GND }
    for (let j = 1; j <= perConn; j++) {
      const o = h * perConn + j
      labels.push(`DO${o}`)
      conn[`DO${o}`] = n(`DO${o}`)
    }
    labels.push("KL30_OUT_A", "KL30_OUT_B", "KL31_A", "KL31_B")
    return (
      <Header
        name={`J_OUT${h + 1}`}
        mpn={`Molex MX150 ${labels.length}-pos sealed PCB header (0194xx-series) — select MPN`}
        labels={labels}
        connections={conn}
      />
    )
  })
  const chipsPerConn = perConn / 4
  const sheets = Array.from({ length: chips }, (_, c) => (
    <Fragment key={c}>
      <schematicsheet name={`Outputs ${c * 4 + 1}-${c * 4 + 4}`}>
        {c === 0 && <OutputFeed />}
        {c % chipsPerConn === 0 ? connectors[c / chipsPerConn] : null}
        <OutputChip c={c} isAdc={c < sp.isPins.length} />
      </schematicsheet>
    </Fragment>
  ))
  return { pins: map, sheets }
}

export { Header }
