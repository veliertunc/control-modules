/*
 * M24C64-DRMN3TP/K automotive I2C EEPROM (8 KiB, 32-byte pages) on LPI2C1.
 *
 * The write-control pin WC_N is pulled up on the board (write protected).
 * The driver pulls it low only for the duration of a page write and verifies
 * every page by reading it back.
 *
 * Record layer: 32 slots x 256 bytes; each slot holds two copies (A/B) of a
 * record with a sequence counter and CRC-32, so a reset during a write never
 * loses the last good value.
 */
#ifndef BSP_EEPROM_H
#define BSP_EEPROM_H

#include "bsp/pin.h"

#ifdef __cplusplus
extern "C" {
#endif

#define BSP_EEPROM_SIZE        8192u
#define BSP_EEPROM_PAGE        32u
#define BSP_EEPROM_SLOTS       32u
#define BSP_EEPROM_RECORD_MAX  116u /* payload bytes per record */

typedef struct {
    LPI2C_Type *base;     /* IP_LPI2C1 */
    uint32_t pcc_index;   /* PCC_LPI2C1_INDEX */
    bsp_pin_t wc_n_pin;   /* EE_WC_N, GPIO output, idle high */
    uint8_t i2c_address;  /* 0x50 (E2..E0 tied low) */
} bsp_eeprom_hw_t;

bool bsp_eeprom_init(const bsp_eeprom_hw_t *hw);
bool bsp_eeprom_read(uint16_t addr, void *buf, size_t len);
/** Write with page splitting, write-cycle polling and read-back verify. */
bool bsp_eeprom_write(uint16_t addr, const void *buf, size_t len);

/** Load the newest valid copy of a record. Returns false if neither copy is valid. */
bool bsp_eeprom_record_load(uint8_t slot, void *data, uint16_t size);
/** Store a record into the older copy of the slot. */
bool bsp_eeprom_record_store(uint8_t slot, const void *data, uint16_t size);

#ifdef __cplusplus
}
#endif

#endif /* BSP_EEPROM_H */
