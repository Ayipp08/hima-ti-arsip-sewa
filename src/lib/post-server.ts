import type { PostFormInput } from "./validation";

/**
 * Menyamakan field form berita/acara menjadi nilai kolom tabel `posts`.
 * Kolom khusus acara dipastikan kosong untuk berita.
 */
export function postRowValues(data: PostFormInput) {
  const isEvent = data.jenis === "EVENT";
  return {
    jenis: data.jenis,
    judul: data.judul,
    kategori: data.kategori || null,
    ringkasan: data.ringkasan || "",
    konten: data.konten || null,
    tanggalMulai: data.tanggalMulai,
    tanggalSelesai: isEvent && data.tanggalSelesai ? data.tanggalSelesai : null,
    waktu: isEvent && data.waktu ? data.waktu : null,
    lokasi: isEvent && data.lokasi ? data.lokasi : null,
    tautanPendaftaran: isEvent && data.tautanPendaftaran ? data.tautanPendaftaran : null,
    penulis: data.penulis || null,
    published: data.published,
  };
}
