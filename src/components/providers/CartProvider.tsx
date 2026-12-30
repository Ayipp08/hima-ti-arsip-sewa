"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartLine } from "@/lib/types";

export interface DateRange {
  start: string;
  end: string;
}

interface CartContextValue {
  items: CartLine[];
  range: DateRange;
  hydrated: boolean;
  isCartOpen: boolean;
  totalItems: number;
  itemCount: (itemId: number) => number;
  addItem: (line: Omit<CartLine, "qty">, maxQty?: number, qty?: number) => void;
  updateQty: (itemId: number, qty: number, maxQty?: number) => void;
  removeItem: (itemId: number) => void;
  clearCart: () => void;
  setRange: (range: DateRange) => void;
  openCart: () => void;
  closeCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const ITEMS_KEY = "himati-cart-v1";
const RANGE_KEY = "himati-range-v1";

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Partial<CartLine>;
  return (
    typeof line.itemId === "number" &&
    typeof line.kode === "string" &&
    typeof line.nama === "string" &&
    typeof line.kategori === "string" &&
    typeof line.tipeLayanan === "string" &&
    typeof line.tarifSewa === "number" &&
    typeof line.qty === "number" &&
    line.qty >= 1
  );
}

export function CartProvider({
  children,
  defaultRange,
}: {
  children: ReactNode;
  defaultRange: DateRange;
}) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [range, setRangeState] = useState<DateRange>(defaultRange);
  const [hydrated, setHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Hidrasi keranjang dari localStorage harus terjadi setelah mount agar HTML server
  // dan render pertama klien tetap sama. Aturan set-state-in-effect dinonaktifkan
  // khusus untuk sinkronisasi sekali jalan ini.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const rawItems = window.localStorage.getItem(ITEMS_KEY);
      if (rawItems) {
        const parsed: unknown = JSON.parse(rawItems);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter(isCartLine).map((line) => ({ ...line, fotoUrl: line.fotoUrl ?? null })));
        }
      }
      const rawRange = window.localStorage.getItem(RANGE_KEY);
      if (rawRange) {
        const parsed: unknown = JSON.parse(rawRange);
        if (
          parsed &&
          typeof parsed === "object" &&
          typeof (parsed as DateRange).start === "string" &&
          typeof (parsed as DateRange).end === "string" &&
          (parsed as DateRange).start <= (parsed as DateRange).end
        ) {
          setRangeState(parsed as DateRange);
        }
      }
    } catch {
      // abaikan data rusak
    } finally {
      setHydrated(true);
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
    } catch {
      // abaikan
    }
  }, [items, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(RANGE_KEY, JSON.stringify(range));
    } catch {
      // abaikan
    }
  }, [range, hydrated]);

  const addItem = useCallback(
    (line: Omit<CartLine, "qty">, maxQty?: number, qty = 1) => {
      setItems((previous) => {
        const existing = previous.find((item) => item.itemId === line.itemId);
        const limit = Math.max(1, maxQty ?? 999);
        if (existing) {
          const nextQty = Math.min(limit, existing.qty + qty);
          return previous.map((item) =>
            item.itemId === line.itemId
              ? { ...item, ...line, qty: nextQty, fotoUrl: line.fotoUrl ?? null }
              : item,
          );
        }
        return [
          ...previous,
          { ...line, fotoUrl: line.fotoUrl ?? null, qty: Math.min(limit, Math.max(1, qty)) },
        ];
      });
    },
    [],
  );

  const updateQty = useCallback((itemId: number, qty: number, maxQty?: number) => {
    setItems((previous) =>
      previous.map((item) => {
        if (item.itemId !== itemId) return item;
        const limit = Math.max(1, maxQty ?? 999);
        return { ...item, qty: Math.min(limit, Math.max(1, Math.floor(qty) || 1)) };
      }),
    );
  }, []);

  const removeItem = useCallback((itemId: number) => {
    setItems((previous) => previous.filter((item) => item.itemId !== itemId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const setRange = useCallback((next: DateRange) => setRangeState(next), []);
  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const totalItems = useMemo(
    () => items.reduce((total, item) => total + item.qty, 0),
    [items],
  );

  const itemCount = useCallback(
    (itemId: number) => items.find((item) => item.itemId === itemId)?.qty ?? 0,
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      range,
      hydrated,
      isCartOpen,
      totalItems,
      itemCount,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      setRange,
      openCart,
      closeCart,
    }),
    [
      items,
      range,
      hydrated,
      isCartOpen,
      totalItems,
      itemCount,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      setRange,
      openCart,
      closeCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus dipakai di dalam CartProvider");
  return ctx;
}
