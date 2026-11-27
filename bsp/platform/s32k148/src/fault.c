/*
 * Fault handling: record, enter the safe state, wait for the watchdog reset.
 *
 * The record lives in .noinit and survives warm resets (see startup.c), so the
 * application can report the previous fault (e.g. as a CAN DTC) after reboot.
 */
#include "bsp/platform.h"

#define FAULT_MAGIC 0xFA017EC7u

typedef struct {
    uint32_t magic;
    uint32_t fault;
    uint32_t pc;
    uint32_t count;
} fault_record_t;

__attribute__((section(".noinit"))) static volatile fault_record_t s_record;
static bsp_fault_t s_last = BSP_FAULT_NONE;
static bool s_last_read;

bsp_fault_t bsp_last_fault(void)
{
    if (!s_last_read) {
        s_last_read = true;
        if (s_record.magic == FAULT_MAGIC) {
            s_last = (bsp_fault_t)s_record.fault;
        }
        s_record.magic = 0u;
    }
    return s_last;
}

static __attribute__((noreturn)) void fault_stop(bsp_fault_t fault, uint32_t pc)
{
    __disable_irq();
    s_record.fault = (uint32_t)fault;
    s_record.pc = pc;
    s_record.count = s_record.count + 1u;
    s_record.magic = FAULT_MAGIC;
    board_enter_safe_state();
    /* No watchdog service from here on: the on-chip WDOG (if armed) or the
     * TPS3850 window watchdog resets the MCU. */
    for (;;) {
        __NOP();
    }
}

void bsp_fault_handler(bsp_fault_t fault)
{
    fault_stop(fault, (uint32_t)(uintptr_t)__builtin_return_address(0));
}

/* HardFault: take the stacked PC from the active stack frame. */
void HardFault_Handler(void) __attribute__((naked));
void HardFault_Handler(void)
{
    __asm volatile(
        "tst   lr, #4      \n"
        "ite   eq          \n"
        "mrseq r0, msp     \n"
        "mrsne r0, psp     \n"
        "ldr   r0, [r0, #24]\n"
        "b     hardfault_c \n");
}

__attribute__((used, noreturn)) void hardfault_c(uint32_t pc);
void hardfault_c(uint32_t pc)
{
    fault_stop(BSP_FAULT_HARDFAULT, pc);
}
