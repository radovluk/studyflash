"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";

interface Ticket {
  id: string;
  subject: string;
  senderEmail: string;
  senderName: string | null;
  status: string;
  priority: string;
  category: string | null;
  aiSummary: string | null;
  createdAt: string;
  assignee: { name: string } | null;
  _count: { messages: number };
}

interface Stats {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
}

const STATUS_COLORS: Record<string, string> = {
  OPEN: "bg-blue-100 text-blue-800",
  IN_PROGRESS: "bg-yellow-100 text-yellow-800",
  WAITING: "bg-purple-100 text-purple-800",
  RESOLVED: "bg-green-100 text-green-800",
  CLOSED: "bg-gray-100 text-gray-600",
};

const PRIORITY_COLORS: Record<string, string> = {
  LOW: "bg-gray-100 text-gray-600",
  MEDIUM: "bg-blue-100 text-blue-700",
  HIGH: "bg-orange-100 text-orange-700",
  URGENT: "bg-red-100 text-red-700",
};

export default function TicketList() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, open: 0, inProgress: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  // debouncedSearch is what actually triggers the API call, preventing a
  // round-trip on every keystroke.
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search input by 300 ms.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search]);

  // Fetch platform-wide stats independently of the current filter so the
  // counters always reflect the real totals, not just the visible rows.
  useEffect(() => {
    fetch("/api/tickets/stats")
      .then((r) => r.json())
      .then(setStats);
  }, []);

  // Fetch the filtered ticket list whenever filters or debounced search change.
  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (categoryFilter) params.set("category", categoryFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);

    fetch(`/api/tickets?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setTickets(data);
        setLoading(false);
      });
  }, [statusFilter, categoryFilter, debouncedSearch]);

  return (
    <div>
      {/* Stats bar — always shows platform-wide totals, not filtered counts */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total", value: stats.total, color: "bg-white" },
          { label: "Open", value: stats.open, color: "bg-blue-50" },
          { label: "In Progress", value: stats.inProgress, color: "bg-yellow-50" },
          { label: "Resolved", value: stats.resolved, color: "bg-green-50" },
        ].map((s) => (
          <div
            key={s.label}
            className={`${s.color} rounded-lg p-4 border border-gray-200`}
          >
            <div className="text-2xl font-bold">{s.value}</div>
            <div className="text-sm text-gray-500">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <input
          type="text"
          placeholder="Search tickets..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="WAITING">Waiting</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Categories</option>
          <option value="refund-request">Refund</option>
          <option value="account-issues">Account</option>
          <option value="bug-report">Bug</option>
          <option value="flashcard-issues">Flashcards</option>
          <option value="ai-question">AI Question</option>
          <option value="feature-request">Feature</option>
          <option value="general-inquiry">General</option>
        </select>
      </div>

      {/* Ticket table */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Subject</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Sender</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Priority</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Category</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Assignee</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <Link
                      href={`/tickets/${ticket.id}`}
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      {ticket.subject.substring(0, 60)}
                      {ticket.subject.length > 60 ? "..." : ""}
                    </Link>
                    {ticket._count.messages > 1 && (
                      <span className="ml-2 text-xs text-gray-400">
                        ({ticket._count.messages})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{ticket.senderEmail}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[ticket.status]}`}
                    >
                      {ticket.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${PRIORITY_COLORS[ticket.priority]}`}
                    >
                      {ticket.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs">
                    {ticket.category || "-"}
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs">
                    {ticket.assignee?.name || (
                      <span className="text-gray-300">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {tickets.length === 0 && (
            <div className="text-center py-12 text-gray-400">No tickets found</div>
          )}
        </div>
      )}
    </div>
  );
}
