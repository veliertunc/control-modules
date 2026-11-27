# Downloaded SDK / driver libraries, each wrapped as CMake targets.
# Run `cmake -P cmake/fetch-third-party.cmake` first (the top-level CMakeLists does it automatically).
add_subdirectory(cmsis_core)
add_subdirectory(nxp_hal)
add_subdirectory(eve)
