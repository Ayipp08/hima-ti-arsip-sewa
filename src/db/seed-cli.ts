import { getDb, getDbConfig, getPool } from "./index";
import { seedDatabase, countSeededRows } from "./seed";

async function main() {
  const db = await getDb();
  // Seed hanya bila tabel data (items) masih kosong agar tidak menimpa data produksi.
  await seedDatabase(db);
  const pool = await getPool();
  const counts = await countSeededRows(pool);
  const cfg = getDbConfig();
  console.log(
    `[db] Siap (MySQL ${cfg.host}:${cfg.port}/${cfg.database}). ` +
      `${counts.items} barang, ${counts.loans} transaksi contoh, ${counts.payments} tagihan pembayaran, dan ${counts.posts} konten (berita & acara) tersedia di database.`,
  );
  await pool.end();
}

main().catch((error) => {
  console.error("[db] Gagal menyiapkan database:", error);
  process.exit(1);
});
