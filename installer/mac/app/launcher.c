/* FLUX Yükleyici — .app ana yürütülebiri (Mach-O, x86_64 + arm64).
 * Tek işi: Contents/Resources/flux.js arayüzünü Apple'ın kendi /usr/bin/osascript'iyle (JXA) çalıştırmak.
 * Neden Mach-O (kabuk betiği değil): Developer ID imzası + hardened runtime + noterleme ancak Mach-O ana
 * yürütülebilirle düzgün çalışır; imzasız dönemde de Apple Silicon ad-hoc imzalı Mach-O ister.
 * Linux'ta zig ile derlenir:  zig cc -target aarch64-macos -mmacosx-version-min=11.0 ...  */
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <unistd.h>
#include <mach-o/dyld.h>

static void cut_last(char *p) { char *s = strrchr(p, '/'); if (s) *s = 0; }

int main(void) {
    char exe[PATH_MAX], real[PATH_MAX], res[PATH_MAX], js[PATH_MAX];
    uint32_t n = sizeof exe;
    if (_NSGetExecutablePath(exe, &n) != 0 || !realpath(exe, real)) {
        fprintf(stderr, "FLUX: yürütülebilir yolu bulunamadı\n");
        return 1;
    }
    cut_last(real);                       /* .../Contents/MacOS */
    cut_last(real);                       /* .../Contents */
    snprintf(res, sizeof res, "%s/Resources", real);
    snprintf(js, sizeof js, "%s/flux.js", res);
    if (access(js, R_OK) != 0) { fprintf(stderr, "FLUX: %s yok\n", js); return 1; }
    execl("/usr/bin/osascript", "osascript", "-l", "JavaScript", js, res, (char *)NULL);
    perror("FLUX: osascript");
    return 1;
}
