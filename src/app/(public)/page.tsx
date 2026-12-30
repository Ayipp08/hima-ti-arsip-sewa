import { HomeHero } from "@/components/public/HomeHero";
import { getCatalogWithAvailability, getHomePosts } from "@/lib/queries";
import { addDaysISO, todayISO } from "@/lib/utils";

/**
 * Beranda (/): hanya hero + panel sorotan. Berita, Agenda, Katalog, Alur, dan
 * CP punya halaman terpisah masing-masing dan diakses lewat toolbar (navbar).
 */
export default async function HomePage() {
  const start = todayISO();
  const end = addDaysISO(start, 2);
  const [allItems, { news, events }] = await Promise.all([
    getCatalogWithAvailability(start, end),
    getHomePosts(start),
  ]);

  // Katalog publik khusus PENYEWAAN: barang khusus internal (INTERNAL) tidak
  // ditampilkan karena peminjaman internal diajukan lewat formulir /pinjam.
  const items = allItems.filter((item) => item.tipeLayanan !== "INTERNAL");

  return (
    <HomeHero
      latestNews={news.slice(0, 2)}
      nextEvent={events[0] ?? null}
      counts={{ news: news.length, events: events.length, items: items.length }}
      today={start}
    />
  );
}
