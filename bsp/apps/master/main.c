/*
 * Example application for the master controller.
 *
 *   CAN0  vehicle bus      heartbeat of the master
 *   CAN1  body/slave bus   supervises slave heartbeats (0x710..0x717)
 *   CAN2  display bus      supervises display heartbeats (0x720..0x723)
 *   RS-232                 service console, 115200 8N1, RTS/CTS:
 *                            "status"           node table
 *                            "safe"             broadcast safe-state command
 *                            "mode N C M"       slave N (0..7), channel C (1..32), M = d|v|i
 */
#include <stdio.h>
#include <string.h>

#include "app_common.h"
#include "bsp/rs232.h"

#define CAN_VEHICLE 0u
#define CAN_BODY    1u
#define CAN_DISPLAY 2u
#define HB_TIMEOUT_MS 300u

typedef struct {
    uint32_t last_seen;
    uint8_t state;
    uint8_t flags;
    bool seen;
} node_t;

static node_t s_slaves[8];
static node_t s_displays[4];
static char s_line[64];
static size_t s_line_len;

static void track(node_t *n, const bsp_can_frame_t *f, uint32_t now)
{
    n->seen = true;
    n->last_seen = now;
    n->state = f->len > 0u ? f->data[0] : 0u;
    n->flags = f->len > 5u ? f->data[5] : 0u;
}

static void print_node(const char *kind, unsigned idx, const node_t *n, uint32_t now)
{
    char buf[80];
    const bool alive = n->seen && (uint32_t)(now - n->last_seen) < HB_TIMEOUT_MS;
    (void)snprintf(buf, sizeof buf, "%s %u: %s state=%u flags=0x%02X\r\n", kind, idx,
                   !n->seen ? "absent" : alive ? "alive " : "LOST  ", n->state, n->flags);
    bsp_rs232_puts(buf);
}

static void command(const char *cmd, uint32_t now)
{
    if (strcmp(cmd, "status") == 0) {
        char buf[96];
        (void)snprintf(buf, sizeof buf, "master: KL30 %lu mV (%s), flags 0x%02X, last fault %u\r\n",
                       (unsigned long)g_app.kl30_mv, g_app.system_24v ? "24 V" : "12 V", g_app.flags,
                       (unsigned)g_app.last_fault);
        bsp_rs232_puts(buf);
        for (unsigned i = 0; i < 8u; i++) { print_node("slave  ", i, &s_slaves[i], now); }
        for (unsigned i = 0; i < 4u; i++) { print_node("display", i, &s_displays[i], now); }
        for (unsigned i = 0; i < BOARD_INPUT_COUNT; i++) {
            const bsp_input_value_t *v = bsp_inputs_get((uint8_t)i);
            (void)snprintf(buf, sizeof buf, "IN%u: %ld (status %u)\r\n", i + 1u, (long)v->value, (unsigned)v->status);
            bsp_rs232_puts(buf);
        }
    } else if (strcmp(cmd, "safe") == 0) {
        const uint8_t safe = 0x01u;
        (void)app_send(CAN_BODY, CAN_ID_SAFE_STATE, &safe, 1u);
        (void)app_send(CAN_DISPLAY, CAN_ID_SAFE_STATE, &safe, 1u);
        bsp_rs232_puts("safe-state command sent\r\n");
    } else if (strncmp(cmd, "mode ", 5) == 0) {
        unsigned node = 0, ch = 0;
        char m = 0;
        if (sscanf(cmd + 5, "%u %u %c", &node, &ch, &m) == 3 && node < 8u && ch >= 1u && ch <= 32u &&
            (m == 'd' || m == 'v' || m == 'i')) {
            const uint8_t mode = (m == 'd') ? 0u : (m == 'v') ? 1u : 2u;
            const uint8_t req[8] = { 0x01u, (uint8_t)(ch - 1u), mode, 0, 0, 0, 0, 20u };
            (void)app_send(CAN_BODY, CAN_ID_CFG_REQUEST + NODE_SLAVE_BASE + node, req, sizeof req);
            bsp_rs232_puts("ok\r\n");
        } else {
            bsp_rs232_puts("usage: mode <slave 0..7> <channel 1..32> <d|v|i>\r\n");
        }
    } else if (cmd[0] != '\0') {
        bsp_rs232_puts("commands: status | safe | mode N C d|v|i\r\n");
    }
}

static void console_poll(uint32_t now)
{
    uint8_t buf[16];
    const size_t n = bsp_rs232_read(buf, sizeof buf);
    for (size_t i = 0; i < n; i++) {
        const char c = (char)buf[i];
        if (c == '\r' || c == '\n') {
            s_line[s_line_len] = '\0';
            command(s_line, now);
            s_line_len = 0u;
        } else if (s_line_len < sizeof s_line - 1u) {
            s_line[s_line_len++] = c;
        }
    }
}

int main(void)
{
    app_startup(NODE_MASTER);
    (void)bsp_rs232_init(115200u, true);
    bsp_rs232_puts("\r\n" BOARD_NAME " BSP ready\r\n");

    uint32_t last_sample = 0u;
    for (;;) {
        const uint32_t now = bsp_millis();
        app_service_watchdogs(now);

        if ((uint32_t)(now - last_sample) >= 2u) {
            last_sample = now;
            bsp_inputs_task(now);
        }

        bsp_can_frame_t f;
        while (bsp_can_receive(CAN_BODY, &f)) {
            if (f.id >= CAN_ID_HEARTBEAT + NODE_SLAVE_BASE && f.id < CAN_ID_HEARTBEAT + NODE_SLAVE_BASE + 8u) {
                track(&s_slaves[f.id - CAN_ID_HEARTBEAT - NODE_SLAVE_BASE], &f, now);
            } else if (f.id >= CAN_ID_CFG_REPLY + NODE_SLAVE_BASE && f.id < CAN_ID_CFG_REPLY + NODE_SLAVE_BASE + 8u) {
                char buf[48];
                (void)snprintf(buf, sizeof buf, "slave %lu ch %u: %s\r\n",
                               (unsigned long)(f.id - CAN_ID_CFG_REPLY - NODE_SLAVE_BASE), f.data[1] + 1u,
                               f.data[2] == 0u ? "stored" : f.data[2] == 2u ? "applied, NOT stored" : "rejected");
                bsp_rs232_puts(buf);
            }
        }
        while (bsp_can_receive(CAN_DISPLAY, &f)) {
            if (f.id >= CAN_ID_HEARTBEAT + NODE_DISPLAY_BASE && f.id < CAN_ID_HEARTBEAT + NODE_DISPLAY_BASE + 4u) {
                track(&s_displays[f.id - CAN_ID_HEARTBEAT - NODE_DISPLAY_BASE], &f, now);
            }
        }
        while (bsp_can_receive(CAN_VEHICLE, &f)) {
            /* vehicle-bus gateway (J1939 etc.) belongs to the application */
        }

        console_poll(now);
        app_periodic(CAN_VEHICLE, now);
    }
}
