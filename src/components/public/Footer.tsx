import { ExternalLink } from "lucide-react";
import { BrandLogo } from "@/components/brand/Logo";
import { SocialLinks } from "@/components/brand/SocialLinks";
import { RippedEdge } from "@/components/public/RippedEdge";
import { BRAND, EXTERNAL_LINKS } from "@/config/brand";
import type { ContactDTO } from "@/lib/types";
import { formatWaDisplay, waLink } from "@/lib/utils";

const FOOTER_EXTERNAL = [
  { href: EXTERNAL_LINKS.formPeminjaman, label: "Form Peminjaman (Google Form)" },
  { href: EXTERNAL_LINKS.rekapSuratMasuk, label: "Rekap Surat Masuk" },
];

export function Footer({ contacts }: { contacts: ContactDTO[] }) {
  const year = new Date().getFullYear();

  return (
    <>
      <RippedEdge />
      <footer className="site-footer" aria-labelledby="footer-title">
        <div className="container-x relative z-10 pb-6 pt-10 sm:pt-14">
          <div className="grid gap-9 lg:grid-cols-[1.15fr_1.1fr_0.85fr] lg:gap-10">
            {/* Identitas & media sosial */}
            <div>
              <div className="flex items-center gap-4">
                <span className="footer-logo-plate">
                  <BrandLogo framed={false} />
                </span>
                <div>
                  <div className="display text-2xl leading-none text-white sm:text-3xl">
                    HIMA TI POLNES
                  </div>
                  <div className="mt-1 font-mono text-[0.64rem] uppercase tracking-[0.12em] text-[var(--footer-muted)]">
                    {BRAND.fullName}
                  </div>
                </div>
              </div>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--footer-muted)]">
                Pusat kabar &amp; agenda, arsip surat, dan katalog penyewaan barang{" "}
                {BRAND.department} {BRAND.institution}. Penyewaan diajukan lewat katalog
                situs ini; peminjaman internal diajukan lewat formulir di situs dengan
                unggah surat langsung di web, lalu surat fisik aslinya diserahkan ke
                sekretariat saat pengambilan barang. Satu tiket untuk dua jalur status:
                administrasi surat dan fisik barang.
              </p>

              <h2 id="footer-title" className="footer-heading mt-7 mb-2.5">
                Media Sosial Resmi
              </h2>
              <div className="flex flex-wrap gap-2.5">
                <SocialLinks variant="footer" />
              </div>
            </div>

            {/* CP per kategori */}
            <div>
              <h2 className="footer-heading mb-2">Contact Person</h2>
              <ul className="divide-y divide-[var(--footer-line)]">
                {contacts.length === 0 ? (
                  <li className="py-2 text-sm text-[var(--footer-muted)]">
                    Data CP belum tersedia.
                  </li>
                ) : (
                  contacts.map((contact) => (
                    <li key={contact.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{contact.nama}</p>
                        <p className="truncate text-xs text-[var(--footer-muted)]">
                          {contact.kategoriScope || "UMUM"}
                          {contact.divisi ? ` · ${contact.divisi}` : ""}
                        </p>
                      </div>
                      <a
                        href={waLink(
                          contact.noWa,
                          `Halo ${contact.nama}, saya ingin bertanya tentang penyewaan barang HIMA TI POLNES.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="footer-link shrink-0 font-mono text-xs"
                        aria-label={`WhatsApp ${contact.nama} ${formatWaDisplay(contact.noWa)}`}
                      >
                        {formatWaDisplay(contact.noWa)}
                      </a>
                    </li>
                  ))
                )}
              </ul>
            </div>

            {/* Tautan eksternal & jam layanan */}
            <div>
              <h2 className="footer-heading mb-2">Tautan Eksternal</h2>
              <ul className="flex flex-col">
                {FOOTER_EXTERNAL.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-link gap-1.5"
                    >
                      <ExternalLink size={13} aria-hidden className="shrink-0" />
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
              <h2 className="footer-heading mb-1.5 mt-5">Layanan</h2>
              <p className="text-sm leading-relaxed text-[var(--footer-muted)]">
                {BRAND.serviceHours}
                <br />
                {BRAND.location}
              </p>
            </div>
          </div>

          {/* Wordmark raksasa */}
          <div className="mt-10 select-none overflow-hidden border-t border-[var(--footer-line)] pt-7 sm:mt-12">
            <div className="footer-wordmark" aria-hidden="true">
              HIMATI<span className="text-[var(--accent)]">.</span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-[var(--footer-line)] pt-5 text-xs text-[var(--footer-muted)] sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {year} HIMA TI POLNES · {BRAND.department}. Semua hak dilindungi.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-mono text-[0.66rem] uppercase tracking-[0.1em]">
                Sistem Arsip &amp; Sewa v1.0
              </span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
