#include "bsp/rs232.h"

#include <string.h>

#include "fsl_lpuart.h"

static volatile uint8_t s_rx[BSP_RS232_RX_BUFFER];
static volatile uint16_t s_head, s_tail;
static volatile uint32_t s_overruns;
static bool s_ready;

bool bsp_rs232_init(uint32_t baud, bool hw_flow_control)
{
    bsp_clock_enable(PCC_LPUART2_INDEX, BSP_PCS_SOSCDIV2); /* 16 MHz crystal-derived */
    lpuart_config_t cfg;
    LPUART_GetDefaultConfig(&cfg);
    cfg.baudRate_Bps = baud;
    cfg.enableTx = true;
    cfg.enableRx = true;
    cfg.enableTxCTS = hw_flow_control; /* TX pauses while the peer deasserts CTS */
    cfg.enableRxRTS = hw_flow_control; /* RTS deasserts when our RX FIFO is full */
    if (LPUART_Init(IP_LPUART2, &cfg, BSP_SOSCDIV2_HZ) != kStatus_Success) {
        return false;
    }
    s_head = s_tail = 0u;
    LPUART_EnableInterrupts(IP_LPUART2, (uint32_t)kLPUART_RxDataRegFullInterruptEnable |
                                        (uint32_t)kLPUART_RxOverrunInterruptEnable);
    NVIC_SetPriority(LPUART2_RxTx_IRQn, 3u);
    NVIC_EnableIRQ(LPUART2_RxTx_IRQn);
    s_ready = true;
    return true;
}

void LPUART2_RxTx_IRQHandler(void)
{
    const uint32_t flags = LPUART_GetStatusFlags(IP_LPUART2);
    if ((flags & (uint32_t)kLPUART_RxOverrunFlag) != 0u) {
        s_overruns++;
        (void)LPUART_ClearStatusFlags(IP_LPUART2, (uint32_t)kLPUART_RxOverrunFlag);
    }
    while ((LPUART_GetStatusFlags(IP_LPUART2) & (uint32_t)kLPUART_RxDataRegFullFlag) != 0u) {
        const uint8_t b = LPUART_ReadByte(IP_LPUART2);
        const uint16_t next = (uint16_t)((s_head + 1u) % BSP_RS232_RX_BUFFER);
        if (next == s_tail) {
            s_overruns++;
        } else {
            s_rx[s_head] = b;
            s_head = next;
        }
    }
}

bool bsp_rs232_write(const void *data, size_t len)
{
    return s_ready && LPUART_WriteBlocking(IP_LPUART2, (const uint8_t *)data, len) == kStatus_Success;
}

void bsp_rs232_puts(const char *s)
{
    (void)bsp_rs232_write(s, strlen(s));
}

size_t bsp_rs232_read(void *data, size_t max)
{
    uint8_t *out = (uint8_t *)data;
    size_t n = 0u;
    while (n < max && s_tail != s_head) {
        out[n++] = s_rx[s_tail];
        s_tail = (uint16_t)((s_tail + 1u) % BSP_RS232_RX_BUFFER);
    }
    return n;
}

uint32_t bsp_rs232_rx_overruns(void)
{
    return s_overruns;
}
