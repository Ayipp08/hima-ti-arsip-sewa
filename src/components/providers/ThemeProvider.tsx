"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

type Theme = "light" | "dark";
type ThemeMode = Theme | "system";

interface ThemeContextValue {
  /** Tema efektif yang sedang diterapkan (light|dark). */
  theme: Theme;
  /** Preferensi tersimpan: "system" (ikut OS/HP) atau tema kaku. */
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "himati-theme";

const QUERY = "(prefers-color-scheme: dark)";

function systemTheme(): Theme {
  return typeof window !== "undefined" && window.matchMedia(QUERY).matches ? "dark" : "light";
}

function subscribeTheme(onStoreChange: () => void): () => void {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

/** Tema efektif dari <html data-theme>; sumber kebenaran dipasang pre-hidrasi. */
function getThemeSnapshot(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** SSR dianggap light agar warna-stop pertama konsisten (di-override script cepat). */
function getServerThemeSnapshot(): Theme {
  return "light";
}

function subscribeMode(onStoreChange: () => void): () => void {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mode"],
  });
  return () => observer.disconnect();
}

function getModeSnapshot(): ThemeMode {
  const mode = document.documentElement.dataset.mode;
  return mode === "light" || mode === "dark" || mode === "system" ? mode : "system";
}

function getServerModeSnapshot(): ThemeMode {
  return "system";
}

/**
 * Tema adalah state eksternal dengan sumber kebenaran di atribut <html>:
 *  - `data-mode`  = preferensi tersimpan (light | dark | system), default "system".
 *  - `data-theme` = tema efektif (light | dark), hasil resolve dari data-mode + system.
 * Inline script di layout.tsx memasang keduanya sebelum hidrasi; MutationObserver
 * menyinkronkan React setiap atribut berubah; listener `change` media query
 * meng-update tema saat OS beralih selama mode "system".
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const mode = useSyncExternalStore(subscribeMode, getModeSnapshot, getServerModeSnapshot);

  const applyTheme = useCallback((next: Theme) => {
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
  }, []);

  const persistMode = useCallback((next: ThemeMode) => {
    document.documentElement.dataset.mode = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // penyimpanan lokal bisa dinonaktifkan; tetap berlaku untuk sesi ini
    }
  }, []);

  const setMode = useCallback(
    (next: ThemeMode) => {
      persistMode(next);
      applyTheme(next === "system" ? systemTheme() : next);
    },
    [applyTheme, persistMode],
  );

  const toggleTheme = useCallback(() => {
    const current = mode;
    // Siklus tiga posisi: light -> dark -> system (ikut sistem) -> light.
    const next: ThemeMode = current === "light" ? "dark" : current === "dark" ? "system" : "light";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && typeof document.startViewTransition === "function") {
      document.startViewTransition(() => {
        flushSync(() => {
          persistMode(next);
          applyTheme(next === "system" ? systemTheme() : next);
        });
      });
    } else {
      persistMode(next);
      applyTheme(next === "system" ? systemTheme() : next);
    }
  }, [applyTheme, persistMode, mode]);

  // Saat mode "system", ikuti perubahan tema OS secara live.
  useEffect(() => {
    if (getModeSnapshot() !== "system") return;
    const mq = window.matchMedia(QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      applyTheme(e.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [applyTheme]);

  const value = useMemo(
    () => ({ theme, mode, setMode, toggleTheme }),
    [theme, mode, setMode, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme harus dipakai di dalam ThemeProvider");
  return ctx;
}
