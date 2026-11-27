/*
 * 7" 800x480 RGB panel on BT817 (display-7in-*).
 * Generic 800x480 timing; 7" panels of this class typically run 33 MHz PCLK
 * with larger porches. VERIFY against the datasheet of the chosen panel.
 */
#define EVE_HSIZE   ((uint32_t) 800UL)
#define EVE_VSIZE   ((uint32_t) 480UL)
#define EVE_VSYNC0  ((uint32_t) 0UL)
#define EVE_VSYNC1  ((uint32_t) 10UL)
#define EVE_VOFFSET ((uint32_t) 23UL)
#define EVE_VCYCLE  ((uint32_t) 525UL)
#define EVE_HSYNC0  ((uint32_t) 0UL)
#define EVE_HSYNC1  ((uint32_t) 10UL)
#define EVE_HOFFSET ((uint32_t) 46UL)
#define EVE_HCYCLE  ((uint32_t) 1056UL)
#define EVE_PCLK    ((uint32_t) 2UL)
#define EVE_PCLKPOL ((uint32_t) 1UL)
#define EVE_SWIZZLE ((uint32_t) 0UL)
#define EVE_CSPREAD ((uint32_t) 0UL)
#define EVE_HAS_CRYSTAL
#define EVE_GEN 4
#define EVE_BACKLIGHT_FREQ ((uint32_t) 4000UL)
