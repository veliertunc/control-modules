# bsp_add_board(<name> FAMILY <slave|master|display> [PANEL <4p3|5|7>])
#
# Creates the firmware image <name>.elf from the family application and board
# code, with board_config.h taken from the calling directory, and the outputs
#   <name>.bin  raw image, gaps filled with 0xFF, flash-image CRC patched in
#   <name>.hex  Intel HEX of the patched image (for flashing)
#   <name>.map  linker map
# The image CRC (checked at start-up by bsp_flash_selftest()) needs Python 3;
# without it the CRC word stays 0xFFFFFFFF and the self-test is skipped.

find_package(Python3 COMPONENTS Interpreter QUIET)

set(BSP_ROOT ${CMAKE_CURRENT_LIST_DIR}/..)

function(bsp_add_board name)
  cmake_parse_arguments(A "" "FAMILY;PANEL" "" ${ARGN})
  set(fam ${A_FAMILY})
  if(NOT fam MATCHES "^(slave|master|display)$")
    message(FATAL_ERROR "bsp_add_board(${name}): FAMILY must be slave, master or display")
  endif()

  add_executable(${name}
    ${BSP_ROOT}/apps/${fam}/main.c
    ${BSP_ROOT}/apps/common/app_common.c
    ${BSP_ROOT}/boards/common/board_common.c
    ${BSP_ROOT}/boards/families/${fam}/board_${fam}.c)
  set_target_properties(${name} PROPERTIES SUFFIX ".elf")
  target_include_directories(${name} PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}          # board_config.h
    ${BSP_ROOT}/boards/common
    ${BSP_ROOT}/apps/common)
  target_link_libraries(${name} PRIVATE
    bsp::platform bsp::can bsp::eeprom bsp::supply bsp::inputs)

  if(fam STREQUAL "slave" OR fam STREQUAL "master")
    target_sources(${name} PRIVATE ${BSP_ROOT}/boards/common/board_inputs.c)
  endif()
  if(fam STREQUAL "master")
    target_link_libraries(${name} PRIVATE bsp::rs232)
  endif()
  if(fam STREQUAL "display")
    if(NOT A_PANEL)
      message(FATAL_ERROR "bsp_add_board(${name}): display boards need PANEL")
    endif()
    eve_add_library(${name}_eve PANEL ${A_PANEL})
    target_sources(${name} PRIVATE ${BSP_DRIVERS_DIR}/src/display.c)
    target_link_libraries(${name} PRIVATE ${name}_eve)
  endif()

  target_compile_options(${name} PRIVATE ${BSP_WARNINGS})
  target_link_options(${name} PRIVATE
    -T${BSP_LINKER_SCRIPT}
    -Wl,-Map=$<TARGET_FILE_DIR:${name}>/${name}.map
    -Wl,--print-memory-usage
    -Wl,--no-warn-rwx-segments) # single flash+RAM image without PHDRS: expected for bare metal
  set_property(TARGET ${name} APPEND PROPERTY LINK_DEPENDS ${BSP_LINKER_SCRIPT})

  set(elf $<TARGET_FILE:${name}>)
  set(bin $<TARGET_FILE_DIR:${name}>/${name}.bin)
  set(hex $<TARGET_FILE_DIR:${name}>/${name}.hex)
  set(post
    COMMAND ${CMAKE_OBJCOPY} -O binary --gap-fill 0xFF ${elf} ${bin})
  if(Python3_Interpreter_FOUND)
    # address of g_bsp_image_crc from the symbol table
    list(APPEND post
      COMMAND ${CMAKE_COMMAND} -DNM=${CMAKE_NM} -DELF=${elf} -DBIN=${bin}
              -DPYTHON=${Python3_EXECUTABLE} -DSCRIPT=${BSP_ROOT}/scripts/patch_image_crc.py
              -P ${BSP_ROOT}/cmake/patch-crc.cmake)
  endif()
  list(APPEND post
    COMMAND ${CMAKE_OBJCOPY} -I binary -O ihex ${bin} ${hex}
    COMMAND ${CMAKE_SIZE} ${elf})
  add_custom_command(TARGET ${name} POST_BUILD ${post} VERBATIM)
endfunction()
