"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, mode, toggleTheme } = useTheme();
  const isLight = theme === "light";
  // Label mencerminkan mode tersimpan (bukan tema efektif) supaya jelas posisi
  // "ikut sistem" — di sinilah web menyesuaikan dengan tema HP/OS.
  const label =
    mode === "system"
      ? "Mengikuti tema sistem"
      : mode === "dark"
        ? "Aktifkan mode terang"
        : "Aktifkan mode gelap";
  const caption =
    mode === "system" ? "IKUT SISTEM" : isLight ? "MODE GELAP" : "MODE TERANG";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`btn theme-toggle ${className ?? ""} ${mode === "system" ? "is-system" : ""}`}
      aria-label={label}
      title={label}
    >
      {mode === "system" ? (
        <Sun size={17} aria-hidden />
      ) : isLight ? (
        <Moon size={17} aria-hidden />
      ) : (
        <Sun size={17} aria-hidden />
      )}
      <span className="theme-toggle__label">{caption}</span>
    </button>
  );
}
