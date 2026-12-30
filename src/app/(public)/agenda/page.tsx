import type { Metadata } from "next";
import { EventsSection } from "@/components/public/EventsSection";
import { PageHero } from "@/components/public/PageHero";
import { getHomePosts } from "@/lib/queries";
import { todayISO } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Agenda Acara",
  description:
    "Agenda kegiatan HIMA TI POLNES yang akan datang: seminar, workshop, lomba, dan acara Departemen Rumah Tangga.",
};

export default async function AgendaPage() {
  const today = todayISO();
  const { events } = await getHomePosts(today);

  return (
    <>
      <PageHero
        eyebrow="Agenda mendatang · HIMA TI POLNES"
        title={
          <>
            Agenda<span className="text-accent">.</span>
          </>
        }
        description="Seminar, workshop, lomba, dan kegiatan HIMA TI POLNES yang akan datang. Ketuk kartu untuk melihat detail acara dan informasi pendaftaran."
      />
      <EventsSection events={events} today={today} />
    </>
  );
}
