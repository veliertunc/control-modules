#include "bsp/inputs.h"

#include <string.h>

#include "fsl_adc12.h"

/* scaling (see header) */
#define DIV_RATIO            7          /* (120k + 20k) / 20k */
#define ADC_FULL_SCALE       4095u
#define BURDEN_SIEMENS_E5    408254     /* 1 / 244.95 ohm, x1e5 (mA per V x 100) */

/* plausibility between ADC0 and ADC1 paths at the terminal */
#define PLAUS_ABS_MV         150        /* offsets, resistor tolerance */
#define PLAUS_REL_PERMILLE   20         /* 2 % of reading */
#define PLAUS_DEBOUNCE       3u         /* consecutive samples */

/* current-mode protection */
#define CURRENT_MODE_MAX_MV  8000       /* 32 mA equivalent: certainly not a 4-20 mA loop */
#define OVERCURRENT_UA       25000
#define OVERCURRENT_MS       100u

/* NAMUR NE 43 limits, uA */
#define NE43_BREAK           3600
#define NE43_LOW             3800
#define NE43_HIGH            20500
#define NE43_FAULT           21000

typedef struct {
    bsp_input_config_t cfg;
    bsp_input_value_t val;
    uint8_t plaus_count;
    uint32_t level_since;      /* digital debounce */
    bool level_raw;
    uint32_t overcurrent_since;
    uint32_t overload_at;
    bool overload;
} channel_t;

static const bsp_input_hw_t *s_hw;
static uint8_t s_count;
static channel_t s_ch[BSP_IN_MAX_CHANNELS];

bsp_input_config_t bsp_input_default_config(bsp_input_mode_t mode, bool system_24v)
{
    bsp_input_config_t c = {
        .mode = mode,
        .on_mv = system_24v ? 14000u : 7000u,
        .off_mv = system_24v ? 9000u : 4500u,
        .debounce_ms = 20u,
    };
    return c;
}

static void adc_setup(ADC_Type *base, uint32_t pcc)
{
    bsp_clock_enable(pcc, BSP_PCS_SOSCDIV2); /* 16 MHz functional clock */
    adc12_config_t cfg;
    ADC12_GetDefaultConfig(&cfg);
    cfg.referenceVoltageSource = kADC12_ReferenceVoltageSourceVref; /* VREFH/VREFL = REF3440 4.096 V */
    cfg.clockSource = kADC12_ClockSourceAlt0;                       /* PCC functional clock */
    cfg.clockDivider = kADC12_ClockDivider2;                        /* 8 MHz ADCK */
    cfg.resolution = kADC12_Resolution12Bit;
    cfg.sampleClockCount = 32u;  /* source impedance 17 k, 10 nF hold cap per path */
    cfg.enableContinuousConversion = false;
    ADC12_Init(base, &cfg);
    ADC12_EnableHardwareTrigger(base, false);
    ADC12_SetHardwareAverage(base, kADC12_HardwareAverageCount4);
    (void)ADC12_DoAutoCalibration(base);
}

bool bsp_inputs_init(const bsp_input_hw_t *hw, uint8_t count)
{
    if (hw == NULL || count > BSP_IN_MAX_CHANNELS) {
        return false;
    }
    s_hw = hw;
    s_count = count;
    memset(s_ch, 0, sizeof s_ch);
    for (uint8_t i = 0; i < count; i++) {
        bsp_gpio_write(hw[i].mode_pin, false);
        s_ch[i].cfg = bsp_input_default_config(BSP_IN_MODE_VOLTAGE, false);
    }
    adc_setup(IP_ADC0, PCC_ADC0_INDEX);
    adc_setup(IP_ADC1, PCC_ADC1_INDEX);
    return true;
}

void bsp_inputs_configure(uint8_t ch, const bsp_input_config_t *cfg)
{
    if (ch >= s_count || cfg == NULL) {
        return;
    }
    channel_t *c = &s_ch[ch];
    c->cfg = *cfg;
    c->overload = false;
    c->plaus_count = 0u;
    c->overcurrent_since = 0u;
    bsp_gpio_write(s_hw[ch].mode_pin, cfg->mode == BSP_IN_MODE_CURRENT);
}

const bsp_input_config_t *bsp_inputs_config(uint8_t ch)
{
    return (ch < s_count) ? &s_ch[ch].cfg : NULL;
}

const bsp_input_value_t *bsp_inputs_get(uint8_t ch)
{
    return (ch < s_count) ? &s_ch[ch].val : NULL;
}

void bsp_inputs_all_off(void)
{
    for (uint8_t i = 0; i < s_count; i++) {
        bsp_gpio_write(s_hw[i].mode_pin, false);
    }
}

/* Convert one channel on both ADCs simultaneously (software trigger, group 0). */
static void sample_pair(uint8_t adc0_ch, uint8_t adc1_ch, uint16_t *r0, uint16_t *r1)
{
    adc12_channel_config_t cc = { .channelNumber = adc0_ch, .enableInterruptOnConversionCompleted = false };
    ADC12_SetChannelConfig(IP_ADC0, 0u, &cc);
    cc.channelNumber = adc1_ch;
    ADC12_SetChannelConfig(IP_ADC1, 0u, &cc);

    uint32_t guard = 100000u;
    while (((ADC12_GetChannelStatusFlags(IP_ADC0, 0u) & kADC12_ChannelConversionCompletedFlag) == 0u ||
            (ADC12_GetChannelStatusFlags(IP_ADC1, 0u) & kADC12_ChannelConversionCompletedFlag) == 0u) &&
           guard-- > 0u) {
    }
    *r0 = (uint16_t)ADC12_GetChannelConversionValue(IP_ADC0, 0u);
    *r1 = (uint16_t)ADC12_GetChannelConversionValue(IP_ADC1, 0u);
}

static int32_t abs32(int32_t v) { return (v < 0) ? -v : v; }

static void evaluate(uint8_t i, uint16_t r0, uint16_t r1, uint32_t now)
{
    channel_t *c = &s_ch[i];
    bsp_input_value_t *v = &c->val;
    v->raw_adc0 = r0;
    v->raw_adc1 = r1;

    const int32_t mv0 = (int32_t)r0 * DIV_RATIO; /* 1 mV/LSB at the ADC pin */
    const int32_t mv1 = (int32_t)r1 * DIV_RATIO;
    const int32_t mv = (mv0 + mv1) / 2;

    /* --- burden protection first: it must act within this sample period --- */
    if (c->cfg.mode == BSP_IN_MODE_CURRENT) {
        if (c->overload) {
            if ((uint32_t)(now - c->overload_at) >= BSP_IN_RETRY_MS) {
                c->overload = false;
                bsp_gpio_write(s_hw[i].mode_pin, true);
            } else {
                v->status = BSP_IN_FAULT_OVERLOAD;
                v->value = 0;
                return;
            }
        }
        const int32_t ua = (int32_t)(((int64_t)mv * BURDEN_SIEMENS_E5) / 100000);
        const bool overvoltage = (mv0 > CURRENT_MODE_MAX_MV) || (mv1 > CURRENT_MODE_MAX_MV);
        bool overcurrent = false;
        if (ua > OVERCURRENT_UA) {
            if (c->overcurrent_since == 0u) {
                c->overcurrent_since = now | 1u;
            }
            overcurrent = (uint32_t)(now - c->overcurrent_since) >= OVERCURRENT_MS;
        } else {
            c->overcurrent_since = 0u;
        }
        if (overvoltage || overcurrent) {
            bsp_gpio_write(s_hw[i].mode_pin, false);
            c->overload = true;
            c->overload_at = now;
            c->overcurrent_since = 0u;
            v->status = BSP_IN_FAULT_OVERLOAD;
            v->value = 0;
            return;
        }
    }

    /* --- plausibility of the two independent paths --- */
    const int32_t tol = PLAUS_ABS_MV + (abs32(mv) * PLAUS_REL_PERMILLE) / 1000;
    if (abs32(mv0 - mv1) > tol) {
        if (c->plaus_count < PLAUS_DEBOUNCE) {
            c->plaus_count++;
        }
    } else {
        c->plaus_count = 0u;
    }
    if (c->plaus_count >= PLAUS_DEBOUNCE) {
        v->status = BSP_IN_FAULT_PLAUSIBILITY;
        v->value = 0;
        v->state = false; /* safe value: inactive */
        return;
    }

    switch (c->cfg.mode) {
    case BSP_IN_MODE_CURRENT: {
        const int32_t ua = (int32_t)(((int64_t)mv * BURDEN_SIEMENS_E5) / 100000);
        v->value = ua;
        if (ua < NE43_BREAK) {
            v->status = BSP_IN_NE43_WIRE_BREAK;
        } else if (ua < NE43_LOW) {
            v->status = BSP_IN_NE43_UNDERRANGE;
        } else if (ua > NE43_FAULT) {
            v->status = BSP_IN_NE43_SENSOR_FAULT;
        } else if (ua > NE43_HIGH) {
            v->status = BSP_IN_NE43_OVERRANGE;
        } else {
            v->status = BSP_IN_OK;
        }
        v->state = false;
        break;
    }
    case BSP_IN_MODE_VOLTAGE:
        v->value = mv;
        v->status = (r0 >= ADC_FULL_SCALE || r1 >= ADC_FULL_SCALE) ? BSP_IN_ABOVE_FULL_SCALE : BSP_IN_OK;
        v->state = false;
        break;
    case BSP_IN_MODE_DIGITAL:
    default: {
        v->value = mv;
        v->status = (r0 >= ADC_FULL_SCALE || r1 >= ADC_FULL_SCALE) ? BSP_IN_ABOVE_FULL_SCALE : BSP_IN_OK;
        bool level = c->level_raw;
        if (mv >= (int32_t)c->cfg.on_mv) {
            level = true;
        } else if (mv <= (int32_t)c->cfg.off_mv) {
            level = false;
        }
        if (level != c->level_raw) {
            c->level_raw = level;
            c->level_since = now;
        }
        if (level != v->state && (uint32_t)(now - c->level_since) >= c->cfg.debounce_ms) {
            v->state = level;
        }
        break;
    }
    }
}

void bsp_inputs_task(uint32_t now_ms)
{
    for (uint8_t i = 0; i < s_count; i++) {
        uint16_t r0, r1;
        sample_pair(s_hw[i].adc0_channel, s_hw[i].adc1_channel, &r0, &r1);
        evaluate(i, r0, r1, now_ms);
    }
}
