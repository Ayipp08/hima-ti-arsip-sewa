"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Mail, User } from "lucide-react";
export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Email wajib diisi.");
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
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        admin?: { peran?: string };
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Email atau kata sandi salah.");
        return;
      }
      // Admin langsung dibawa ke dashboard, penyewa ke profil/riwayat.
      router.replace(data.admin?.peran === "ADMIN" ? "/admin" : "/profil");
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

      <button type="submit" className="btn btn-primary mt-1 w-full" disabled={submitting}>
        {submitting ? (
          <>
            <span className="spinner" aria-hidden />
            Memeriksa akun…
          </>
        ) : (
          <>
            Masuk
            <User size={16} aria-hidden />
          </>
        )}
      </button>
    </form>
  );
}
