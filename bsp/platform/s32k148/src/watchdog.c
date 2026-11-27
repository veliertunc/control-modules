/* On-chip WDOG (WDOG32 IP) through the MCUXpresso driver. */
#include "bsp/platform.h"
#include "fsl_wdog32.h"

#define LPO_HZ 128000u

void bsp_wdog_init(uint32_t timeout_ms)
{
    if (timeout_ms == 0u) { timeout_ms = 1u; }
    if (timeout_ms > 500u) { timeout_ms = 500u; }

    wdog32_config_t cfg;
    WDOG32_GetDefaultConfig(&cfg);
    cfg.enableWdog32 = true;
    cfg.clockSource = kWDOG32_ClockSource1; /* LPO 128 kHz */
    cfg.prescaler = kWDOG32_ClockPrescalerDivide1;
    cfg.timeoutValue = (uint16_t)((timeout_ms * LPO_HZ) / 1000u);
    cfg.enableUpdate = false;  /* lock the configuration until reset */
    cfg.enableInterrupt = false;
    cfg.enableWindowMode = false;
    (void)WDOG32_Init(IP_WDOG, &cfg);
}

void bsp_wdog_kick(void)
{
    WDOG32_Refresh(IP_WDOG);
}
