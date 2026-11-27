# NXP S32K148 device support + MCUXpresso SDK peripheral drivers — BSD-3-Clause,
# taken from zephyrproject-rtos/hal_nxp (see upstream/LICENSE.BSD-3).
#
# Targets:
#   nxp::s32k148_device   register headers (RTD BaseNXP + MCUXpresso aliases + features)
#   nxp::mcux_common      fsl_common (required by every driver)
#   nxp::mcux_<driver>    flexcan lpuart lpi2c lpspi adc12 wdog32 ewm
#
# Not wrapped: the MCUXpresso gpio, port, lpit, crc and cmp drivers do not match the
# S32K1 register layout in this device layer (Zephyr does not use them on S32K1
# either), so the BSP drives PORT/GPIO, LPIT, CRC and CMP directly through the
# S32K148 register headers.
#
# Clock gating/selection is done by the BSP (PCC), so the drivers are built with
# FSL_SDK_DISABLE_DRIVER_CLOCK_CONTROL=1 and get their source clock in Hz.

set(UP ${CMAKE_CURRENT_SOURCE_DIR}/upstream)
set(DRV ${UP}/mcux/mcux-sdk-ng/drivers)

add_library(nxp_s32k148_device INTERFACE)
add_library(nxp::s32k148_device ALIAS nxp_s32k148_device)
target_include_directories(nxp_s32k148_device SYSTEM INTERFACE
  ${UP}/s32/drivers/s32k1/BaseNXP/header
  ${UP}/s32/drivers/s32k1/BaseNXP/include
  ${UP}/s32/mcux/devices/S32K148
  ${UP}/s32/mcux/devices/S32K148/drivers
  ${UP}/dts/nxp/s32/pinctrl)
target_compile_definitions(nxp_s32k148_device INTERFACE
  CPU_S32K148
  FSL_SDK_DISABLE_DRIVER_CLOCK_CONTROL=1
  FSL_SDK_DISABLE_DRIVER_RESET_CONTROL=1)
target_link_libraries(nxp_s32k148_device INTERFACE cmsis::core)

add_library(mcux_common STATIC ${DRV}/common/fsl_common.c ${DRV}/common/fsl_common_arm.c)
add_library(nxp::mcux_common ALIAS mcux_common)
target_include_directories(mcux_common SYSTEM PUBLIC ${DRV}/common)
target_link_libraries(mcux_common PUBLIC nxp::s32k148_device)

foreach(d flexcan lpuart lpi2c lpspi adc12 wdog32 ewm)
  add_library(mcux_${d} STATIC ${DRV}/${d}/fsl_${d}.c)
  add_library(nxp::mcux_${d} ALIAS mcux_${d})
  target_include_directories(mcux_${d} SYSTEM PUBLIC ${DRV}/${d})
  target_link_libraries(mcux_${d} PUBLIC nxp::mcux_common)
  # vendor code: keep our warning set out of it
  target_compile_options(mcux_${d} PRIVATE -w)
endforeach()
target_compile_options(mcux_common PRIVATE -w)
