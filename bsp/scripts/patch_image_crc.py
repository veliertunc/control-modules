#!/usr/bin/env python3
"""Patch the flash-image CRC into a raw binary.

    patch_image_crc.py <image.bin> <crc_word_address_hex>

The binary must start at flash address 0 and be produced with
`objcopy -O binary --gap-fill 0xFF` (erased flash reads 0xFF). The CRC-32
(IEEE 802.3, the same as bsp_crc32() on the S32K148 CRC unit) of all bytes
before the CRC word is written into that word, little-endian.
"""
import struct
import sys
import zlib


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    path, addr = sys.argv[1], int(sys.argv[2], 16)
    with open(path, "rb") as f:
        data = bytearray(f.read())
    if addr + 4 > len(data):
        print(f"CRC word at 0x{addr:08X} is outside the image ({len(data)} bytes)")
        return 1
    crc = zlib.crc32(bytes(data[:addr])) & 0xFFFFFFFF
    data[addr:addr + 4] = struct.pack("<I", crc)
    with open(path, "wb") as f:
        f.write(data)
    print(f"image CRC-32 0x{crc:08X} over 0x00000000..0x{addr:08X}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
