# Board-level device drivers built on the MCUXpresso peripheral drivers.
#   bsp::can      FlexCAN FD + TCAN1044AV-Q1 (STB gated by the window watchdog)
#   bsp::eeprom   M24C64 on LPI2C1, redundant CRC-protected records
#   bsp::inputs   universal input channels on ADC0 + ADC1 (dual path)
#   bsp::supply   KL30 measurement with CMP0 + DAC
#   bsp::rs232    LPUART2 with RTS/CTS (master)
# The display driver (BT817 + backlight) depends on a per-panel EVE build and is
# compiled into each display board (see cmake/bsp.cmake).

set(BSP_DRIVERS_DIR ${CMAKE_CURRENT_SOURCE_DIR} CACHE INTERNAL "")

function(bsp_driver name)
  cmake_parse_arguments(A "" "" "DEPS" ${ARGN})
  add_library(bsp_${name} STATIC src/${name}.c)
  add_library(bsp::${name} ALIAS bsp_${name})
  target_include_directories(bsp_${name} PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)
  target_link_libraries(bsp_${name} PUBLIC bsp::platform_api ${A_DEPS})
  target_compile_options(bsp_${name} PRIVATE ${BSP_WARNINGS})
endfunction()

bsp_driver(can DEPS nxp::mcux_flexcan)
bsp_driver(eeprom DEPS nxp::mcux_lpi2c)
bsp_driver(inputs DEPS nxp::mcux_adc12)
bsp_driver(supply)
bsp_driver(rs232 DEPS nxp::mcux_lpuart)
