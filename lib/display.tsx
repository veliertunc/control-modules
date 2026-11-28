/**
 * CAN display modules: 4.3" / 5" / 7" TFT, with or without capacitive touch.
 *
 * S32K148 (safety, CAN, EEPROM, watchdog) hosts a Bridgetek BT817AQ EVE4
 * graphics controller over SPI. Each panel size has its own video interface,
 * backlight and board outline:
 *   4.3" 480x272  : 24-bit parallel RGB, 40-pin 0.5 mm FPC, 1 LED string
 *   5"   800x480  : LVDS (SN65LVDS93A-Q1), 30-pin 0.5 mm FPC, 2 LED strings
 *   7"   1024x600 : LVDS (SN65LVDS93A-Q1), 30-pin 0.5 mm FPC, 4 LED strings
 * Board outline = panel module outline with 4x M3 mounting holes, so the PCB
 * bolts to the panel frame. Touch variants add a 6-pin CTP FPC (I2C).
 *
 * Safety concept for the HMI: the S32K148 reads back the BT817 frame CRC /
 * REG_FRAMES counter and monitors backlight FAULT; on any fault it reports a
 * DTC over CAN and blanks the display (DISP low + backlight off) so a frozen
 * or corrupted image is never shown (ISO 15008 / ISO 26262 "no misleading
 * information" — the safety relevant telltales must stay on the cluster).
 */
import { PowerInput, Buck, Supervisor, McuCore, CanChannel, Eeprom, Header, R, C, GND, V5, K148_FIXED } from "./blocks"
import { BT817, TPS61194Q1, Crystal, FPC, SN65LVDS93A } from "./parts"
import { FP } from "./footprints"
import { Fragment } from "react"

const n = (s: string) => `net.${s}`
const V33 = n("V3V3")

export type PanelSize = "4.3" | "5" | "7"

type Panel = {
  res: string
  iface: "RGB" | "LVDS"
  strings: 1 | 2 | 4
  riset: string // TPS61194 ISET -> LED current per string, set for the chosen panel
  w: number
  h: number
  panelMpn: string
}
const PANELS: Record<PanelSize, Panel> = {
  "4.3": { res: "480x272", iface: "RGB", strings: 1, riset: "24k", w: 106, h: 68, panelMpn: "Automotive 4.3in 480x272 RGB TFT, 40-pin FPC, 1 LED string" },
  "5": { res: "800x480", iface: "LVDS", strings: 2, riset: "16k", w: 121, h: 77, panelMpn: "Automotive 5in 800x480 LVDS TFT, 30-pin FPC, 2 LED strings" },
  "7": { res: "1024x600", iface: "LVDS", strings: 4, riset: "12k", w: 165, h: 100, panelMpn: "Automotive 7in 1024x600 LVDS TFT, 30-pin FPC, 4 LED strings" },
}

const RGB = (c: string) => Array.from({ length: 8 }, (_, i) => `${c}${i}`)

/**
 * SN65LVDS93A input map for 24-bit VESA (JEIDA swaps the MSB/LSB pairs).
 * Y0 = R2..R7,G2  Y1 = G3..G7,B2,B3  Y2 = B4..B7,HS,VS,DE  Y3 = R0,R1,G0,G1,B0,B1,res.
 * The D-input order inside each pair follows the SN65LVDS93A/SN75LVDS83B
 * data sheet (Y0 = D0-D4,D6,D7; Y1 = D8,D9,D12-D15,D18; Y2 = D19-D22,D24-D26;
 * Y3 = D27,D5,D10,D11,D16,D17,D23). Check against the chosen panel's format.
 */
const LVDS_MAP: Record<string, string> = {
  D0: "R2", D1: "R3", D2: "R4", D3: "R5", D4: "R6", D6: "R7", D7: "G2",
  D8: "G3", D9: "G4", D12: "G5", D13: "G6", D14: "G7", D15: "B2", D18: "B3",
  D19: "B4", D20: "B5", D21: "B6", D22: "B7", D24: "HSYNC", D25: "VSYNC", D26: "DE",
  D27: "R0", D5: "R1", D10: "G0", D11: "G1", D16: "B0", D17: "B1",
}

/** 40-pin parallel RGB panel connector (industry-common 4.3" pinout). */
const RgbPanel = () => {
  const labels: Record<string, string> = {
    pin1: "LEDK", pin2: "LEDA", pin3: "GND1", pin4: "VDD",
    pin29: "GND2", pin30: "DCLK", pin31: "DISP", pin32: "HSYNC", pin33: "VSYNC", pin34: "DE",
    pin35: "NC", pin36: "GND3", pin37: "XR", pin38: "YD", pin39: "XL", pin40: "YU",
  }
  const conn: Record<string, string> = {
    LEDK: n("BL_K1"), LEDA: n("BL_A"), GND1: GND, VDD: V33, GND2: GND, DCLK: n("LCD_PCLK_R"),
    DISP: n("LCD_DISP"), HSYNC: n("LCD_HSYNC"), VSYNC: n("LCD_VSYNC"), DE: n("LCD_DE"), GND3: GND, MNT1: GND, MNT2: GND,
  }
  ;["R", "G", "B"].forEach((c, ci) =>
    RGB(c).forEach((sig, i) => {
      labels[`pin${5 + ci * 8 + i}`] = sig
      conn[sig] = n(`LCD_${sig}`)
    }),
  )
  return <FPC name="J_LCD1" pins={40} mpn="Hirose FH12-40S-0.5SH(55) (or automotive-rated 0.5 mm FPC)" labels={labels} connections={conn} />
}

/** RGB -> LVDS serializer + 30-pin single-channel LVDS panel connector. */
const LvdsPanel = (p: { strings: number }) => {
  const tx: Record<string, string> = {}
  for (const [d, sig] of Object.entries(LVDS_MAP)) tx[d] = n(`LCD_${sig}`)
  const labels = [
    "VDD_A", "VDD_B", "GND_A", "GND_B", "RX0N", "RX0P", "GND_C", "RX1N", "RX1P", "GND_D",
    "RX2N", "RX2P", "GND_E", "CLKN", "CLKP", "GND_F", "RX3N", "RX3P", "GND_G", "SEL68",
    "STBY_N", "L_R", "U_D", "GND_H", "LED_A1", "LED_A2", "LED_K1", "LED_K2", "LED_K3", "LED_K4",
  ]
  const fpcLabels: Record<string, string> = {}
  labels.forEach((l, i) => (fpcLabels[`pin${i + 1}`] = l))
  const conn: Record<string, string> = {
    VDD_A: V33, VDD_B: V33, GND_A: GND, GND_B: GND, GND_C: GND, GND_D: GND, GND_E: GND, GND_F: GND, GND_G: GND, GND_H: GND,
    RX0N: n("LVDS_Y0M"), RX0P: n("LVDS_Y0P"), RX1N: n("LVDS_Y1M"), RX1P: n("LVDS_Y1P"), RX2N: n("LVDS_Y2M"), RX2P: n("LVDS_Y2P"),
    CLKN: n("LVDS_CLKM"), CLKP: n("LVDS_CLKP"), RX3N: n("LVDS_Y3M"), RX3P: n("LVDS_Y3P"),
    SEL68: V33, STBY_N: n("LCD_DISP"), L_R: n("LCD_LR"), U_D: n("LCD_UD"), LED_A1: n("BL_A"), LED_A2: n("BL_A"),
    MNT1: GND, MNT2: GND,
  }
  for (let s = 1; s <= p.strings; s++) conn[`LED_K${s}`] = n(`BL_K${s}`)
  return (
    <group name="LVDS">
      <SN65LVDS93A
        name="U_LVDS1"
        connections={{
          ...tx, D23: GND,
          VCC: V33, IOVCC_A: V33, IOVCC_B: V33, LVDSVCC: V33, PLLVCC: n("V33_PLL"),
          GND_A: GND, GND_B: GND, GND_C: GND, GND_D: GND, GND_E: GND, GND_F: GND, GND_G: GND, GND_H: GND, GND_I: GND, GND_J: GND,
          CLKIN: n("LCD_PCLK_R"), CLKSEL: V33, SHTDN_N: n("LCD_DISP"),
          Y0P: n("LVDS_Y0P"), Y0M: n("LVDS_Y0M"), Y1P: n("LVDS_Y1P"), Y1M: n("LVDS_Y1M"),
          Y2P: n("LVDS_Y2P"), Y2M: n("LVDS_Y2M"), Y3P: n("LVDS_Y3P"), Y3M: n("LVDS_Y3M"),
          CLKOUTP: n("LVDS_CLKP"), CLKOUTM: n("LVDS_CLKM"),
        }}
      />
      {["VCC", "IOA", "IOB", "LVDS"].map((s) => C(`C_LVDS_${s}`, "100nF", V33, GND, "0402", "GCM155R71C104KA55D"))}
      {C("C_LVDS_BULK", "10uF", V33, GND, "0805", "GCM21BR71A106KE22L")}
      <inductor name="FB_PLL" inductance="1uH" footprint="0603" manufacturerPartNumber="BLM18KG601SN1D" connections={{ pin1: V33, pin2: n("V33_PLL") }} />
      {C("C_PLL1", "100nF", n("V33_PLL"), GND, "0402", "GCM155R71C104KA55D")}
      {C("C_PLL2", "10nF", n("V33_PLL"), GND, "0402", "GCM155R71C103KA37D")}
      {/* scan direction straps: normal orientation (change per mounting) */}
      {R("R_LR", "10k", n("LCD_LR"), V33, "0402")}
      {R("R_UD", "10k", n("LCD_UD"), GND, "0402")}
      <FPC name="J_LCD1" pins={30} mpn="Hirose FH52-30S-0.5SH (or automotive-rated 0.5 mm FPC) — pinout per chosen panel" labels={fpcLabels} connections={conn} />
    </group>
  )
}

export const DisplayModule = ({ size, touch }: { size: PanelSize; touch: boolean }) => {
  const P = PANELS[size]
  const btRgb: Record<string, string> = {}
  ;["R", "G", "B"].forEach((c) => RGB(c).forEach((sig) => (btRgb[sig] = n(`LCD_${sig}`))))
  // backlight: one TPS61194 channel per LED string, unused channels to GND (disabled)
  const blOut: Record<string, string> = {}
  for (let s = 1; s <= 4; s++) blOut[`OUT${s}`] = s <= P.strings ? n(`BL_K${s}`) : GND
  const hx = P.w / 2 - 4
  const hy = P.h / 2 - 4

  return (
    <board width={`${P.w}mm`} height={`${P.h}mm`} layers={4} pcbPack pcbPackGap="1.5mm">
      {/* M3 mounting holes on the panel frame pattern (adjust to the chosen panel drawing) */}
      {[[-hx, -hy], [hx, -hy], [-hx, hy], [hx, hy]].map(([x, y], i) => (
        <Fragment key={i}>
          <hole name={`MH${i + 1}`} diameter="3.2mm" pcbX={x} pcbY={y} />
        </Fragment>
      ))}

      <schematicsheet name="Power">
        <PowerInput />
        <Buck id="5V" vout="5V" out={V5} pg={n("PG_5V")} />
        <Supervisor />
      </schematicsheet>

      <schematicsheet name="Power 3V3 & Backlight Supply" sheetSize="ANSI_B">
        <Buck id="3V3" vout="3V3" out={V33} pg={n("PG_3V3")} />
        <Buck id="5VBL" vout="5V" out={n("V5_BL")} pg={n("PG_5VBL")} />
      </schematicsheet>

      <schematicsheet name="MCU" sheetSize="ANSI_B">
        <McuCore
          kind="S32K148"
          fixed={K148_FIXED}
          pins={{
            PTE5: n("CAN0_TXD"), PTE4: n("CAN0_RXD"), PTA17: n("CAN0_EN"),
            // LPSPI0 -> BT817
            PTD15: n("EVE_SCK"), PTD16: n("EVE_MISO"), PTB4: n("EVE_MOSI"), PTB5: n("EVE_CS_N"),
            PTA8: n("EVE_INT_N"), PTC13: n("EVE_PD_N"),
            PTC11: n("BL_EN"), PTC12: n("BL_FAULT"), PTC10: n("PG_3V3"), PTC9: n("PG_5VBL"),
            PTD6: n("ADDR0"), PTD7: n("ADDR1"),
          }}
        />
        <Eeprom />
        {/* address pins for multi-display systems */}
        {[0, 1].map((a) => (
          <group key={a} name={`ADDR${a}_IF`}>
            {R(`R_ADDR${a}_PU`, "10k", n(`ADDR${a}_PIN`), V5)}
            {R(`R_ADDR${a}_S`, "10k", n(`ADDR${a}_PIN`), n(`ADDR${a}`))}
          </group>
        ))}
      </schematicsheet>

      <schematicsheet name="CAN & Connector">
        <CanChannel idx={0} />
        <Header
          name="J1"
          mpn="Molex MX150 8-pos sealed PCB header (0194xx-series) — select MPN"
          labels={["KL30", "KL31", "CANH", "CANL", "CAN_TERM", "ADDR0", "ADDR1", "NC"]}
          connections={{
            KL30: n("KL30"), KL31: GND, CANH: n("CAN0_H"), CANL: n("CAN0_L"), CAN_TERM: n("CAN0_TERM"),
            ADDR0: n("ADDR0_PIN"), ADDR1: n("ADDR1_PIN"),
          }}
        />
      </schematicsheet>

      <schematicsheet name="Graphics" sheetSize="ANSI_B">
        {/* S32K148 runs at 5 V, BT817 I/O at 3.3 V: dividers 5->3.3 V, buffers 3.3->5 V */}
        <group name="SPI_LEVEL">
          {["SCK", "MOSI", "CS_N", "PD_N"].map((s) => (
            <group key={s} name={`LS_${s}`}>
              {R(`R_LS_${s}_1`, "1k", n(`EVE_${s}`), n(`EVE3_${s}`), "0402")}
              {R(`R_LS_${s}_2`, "2k", n(`EVE3_${s}`), GND, "0402")}
            </group>
          ))}
          {["MISO", "INT_N"].map((s, i) => (
            <chip
              key={s}
              name={`U_LS${i + 1}`}
              manufacturerPartNumber="SN74LV1T34QDBVRQ1"
              footprint="sot23_5"
              pinLabels={{ pin1: "NC", pin2: "A", pin3: "GND", pin4: "Y", pin5: "VCC" }}
              connections={{ A: n(`EVE3_${s}`), Y: n(`EVE_${s}`), VCC: V5, GND }}
            />
          ))}
          {C("C_LS1", "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
          {C("C_LS2", "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
          {R("R_EVEINT", "4.7k", n("EVE3_INT_N"), V33, "0402")}
        </group>
        <group name="EVE">
          <BT817
            name="U_EVE1"
            connections={{
              ...btRgb,
              VCC: V33, VCCA: V33, VCCIO1: V33, VCCIO2: V33, VCCIO3: V33,
              VOUT1V2: n("V1V2"), VCC1V2_A: n("V1V2"), VCC1V2_B: n("V1V2"),
              GND_A: GND, GND_B: GND, GND_C: GND, EP: GND,
              SCK: n("EVE3_SCK"), MOSI: n("EVE3_MOSI"), MISO: n("EVE3_MISO"), CS_N: n("EVE3_CS_N"),
              INT_N: n("EVE3_INT_N"), PD_N: n("EVE3_PD_N"),
              X1: n("EVE_X1"), X2: n("EVE_X2"), SPIM_MISO: GND,
              BACKLIGHT: n("BL_PWM"), DE: n("LCD_DE"), VSYNC: n("LCD_VSYNC"), HSYNC: n("LCD_HSYNC"),
              DISP: n("LCD_DISP"), PCLK: n("LCD_PCLK"),
              ...(touch ? { CTP_RST_N: n("CTP_RST_N"), CTP_INT_N: n("CTP_INT_N"), CTP_SCL: n("CTP_SCL"), CTP_SDA: n("CTP_SDA") } : {}),
            }}
          />
          {["VCC", "VCCA", "VCCIO1", "VCCIO2", "VCCIO3"].map((s) => C(`C_EVE_${s}`, "100nF", V33, GND, "0402", "GCM155R71C104KA55D"))}
          {C("C_EVE_BULK", "10uF", V33, GND, "0805", "GCM21BR71A106KE22L")}
          {C("C_EVE_12A", "1uF", n("V1V2"), GND, "0603", "GCM188R71C105KA64D")}
          {C("C_EVE_12B", "100nF", n("V1V2"), GND, "0402", "GCM155R71C104KA55D")}
          {C("C_EVE_12C", "100nF", n("V1V2"), GND, "0402", "GCM155R71C104KA55D")}
          <Crystal name="Y2" freq="12MHz" mpn="NX3225GA-12.000M-STD-CRG-2" connections={{ X1: n("EVE_X1"), X2: n("EVE_X2"), GND1: GND, GND2: GND }} />
          {C("C_EVE_X1", "18pF", n("EVE_X1"), GND, "0402", "GCM1555C1H180JA16D")}
          {C("C_EVE_X2", "18pF", n("EVE_X2"), GND, "0402", "GCM1555C1H180JA16D")}
          {R("R_PCLK", "33", n("LCD_PCLK"), n("LCD_PCLK_R"), "0402")}
          {R("R_DISP_PD", "100k", n("LCD_DISP"), GND, "0402")}
          {R("R_PD_PD", "100k", n("EVE3_PD_N"), GND, "0402")}
        </group>
      </schematicsheet>

      <schematicsheet name={P.iface === "LVDS" ? "LVDS & Panel" : "Panel"}>
        {P.iface === "RGB" ? <RgbPanel /> : <LvdsPanel strings={P.strings} />}
        {touch && (
          <group name="CTP">
            <FPC
              name="J_CTP1"
              pins={6}
              mpn="Hirose FH12-6S-0.5SH(55) — pinout per chosen CTP"
              labels={{ pin1: "VDD", pin2: "GND", pin3: "SCL", pin4: "SDA", pin5: "INT", pin6: "RST" }}
              connections={{ VDD: n("V33_CTP"), GND, SCL: n("CTP_SCL_C"), SDA: n("CTP_SDA_C"), INT: n("CTP_INT_C"), RST: n("CTP_RST_C"), MNT1: GND, MNT2: GND }}
            />
            {/* pull-ups on the BT817 side, series resistors toward the panel (ESD / ringing) */}
            {R("R_CTP_SCL", "2.2k", n("CTP_SCL"), V33, "0402")}
            {R("R_CTP_SDA", "2.2k", n("CTP_SDA"), V33, "0402")}
            {R("R_CTP_INT", "10k", n("CTP_INT_N"), V33, "0402")}
            {R("R_CTP_S1", "33", n("CTP_SCL"), n("CTP_SCL_C"), "0402")}
            {R("R_CTP_S2", "33", n("CTP_SDA"), n("CTP_SDA_C"), "0402")}
            {R("R_CTP_S3", "100", n("CTP_INT_N"), n("CTP_INT_C"), "0402")}
            {R("R_CTP_S4", "100", n("CTP_RST_N"), n("CTP_RST_C"), "0402")}
            <inductor name="FB_CTP" inductance="1uH" footprint="0603" manufacturerPartNumber="BLM18KG601SN1D" connections={{ pin1: V33, pin2: n("V33_CTP") }} />
            {C("C_CTP1", "1uF", n("V33_CTP"), GND, "0603", "GCM188R71C105KA64D")}
          </group>
        )}
      </schematicsheet>

      <schematicsheet name="Backlight">
        <group name="BACKLIGHT">
          <TPS61194Q1
            name="U_BL1"
            connections={{
              VIN_A: n("V5_BL"), VIN_B: n("V5_BL"), LDO: n("BL_LDO"), FSET: n("BL_FSET"), VDDIO_EN: n("BL_EN"),
              FAULT: n("BL_FAULT"), SYNC: GND, PWM: n("BL_PWM"), GND_A: GND, GND_B: GND, PGND: GND, EP: GND,
              ISET: n("BL_ISET"), ...blOut, FB: n("BL_FB"), SW: n("BL_SW"),
            }}
          />
          {C("C_BL_IN1", "10uF", n("V5_BL"), GND, "1206", "GCM31CR71E106KA64L")}
          {C("C_BL_IN2", "100nF", n("V5_BL"), GND, "0402", "GCM155R71C104KA55D")}
          {C("C_BL_LDO", "1uF", n("BL_LDO"), GND, "0603", "GCM188R71C105KA64D")}
          {R("R_BL_FSET", "20k", n("BL_FSET"), GND, "0402")}
          {R("R_BL_ISET", P.riset, n("BL_ISET"), GND, "0402")}
          {R("R_BL_FLT", "10k", n("BL_FAULT"), V5, "0402")}
          {R("R_BL_EN", "100k", n("BL_EN"), GND, "0402")}
          <inductor name="L_BL1" inductance="10uH" footprint={FP.ind7x7()} manufacturerPartNumber="CLF7045NIT-100M-D" connections={{ pin1: n("V5_BL"), pin2: n("BL_SW") }} />
          <diode name="D_BL1" footprint="sod123w" manufacturerPartNumber="PMEG6020AELRX" connections={{ anode: n("BL_SW"), cathode: n("BL_A") }} />
          {C("C_BL_O1", "2.2uF", n("BL_A"), GND, "1206", "GCM31CR71H225KA55L")}
          {C("C_BL_O2", "2.2uF", n("BL_A"), GND, "1206", "GCM31CR71H225KA55L")}
          {/* OVP divider (set ~35 V) */}
          {R("R_BL_FB1", "1M", n("BL_A"), n("BL_FB"), "0603")}
          {R("R_BL_FB2", "39k", n("BL_FB"), GND, "0603")}
        </group>
      </schematicsheet>
    </board>
  )
}

export const PANEL_INFO = PANELS
