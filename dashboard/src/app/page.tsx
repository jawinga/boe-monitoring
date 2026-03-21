import Navbar from "@/components/Navbar";
import StatsRow from "@/components/StatsRow";
import RegulatoryItemsTable from "@/components/RegulatoryItemsTable";
import MatchesTable from "@/components/MatchesTable";
import Footer from "@/components/Footer";
import { STATS, REGULATORY_ITEMS, CLIENT_MATCHES } from "@/lib/mock-data";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />

      <div className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        {/* Page header */}
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Resumen del día</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sábado, 21 de marzo de 2026 · BOE publicado · {STATS.boeItemsToday}{" "}
            disposiciones procesadas
          </p>
        </header>

        <StatsRow stats={STATS} />
        <RegulatoryItemsTable items={REGULATORY_ITEMS} />
        <MatchesTable matches={CLIENT_MATCHES} />
      </div>

      <Footer />
    </main>
  );
}
