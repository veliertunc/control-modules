/*
 * 4.3" 480x272 RGB panel on BT817 (display-4p3in-*).
 * Generic 480x272 timing (same class of panel as the Riverdi RVT43H profile).
 * VERIFY against the datasheet of the panel that is finally chosen.
 */
#define EVE_HSIZE   ((uint32_t) 480UL)
#define EVE_VSIZE   ((uint32_t) 272UL)
#define EVE_VSYNC0  ((uint32_t) 0UL)
#define EVE_VSYNC1  ((uint32_t) 4UL)
#define EVE_VOFFSET ((uint32_t) 12UL)
#define EVE_VCYCLE  ((uint32_t) 292UL)
#define EVE_HSYNC0  ((uint32_t) 0UL)
#define EVE_HSYNC1  ((uint32_t) 4UL)
#define EVE_HOFFSET ((uint32_t) 43UL)
#define EVE_HCYCLE  ((uint32_t) 531UL)
#define EVE_PCLK    ((uint32_t) 7UL)
#define EVE_PCLKPOL ((uint32_t) 1UL)
#define EVE_SWIZZLE ((uint32_t) 0UL)
#define EVE_CSPREAD ((uint32_t) 0UL)
#define EVE_HAS_CRYSTAL               /* Y2 12 MHz on the display board */
#define EVE_GEN 4                     /* BT817 */
#define EVE_BACKLIGHT_FREQ ((uint32_t) 4000UL) /* PWM into TPS61194-Q1 */
