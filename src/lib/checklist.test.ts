import { describe, expect, it } from "vitest";
import { buildChecklist } from "./checklist";

describe("buildChecklist", () => {
  it("membuat entri unik per barang dan perlengkapan", () => {
    const entries = buildChecklist([
      {
        kode: "AUD-SPK-01",
        nama: "Speaker Aktif",
        kelengkapan: ["Unit speaker", "Kabel power"],
      },
      {
        kode: "VIS-PRJ-01",
        nama: "Proyektor",
        kelengkapan: ["Unit proyektor"],
      },
    ]);

    expect(entries).toEqual([
      {
        key: "AUD-SPK-01::Unit speaker",
        label: "AUD-SPK-01 · Speaker Aktif",
        kode: "AUD-SPK-01",
        perlengkapan: "Unit speaker",
      },
      {
        key: "AUD-SPK-01::Kabel power",
        label: "AUD-SPK-01 · Speaker Aktif",
        kode: "AUD-SPK-01",
        perlengkapan: "Kabel power",
      },
      {
        key: "VIS-PRJ-01::Unit proyektor",
        label: "VIS-PRJ-01 · Proyektor",
        kode: "VIS-PRJ-01",
        perlengkapan: "Unit proyektor",
      },
    ]);
  });

  it("mengembalikan array kosong bila tidak ada kelengkapan", () => {
    expect(
      buildChecklist([{ kode: "AUD-MIX-01", nama: "Mixer", kelengkapan: [] }]),
    ).toEqual([]);
  });
});
