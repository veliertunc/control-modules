/*
 * Universal input channels (InputChannel block): 1 signal + 1 ground terminal,
 * configurable per channel as
 *   - digital input 12/24 V (thresholds with hysteresis + debounce)
 *   - 0..28.6 V analog voltage
 *   - 4..20 mA current (252 ohm switchable burden, NAMUR NE 43 diagnostics)
 *
 * Every channel is read through two independent dividers (120k/20k, 0.1 %)
 * into ADC0 (primary) and ADC1 (monitor). Both readings must agree, otherwise
 * the channel reports BSP_IN_FAULT_PLAUSIBILITY and its safe value.
 *
 * Scaling: VREFH = 4.096 V (REF3440-Q1), 12-bit => 1 mV/LSB at the ADC pin,
 * divider ratio 7 => 7 mV/LSB at the terminal, 28.66 V full scale.
 * Current mode: terminal load = (237 + 15) ohm burden || 10k pull-down ||
 * 2 x 140k dividers = 244.95 ohm.
 *
 * Burden protection (firmware, on top of the ~40 mA hardware current limit):
 * in current mode a terminal voltage above 8 V (e.g. 24 V connected directly)
 * switches the burden off within one sample period and latches
 * BSP_IN_FAULT_OVERLOAD; it is retried after BSP_IN_RETRY_MS.
 */
#ifndef BSP_INPUTS_H
#define BSP_INPUTS_H

#include "bsp/pin.h"

#ifdef __cplusplus
extern "C" {
#endif

#define BSP_IN_MAX_CHANNELS 32u
#define BSP_IN_RETRY_MS     1000u

typedef struct {
    uint8_t adc0_channel; /* ADC0_SEn, primary path */
    uint8_t adc1_channel; /* ADC1_SEn, monitor path */
    bsp_pin_t mode_pin;   /* GPIO output, high = 4-20 mA burden on */
} bsp_input_hw_t;

typedef enum {
    BSP_IN_MODE_DIGITAL = 0,
    BSP_IN_MODE_VOLTAGE = 1,
    BSP_IN_MODE_CURRENT = 2,
} bsp_input_mode_t;

typedef enum {
    BSP_IN_OK = 0,
    BSP_IN_FAULT_PLAUSIBILITY,  /* ADC0 and ADC1 paths disagree */
    BSP_IN_FAULT_OVERLOAD,      /* current mode: burden switched off (overvoltage / overcurrent) */
    BSP_IN_NE43_WIRE_BREAK,     /* < 3.6 mA */
    BSP_IN_NE43_UNDERRANGE,     /* 3.6 .. 3.8 mA (value still valid) */
    BSP_IN_NE43_OVERRANGE,      /* 20.5 .. 21 mA (value still valid) */
    BSP_IN_NE43_SENSOR_FAULT,   /* > 21 mA */
    BSP_IN_ABOVE_FULL_SCALE,    /* voltage / digital: ADC saturated */
} bsp_input_status_t;

typedef struct {
    bsp_input_mode_t mode;
    uint16_t on_mv;        /* digital: high threshold at the terminal */
    uint16_t off_mv;       /* digital: low threshold (hysteresis) */
    uint16_t debounce_ms;  /* digital */
} bsp_input_config_t;

typedef struct {
    int32_t value;        /* mV (digital/voltage) or uA (current) */
    bool state;           /* digital: debounced state */
    bsp_input_status_t status;
    uint16_t raw_adc0;
    uint16_t raw_adc1;
} bsp_input_value_t;

/** Default digital thresholds for a 12 V or 24 V vehicle. */
bsp_input_config_t bsp_input_default_config(bsp_input_mode_t mode, bool system_24v);

/** Configure both ADCs (calibration, 12 bit, external VREFH) and all channels
 *  in voltage mode with burdens off. */
bool bsp_inputs_init(const bsp_input_hw_t *hw, uint8_t count);
void bsp_inputs_configure(uint8_t ch, const bsp_input_config_t *cfg);
const bsp_input_config_t *bsp_inputs_config(uint8_t ch);
/** Sample every channel on both ADCs and evaluate. Call every 1..5 ms. */
void bsp_inputs_task(uint32_t now_ms);
const bsp_input_value_t *bsp_inputs_get(uint8_t ch);
/** Safe state: all burdens off (also done in hardware by the 100k gate pull-downs). */
void bsp_inputs_all_off(void);

#ifdef __cplusplus
}
#endif

#endif /* BSP_INPUTS_H */
