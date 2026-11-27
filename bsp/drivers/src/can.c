#include "bsp/can.h"

#include <string.h>

#include "fsl_flexcan.h"

#define RX_STD_FIRST 0u
#define RX_STD_LAST  2u
#define RX_EXT_FIRST 3u
#define RX_EXT_LAST  4u
#define TX_FIRST     5u
#define TX_LAST      6u
#define MB_COUNT     7u

typedef struct {
    const bsp_can_hw_t *hw;
    uint32_t rx_overruns;
    bool ready;
} can_state_t;

static can_state_t s_can[BSP_CAN_MAX_CHANNELS];

static const uint8_t k_dlc_len[16] = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64 };

uint8_t bsp_can_fd_len(uint8_t len)
{
    for (uint8_t dlc = 0; dlc < 16u; dlc++) {
        if (k_dlc_len[dlc] >= len) {
            return k_dlc_len[dlc];
        }
    }
    return 64u;
}

static uint8_t len_to_dlc(uint8_t len)
{
    for (uint8_t dlc = 0; dlc < 16u; dlc++) {
        if (k_dlc_len[dlc] >= len) {
            return dlc;
        }
    }
    return 15u;
}

static void rx_mb_setup(CAN_Type *base, uint8_t first, uint8_t last, flexcan_frame_format_t fmt)
{
    flexcan_rx_mb_config_t rx = {
        .id = 0u,
        .format = fmt,
        .type = kFLEXCAN_FrameTypeData,
    };
    for (uint8_t mb = first; mb <= last; mb++) {
        FLEXCAN_SetFDRxMbConfig(base, mb, &rx, true);
    }
}

bool bsp_can_init(uint8_t ch, const bsp_can_hw_t *hw, const bsp_can_config_t *cfg)
{
    if (ch >= BSP_CAN_MAX_CHANNELS || hw == NULL || cfg == NULL) {
        return false;
    }
    can_state_t *s = &s_can[ch];
    memset(s, 0, sizeof *s);
    s->hw = hw;

    bsp_gpio_write(hw->enable_pin, false); /* transceiver in standby while configuring */
    bsp_clock_enable(hw->pcc_index, BSP_PCS_NONE);

    flexcan_config_t fc;
    FLEXCAN_GetDefaultConfig(&fc);
    fc.clkSrc = kFLEXCAN_ClkSrc1; /* peripheral clock = SYS_CLK 80 MHz */
    fc.bitRate = cfg->nominal_bps;
    fc.bitRateFD = cfg->data_bps;
    fc.maxMbNum = MB_COUNT;
    fc.enableListenOnlyMode = cfg->listen_only;
    fc.disableSelfReception = true;
    fc.enableIndividMask = false;

    flexcan_timing_config_t timing;
    memset(&timing, 0, sizeof timing);
    if (!FLEXCAN_FDCalculateImprovedTimingValues(hw->base, fc.bitRate, fc.bitRateFD, BSP_CORE_HZ, &timing)) {
        return false;
    }
    memcpy(&fc.timingConfig, &timing, sizeof timing);

    /* bit-rate switching only when the data phase is faster than arbitration */
    FLEXCAN_FDInit(hw->base, &fc, BSP_CORE_HZ, kFLEXCAN_64BperMB, cfg->data_bps > cfg->nominal_bps);

    /* accept everything; filtering is done by the protocol layer */
    FLEXCAN_SetRxMbGlobalMask(hw->base, 0u);
    rx_mb_setup(hw->base, RX_STD_FIRST, RX_STD_LAST, kFLEXCAN_FrameFormatStandard);
    rx_mb_setup(hw->base, RX_EXT_FIRST, RX_EXT_LAST, kFLEXCAN_FrameFormatExtend);
    for (uint8_t mb = TX_FIRST; mb <= TX_LAST; mb++) {
        FLEXCAN_SetFDTxMbConfig(hw->base, mb, true);
    }
    s->ready = true;
    return true;
}

void bsp_can_set_active(uint8_t ch, bool active)
{
    if (ch < BSP_CAN_MAX_CHANNELS && s_can[ch].ready) {
        bsp_gpio_write(s_can[ch].hw->enable_pin, active);
    }
}

bool bsp_can_send(uint8_t ch, const bsp_can_frame_t *frame)
{
    if (ch >= BSP_CAN_MAX_CHANNELS || !s_can[ch].ready || frame == NULL) {
        return false;
    }
    if (frame->len > (frame->fd ? 64u : 8u)) {
        return false;
    }
    flexcan_fd_frame_t f;
    memset(&f, 0, sizeof f);
    f.format = frame->extended ? (uint32_t)kFLEXCAN_FrameFormatExtend : (uint32_t)kFLEXCAN_FrameFormatStandard;
    f.type = (uint32_t)kFLEXCAN_FrameTypeData;
    f.id = frame->extended ? FLEXCAN_ID_EXT(frame->id) : FLEXCAN_ID_STD(frame->id);
    f.length = len_to_dlc(frame->len);
    f.edl = frame->fd ? 1u : 0u;
    f.brs = (frame->fd && frame->brs) ? 1u : 0u;
    /* FlexCAN stores payload big-endian within each 32-bit word */
    const uint8_t n = k_dlc_len[f.length];
    for (uint8_t i = 0; i < n; i++) {
        const uint8_t b = (i < frame->len) ? frame->data[i] : 0xCCu; /* CAN FD padding */
        f.dataWord[i / 4u] |= (uint32_t)b << (24u - 8u * (i % 4u));
    }

    CAN_Type *base = s_can[ch].hw->base;
    for (uint8_t mb = TX_FIRST; mb <= TX_LAST; mb++) {
        if (FLEXCAN_WriteFDTxMb(base, mb, &f) == kStatus_Success) {
            return true;
        }
    }
    return false;
}

bool bsp_can_receive(uint8_t ch, bsp_can_frame_t *frame)
{
    if (ch >= BSP_CAN_MAX_CHANNELS || !s_can[ch].ready || frame == NULL) {
        return false;
    }
    CAN_Type *base = s_can[ch].hw->base;
    for (uint8_t mb = RX_STD_FIRST; mb <= RX_EXT_LAST; mb++) {
        const uint32_t mask = 1u << mb;
        if (FLEXCAN_GetMbStatusFlags(base, mask) == 0u) {
            continue;
        }
        flexcan_fd_frame_t f;
        const status_t st = FLEXCAN_ReadFDRxMb(base, mb, &f);
        FLEXCAN_ClearMbStatusFlags(base, mask);
        if (st == kStatus_FLEXCAN_RxOverflow) {
            s_can[ch].rx_overruns++;
        } else if (st != kStatus_Success) {
            continue;
        }
        frame->extended = (f.format == (uint32_t)kFLEXCAN_FrameFormatExtend);
        frame->id = frame->extended ? (f.id & 0x1FFFFFFFu) : ((f.id >> CAN_ID_STD_SHIFT) & 0x7FFu);
        frame->fd = (f.edl != 0u);
        frame->brs = (f.brs != 0u);
        frame->len = k_dlc_len[f.length & 0xFu];
        if (!frame->fd && frame->len > 8u) {
            frame->len = 8u;
        }
        for (uint8_t i = 0; i < frame->len; i++) {
            frame->data[i] = (uint8_t)(f.dataWord[i / 4u] >> (24u - 8u * (i % 4u)));
        }
        return true;
    }
    return false;
}

bsp_can_status_t bsp_can_status(uint8_t ch)
{
    bsp_can_status_t st;
    memset(&st, 0, sizeof st);
    if (ch >= BSP_CAN_MAX_CHANNELS || !s_can[ch].ready) {
        st.bus_off = true;
        return st;
    }
    CAN_Type *base = s_can[ch].hw->base;
    FLEXCAN_GetBusErrCount(base, &st.tx_errors, &st.rx_errors);
    const uint32_t esr1 = base->ESR1;
    const uint32_t fltconf = (esr1 & CAN_ESR1_FLTCONF_MASK) >> CAN_ESR1_FLTCONF_SHIFT;
    st.error_passive = (fltconf == 1u);
    st.bus_off = (fltconf >= 2u);
    st.rx_overruns = s_can[ch].rx_overruns;
    return st;
}
