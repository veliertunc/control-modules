/*
 * Display boards: BT817 (EVE4) graphics controller on LPSPI0 + TPS61194-Q1
 * LED backlight driver + optional capacitive touch (handled by the BT817).
 *
 * Power-up order (hardware: 3V3 and 5V_BL bucks with PGOOD to the MCU):
 *   1. wait for PG_3V3 (BT817 supply), else fail
 *   2. EVE_init(): PD_N pulse, clock (12 MHz crystal), panel timing
 *   3. PG_5VBL ok -> BL_EN high -> PWM duty via REG_PWM_DUTY
 * Safe state: BL_EN low, PD_N low (panel dark, BT817 powered down).
 */
#ifndef BSP_DISPLAY_H
#define BSP_DISPLAY_H

#include "bsp/pin.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    bsp_pin_t bl_en;      /* TPS61194 VDDIO/EN, output */
    bsp_pin_t bl_fault_n; /* TPS61194 FAULT, open drain, pulled up: low = fault */
    bsp_pin_t pg_3v3;     /* 3V3 buck PGOOD */
    bsp_pin_t pg_5vbl;    /* backlight buck PGOOD */
    bsp_pin_t eve_int_n;  /* BT817 INT_N (via level buffer) */
    bsp_pin_t eve_pd_n;   /* BT817 PD_N (via divider) */
    bool touch;           /* touch variant */
} bsp_display_hw_t;

typedef enum {
    BSP_DISPLAY_OK = 0,
    BSP_DISPLAY_NO_3V3,
    BSP_DISPLAY_EVE_INIT_FAILED,
    BSP_DISPLAY_NO_BACKLIGHT_SUPPLY,
} bsp_display_result_t;

bsp_display_result_t bsp_display_init(const bsp_display_hw_t *hw, uint8_t backlight_percent);
void bsp_display_backlight(uint8_t percent);
bool bsp_display_backlight_fault(void);
/** Touch position in pixels. Returns false when not touched (or no touch). */
bool bsp_display_touch(uint16_t *x, uint16_t *y);
void bsp_display_off(void);
uint16_t bsp_display_width(void);
uint16_t bsp_display_height(void);

#ifdef __cplusplus
}
#endif

#endif /* BSP_DISPLAY_H */
