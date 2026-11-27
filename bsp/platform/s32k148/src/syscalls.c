/*
 * Minimal newlib system calls. The BSP has no file system or stdio console:
 * snprintf/sscanf only need these to exist. Output goes nowhere; use the
 * RS-232 driver (master) or CAN for diagnostics.
 */
#include <errno.h>
#include <sys/stat.h>

#include "bsp/platform.h"

/* assert() in debug builds (including the NXP drivers): record the fault and
 * enter the safe state instead of newlib's abort(). */
__attribute__((noreturn)) void __assert_func(const char *file, int line, const char *func, const char *expr);
void __assert_func(const char *file, int line, const char *func, const char *expr)
{
    (void)file;
    (void)line;
    (void)func;
    (void)expr;
    bsp_fault_handler(BSP_FAULT_ASSERT);
}

int _kill(int pid, int sig);
int _getpid(void);

int _kill(int pid, int sig)
{
    (void)pid;
    (void)sig;
    bsp_fault_handler(BSP_FAULT_ASSERT);
}

int _getpid(void)
{
    return 1;
}

int _close(int fd);
int _lseek(int fd, int off, int whence);
int _read(int fd, char *buf, int len);
int _write(int fd, const char *buf, int len);
int _fstat(int fd, struct stat *st);
int _isatty(int fd);

int _close(int fd)
{
    (void)fd;
    errno = EBADF;
    return -1;
}

int _lseek(int fd, int off, int whence)
{
    (void)fd;
    (void)off;
    (void)whence;
    return 0;
}

int _read(int fd, char *buf, int len)
{
    (void)fd;
    (void)buf;
    (void)len;
    return 0;
}

int _write(int fd, const char *buf, int len)
{
    (void)fd;
    (void)buf;
    return len;
}

int _fstat(int fd, struct stat *st)
{
    (void)fd;
    st->st_mode = S_IFCHR;
    return 0;
}

int _isatty(int fd)
{
    (void)fd;
    return 1;
}
