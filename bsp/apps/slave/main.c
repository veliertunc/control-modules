/*
 * Example application for the slave I/O boards.
 *
 *   - samples every input on both ADC paths each 2 ms
 *   - publishes values (0x180+node) and status (0x280+node) every 10 ms
 *   - accepts channel configuration (0x600+node), stores it in EEPROM
 *   - enters the safe state on the master's safe-state command (0x080)
 */
#include <string.h>

#include "app_common.h"

/* EEPROM records hold at most BSP_EEPROM_RECORD_MAX bytes: split in two halves */
typedef struct {
    uint8_t mode[16];
    uint16_t on_mv[16];
    uint16_t off_mv[16];
    uint8_t debounce_ms[16];
} input_record_t;
_Static_assert(sizeof(input_record_t) <= BSP_EEPROM_RECORD_MAX, "input record too large");

static void load_input_config(void)
{
    for (uint8_t half = 0; half < 2u; half++) {
        input_record_t r;
        if (!bsp_eeprom_record_load((uint8_t)(BOARD_EE_SLOT_INPUT_CFG + half), &r, sizeof r)) {
            continue; /* nothing stored (new module): channels keep the voltage-mode default */
        }
        for (uint8_t i = 0; i < 16u; i++) {
            const uint8_t ch = (uint8_t)(half * 16u + i);
            if (ch >= BOARD_INPUT_COUNT || r.mode[i] > (uint8_t)BSP_IN_MODE_CURRENT) {
                continue;
            }
            bsp_input_config_t c = bsp_input_default_config((bsp_input_mode_t)r.mode[i], g_app.system_24v);
            if (r.on_mv[i] != 0u && r.off_mv[i] < r.on_mv[i]) {
                c.on_mv = r.on_mv[i];
                c.off_mv = r.off_mv[i];
            }
            c.debounce_ms = r.debounce_ms[i];
            bsp_inputs_configure(ch, &c);
        }
    }
}

static bool store_input_config(uint8_t ch)
{
    const uint8_t half = (uint8_t)(ch / 16u);
    input_record_t r;
    memset(&r, 0, sizeof r);
    for (uint8_t i = 0; i < 16u; i++) {
        const uint8_t c = (uint8_t)(half * 16u + i);
        const bsp_input_config_t *cfg = bsp_inputs_config(c);
        if (cfg != NULL) {
            r.mode[i] = (uint8_t)cfg->mode;
            r.on_mv[i] = cfg->on_mv;
            r.off_mv[i] = cfg->off_mv;
            r.debounce_ms[i] = (uint8_t)(cfg->debounce_ms > 255u ? 255u : cfg->debounce_ms);
        }
    }
    return bsp_eeprom_record_store((uint8_t)(BOARD_EE_SLOT_INPUT_CFG + half), &r, sizeof r);
}

static void handle_frame(const bsp_can_frame_t *f)
{
    if (f->id == CAN_ID_SAFE_STATE && f->len >= 1u && f->data[0] == 0x01u) {
        bsp_inputs_all_off();
        bsp_fault_handler(BSP_FAULT_COMMANDED); /* commanded safe state, left by reset */
    }
    if (f->id == CAN_ID_CFG_REQUEST + g_app.node_id && f->len >= 8u && f->data[0] == 0x01u) {
        const uint8_t ch = f->data[1];
        uint8_t result = 1u; /* error */
        if (ch < BOARD_INPUT_COUNT && f->data[2] <= (uint8_t)BSP_IN_MODE_CURRENT) {
            bsp_input_config_t c = bsp_input_default_config((bsp_input_mode_t)f->data[2], g_app.system_24v);
            const uint16_t on = (uint16_t)(f->data[3] | (f->data[4] << 8));
            const uint16_t off = (uint16_t)(f->data[5] | (f->data[6] << 8));
            if (on != 0u && off < on) {
                c.on_mv = on;
                c.off_mv = off;
            }
            c.debounce_ms = f->data[7];
            bsp_inputs_configure(ch, &c);
            result = store_input_config(ch) ? 0u : 2u; /* 2 = applied, not persisted */
            if (result == 2u) {
                g_app.flags |= APP_FLAG_EEPROM;
            }
        }
        const uint8_t reply[3] = { 0x01u, ch, result };
        (void)app_send(0u, CAN_ID_CFG_REPLY + g_app.node_id, reply, sizeof reply);
    }
}

static void publish_inputs(void)
{
    uint8_t values[64];
    uint8_t status[36];
    memset(values, 0, sizeof values);
    memset(status, 0, sizeof status);
    bool any_fault = false;

    for (uint8_t ch = 0; ch < BOARD_INPUT_COUNT; ch++) {
        const bsp_input_value_t *v = bsp_inputs_get(ch);
        const bsp_input_config_t *c = bsp_inputs_config(ch);
        int32_t scaled = (c->mode == BSP_IN_MODE_CURRENT) ? v->value : v->value / 10; /* uA or 10 mV */
        if (scaled > 32767) { scaled = 32767; }
        if (scaled < -32768) { scaled = -32768; }
        values[2u * ch] = (uint8_t)((uint16_t)scaled & 0xFFu);
        values[2u * ch + 1u] = (uint8_t)((uint16_t)scaled >> 8);
        status[ch] = (uint8_t)v->status;
        if (v->state) {
            status[32u + ch / 8u] |= (uint8_t)(1u << (ch % 8u));
        }
        any_fault = any_fault || (v->status == BSP_IN_FAULT_PLAUSIBILITY || v->status == BSP_IN_FAULT_OVERLOAD);
    }
    if (any_fault) {
        g_app.flags |= APP_FLAG_INPUT_FAULT;
    } else {
        g_app.flags &= (uint8_t)~APP_FLAG_INPUT_FAULT;
    }
    const uint8_t n_values = bsp_can_fd_len((uint8_t)(2u * BOARD_INPUT_COUNT));
    (void)app_send(0u, CAN_ID_INPUTS + g_app.node_id, values, n_values);
    (void)app_send(0u, CAN_ID_STATUS + g_app.node_id, status, sizeof status);
}

int main(void)
{
    app_startup(NODE_SLAVE_BASE);
    load_input_config();

    uint32_t last_sample = 0u, last_publish = 0u;
    for (;;) {
        const uint32_t now = bsp_millis();
        app_service_watchdogs(now);

        if ((uint32_t)(now - last_sample) >= 2u) {
            last_sample = now;
            bsp_inputs_task(now);
        }
        if ((uint32_t)(now - last_publish) >= 10u) {
            last_publish = now;
            publish_inputs();
        }

        bsp_can_frame_t f;
        while (bsp_can_receive(0u, &f)) {
            handle_frame(&f);
        }
        app_periodic(0u, now);
    }
}
