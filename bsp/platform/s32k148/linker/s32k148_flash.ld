/*
 * S32K148 (LQFP-144) flash linker script, GNU ld.
 *
 *   P-Flash   0x00000000  1536 KB   vectors, flash configuration field @0x400, code
 *   SRAM_L    0x1FFE0000   128 KB   .data / .bss
 *   SRAM_U    0x20000000   124 KB   .bss_u (large buffers), stack at the top
 *
 * Both SRAM blocks are ECC protected: the startup code writes every word before
 * any read (see startup.c), so this script exports the region bounds.
 * Accesses must not straddle the SRAM_L/SRAM_U boundary (0x20000000).
 */
ENTRY(Reset_Handler)

STACK_SIZE = DEFINED(__stack_size__) ? __stack_size__ : 0x2000;

MEMORY
{
  m_vectors   (RX)  : ORIGIN = 0x00000000, LENGTH = 0x00000400
  m_flash_cfg (RX)  : ORIGIN = 0x00000400, LENGTH = 0x00000010
  m_text      (RX)  : ORIGIN = 0x00000410, LENGTH = 0x0017FBF0
  m_sram_l    (RW)  : ORIGIN = 0x1FFE0000, LENGTH = 0x00020000
  m_sram_u    (RW)  : ORIGIN = 0x20000000, LENGTH = 0x0001F000
}

SECTIONS
{
  .vectors :
  {
    KEEP(*(.isr_vector))
  } > m_vectors

  /* Flash configuration field: backdoor key, FPROT, FSEC (unsecured), FOPT. */
  .flash_config :
  {
    KEEP(*(.flash_config))
  } > m_flash_cfg

  .text :
  {
    . = ALIGN(4);
    *(.text .text.*)
    *(.rodata .rodata.*)
    KEEP(*(.init))
    KEEP(*(.fini))
    . = ALIGN(4);
  } > m_text

  .ARM.exidx :
  {
    __exidx_start = .;
    *(.ARM.exidx* .gnu.linkonce.armexidx.*)
    __exidx_end = .;
  } > m_text

  .init_array :
  {
    . = ALIGN(4);
    __init_array_start = .;
    KEEP(*(SORT(.init_array.*)))
    KEEP(*(.init_array))
    __init_array_end = .;
  } > m_text

  __etext = .;

  .data : AT(__etext)
  {
    . = ALIGN(4);
    __data_start__ = .;
    *(.data .data.*)
    . = ALIGN(4);
    __data_end__ = .;
  } > m_sram_l

  .bss (NOLOAD) :
  {
    . = ALIGN(4);
    __bss_start__ = .;
    *(.bss .bss.*)
    *(COMMON)
    . = ALIGN(4);
    __bss_end__ = .;
  } > m_sram_l

  /* Large zero-initialised buffers: __attribute__((section(".bss_u"))) */
  .bss_u (NOLOAD) :
  {
    . = ALIGN(4);
    *(.bss_u .bss_u.*)
    . = ALIGN(8);
  } > m_sram_u

  .stack (NOLOAD) :
  {
    . = ALIGN(8);
    __stack_limit__ = .;
    . += STACK_SIZE;
    . = ALIGN(8);
    __stack_top__ = .;
  } > m_sram_u

  /* Survives warm resets (fault record). Cleared by the startup code only on
   * power-on / low-voltage reset, when its ECC is not valid. */
  .noinit (NOLOAD) :
  {
    . = ALIGN(8);
    __noinit_start__ = .;
    *(.noinit .noinit.*)
    . = ALIGN(8);
    __noinit_end__ = .;
  } > m_sram_u

  /* end of used RAM, for newlib's sbrk (no heap is used by the BSP) */
  end = __bss_end__;

  /* Image CRC word, the last word of the flash image (after the .data load
   * image). The build patches it with the CRC-32 of everything before it. */
  .image_crc ALIGN(__etext + SIZEOF(.data), 4) :
  {
    KEEP(*(.image_crc))
  } > m_text

  __flash_image_end__ = ADDR(.image_crc) + SIZEOF(.image_crc);
  __sram_l_start__ = ORIGIN(m_sram_l);
  __sram_l_end__   = ORIGIN(m_sram_l) + LENGTH(m_sram_l);
  __sram_u_start__ = ORIGIN(m_sram_u);
  __sram_u_end__   = ORIGIN(m_sram_u) + LENGTH(m_sram_u);
  ASSERT(__noinit_end__ <= __sram_u_end__, "SRAM_U overflow")

  /DISCARD/ : { *(.ARM.attributes) }
}
