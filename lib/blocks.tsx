/**
 * Reusable circuit blocks shared by every module of the truck-body control family.
 * All passives must be AEC-Q200 (see docs/BOM-RULES.md); MPNs are given for
 * every part whose value/rating is safety- or accuracy-relevant.
 */
import {
  S32K148, TCAN1044AVQ1, M24C64, LM74700Q1, LM5164Q1, TPS3850Q1, REF3440Q1, NAND1G,
  PESD2CAN, ACT45B, Crystal, RevFet, BAT54S, Header,
} from "./parts"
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
export const Buck = (p: { id: string; vout: "5V" | "3V3"; out: string; pg: string }) => {
  const is5 = p.vout === "5V"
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
      {R(`R_RON_${id}`, is5 ? "49.9k" : "33.2k", n(`RON_${id}`), GND)}
      {C(`C_BST_${id}`, "2.2nF", n(`BST_${id}`), n(`SW_${id}`), "0603", "GCM188R71H222KA37D")}
      <inductor
        name={`L_BUCK_${id}`}
        inductance={is5 ? "22uH" : "15uH"}
        footprint={FP.ind7x7()}
        manufacturerPartNumber={is5 ? "CLF7045NIT-220M-D" : "CLF7045NIT-150M-D"}
        connections={{ pin1: n(`SW_${id}`), pin2: p.out }}
      />
      {/* ripple injection */}
      {R(`R_RR_${id}`, "61.9k", n(`SW_${id}`), n(`RR_${id}`))}
      {C(`C_RR_${id}`, "3.3nF", n(`RR_${id}`), p.out)}
      {C(`C_AC_${id}`, "100pF", n(`RR_${id}`), n(`FB_${id}`))}
      {/* feedback: VREF(FB)=1.2 V */}
      {R(`R_FB1_${id}`, "100k", p.out, n(`FB_${id}`), "0603", "ERJ-PA3F1003V")}
      {R(`R_FB2_${id}`, is5 ? "31.6k" : "57.6k", n(`FB_${id}`), GND, "0603")}
      {C(`C_OUT1_${id}`, "22uF", p.out, GND, "1210", "GCM32ER71C226ME19L")}
      {C(`C_OUT2_${id}`, "22uF", p.out, GND, "1210", "GCM32ER71C226ME19L")}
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
/**
 * S32K148 core: decoupling, ADC reference (REF3440-Q1 4.096 V), crystal,
 * SWD debug header, reset, status LEDs. `pins` maps MCU port labels to nets.
 */
export const McuCore = (p: { pins: Record<string, string> }) => {
  const vdd: Record<string, string> = {}
  for (let i = 1; i <= 6; i++) vdd[`VDD${i}`] = V5
  for (let i = 1; i <= 7; i++) vdd[`VSS${i}`] = GND
  return (
    <group name="MCU">
      <S32K148
        name="U_MCU1"
        connections={{
          ...vdd,
          VDDA: V5A, VREFH: VREF, VREFL: GND,
          PTA5: n("MCU_RESET_N"), PTA4: n("SWDIO"), PTC4: n("SWCLK"),
          PTB7: n("EXTAL"), PTB6: n("XTAL"),
          PTE8: n("KL30_MON"), PTB17: n("WDI"), PTE1: n("WDO_N"),
          PTD8: n("I2C_SDA"), PTD9: n("I2C_SCL"), PTA14: n("EE_WC_N"),
          PTE0: n("LED_STAT"), PTA9: n("LED_FAULT"), PTA11: n("PG_5V"),
          ...p.pins,
        }}
      />
      {[1, 2, 3, 4, 5, 6].map((i) => C(`C_VDD${i}`, "100nF", V5, GND, "0402", "GCM155R71C104KA55D"))}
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
export const CanChannel = (p: { idx: number }) => {
  const k = `CAN${p.idx}`
  return (
    <group name={`${k}_PHY`}>
      <TCAN1044AVQ1
        name={`U_${k}`}
        connections={{
          TXD: n(`${k}_TXD`), RXD: n(`${k}_RXD`), VCC: V5, VIO: V5, GND,
          CANH: n(`${k}_HT`), CANL: n(`${k}_LT`), STB: n(`${k}_STB`),
        }}
      />
      {C(`C_${k}_VCC`, "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
      {C(`C_${k}_VCC2`, "4.7uF", V5, GND, "0805", "GCM21BR71C475KA73L")}
      <NAND1G name={`U_${k}_GATE`} connections={{ A: n("WDO_N"), B: n(`${k}_EN`), Y: n(`${k}_STB`), VCC: V5, GND }} />
      {C(`C_${k}_G`, "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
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
export const Eeprom = () => (
  <group name="EEPROM">
    <M24C64
      name="U_EE1"
      connections={{ E0: GND, E1: GND, E2: GND, VSS: GND, VCC: V5, SDA: n("I2C_SDA"), SCL: n("I2C_SCL"), WC_N: n("EE_WC_N") }}
    />
    {C("C_EE1", "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
    {R("R_SDA", "4.7k", n("I2C_SDA"), V5)}
    {R("R_SCL", "4.7k", n("I2C_SCL"), V5)}
    {R("R_WC", "10k", n("EE_WC_N"), V5)}
  </group>
)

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
export const InputChannel = (p: { i: number; adc0: string; adc1: string; mode: string }) => {
  const k = `IN${p.i}`
  const IN = n(k)
  return (
    <group name={`CH_${k}`}>
      <diode name={`D_${k}_TVS`} footprint="smb" manufacturerPartNumber="SMBJ36CAQ-13-F" connections={{ anode: GND, cathode: IN }} />
      {R(`R_${k}_PD`, "10k", IN, GND, "1206", "CRCW120610K0FKEAHP")}
      {/* primary path -> ADC0 */}
      {R(`R_${k}_A1`, "120k", IN, p.adc0, "0603", "ERA-3ARB124V")}
      {R(`R_${k}_A2`, "20k", p.adc0, GND, "0603", "ERA-3ARB203V")}
      {C(`C_${k}_A`, "10nF", p.adc0, GND, "0603", "GCM188R71H103KA37D")}
      <BAT54S name={`D_${k}_A`} connections={{ A1: GND, K2: V5A, MID: p.adc0 }} />
      {/* independent monitor path -> ADC1 */}
      {R(`R_${k}_B1`, "120k", IN, p.adc1, "0603", "ERA-3ARB124V")}
      {R(`R_${k}_B2`, "20k", p.adc1, GND, "0603", "ERA-3ARB203V")}
      {C(`C_${k}_B`, "10nF", p.adc1, GND, "0603", "GCM188R71H103KA37D")}
      <BAT54S name={`D_${k}_B`} connections={{ A1: GND, K2: V5A, MID: p.adc1 }} />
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
/** ADC0_SE0..31 and ADC1_SE0..31 pads on S32K148 LQFP-144 (non-interleaved). */
export const ADC0_PINS = [
  "PTA0", "PTA1", "PTA6", "PTA7", "PTB0", "PTB1", "PTB2", "PTB3", "PTC0", "PTC1", "PTC2", "PTC3", "PTC14", "PTC15", "PTC16", "PTC17",
  "PTB18", "PTB20", "PTB21", "PTB22", "PTB23", "PTB25", "PTB27", "PTB28", "PTB29", "PTC19", "PTC23", "PTC27", "PTC28", "PTC29", "PTC30", "PTC31",
]
export const ADC1_PINS = [
  "PTA2", "PTA3", "PTD2", "PTD3", "PTC6", "PTC7", "PTD4", "PTB12", "PTB13", "PTB14", "PTE2", "PTE6", "PTA15", "PTA16", "PTB15", "PTB16",
  "PTD18", "PTD19", "PTD22", "PTD23", "PTD24", "PTD27", "PTD28", "PTD29", "PTD30", "PTE19", "PTE20", "PTE21", "PTE22", "PTE23", "PTE24", "PTE25",
]
/** Plain GPIOs used to switch each channel's 4-20 mA burden. */
export const MODE_PINS = [
  "PTE16", "PTE15", "PTD1", "PTD0", "PTE11", "PTE10", "PTE13", "PTA25", "PTA26", "PTE14", "PTA27", "PTE12", "PTA28", "PTD17", "PTA29", "PTA30",
  "PTA31", "PTD14", "PTD13", "PTD5", "PTD12", "PTD11", "PTD10", "PTC13", "PTC12", "PTC11", "PTC10", "PTC9", "PTC8", "PTE7", "PTB11", "PTB10",
]

/** Inputs 1..count + their MCU pin connections. */
export const InputBank = (count: number) => {
  const pins: Record<string, string> = {}
  const blocks = []
  for (let i = 1; i <= count; i++) {
    const adc0 = n(`IN${i}_ADC0`)
    const adc1 = n(`IN${i}_ADC1`)
    const mode = n(`IN${i}_MODE`)
    pins[ADC0_PINS[i - 1]] = adc0
    pins[ADC1_PINS[i - 1]] = adc1
    pins[MODE_PINS[i - 1]] = mode
    blocks.push(<InputChannel key={i} i={i} adc0={adc0} adc1={adc1} mode={mode} />)
  }
  return { pins, blocks }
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

export { Header }
