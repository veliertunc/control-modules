/**
 * Universal-input slave module, 8 / 16 / 24 / 32 channels.
 * One firmware + one MCU (S32K148) for the whole family; the channel count
 * only changes population and the number of I/O headers.
 *
 * Schematic sheets: Power, MCU, CAN & Connector, Inputs (4 channels per sheet).
 */
import { PowerInput, Buck, Supervisor, McuCore, CanChannel, Eeprom, InputBank, InputSheets, Header, GND } from "./blocks"

const n = (s: string) => `net.${s}`

export const SlaveModule = ({ channels }: { channels: 8 | 16 | 24 | 32 }) => {
  const bank = InputBank(channels)
  return (
    <board layers={4} pcbPack pcbPackGap="1.5mm">
      <schematicsheet name="Power">
        <PowerInput />
        <Buck id="5V" vout="5V" out={n("V5")} pg={n("PG_5V")} />
        <Supervisor />
      </schematicsheet>

      <schematicsheet name="MCU">
        <McuCore
          pins={{
            ...bank.pins,
            PTE5: n("CAN0_TXD"), PTE4: n("CAN0_RXD"), PTA17: n("CAN0_EN"),
            PTD6: n("ADDR0"), PTD7: n("ADDR1"), PTE3: n("ADDR2"),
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
    </board>
  )
}
