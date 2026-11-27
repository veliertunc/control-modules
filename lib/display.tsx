/**
 * CAN display modules: 4.3" / 5" / 7" TFT, with or without capacitive touch.
 *
 * S32K148 (safety, CAN, EEPROM, watchdog) hosts a Bridgetek BT817AQ EVE4
 * graphics controller over SPI. BT817 drives a 24-bit RGB panel through the
 * common 40-pin 0.5 mm FPC pinout and, on touch variants, the panel's
 * capacitive touch controller (I2C) through a 6-pin FPC.
 *
 * Safety concept for the HMI: the S32K148 reads back the BT817 frame CRC /
 * REG_FRAMES counter and monitors backlight FAULT; on any fault it reports a
 * DTC over CAN and blanks the display (DISP low + backlight off) so a frozen
 * or corrupted image is never shown (ISO 15008 / ISO 26262 "no misleading
 * information" — the safety relevant telltales must stay on the cluster).
 */
import { PowerInput, Buck, Supervisor, McuCore, CanChannel, Eeprom, Header, R, C, GND, V5 } from "./blocks"
import { BT817, TPS61194Q1, Crystal, FPC } from "./parts"
import { FP } from "./footprints"

const n = (s: string) => `net.${s}`
const V33 = n("V3V3")

export type PanelSize = "4.3" | "5" | "7"

const PANELS: Record<PanelSize, { res: string; w: number; h: number; riset: string; panelMpn: string }> = {
  // board outline = panel module outline so the PCB bolts straight to the panel frame
  "4.3": { res: "480x272", w: 106, h: 68, riset: "24k", panelMpn: "Automotive-grade 4.3in 480x272 RGB TFT, 40-pin FPC (e.g. Kyocera/Tianma automotive series)" },
  "5": { res: "800x480", w: 121, h: 77, riset: "16k", panelMpn: "Automotive-grade 5in 800x480 RGB TFT, 40-pin FPC" },
  "7": { res: "800x480", w: 165, h: 100, riset: "10k", panelMpn: "Automotive-grade 7in 800x480 RGB TFT, 40-pin FPC" },
}

const RGB = (c: string) => Array.from({ length: 8 }, (_, i) => `${c}${i}`)

export const DisplayModule = ({ size, touch }: { size: PanelSize; touch: boolean }) => {
  const P = PANELS[size]

  // 40-pin RGB FPC (industry-common pinout used by 4.3/5/7 in 40-pin panels)
  const fpcLabels: Record<string, string> = {
    pin1: "LEDK", pin2: "LEDA", pin3: "GND1", pin4: "VDD",
    pin29: "GND2", pin30: "DCLK", pin31: "DISP", pin32: "HSYNC", pin33: "VSYNC", pin34: "DE",
    pin35: "NC", pin36: "GND3", pin37: "XR", pin38: "YD", pin39: "XL", pin40: "YU",
  }
  const fpcConn: Record<string, string> = {
    LEDK: n("BL_K"), LEDA: n("BL_A"), GND1: GND, VDD: V33, GND2: GND, DCLK: n("LCD_PCLK_R"),
    DISP: n("LCD_DISP"), HSYNC: n("LCD_HSYNC"), VSYNC: n("LCD_VSYNC"), DE: n("LCD_DE"), GND3: GND,
    MNT1: GND, MNT2: GND,
  }
  const btRgb: Record<string, string> = {}
  ;["R", "G", "B"].forEach((c, ci) =>
    RGB(c).forEach((sig, i) => {
      fpcLabels[`pin${5 + ci * 8 + i}`] = sig
      fpcConn[sig] = n(`LCD_${sig}`)
      btRgb[sig] = n(`LCD_${sig}`)
    }),
  )

  return (
    <board layers={4} pcbPack pcbPackGap="1.5mm">
      <schematicsheet name="Power">
      <PowerInput />
      <Buck id="5V" vout="5V" out={V5} pg={n("PG_5V")} />
      <Buck id="3V3" vout="3V3" out={V33} pg={n("PG_3V3")} />
      <Buck id="5VBL" vout="5V" out={n("V5_BL")} pg={n("PG_5VBL")} />
      <Supervisor />
      </schematicsheet>

      <schematicsheet name="MCU">
      <McuCore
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

      {/* -------- level shifting: S32K148 runs at 5 V, BT817 I/O at 3.3 V -------- */}
      <group name="SPI_LEVEL">
        {/* 5 V -> 3.3 V: series R + BT817 input clamp is NOT acceptable for automotive;
            use resistive dividers (fast enough for 10 MHz with 1k/2k) */}
        {["SCK", "MOSI", "CS_N", "PD_N"].map((s) => (
          <group key={s} name={`LS_${s}`}>
            {R(`R_LS_${s}_1`, "1k", n(`EVE_${s}`), n(`EVE3_${s}`), "0402")}
            {R(`R_LS_${s}_2`, "2k", n(`EVE3_${s}`), GND, "0402")}
          </group>
        ))}
        {/* 3.3 V -> 5 V: S32K148 VIH(5V) = 0.7*VDD = 3.5 V -> MISO/INT need a buffer */}
        <chip
          name="U_LS1"
          manufacturerPartNumber="SN74LV1T34QDBVRQ1"
          footprint="sot23_5"
          pinLabels={{ pin1: "NC", pin2: "A", pin3: "GND", pin4: "Y", pin5: "VCC" }}
          connections={{ A: n("EVE3_MISO"), Y: n("EVE_MISO"), VCC: V5, GND }}
        />
        <chip
          name="U_LS2"
          manufacturerPartNumber="SN74LV1T34QDBVRQ1"
          footprint="sot23_5"
          pinLabels={{ pin1: "NC", pin2: "A", pin3: "GND", pin4: "Y", pin5: "VCC" }}
          connections={{ A: n("EVE3_INT_N"), Y: n("EVE_INT_N"), VCC: V5, GND }}
        />
        {C("C_LS1", "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
        {C("C_LS2", "100nF", V5, GND, "0402", "GCM155R71C104KA55D")}
        {R("R_EVEINT", "4.7k", n("EVE3_INT_N"), V33, "0402")}
      </group>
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

      {/* ----------------------------- BT817 ----------------------------------- */}
      <schematicsheet name="Graphics">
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
            X1: n("EVE_X1"), X2: n("EVE_X2"),
            SPIM_MISO: GND,
            BACKLIGHT: n("BL_PWM"), DE: n("LCD_DE"), VSYNC: n("LCD_VSYNC"), HSYNC: n("LCD_HSYNC"),
            DISP: n("LCD_DISP"), PCLK: n("LCD_PCLK"),
            ...(touch
              ? { CTP_RST_N: n("CTP_RST_N"), CTP_INT_N: n("CTP_INT_N"), CTP_SCL: n("CTP_SCL"), CTP_SDA: n("CTP_SDA") }
              : {}),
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

      <schematicsheet name="Panel & Backlight">
      {/* ------------------------- panel connector ------------------------------ */}
      <FPC name="J_LCD1" pins={40} mpn="Hirose FH12-40S-0.5SH(55) (or automotive-rated 0.5 mm FPC)" labels={fpcLabels} connections={fpcConn} />

      {touch && (
        <group name="CTP">
          <FPC
            name="J_CTP1"
            pins={6}
            mpn="Hirose FH12-6S-0.5SH(55) — pinout per chosen CTP"
            labels={{ pin1: "VDD", pin2: "GND", pin3: "SCL", pin4: "SDA", pin5: "INT", pin6: "RST" }}
            connections={{ VDD: V33, GND, SCL: n("CTP_SCL"), SDA: n("CTP_SDA"), INT: n("CTP_INT_N"), RST: n("CTP_RST_N"), MNT1: GND, MNT2: GND }}
          />
          {R("R_CTP_SCL", "2.2k", n("CTP_SCL"), V33, "0402")}
          {R("R_CTP_SDA", "2.2k", n("CTP_SDA"), V33, "0402")}
          {R("R_CTP_INT", "10k", n("CTP_INT_N"), V33, "0402")}
          {C("C_CTP1", "1uF", V33, GND, "0603", "GCM188R71C105KA64D")}
        </group>
      )}

      {/* ------------------------- LED backlight -------------------------------- */}
      <group name="BACKLIGHT">
        <TPS61194Q1
          name="U_BL1"
          connections={{
            VIN_A: n("V5_BL"), VIN_B: n("V5_BL"), LDO: n("BL_LDO"), FSET: n("BL_FSET"), VDDIO_EN: n("BL_EN"),
            FAULT: n("BL_FAULT"), SYNC: GND, PWM: n("BL_PWM"), GND_A: GND, GND_B: GND, PGND: GND, EP: GND,
            ISET: n("BL_ISET"), OUT1: n("BL_K"), OUT2: n("BL_K"), OUT3: n("BL_K"), OUT4: n("BL_K"),
            FB: n("BL_FB"), SW: n("BL_SW"),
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
