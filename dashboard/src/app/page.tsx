import Navbar from "@/components/Navbar";
import StatsRow from "@/components/StatsRow";
import UrgentBanner from "@/components/UrgentBanner";
import TeamActions from "@/components/TeamActions";
import RegulatoryHighlights from "@/components/RegulatoryHighlights";
import Footer from "@/components/Footer";
import { STATS, REGULATORY_ITEMS, CLIENT_MATCHES } from "@/lib/mock-data";

export default function Home() {
  const today = new Date("2026-03-21");
  const dateLabel = today.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />

      <div className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        {/* Morning header */}
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Buenos días</h1>
          <p className="mt-1 text-sm capitalize text-slate-500">
            {dateLabel}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {STATS.boeItemsToday} disposiciones publicadas ·{" "}
            {STATS.pendingActions} requieren acción ·{" "}
            {STATS.dueThisWeek > 0
              ? `${STATS.dueThisWeek} vencen esta semana`
              : "Sin vencimientos esta semana"}
          </p>
        </header>

        <UrgentBanner matches={CLIENT_MATCHES} />
        <StatsRow stats={STATS} />
        <TeamActions matches={CLIENT_MATCHES} />
        <RegulatoryHighlights items={REGULATORY_ITEMS} />
      </div>

      <Footer />
    </main>
  );
}
