import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { SiInstagram } from "react-icons/si";
import { SocialLinks } from "@/components/brand/SocialLinks";
import { BRAND } from "@/config/brand";
import type { ContactDTO } from "@/lib/types";
import { formatWaDisplay, initials, waLink } from "@/lib/utils";

export function CpSection({ contacts }: { contacts: ContactDTO[] }) {
  return (
    <section className="bg-bg" aria-label="Contact person HIMA TI POLNES">
      <div className="container-x py-9 sm:py-12 lg:py-14">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {contacts.length === 0 ? (
            <div className="panel hard p-5 text-sm text-muted sm:col-span-2 xl:col-span-4">
              Data contact person belum tersedia. Silakan hubungi sekretariat HIMA TI POLNES.
            </div>
          ) : (
            contacts.map((contact) => (
              <article key={contact.id} className="panel hard flex flex-col p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-12 w-12 items-center justify-center border-2 border-frame bg-accent font-mono text-base font-bold text-[var(--accent-contrast)] shadow-[3px_3px_0_var(--shadow-color)]">
                    {initials(contact.nama)}
                  </span>
                  <span className="badge badge--cyan">{contact.kategoriScope || "UMUM"}</span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold leading-tight text-text">
                  {contact.nama}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {contact.divisi || BRAND.department}
                </p>
                <div className="mt-4 flex items-center gap-2 font-mono text-sm font-bold text-text">
                  <Phone size={15} aria-hidden className="text-accent" />
                  {formatWaDisplay(contact.noWa)}
                </div>
                <a
                  href={waLink(
                    contact.noWa,
                    `Halo ${contact.nama}, saya ingin bertanya tentang penyewaan barang HIMA TI POLNES.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm mt-4 w-full"
                  aria-label={`Hubungi ${contact.nama} via WhatsApp ${formatWaDisplay(contact.noWa)}`}
                >
                  <MessageCircle size={15} aria-hidden />
                  Chat WhatsApp
                </a>
              </article>
            ))
          )}
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="panel hard p-5 sm:p-6">
            <div className="eyebrow flex items-center gap-2">
              <SiInstagram size={14} aria-hidden className="text-accent" />
              Media sosial resmi
            </div>
            <h3 className="display mt-2 text-2xl leading-[1.05] sm:text-3xl">
              Ikuti kabar &amp; dokumentasi kegiatan
            </h3>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
              Kanal resmi HIMA TI POLNES. Daftar tautan dikelola terpusat dari konfigurasi
              organisasi, sehingga kanal baru otomatis tampil di footer dan halaman ini.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <SocialLinks />
            </div>
          </div>

          <div className="panel hard bg-surface-alt p-5 sm:p-6">
            <h3 className="display text-2xl leading-[1.05] sm:text-3xl">Jam &amp; lokasi</h3>
            <ul className="mt-4 flex flex-col gap-3 text-sm">
              <li className="flex items-start gap-2.5">
                <Clock size={17} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                <div>
                  <p className="font-bold text-text">Jam layanan</p>
                  <p className="text-muted">{BRAND.serviceHours}</p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin size={17} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                <div>
                  <p className="font-bold text-text">Lokasi</p>
                  <p className="text-muted">{BRAND.location}</p>
                </div>
              </li>
            </ul>
            <p className="mt-4 border-t-2 border-border pt-3 text-xs leading-relaxed text-muted">
              Di luar jam layanan, tinggalkan pesan WhatsApp. Balasan akan dikejar pada hari
              kerja berikutnya.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
