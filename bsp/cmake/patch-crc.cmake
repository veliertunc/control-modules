# Post-build step: find g_bsp_image_crc in the ELF and patch the image CRC into the .bin.
# Inputs: NM, ELF, BIN, PYTHON, SCRIPT
execute_process(COMMAND ${NM} ${ELF} OUTPUT_VARIABLE syms RESULT_VARIABLE rc)
if(NOT rc EQUAL 0)
  message(FATAL_ERROR "nm failed on ${ELF}")
endif()
string(REGEX MATCH "([0-9a-fA-F]+) [A-Za-z] g_bsp_image_crc" m "${syms}")
if(NOT m)
  message(FATAL_ERROR "g_bsp_image_crc not found in ${ELF}")
endif()
execute_process(COMMAND ${PYTHON} ${SCRIPT} ${BIN} ${CMAKE_MATCH_1} RESULT_VARIABLE rc)
if(NOT rc EQUAL 0)
  message(FATAL_ERROR "patching the image CRC failed")
endif()
