/*
 * KL30 supply monitor.
 *
 * Hardware (PowerInput block): KL30 after the reverse-polarity FET -> 100k/10k
 * divider (ratio 11) -> PTE8 = CMP0_IN3. PTE8 has no ADC channel, so the
 * voltage is measured by successive approximation with CMP0's 8-bit DAC
 * (8 compare steps). Resolution: Vref/256 x 11 = 176 mV at 4.096 V reference.
 *
 * Used for plausibility of all input channels (an input cannot be higher than
 * KL30 + margin), 12 V / 24 V system detection and under/over-voltage DTCs.
 */
#ifndef BSP_SUPPLY_H
#define BSP_SUPPLY_H

#include "bsp/platform.h"

#ifdef __cplusplus
extern "C" {
#endif

/* CMP0 DAC reference: C1[VRSEL] = 0 selects Vin1. Assumed to be VREFH (4.096 V)
 * on the S32K148; VERIFY in the RM chip-configuration chapter (see
 * docs/VERIFICATION.md) and change these two values if Vin1 is VDDA (5 V). */
#ifndef BSP_SUPPLY_DAC_VRSEL
#define BSP_SUPPLY_DAC_VRSEL   0u
#endif
#ifndef BSP_SUPPLY_DAC_REF_MV
#define BSP_SUPPLY_DAC_REF_MV  4096u
#endif

typedef enum {
    BSP_SUPPLY_OK = 0,
    BSP_SUPPLY_UNDERVOLTAGE,
    BSP_SUPPLY_OVERVOLTAGE,
} bsp_supply_state_t;

void bsp_supply_init(void);
/** Measure KL30 in mV (about 80 us, blocking). */
uint32_t bsp_supply_measure_mv(void);
/** Classify a measurement: 12 V system 9..16 V, 24 V system 18..32 V. */
bsp_supply_state_t bsp_supply_classify(uint32_t mv, bool *system_24v);

#ifdef __cplusplus
}
#endif

#endif /* BSP_SUPPLY_H */
