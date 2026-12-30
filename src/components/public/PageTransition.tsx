"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Transisi halaman publik bergaya "page turn" komik. Hanya dipakai di
 * route group publik; area admin tidak memakai animasi ini.
 *
 * Animasi memakai CSS keyframes (`page-enter`) yang di-key ulang per pathname,
 * bukan AnimatePresence mode="wait". Dengan begitu halaman baru selalu
 * mendarat di opacity 1 walaupun navigasi klien terjadi cepat/beruntun, dan
 * tetap terlihat normal saat `prefers-reduced-motion` aktif.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const hash = window.location.hash;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hash) {
      let retry: number | undefined;
      const timer = window.setTimeout(
        () => {
          const target = document.getElementById(hash.slice(1));
          if (target) {
            target.scrollIntoView({
              behavior: reduceMotion ? "auto" : "smooth",
              block: "start",
            });
          } else {
            retry = window.setTimeout(() => {
              document.getElementById(hash.slice(1))?.scrollIntoView({
                behavior: reduceMotion ? "auto" : "smooth",
                block: "start",
              });
            }, 300);
          }
        },
        reduceMotion ? 0 : 180,
      );
      return () => {
        window.clearTimeout(timer);
        if (retry) window.clearTimeout(retry);
      };
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    return undefined;
  }, [pathname]);

  return (
    <div style={{ perspective: 1400 }} className="flex flex-1 flex-col">
      <main key={pathname} id="konten" className="page-enter flex-1">
        {children}
      </main>
    </div>
  );
}
