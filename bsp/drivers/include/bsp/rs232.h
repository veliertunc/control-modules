/*
 * RS-232 (master controller): LPUART2 through TRS3232E-Q1, TX/RX + RTS/CTS
 * hardware flow control. Interrupt-driven receive ring buffer, blocking send.
 */
#ifndef BSP_RS232_H
#define BSP_RS232_H

#include "bsp/platform.h"

#ifdef __cplusplus
extern "C" {
#endif

#define BSP_RS232_RX_BUFFER 256u

bool bsp_rs232_init(uint32_t baud, bool hw_flow_control);
bool bsp_rs232_write(const void *data, size_t len);
void bsp_rs232_puts(const char *s);
/** Copy up to `max` received bytes. Returns the count. */
size_t bsp_rs232_read(void *data, size_t max);
uint32_t bsp_rs232_rx_overruns(void);

#ifdef __cplusplus
}
#endif

#endif /* BSP_RS232_H */
