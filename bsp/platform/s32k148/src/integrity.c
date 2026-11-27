/*
 * CRC unit (hardware CRC-32) and the start-up flash image self-test.
 *
 * The build (cmake/bsp.cmake, scripts/patch_image_crc.py) computes the CRC-32
 * of the image from the first byte of flash up to, but excluding,
 * g_bsp_image_crc and writes it into that word of the .hex/.bin.
 */
#include "bsp/platform.h"

/* Placed last in flash by the linker script section order (.text end). */
__attribute__((section(".image_crc"), used))
const volatile uint32_t g_bsp_image_crc = 0xFFFFFFFFu;

uint32_t bsp_crc32(const void *data, size_t len)
{
    if ((IP_PCC->PCCn[PCC_CRC_INDEX] & PCC_PCCn_CGC_MASK) == 0u) {
        bsp_clock_enable(PCC_CRC_INDEX, BSP_PCS_NONE);
    }
    /* 32-bit CRC, reflected in and out: transpose bits and bytes on write
     * (TOT=2) and on read (TOTR=2), as NXP's fsl_crc does for reflectIn/Out;
     * final XOR. Word writes and DATALL byte writes share this setting. */
    IP_CRC->CTRL = CRC_CTRL_TCRC_MASK | CRC_CTRL_TOT(2u) | CRC_CTRL_TOTR(2u) | CRC_CTRL_FXOR_MASK;
    IP_CRC->GPOLY = 0x04C11DB7u;
    IP_CRC->CTRL |= CRC_CTRL_WAS_MASK; /* next write is the seed */
    IP_CRC->DATAu.DATA = 0xFFFFFFFFu;
    IP_CRC->CTRL &= ~CRC_CTRL_WAS_MASK;

    const uint8_t *p = (const uint8_t *)data;
    while (len >= 4u && (((uintptr_t)p) & 3u) == 0u) {
        IP_CRC->DATAu.DATA = *(const uint32_t *)(const void *)p;
        p += 4;
        len -= 4u;
    }
    while (len-- > 0u) {
        IP_CRC->DATAu.DATA_8.LL = *p++;
    }
    return IP_CRC->DATAu.DATA;
}

bool bsp_flash_selftest(void)
{
    const uint32_t expected = g_bsp_image_crc;
    if (expected == 0xFFFFFFFFu) {
        return true; /* development build: no CRC patched in */
    }
    const uintptr_t end = (uintptr_t)&g_bsp_image_crc;
    return bsp_crc32((const void *)0u, (size_t)end) == expected;
}
