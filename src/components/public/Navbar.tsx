"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Menu, Plus, ShoppingBag } from "lucide-react";
import { BrandLogo } from "@/components/brand/Logo";
import { SocialLinks } from "@/components/brand/SocialLinks";
import { useCart } from "@/components/providers/CartProvider";
import { Drawer } from "@/components/ui/Drawer";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";

// Setiap tujuan navigasi adalah halaman terpisah; perpindahan antar bagian
// situs hanya lewat toolbar ini (bukan scroll ke anchor di satu halaman).
const NAV_ITEMS = [
  { href: "/", label: "Beranda", index: "01" },
  { href: "/berita", label: "Berita", index: "02" },
  { href: "/agenda", label: "Agenda", index: "03" },
  { href: "/katalog", label: "Katalog", index: "04" },
  { href: "/pinjam", label: "Peminjaman", index: "05" },
  { href: "/alur", label: "Alur", index: "06" },
  { href: "/tiket", label: "Cek Tiket", index: "07" },
  { href: "/cp", label: "CP", index: "08" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { totalItems, hydrated, openCart } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <header className="site-header">
        <div className="container-x flex h-[60px] items-center justify-between gap-2 sm:h-[72px]">
          <Link
            href="/"
            className="flex min-h-11 min-w-0 items-center gap-2.5"
            aria-label="HIMA TI POLNES — kembali ke beranda"
          >
            <BrandLogo />
            <span className="hidden min-w-0 flex-col leading-none sm:flex">
              <span className="display text-lg tracking-[0.02em] text-text sm:text-xl">
                HIMA TI POLNES
              </span>
              {/* Subtitle tampil saat navbar desktop belum muncul (sm–<xl);
                  mulai xl ruang header dipakai 8 item navigasi. */}
              <span className="eyebrow mt-1 hidden truncate text-[0.58rem] sm:block xl:hidden">
                Arsip &amp; Sewa · {BRAND.department}
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                data-active={isActive(item.href)}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <button
              type="button"
              className="btn btn-icon relative"
              onClick={openCart}
              aria-label={
                hydrated && totalItems > 0
                  ? `Buka keranjang, ${totalItems} item`
                  : "Buka keranjang"
              }
            >
              <ShoppingBag size={18} aria-hidden />
              {hydrated && totalItems > 0 ? (
                <span className="cart-count" aria-hidden>
                  {totalItems > 99 ? "99+" : totalItems}
                </span>
              ) : null}
            </button>
            {/* Login akun: ikon di header agar 8 item navigasi tetap muat;
                label lengkap tersedia di drawer menu. */}
            <Link
              href="/login"
              className="btn btn-icon"
              aria-label="Masuk akun"
              title="Masuk"
            >
              <LogIn size={18} aria-hidden />
            </Link>
            <div className="hidden md:flex">
              <Link href="/ajukan" className="btn btn-primary">
                <Plus size={16} aria-hidden />
                Ajukan Sewa
              </Link>
            </div>
            <div className="xl:hidden">
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setMenuOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={menuOpen}
              >
                <Menu size={20} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </header>

      <Drawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        side="right"
        title="Menu"
        eyebrow="HIMA TI POLNES"
        footer={
          <div className="flex flex-col gap-2">
            <Link
              href="/ajukan"
              className="btn btn-primary w-full"
              onClick={() => setMenuOpen(false)}
            >
              <Plus size={16} aria-hidden />
              Ajukan Penyewaan
            </Link>
            <Link
              href="/login"
              className="btn w-full"
              onClick={() => setMenuOpen(false)}
            >
              <LogIn size={16} aria-hidden />
              Masuk / Daftar
            </Link>
          </div>
        }
      >
        <nav aria-label="Navigasi mobile" className="flex flex-col">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              aria-current={isActive(item.href) ? "page" : undefined}
              className="flex min-h-[56px] items-center justify-between gap-3 border-b-2 border-border py-3"
            >
              <span
                className={`display text-3xl leading-none ${
                  isActive(item.href) ? "text-accent" : "text-text"
                }`}
              >
                {item.label}
              </span>
              <span className="eyebrow">{item.index}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-6">
          <div className="eyebrow mb-2">Kanal resmi</div>
          <div className="flex flex-wrap gap-2">
            <SocialLinks />
          </div>
        </div>
        <div className="mt-6 panel-soft p-3 text-xs leading-relaxed text-muted">
          <p className="font-bold text-text">Jam layanan</p>
          <p>{BRAND.serviceHours}</p>
          <p className="mt-1">{BRAND.location}</p>
        </div>
      </Drawer>
    </>
  );
}
