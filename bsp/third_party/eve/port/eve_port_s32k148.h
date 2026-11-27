/*
 * Force-included into the EVE library sources only (see ../CMakeLists.txt).
 *
 * EVE_target_S32K14x.h uses the old S32K SDK peripheral names; the hal_nxp RTD
 * headers prefix every instance with IP_. Map the names the target uses.
 */
#ifndef EVE_PORT_S32K148_H
#define EVE_PORT_S32K148_H

#define PTA IP_PTA
#define PTB IP_PTB
#define PTC IP_PTC
#define PTD IP_PTD
#define PTE IP_PTE
#define PCC IP_PCC
#define DMA IP_DMA
#define DMAMUX IP_DMAMUX

#endif
