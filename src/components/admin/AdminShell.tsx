"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Contact,
  ExternalLink,
  FileSpreadsheet,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Package,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/Logo";
import { Drawer } from "@/components/ui/Drawer";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";
import { initials } from "@/lib/utils";

interface AdminIdentity {
  nama: string;
  email: string;
}

const NAV_ITEMS = [
  {
    href: "/admin",
    label: "Dashboard",
    hint: "Verifikasi surat & siklus barang",
    icon: LayoutDashboard,
  },
  {
    href: "/admin/berita",
    label: "Berita & Acara",
    hint: "Konten & poster homepage",
    icon: Newspaper,
  },
  {
    href: "/admin/surat",
    label: "Surat Masuk",
    hint: "Daftar & lacak surat",
    icon: Inbox,
  },
  {
    href: "/admin/pembayaran",
    label: "Pembayaran",
    hint: "QRIS & pembayaran sewa",
    icon: QrCode,
  },
  {
    href: "/admin/barang",
    label: "Barang",
    hint: "Katalog, stok, tarif, dan foto",
    icon: Package,
  },
  {
    href: "/admin/cp",
    label: "Contact Person",
    hint: "Nomor WhatsApp & cakupan",
    icon: Contact,
  },
  {
    href: "/admin/rekap",
    label: "Rekap & CSV",
    hint: "Arsip LPJ dan ekspor data",
    icon: FileSpreadsheet,
  },
] as const;

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navigasi panel admin" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActivePath(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className="admin-nav-link"
            data-active={active}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={18} aria-hidden className="shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block leading-tight">{item.label}</span>
              <span className="mt-0.5 block truncate text-[0.66rem] font-medium leading-tight opacity-70">
                {item.hint}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({
  admin,
  children,
}: {
  admin: AdminIdentity;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Tetap arahkan ke halaman login meskipun jaringan sedang bermasalah.
    }
    router.replace("/admin/login");
    router.refresh();
    setLoggingOut(false);
  }, [loggingOut, router]);

  const identity = (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-frame bg-accent font-mono text-xs font-bold text-[var(--accent-contrast)]">
        {initials(admin.nama)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-extrabold leading-tight text-text">{admin.nama}</p>
        <p className="truncate font-mono text-[0.64rem] text-muted">{admin.email}</p>
      </div>
    </div>
  );

  const logoutButton = (
    <button
      type="button"
      className="btn btn-sm w-full"
      onClick={handleLogout}
      disabled={loggingOut}
    >
      {loggingOut ? (
        <>
          <span className="spinner" aria-hidden />
          Keluar…
        </>
      ) : (
        <>
          <LogOut size={15} aria-hidden />
          Keluar dari Panel
        </>
      )}
    </button>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <a
        href="#admin-konten"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-bold"
      >
        Lewati ke konten admin
      </a>

      {/* ================= SIDEBAR DESKTOP ================= */}
      <aside className="admin-sidebar fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col lg:flex">
        <div className="flex min-h-[76px] items-center gap-3 border-b-2 border-frame px-4 py-3">
          <BrandLogo />
          <div className="min-w-0">
            <div className="display truncate text-lg leading-none text-text">HIMA TI</div>
            <div className="eyebrow mt-1 text-[0.58rem]">Panel Admin</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="eyebrow mb-2 flex items-center gap-1.5 px-1">
            <ShieldCheck size={13} aria-hidden className="text-accent" />
            Menu operasional
          </div>
          <SidebarNav pathname={pathname} />
        </div>

        <div className="flex flex-col gap-2.5 border-t-2 border-frame p-3">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">{identity}</div>
            <ThemeToggle />
          </div>
          {logoutButton}
          <Link href="/" className="admin-nav-link min-h-[44px]">
            <ExternalLink size={16} aria-hidden className="shrink-0" />
            <span>Lihat situs publik</span>
          </Link>
        </div>
      </aside>

      {/* ================= KONTEN ================= */}
      <div className="flex min-h-dvh flex-col lg:pl-[264px]">
        <header className="sticky top-0 z-40 flex h-[62px] items-center justify-between gap-2 border-b-2 border-frame bg-bg px-3 sm:px-5 lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="btn btn-icon shrink-0"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu panel admin"
              aria-expanded={menuOpen}
            >
              <Menu size={20} aria-hidden />
            </button>
            <Link href="/admin" className="flex min-w-0 items-center gap-2">
              <BrandLogo />
              <span className="hidden min-w-0 flex-col leading-none sm:flex">
                <span className="display text-base text-text">Panel Admin</span>
                <span className="eyebrow mt-1 truncate text-[0.55rem]">HIMA TI POLNES</span>
              </span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            <span
              className="flex h-11 w-11 items-center justify-center border-2 border-frame bg-accent font-mono text-xs font-bold text-[var(--accent-contrast)]"
              title={`${admin.nama} · ${admin.email}`}
              aria-label={`Admin aktif: ${admin.nama}`}
            >
              {initials(admin.nama)}
            </span>
          </div>
        </header>

        <main
          id="admin-konten"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-20 pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8"
        >
          {children}
        </main>

        <footer className="border-t-2 border-border px-4 py-4 text-center font-mono text-[0.62rem] uppercase tracking-[0.08em] text-muted sm:px-6 lg:px-8">
          {BRAND.name} · {BRAND.department} · Panel Arsip &amp; Sewa
        </footer>
      </div>

      {/* ================= DRAWER MENU MOBILE ================= */}
      <Drawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        side="right"
        title="Panel Admin"
        eyebrow={`${BRAND.name} · ${BRAND.department}`}
        footer={
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Link
                href="/"
                className="btn flex-1"
                onClick={() => setMenuOpen(false)}
              >
                <ExternalLink size={15} aria-hidden />
                Situs Publik
              </Link>
              <button type="button" className="btn flex-1" onClick={() => setMenuOpen(false)}>
                Tutup
              </button>
            </div>
            <div className="flex items-center gap-2 border-t-2 border-border pt-2.5">
              <div className="min-w-0 flex-1">{identity}</div>
              <button
                type="button"
                className="btn btn-danger btn-icon shrink-0"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Keluar dari panel admin"
                title="Keluar"
              >
                {loggingOut ? <span className="spinner" aria-hidden /> : <LogOut size={17} aria-hidden />}
              </button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <SidebarNav pathname={pathname} onNavigate={() => setMenuOpen(false)} />
          <div className="panel-soft flex items-start gap-2.5 p-3 text-xs leading-relaxed text-muted">
            <ShieldCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" />
            <p>
              Semua aksi verifikasi, serah terima, dan pengembalian tercatat di audit log
              transaksi. Pastikan dokumen fisik sudah sesuai sebelum menyetujui.
            </p>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
