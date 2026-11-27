#include "bsp/eeprom.h"

#include <string.h>

#include "fsl_lpi2c.h"

#define I2C_BAUD_HZ       400000u
#define WRITE_POLL_MS     10u      /* tW max 5 ms (datasheet), margin x2 */
#define SLOT_SIZE         256u
#define COPY_SIZE         128u
#define RECORD_MAGIC      0x5245u  /* "RE" */

typedef struct {
    uint16_t magic;
    uint16_t size;
    uint32_t seq;
    uint8_t data[BSP_EEPROM_RECORD_MAX];
    uint32_t crc;
} record_t;

_Static_assert(sizeof(record_t) <= COPY_SIZE, "record copy does not fit");

static const bsp_eeprom_hw_t *s_hw;

bool bsp_eeprom_init(const bsp_eeprom_hw_t *hw)
{
    if (hw == NULL) {
        return false;
    }
    s_hw = hw;
    bsp_gpio_write(hw->wc_n_pin, true); /* protected */
    bsp_clock_enable(hw->pcc_index, BSP_PCS_SIRCDIV2);

    lpi2c_master_config_t cfg;
    LPI2C_MasterGetDefaultConfig(&cfg);
    cfg.baudRate_Hz = I2C_BAUD_HZ;
    LPI2C_MasterInit(hw->base, &cfg, BSP_SIRCDIV2_HZ);
    return true;
}

static status_t xfer(lpi2c_direction_t dir, uint16_t addr, void *buf, size_t len)
{
    lpi2c_master_transfer_t t;
    memset(&t, 0, sizeof t);
    t.flags = kLPI2C_TransferDefaultFlag;
    t.slaveAddress = s_hw->i2c_address;
    t.direction = dir;
    t.subaddress = addr;
    t.subaddressSize = 2u;
    t.data = buf;
    t.dataSize = len;
    return LPI2C_MasterTransferBlocking(s_hw->base, &t);
}

bool bsp_eeprom_read(uint16_t addr, void *buf, size_t len)
{
    if (s_hw == NULL || (size_t)addr + len > BSP_EEPROM_SIZE) {
        return false;
    }
    return xfer(kLPI2C_Read, addr, buf, len) == kStatus_Success;
}

static bool wait_write_cycle(void)
{
    /* The device NACKs its address while the internal write cycle runs. */
    const uint32_t start = bsp_millis();
    uint8_t dummy;
    while ((uint32_t)(bsp_millis() - start) <= WRITE_POLL_MS) {
        if (xfer(kLPI2C_Read, 0u, &dummy, 1u) == kStatus_Success) {
            return true;
        }
    }
    return false;
}

bool bsp_eeprom_write(uint16_t addr, const void *buf, size_t len)
{
    if (s_hw == NULL || (size_t)addr + len > BSP_EEPROM_SIZE) {
        return false;
    }
    const uint8_t *src = (const uint8_t *)buf;
    bool ok = true;
    while (len > 0u && ok) {
        const size_t room = BSP_EEPROM_PAGE - (addr % BSP_EEPROM_PAGE);
        const size_t n = (len < room) ? len : room;
        uint8_t page[BSP_EEPROM_PAGE];
        memcpy(page, src, n);

        bsp_gpio_write(s_hw->wc_n_pin, false);
        ok = (xfer(kLPI2C_Write, addr, page, n) == kStatus_Success);
        ok = wait_write_cycle() && ok;
        bsp_gpio_write(s_hw->wc_n_pin, true);

        uint8_t check[BSP_EEPROM_PAGE];
        ok = ok && bsp_eeprom_read(addr, check, n) && (memcmp(check, src, n) == 0);

        addr = (uint16_t)(addr + n);
        src += n;
        len -= n;
    }
    return ok;
}

static uint32_t record_crc(const record_t *r)
{
    return bsp_crc32(r, offsetof(record_t, crc));
}

static bool load_copy(uint8_t slot, uint8_t copy, record_t *r)
{
    const uint16_t addr = (uint16_t)(slot * SLOT_SIZE + copy * COPY_SIZE);
    return bsp_eeprom_read(addr, r, sizeof *r) && r->magic == RECORD_MAGIC &&
           r->size <= BSP_EEPROM_RECORD_MAX && r->crc == record_crc(r);
}

bool bsp_eeprom_record_load(uint8_t slot, void *data, uint16_t size)
{
    if (slot >= BSP_EEPROM_SLOTS || size > BSP_EEPROM_RECORD_MAX) {
        return false;
    }
    record_t a, b;
    const bool va = load_copy(slot, 0u, &a) && a.size == size;
    const bool vb = load_copy(slot, 1u, &b) && b.size == size;
    const record_t *best = NULL;
    if (va && vb) {
        best = ((int32_t)(a.seq - b.seq) >= 0) ? &a : &b;
    } else if (va) {
        best = &a;
    } else if (vb) {
        best = &b;
    }
    if (best == NULL) {
        return false;
    }
    memcpy(data, best->data, size);
    return true;
}

bool bsp_eeprom_record_store(uint8_t slot, const void *data, uint16_t size)
{
    if (slot >= BSP_EEPROM_SLOTS || size > BSP_EEPROM_RECORD_MAX) {
        return false;
    }
    record_t a, b, r;
    const bool va = load_copy(slot, 0u, &a);
    const bool vb = load_copy(slot, 1u, &b);
    uint8_t target;
    uint32_t seq;
    if (va && vb) {
        const bool a_newer = (int32_t)(a.seq - b.seq) >= 0;
        target = a_newer ? 1u : 0u;
        seq = (a_newer ? a.seq : b.seq) + 1u;
    } else if (va) {
        target = 1u;
        seq = a.seq + 1u;
    } else if (vb) {
        target = 0u;
        seq = b.seq + 1u;
    } else {
        target = 0u;
        seq = 1u;
    }
    memset(&r, 0xFF, sizeof r);
    r.magic = RECORD_MAGIC;
    r.size = size;
    r.seq = seq;
    memcpy(r.data, data, size);
    r.crc = record_crc(&r);
    return bsp_eeprom_write((uint16_t)(slot * SLOT_SIZE + target * COPY_SIZE), &r, sizeof r);
}
