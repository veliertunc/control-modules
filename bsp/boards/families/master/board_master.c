/*
 * Master controller: CAN0/1/2 (FlexCAN0..2), RS-232 on LPUART2 with RTS/CTS,
 * 8 universal inputs.
 */
#include "board_common.h"
#include "bsp/pinctrl.h"
#include "bsp/supply.h"

#if !defined(BOARD_FAMILY_MASTER)
#error "board_master.c is for the master controller"
#endif

#define PIN_CAN1_EN BSP_PIN('B', 9, 1)
#define PIN_CAN2_EN BSP_PIN('B', 8, 1)

static const bsp_pin_cfg_t k_master_pins[] = {
    { CAN1_TX_PTA13, BSP_PIN_FUNC },
    { CAN1_RX_PTA12, BSP_PIN_FUNC },
    { PTB9, BSP_PIN_OUT_LOW },             /* CAN1_EN */
    { CAN2_TX_PTE24, BSP_PIN_FUNC },
    { CAN2_RX_PTE25, BSP_PIN_FUNC },
    { PTB8, BSP_PIN_OUT_LOW },             /* CAN2_EN */
    { LPUART2_TX_PTD7, BSP_PIN_FUNC },
    { LPUART2_RX_PTD6, BSP_PIN_FUNC },
    { LPUART2_RTS_PTE3, BSP_PIN_FUNC },
    { LPUART2_CTS_PTE9, BSP_PIN_FUNC },
};
_Static_assert(PTB9 == PIN_CAN1_EN && PTB8 == PIN_CAN2_EN, "CAN enable pins");

const bsp_can_hw_t board_can_hw[BOARD_CAN_COUNT] = {
    { IP_FLEXCAN0, PCC_FlexCAN0_INDEX, PIN_CAN0_EN }, /* vehicle bus */
    { IP_FLEXCAN1, PCC_FlexCAN1_INDEX, PIN_CAN1_EN }, /* body / slave bus */
    { IP_FLEXCAN2, PCC_FlexCAN2_INDEX, PIN_CAN2_EN }, /* implement / display bus */
};

bool board_init(void)
{
    const bool ok = board_common_init(k_master_pins, sizeof k_master_pins / sizeof k_master_pins[0]);
    bsp_pins_apply(&board_input_pins[0][0], (size_t)BOARD_INPUT_COUNT * 3u);
    bsp_supply_init();
    (void)bsp_inputs_init(board_input_hw, BOARD_INPUT_COUNT);
    return ok;
}

uint8_t board_node_address(void)
{
    return 0u; /* the master is unique */
}

void board_enter_safe_state(void)
{
    for (uint8_t i = 0; i < BOARD_INPUT_COUNT; i++) {
        bsp_gpio_write(board_input_hw[i].mode_pin, false);
    }
    bsp_gpio_write(PIN_CAN0_EN, false);
    bsp_gpio_write(PIN_CAN1_EN, false);
    bsp_gpio_write(PIN_CAN2_EN, false);
    bsp_gpio_write(PIN_LED_STAT, false);
    bsp_gpio_write(PIN_LED_FAULT, true);
}
