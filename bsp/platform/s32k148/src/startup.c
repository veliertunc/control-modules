/*
 * S32K148 startup: vector table, flash configuration field, reset handler.
 *
 * Reset sequence:
 *   1. (asm) disable the on-chip WDOG, leaving it re-configurable so that
 *      bsp_wdog_init() can arm it later with the application timeout
 *   2. (asm) write every word of SRAM_L and SRAM_U: both are ECC protected and
 *      reading a never-written word raises an uncorrectable ECC fault
 *   3. (asm) set MSP, then (C) copy .data, enable the FPU, set VTOR, run
 *      constructors and call main()
 */
#include <stdint.h>
#include "bsp/platform.h"

extern uint32_t __etext, __data_start__, __data_end__;
extern uint32_t __stack_top__;
extern void (*__init_array_start[])(void);
extern void (*__init_array_end[])(void);

int main(void);
void Reset_Handler(void);

/* Unused / unexpected interrupts end in the BSP fault handler (safe state). */
void Default_Handler(void);
void Default_Handler(void)
{
    bsp_fault_handler(BSP_FAULT_UNEXPECTED_IRQ);
}

#define WEAK_ALIAS __attribute__((weak, alias("Default_Handler")))
void NMI_Handler(void) WEAK_ALIAS;
void HardFault_Handler(void) WEAK_ALIAS;
void MemManage_Handler(void) WEAK_ALIAS;
void BusFault_Handler(void) WEAK_ALIAS;
void UsageFault_Handler(void) WEAK_ALIAS;
void SVC_Handler(void) WEAK_ALIAS;
void DebugMon_Handler(void) WEAK_ALIAS;
void PendSV_Handler(void) WEAK_ALIAS;
void SysTick_Handler(void) WEAK_ALIAS;
void WDOG_EWM_IRQHandler(void) WEAK_ALIAS;
void LPUART2_RxTx_IRQHandler(void) WEAK_ALIAS;
void CAN0_ORed_0_15_MB_IRQHandler(void) WEAK_ALIAS;
void CAN1_ORed_0_15_MB_IRQHandler(void) WEAK_ALIAS;
void CAN2_ORed_0_15_MB_IRQHandler(void) WEAK_ALIAS;

typedef void (*vector_t)(void);

#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Woverride-init" /* range default, then specific entries */
__attribute__((section(".isr_vector"), used))
const vector_t g_vectors[NUMBER_OF_INT_VECTORS] = {
    [0 ... NUMBER_OF_INT_VECTORS - 1] = Default_Handler,
    [0] = (vector_t)&__stack_top__,
    [1] = Reset_Handler,
    [2] = NMI_Handler,
    [3] = HardFault_Handler,
    [4] = MemManage_Handler,
    [5] = BusFault_Handler,
    [6] = UsageFault_Handler,
    [7] = 0, [8] = 0, [9] = 0, [10] = 0, [13] = 0, /* reserved */
    [11] = SVC_Handler,
    [12] = DebugMon_Handler,
    [14] = PendSV_Handler,
    [15] = SysTick_Handler,
    [16 + WDOG_EWM_IRQn] = WDOG_EWM_IRQHandler,
    [16 + LPUART2_RxTx_IRQn] = LPUART2_RxTx_IRQHandler,
    [16 + CAN0_ORed_0_15_MB_IRQn] = CAN0_ORed_0_15_MB_IRQHandler,
    [16 + CAN1_ORed_0_15_MB_IRQn] = CAN1_ORed_0_15_MB_IRQHandler,
    [16 + CAN2_ORed_0_15_MB_IRQn] = CAN2_ORed_0_15_MB_IRQHandler,
};
#pragma GCC diagnostic pop

/* Flash configuration field @0x400: backdoor key (8 B), FPROT (all
 * unprotected), FSEC = 0xFE (unsecured), FOPT = 0x7F, FEPROT = FDPROT = 0xFF.
 * Production: secure the device (FSEC) per the security concept. */
__attribute__((section(".flash_config"), used))
const uint32_t g_flash_config[4] = { 0xFFFFFFFFu, 0xFFFFFFFFu, 0xFFFFFFFFu, 0xFFFF7FFEu };

__attribute__((noreturn, used)) void reset_c(void);

__attribute__((naked, noreturn)) void Reset_Handler(void)
{
    __asm volatile(
        "cpsid i                    \n"
        /* WDOG (0x40052000): unlock, TOVAL = max, CS = UPDATE | CLK=LPO | CMD32EN (disabled) */
        "ldr   r0, =0x40052000      \n"
        "ldr   r1, =0xD928C520      \n"
        "str   r1, [r0, #4]         \n"
        "ldr   r1, =0xFFFF          \n"
        "str   r1, [r0, #8]         \n"
        "ldr   r1, =0x2120          \n"
        "str   r1, [r0, #0]         \n"
        /* ECC initialisation of SRAM_L and SRAM_U. .noinit (fault record) is
         * kept on warm resets and only cleared after POR / LVD (RCM->SRS). */
        "ldr   r0, =0x4007F008      \n" /* RCM->SRS */
        "ldr   r0, [r0]             \n"
        "ldr   r3, =__noinit_start__\n"
        "tst   r0, #0x82            \n" /* POR | LVD */
        "it    ne                   \n"
        "ldrne r3, =__sram_u_end__  \n"
        "movs  r1, #0               \n"
        "ldr   r2, =__sram_l_start__\n"
        "ldr   r0, =__sram_l_end__  \n"
        "1: cmp r2, r0              \n"
        "bhs   2f                   \n"
        "str   r1, [r2], #4         \n"
        "b     1b                   \n"
        "2: ldr r2, =__sram_u_start__\n"
        "3: cmp r2, r3              \n"
        "bhs   4f                   \n"
        "str   r1, [r2], #4         \n"
        "b     3b                   \n"
        "4: ldr r0, =__stack_top__  \n"
        "msr   msp, r0              \n"
        "b     reset_c              \n");
}

void reset_c(void)
{
    const uint32_t *src = &__etext;
    for (uint32_t *dst = &__data_start__; dst < &__data_end__;) {
        *dst++ = *src++;
    }

    SCB->CPACR |= (3UL << 20) | (3UL << 22); /* FPU: CP10/CP11 full access */
    __DSB();
    __ISB();
    SCB->VTOR = (uint32_t)(uintptr_t)g_vectors;

    for (void (**f)(void) = __init_array_start; f < __init_array_end; ++f) {
        (*f)();
    }
    __enable_irq();
    (void)main();
    bsp_fault_handler(BSP_FAULT_MAIN_RETURNED);
}
