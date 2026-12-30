import mysql, { type Pool } from "mysql2/promise";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema";

type Db = MySql2Database<typeof schema>;

interface DbGlobals {
  __himatiPool?: Pool;
  __himatiDb?: Db;
  __himatiReady?: Promise<void>;
}

const globalForDb = globalThis as unknown as DbGlobals;

export function getDbConfig() {
  return {
    host: process.env.DB_HOST || process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || process.env.MYSQL_PORT || 3306),
    user: process.env.DB_USER || process.env.MYSQL_USER || "root",
    password: process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD || "",
    database: process.env.DB_NAME || process.env.MYSQL_DATABASE || "himati_hima_ti",
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    waitForConnections: true,
    queueLimit: 0,
    // Fast fail bila DB online tidak tersedia (mis. Netlify tanpa public MySQL).
    connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT || 8000),
    charset: "utf8mb4",
  };
}

function createPool(): Pool {
  return mysql.createPool(getDbConfig());
}

/**
 * Koneksi MySQL tunggal (singleton). Dipakai melalui `await getDb()` dari
 * server component / route handler. Tidak ada migrasi otomatis di runtime,
 * karena skema dibuat/import di phpMyAdmin (`database/skema-mysql-hima-ti.sql`).
 */
export async function getDb(): Promise<Db> {
  if (!globalForDb.__himatiPool) {
    globalForDb.__himatiPool = createPool();
    globalForDb.__himatiDb = drizzle(globalForDb.__himatiPool, { schema, mode: "default" });
  }
  if (!globalForDb.__himatiReady) {
    const pool = globalForDb.__himatiPool;
    globalForDb.__himatiReady = (async () => {
      // Ping koneksi pertama; gagal → reset sehingga request berikutnya mencoba lagi.
      try {
        await pool.query("SELECT 1");
      } catch (error) {
        globalForDb.__himatiReady = undefined;
        throw error;
      }
    })();
  }
  await globalForDb.__himatiReady;
  return globalForDb.__himatiDb as Db;
}

/** Hanya untuk skrip/CLI. */
export async function getPool(): Promise<Pool> {
  if (!globalForDb.__himatiPool) {
    globalForDb.__himatiPool = createPool();
    globalForDb.__himatiDb = drizzle(globalForDb.__himatiPool, { schema, mode: "default" });
  }
  return globalForDb.__himatiPool;
}
