/**
 * Universal I/O slave module, 8 / 16 / 24 / 32 universal inputs plus
 * 4 / 8 / 12 / 16 smart high-side outputs.
 *
 * Right-sized per variant (lib/generated/slave-pins.ts):
 *   8 I/O  -> S32K144 LQFP-100 (16 of 32 ADC channels used, LPI2C0 free on PTA2/3)
 *   16 I/O -> S32K146 LQFP-144 (24 + 24 ADC channels)
 *   24/32  -> S32K148 LQFP-144 (32 + 32 ADC channels, LPI2C1 on PTD8/9)
 * Inputs: two independent dividers per channel into ADC0 and ADC1.
 * Outputs: BTS72220-4ESA SPI high-side switches on a separate KL30_OUT feed.
 *
 * Schematic sheets: Power, MCU, CAN & Connector, Inputs (2 channels per
 * sheet), Outputs (one switch chip per sheet).
 */
import {
  PowerInput, Buck, Supervisor, McuCore, CanChannel, Eeprom, InputBank, InputSheets, OutputBank, Header, GND,
  slaveMcuFor, slavePins,
} from "./blocks"

const n = (s: string) => `net.${s}`

export const SlaveModule = ({ channels }: { channels: 8 | 16 | 24 | 32 }) => {
  const kind = slaveMcuFor(channels)
  const sp = slavePins(channels)
  const f = sp.fixed
  const bank = InputBank(channels, sp)
  const outputs = OutputBank(channels / 2, sp)
  return (
    <board layers={4} pcbPack pcbPackGap="1.5mm">
      <schematicsheet name="Power">
        <PowerInput />
        <Buck id="5V" vout="5V" out={n("V5")} pg={n("PG_5V")} />
        <Supervisor />
      </schematicsheet>

      <schematicsheet name="MCU" sheetSize="ANSI_B">
        <McuCore
          kind={kind}
          fixed={f}
          pins={{
            ...bank.pins,
            ...outputs.pins,
            [f.CAN0_TX]: n("CAN0_TXD"), [f.CAN0_RX]: n("CAN0_RXD"), [f.CAN0_EN]: n("CAN0_EN"),
            [f.ADDR0]: n("ADDR0"), [f.ADDR1]: n("ADDR1"), [f.ADDR2]: n("ADDR2"),
          }}
        />
        <Eeprom />
      </schematicsheet>

      <schematicsheet name="CAN & Connector">
        <CanChannel idx={0} />
        {/* harness-coded node address (ground = 0), protected for short-to-battery */}
        {[0, 1, 2].map((a) => (
          <group key={a} name={`ADDR${a}_IF`}>
            <resistor name={`R_ADDR${a}_PU`} resistance="10k" footprint="0603" connections={{ pin1: n(`ADDR${a}_PIN`), pin2: n("V5") }} />
            <resistor name={`R_ADDR${a}_S`} resistance="10k" footprint="0603" connections={{ pin1: n(`ADDR${a}_PIN`), pin2: n(`ADDR${a}`) }} />
            <capacitor name={`C_ADDR${a}`} capacitance="10nF" footprint="0603" connections={{ pin1: n(`ADDR${a}_PIN`), pin2: GND }} />
          </group>
        ))}
        <Header
          name="J1"
          mpn="Molex MX150 12-pos sealed PCB header (0194xx-series) — select MPN"
          labels={["KL30_A", "KL30_B", "KL31_A", "KL31_B", "CANH_IN", "CANL_IN", "CANH_OUT", "CANL_OUT", "CAN_TERM", "ADDR0", "ADDR1", "ADDR2"]}
          connections={{
            KL30_A: n("KL30"), KL30_B: n("KL30"), KL31_A: GND, KL31_B: GND,
            CANH_IN: n("CAN0_H"), CANL_IN: n("CAN0_L"), CANH_OUT: n("CAN0_H"), CANL_OUT: n("CAN0_L"),
            CAN_TERM: n("CAN0_TERM"), ADDR0: n("ADDR0_PIN"), ADDR1: n("ADDR1_PIN"), ADDR2: n("ADDR2_PIN"),
          }}
        />
      </schematicsheet>

      {InputSheets(channels, bank.blocks)}
      {outputs.sheets}
    </board>
  )
}
