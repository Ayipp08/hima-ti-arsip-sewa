import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte } from "drizzle-orm";
import { getDb } from "@/db";
import {
  contactPersons,
  documents,
  items,
  loanItems,
  loanLogs,
  loans,
  payments,
  posts,
} from "@/db/schema";
import {
  LOCKING_STATUS_BARANG,
  STATUS_FISIK_LIST,
  type Kategori,
  type StatusBarang,
  type StatusFisik,
  type TipeLayanan,
} from "./constants";
import { computeAvailability } from "./availability";
import { mapPaymentRow } from "./payment-server";
import { posterUrl } from "./storage";
import {
  canTransition,
  overdueCandidateStatuses,
  type TransitionAction,
} from "./state-machine";
import { todayISO } from "./utils";
import type {
  AvailabilityDTO,
  CatalogItemDTO,
  ContactDTO,
  DocumentDTO,
  ItemDTO,
  LoanDTO,
  LoanLogDTO,
  PostDTO,
} from "./types";
import type { JenisPost } from "./constants";

export function splitLines(text: string | null | undefined): string[] {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function parseStringArray(text: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(text || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

type ContactRow = typeof contactPersons.$inferSelect;
type ItemRow = typeof items.$inferSelect;
type LoanRow = typeof loans.$inferSelect;
type PostRow = typeof posts.$inferSelect;

function toMs(date: Date | null | undefined): number | null {
  return date ? date.getTime() : null;
}

function mapPost(row: PostRow): PostDTO {
  return {
    id: row.id,
    jenis: (row.jenis === "EVENT" ? "EVENT" : "BERITA") as JenisPost,
    judul: row.judul,
    kategori: row.kategori ?? "",
    ringkasan: row.ringkasan ?? "",
    konten: row.konten ?? "",
    posterUrl: row.posterFile ? posterUrl(row.posterFile) : null,
    tanggalMulai: row.tanggalMulai,
    tanggalSelesai: row.tanggalSelesai ?? null,
    waktu: row.waktu ?? "",
    lokasi: row.lokasi ?? "",
    tautanPendaftaran: row.tautanPendaftaran ?? null,
    penulis: row.penulis ?? "",
    published: Boolean(row.published),
    createdAt: toMs(row.createdAt) ?? 0,
    updatedAt: toMs(row.updatedAt) ?? 0,
  };
}

/** Semua konten (berita & acara) untuk panel admin, terbaru lebih dulu. */
export async function getAllPostsAdmin(): Promise<PostDTO[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(posts)
    .orderBy(desc(posts.tanggalMulai), desc(posts.id));
  return rows.map(mapPost);
}

/**
 * Konten homepage:
 * - `news`: berita terbit, terbaru lebih dulu.
 * - `events`: acara terbit yang belum lewat (tanggal selesai/mulai >= hari ini),
 *   diurutkan dari yang paling dekat.
 */
export async function getHomePosts(
  today = todayISO(),
): Promise<{ news: PostDTO[]; events: PostDTO[] }> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(posts)
    .where(eq(posts.published, true))
    .orderBy(desc(posts.tanggalMulai), desc(posts.id));
  const mapped = rows.map(mapPost);
  const news = mapped.filter((post) => post.jenis === "BERITA");
  const events = mapped
    .filter((post) => post.jenis === "EVENT" && (post.tanggalSelesai || post.tanggalMulai) >= today)
    .sort(
      (a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai) || a.id - b.id,
    );
  return { news, events };
}

function mapContact(row: ContactRow): ContactDTO {
  return {
    id: row.id,
    nama: row.nama,
    divisi: row.divisi ?? "",
    noWa: row.noWa,
    kategoriScope: row.kategoriScope ?? "",
    aktif: Boolean(row.aktif),
  };
}

function mapItem(row: ItemRow, cp: ContactDTO | null): ItemDTO {
  return {
    id: row.id,
    kode: row.kode,
    nama: row.nama,
    kategori: row.kategori as Kategori,
    tipeLayanan: row.tipeLayanan as TipeLayanan,
    tarifSewa: row.tarifSewa,
    stokTotal: row.stokTotal,
    statusFisik: (STATUS_FISIK_LIST as readonly string[]).includes(row.statusFisik)
      ? (row.statusFisik as StatusFisik)
      : "NORMAL",
    deskripsi: row.deskripsi ?? "",
    kelengkapan: splitLines(row.kelengkapan),
    fotoUrl: row.fotoUrl ?? null,
    cpId: row.cpId ?? null,
    cp,
    archivedAt: row.archivedAt ? row.archivedAt.getTime() : null,
    createdAt: row.createdAt.getTime(),
  };
}

export async function getContacts(options?: { activeOnly?: boolean }): Promise<ContactDTO[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(contactPersons)
    .orderBy(desc(contactPersons.aktif), asc(contactPersons.kategoriScope), asc(contactPersons.id));
  const mapped = rows.map(mapContact);
  return options?.activeOnly ? mapped.filter((contact) => contact.aktif) : mapped;
}

export async function getItemsAdmin(): Promise<ItemDTO[]> {
  const db = await getDb();
  const contactRows = await db.select().from(contactPersons);
  const contactMap = new Map(contactRows.map((row) => [row.id, mapContact(row)]));
  const itemRows = await db.select().from(items).orderBy(asc(items.kategori), asc(items.kode));
  return itemRows.map((row) => mapItem(row, row.cpId ? contactMap.get(row.cpId) ?? null : null));
}

export async function getCatalogItems(): Promise<ItemDTO[]> {
  const all = await getItemsAdmin();
  return all.filter((item) => !item.archivedAt);
}

export async function getItemById(id: number): Promise<ItemDTO | null> {
  const db = await getDb();
  const rows = await db.select().from(items).where(eq(items.id, id)).limit(1);
  const row = rows[0];
  if (!row) return null;
  let cp: ContactDTO | null = null;
  if (row.cpId) {
    const cpRows = await db
      .select()
      .from(contactPersons)
      .where(eq(contactPersons.id, row.cpId))
      .limit(1);
    const cpRow = cpRows[0];
    if (cpRow) cp = mapContact(cpRow);
  }
  return mapItem(row, cp);
}

/** Ketersediaan seluruh barang aktif pada rentang tanggal tertentu. */
export async function getAvailability(
  start: string,
  end: string,
): Promise<Map<number, AvailabilityDTO>> {
  const db = await getDb();
  const itemRows = await db
    .select({
      id: items.id,
      stokTotal: items.stokTotal,
      statusFisik: items.statusFisik,
    })
    .from(items)
    .where(isNull(items.archivedAt));
  const bookingRows = await db
    .select({
      loanId: loans.id,
      itemId: loanItems.itemId,
      qty: loanItems.qty,
      statusBarang: loans.statusBarang,
      tglMulai: loans.tglMulai,
      tglSelesai: loans.tglSelesai,
    })
    .from(loanItems)
    .innerJoin(loans, eq(loanItems.loanId, loans.id))
    .where(
      and(
        inArray(loans.statusBarang, LOCKING_STATUS_BARANG),
        lte(loans.tglMulai, end),
        gte(loans.tglSelesai, start),
      ),
    );
  // computeAvailability tetap memfilter ulang secara inklusif (pure & teruji).
  return computeAvailability(
    itemRows.map((row) => ({
      id: row.id,
      stokTotal: row.stokTotal,
      statusFisik: row.statusFisik as StatusFisik,
    })),
    bookingRows.map((row) => ({
      ...row,
      statusBarang: row.statusBarang as StatusBarang,
    })),
    start,
    end,
  );
}

/** Katalog + ketersediaan untuk rentang tanggal (default dipanggil halaman publik). */
export async function getCatalogWithAvailability(
  start: string,
  end: string,
): Promise<CatalogItemDTO[]> {
  const [catalog, availability] = await Promise.all([
    getCatalogItems(),
    getAvailability(start, end),
  ]);
  return catalog.map((item) => {
    const info = availability.get(item.id);
    return {
      ...item,
      tersedia: info?.tersedia ?? 0,
      statusKatalog: info?.status ?? "DIPINJAM",
    };
  });
}

async function hydrateLoans(loanRows: LoanRow[]): Promise<LoanDTO[]> {
  if (loanRows.length === 0) return [];
  const db = await getDb();
  const loanIds = loanRows.map((row) => row.id);

  const lineRows = await db
    .select({
      id: loanItems.id,
      loanId: loanItems.loanId,
      itemId: loanItems.itemId,
      qty: loanItems.qty,
      kondisiKeluar: loanItems.kondisiKeluar,
      kondisiMasuk: loanItems.kondisiMasuk,
      kode: items.kode,
      nama: items.nama,
      kategori: items.kategori,
      fotoUrl: items.fotoUrl,
      tarifSewa: items.tarifSewa,
      tipeLayanan: items.tipeLayanan,
      kelengkapan: items.kelengkapan,
    })
    .from(loanItems)
    .innerJoin(items, eq(loanItems.itemId, items.id))
    .where(inArray(loanItems.loanId, loanIds))
    .orderBy(asc(loanItems.id));

  const docRows = await db
    .select()
    .from(documents)
    .where(inArray(documents.loanId, loanIds))
    .orderBy(asc(documents.uploadedAt), asc(documents.id));

  const logRows = await db
    .select()
    .from(loanLogs)
    .where(inArray(loanLogs.loanId, loanIds))
    .orderBy(asc(loanLogs.createdAt), asc(loanLogs.id));

  const linesByLoan = new Map<number, LoanDTO["items"]>();
  for (const row of lineRows) {
    const list = linesByLoan.get(row.loanId) ?? [];
    list.push({
      id: row.id,
      itemId: row.itemId,
      kode: row.kode,
      nama: row.nama,
      kategori: row.kategori as Kategori,
      fotoUrl: row.fotoUrl ?? null,
      tarifSewa: row.tarifSewa,
      tipeLayanan: row.tipeLayanan as TipeLayanan,
      qty: row.qty,
      kondisiKeluar: row.kondisiKeluar ?? null,
      kondisiMasuk: row.kondisiMasuk ?? null,
      kelengkapan: splitLines(row.kelengkapan),
    });
    linesByLoan.set(row.loanId, list);
  }

  const docsByLoan = new Map<number, DocumentDTO[]>();
  for (const row of docRows) {
    const list = docsByLoan.get(row.loanId) ?? [];
    list.push({
      id: row.id,
      loanId: row.loanId,
      tipeDokumen: row.tipeDokumen,
      jenisSurat: row.jenisSurat ?? null,
      statusVerifikasi: row.statusVerifikasi,
      originalName: row.originalName ?? "Dokumen",
      mimeType: row.mimeType ?? "application/octet-stream",
      sizeBytes: row.sizeBytes ?? null,
      fase: row.fase ?? null,
      uploadedAt: row.uploadedAt.getTime(),
    });
    docsByLoan.set(row.loanId, list);
  }

  const logsByLoan = new Map<number, LoanLogDTO[]>();
  for (const row of logRows) {
    const list = logsByLoan.get(row.loanId) ?? [];
    list.push({
      id: row.id,
      loanId: row.loanId,
      aksi: row.aksi,
      aktor: row.aktor,
      catatan: row.catatan ?? null,
      track: row.track,
      createdAt: row.createdAt.getTime(),
    });
    logsByLoan.set(row.loanId, list);
  }

  const paymentRows = await db
    .select()
    .from(payments)
    .where(inArray(payments.loanId, loanIds));
  const paymentByLoan = new Map(paymentRows.map((row) => [row.loanId, mapPaymentRow(row)]));

  return loanRows.map((row) => ({
    id: row.id,
    kodeTiket: row.kodeTiket,
    jenis: row.jenis,
    namaPemohon: row.namaPemohon,
    instansiDivisi: row.instansiDivisi ?? "",
    kontakWa: row.kontakWa,
    tglMulai: row.tglMulai,
    tglSelesai: row.tglSelesai,
    statusSurat: row.statusSurat,
    statusBarang: row.statusBarang,
    catatanAdmin: row.catatanAdmin ?? null,
    checklistKeluar: parseStringArray(row.checklistKeluar),
    checklistKembali: parseStringArray(row.checklistKembali),
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    diserahkanPada: toMs(row.diserahkanPada),
    dikembalikanPada: toMs(row.dikembalikanPada),
    items: linesByLoan.get(row.id) ?? [],
    documents: docsByLoan.get(row.id) ?? [],
    logs: logsByLoan.get(row.id) ?? [],
    payment: paymentByLoan.get(row.id) ?? null,
  }));
}

export async function getAllLoans(): Promise<LoanDTO[]> {
  const db = await getDb();
  const rows = await db.select().from(loans).orderBy(desc(loans.createdAt), desc(loans.id));
  return hydrateLoans(rows);
}

export async function getLoanById(id: number): Promise<LoanDTO | null> {
  const db = await getDb();
  const rows = await db.select().from(loans).where(eq(loans.id, id)).limit(1);
  const row = rows[0];
  if (!row) return null;
  const [hydrated] = await hydrateLoans([row]);
  return hydrated ?? null;
}

export async function getLoanByTicket(kodeTiket: string): Promise<LoanDTO | null> {
  const normalized = kodeTiket.trim().toUpperCase();
  if (!normalized) return null;
  const db = await getDb();
  const rows = await db.select().from(loans).where(eq(loans.kodeTiket, normalized)).limit(1);
  const row = rows[0];
  if (!row) return null;
  const [hydrated] = await hydrateLoans([row]);
  return hydrated ?? null;
}

/** Riwayat tiket milik satu akun publik, terbaru lebih dulu. */
export async function getLoansByUser(userId: number): Promise<LoanDTO[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(loans)
    .where(eq(loans.userId, userId))
    .orderBy(desc(loans.createdAt), desc(loans.id));
  return hydrateLoans(rows);
}

/**
 * Menandai transaksi yang melewati tgl_selesai dan belum selesai sebagai
 * TERLAMBAT. Setiap perubahan menulis baris audit baru (aktor: Sistem).
 */
export async function refreshOverdueLoans(): Promise<number> {
  const db = await getDb();
  const today = todayISO();
  const candidates = await db
    .select()
    .from(loans)
    .where(
      and(
        inArray(loans.statusBarang, overdueCandidateStatuses()),
        lt(loans.tglSelesai, today),
      ),
    );

  let changed = 0;
  const now = Date.now();
  for (const loan of candidates) {
    const action: TransitionAction = "MARK_LATE";
    const check = canTransition(
      { statusSurat: loan.statusSurat, statusBarang: loan.statusBarang },
      action,
      { isOverdue: true },
    );
    if (!check.allowed) continue;
    await db
      .update(loans)
      .set({ statusBarang: "TERLAMBAT", updatedAt: new Date(now) })
      .where(eq(loans.id, loan.id));
    await db.insert(loanLogs).values({
      loanId: loan.id,
      aksi: "Ditandai terlambat",
      aktor: "Sistem",
      catatan: `Melewati tanggal selesai (${loan.tglSelesai}) dan belum dikembalikan.`,
      track: "BARANG",
      createdAt: new Date(now),
    });
    changed += 1;
  }
  return changed;
}
