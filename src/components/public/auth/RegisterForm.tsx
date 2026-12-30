"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Eye, EyeOff, KeyRound, Mail, Phone, User } from "lucide-react";

export function RegisterForm() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [noWa, setNoWa] = useState("");
  const [instansi, setInstansi] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama, email, password, noWa, instansi }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Pendaftaran gagal. Coba lagi.");
        return;
      }
      router.replace("/profil");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {error ? (
        <div className="alert alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <label className="block">
        <span className="field-label">Nama lengkap</span>
        <span className="relative block">
          <User
            size={17}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            className="field pl-10"
            value={nama}
            onChange={(event) => setNama(event.target.value)}
            placeholder="Nama kamu"
            autoComplete="name"
            maxLength={160}
            required
          />
        </span>
      </label>

      <label className="block">
        <span className="field-label">Email</span>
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
            placeholder="nama@email.com"
            autoComplete="email"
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
            placeholder="Minimal 8 karakter"
            autoComplete="new-password"
            maxLength={200}
            minLength={8}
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

      <label className="block">
        <span className="field-label">Nomor WhatsApp (opsional)</span>
        <span className="relative block">
          <Phone
            size={17}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="tel"
            className="field pl-10"
            value={noWa}
            onChange={(event) => setNoWa(event.target.value)}
            placeholder="628xxxx"
            autoComplete="tel"
            inputMode="tel"
            maxLength={40}
          />
        </span>
      </label>

      <label className="block">
        <span className="field-label">Instansi / divisi (opsional)</span>
        <span className="relative block">
          <Building2
            size={17}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            className="field pl-10"
            value={instansi}
            onChange={(event) => setInstansi(event.target.value)}
            placeholder="Contoh: BEM POLNES"
            maxLength={255}
          />
        </span>
      </label>

      <button type="submit" className="btn btn-primary mt-1 w-full" disabled={submitting}>
        {submitting ? (
          <>
            <span className="spinner" aria-hidden />
            Membuat akun…
          </>
        ) : (
          <>
            Daftar
            <ArrowRight size={16} aria-hidden />
          </>
        )}
      </button>
    </form>
  );
}
