# Download the SDK / driver sources into bsp/third_party/<name>/upstream.
#
#   cmake -P bsp/cmake/fetch-third-party.cmake          (fetch missing ones)
#   cmake -DFORCE=ON -P bsp/cmake/fetch-third-party.cmake  (re-fetch all)
#
# Each source is pinned to a commit/tag and checked out sparsely: only the paths
# listed are downloaded (hal_nxp alone is >400 MB). The CMake wrapper for each
# library (third_party/<name>/CMakeLists.txt) is ours and is not touched here.
cmake_minimum_required(VERSION 3.25)

set(TP "${CMAKE_CURRENT_LIST_DIR}/../third_party")
find_package(Git REQUIRED)

# name | repository | ref | sparse paths (no-cone patterns, comma-separated)
set(DEPS
  "nxp_hal|https://github.com/zephyrproject-rtos/hal_nxp.git|eaffbf4ea1c272988a8a4cbe5c001ad45e0965fd|\
/LICENSE*,/README*,\
/s32/drivers/s32k1/BaseNXP/header/S32K148*.h,/s32/drivers/s32k1/BaseNXP/header/S32K1*_COMMON.h,\
/s32/drivers/s32k1/BaseNXP/include/,\
/s32/mcux/devices/S32K148/,\
/dts/nxp/s32/pinctrl/S32K148_LQFP144-pinctrl.h,/dts/nxp/s32/pinctrl/S32K148_LQFP176-pinctrl.h,\
/mcux/mcux-sdk-ng/drivers/common/,/mcux/mcux-sdk-ng/drivers/flexcan/,/mcux/mcux-sdk-ng/drivers/lpuart/,\
/mcux/mcux-sdk-ng/drivers/lpi2c/,/mcux/mcux-sdk-ng/drivers/lpspi/,/mcux/mcux-sdk-ng/drivers/gpio/,\
/mcux/mcux-sdk-ng/drivers/port/,/mcux/mcux-sdk-ng/drivers/adc12/,/mcux/mcux-sdk-ng/drivers/lpit/,\
/mcux/mcux-sdk-ng/drivers/wdog32/,/mcux/mcux-sdk-ng/drivers/ewm/,/mcux/mcux-sdk-ng/drivers/crc/,\
/mcux/mcux-sdk-ng/drivers/cmp/,/mcux/mcux-sdk-ng/drivers/LICENSE*"
  "cmsis_core|https://github.com/ARM-software/CMSIS_6.git|v6.4.0|\
/LICENSE*,/README*,/CMSIS/Core/Include/"
  "eve|https://github.com/RudolphRiedel/FT800-FT813.git|31ac9ff8081b2f849be0c0046d1e7be4030c830e|\
/LICENSE*,/README*,/src/"
)

function(run)
  execute_process(COMMAND ${ARGN} RESULT_VARIABLE rc OUTPUT_QUIET ERROR_VARIABLE err)
  if(NOT rc EQUAL 0)
    message(FATAL_ERROR "failed: ${ARGN}\n${err}")
  endif()
endfunction()

foreach(dep IN LISTS DEPS)
  string(REPLACE "|" ";" parts "${dep}")
  list(GET parts 0 name)
  list(GET parts 1 url)
  list(GET parts 2 ref)
  list(GET parts 3 paths)
  string(REPLACE "," ";" paths "${paths}")
  set(dst "${TP}/${name}/upstream")

  if(EXISTS "${dst}/.fetched" AND NOT FORCE)
    file(READ "${dst}/.fetched" have)
    string(STRIP "${have}" have)
    if(have STREQUAL ref)
      message(STATUS "${name}: up to date (${ref})")
      continue()
    endif()
  endif()

  message(STATUS "${name}: fetching ${url} @ ${ref}")
  file(REMOVE_RECURSE "${dst}")
  file(MAKE_DIRECTORY "${dst}")
  run(${GIT_EXECUTABLE} -C "${dst}" init -q)
  run(${GIT_EXECUTABLE} -C "${dst}" remote add origin "${url}")
  run(${GIT_EXECUTABLE} -C "${dst}" config core.sparseCheckout true)
  run(${GIT_EXECUTABLE} -C "${dst}" sparse-checkout set --no-cone ${paths})
  run(${GIT_EXECUTABLE} -C "${dst}" fetch -q --depth 1 --filter=blob:none origin "${ref}")
  run(${GIT_EXECUTABLE} -C "${dst}" checkout -q FETCH_HEAD)
  # keep plain files only: the BSP is built from a normal source tree
  file(REMOVE_RECURSE "${dst}/.git")
  file(WRITE "${dst}/.fetched" "${ref}\n")
  message(STATUS "${name}: done")
endforeach()
