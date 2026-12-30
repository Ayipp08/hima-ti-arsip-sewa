"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onStoreChange);
      return () => mql.removeEventListener("change", onStoreChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** auto = bottom sheet di mobile, side drawer di desktop. */
  side?: "auto" | "right";
  wide?: boolean;
  ariaLabel?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Drawer aksesibel: bottom sheet di layar kecil, panel kanan di desktop.
 * Menangani Escape, kunci scroll body, fokus awal, dan focus trap sederhana.
 */
export function Drawer({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  side = "auto",
  wide = false,
  ariaLabel,
}: DrawerProps) {
  // Portal hanya dirender di klien; snapshot server false mencegah mismatch hidrasi.
  const mounted = useSyncExternalStore(subscribeNoop, getClientMounted, getServerMounted);
  const isDesktop = useMediaQuery("(min-width: 640px)");
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const useRightPanel = side === "right" || isDesktop;
  const panelRefCallback = useCallback((node: HTMLElement | null) => {
    panelRef.current = node;
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 40);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (node) => node.offsetParent !== null || node === document.activeElement,
      );
      if (nodes.length === 0) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus.current?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const panelClass = cn(
    "drawer-panel",
    useRightPanel ? "drawer-panel--right" : "drawer-panel--bottom",
    useRightPanel && wide && "drawer-panel--wide",
  );

  const initial = useRightPanel
    ? { x: 56, opacity: 0.85 }
    : { y: 64, opacity: 1 };
  const exit = useRightPanel
    ? { x: 56, opacity: 0.85 }
    : { y: 64, opacity: 1 };
  const transition = reduceMotion
    ? { duration: 0 }
    : useRightPanel
      ? { type: "spring" as const, stiffness: 380, damping: 34, mass: 0.8 }
      : { type: "spring" as const, stiffness: 330, damping: 30, mass: 0.85 };

  return createPortal(
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="drawer-backdrop"
            className="overlay-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.section
            key="drawer-panel"
            ref={panelRefCallback}
            className={panelClass}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel || (typeof title === "string" ? title : "Panel")}
            tabIndex={-1}
            initial={initial}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={exit}
            transition={transition}
          >
            {!useRightPanel ? <div className="drawer-handle" aria-hidden="true" /> : null}
            <div className="drawer-header">
              <div className="min-w-0">
                {eyebrow ? <div className="eyebrow mb-1">{eyebrow}</div> : null}
                <div className="display text-2xl leading-none sm:text-[1.65rem]">{title}</div>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                onClick={onClose}
                aria-label="Tutup panel"
              >
                <X size={19} aria-hidden />
              </button>
            </div>
            <div className="drawer-body">{children}</div>
            {footer ? <div className="drawer-footer">{footer}</div> : null}
          </motion.section>
        </>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
