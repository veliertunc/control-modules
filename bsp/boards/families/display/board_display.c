/*
 * Display family (4.3" / 5" / 7", with or without touch): CAN0, BT817 on
 * LPSPI0, TPS61194-Q1 backlight, 2 harness-coded address pins.
 */
#include "board_common.h"
#include "bsp/display.h"
#include "bsp/pinctrl.h"
#include "bsp/supply.h"

#if !defined(BOARD_FAMILY_DISPLAY)
#error "board_display.c is for display boards"
#endif

#define PIN_EVE_CS_N   BSP_PIN('B', 5, 1)
#define PIN_EVE_INT_N  BSP_PIN('A', 8, 1)
#define PIN_EVE_PD_N   BSP_PIN('C', 13, 1)
#define PIN_BL_EN      BSP_PIN('C', 11, 1)
#define PIN_BL_FAULT_N BSP_PIN('C', 12, 1)
#define PIN_PG_3V3     BSP_PIN('C', 10, 1)
#define PIN_PG_5VBL    BSP_PIN('C', 9, 1)
#define PIN_ADDR0      BSP_PIN('D', 6, 1)
#define PIN_ADDR1      BSP_PIN('D', 7, 1)

static const bsp_pin_cfg_t k_display_pins[] = {
    { LPSPI0_SCK_PTD15, BSP_PIN_FUNC | BSP_PIN_HIGH_DRIVE },
    { LPSPI0_SIN_PTD16, BSP_PIN_FUNC },
    { LPSPI0_SOUT_PTB4, BSP_PIN_FUNC | BSP_PIN_HIGH_DRIVE },
    { PTB5, BSP_PIN_OUT_HIGH },              /* EVE CS_N (GPIO, driven by the EVE library) */
    { PTA8, BSP_PIN_IN },                    /* EVE INT_N */
    { PTC13, BSP_PIN_OUT_LOW },              /* EVE PD_N: held in power-down until init */
    { PTC11, BSP_PIN_OUT_LOW },              /* BL_EN */
    { PTC12, BSP_PIN_IN },                   /* BL_FAULT_N */
    { PTC10, BSP_PIN_IN },                   /* PG_3V3 */
    { PTC9, BSP_PIN_IN },                    /* PG_5VBL */
    { PTD6, BSP_PIN_IN | BSP_PIN_FILTER },   /* ADDR0 */
    { PTD7, BSP_PIN_IN | BSP_PIN_FILTER },   /* ADDR1 */
};
_Static_assert(PTB5 == PIN_EVE_CS_N && PTA8 == PIN_EVE_INT_N && PTC13 == PIN_EVE_PD_N && PTC11 == PIN_BL_EN &&
                   PTC12 == PIN_BL_FAULT_N && PTC10 == PIN_PG_3V3 && PTC9 == PIN_PG_5VBL,
               "display pins");

const bsp_can_hw_t board_can_hw[BOARD_CAN_COUNT] = {
    { IP_FLEXCAN0, PCC_FlexCAN0_INDEX, PIN_CAN0_EN },
};

const bsp_display_hw_t board_display_hw = {
    .bl_en = PIN_BL_EN,
    .bl_fault_n = PIN_BL_FAULT_N,
    .pg_3v3 = PIN_PG_3V3,
    .pg_5vbl = PIN_PG_5VBL,
    .eve_int_n = PIN_EVE_INT_N,
    .eve_pd_n = PIN_EVE_PD_N,
    .touch = BOARD_DISPLAY_TOUCH,
};

bool board_init(void)
{
    const bool ok = board_common_init(k_display_pins, sizeof k_display_pins / sizeof k_display_pins[0]);
    bsp_supply_init();
    return ok;
}

uint8_t board_node_address(void)
{
    return (uint8_t)((bsp_gpio_read(PIN_ADDR0) ? 1u : 0u) | (bsp_gpio_read(PIN_ADDR1) ? 2u : 0u));
}

void board_enter_safe_state(void)
{
    bsp_gpio_write(PIN_BL_EN, false);
    bsp_gpio_write(PIN_EVE_PD_N, false);
    bsp_gpio_write(PIN_CAN0_EN, false);
    bsp_gpio_write(PIN_LED_STAT, false);
    bsp_gpio_write(PIN_LED_FAULT, true);
}
