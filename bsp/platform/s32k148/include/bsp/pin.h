/*
 * Pin multiplexing and GPIO.
 *
 * A pin is a 32-bit handle holding port (A..E), pin number and mux (ALT)
 * value, in the same encoding as NXP's pinctrl macros (KINETIS_MUX() in
 * hal_nxp dts/nxp/s32/pinctrl/S32K148_LQFP176-pinctrl.h). Board pin tables
 * therefore use the vendor names directly:
 *
 *     #include "bsp/pinctrl.h"
 *     { CAN0_TX_PTE5, BSP_PIN_FUNC },
 *     { PTE0,         BSP_PIN_OUT_LOW },  // plain GPIO
 *
 * so the ALT numbers come from NXP's IO-mux data, not from hand-typed values.
 */
#ifndef BSP_PIN_H
#define BSP_PIN_H

#include "bsp/platform.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef uint32_t bsp_pin_t;

/* identical to KINETIS_MUX(port, pin, mux) */
#define BSP_PIN(port_char, pin, mux) \
    ((bsp_pin_t)(((((uint32_t)(port_char) - 'A') & 0xFu) << 28) | (((uint32_t)(pin) & 0x3Fu) << 22) | \
                 (((uint32_t)(mux) & 0x7u) << 8)))
#define BSP_PIN_PORT(p) (((p) >> 28) & 0xFu)
#define BSP_PIN_NUM(p)  (((p) >> 22) & 0x3Fu)
#define BSP_PIN_MUX(p)  (((p) >> 8) & 0x7u)

/** Same pin, GPIO function (ALT1). */
#define BSP_PIN_AS_GPIO(p) ((bsp_pin_t)(((p) & ~(0x7u << 8)) | (1u << 8)))

enum {
    BSP_PIN_FUNC       = 0x00, /* peripheral / analog function, as given by the mux */
    BSP_PIN_IN         = 0x01, /* GPIO input */
    BSP_PIN_OUT_LOW    = 0x02, /* GPIO output, initially low */
    BSP_PIN_OUT_HIGH   = 0x03, /* GPIO output, initially high */
    BSP_PIN_PULLUP     = 0x10,
    BSP_PIN_PULLDOWN   = 0x20,
    BSP_PIN_FILTER     = 0x40, /* passive input filter */
    BSP_PIN_HIGH_DRIVE = 0x80,
};

typedef struct {
    bsp_pin_t pin;
    uint8_t flags;
} bsp_pin_cfg_t;

/** Enable all PORT clocks and apply a pin table (outputs get their initial
 *  level before the direction is switched, so no glitch). */
void bsp_pins_apply(const bsp_pin_cfg_t *table, size_t count);

static inline GPIO_Type *bsp_gpio_port(bsp_pin_t p)
{
    static GPIO_Type *const ports[] = IP_GPIO_BASE_PTRS;
    return ports[BSP_PIN_PORT(p)];
}

static inline void bsp_gpio_write(bsp_pin_t p, bool high)
{
    if (high) {
        bsp_gpio_port(p)->PSOR = 1u << BSP_PIN_NUM(p);
    } else {
        bsp_gpio_port(p)->PCOR = 1u << BSP_PIN_NUM(p);
    }
}

static inline void bsp_gpio_toggle(bsp_pin_t p)
{
    bsp_gpio_port(p)->PTOR = 1u << BSP_PIN_NUM(p);
}

static inline bool bsp_gpio_read(bsp_pin_t p)
{
    return ((bsp_gpio_port(p)->PDIR >> BSP_PIN_NUM(p)) & 1u) != 0u;
}

/** Read back the level the pin is currently driving (PDOR). */
static inline bool bsp_gpio_output_state(bsp_pin_t p)
{
    return ((bsp_gpio_port(p)->PDOR >> BSP_PIN_NUM(p)) & 1u) != 0u;
}

#ifdef __cplusplus
}
#endif

#endif /* BSP_PIN_H */
