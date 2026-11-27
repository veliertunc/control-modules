/*
 * S32K148 platform layer shared by every truck-body module.
 *
 * Clock plan (16 MHz crystal on SOSC, see hardware McuCore block):
 *   SPLL VCO 320 MHz -> SPLL_CLK 160 MHz
 *   RUN mode: CORE/SYS 80 MHz, BUS 40 MHz, FLASH/SLOW 26.67 MHz
 *   SPLLDIV1 80 MHz, SPLLDIV2 40 MHz, SOSCDIV2 16 MHz, FIRCDIV2 48 MHz, SIRCDIV2 8 MHz
 * SOSC and SPLL clock monitors are enabled with reset-on-loss (safety mechanism).
 */
#ifndef BSP_PLATFORM_H
#define BSP_PLATFORM_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#include "fsl_device_registers.h" /* S32K148.h (RTD) + MCUXpresso aliases + CMSIS core_cm4.h */

#ifdef __cplusplus
extern "C" {
#endif

/* ------------------------------------------------------------------ clocks */
#define BSP_SOSC_HZ      16000000u
#define BSP_CORE_HZ      80000000u
#define BSP_BUS_HZ       40000000u
#define BSP_SLOW_HZ      26666667u
#define BSP_SPLLDIV1_HZ  80000000u
#define BSP_SPLLDIV2_HZ  40000000u
#define BSP_SOSCDIV2_HZ  16000000u
#define BSP_FIRCDIV2_HZ  48000000u
#define BSP_SIRCDIV2_HZ   8000000u

/* PCC peripheral clock source selection (PCC_PCCn[PCS]) */
typedef enum {
    BSP_PCS_NONE = 0,
    BSP_PCS_SOSCDIV2 = 1,
    BSP_PCS_SIRCDIV2 = 2,
    BSP_PCS_FIRCDIV2 = 3,
    BSP_PCS_SPLLDIV2 = 6,
} bsp_pcs_t;

/** Configure SOSC + SPLL and switch RUN mode to 80 MHz. Returns false if the
 *  crystal or PLL did not start; the core then keeps running from FIRC 48 MHz
 *  and bsp_clock_degraded() reports it. */
bool bsp_clock_init(void);
bool bsp_clock_degraded(void);
uint32_t bsp_core_hz(void);

/** Enable a peripheral clock gate, with functional clock source `pcs`
 *  (BSP_PCS_NONE for peripherals without a functional clock). */
void bsp_clock_enable(uint32_t pcc_index, bsp_pcs_t pcs);

/* --------------------------------------------------------------- time base */
void bsp_tick_init(void);               /* SysTick, 1 ms */
uint32_t bsp_millis(void);
void bsp_delay_ms(uint32_t ms);
void bsp_delay_us(uint32_t us);         /* busy wait, core-clock based */

/* ------------------------------------------------------------ reset cause */
typedef enum {
    BSP_RESET_POWER_ON   = 1u << 0,
    BSP_RESET_PIN        = 1u << 1,     /* external: TPS3850 RESET_N or debugger */
    BSP_RESET_WDOG       = 1u << 2,     /* on-chip watchdog */
    BSP_RESET_LOSS_CLOCK = 1u << 3,     /* SOSC monitor */
    BSP_RESET_LOSS_LOCK  = 1u << 4,     /* SPLL monitor */
    BSP_RESET_LVD        = 1u << 5,
    BSP_RESET_SOFTWARE   = 1u << 6,
    BSP_RESET_LOCKUP     = 1u << 7,
    BSP_RESET_OTHER      = 1u << 8,
} bsp_reset_cause_t;

uint32_t bsp_reset_cause(void);         /* bitmask of bsp_reset_cause_t */

/* ------------------------------------------------------------ fault model */
typedef enum {
    BSP_FAULT_NONE = 0,
    BSP_FAULT_UNEXPECTED_IRQ,
    BSP_FAULT_HARDFAULT,
    BSP_FAULT_MAIN_RETURNED,
    BSP_FAULT_CLOCK,
    BSP_FAULT_FLASH_CRC,
    BSP_FAULT_RAM_TEST,
    BSP_FAULT_EXT_WATCHDOG,
    BSP_FAULT_SUPPLY,
    BSP_FAULT_ASSERT,
    BSP_FAULT_COMMANDED,      /* safe state requested over CAN */
} bsp_fault_t;

/** Board hook: drive every output to its safe state (inputs passive, CAN
 *  transceivers in standby, backlight off). Must not use interrupts or the
 *  clock tree; called from fault context. Provided by each board. */
void board_enter_safe_state(void);

/** Record the fault in a no-init RAM word, enter the safe state and stop
 *  kicking the watchdogs so that the external supervisor resets the MCU. */
__attribute__((noreturn)) void bsp_fault_handler(bsp_fault_t fault);

/** Fault recorded before the last reset (BSP_FAULT_NONE if none). */
bsp_fault_t bsp_last_fault(void);

#define BSP_ASSERT(c) do { if (!(c)) { bsp_fault_handler(BSP_FAULT_ASSERT); } } while (0)

/* ------------------------------------------------- interrupt handlers */
/* Weak defaults in startup.c route to bsp_fault_handler(); drivers override. */
void SysTick_Handler(void);
void HardFault_Handler(void);
void WDOG_EWM_IRQHandler(void);
void LPUART2_RxTx_IRQHandler(void);
void CAN0_ORed_0_15_MB_IRQHandler(void);
void CAN1_ORed_0_15_MB_IRQHandler(void);
void CAN2_ORed_0_15_MB_IRQHandler(void);

/* ------------------------------------------------------ on-chip watchdog */
/** Arm the on-chip WDOG (LPO 128 kHz). The configuration is locked until the
 *  next reset. timeout_ms 1..500. The external window watchdog (TPS3850) is
 *  board hardware: see board_common.h. */
void bsp_wdog_init(uint32_t timeout_ms);
void bsp_wdog_kick(void);

/* ----------------------------------------------------------- integrity */
/** CRC-32 (IEEE 802.3, reflected, init/xorout 0xFFFFFFFF) on the CRC unit. */
uint32_t bsp_crc32(const void *data, size_t len);
/** CRC-32 over the application flash image (vectors .. end of .data load
 *  image) compared against the value the build patches into
 *  g_bsp_image_crc. Returns true if equal or if no CRC was patched (0xFFFFFFFF). */
bool bsp_flash_selftest(void);

#ifdef __cplusplus
}
#endif

#endif /* BSP_PLATFORM_H */
