"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";

// Petunjuk akun demo bersifat opsional dan tidak hard-coded: hanya tampil bila
// NEXT_PUBLIC_SHOW_DEMO_HINT=true beserta NEXT_PUBLIC_DEMO_EMAIL & NEXT_PUBLIC_DEMO_PASSWORD.
// Kredensial admin asli tidak pernah ditampilkan di halaman publik.
const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL || "";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD || "";

export function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const showDemoHint =
    process.env.NEXT_PUBLIC_SHOW_DEMO_HINT === "true" &&
    DEMO_EMAIL.trim() !== "" &&
    DEMO_PASSWORD !== "";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Email admin wajib diisi.");
      return;
    }
    if (!password) {
      setError("Kata sandi wajib diisi.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Email atau kata sandi salah.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-bg">
      <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-60" />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-24 h-72 w-72 border-[3px] border-frame bg-accent/10"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -left-10 h-56 w-56 bg-accent/10"
      />

      <header className="relative z-10 border-b-2 border-frame bg-surface">
        <div className="container-x flex h-[64px] items-center justify-between gap-3 sm:h-[72px]">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5">
            <BrandLogo />
            <span className="hidden min-w-0 flex-col leading-none sm:flex">
              <span className="display text-lg text-text">HIMA TI POLNES</span>
              <span className="eyebrow mt-1 truncate text-[0.58rem]">
                Panel Admin · {BRAND.department}
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex">
              <Link href="/" className="btn btn-sm">
                <ArrowLeft size={15} aria-hidden />
                Katalog
              </Link>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[920px] lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          {/* Panel informasi */}
          <section className="hidden flex-col justify-between border-2 border-frame bg-[var(--footer-bg)] p-8 text-white lg:flex">
            <div>
              <span className="sticker-tag">
                <ShieldCheck size={13} aria-hidden />
                Akses terbatas
              </span>
              <h1 className="display mt-6 text-5xl leading-[1.02]">
                Panel
                <br />
                <span className="text-[var(--tone-blue)]">Admin.</span>
              </h1>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
                Verifikasi surat, catat serah terima barang, kelola katalog &amp; foto barang,
                dan ekspor rekap LPJ {BRAND.department} dalam satu tempat.
              </p>
            </div>
            <ul className="mt-10 flex flex-col gap-3 text-sm text-white/80">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-[var(--tone-blue)]">01</span>
                Dua jalur status tetap terpisah: surat &amp; fisik barang.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-[var(--tone-blue)]">02</span>
                Setiap aksi tercatat di audit log transaksi.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-[var(--tone-blue)]">03</span>
                Dokumen surat hanya bisa diakses setelah login.
              </li>
            </ul>
            <p className="mt-8 font-mono text-[0.64rem] uppercase tracking-[0.12em] text-white/50">
              {BRAND.institution}
            </p>
          </section>

          {/* Form login */}
          <section className="border-2 border-frame bg-surface p-5 shadow-[5px_5px_0_var(--shadow-color)] sm:p-8 lg:border-l-0">
            <div className="eyebrow flex items-center gap-1.5">
              <Lock size={13} aria-hidden className="text-accent" />
              Login admin
            </div>
            <h2 className="display mt-2 text-4xl leading-[1.05] text-text sm:text-[2.6rem]">
              Masuk<span className="text-accent">.</span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Gunakan akun admin yang terdaftar untuk mengelola arsip surat, peminjaman, dan
              katalog penyewaan.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
              {error ? (
                <div className="alert alert--error" role="alert">
                  <span>{error}</span>
                </div>
              ) : null}

              <label className="block">
                <span className="field-label">Email admin</span>
                <span className="relative block">
                  <Mail
                    size={17}
                    aria-hidden
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="email"
                    className="field pl-10"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@email.com"
                    autoComplete="username"
                    inputMode="email"
                    maxLength={160}
                    required
                  />
                </span>
              </label>

              <label className="block">
                <span className="field-label">Kata sandi</span>
                <span className="relative block">
                  <KeyRound
                    size={17}
                    aria-hidden
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    className="field pl-10 pr-12"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    maxLength={200}
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted hover:text-text"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                  </button>
                </span>
              </label>

              <button
                type="submit"
                className="btn btn-primary mt-1 w-full"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <span className="spinner" aria-hidden />
                    Memeriksa akun…
                  </>
                ) : (
                  <>
                    Masuk ke Panel
                    <ArrowRight size={16} aria-hidden />
                  </>
                )}
              </button>
            </form>

            {showDemoHint ? (
              <div className="panel-soft mt-5 p-3.5 text-xs leading-relaxed text-muted">
                <div className="flex items-start gap-2">
                  <Info size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-text">Akun awal (demo)</p>
                    <p className="mt-1">
                      Email: <span className="font-mono font-bold text-text">{DEMO_EMAIL}</span>
                      <br />
                      Sandi: <span className="font-mono font-bold text-text">{DEMO_PASSWORD}</span>
                    </p>
                    <p className="mt-1.5">
                      Petunjuk ini diatur lewat environment{" "}
                      <span className="font-mono">NEXT_PUBLIC_SHOW_DEMO_HINT</span>,{" "}
                      <span className="font-mono">NEXT_PUBLIC_DEMO_EMAIL</span>, dan{" "}
                      <span className="font-mono">NEXT_PUBLIC_DEMO_PASSWORD</span>.
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm mt-2.5"
                      onClick={() => {
                        setEmail(DEMO_EMAIL);
                        setPassword(DEMO_PASSWORD);
                        setError(null);
                      }}
                    >
                      Isi otomatis
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-5 border-t-2 border-border pt-4 text-center text-xs text-muted">
              <Link href="/" className="footer-link !text-muted hover:!text-text">
                <ArrowLeft size={14} aria-hidden className="mr-1.5" />
                Kembali ke katalog publik
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="relative z-10 border-t-2 border-frame bg-surface px-4 py-3 text-center font-mono text-[0.62rem] uppercase tracking-[0.08em] text-muted">
        {BRAND.name} · {BRAND.department} · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
