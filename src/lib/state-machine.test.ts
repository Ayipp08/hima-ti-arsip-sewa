import { describe, expect, it } from "vitest";
import type { StatusBarang, StatusSurat } from "./constants";
import { canTransition, overdueCandidateStatuses } from "./state-machine";

function snapshot(statusSurat: StatusSurat, statusBarang: StatusBarang) {
  return { statusSurat, statusBarang };
}

describe("canTransition — verifikasi surat", () => {
  it("menyetujui pengajuan draft yang suratnya sudah masuk atau belum ada", () => {
    expect(canTransition(snapshot("MENUNGGU_VERIFIKASI", "DRAFT_PENGAJUAN"), "APPROVE").allowed).toBe(
      true,
    );
    expect(canTransition(snapshot("BELUM_ADA_SURAT", "DRAFT_PENGAJUAN"), "APPROVE").allowed).toBe(
      true,
    );
  });

  it("menolak persetujuan saat surat perlu revisi atau sudah ditolak", () => {
    expect(canTransition(snapshot("PERLU_REVISI", "DRAFT_PENGAJUAN"), "APPROVE").allowed).toBe(
      false,
    );
    expect(canTransition(snapshot("DITOLAK", "DRAFT_PENGAJUAN"), "APPROVE").allowed).toBe(false);
  });

  it("tidak dapat menyetujui pengajuan yang sudah diproses", () => {
    expect(
      canTransition(snapshot("TERVERIFIKASI", "SEDANG_DIPINJAM"), "APPROVE").allowed,
    ).toBe(false);
  });

  it("revisi wajib memakai catatan minimal 5 karakter", () => {
    const base = snapshot("MENUNGGU_VERIFIKASI", "DRAFT_PENGAJUAN");
    expect(canTransition(base, "REQUEST_REVISION").allowed).toBe(false);
    expect(canTransition(base, "REQUEST_REVISION", { note: "ok" }).allowed).toBe(false);
    expect(
      canTransition(base, "REQUEST_REVISION", { note: "Lampirkan surat yang benar" }).allowed,
    ).toBe(true);
    expect(
      canTransition(snapshot("TERVERIFIKASI", "DRAFT_PENGAJUAN"), "REQUEST_REVISION", {
        note: "Lampirkan surat yang benar",
      }).allowed,
    ).toBe(false);
  });

  it("penolakan wajib memakai alasan minimal 5 karakter", () => {
    expect(
      canTransition(snapshot("BELUM_ADA_SURAT", "DRAFT_PENGAJUAN"), "REJECT").allowed,
    ).toBe(false);
    expect(
      canTransition(snapshot("BELUM_ADA_SURAT", "DRAFT_PENGAJUAN"), "REJECT", {
        note: "Barang tidak tersedia untuk instansi luar",
      }).allowed,
    ).toBe(true);
  });
});

describe("canTransition — jalur fisik barang", () => {
  it("serah terima hanya dari status siap diambil", () => {
    expect(
      canTransition(snapshot("TERVERIFIKASI", "DISETUJUI_MENUNGGU_AMBIL"), "PICKUP").allowed,
    ).toBe(true);
    expect(
      canTransition(snapshot("TERVERIFIKASI", "SEDANG_DIPINJAM"), "PICKUP").allowed,
    ).toBe(false);
  });

  it("serah terima dengan surat bermasalah wajib override eksplisit + catatan", () => {
    const base = snapshot("PERLU_REVISI", "DISETUJUI_MENUNGGU_AMBIL");
    expect(canTransition(base, "PICKUP").allowed).toBe(false);
    expect(canTransition(base, "PICKUP", { override: true }).allowed).toBe(false);
    expect(
      canTransition(base, "PICKUP", { override: true, overrideNote: "x" }).allowed,
    ).toBe(false);
    expect(
      canTransition(base, "PICKUP", {
        override: true,
        overrideNote: "Surat menyusul, disetujui pimpinan",
      }).allowed,
    ).toBe(true);
  });

  it("lapor kembali hanya saat barang sedang dipinjam atau terlambat", () => {
    expect(canTransition(snapshot("TERVERIFIKASI", "SEDANG_DIPINJAM"), "REPORT_RETURN").allowed).toBe(
      true,
    );
    expect(canTransition(snapshot("TERVERIFIKASI", "TERLAMBAT"), "REPORT_RETURN").allowed).toBe(
      true,
    );
    expect(
      canTransition(snapshot("TERVERIFIKASI", "DISETUJUI_MENUNGGU_AMBIL"), "REPORT_RETURN")
        .allowed,
    ).toBe(false);
    expect(
      canTransition(snapshot("TERVERIFIKASI", "MENUNGGU_KONFIRMASI_BALIK"), "REPORT_RETURN")
        .allowed,
    ).toBe(false);
  });

  it("pengembalian baik diterima dari status keluar maupun menunggu konfirmasi", () => {
    for (const statusBarang of [
      "SEDANG_DIPINJAM",
      "TERLAMBAT",
      "MENUNGGU_KONFIRMASI_BALIK",
    ] as const) {
      expect(canTransition(snapshot("TERVERIFIKASI", statusBarang), "RETURN_GOOD").allowed).toBe(
        true,
      );
    }
    expect(canTransition(snapshot("TERVERIFIKASI", "DRAFT_PENGAJUAN"), "RETURN_GOOD").allowed).toBe(
      false,
    );
  });

  it("pengembalian bermasalah wajib catatan minimal 5 karakter", () => {
    const base = snapshot("TERVERIFIKASI", "SEDANG_DIPINJAM");
    expect(canTransition(base, "RETURN_ISSUE").allowed).toBe(false);
    expect(canTransition(base, "RETURN_ISSUE", { note: "rusa" }).allowed).toBe(false);
    expect(canTransition(base, "RETURN_ISSUE", { note: "Kabel mic putus" }).allowed).toBe(true);
  });

  it("penyelesaian masalah hanya untuk status BERMASALAH", () => {
    expect(
      canTransition(snapshot("TERVERIFIKASI", "BERMASALAH"), "RESOLVE_ISSUE", {
        note: "Penggantian sudah diterima",
      }).allowed,
    ).toBe(true);
    expect(
      canTransition(snapshot("TERVERIFIKASI", "BERMASALAH"), "RESOLVE_ISSUE").allowed,
    ).toBe(false);
    expect(
      canTransition(snapshot("TERVERIFIKASI", "SEDANG_DIPINJAM"), "RESOLVE_ISSUE", {
        note: "Penggantian sudah diterima",
      }).allowed,
    ).toBe(false);
  });

  it("tanda terlambat butuh status aktif dan tanggal yang sudah lewat", () => {
    const base = snapshot("TERVERIFIKASI", "SEDANG_DIPINJAM");
    expect(canTransition(base, "MARK_LATE").allowed).toBe(false);
    expect(canTransition(base, "MARK_LATE", { isOverdue: true }).allowed).toBe(true);
    expect(
      canTransition(snapshot("TERVERIFIKASI", "TERLAMBAT"), "MARK_LATE", { isOverdue: true })
        .allowed,
    ).toBe(false);
    expect(overdueCandidateStatuses()).toEqual([
      "DISETUJUI_MENUNGGU_AMBIL",
      "SEDANG_DIPINJAM",
      "MENUNGGU_KONFIRMASI_BALIK",
    ]);
  });

  it("revisi surat oleh pemohon hanya saat PERLU_REVISI dan masih draft", () => {
    expect(
      canTransition(snapshot("PERLU_REVISI", "DRAFT_PENGAJUAN"), "UPLOAD_REVISION").allowed,
    ).toBe(true);
    expect(
      canTransition(snapshot("MENUNGGU_VERIFIKASI", "DRAFT_PENGAJUAN"), "UPLOAD_REVISION")
        .allowed,
    ).toBe(false);
    expect(
      canTransition(snapshot("PERLU_REVISI", "SEDANG_DIPINJAM"), "UPLOAD_REVISION").allowed,
    ).toBe(false);
  });
});
