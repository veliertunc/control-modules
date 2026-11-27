/*
 * Vendor pin-mux definitions for the S32K148 LQFP-144.
 *
 * Include this only in board pin-table source files: it pulls in NXP's
 * pinctrl macros (FUNCTION_PIN names such as CAN0_TX_PTE5, LPI2C1_SDA_PTD8,
 * ADC0_SE0_PTA0 and plain-GPIO names such as PTE0). Their KINETIS_MUX()
 * encoding is the bsp_pin_t encoding, so they are pin handles as they are.
 */
#ifndef BSP_PINCTRL_H
#define BSP_PINCTRL_H

#include "bsp/pin.h"
#include "S32K148_LQFP144-pinctrl.h"

_Static_assert(KINETIS_MUX('E', 5, 5) == BSP_PIN('E', 5, 5), "bsp_pin_t must match KINETIS_MUX encoding");

#endif /* BSP_PINCTRL_H */
