# Board support packages for the truck-body control module family (S32K148).
#
#   cmake --preset release            # configure (downloads SDK sources if missing)
#   cmake --build --preset release    # build all 11 boards
#   cmake --build --preset release --target slave-io-16
#
# Outputs per board in build/<preset>/boards/<board>/: <board>.elf/.hex/.bin/.map
cmake_minimum_required(VERSION 3.25)

if(NOT CMAKE_TOOLCHAIN_FILE)
  set(CMAKE_TOOLCHAIN_FILE ${CMAKE_CURRENT_LIST_DIR}/cmake/arm-none-eabi.cmake)
endif()

project(truck_bsp VERSION 0.1.0 LANGUAGES C ASM)

option(BSP_FETCH_THIRD_PARTY "Download the pinned SDK/driver sources at configure time if missing" ON)
if(BSP_FETCH_THIRD_PARTY)
  execute_process(
    COMMAND ${CMAKE_COMMAND} -P ${CMAKE_CURRENT_LIST_DIR}/cmake/fetch-third-party.cmake
    RESULT_VARIABLE fetch_rc)
  if(NOT fetch_rc EQUAL 0)
    message(FATAL_ERROR "fetching third-party sources failed")
  endif()
endif()

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_EXTENSIONS ON) # gnu11: range designators, inline asm
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# warnings for BSP code (vendor code is built with -w in its own wrappers)
set(BSP_WARNINGS -Wall -Wextra -Wshadow -Wstrict-prototypes -Wmissing-prototypes -Werror)

add_subdirectory(third_party)
add_subdirectory(platform/s32k148)
add_subdirectory(drivers)
include(cmake/bsp.cmake)

set(BSP_BOARDS
  slave-io-8 slave-io-16 slave-io-24 slave-io-32
  master-controller
  display-4p3in-notouch display-4p3in-touch
  display-5in-notouch display-5in-touch
  display-7in-notouch display-7in-touch)

foreach(board IN LISTS BSP_BOARDS)
  add_subdirectory(boards/${board})
endforeach()
