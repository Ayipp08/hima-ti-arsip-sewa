-- =====================================================================
-- HIMA TI POLNES — Arsip Surat, Peminjaman, & Katalog Penyewaan
-- Skema Database MySQL (import via phpMyAdmin)
--
-- SQLite yang dipakai sekarang di lokal/Netlify-ephemeral digantikan
-- dengan MySQL permanen (db permanen), yang sekaligus mengaktifkan
-- akun publik + riwayat tiket penyewa.
--
-- Cara pakai:
--   1. Buat database (mis. nama `himati_hima_ti`) & pilih di phpMyAdmin.
--   2. Copy isi file ini ke tab SQL lalu "Go".  (utf8mb4 + InnoDB.)
--
-- CATATAN KONSISTENSI DENGAN KODE (src/lib/constants.ts):
--   ENUM dipaket VARCHAR + CHECK agar fleksibel; kode memvalidasi ulang.
--   Tanggal `tanggal_*`/kode tiket disimpan TEXT (ISO, UTC) seperti kini.
--   Kolom yang ber-bintang (*) WAJIB disebut di aplikasi.
-- =====================================================================

-- 1) Buat database aplikasi bila belum ada, lalu pakai.
--    Ganti `himati_hima_ti` bila kamu mau nama lain (mis. `my_db`).
CREATE DATABASE IF NOT EXISTS `himati_hima_ti`
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `himati_hima_ti`;

-- Akun publik (baru, untuk login umum & menyimpan progres/riwayat tiket)
-- Auth disimpan di Auth (email+password) atau cukup di tabel ini; pilih
-- pola A (email+password di tabel ini, hash bcrypt) karena lebih sederhana
-- untuk integrated admin. Dipakai penyewa login cek tiket & riwayat.
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama`          VARCHAR(160) NOT NULL,                -- * nama pemohon default
  `email`         VARCHAR(255) NOT NULL UNIQUE,         -- * login id
  `password_hash` VARCHAR(255) NOT NULL,                -- * bcrypt
  `no_wa`         VARCHAR(40)  DEFAULT NULL,            -- kontak WhatsApp utk tiket
  `instansi`      VARCHAR(255) DEFAULT NULL,            -- instansi/divisi pemohon
  `peran`         VARCHAR(20)  NOT NULL DEFAULT 'PUBLIK', -- 'PUBLIK' | 'ADMIN'
  `aktif`         TINYINT(1)   NOT NULL DEFAULT 1,
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sesi login akun (publik & admin) — stateless cookie HMAC utk admin
-- tetap dipakai; tabel ini opsional bila mau revokasi sesi tersimpan.
DROP TABLE IF EXISTS `sessions`;
CREATE TABLE `sessions` (
  `id`         VARCHAR(64) NOT NULL,                    -- token sesi
  `user_id`    INT UNSIGNED NOT NULL,                   -- ref users.id
  `expires_at` DATETIME    NOT NULL,
  `created_at` DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sessions_user` (`user_id`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`)
    REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Contact person per kategori barang (data admin CRUD)
DROP TABLE IF EXISTS `contact_persons`;
CREATE TABLE `contact_persons` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama`          VARCHAR(160) NOT NULL,
  `divisi`        VARCHAR(160) DEFAULT NULL,
  `no_wa`         VARCHAR(40)  NOT NULL,
  `kategori_scope` VARCHAR(40) DEFAULT NULL,
  `aktif`         TINYINT(1)   NOT NULL DEFAULT 1,
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Barang katalog (audio/visual/event/sekretariat)
DROP TABLE IF EXISTS `items`;
CREATE TABLE `items` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kode`         VARCHAR(40)  NOT NULL UNIQUE,           -- AUD-001, SEK-001, ...
  `nama`         VARCHAR(255) NOT NULL,
  `kategori`     VARCHAR(20)  NOT NULL,                  -- AUDIO|VISUAL|EVENT|SEKRETARIAT
  `tipe_layanan` VARCHAR(20)  NOT NULL DEFAULT 'KEDUANYA', -- SEWA|INTERNAL|KEDUANYA
  `tarif_sewa`   BIGINT       NOT NULL DEFAULT 0,        -- Rupiah per hari
  `stok_total`   INT          NOT NULL DEFAULT 1,
  `status_fisik` VARCHAR(20)  NOT NULL DEFAULT 'NORMAL', -- NORMAL|MAINTENANCE
  `deskripsi`    TEXT,
  `kelengkapan`  TEXT,                                   -- satu per baris
  `foto_url`     VARCHAR(255) DEFAULT NULL,
  `cp_id`        INT UNSIGNED DEFAULT NULL,
  `archived_at`  DATETIME     DEFAULT NULL,
  `created_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_items_kategori` (`kategori`),
  CONSTRAINT `fk_items_cp` FOREIGN KEY (`cp_id`)
    REFERENCES `contact_persons`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Transaksi peminjaman & penyewaan (satu baris per tiket)
-- `user_id` (baru) mengaitkan tiket ke akun publik pemohon utk riwayat.
DROP TABLE IF EXISTS `loans`;
CREATE TABLE `loans` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kode_tiket`    VARCHAR(40)  NOT NULL UNIQUE,          -- DRT-TAHUN-XXXX
  `jenis`         VARCHAR(20)  NOT NULL,                 -- PENYEWAAN|PEMINJAMAN
  `user_id`       INT UNSIGNED DEFAULT NULL,             -- *(baru) akun publik pemilik
  `nama_pemohon`  VARCHAR(160) NOT NULL,
  `instansi_divisi` VARCHAR(255) DEFAULT NULL,
  `kontak_wa`     VARCHAR(40)  NOT NULL,
  `tgl_mulai`     VARCHAR(30)  NOT NULL,                 -- ISO; pakai DATE bila siap migrasi kode
  `tgl_selesai`   VARCHAR(30)  NOT NULL,
  `status_surat`  VARCHAR(30)  NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI',
  `status_barang` VARCHAR(30)  NOT NULL DEFAULT 'DRAFT_PENGAJUAN',
  `catatan_admin` TEXT,
  `checklist_keluar` MEDIUMTEXT NOT NULL,                -- JSON array
  `checklist_kembali` MEDIUMTEXT NOT NULL,               -- JSON array
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `diserahkan_pada` DATETIME   DEFAULT NULL,
  `dikembalikan_pada` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_loans_user` (`user_id`),
  KEY `idx_loans_status_surat` (`status_surat`),
  KEY `idx_loans_kode` (`kode_tiket`),
  CONSTRAINT `fk_loans_user` FOREIGN KEY (`user_id`)
    REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Baris barang per transaksi (kondisi keluar/masuk per item)
DROP TABLE IF EXISTS `loan_items`;
CREATE TABLE `loan_items` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `loan_id`       INT UNSIGNED NOT NULL,
  `item_id`       INT UNSIGNED NOT NULL,
  `qty`           INT          NOT NULL DEFAULT 1,
  `kondisi_keluar` VARCHAR(200) DEFAULT NULL,
  `kondisi_masuk` VARCHAR(200) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_loan_items_loan` (`loan_id`),
  CONSTRAINT `fk_loan_items_loan` FOREIGN KEY (`loan_id`)
    REFERENCES `loans`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_loan_items_item` FOREIGN KEY (`item_id`)
    REFERENCES `items`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dokumen surat (masuk & foto isi surat) + berkas lampiran
DROP TABLE IF EXISTS `documents`;
CREATE TABLE `documents` (
  `id`              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `loan_id`         INT UNSIGNED NOT NULL,
  `tipe_dokumen`    VARCHAR(30)  NOT NULL,               -- SURAT_MASUK|FOTO_ISI_SURAT|...
  `jenis_surat`     VARCHAR(30)  DEFAULT NULL,           -- UNDANGAN|PEMINJAMAN
  `file_path`       VARCHAR(255) NOT NULL,               -- path di storage
  `status_verifikasi` VARCHAR(10) NOT NULL DEFAULT 'PENDING', -- PENDING|VALID|REVISI
  `original_name`   VARCHAR(255) DEFAULT NULL,
  `mime_type`       VARCHAR(100) DEFAULT NULL,
  `size_bytes`      BIGINT       DEFAULT NULL,
  `fase`            VARCHAR(10)  DEFAULT NULL,           -- KELUAR|KEMBALI
  `uploaded_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_documents_loan` (`loan_id`),
  CONSTRAINT `fk_documents_loan` FOREIGN KEY (`loan_id`)
    REFERENCES `loans`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Audit log setiap aksi pada transaksi
DROP TABLE IF EXISTS `loan_logs`;
CREATE TABLE `loan_logs` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `loan_id`    INT UNSIGNED NOT NULL,
  `aksi`       VARCHAR(120) NOT NULL,
  `aktor`      VARCHAR(160) NOT NULL,
  `catatan`    TEXT,
  `track`      VARCHAR(20)  NOT NULL DEFAULT 'SISTEM',   -- SURAT|BARANG|PEMBAYARAN|SISTEM
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_loan_logs_loan` (`loan_id`),
  CONSTRAINT `fk_loan_logs_loan` FOREIGN KEY (`loan_id`)
    REFERENCES `loans`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tagihan pembayaran penyewaan (satu per transaksi PENYEWAAN)
DROP TABLE IF EXISTS `payments`;
CREATE TABLE `payments` (
  `id`             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `loan_id`        INT UNSIGNED NOT NULL UNIQUE,
  `jumlah`         BIGINT       NOT NULL DEFAULT 0,
  `metode`         VARCHAR(20)  DEFAULT NULL,            -- TRANSFER|CASH|QRIS
  `status`         VARCHAR(25)  NOT NULL DEFAULT 'BELUM_BAYAR', -- BELUM_BAYAR|MENUNGGU_KONFIRMASI|LUNAS
  `diklaim_pada`   DATETIME     DEFAULT NULL,
  `dibayar_pada`   DATETIME     DEFAULT NULL,
  `dikonfirmasi_oleh` VARCHAR(160) DEFAULT NULL,
  `catatan`        TEXT DEFAULT NULL,
  `created_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_payments_loan` (`loan_id`),
  CONSTRAINT `fk_payments_loan` FOREIGN KEY (`loan_id`)
    REFERENCES `loans`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Konten homepage: berita & acara (satu tabel; kolom acara dibiarkan null utk berita)
DROP TABLE IF EXISTS `posts`;
CREATE TABLE `posts` (
  `id`                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `jenis`              VARCHAR(10)  NOT NULL DEFAULT 'BERITA', -- BERITA|EVENT
  `judul`              VARCHAR(255) NOT NULL,
  `kategori`           VARCHAR(80)  DEFAULT NULL,
  `ringkasan`          TEXT         NOT NULL,
  `konten`             TEXT,
  `poster_file`        VARCHAR(255) DEFAULT NULL,        -- nama di storage/uploads/posters/
  `tanggal_mulai`      VARCHAR(30)  NOT NULL,            -- ISO
  `tanggal_selesai`    VARCHAR(30)  DEFAULT NULL,
  `waktu`              VARCHAR(60)  DEFAULT NULL,
  `lokasi`             VARCHAR(255) DEFAULT NULL,
  `tautan_pendaftaran` VARCHAR(500) DEFAULT NULL,
  `penulis`            VARCHAR(160) DEFAULT NULL,
  `published`          TINYINT(1)   NOT NULL DEFAULT 1,
  `created_at`         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_posts_jenis` (`jenis`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pengaturan aplikasi key-value (mis. QRIS merchant)
DROP TABLE IF EXISTS `settings`;
CREATE TABLE `settings` (
  `key`        VARCHAR(120) NOT NULL,
  `value`      TEXT         NOT NULL,
  `updated_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
