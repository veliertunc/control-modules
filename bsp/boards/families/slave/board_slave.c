/*
 * Slave I/O family (slave-io-8/16/24/32): CAN0, BOARD_INPUT_COUNT universal
 * inputs, 3 harness-coded address pins (ADDR0..2 on PTD6/PTD7/PTE3).
 */
#include "board_common.h"
#include "bsp/pinctrl.h"
#include "bsp/supply.h"

#if !defined(BOARD_FAMILY_SLAVE)
#error "board_slave.c is for slave boards"
#endif

#define PIN_ADDR0 BSP_PIN('D', 6, 1)
#define PIN_ADDR1 BSP_PIN('D', 7, 1)
#define PIN_ADDR2 BSP_PIN('E', 3, 1)

static const bsp_pin_cfg_t k_slave_pins[] = {
    { PTD6, BSP_PIN_IN | BSP_PIN_FILTER }, /* ADDR0: pulled up to 5 V, harness ground = 0 */
    { PTD7, BSP_PIN_IN | BSP_PIN_FILTER }, /* ADDR1 */
    { PTE3, BSP_PIN_IN | BSP_PIN_FILTER }, /* ADDR2 */
};
_Static_assert(PTD6 == PIN_ADDR0 && PTD7 == PIN_ADDR1 && PTE3 == PIN_ADDR2, "address pins");

const bsp_can_hw_t board_can_hw[BOARD_CAN_COUNT] = {
    { IP_FLEXCAN0, PCC_FlexCAN0_INDEX, PIN_CAN0_EN },
};

bool board_init(void)
{
    const bool ok = board_common_init(k_slave_pins, sizeof k_slave_pins / sizeof k_slave_pins[0]);
    bsp_pins_apply(&board_input_pins[0][0], (size_t)BOARD_INPUT_COUNT * 3u);
    bsp_supply_init();
    (void)bsp_inputs_init(board_input_hw, BOARD_INPUT_COUNT);
    return ok;
}

uint8_t board_node_address(void)
{
    return (uint8_t)((bsp_gpio_read(PIN_ADDR0) ? 1u : 0u) | (bsp_gpio_read(PIN_ADDR1) ? 2u : 0u) |
                     (bsp_gpio_read(PIN_ADDR2) ? 4u : 0u));
}

void board_enter_safe_state(void)
{
    /* Burdens off (high-impedance voltage inputs), transceiver to standby,
     * fault LED on. Register writes only: no clocks or interrupts needed. */
    for (uint8_t i = 0; i < BOARD_INPUT_COUNT; i++) {
        bsp_gpio_write(board_input_hw[i].mode_pin, false);
    }
    bsp_gpio_write(PIN_CAN0_EN, false);
    bsp_gpio_write(PIN_LED_STAT, false);
    bsp_gpio_write(PIN_LED_FAULT, true);
}
