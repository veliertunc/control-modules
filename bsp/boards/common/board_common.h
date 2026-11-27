/*
 * Hardware shared by every board (McuCore, Supervisor, Eeprom, CAN0 blocks of
 * the tscircuit design) and the board API each family implements.
 *
 * Per-board configuration comes from board_config.h in the board directory:
 *   BOARD_NAME, BOARD_FAMILY_{SLAVE,MASTER,DISPLAY}, BOARD_INPUT_COUNT,
 *   BOARD_CAN_COUNT, BOARD_HAS_RS232, BOARD_DISPLAY_PANEL, BOARD_DISPLAY_TOUCH
 */
#ifndef BOARD_COMMON_H
#define BOARD_COMMON_H

#include "board_config.h"
#include "bsp/can.h"
#include "bsp/eeprom.h"
#include "bsp/inputs.h"
#include "bsp/pin.h"
#include "bsp/platform.h"

#ifdef __cplusplus
extern "C" {
#endif

/* ---------------------------------------------- McuCore / Supervisor pins */
#define PIN_WDI        BSP_PIN('B', 17, 1) /* TPS3850 WDI, falling edge = kick */
#define PIN_WDO_N      BSP_PIN('E',  1, 1) /* TPS3850 WDO_N read-back (pulled up) */
#define PIN_PG_5V      BSP_PIN('A', 11, 1) /* 5 V buck PGOOD */
#define PIN_LED_STAT   BSP_PIN('E',  0, 1) /* green */
#define PIN_LED_FAULT  BSP_PIN('A',  9, 1) /* red */
#define PIN_EE_WC_N    BSP_PIN('A', 14, 1) /* EEPROM write control, idle high */
#define PIN_CAN0_EN    BSP_PIN('A', 17, 1)

/** External window watchdog (TPS3850H01-Q1) service period. The kick rate
 *  must lie inside the window set by C_CWD = 3.3 nF and SET0/SET1 on the
 *  board: VERIFY against the TPS3850 timing table (docs/VERIFICATION.md D). */
#ifndef BSP_EXTWD_PERIOD_MS
#define BSP_EXTWD_PERIOD_MS 20u
#endif

/* ------------------------------------------------------------- versions */
#define BSP_VERSION_MAJOR 0u
#define BSP_VERSION_MINOR 1u

/* EEPROM record slots used by the BSP */
#define BOARD_EE_SLOT_IDENTITY   0u  /* serial number, HW revision (end-of-line) */
#define BOARD_EE_SLOT_INPUT_CFG  1u  /* channel modes 1..16 */
#define BOARD_EE_SLOT_INPUT_CFG2 2u  /* channel modes 17..32 */
#define BOARD_EE_SLOT_CAN_CFG    3u  /* bit rates, node address override */

/* ------------------------------------------------------ shared hardware */
extern const bsp_eeprom_hw_t board_eeprom_hw;
extern const bsp_can_hw_t board_can_hw[BOARD_CAN_COUNT];
extern const bsp_input_hw_t board_input_hw[32];
extern const bsp_pin_cfg_t board_input_pins[32][3];

/** Clocks, common pins, time base, CAN/EEPROM pins. Returns false if the
 *  crystal/PLL failed (the board then runs degraded on FIRC). */
bool board_common_init(const bsp_pin_cfg_t *family_pins, size_t family_count);

void board_extwd_kick(void);
bool board_extwd_ok(void);
void board_led_status(bool on);
void board_led_fault(bool on);
bool board_pg_5v_ok(void);

/* ------------------------------------------- implemented per family */
/** Complete board bring-up (calls board_common_init()). */
bool board_init(void);
/** Node address from the harness-coded address pins (0..7 slave, 0..3 display, 0 master). */
uint8_t board_node_address(void);
/* void board_enter_safe_state(void);  declared in bsp/platform.h */

#ifdef __cplusplus
}
#endif

#endif /* BOARD_COMMON_H */
