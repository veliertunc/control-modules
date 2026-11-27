/*
 * SCG clock configuration: SOSC 16 MHz crystal -> SPLL -> 80 MHz RUN mode.
 * Register sequence per S32K1xx Reference Manual, "Clock configuration" and
 * the SCG chapter.
 */
#include "bsp/platform.h"

#define CLOCK_TIMEOUT 2000000u /* polling iterations, >> worst-case start-up */

static bool s_degraded = true;
static uint32_t s_core_hz = 48000000u; /* FIRC after reset */

static bool wait_set(volatile uint32_t *reg, uint32_t mask)
{
    for (uint32_t i = 0; i < CLOCK_TIMEOUT; i++) {
        if ((*reg & mask) != 0u) {
            return true;
        }
    }
    return false;
}

bool bsp_clock_init(void)
{
    /* Asynchronous dividers for peripherals (functional clocks) */
    IP_SCG->FIRCDIV = SCG_FIRCDIV_FIRCDIV1(1u) | SCG_FIRCDIV_FIRCDIV2(1u); /* 48 MHz */
    IP_SCG->SIRCDIV = SCG_SIRCDIV_SIRCDIV1(1u) | SCG_SIRCDIV_SIRCDIV2(1u); /* 8 MHz */

    /* SOSC: 16 MHz crystal, high range, internal oscillator (EREFS), low gain */
    if ((IP_SCG->SOSCCSR & SCG_SOSCCSR_LK_MASK) != 0u) {
        return false;
    }
    IP_SCG->SOSCCSR = 0u;
    IP_SCG->SOSCDIV = SCG_SOSCDIV_SOSCDIV1(1u) | SCG_SOSCDIV_SOSCDIV2(1u); /* 16 MHz */
    IP_SCG->SOSCCFG = SCG_SOSCCFG_RANGE(3u) | SCG_SOSCCFG_EREFS_MASK;
    IP_SCG->SOSCCSR = SCG_SOSCCSR_SOSCEN_MASK;
    if (!wait_set(&IP_SCG->SOSCCSR, SCG_SOSCCSR_SOSCVLD_MASK)) {
        IP_SCG->SOSCCSR = 0u;
        return false; /* stay on FIRC, degraded */
    }

    /* SPLL: 16 MHz / (PREDIV+1 = 2) * (MULT+16 = 40) = 320 MHz VCO, SPLL_CLK = 160 MHz */
    IP_SCG->SPLLCSR = 0u;
    IP_SCG->SPLLDIV = SCG_SPLLDIV_SPLLDIV1(2u) | SCG_SPLLDIV_SPLLDIV2(3u); /* /2 = 80, /4 = 40 MHz */
    IP_SCG->SPLLCFG = SCG_SPLLCFG_PREDIV(1u) | SCG_SPLLCFG_MULT(24u);
    IP_SCG->SPLLCSR = SCG_SPLLCSR_SPLLEN_MASK;
    if (!wait_set(&IP_SCG->SPLLCSR, SCG_SPLLCSR_SPLLVLD_MASK)) {
        IP_SCG->SPLLCSR = 0u;
        return false;
    }

    /* RUN: SPLL (SCS=6), CORE = 160/2 = 80 MHz, BUS = 80/2 = 40 MHz, SLOW = 80/3 = 26.67 MHz */
    IP_SCG->RCCR = SCG_RCCR_SCS(6u) | SCG_RCCR_DIVCORE(1u) | SCG_RCCR_DIVBUS(1u) | SCG_RCCR_DIVSLOW(2u);
    for (uint32_t i = 0; i < CLOCK_TIMEOUT; i++) {
        if (((IP_SCG->CSR & SCG_CSR_SCS_MASK) >> SCG_CSR_SCS_SHIFT) == 6u) {
            /* Clock monitors with reset on loss of crystal / loss of PLL lock.
             * The reset cause is reported by bsp_reset_cause(). */
            IP_SCG->SOSCCSR |= SCG_SOSCCSR_SOSCCM_MASK | SCG_SOSCCSR_SOSCCMRE_MASK;
            IP_SCG->SPLLCSR |= SCG_SPLLCSR_SPLLCM_MASK | SCG_SPLLCSR_SPLLCMRE_MASK;
            s_core_hz = BSP_CORE_HZ;
            s_degraded = false;
            return true;
        }
    }
    return false;
}

bool bsp_clock_degraded(void)
{
    return s_degraded;
}

uint32_t bsp_core_hz(void)
{
    return s_core_hz;
}

void bsp_clock_enable(uint32_t pcc_index, bsp_pcs_t pcs)
{
    volatile uint32_t *pcc = &IP_PCC->PCCn[pcc_index];
    *pcc &= ~PCC_PCCn_CGC_MASK; /* PCS may only change while the gate is off */
    if (pcs != BSP_PCS_NONE) {
        *pcc = (*pcc & ~PCC_PCCn_PCS_MASK) | PCC_PCCn_PCS((uint32_t)pcs);
    }
    *pcc |= PCC_PCCn_CGC_MASK;
}

uint32_t bsp_reset_cause(void)
{
    const uint32_t srs = IP_RCM->SRS;
    uint32_t c = 0u;
    if ((srs & RCM_SRS_POR_MASK) != 0u) { c |= BSP_RESET_POWER_ON; }
    if ((srs & RCM_SRS_PIN_MASK) != 0u) { c |= BSP_RESET_PIN; }
    if ((srs & RCM_SRS_WDOG_MASK) != 0u) { c |= BSP_RESET_WDOG; }
    if ((srs & RCM_SRS_LOC_MASK) != 0u) { c |= BSP_RESET_LOSS_CLOCK; }
    if ((srs & RCM_SRS_LOL_MASK) != 0u) { c |= BSP_RESET_LOSS_LOCK; }
    if ((srs & RCM_SRS_LVD_MASK) != 0u) { c |= BSP_RESET_LVD; }
    if ((srs & RCM_SRS_SW_MASK) != 0u) { c |= BSP_RESET_SOFTWARE; }
    if ((srs & RCM_SRS_LOCKUP_MASK) != 0u) { c |= BSP_RESET_LOCKUP; }
    if (c == 0u) { c = BSP_RESET_OTHER; }
    return c;
}
