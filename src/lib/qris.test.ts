import { describe, expect, it } from "vitest";
import {
  buildDemoQrisPayload,
  buildDynamicQris,
  crc16Ccitt,
  normalizeQrisPayloadInput,
  parseQrisTlv,
  validateQrisPayload,
} from "./qris";

describe("crc16Ccitt", () => {
  it("cocok dengan vektor uji standar CRC-16/CCITT-FALSE", () => {
    expect(crc16Ccitt("123456789")).toBe("29B1");
  });
});

describe("payload QRIS", () => {
  const demo = buildDemoQrisPayload();

  it("payload demo berformat valid dan lolos validasi", () => {
    expect(demo.startsWith("000201")).toBe(true);
    expect(demo.endsWith(`6304${crc16Ccitt(demo.slice(0, -4))}`)).toBe(true);
    expect(validateQrisPayload(demo)).toEqual({ ok: true });
  });

  it("menolak payload rusak, CRC salah, atau bukan QRIS", () => {
    expect(validateQrisPayload("").ok).toBe(false);
    expect(validateQrisPayload("hello world").ok).toBe(false);
    const brokenCrc = `${demo.slice(0, -1)}${demo.endsWith("0") ? "1" : "0"}`;
    expect(validateQrisPayload(brokenCrc).ok).toBe(false);
    expect(validateQrisPayload(demo.slice(0, 20)).ok).toBe(false);
    expect(validateQrisPayload(`${demo}é`).ok).toBe(false);
  });

  it("mengubah QRIS statis menjadi dinamis dengan nominal tertanam & CRC baru", () => {
    const dynamic = buildDynamicQris(demo, 125_000);
    expect(dynamic).not.toBeNull();
    const fields = parseQrisTlv(dynamic!);
    expect(fields).not.toBeNull();
    const get = (tag: string) => fields!.find((field) => field.tag === tag)?.value;
    expect(get("01")).toBe("12");
    expect(get("54")).toBe("125000");
    expect(fields![fields!.length - 1].tag).toBe("63");
    expect(fields![fields!.length - 1].value).toBe(crc16Ccitt(dynamic!.slice(0, -4)));
    expect(validateQrisPayload(dynamic!)).toEqual({ ok: true });
  });

  it("menimpa nominal lama tanpa menduplikasi tag 54", () => {
    const first = buildDynamicQris(demo, 50_000)!;
    const second = buildDynamicQris(first, 777_777)!;
    const fields = parseQrisTlv(second)!;
    const amounts = fields.filter((field) => field.tag === "54");
    expect(amounts).toHaveLength(1);
    expect(amounts[0].value).toBe("777777");
    expect(fields.filter((field) => field.tag === "63")).toHaveLength(1);
    expect(validateQrisPayload(second)).toEqual({ ok: true });
  });

  it("menolak nominal tidak valid atau payload tidak valid", () => {
    expect(buildDynamicQris(demo, 0)).toBeNull();
    expect(buildDynamicQris(demo, -1000)).toBeNull();
    expect(buildDynamicQris(demo, Number.NaN)).toBeNull();
    expect(buildDynamicQris("bukan-qris", 10_000)).toBeNull();
  });

  it("membersihkan payload tempelan tanpa merusak spasi nama merchant", () => {
    // Nama merchant "HIMATI POLNES" mengandung spasi (tag 59) — tidak boleh ikut dihapus.
    expect(demo).toContain("HIMATI POLNES");
    expect(normalizeQrisPayloadInput(`  ${demo}\r\n`)).toBe(demo);
    expect(validateQrisPayload(normalizeQrisPayloadInput(demo)).ok).toBe(true);
    // Payload yang terpotong baris baru tetap bisa dipulihkan.
    const withBreaks = `${demo.slice(0, 40)}\n${demo.slice(40, 90)}\r\n${demo.slice(90)}`;
    expect(normalizeQrisPayloadInput(withBreaks)).toBe(demo);
    // Spasi di batas antar-field TLV (mis. setelah tag 00 dan setelah tag 01) dibuang,
    // tetapi spasi di dalam nama merchant tetap dipertahankan.
    const spaced = `${demo.slice(0, 6)} ${demo.slice(6, 12)}  ${demo.slice(12)}`;
    expect(normalizeQrisPayloadInput(spaced)).toBe(demo);
    expect(validateQrisPayload(normalizeQrisPayloadInput(spaced)).ok).toBe(true);
    expect(normalizeQrisPayloadInput("   ")).toBe("");
  });
});
