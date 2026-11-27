# Toolchain file: Arm GNU Toolchain (arm-none-eabi-gcc) for the S32K148 (Cortex-M4F).
# The toolchain is looked up on PATH, then in ARM_GCC_ROOT (env or -D).
set(CMAKE_SYSTEM_NAME Generic)
set(CMAKE_SYSTEM_PROCESSOR cortex-m4)

if(NOT ARM_GCC_ROOT AND DEFINED ENV{ARM_GCC_ROOT})
  set(ARM_GCC_ROOT "$ENV{ARM_GCC_ROOT}")
endif()
set(_hints "")
if(ARM_GCC_ROOT)
  list(APPEND _hints "${ARM_GCC_ROOT}/bin")
endif()

find_program(CMAKE_C_COMPILER arm-none-eabi-gcc HINTS ${_hints} REQUIRED)
find_program(CMAKE_ASM_COMPILER arm-none-eabi-gcc HINTS ${_hints} REQUIRED)
find_program(CMAKE_OBJCOPY arm-none-eabi-objcopy HINTS ${_hints} REQUIRED)
find_program(CMAKE_SIZE arm-none-eabi-size HINTS ${_hints} REQUIRED)
find_program(CMAKE_NM arm-none-eabi-nm HINTS ${_hints} REQUIRED)
set(CMAKE_CXX_COMPILER "${CMAKE_C_COMPILER}" CACHE FILEPATH "unused" FORCE)

# Compiler checks would try to link a hosted program.
set(CMAKE_TRY_COMPILE_TARGET_TYPE STATIC_LIBRARY)

set(CPU_FLAGS "-mcpu=cortex-m4 -mthumb -mfpu=fpv4-sp-d16 -mfloat-abi=hard")
set(CMAKE_C_FLAGS_INIT "${CPU_FLAGS} -ffunction-sections -fdata-sections -fno-common -fstack-usage")
set(CMAKE_ASM_FLAGS_INIT "${CPU_FLAGS} -x assembler-with-cpp")
set(CMAKE_EXE_LINKER_FLAGS_INIT "${CPU_FLAGS} -Wl,--gc-sections --specs=nano.specs --specs=nosys.specs")

set(CMAKE_FIND_ROOT_PATH_MODE_PROGRAM NEVER)
set(CMAKE_FIND_ROOT_PATH_MODE_LIBRARY ONLY)
set(CMAKE_FIND_ROOT_PATH_MODE_INCLUDE ONLY)
