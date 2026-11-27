#include "bsp/pin.h"

static PORT_Type *const s_ports[] = IP_PORT_BASE_PTRS;
static const uint32_t s_port_pcc[] = {
    PCC_PORTA_INDEX, PCC_PORTB_INDEX, PCC_PORTC_INDEX, PCC_PORTD_INDEX, PCC_PORTE_INDEX,
};

void bsp_pins_apply(const bsp_pin_cfg_t *table, size_t count)
{
    for (size_t i = 0; i < sizeof s_port_pcc / sizeof s_port_pcc[0]; i++) {
        if ((IP_PCC->PCCn[s_port_pcc[i]] & PCC_PCCn_CGC_MASK) == 0u) {
            bsp_clock_enable(s_port_pcc[i], BSP_PCS_NONE);
        }
    }

    for (size_t i = 0; i < count; i++) {
        const bsp_pin_t p = table[i].pin;
        const uint8_t f = table[i].flags;
        const uint8_t dir = f & 0x03u;
        uint32_t pcr;

        if (dir == BSP_PIN_FUNC) {
            pcr = PORT_PCR_MUX(BSP_PIN_MUX(p));
        } else {
            pcr = PORT_PCR_MUX(1u); /* GPIO */
        }
        if ((f & BSP_PIN_PULLUP) != 0u) {
            pcr |= PORT_PCR_PE_MASK | PORT_PCR_PS_MASK;
        } else if ((f & BSP_PIN_PULLDOWN) != 0u) {
            pcr |= PORT_PCR_PE_MASK;
        }
        if ((f & BSP_PIN_FILTER) != 0u) {
            pcr |= PORT_PCR_PFE_MASK;
        }
        if ((f & BSP_PIN_HIGH_DRIVE) != 0u) {
            pcr |= PORT_PCR_DSE_MASK;
        }

        GPIO_Type *gpio = bsp_gpio_port(p);
        const uint32_t bit = 1u << BSP_PIN_NUM(p);
        if (dir == BSP_PIN_OUT_LOW || dir == BSP_PIN_OUT_HIGH) {
            if (dir == BSP_PIN_OUT_HIGH) {
                gpio->PSOR = bit;
            } else {
                gpio->PCOR = bit;
            }
            s_ports[BSP_PIN_PORT(p)]->PCR[BSP_PIN_NUM(p)] = pcr;
            gpio->PDDR |= bit;
        } else {
            if (dir == BSP_PIN_IN) {
                gpio->PDDR &= ~bit;
            }
            s_ports[BSP_PIN_PORT(p)]->PCR[BSP_PIN_NUM(p)] = pcr;
        }
    }
}
