import type { ReactNode } from "react";
import { CartDrawer } from "@/components/public/CartDrawer";
import { Footer } from "@/components/public/Footer";
import { Navbar } from "@/components/public/Navbar";
import { PageTransition } from "@/components/public/PageTransition";
import { getContacts } from "@/lib/queries";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const contacts = await getContacts({ activeOnly: true });

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-bold"
      >
        Lewati ke konten
      </a>
      <Navbar />
      <PageTransition>{children}</PageTransition>
      <Footer contacts={contacts} />
      <CartDrawer />
    </div>
  );
}
