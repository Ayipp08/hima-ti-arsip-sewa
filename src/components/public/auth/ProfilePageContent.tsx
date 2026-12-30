"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, LogOut, Package, Ticket, UserCircle } from "lucide-react";
import type { AdminSession } from "@/lib/auth";
import type { LoanDTO } from "@/lib/types";
import {
  JENIS_LOAN_LABEL,
  STATUS_BARANG_META,
  STATUS_SURAT_META,
} from "@/lib/constants";
import { formatDateRangeID, formatRupiah } from "@/lib/utils";

export function ProfilePageContent({
  user,
  loans,
}: {
  user: AdminSession;
  loans: LoanDTO[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    setError(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh();
    } catch {
      setError("Gagal keluar. Coba lagi.");
      setLoggingOut(false);
    }
  };

  return (
    <div className="container-x flex flex-col gap-6 py-10 sm:py-14">
      {/* Ringkasan akun */}
      <section className="border-2 border-frame bg-surface p-5 shadow-[5px_5px_0_var(--shadow-color)] sm:p-7">
        <div className="eyebrow flex items-center gap-1.5">
          <UserCircle size={13} aria-hidden className="text-accent" />
          Akun penyewa
        </div>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="display text-3xl leading-none text-text sm:text-4xl">{user.nama}</h1>
            <p className="mt-2 text-sm text-muted">{user.email}</p>
            <dl className="mt-4 flex flex-col gap-1.5 text-sm text-muted">
              {user.email && (
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-text">Status:</span>
                  <span className="badge badge--accent">Akun aktif</span>
                </div>
              )}
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/ajukan" className="btn btn-primary">
                Ajukan Sewa
              </Link>
              <Link href="/tiket" className="btn">
                Cek Tiket Manual
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            {error ? (
              <div className="alert alert--error" role="alert">
                <span>{error}</span>
              </div>
            ) : null}
            <button
              type="button"
              className="btn w-full sm:w-auto"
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
                  <LogOut size={16} aria-hidden />
                  Keluar
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Riwayat tiket */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Ticket size={18} aria-hidden className="text-accent" />
          <h2 className="display text-2xl text-text sm:text-3xl">Riwayat tiket.</h2>
        </div>

        {loans.length === 0 ? (
          <div className="panel-soft flex flex-col items-start gap-3 p-6 text-sm text-muted">
            <p className="font-bold text-text">Belum ada tiket atas nama akun ini.</p>
            <p>
              Saat mengajukan penyewaan/peminjaman sambil <strong>tetap masuk akun</strong>, tiket
              otomatis tercatat di sini. Tiket lama tetap bisa dicek lewat kode + verifikasi di
              halaman{" "}
              <Link href="/tiket" className="font-bold text-accent underline">
                Cek Tiket
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {loans.map((loan) => (
              <li
                key={loan.id}
                className="border-2 border-frame bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-accent">
                      {loan.kodeTiket}
                    </span>
                    <h3 className="text-lg font-bold leading-snug text-text">
                      {JENIS_LOAN_LABEL[loan.jenis]}{" "}
                      <span className="font-normal text-muted">— {loan.namaPemohon}</span>
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarRange size={14} aria-hidden className="text-accent" />
                        {formatDateRangeID(loan.tglMulai, loan.tglSelesai)}
                      </span>
                      {loan.payment ? (
                        <span>{formatRupiah(loan.payment.jumlah)}</span>                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-1.5 sm:items-end">
                    <span className="badge">{STATUS_SURAT_META[loan.statusSurat].label}</span>
                    <span
                      className={`badge ${
                        loan.statusBarang === "SELESAI_DIKEMBALIKAN" ||
                        loan.statusBarang === "TERLAMBAT"
                          ? ""
                          : "badge--accent"
                      }`}
                    >
                      {STATUS_BARANG_META[loan.statusBarang].label}
                    </span>
                  </div>
                </div>

                {loan.items.length > 0 ? (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t-2 border-border pt-3">
                    <Package size={14} aria-hidden className="text-muted" />
                    {loan.items.map((line) => (
                      <span
                        key={line.id}
                        className="rounded-full border-2 border-border px-2.5 py-1 text-xs text-muted"
                      >
                        {line.nama} × {line.qty}
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
