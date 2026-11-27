# S32K148 platform layer.
#   bsp::platform_api  headers + device/driver usage requirements (for libraries)
#   bsp::platform      startup, clocks, pins, time base, watchdog, integrity, faults
#                      (OBJECT library: linked directly into each firmware image so
#                       the vector table and strong handlers are never dropped)

add_library(bsp_platform_api INTERFACE)
add_library(bsp::platform_api ALIAS bsp_platform_api)
target_include_directories(bsp_platform_api INTERFACE ${CMAKE_CURRENT_SOURCE_DIR}/include)
target_link_libraries(bsp_platform_api INTERFACE nxp::s32k148_device nxp::mcux_common)

add_library(bsp_platform OBJECT
  src/startup.c
  src/clock.c
  src/pin.c
  src/tick.c
  src/watchdog.c
  src/integrity.c
  src/fault.c
  src/syscalls.c)
add_library(bsp::platform ALIAS bsp_platform)
target_link_libraries(bsp_platform PUBLIC bsp::platform_api nxp::mcux_wdog32)
target_compile_options(bsp_platform PRIVATE ${BSP_WARNINGS})

set(BSP_LINKER_SCRIPT ${CMAKE_CURRENT_SOURCE_DIR}/linker/s32k148_flash.ld CACHE INTERNAL "")
