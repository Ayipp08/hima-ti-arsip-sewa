import type { StatusBarang, StatusSurat } from "./constants";

export interface LoanSnapshot {
  statusSurat: StatusSurat;
  statusBarang: StatusBarang;
}

export type TransitionAction =
  | "APPROVE"
  | "REQUEST_REVISION"
  | "REJECT"
  | "PICKUP"
  | "REPORT_RETURN"
  | "RETURN_GOOD"
  | "RETURN_ISSUE"
  | "RESOLVE_ISSUE"
  | "MARK_LATE"
  | "UPLOAD_REVISION";

export interface TransitionOptions {
  override?: boolean;
  overrideNote?: string;
  note?: string;
  isOverdue?: boolean;
}

export interface TransitionResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Guard transisi status. Status surat dan status barang tidak pernah
 * digabung; aturan mengikuti bagian 5 spesifikasi.
 */
export function canTransition(
  loan: LoanSnapshot,
  action: TransitionAction,
  options: TransitionOptions = {},
): TransitionResult {
  const { statusSurat, statusBarang } = loan;

  switch (action) {
    case "APPROVE": {
      if (statusBarang !== "DRAFT_PENGAJUAN") {
        return { allowed: false, reason: "Pengajuan sudah diproses sebelumnya." };
      }
      if (statusSurat === "DITOLAK") {
        return { allowed: false, reason: "Pengajuan yang ditolak tidak dapat disetujui." };
      }
      if (statusSurat === "PERLU_REVISI") {
        return {
          allowed: false,
          reason: "Surat masih berstatus perlu revisi. Tunggu unggahan perbaikan dari pemohon.",
        };
      }
      if (statusSurat === "TERVERIFIKASI") {
        return { allowed: true };
      }
      return { allowed: true };
    }

    case "REQUEST_REVISION": {
      if (statusBarang !== "DRAFT_PENGAJUAN") {
        return { allowed: false, reason: "Revisi hanya dapat diminta sebelum pengajuan disetujui." };
      }
      if (!["MENUNGGU_VERIFIKASI", "BELUM_ADA_SURAT"].includes(statusSurat)) {
        return { allowed: false, reason: "Status surat saat ini tidak dapat diminta revisi." };
      }
      if (!options.note || options.note.trim().length < 5) {
        return { allowed: false, reason: "Catatan revisi wajib diisi (minimal 5 karakter)." };
      }
      return { allowed: true };
    }

    case "REJECT": {
      if (statusBarang !== "DRAFT_PENGAJUAN") {
        return { allowed: false, reason: "Pengajuan hanya dapat ditolak sebelum disetujui." };
      }
      if (!["MENUNGGU_VERIFIKASI", "BELUM_ADA_SURAT", "PERLU_REVISI"].includes(statusSurat)) {
        return { allowed: false, reason: "Status surat saat ini tidak dapat ditolak." };
      }
      if (!options.note || options.note.trim().length < 5) {
        return { allowed: false, reason: "Alasan penolakan wajib diisi (minimal 5 karakter)." };
      }
      return { allowed: true };
    }

    case "PICKUP": {
      if (statusBarang !== "DISETUJUI_MENUNGGU_AMBIL") {
        return { allowed: false, reason: "Barang belum berstatus siap diambil." };
      }
      if (statusSurat === "PERLU_REVISI" || statusSurat === "DITOLAK") {
        if (!options.override) {
          return {
            allowed: false,
            reason:
              "Surat masih perlu revisi atau ditolak. Gunakan override eksplisit dengan catatan audit.",
          };
        }
        if (!options.overrideNote || options.overrideNote.trim().length < 5) {
          return { allowed: false, reason: "Catatan override wajib diisi minimal 5 karakter." };
        }
      }
      return { allowed: true };
    }

    case "REPORT_RETURN": {
      if (!["SEDANG_DIPINJAM", "TERLAMBAT"].includes(statusBarang)) {
        return { allowed: false, reason: "Barang tidak sedang dalam status dipinjam." };
      }
      return { allowed: true };
    }

    case "RETURN_GOOD":
    case "RETURN_ISSUE": {
      if (
        !["SEDANG_DIPINJAM", "TERLAMBAT", "MENUNGGU_KONFIRMASI_BALIK"].includes(statusBarang)
      ) {
        return { allowed: false, reason: "Barang tidak sedang keluar atau menunggu konfirmasi kembali." };
      }
      if (
        action === "RETURN_ISSUE" &&
        (!options.note || options.note.trim().length < 5)
      ) {
        return { allowed: false, reason: "Catatan masalah wajib diisi minimal 5 karakter." };
      }
      return { allowed: true };
    }

    case "RESOLVE_ISSUE": {
      if (statusBarang !== "BERMASALAH") {
        return { allowed: false, reason: "Transaksi tidak berstatus bermasalah." };
      }
      if (!options.note || options.note.trim().length < 5) {
        return { allowed: false, reason: "Catatan penyelesaian wajib diisi minimal 5 karakter." };
      }
      return { allowed: true };
    }

    case "MARK_LATE": {
      if (!["DISETUJUI_MENUNGGU_AMBIL", "SEDANG_DIPINJAM", "MENUNGGU_KONFIRMASI_BALIK"].includes(statusBarang)) {
        return { allowed: false, reason: "Status barang tidak dapat ditandai terlambat." };
      }
      if (!options.isOverdue) {
        return { allowed: false, reason: "Belum melewati tanggal selesai." };
      }
      return { allowed: true };
    }

    case "UPLOAD_REVISION": {
      if (statusSurat !== "PERLU_REVISI") {
        return { allowed: false, reason: "Pengajuan tidak sedang menunggu revisi surat." };
      }
      if (statusBarang !== "DRAFT_PENGAJUAN") {
        return { allowed: false, reason: "Pengajuan sudah diproses dan tidak dapat direvisi." };
      }
      return { allowed: true };
    }

    default:
      return { allowed: false, reason: "Aksi tidak dikenal." };
  }
}

/** Status barang yang dapat ditandai terlambat saat tanggal selesai terlewati. */
export function overdueCandidateStatuses(): StatusBarang[] {
  return ["DISETUJUI_MENUNGGU_AMBIL", "SEDANG_DIPINJAM", "MENUNGGU_KONFIRMASI_BALIK"];
}
