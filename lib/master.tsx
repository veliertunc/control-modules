/**
 * Master controller, S32K3 platform.
 *
 *  - NXP S32K344 (Cortex-M7 lockstep, ASIL-D capable, HSE), 172 HDQFP.
 *  - TI TPS65381A-Q1 safety PMIC: VDD6 buck pre-regulator, VDD5 (CAN), VDD3/5
 *    = 3.3 V (MCU I/O), VDD1 = 1.5 V core (V15) via external FET, VSOUT1
 *    protected 5 V sensor supply, Q&A watchdog, FCCU error-pin monitor,
 *    ENDRV safe-state output, NRES. LM5164-Q1 pre-regulates to 12 V because
 *    VBATP is rated to 40 V (24 V systems see up to 58 V suppressed load dump).
 *  - 3x CAN FD (FlexCAN0/1/2). STB = NAND(ENDRV, CANx_EN): the PMIC can force
 *    every transceiver bus-silent independently of the MCU.
 *  - RS-232 with RTS/CTS (LPUART2).
 *  - 8 universal inputs read by two independent external ADCs (ADS7038-Q1)
 *    with independent 4.096 V references: primary path and monitor path share
 *    no converter, reference or SPI bus (DFA). A third ADC monitors KL30,
 *    KL15, PMIC DIAG_OUT, all rails and board temperature.
 *
 * Every S32K344 pin function below is taken from NXP's hal_nxp pinctrl data
 * for the 172 HDQFP package (see lib/generated/s32k344-hdqfp172.ts).
 */
import { PowerInput, Buck, CanChannel, Eeprom, InputBank, InputSheets, Header, R, C, GND, V5 } from "./blocks"
import { S32K344, TPS65381AQ1, ADS7038Q1, REF3440Q1, TRS3232EQ1, Crystal, RevFet } from "./parts"
import { S32K344_HDQFP172_PINS } from "./generated/s32k344-hdqfp172"
import { FP } from "./footprints"

const n = (s: string) => `net.${s}`
const V3 = n("V3V3")
const V15 = n("V15")
const VSBC = n("VSBC")

/** S32K344 port -> net (all functions checked against hal_nxp pinctrl). */
const MCU_PINS: Record<string, string> = {
  PTA7: n("CAN0_TXD"), PTA6: n("CAN0_RXD"), PTD12: n("CAN0_EN"), // FlexCAN0
  PTA11: n("CAN1_TXD"), PTA12: n("CAN1_RXD"), PTD11: n("CAN1_EN"), // FlexCAN1
  PTE24: n("CAN2_TXD"), PTE25: n("CAN2_RXD"), PTD10: n("CAN2_EN"), // FlexCAN2
  PTD7: n("UART_TX"), PTD6: n("UART_RX"), PTE3: n("UART_RTS"), PTE9: n("UART_CTS"), // LPUART2
  PTA18: n("SBC_SDI"), PTA19: n("SBC_SCLK"), PTA20: n("SBC_SDO"), PTA21: n("SBC_NCS"), // LPSPI1 -> PMIC
  PTA8: n("ADCA_SDI"), PTE15: n("ADCA_SCLK"), PTE16: n("ADCA_SDO"), PTA9: n("ADCA_CS_N"), // LPSPI2 -> primary ADC
  PTD0: n("ADCB_SDI"), PTD1: n("ADCB_SCLK"), PTE10: n("ADCB_SDO"), PTB17: n("ADCB_CS_N"), // LPSPI3 -> monitor ADC
  PTB9: n("ADCC_SDI"), PTB10: n("ADCC_SCLK"), PTB11: n("ADCC_SDO"), PTB8: n("ADCC_CS_N"), // LPSPI4 -> housekeeping ADC
  PTD8: n("I2C_SDA"), PTD9: n("I2C_SCL"), PTA14: n("EE_WC_N"), // LPI2C1 -> EEPROM
  PTA4: n("SWDIO"), PTC4: n("SWCLK"), PTA10: n("SWO"), PTA5: n("MCU_RESET_N"), // debug, RESET_B
  PTA2: n("FCCU_EOUT0"), PTD14: n("ENDRV"), // FCCU_ERR0 -> PMIC ERROR/WDI, ENDRV read-back
  PTD5: n("LED_STAT"), PTD13: n("LED_FAULT"),
  PTB18: n("IN1_MODE"), PTB19: n("IN2_MODE"), PTB20: n("IN3_MODE"), PTB21: n("IN4_MODE"),
  PTB22: n("IN5_MODE"), PTB23: n("IN6_MODE"), PTB24: n("IN7_MODE"), PTB25: n("IN8_MODE"),
}

const McuK344 = () => {
  const power: Record<string, string> = {}
  let nA = 0, nB = 0, n15 = 0, n11 = 0
  for (const l of Object.values(S32K344_HDQFP172_PINS) as string[]) {
    if (l.startsWith("VDD_HV_A")) { power[l] = V3; nA++ }
    else if (l.startsWith("VDD_HV_B")) { power[l] = V3; nB++ }
    else if (l.startsWith("VSS") || l === "EP") power[l] = GND
    else if (l.startsWith("V15")) { power[l] = V15; n15++ }
    else if (l.startsWith("V11")) { power[l] = n("V11"); n11++ }
  }
  const cap = (name: string, v: string, a: string, fp = "0402", mpn = "GCM155R71C104KA55D") => C(name, v, a, GND, fp, mpn)
  return (
    <group name="MCU">
      <S32K344
        name="U_MCU1"
        connections={{ ...power, V25: n("V25"), VREFH: n("VREFH"), VREFL: GND, EXTAL: n("EXTAL"), XTAL: n("XTAL"), ...MCU_PINS }}
      />
      {Array.from({ length: nA + nB }, (_, i) => cap(`C_VHV${i + 1}`, "100nF", V3))}
      {cap("C_VHV_B1", "4.7uF", V3, "0805", "GCM21BR71A475KA73L")}
      {cap("C_VHV_B2", "4.7uF", V3, "0805", "GCM21BR71A475KA73L")}
      {Array.from({ length: n15 }, (_, i) => cap(`C_V15_${i + 1}`, "100nF", V15))}
      {cap("C_V15_B", "4.7uF", V15, "0805", "GCM21BR71A475KA73L")}
      {/* V11 / V25 are generated inside the S32K344 and only need decoupling */}
      {Array.from({ length: n11 }, (_, i) => cap(`C_V11_${i + 1}`, "100nF", n("V11")))}
      {cap("C_V11_B", "2.2uF", n("V11"), "0603", "GCM188R70J225KE22D")}
      {cap("C_V25_1", "100nF", n("V25"))}
      {cap("C_V25_B", "1uF", n("V25"), "0603", "GCM188R71C105KA64D")}
      {/* internal SAR ADCs unused (inputs use external ADCs): VREFH filtered from 3.3 V */}
      <inductor name="FB_VREFH" inductance="1uH" footprint="0603" manufacturerPartNumber="BLM18KG601SN1D" connections={{ pin1: V3, pin2: n("VREFH") }} />
      {cap("C_VREFH", "100nF", n("VREFH"))}
      {/* reset (driven by PMIC NRES, open drain) */}
      {R("R_RST", "10k", n("MCU_RESET_N"), V3)}
      {cap("C_RST", "100nF", n("MCU_RESET_N"))}
      {/* 16 MHz FXOSC */}
      <Crystal name="Y1" freq="16MHz" mpn="NX3225GA-16.000M-STD-CRG-2" connections={{ X1: n("EXTAL"), X2: n("XTAL"), GND1: GND, GND2: GND }} />
      {C("C_XT1", "12pF", n("EXTAL"), GND, "0402", "GCM1555C1H120JA16D")}
      {C("C_XT2", "12pF", n("XTAL"), GND, "0402", "GCM1555C1H120JA16D")}
      <chip
        name="J_SWD1"
        manufacturerPartNumber="FTSH-105-01-L-DV-K"
        footprint="pinrow10_rows2_p1.27mm_id0.6mm_od1.0mm"
        pinLabels={{ pin1: "VTREF", pin2: "SWDIO", pin3: "GND1", pin4: "SWCLK", pin5: "GND2", pin6: "SWO", pin7: "KEY", pin8: "NC", pin9: "GNDD", pin10: "NRESET" }}
        connections={{ VTREF: V3, SWDIO: n("SWDIO"), GND1: GND, SWCLK: n("SWCLK"), GND2: GND, SWO: n("SWO"), GNDD: GND, NRESET: n("MCU_RESET_N") }}
      />
      {R("R_SWCLK", "10k", n("SWCLK"), GND)}
      <led name="LED1" color="green" footprint="0603" manufacturerPartNumber="LG Q396-PS-25" connections={{ anode: n("LED1_A"), cathode: GND }} />
      {R("R_LED1", "470", n("LED_STAT"), n("LED1_A"))}
      <led name="LED2" color="red" footprint="0603" manufacturerPartNumber="LS Q976-NR-1" connections={{ anode: n("LED2_A"), cathode: GND }} />
      {R("R_LED2", "470", n("LED_FAULT"), n("LED2_A"))}
    </group>
  )
}

/** TPS65381A-Q1 safety PMIC with its external parts (values from SLVSDJ1A sec. 6). */
const SafetyPmic = () => (
  <group name="PMIC">
    <TPS65381AQ1
      name="U_PMIC1"
      connections={{
        VBAT_SAFING: VSBC, VBATP: VSBC, VCP: n("PMIC_VCP"), CP1: n("PMIC_CP1"), CP2: n("PMIC_CP2"),
        NRES: n("MCU_RESET_N"), DIAG_OUT: n("PMIC_DIAG"), NCS: n("SBC_NCS"), SDI: n("SBC_SDI"), SDO: n("SBC_SDO"), SCLK: n("SBC_SCLK"),
        RSTEXT: n("PMIC_RSTEXT"), ERROR_WDI: n("FCCU_EOUT0"), CANWU: GND,
        VSFB1: n("SENS_5V"), VSIN: VSBC, VSOUT1: n("SENS_5V"), VTRACK1: V5,
        VDD5: V5, VDD3_5: V3, VDDIO: V3, VDD1_SENSE: n("VDD1_SENSE"), VDD1_G: n("VDD1_G"),
        VDD6: n("VDD6"), SDN6: n("PMIC_SW"), IGN: n("PMIC_IGN"), ENDRV: n("ENDRV"),
        PGND_A: GND, PGND_B: GND, GND_A: GND, GND_B: GND, EP: GND,
        // SEL_VDD3_5 left open -> VDD3/5 regulates 3.3 V
      }}
    />
    {C("C_VSBC1", "10uF", VSBC, GND, "1210", "GCM32EC71H106KA03L")}
    {C("C_VSBC2", "100nF", VSBC, GND, "0603", "GCM188R71H104KA57D")}
    {C("C_CP", "10nF", n("PMIC_CP1"), n("PMIC_CP2"), "0603", "GCM188R71H103KA37D")}
    {C("C_VCP", "100nF", n("PMIC_VCP"), VSBC, "0603", "GCM188R71H104KA57D")}
    {/* VDD6 hysteretic buck: 33 uH, 22 uF + 100 mOhm ESR (Eq. 21), Schottky catch diode */}
    <inductor name="L_VDD6" inductance="33uH" footprint={FP.ind7x7()} manufacturerPartNumber="CLF7045NIT-330M-D" connections={{ pin1: n("PMIC_SW"), pin2: n("VDD6") }} />
    <diode name="D_VDD6" footprint="smc" manufacturerPartNumber="SS3H10HE3_A/I" connections={{ anode: GND, cathode: n("PMIC_SW") }} />
    {C("C_VDD6", "22uF", n("VDD6_ESR"), GND, "1210", "GCM32ER71C226ME19L")}
    {R("R_VDD6_ESR", "0.1", n("VDD6"), n("VDD6_ESR"), "0805")}
    {C("C_VDD6_HF1", "100nF", n("VDD6"), GND, "0402", "GCM155R71C104KA55D")}
    {C("C_VDD6_HF2", "10nF", n("VDD6"), GND, "0402", "GCM155R71C103KA37D")}
    {/* VDD5 (CAN) and VDD3/5 (MCU I/O) */}
    {C("C_VDD5_1", "4.7uF", V5, GND, "0805", "GCM21BR71C475KA73L")}
    {C("C_VDD5_2", "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
    {C("C_VDD3_1", "4.7uF", V3, GND, "0805", "GCM21BR71C475KA73L")}
    {C("C_VDD3_2", "100nF", V3, GND, "0402", "GCM155R71C104KA55D")}
    {/* VDD1 = 1.5 V core: 0.8 V * (1 + 71.5/80.6) = 1.51 V. LFPAK FET for ~0.7 W dissipation. */}
    <RevFet name="Q_VDD1" connections={{ D: n("VDD6"), G: n("VDD1_G"), S1: V15, S2: V15, S3: V15 }} />
    {R("R_VDD1A", "71.5", V15, n("VDD1_SENSE"), "0603", "ERA-3ARB71R5V")}
    {R("R_VDD1B", "80.6", n("VDD1_SENSE"), GND, "0603", "ERA-3ARB80R6V")}
    {C("C_VDD1", "22uF", V15, GND, "1210", "GCM32ER71C226ME19L")}
    {/* VSOUT1: 5 V sensor supply tracking VDD5 (unity gain), short-to-battery proof */}
    {C("C_VSIN", "100nF", VSBC, GND, "0603", "GCM188R71H104KA57D")}
    {C("C_SENS1", "1uF", n("SENS_5V"), GND, "0805", "GCM21BR71H105KA03L")}
    {/* IGN wake from KL15 (series R + filter) */}
    {R("R_IGN", "10k", n("KL15"), n("PMIC_IGN"))}
    {C("C_IGN", "10nF", n("PMIC_IGN"), GND, "0603", "GCM188R71H103KA37D")}
    {R("R_RSTEXT", "22k", n("PMIC_RSTEXT"), GND)}
    {R("R_ENDRV", "100k", n("ENDRV"), GND)}
  </group>
)

/** Primary / monitor / housekeeping ADCs (ADS7038-Q1) and two independent references. */
const AdcBlock = () => {
  const adc = (id: string, vref: string, ain: string[]) => (
    <group name={`ADC_${id}`}>
      <ADS7038Q1
        name={`U_ADC${id}`}
        connections={{
          AVDD: vref, DVDD: V3, DECAP: n(`ADC${id}_DECAP`), GND, EP: GND,
          CS_N: n(`ADC${id}_CS_N`), SDO: n(`ADC${id}_SDO`), SCLK: n(`ADC${id}_SCLK`), SDI: n(`ADC${id}_SDI`),
          ...Object.fromEntries(ain.map((net, i) => [`AIN${i}`, net])),
        }}
      />
      {C(`C_ADC${id}_AV`, "1uF", vref, GND, "0603", "GCM188R71C105KA64D")}
      {C(`C_ADC${id}_DV`, "100nF", V3, GND, "0402", "GCM155R71C104KA55D")}
      {C(`C_ADC${id}_DC`, "1uF", n(`ADC${id}_DECAP`), GND, "0603", "GCM188R71C105KA64D")}
    </group>
  )
  const ref = (id: string) => (
    <group name={`REF_${id}`}>
      <REF3440Q1 name={`U_REF${id}`} connections={{ IN: V5, ENABLE: V5, GND_S: GND, GND_F: GND, OUT_F: n(`VREF_${id}`), OUT_S: n(`VREF_${id}`) }} />
      {C(`C_REF${id}_IN`, "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
      {C(`C_REF${id}_OUT`, "1uF", n(`VREF_${id}`), GND, "0603", "GCM188R71C105KA64D")}
    </group>
  )
  const inputs = (path: number) => Array.from({ length: 8 }, (_, i) => n(`IN${i + 1}_ADC${path}`))
  return (
    <group name="ADCS">
      {ref("A")}
      {ref("B")}
      {adc("A", n("VREF_A"), inputs(0))}
      {adc("B", n("VREF_B"), inputs(1))}
      {adc("C", n("VREF_A"), [n("KL30_MON"), n("KL15_MON"), n("PMIC_DIAG"), n("SENS_MON"), n("V5_MON"), n("V3V3_MON"), V15, n("NTC")])}
      {/* housekeeping scaling */}
      {R("R_KL15A", "100k", n("KL15"), n("KL15_MON"))}
      {R("R_KL15B", "10k", n("KL15_MON"), GND)}
      {C("C_KL15", "10nF", n("KL15_MON"), GND)}
      {R("R_SENSA", "10k", n("SENS_5V"), n("SENS_MON"))}
      {R("R_SENSB", "10k", n("SENS_MON"), GND)}
      {R("R_V5A", "10k", V5, n("V5_MON"))}
      {R("R_V5B", "10k", n("V5_MON"), GND)}
      {R("R_V3A", "10k", V3, n("V3V3_MON"))}
      {R("R_V3B", "10k", n("V3V3_MON"), GND)}
      <resistor name="RT_BOARD" resistance="10k" footprint="0603" manufacturerPartNumber="NCU18XH103F6SRB" connections={{ pin1: n("NTC"), pin2: GND }} />
      {R("R_NTC", "10k", n("VREF_A"), n("NTC"), "0603", "ERA-3ARB103V")}
    </group>
  )
}

const Rs232 = () => (
  <group name="RS232">
    <TRS3232EQ1
      name="U_RS1"
      connections={{
        C1P: n("RS_C1P"), C1N: n("RS_C1N"), C2P: n("RS_C2P"), C2N: n("RS_C2N"),
        VPOS: n("RS_VP"), VNEG: n("RS_VN"), VCC: V3, GND,
        DIN1: n("UART_TX"), DOUT1: n("RS232_TXD"), RIN1: n("RS232_RXD"), ROUT1: n("UART_RX"),
        DIN2: n("UART_RTS"), DOUT2: n("RS232_RTS"), RIN2: n("RS232_CTS"), ROUT2: n("UART_CTS"),
      }}
    />
    {C("C_RS1", "100nF", n("RS_C1P"), n("RS_C1N"), "0603", "GCM188R71H104KA57D")}
    {C("C_RS2", "100nF", n("RS_C2P"), n("RS_C2N"), "0603", "GCM188R71H104KA57D")}
    {C("C_RS3", "100nF", n("RS_VP"), GND, "0603", "GCM188R71H104KA57D")}
    {C("C_RS4", "100nF", n("RS_VN"), GND, "0603", "GCM188R71H104KA57D")}
    {C("C_RS5", "100nF", V3, GND, "0603", "GCM188R71H104KA57D")}
  </group>
)

export const MasterModule = () => {
  // 8 universal inputs: divider 120k/16.2k (28.6 V -> 3.40 V), clamped to 3.3 V,
  // read by the external ADCs (no MCU ADC pins; MODE pins are in MCU_PINS).
  const bank = InputBank(8, undefined, { r2: ["16.2k", "ERA-3ARB1622V"], clamp: V3 })
  const can = { gate: n("ENDRV"), vio: V3, vcc: V5 }
  return (
    <board layers={4} pcbPack pcbPackGap="1.5mm">
      <schematicsheet name="Power">
        <PowerInput />
        <Buck id="12V" vout="12V" out={VSBC} pg={n("PG_12V")} />
      </schematicsheet>

      <schematicsheet name="Safety PMIC">
        <SafetyPmic />
      </schematicsheet>

      <schematicsheet name="MCU" sheetSize="ANSI_B">
        <McuK344 />
        <Eeprom vcc={V3} />
      </schematicsheet>

      <schematicsheet name="ADCs">
        <AdcBlock />
      </schematicsheet>

      <schematicsheet name="CAN" sheetSize="ANSI_B">
        <CanChannel idx={0} {...can} />
        <CanChannel idx={1} {...can} />
        <CanChannel idx={2} {...can} />
      </schematicsheet>

      <schematicsheet name="RS-232 & Connector">
        <Rs232 />
        <Header
          name="J1"
          mpn="Molex MX150 24-pos sealed PCB header (0194xx-series) — select MPN"
          labels={[
            "KL30_A", "KL30_B", "KL31_A", "KL31_B", "KL15",
            "CAN0_H", "CAN0_L", "CAN0_TERM", "CAN1_H", "CAN1_L", "CAN1_TERM", "CAN2_H", "CAN2_L", "CAN2_TERM",
            "RS232_TXD", "RS232_RXD", "RS232_RTS", "RS232_CTS", "RS232_GND", "SHIELD", "SENS_5V", "SENS_GND", "NC1", "NC2",
          ]}
          connections={{
            KL30_A: n("KL30"), KL30_B: n("KL30"), KL31_A: GND, KL31_B: GND, KL15: n("KL15"),
            CAN0_H: n("CAN0_H"), CAN0_L: n("CAN0_L"), CAN0_TERM: n("CAN0_TERM"),
            CAN1_H: n("CAN1_H"), CAN1_L: n("CAN1_L"), CAN1_TERM: n("CAN1_TERM"),
            CAN2_H: n("CAN2_H"), CAN2_L: n("CAN2_L"), CAN2_TERM: n("CAN2_TERM"),
            RS232_TXD: n("RS232_TXD"), RS232_RXD: n("RS232_RXD"), RS232_RTS: n("RS232_RTS"), RS232_CTS: n("RS232_CTS"),
            RS232_GND: GND, SHIELD: n("CHASSIS"), SENS_5V: n("SENS_5V"), SENS_GND: GND,
          }}
        />
        {/* chassis/shield bleed: 1M || 4.7nF 250 V to GND */}
        {R("R_CHS1", "1M", n("CHASSIS"), GND, "1206")}
        {C("C_CHS1", "4.7nF", n("CHASSIS"), GND, "1206", "GCM31BR72E472KW03L")}
      </schematicsheet>

      {InputSheets(8, bank.blocks)}
    </board>
  )
}
