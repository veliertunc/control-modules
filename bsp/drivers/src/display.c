#include "bsp/display.h"

#include "EVE.h"

#define PG_TIMEOUT_MS 50u

static const bsp_display_hw_t *s_hw;
static bool s_up;

static bool wait_high(bsp_pin_t pin, uint32_t timeout_ms)
{
    const uint32_t start = bsp_millis();
    while (!bsp_gpio_read(pin)) {
        if ((uint32_t)(bsp_millis() - start) > timeout_ms) {
            return false;
        }
    }
    return true;
}

bsp_display_result_t bsp_display_init(const bsp_display_hw_t *hw, uint8_t backlight_percent)
{
    s_hw = hw;
    bsp_gpio_write(hw->bl_en, false);

    if (!wait_high(hw->pg_3v3, PG_TIMEOUT_MS)) {
        return BSP_DISPLAY_NO_3V3;
    }

    /* LPSPI0 functional clock: SPLLDIV2 40 MHz. EVE_init_spi() selects the same
     * source and divides to 6.7 MHz SCK (< 11 MHz BT817 limit before clock
     * setup, and within the 1k/2k level-shift divider bandwidth). */
    bsp_clock_enable(PCC_LPSPI0_INDEX, BSP_PCS_SPLLDIV2);
    EVE_init_spi();

    if (EVE_init() != E_OK) {
        bsp_gpio_write(hw->eve_pd_n, false);
        return BSP_DISPLAY_EVE_INIT_FAILED;
    }
    s_up = true;

    /* first frame: black, before the backlight comes on */
    EVE_start_cmd_burst();
    EVE_cmd_dl_burst(CMD_DLSTART);
    EVE_cmd_dl_burst(DL_CLEAR_COLOR_RGB | 0x000000UL);
    EVE_cmd_dl_burst(DL_CLEAR | CLR_COL | CLR_STN | CLR_TAG);
    EVE_cmd_dl_burst(DL_DISPLAY);
    EVE_cmd_dl_burst(CMD_SWAP);
    EVE_end_cmd_burst();

    if (!wait_high(hw->pg_5vbl, PG_TIMEOUT_MS)) {
        return BSP_DISPLAY_NO_BACKLIGHT_SUPPLY;
    }
    bsp_display_backlight(backlight_percent);
    bsp_gpio_write(hw->bl_en, true);
    return BSP_DISPLAY_OK;
}

void bsp_display_backlight(uint8_t percent)
{
    if (!s_up) {
        return;
    }
    if (percent > 100u) {
        percent = 100u;
    }
    EVE_memWrite8(REG_PWM_DUTY, (uint8_t)((percent * 128u) / 100u)); /* 0..128 */
}

bool bsp_display_backlight_fault(void)
{
    return s_hw != NULL && bsp_gpio_output_state(s_hw->bl_en) && !bsp_gpio_read(s_hw->bl_fault_n);
}

bool bsp_display_touch(uint16_t *x, uint16_t *y)
{
    if (!s_up || !s_hw->touch) {
        return false;
    }
    const uint32_t xy = EVE_memRead32(REG_TOUCH_SCREEN_XY); /* = REG_CTOUCH_TOUCH_XY */
    if (xy == 0x80008000UL) {
        return false;
    }
    *x = (uint16_t)(xy >> 16);
    *y = (uint16_t)(xy & 0xFFFFu);
    return true;
}

void bsp_display_off(void)
{
    if (s_hw != NULL) {
        bsp_gpio_write(s_hw->bl_en, false);
        bsp_gpio_write(s_hw->eve_pd_n, false);
    }
    s_up = false;
}

uint16_t bsp_display_width(void) { return (uint16_t)EVE_HSIZE; }
uint16_t bsp_display_height(void) { return (uint16_t)EVE_VSIZE; }
