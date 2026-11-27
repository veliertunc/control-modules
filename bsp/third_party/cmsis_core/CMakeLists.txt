# ARM CMSIS 6 Core (Cortex-M) headers — Apache-2.0, see upstream/LICENSE.
add_library(cmsis_core INTERFACE)
add_library(cmsis::core ALIAS cmsis_core)
target_include_directories(cmsis_core SYSTEM INTERFACE
  ${CMAKE_CURRENT_SOURCE_DIR}/upstream/CMSIS/Core/Include)
