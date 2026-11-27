/*
 * Start-up sequence and CAN protocol shared by the example applications.
 *
 * CAN identifiers (11-bit, CAN FD with bit-rate switch, 500 kbit/s / 2 Mbit/s):
 *   0x080            master: emergency / safe-state command (DLC 1: 0x01 = all outputs safe)
 *   0x180 + node     slave:  input values, 32 x int16 LE (10 mV units, or uA in 4-20 mA mode)
 *   0x280 + node     slave:  32 x status byte (bsp_input_status_t) + 4-byte digital bitmap
 *   0x380 + node     display: touch event (x, y as uint16 LE, 0xFFFF = released)
 *   0x580 + node     reply to a configuration request
 *   0x600 + node     configuration request: [0x01, channel, mode, on_mv LE16, off_mv LE16, debounce_ms]
 *   0x700 + node     heartbeat (100 ms): [state, reset cause LE16, last fault, KL30 mV/100, fault flags]
 * Node ids: master 0x01, slaves 0x10 + address, displays 0x20 + address.
 */
#ifndef APP_COMMON_H
#define APP_COMMON_H

#include "board_common.h"

#define CAN_ID_SAFE_STATE  0x080u
#define CAN_ID_INPUTS      0x180u
#define CAN_ID_STATUS      0x280u
#define CAN_ID_TOUCH       0x380u
#define CAN_ID_CFG_REPLY   0x580u
#define CAN_ID_CFG_REQUEST 0x600u
#define CAN_ID_HEARTBEAT   0x700u

#define NODE_MASTER        0x01u
#define NODE_SLAVE_BASE    0x10u
#define NODE_DISPLAY_BASE  0x20u

enum {
    APP_STATE_STARTUP = 0,
    APP_STATE_RUN = 1,
    APP_STATE_DEGRADED = 2, /* running with a detected, tolerated fault */
};

enum {
    APP_FLAG_CLOCK_DEGRADED = 1u << 0,
    APP_FLAG_SUPPLY         = 1u << 1,
    APP_FLAG_EXT_WATCHDOG   = 1u << 2,
    APP_FLAG_EEPROM         = 1u << 3,
    APP_FLAG_INPUT_FAULT    = 1u << 4,
    APP_FLAG_CAN_BUS_OFF    = 1u << 5,
    APP_FLAG_DISPLAY        = 1u << 6,
};

typedef struct {
    uint8_t node_id;
    uint8_t state;
    uint8_t flags;
    uint32_t reset_cause;
    bsp_fault_t last_fault;
    uint32_t kl30_mv;
    bool system_24v;
} app_status_t;

extern app_status_t g_app;

/** Board init + start-up self tests (flash CRC, clock, supervisor) + watchdogs.
 *  Faults that make operation unsafe end in bsp_fault_handler(). */
void app_startup(uint8_t node_base);
/** Service both watchdogs; call from the main loop at least every 10 ms. */
void app_service_watchdogs(uint32_t now_ms);
/** Heartbeat on `can_ch` every 100 ms, supply check every 50 ms. */
void app_periodic(uint8_t can_ch, uint32_t now_ms);
bool app_send(uint8_t can_ch, uint32_t id, const void *data, uint8_t len);

#endif /* APP_COMMON_H */
