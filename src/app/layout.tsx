import type { Metadata, Viewport } from "next";
import { Anton, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { CartProvider } from "@/components/providers/CartProvider";
import { addDaysISO, todayISO } from "@/lib/utils";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-anton",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "HIMA TI POLNES — Berita, Agenda & Katalog Penyewaan",
    template: "%s · HIMA TI POLNES",
  },
  description:
    "Berita dan agenda kegiatan HIMA TI POLNES, katalog penyewaan barang, formulir peminjaman internal dengan unggah surat langsung di web, serta pelacakan status tiket Departemen Rumah Tangga.",
  applicationName: "HIMA TI POLNES — Arsip & Sewa",
  icons: {
    icon: [{ url: "/assets/logo-himati.png", type: "image/png" }],
    apple: [{ url: "/assets/logo-himati.png", type: "image/png" }],
  },
  openGraph: {
    title: "HIMA TI POLNES — Berita, Agenda & Katalog Penyewaan",
    description:
      "Kabar terbaru, agenda mendatang, katalog penyewaan barang, dan formulir peminjaman internal dengan unggah surat di situs HIMA TI POLNES.",
    type: "website",
    locale: "id_ID",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7faff" },
    { media: "(prefers-color-scheme: dark)", color: "#070b12" },
  ],
};

const themeScript = `(function(){try{
var t=localStorage.getItem('himati-theme');
var mode;
if(t==='light'||t==='dark'){mode=t;}else{mode='system';}
var dark=window.matchMedia('(prefers-color-scheme: dark)').matches;
var theme=mode==='system'?(dark?'dark':'light'):mode;
document.documentElement.dataset.mode=mode;
document.documentElement.dataset.theme=theme;
document.documentElement.style.colorScheme=theme;
}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const today = todayISO();
  const defaultRange = { start: today, end: addDaysISO(today, 2) };

  return (
    <html
      lang="id"
      data-theme="light"
      data-mode="system"
      suppressHydrationWarning
      className={`${anton.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeProvider>
          <CartProvider defaultRange={defaultRange}>{children}</CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
