#include "app_common.h"

#include <string.h>

#include "bsp/supply.h"

#define WDOG_TIMEOUT_MS 100u

app_status_t g_app;

static uint32_t s_last_kick, s_last_hb, s_last_supply;

void app_startup(uint8_t node_base)
{
    memset(&g_app, 0, sizeof g_app);
    g_app.state = APP_STATE_STARTUP;
    g_app.reset_cause = bsp_reset_cause();
    g_app.last_fault = bsp_last_fault();

    const bool clock_ok = board_init();
    if (!clock_ok) {
        g_app.flags |= APP_FLAG_CLOCK_DEGRADED;
    }

    /* SM: program flash integrity (CRC-32 patched in at build time) */
    if (!bsp_flash_selftest()) {
        bsp_fault_handler(BSP_FAULT_FLASH_CRC);
    }

    /* SM: the supervisor must report healthy after the first kicks. WDO_N
     * low here means the watchdog path (or its read-back) is broken, and
     * the CAN transceivers are gated off in hardware anyway. */
    board_extwd_kick();
    bsp_delay_ms(2u);
    board_extwd_kick();
    if (!board_extwd_ok()) {
        g_app.flags |= APP_FLAG_EXT_WATCHDOG;
    }

    g_app.kl30_mv = bsp_supply_measure_mv();
    if (bsp_supply_classify(g_app.kl30_mv, &g_app.system_24v) != BSP_SUPPLY_OK) {
        g_app.flags |= APP_FLAG_SUPPLY;
    }

    g_app.node_id = (uint8_t)(node_base + board_node_address());

    const bsp_can_config_t can_cfg = { .nominal_bps = 500000u, .data_bps = 2000000u, .listen_only = false };
    for (uint8_t ch = 0; ch < BOARD_CAN_COUNT; ch++) {
        if (bsp_can_init(ch, &board_can_hw[ch], &can_cfg)) {
            bsp_can_set_active(ch, true);
        }
    }

    bsp_wdog_init(WDOG_TIMEOUT_MS);
    g_app.state = (g_app.flags != 0u) ? APP_STATE_DEGRADED : APP_STATE_RUN;
    board_led_fault(g_app.flags != 0u);
}

void app_service_watchdogs(uint32_t now_ms)
{
    bsp_wdog_kick();
    if ((uint32_t)(now_ms - s_last_kick) >= BSP_EXTWD_PERIOD_MS) {
        s_last_kick = now_ms;
        board_extwd_kick();
    }
}

bool app_send(uint8_t can_ch, uint32_t id, const void *data, uint8_t len)
{
    bsp_can_frame_t f;
    memset(&f, 0, sizeof f);
    f.id = id;
    f.fd = len > 8u;
    f.brs = f.fd;
    f.len = len;
    memcpy(f.data, data, len);
    return bsp_can_send(can_ch, &f);
}

void app_periodic(uint8_t can_ch, uint32_t now_ms)
{
    if ((uint32_t)(now_ms - s_last_supply) >= 50u) {
        s_last_supply = now_ms;
        g_app.kl30_mv = bsp_supply_measure_mv();
        if (bsp_supply_classify(g_app.kl30_mv, &g_app.system_24v) != BSP_SUPPLY_OK) {
            g_app.flags |= APP_FLAG_SUPPLY;
        } else {
            g_app.flags &= (uint8_t)~APP_FLAG_SUPPLY;
        }
        if (!board_extwd_ok()) {
            g_app.flags |= APP_FLAG_EXT_WATCHDOG;
        }
        const bsp_can_status_t cs = bsp_can_status(can_ch);
        if (cs.bus_off) {
            g_app.flags |= APP_FLAG_CAN_BUS_OFF;
        } else {
            g_app.flags &= (uint8_t)~APP_FLAG_CAN_BUS_OFF;
        }
        board_led_fault(g_app.flags != 0u);
    }

    if ((uint32_t)(now_ms - s_last_hb) >= 100u) {
        s_last_hb = now_ms;
        board_led_status(((now_ms / 500u) & 1u) != 0u);
        const uint8_t hb[8] = {
            g_app.flags ? (uint8_t)APP_STATE_DEGRADED : g_app.state,
            (uint8_t)(g_app.reset_cause & 0xFFu),
            (uint8_t)(g_app.reset_cause >> 8),
            (uint8_t)g_app.last_fault,
            (uint8_t)((g_app.kl30_mv / 100u) > 255u ? 255u : (g_app.kl30_mv / 100u)),
            g_app.flags,
            BSP_VERSION_MAJOR,
            BSP_VERSION_MINOR,
        };
        (void)app_send(can_ch, CAN_ID_HEARTBEAT + g_app.node_id, hb, sizeof hb);
    }
}
