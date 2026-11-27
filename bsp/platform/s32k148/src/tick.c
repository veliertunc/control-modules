#include "bsp/platform.h"

static volatile uint32_t s_ms;

void SysTick_Handler(void)
{
    s_ms++;
}

void bsp_tick_init(void)
{
    (void)SysTick_Config(bsp_core_hz() / 1000u);
    NVIC_SetPriority(SysTick_IRQn, 2u);
}

uint32_t bsp_millis(void)
{
    return s_ms;
}

void bsp_delay_ms(uint32_t ms)
{
    const uint32_t start = s_ms;
    while ((uint32_t)(s_ms - start) < ms) {
        __WFI();
    }
}

void bsp_delay_us(uint32_t us)
{
    /* SysTick counts down at the core clock; measure elapsed ticks across reloads */
    const uint32_t load = SysTick->LOAD + 1u;
    uint32_t remaining = us * (bsp_core_hz() / 1000000u);
    uint32_t last = SysTick->VAL;
    while (remaining > 0u) {
        const uint32_t now = SysTick->VAL;
        const uint32_t elapsed = (last >= now) ? (last - now) : (last + load - now);
        remaining = (elapsed >= remaining) ? 0u : remaining - elapsed;
        last = now;
    }
}
