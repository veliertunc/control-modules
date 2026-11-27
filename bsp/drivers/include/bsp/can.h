/*
 * CAN FD channel: FlexCAN (MCUXpresso driver) + TCAN1044AV-Q1 transceiver.
 *
 * Hardware (CanChannel block): the transceiver STB pin is NAND(WDO_N, CANx_EN).
 * It can only leave standby while firmware drives CANx_EN high AND the external
 * window watchdog is healthy, so a node whose software stops serving the
 * watchdog goes bus-silent in hardware (no babbling idiot).
 *
 * Message buffers (64-byte payload => 7 MBs per instance):
 *   MB0..MB2 receive standard IDs, MB3..MB4 receive extended IDs (accept all),
 *   MB5..MB6 transmit.
 */
#ifndef BSP_CAN_H
#define BSP_CAN_H

#include "bsp/pin.h"

#ifdef __cplusplus
extern "C" {
#endif

#define BSP_CAN_MAX_CHANNELS 3u

/** Board wiring of one channel. */
typedef struct {
    CAN_Type *base;       /* IP_FLEXCAN0..2 */
    uint32_t pcc_index;   /* PCC_FlexCANx_INDEX */
    bsp_pin_t enable_pin; /* CANx_EN (GPIO output, high = transceiver may leave standby) */
} bsp_can_hw_t;

typedef struct {
    uint32_t nominal_bps; /* arbitration phase, e.g. 500000 or 250000 */
    uint32_t data_bps;    /* data phase for FD frames with BRS, e.g. 2000000 */
    bool listen_only;
} bsp_can_config_t;

typedef struct {
    uint32_t id;
    bool extended;
    bool fd;   /* CAN FD frame (EDL) */
    bool brs;  /* bit-rate switch (FD only) */
    uint8_t len;  /* payload bytes: 0..8, FD: 0..8,12,16,20,24,32,48,64 */
    uint8_t data[64];
} bsp_can_frame_t;

typedef struct {
    uint8_t tx_errors;
    uint8_t rx_errors;
    bool bus_off;
    bool error_passive;
    uint32_t rx_overruns;
} bsp_can_status_t;

bool bsp_can_init(uint8_t ch, const bsp_can_hw_t *hw, const bsp_can_config_t *cfg);
/** Drive CANx_EN. The transceiver only leaves standby if WDO_N is also high. */
void bsp_can_set_active(uint8_t ch, bool active);
/** Queue a frame in a free TX MB. Returns false if both TX MBs are busy. */
bool bsp_can_send(uint8_t ch, const bsp_can_frame_t *frame);
/** Fetch one received frame, if any. */
bool bsp_can_receive(uint8_t ch, bsp_can_frame_t *frame);
bsp_can_status_t bsp_can_status(uint8_t ch);

/** Round a payload length up to the next valid CAN FD length. */
uint8_t bsp_can_fd_len(uint8_t len);

#ifdef __cplusplus
}
#endif

#endif /* BSP_CAN_H */
