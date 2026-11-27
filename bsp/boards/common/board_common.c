#include "board_common.h"

#include "bsp/pinctrl.h"

/* Pins of the blocks present on every board. Debug (PTA4 SWD_DIO, PTC4 SWD_CLK,
 * PTA5 RESET_b) and crystal (PTB6/PTB7) keep their reset-default functions. */
static const bsp_pin_cfg_t k_common_pins[] = {
    { EXTAL_PTB7, BSP_PIN_FUNC },
    { XTAL_PTB6, BSP_PIN_FUNC },
    { CMP0_IN3_PTE8, BSP_PIN_FUNC },        /* KL30_MON */
    { PTB17, BSP_PIN_OUT_HIGH },             /* WDI idle high */
    { PTE1, BSP_PIN_IN },                    /* WDO_N */
    { PTA11, BSP_PIN_IN },                   /* PG_5V */
    { PTE0, BSP_PIN_OUT_LOW },               /* LED_STAT */
    { PTA9, BSP_PIN_OUT_HIGH },              /* LED_FAULT on until the board is up */
    { PTA14, BSP_PIN_OUT_HIGH },             /* EE_WC_N: write protected */
    { LPI2C1_SDA_PTD8, BSP_PIN_FUNC },
    { LPI2C1_SCL_PTD9, BSP_PIN_FUNC },
    { CAN0_TX_PTE5, BSP_PIN_FUNC },
    { CAN0_RX_PTE4, BSP_PIN_FUNC },
    { PTA17, BSP_PIN_OUT_LOW },              /* CAN0_EN: transceiver in standby */
};

_Static_assert(PTB17 == PIN_WDI && PTE1 == PIN_WDO_N && PTA11 == PIN_PG_5V && PTE0 == PIN_LED_STAT &&
                   PTA9 == PIN_LED_FAULT && PTA14 == PIN_EE_WC_N && PTA17 == PIN_CAN0_EN,
               "board_common.h pin handles must match the NXP GPIO mux macros");

const bsp_eeprom_hw_t board_eeprom_hw = {
    .base = IP_LPI2C1,
    .pcc_index = PCC_LPI2C1_INDEX,
    .wc_n_pin = PIN_EE_WC_N,
    .i2c_address = 0x50u,
};

bool board_common_init(const bsp_pin_cfg_t *family_pins, size_t family_count)
{
    const bool clock_ok = bsp_clock_init();
    bsp_pins_apply(k_common_pins, sizeof k_common_pins / sizeof k_common_pins[0]);
    if (family_pins != NULL) {
        bsp_pins_apply(family_pins, family_count);
    }
    bsp_tick_init();
    board_extwd_kick();
    (void)bsp_eeprom_init(&board_eeprom_hw);
    return clock_ok;
}

void board_extwd_kick(void)
{
    /* TPS3850 WDI is falling-edge triggered: high -> low -> high */
    bsp_gpio_write(PIN_WDI, false);
    __NOP(); __NOP(); __NOP(); __NOP();
    bsp_gpio_write(PIN_WDI, true);
}

bool board_extwd_ok(void)
{
    return bsp_gpio_read(PIN_WDO_N);
}

void board_led_status(bool on)
{
    bsp_gpio_write(PIN_LED_STAT, on);
}

void board_led_fault(bool on)
{
    bsp_gpio_write(PIN_LED_FAULT, on);
}

bool board_pg_5v_ok(void)
{
    return bsp_gpio_read(PIN_PG_5V);
}
