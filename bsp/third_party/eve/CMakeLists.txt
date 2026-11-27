# Rudolph Riedel's EVE (FT81x/BT81x) library — MIT, see upstream/LICENSE.
#
# The library is configured at compile time (panel timing, SPI pins), so each
# display variant builds its own copy:
#
#   eve_add_library(<target> PANEL <4p3|5|7>)
#
# Upstream files are used unmodified. Its S32K14x target is written for the old
# S32K SDK register names (PTB, PCC, LPSPI0); port/eve_port_s32k148.h maps those
# onto the RTD header names and is force-included into the library sources only.

set(EVE_DIR ${CMAKE_CURRENT_SOURCE_DIR}/upstream/src CACHE INTERNAL "")
set(EVE_PORT_DIR ${CMAKE_CURRENT_SOURCE_DIR}/port CACHE INTERNAL "")

function(eve_add_library target)
  cmake_parse_arguments(A "" "PANEL" "" ${ARGN})
  if(NOT A_PANEL MATCHES "^(4p3|5|7)$")
    message(FATAL_ERROR "eve_add_library(${target}): PANEL must be 4p3, 5 or 7")
  endif()
  add_library(${target} STATIC
    ${EVE_DIR}/EVE_commands.c
    ${EVE_DIR}/EVE_supplemental.c
    ${EVE_DIR}/EVE_target.c)
  target_include_directories(${target} SYSTEM PUBLIC ${EVE_DIR} ${EVE_PORT_DIR})
  target_link_libraries(${target} PUBLIC nxp::s32k148_device)
  target_compile_definitions(${target} PUBLIC
    "EVE_CUSTOM_MODULE_H=\"eve_panel_${A_PANEL}in.h\""
    # display boards: LPSPI0 (PTD15 SCK, PTD16 SIN, PTB4 SOUT), CS = PTB5, PD_N = PTC13
    EVE_SPI=IP_LPSPI0
    EVE_SPI_INDEX=PCC_LPSPI0_INDEX
    EVE_CS=5U EVE_CS_GPIO=IP_PTB
    EVE_PDN=13U EVE_PDN_GPIO=IP_PTC
    # busy-wait loop count for ~1 ms at 80 MHz (>= 1 ms, only used during init)
    EVE_DELAY_1MS=20000U)
  target_compile_options(${target} PRIVATE -include eve_port_s32k148.h -w)
endfunction()
