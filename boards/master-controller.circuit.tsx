/**
 * Master controller: 3x CAN FD (vehicle / body / implement bus), RS-232,
 * 8 universal inputs, I2C EEPROM, window watchdog, S32K148 (ASIL-B capable).
 */
import { PowerInput, Buck, Supervisor, McuCore, CanChannel, Eeprom, InputBank, InputSheets, Header, R, C, GND, V5 } from "../lib/blocks"
import { TRS3232EQ1 } from "../lib/parts"

const n = (s: string) => `net.${s}`

export default () => {
  const bank = InputBank(8)
  return (
    <board layers={4} pcbPack pcbPackGap="1.5mm">
      <schematicsheet name="Power">
      <PowerInput />
      <Buck id="5V" vout="5V" out={V5} pg={n("PG_5V")} />
      <Supervisor />
      </schematicsheet>

      <schematicsheet name="MCU">
      <McuCore
        pins={{
          ...bank.pins,
          // CAN0 (FlexCAN0, CAN FD)
          PTE5: n("CAN0_TXD"), PTE4: n("CAN0_RXD"), PTA17: n("CAN0_EN"),
          // CAN1 (FlexCAN1, CAN FD)
          PTA13: n("CAN1_TXD"), PTA12: n("CAN1_RXD"), PTB9: n("CAN1_EN"),
          // CAN2 (FlexCAN2, CAN FD)
          PTE24: n("CAN2_TXD"), PTE25: n("CAN2_RXD"), PTB8: n("CAN2_EN"),
          // RS-232 on LPUART2 with RTS/CTS
          PTD7: n("UART_TX"), PTD6: n("UART_RX"), PTE3: n("UART_RTS"), PTE9: n("UART_CTS"),
        }}
      />
      <Eeprom />
      </schematicsheet>

      <schematicsheet name="CAN">
      <CanChannel idx={0} />
      <CanChannel idx={1} />
      <CanChannel idx={2} />
      </schematicsheet>

      <schematicsheet name="RS-232 & Connector">

      <group name="RS232">
        <TRS3232EQ1
          name="U_RS1"
          connections={{
            C1P: n("RS_C1P"), C1N: n("RS_C1N"), C2P: n("RS_C2P"), C2N: n("RS_C2N"),
            VPOS: n("RS_VP"), VNEG: n("RS_VN"), VCC: V5, GND,
            DIN1: n("UART_TX"), DOUT1: n("RS232_TXD"),
            RIN1: n("RS232_RXD"), ROUT1: n("UART_RX"),
            DIN2: n("UART_RTS"), DOUT2: n("RS232_RTS"),
            RIN2: n("RS232_CTS"), ROUT2: n("UART_CTS"),
          }}
        />
        {C("C_RS1", "100nF", n("RS_C1P"), n("RS_C1N"), "0603", "GCM188R71H104KA57D")}
        {C("C_RS2", "100nF", n("RS_C2P"), n("RS_C2N"), "0603", "GCM188R71H104KA57D")}
        {C("C_RS3", "100nF", n("RS_VP"), GND, "0603", "GCM188R71H104KA57D")}
        {C("C_RS4", "100nF", n("RS_VN"), GND, "0603", "GCM188R71H104KA57D")}
        {C("C_RS5", "100nF", V5, GND, "0603", "GCM188R71H104KA57D")}
      </group>

      <Header
        name="J1"
        mpn="Molex MX150 20-pos sealed PCB header (0194xx-series) — select MPN"
        labels={[
          "KL30_A", "KL30_B", "KL31_A", "KL31_B",
          "CAN0_H", "CAN0_L", "CAN0_TERM", "CAN1_H", "CAN1_L", "CAN1_TERM", "CAN2_H", "CAN2_L", "CAN2_TERM",
          "RS232_TXD", "RS232_RXD", "RS232_RTS", "RS232_CTS", "RS232_GND", "SHIELD", "NC",
        ]}
        connections={{
          KL30_A: n("KL30"), KL30_B: n("KL30"), KL31_A: GND, KL31_B: GND,
          CAN0_H: n("CAN0_H"), CAN0_L: n("CAN0_L"), CAN0_TERM: n("CAN0_TERM"),
          CAN1_H: n("CAN1_H"), CAN1_L: n("CAN1_L"), CAN1_TERM: n("CAN1_TERM"),
          CAN2_H: n("CAN2_H"), CAN2_L: n("CAN2_L"), CAN2_TERM: n("CAN2_TERM"),
          RS232_TXD: n("RS232_TXD"), RS232_RXD: n("RS232_RXD"), RS232_RTS: n("RS232_RTS"), RS232_CTS: n("RS232_CTS"),
          RS232_GND: GND, SHIELD: n("CHASSIS"),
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
