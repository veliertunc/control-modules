/*
 * Example application for the display boards.
 *
 *   - status screen: board name, node, KL30, and the first 8 values of the
 *     slave selected by DISPLAY_SOURCE_SLAVE (0x180 + node on CAN0)
 *   - touch variants publish touch events (0x380 + node)
 *   - backlight off and BT817 powered down in the safe state
 */
#include <stdio.h>
#include <string.h>

#include "EVE.h"
#include "app_common.h"
#include "bsp/display.h"

#ifndef DISPLAY_SOURCE_SLAVE
#define DISPLAY_SOURCE_SLAVE 0u
#endif

extern const bsp_display_hw_t board_display_hw;

static int16_t s_values[8];
static uint32_t s_values_at;
static bool s_touched;

static void draw(uint32_t now)
{
    const int16_t w = (int16_t)bsp_display_width();
    const int16_t h = (int16_t)bsp_display_height();
    const uint16_t font = (w >= 800) ? 29u : 27u;
    const int16_t row = (int16_t)(h / 12);
    char buf[48];

    EVE_start_cmd_burst();
    EVE_cmd_dl_burst(CMD_DLSTART);
    EVE_cmd_dl_burst(DL_CLEAR_COLOR_RGB | 0x101820UL);
    EVE_cmd_dl_burst(DL_CLEAR | CLR_COL | CLR_STN | CLR_TAG);
    EVE_color_rgb_burst(0xFFFFFFUL);
    EVE_cmd_text_burst((int16_t)(w / 2), (int16_t)(row / 2 + 4), font, EVE_OPT_CENTERX, BOARD_NAME);

    (void)snprintf(buf, sizeof buf, "node 0x%02X   KL30 %lu.%lu V   flags 0x%02X", g_app.node_id,
                   (unsigned long)(g_app.kl30_mv / 1000u), (unsigned long)((g_app.kl30_mv % 1000u) / 100u), g_app.flags);
    EVE_cmd_text_burst(10, (int16_t)(row * 2), font, 0u, buf);

    const bool fresh = (uint32_t)(now - s_values_at) < 200u;
    EVE_color_rgb_burst(fresh ? 0x80FF80UL : 0xFF6060UL);
    for (int i = 0; i < 8; i++) {
        (void)snprintf(buf, sizeof buf, "IN%d  %d.%02d V", i + 1, s_values[i] / 100, (s_values[i] < 0 ? -s_values[i] : s_values[i]) % 100);
        EVE_cmd_text_burst((int16_t)(10 + (i / 4) * (w / 2)), (int16_t)(row * (4 + i % 4)), font, 0u, fresh ? buf : "IN--  no data");
    }
    if (s_touched) {
        EVE_color_rgb_burst(0xFFFF00UL);
        EVE_cmd_text_burst((int16_t)(w / 2), (int16_t)(h - row), font, EVE_OPT_CENTERX, "touch");
    }
    EVE_cmd_dl_burst(DL_DISPLAY);
    EVE_cmd_dl_burst(CMD_SWAP);
    EVE_end_cmd_burst();
}

int main(void)
{
    app_startup(NODE_DISPLAY_BASE);

    const bsp_display_result_t dr = bsp_display_init(&board_display_hw, 80u);
    if (dr != BSP_DISPLAY_OK) {
        g_app.flags |= APP_FLAG_DISPLAY;
    }

    uint32_t last_draw = 0u, last_touch = 0u;
    bool was_touched = false;
    for (;;) {
        const uint32_t now = bsp_millis();
        app_service_watchdogs(now);

        bsp_can_frame_t f;
        while (bsp_can_receive(0u, &f)) {
            if (f.id == CAN_ID_SAFE_STATE && f.len >= 1u && f.data[0] == 0x01u) {
                bsp_fault_handler(BSP_FAULT_COMMANDED);
            }
            if (f.id == CAN_ID_INPUTS + NODE_SLAVE_BASE + DISPLAY_SOURCE_SLAVE && f.len >= 16u) {
                for (int i = 0; i < 8; i++) {
                    s_values[i] = (int16_t)(f.data[2 * i] | (f.data[2 * i + 1] << 8));
                }
                s_values_at = now;
            }
        }

        if (dr == BSP_DISPLAY_OK) {
            if ((uint32_t)(now - last_touch) >= 20u) {
                last_touch = now;
                uint16_t x = 0u, y = 0u;
                s_touched = bsp_display_touch(&x, &y);
                if (s_touched || was_touched) {
                    const uint8_t ev[4] = {
                        (uint8_t)(s_touched ? x : 0xFFFFu), (uint8_t)((s_touched ? x : 0xFFFFu) >> 8),
                        (uint8_t)(s_touched ? y : 0xFFFFu), (uint8_t)((s_touched ? y : 0xFFFFu) >> 8),
                    };
                    (void)app_send(0u, CAN_ID_TOUCH + g_app.node_id, ev, sizeof ev);
                }
                was_touched = s_touched;
            }
            if ((uint32_t)(now - last_draw) >= 50u && EVE_busy() == E_OK) {
                last_draw = now;
                draw(now);
            }
            if (bsp_display_backlight_fault()) {
                g_app.flags |= APP_FLAG_DISPLAY;
            }
        }
        app_periodic(0u, now);
    }
}
