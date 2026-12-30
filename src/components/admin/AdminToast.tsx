"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

export interface ToastMessage {
  tone: "success" | "error";
  text: string;
}

/**
 * Notifikasi ringan untuk aksi admin. Tidak memakai animasi flip/rotasi;
 * otomatis hilang setelah beberapa detik dan bisa ditutup manual.
 */
export function AdminToast({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onClose, 5200);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex justify-center px-4">
      <div
        role={toast.tone === "error" ? "alert" : "status"}
        aria-live={toast.tone === "error" ? "assertive" : "polite"}
        className={`alert pointer-events-auto w-full max-w-xl shadow-[4px_4px_0_var(--shadow-color)] ${
          toast.tone === "error" ? "alert--error" : "alert--success"
        }`}
      >
        {toast.tone === "error" ? (
          <AlertTriangle size={18} aria-hidden className="mt-0.5 shrink-0" />
        ) : (
          <CheckCircle2 size={18} aria-hidden className="mt-0.5 shrink-0" />
        )}
        <p className="min-w-0 flex-1 font-semibold leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onClose}
          className="btn btn-ghost btn-icon shrink-0"
          style={{ color: "inherit" }}
          aria-label="Tutup notifikasi"
        >
          <X size={17} aria-hidden />
        </button>
      </div>
    </div>
  );
}
