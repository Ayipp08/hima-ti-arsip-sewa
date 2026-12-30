import os from "node:os";
import path from "node:path";

/**
 * Deteksi runtime serverless (Netlify Functions / AWS Lambda).
 *
 * Di runtime tersebut folder proyek bersifat read-only dan hanya `os.tmpdir()`
 * (/tmp) yang bisa ditulis — serta isinya hilang saat instance dibuat ulang.
 * Aplikasi tetap berjalan dengan database & unggahan sementara di /tmp
 * (mode ephemeral/demo), tetapi data TIDAK persisten.
 *
 * Bisa dipaksa lewat env `HIMATI_EPHEMERAL=1` (paksa mode sementara) atau
 * `HIMATI_EPHEMERAL=0` (paksa mode persisten).
 */
export function isEphemeralRuntime(): boolean {
  if (process.env.HIMATI_EPHEMERAL === "1") return true;
  if (process.env.HIMATI_EPHEMERAL === "0") return false;
  return Boolean(
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT ||
      process.env.NETLIFY === "true",
  );
}

/** Root data sementara (/tmp/himati) untuk runtime serverless. */
export function ephemeralRoot(): string {
  return path.join(os.tmpdir(), "himati");
}

/** Folder `storage` aplikasi: folder proyek (persisten) atau /tmp (serverless). */
export function storageRootDir(): string {
  return isEphemeralRuntime()
    ? path.join(ephemeralRoot(), "storage")
    : path.join(process.cwd(), "storage");
}

/** Path database default: data/app.db (persisten) atau /tmp/himati/data/app.db (serverless). */
export function defaultDbPath(): string {
  return isEphemeralRuntime()
    ? path.join(ephemeralRoot(), "data", "app.db")
    : path.join(process.cwd(), "data", "app.db");
}
