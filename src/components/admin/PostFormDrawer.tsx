"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  CalendarDays,
  ImageIcon,
  ImagePlus,
  Newspaper,
  Save,
  Trash2,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import {
  KATEGORI_POST_BERITA,
  KATEGORI_POST_EVENT,
  type JenisPost,
} from "@/lib/constants";
import type { PostDTO } from "@/lib/types";
import { fileSizeLabel, isValidISODate, todayISO } from "@/lib/utils";

const MAX_POSTER_BYTES = 5 * 1024 * 1024;
const ALLOWED_POSTER_MIME = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const JENIS_OPTIONS: Array<{ value: JenisPost; label: string; desc: string }> = [
  {
    value: "BERITA",
    label: "Berita",
    desc: "Kabar terbaru, prestasi, pengumuman, atau kerja sama. Tampil di bagian Berita homepage.",
  },
  {
    value: "EVENT",
    label: "Acara",
    desc: "Agenda mendatang: seminar, workshop, lomba, rekrutmen. Tampil di bagian Agenda sampai tanggal selesai.",
  },
];

interface PostFormDrawerProps {
  open: boolean;
  post: PostDTO | null;
  defaultJenis: JenisPost;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Form tambah/edit berita atau acara homepage, termasuk unggah poster/pamflet. */
export function PostFormDrawer({
  open,
  post,
  defaultJenis,
  onClose,
  onSaved,
}: PostFormDrawerProps) {
  const formId = useId();
  const posterInputId = useId();
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const datalistId = `${formId}-kategori`;

  const [jenis, setJenis] = useState<JenisPost>(post?.jenis ?? defaultJenis);
  const [judul, setJudul] = useState(post?.judul ?? "");
  const [kategori, setKategori] = useState(post?.kategori ?? "");
  const [ringkasan, setRingkasan] = useState(post?.ringkasan ?? "");
  const [konten, setKonten] = useState(post?.konten ?? "");
  const [tanggalMulai, setTanggalMulai] = useState(post?.tanggalMulai ?? todayISO());
  const [tanggalSelesai, setTanggalSelesai] = useState(post?.tanggalSelesai ?? "");
  const [waktu, setWaktu] = useState(post?.waktu ?? "");
  const [lokasi, setLokasi] = useState(post?.lokasi ?? "");
  const [tautanPendaftaran, setTautanPendaftaran] = useState(post?.tautanPendaftaran ?? "");
  const [penulis, setPenulis] = useState(post?.penulis ?? "");
  const [published, setPublished] = useState(post ? post.published : true);

  const existingPosterUrl = post?.posterUrl ?? null;
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [removePoster, setRemovePoster] = useState(false);
  const [posterError, setPosterError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEvent = jenis === "EVENT";
  const kategoriSuggestions = isEvent ? KATEGORI_POST_EVENT : KATEGORI_POST_BERITA;

  // Pratinjau lokal untuk poster yang baru dipilih (object URL dibersihkan saat file berganti).
  const posterPreview = useMemo(
    () => (posterFile ? URL.createObjectURL(posterFile) : null),
    [posterFile],
  );
  useEffect(
    () => () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview);
    },
    [posterPreview],
  );

  const previewUrl = posterPreview ?? (removePoster ? null : existingPosterUrl);

  const handleJenisChange = (next: JenisPost) => {
    if (next === jenis) return;
    setJenis(next);
    // Saran kategori berbeda per jenis; kosongkan bila kategori milik daftar jenis lain.
    const current = kategori.trim();
    if (current) {
      const fromBerita = (KATEGORI_POST_BERITA as readonly string[]).includes(current);
      const fromEvent = (KATEGORI_POST_EVENT as readonly string[]).includes(current);
      if (next === "BERITA" && fromEvent) setKategori("");
      if (next === "EVENT" && fromBerita) setKategori("");
    }
  };

  const handlePosterChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    setPosterError(null);
    if (!picked) return;
    if (picked.size > MAX_POSTER_BYTES) {
      setPosterError("Ukuran poster maksimal 5 MB. Kompres gambar terlebih dahulu.");
      event.target.value = "";
      return;
    }
    if (picked.type && !ALLOWED_POSTER_MIME.includes(picked.type)) {
      setPosterError("Format poster harus JPG, PNG, atau WebP.");
      event.target.value = "";
      return;
    }
    setPosterFile(picked);
    setRemovePoster(false);
  };

  const handleRemovePoster = () => {
    setPosterFile(null);
    setPosterError(null);
    setRemovePoster(Boolean(existingPosterUrl));
    if (posterInputRef.current) posterInputRef.current.value = "";
  };

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (busy) return;
    setError(null);
    setPosterError(null);

    if (judul.trim().length < 4) {
      setError("Judul minimal 4 karakter.");
      return;
    }
    if (judul.trim().length > 160) {
      setError("Judul maksimal 160 karakter.");
      return;
    }
    if (!isValidISODate(tanggalMulai)) {
      setError(isEvent ? "Tanggal mulai acara tidak valid." : "Tanggal terbit tidak valid.");
      return;
    }
    if (isEvent && tanggalSelesai && !isValidISODate(tanggalSelesai)) {
      setError("Tanggal selesai tidak valid.");
      return;
    }
    if (isEvent && tanggalSelesai && tanggalSelesai < tanggalMulai) {
      setError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }
    if (
      isEvent &&
      tautanPendaftaran.trim() &&
      !/^https?:\/\/\S+$/i.test(tautanPendaftaran.trim())
    ) {
      setError("Tautan pendaftaran harus diawali http:// atau https://.");
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("jenis", jenis);
      formData.append("judul", judul.trim());
      formData.append("kategori", kategori.trim());
      formData.append("ringkasan", ringkasan.trim());
      formData.append("konten", konten.trim());
      formData.append("tanggalMulai", tanggalMulai);
      formData.append("tanggalSelesai", isEvent ? tanggalSelesai : "");
      formData.append("waktu", isEvent ? waktu.trim() : "");
      formData.append("lokasi", isEvent ? lokasi.trim() : "");
      formData.append("tautanPendaftaran", isEvent ? tautanPendaftaran.trim() : "");
      formData.append("penulis", isEvent ? "" : penulis.trim());
      formData.append("published", String(published));
      if (posterFile) {
        formData.append("poster", posterFile);
      } else if (removePoster && post) {
        formData.append("removePoster", "true");
      }

      const response = await fetch(post ? `/api/admin/posts/${post.id}` : "/api/admin/posts", {
        method: post ? "PATCH" : "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Gagal menyimpan konten. Coba lagi.");
        return;
      }
      const label = post
        ? "Konten berhasil diperbarui."
        : isEvent
          ? "Acara berhasil ditambahkan."
          : "Berita berhasil ditambahkan.";
      onSaved(data.message || label);
      onClose();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const title = post
    ? post.jenis === "EVENT"
      ? "Edit Acara"
      : "Edit Berita"
    : isEvent
      ? "Tambah Acara"
      : "Tulis Berita";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      side="auto"
      wide
      eyebrow={post ? "Edit konten" : "Konten homepage baru"}
      title={title}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn sm:min-w-[110px]"
            onClick={onClose}
            disabled={busy}
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            className="btn btn-primary sm:min-w-[180px]"
            disabled={busy}
          >
            {busy ? (
              <>
                <span className="spinner" aria-hidden />
                Menyimpan…
              </>
            ) : (
              <>
                <Save size={16} aria-hidden />
                {post ? "Simpan Perubahan" : isEvent ? "Tambah Acara" : "Terbitkan Berita"}
              </>
            )}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {error ? (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} aria-hidden className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* ================= 01 · JENIS, JUDUL & KATEGORI ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="post-jenis-title">
          <h3 id="post-jenis-title" className="eyebrow border-b-2 border-border pb-1.5">
            01 · Jenis konten &amp; judul
          </h3>

          <fieldset>
            <legend className="field-label">Jenis konten *</legend>
            <div
              className="grid gap-2 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Jenis konten"
            >
              {JENIS_OPTIONS.map((option) => {
                const active = jenis === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className="choice-card"
                    data-active={active}
                    onClick={() => handleJenisChange(option.value)}
                  >
                    <span className="display text-lg leading-none text-text">
                      {option.label}
                    </span>
                    <span className="text-[0.7rem] leading-relaxed text-muted">
                      {option.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block">
            <span className="field-label">Judul *</span>
            <input
              type="text"
              className="field"
              value={judul}
              onChange={(event) => setJudul(event.target.value)}
              placeholder={
                isEvent
                  ? "Contoh: Seminar Nasional Karier Digital di Era AI"
                  : "Contoh: Workshop UI/UX untuk Mahasiswa Baru"
              }
              maxLength={160}
              autoComplete="off"
              required
            />
            <span className="field-hint mt-1 flex justify-between gap-2">
              <span>Tampil sebagai judul besar di kartu dan drawer detail.</span>
              <span className="shrink-0 font-mono">{judul.length}/160</span>
            </span>
          </label>

          <label className="block">
            <span className="field-label">Kategori</span>
            <input
              type="text"
              className="field"
              value={kategori}
              onChange={(event) => setKategori(event.target.value)}
              placeholder={
                isEvent ? "Seminar, Workshop, Lomba…" : "Kegiatan, Prestasi, Pengumuman…"
              }
              maxLength={40}
              autoComplete="off"
              list={datalistId}
            />
            <datalist id={datalistId}>
              {kategoriSuggestions.map((suggestion) => (
                <option key={suggestion} value={suggestion} />
              ))}
            </datalist>
            <span className="field-hint mt-1 block">
              Tampil sebagai badge kecil di kartu. Pilih dari saran atau ketik bebas.
            </span>
          </label>

          {!isEvent ? (
            <label className="block">
              <span className="field-label">Penulis / divisi</span>
              <input
                type="text"
                className="field"
                value={penulis}
                onChange={(event) => setPenulis(event.target.value)}
                placeholder="Contoh: Departemen Rumah Tangga"
                maxLength={100}
                autoComplete="off"
              />
            </label>
          ) : null}
        </section>

        {/* ================= 02 · ISI KONTEN ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="post-isi-title">
          <h3 id="post-isi-title" className="eyebrow border-b-2 border-border pb-1.5">
            02 · Isi konten
          </h3>

          <label className="block">
            <span className="field-label">Ringkasan</span>
            <textarea
              className="field"
              rows={3}
              value={ringkasan}
              onChange={(event) => setRingkasan(event.target.value)}
              placeholder="Dua sampai tiga kalimat yang merangkum berita atau acara."
              maxLength={320}
            />
            <span className="field-hint mt-1 flex justify-between gap-2">
              <span>Muncul di kartu dan sebagai kutipan pembuka di drawer detail.</span>
              <span className="shrink-0 font-mono">{ringkasan.length}/320</span>
            </span>
          </label>

          <label className="block">
            <span className="field-label">Isi lengkap</span>
            <textarea
              className="field"
              rows={7}
              value={konten}
              onChange={(event) => setKonten(event.target.value)}
              placeholder={
                "Tulis isi berita atau deskripsi acara di sini.\n\nPisahkan paragraf dengan baris baru."
              }
              maxLength={12000}
            />
            <span className="field-hint mt-1 flex justify-between gap-2">
              <span>Pisahkan antar paragraf dengan baris baru.</span>
              <span className="shrink-0 font-mono">{konten.length}/12000</span>
            </span>
          </label>
        </section>

        {/* ================= 03 · POSTER / PAMFLET ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="post-poster-title">
          <h3 id="post-poster-title" className="eyebrow border-b-2 border-border pb-1.5">
            03 · Poster / pamflet
          </h3>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative aspect-[4/5] w-[150px] shrink-0 overflow-hidden border-2 border-frame bg-surface-alt sm:w-[180px]">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Pratinjau poster/pamflet"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
                  <ImageIcon size={26} aria-hidden className="text-accent" />
                  <span className="eyebrow text-[0.54rem] leading-relaxed">
                    Belum ada poster
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <input
                ref={posterInputRef}
                id={posterInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handlePosterChange}
              />
              <label
                htmlFor={posterInputId}
                className="upload-zone"
                style={{ minHeight: 112 }}
              >
                <ImagePlus size={20} aria-hidden className="text-accent" />
                <span className="text-sm font-extrabold">
                  {previewUrl ? "Ganti poster / pamflet" : "Unggah poster / pamflet"}
                </span>
                <span className="text-xs leading-relaxed text-muted">
                  JPG, PNG, atau WebP · maks. 5 MB · otomatis dikonversi ke WebP
                </span>
              </label>

              {posterFile ? (
                <p className="mt-2 break-all text-xs text-muted">
                  File dipilih:{" "}
                  <span className="font-semibold text-text">{posterFile.name}</span> (
                  {fileSizeLabel(posterFile.size)})
                </p>
              ) : previewUrl ? (
                <p className="mt-2 text-xs text-muted">Poster tersimpan dipakai sebagai sampul.</p>
              ) : null}

              {previewUrl || posterFile ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger mt-2.5"
                  onClick={handleRemovePoster}
                >
                  <Trash2 size={14} aria-hidden />
                  Hapus poster
                </button>
              ) : null}

              {posterError ? (
                <p className="alert alert--error mt-2.5 text-xs" role="alert">
                  {posterError}
                </p>
              ) : null}

              <p className="field-hint mt-2.5">
                Poster tampil sebagai sampul kartu (rasio 4:5, disarankan 1080×1350) dan
                ditampilkan penuh di drawer detail. Tanpa poster, homepage memakai sampul
                grafis bawaan.
              </p>
            </div>
          </div>
        </section>

        {/* ================= 04 · JADWAL & PUBLIKASI ================= */}
        <section className="flex flex-col gap-3" aria-labelledby="post-jadwal-title">
          <h3 id="post-jadwal-title" className="eyebrow border-b-2 border-border pb-1.5">
            04 · {isEvent ? "Jadwal & lokasi acara" : "Tanggal terbit & publikasi"}
          </h3>

          {isEvent ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="field-label">Tanggal mulai *</span>
                  <input
                    type="date"
                    className="field"
                    value={tanggalMulai}
                    onChange={(event) => {
                      const value = event.target.value;
                      setTanggalMulai(value);
                      if (tanggalSelesai && value && tanggalSelesai < value) {
                        setTanggalSelesai("");
                      }
                    }}
                    required
                  />
                </label>
                <label className="block">
                  <span className="field-label">Tanggal selesai (opsional)</span>
                  <input
                    type="date"
                    className="field"
                    value={tanggalSelesai}
                    min={tanggalMulai}
                    onChange={(event) => setTanggalSelesai(event.target.value)}
                  />
                  <span className="field-hint mt-1 block">
                    Kosongkan bila acara hanya satu hari.
                  </span>
                </label>
              </div>

              <label className="block">
                <span className="field-label">Waktu pelaksanaan</span>
                <span className="relative block">
                  <CalendarDays
                    size={16}
                    aria-hidden
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="text"
                    className="field pl-9"
                    value={waktu}
                    onChange={(event) => setWaktu(event.target.value)}
                    placeholder="Contoh: 08.30–12.00 WITA"
                    maxLength={80}
                    autoComplete="off"
                  />
                </span>
              </label>

              <label className="block">
                <span className="field-label">Lokasi</span>
                <input
                  type="text"
                  className="field"
                  value={lokasi}
                  onChange={(event) => setLokasi(event.target.value)}
                  placeholder="Contoh: Auditorium Politeknik Negeri Samarinda"
                  maxLength={180}
                  autoComplete="off"
                />
              </label>

              <label className="block">
                <span className="field-label">Tautan pendaftaran (opsional)</span>
                <input
                  type="url"
                  className="field"
                  value={tautanPendaftaran}
                  onChange={(event) => setTautanPendaftaran(event.target.value)}
                  placeholder="https://forms.gle/… atau https://instagram.com/…"
                  maxLength={500}
                  autoComplete="off"
                  inputMode="url"
                />
                <span className="field-hint mt-1 block">
                  Bila diisi, tombol &quot;Daftar&quot; muncul di kartu acara dan drawer
                  detail. Harus diawali http:// atau https://.
                </span>
              </label>
            </>
          ) : (
            <label className="block sm:max-w-[260px]">
              <span className="field-label">Tanggal terbit *</span>
              <input
                type="date"
                className="field"
                value={tanggalMulai}
                onChange={(event) => setTanggalMulai(event.target.value)}
                required
              />
              <span className="field-hint mt-1 block">
                Berita terbaru tampil paling atas di bagian Berita homepage.
              </span>
            </label>
          )}

          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 border-2 border-border bg-surface px-3 py-2.5">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
              checked={published}
              onChange={(event) => setPublished(event.target.checked)}
            />
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-text">
                Terbitkan &amp; tampilkan di homepage
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                Hilangkan centang untuk menyimpan sebagai draf. {isEvent
                  ? "Agenda yang sudah melewati tanggal selesai otomatis tidak tampil di homepage."
                  : "Berita draf tidak tampil di homepage."}
              </span>
            </span>
          </label>

          <p className="flex items-start gap-2 text-[0.7rem] leading-relaxed text-muted">
            <Newspaper size={14} aria-hidden className="mt-0.5 shrink-0 text-accent" />
            <span>
              Perubahan langsung tampil di homepage setelah disimpan (halaman publik
              dirender ulang otomatis).
            </span>
          </p>
        </section>
      </form>
    </Drawer>
  );
}
