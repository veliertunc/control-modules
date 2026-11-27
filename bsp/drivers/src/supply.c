#include "bsp/supply.h"

#define DIVIDER_RATIO 11u  /* (100k + 10k) / 10k */
#define CMP_PLUS_IN   3u   /* CMP0_IN3 = PTE8 = KL30_MON */
#define SETTLE_US     8u   /* DAC + comparator settling per step (high-speed mode) */

void bsp_supply_init(void)
{
    bsp_clock_enable(PCC_CMP0_INDEX, BSP_PCS_NONE);
    /* plus input = analog mux IN3, minus input = 8-bit DAC */
    IP_CMP0->C1 = CMP_C1_DACEN_MASK | CMP_C1_VRSEL(BSP_SUPPLY_DAC_VRSEL) |
                  CMP_C1_PSEL(CMP_PLUS_IN) | CMP_C1_INPSEL(1u) | CMP_C1_INNSEL(0u) |
                  CMP_C1_VOSEL(0x80u);
    IP_CMP0->C0 = CMP_C0_EN_MASK | CMP_C0_PMODE_MASK; /* enabled, high-speed, no filter */
}

uint32_t bsp_supply_measure_mv(void)
{
    uint32_t code = 0u;
    for (int bit = 7; bit >= 0; bit--) {
        const uint32_t trial = code | (1u << (uint32_t)bit);
        IP_CMP0->C1 = (IP_CMP0->C1 & ~CMP_C1_VOSEL_MASK) | CMP_C1_VOSEL(trial);
        bsp_delay_us(SETTLE_US);
        if ((IP_CMP0->C0 & CMP_C0_COUT_MASK) != 0u) { /* input above DAC */
            code = trial;
        }
    }
    /* DAC out = Vref * (VOSEL + 1) / 256; take the middle of the LSB */
    const uint32_t mon_mv = (BSP_SUPPLY_DAC_REF_MV * (2u * code + 3u)) / 512u;
    return mon_mv * DIVIDER_RATIO;
}

bsp_supply_state_t bsp_supply_classify(uint32_t mv, bool *system_24v)
{
    const bool is24 = mv > 17000u;
    if (system_24v != NULL) {
        *system_24v = is24;
    }
    if (is24) {
        return (mv < 18000u) ? BSP_SUPPLY_UNDERVOLTAGE : (mv > 32000u) ? BSP_SUPPLY_OVERVOLTAGE : BSP_SUPPLY_OK;
    }
    return (mv < 9000u) ? BSP_SUPPLY_UNDERVOLTAGE : (mv > 16000u) ? BSP_SUPPLY_OVERVOLTAGE : BSP_SUPPLY_OK;
}
