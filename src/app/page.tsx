import TicketList from "@/components/TicketList";

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
              SF
            </div>
            <h1 className="text-lg font-bold">Studyflash Support</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-500">
            <span>Internal Platform</span>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-6">
        <TicketList />
      </main>
    </div>
  );
}
