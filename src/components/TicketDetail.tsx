"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface Message {
  id: string;
  body: string;
  senderEmail: string;
  senderName: string | null;
  direction: "INBOUND" | "OUTBOUND";
  createdAt: string;
}

interface TeamMember {
  id: string;
  name: string;
  email: string;
}

interface Enrichment {
  sentry: { recentErrors: { title: string; count: number; lastSeen: string }[] } | null;
  posthog: { recordingUrl: string | null } | null;
  userData: {
    plan: string;
    createdAt: string;
    lastActive: string;
    subscriptionStatus: string;
  } | null;
}

interface Ticket {
  id: string;
  subject: string;
  body: string;
  senderEmail: string;
  senderName: string | null;
  status: string;
  priority: string;
  category: string | null;
  language: string | null;
  aiSummary: string | null;
  aiDraftReply: string | null;
  aiDraftReplyEnglish: string | null;
  assignee: TeamMember | null;
  enrichment: Enrichment | null;
  messages: Message[];
  createdAt: string;
}

const STATUS_OPTIONS = ["OPEN", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"];

export default function TicketDetail({ ticketId }: { ticketId: string }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTicket = () =>
    fetch(`/api/tickets/${ticketId}`)
      .then((r) => r.json())
      .then(setTicket)
      .catch(() => setError("Failed to load ticket. Please refresh the page."));

  useEffect(() => {
    fetchTicket();
    fetch("/api/team")
      .then((r) => r.json())
      .then(setTeam);
  }, [ticketId]);

  const handleReply = async () => {
    if (!reply.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply }),
      });
      const data = await res.json();
      // Warn the agent if the message was saved but Outlook delivery failed.
      if (data.outlookError) {
        setError(
          `Reply saved, but could not send via Outlook: ${data.outlookError}. The customer may not receive it by email.`
        );
      }
      setReply("");
      fetchTicket();
    } finally {
      setSending(false);
    }
  };

  const handleAssign = async (assigneeId: string) => {
    await fetch(`/api/tickets/${ticketId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assigneeId: assigneeId || null }),
    });
    fetchTicket();
  };

  const handleStatusChange = async (status: string) => {
    await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    fetchTicket();
  };

  const handleAiAnalyze = async () => {
    if (!ticket) return;
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: ticket.subject, body: ticket.body }),
      });
      const analysis = await res.json();
      if (analysis.error) {
        alert(analysis.error);
        return;
      }
      await fetch(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: analysis.category,
          priority: analysis.priority,
          language: analysis.language,
          aiSummary: analysis.summary,
          aiDraftReply: analysis.draftReply,
          aiDraftReplyEnglish: analysis.draftReplyEnglish,
        }),
      });
      fetchTicket();
    } finally {
      setAnalyzing(false);
    }
  };

  const handleEnrich = async () => {
    setEnriching(true);
    await fetch(`/api/tickets/${ticketId}/enrich`, { method: "POST" });
    setEnriching(false);
    fetchTicket();
  };

  if (!ticket) {
    return (
      <div className="p-8">
        {error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>
        ) : (
          <div className="text-gray-400">Loading...</div>
        )}
      </div>
    );
  }

  const enrichment = ticket.enrichment as Enrichment | null;

  return (
    <div className="flex gap-6">
      {/* Error banner for non-fatal errors (e.g. Outlook send failure) */}
      {error && (
        <div
          className="fixed top-4 right-4 z-50 max-w-md bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 shadow-lg text-sm cursor-pointer"
          onClick={() => setError(null)}
        >
          <span className="font-medium">Warning: </span>{error}
          <span className="ml-2 text-red-400 text-xs">(click to dismiss)</span>
        </div>
      )}
      {/* Main thread */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3 mb-4">
          <Link
            href="/"
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            &larr; Back
          </Link>
          <h1 className="text-xl font-bold truncate">{ticket.subject}</h1>
        </div>

        {/* AI Summary */}
        {ticket.aiSummary && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 mb-4 text-sm">
            <div className="font-medium text-indigo-700 mb-1">AI Summary (English)</div>
            <p className="text-indigo-900">{ticket.aiSummary}</p>
          </div>
        )}

        {/* AI Draft */}
        {ticket.aiDraftReply && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 text-sm">
            <div className="font-medium text-amber-700 mb-1">AI Draft Reply</div>
            <p className="text-amber-900 whitespace-pre-wrap">{ticket.aiDraftReply}</p>
            {ticket.aiDraftReplyEnglish && (
              <div className="mt-2 pt-2 border-t border-amber-200">
                <div className="font-medium text-amber-600 mb-1 text-xs">English Translation</div>
                <p className="text-amber-800 whitespace-pre-wrap">{ticket.aiDraftReplyEnglish}</p>
              </div>
            )}
            <button
              onClick={() => setReply(ticket.aiDraftReply || "")}
              className="mt-2 text-xs text-amber-700 hover:text-amber-900 underline"
            >
              Use as reply
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="space-y-3 mb-6">
          {ticket.messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg p-4 text-sm ${
                msg.direction === "INBOUND"
                  ? "bg-white border border-gray-200"
                  : "bg-blue-50 border border-blue-200"
              }`}
            >
              <div className="flex justify-between mb-2">
                <span className="font-medium">
                  {msg.senderName || msg.senderEmail}
                  {msg.direction === "OUTBOUND" && (
                    <span className="text-blue-600 ml-1">(Support)</span>
                  )}
                </span>
                <span className="text-gray-400 text-xs">
                  {new Date(msg.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-gray-700">{msg.body}</p>
            </div>
          ))}
        </div>

        {/* Reply */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Type your reply..."
            rows={4}
            className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
          <div className="flex justify-between mt-2">
            <button
              onClick={handleAiAnalyze}
              disabled={analyzing}
              className="px-3 py-1.5 text-sm bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200 disabled:opacity-50"
            >
              {analyzing ? "Analyzing..." : "AI Analyze"}
            </button>
            <button
              onClick={handleReply}
              disabled={sending || !reply.trim()}
              className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send Reply"}
            </button>
          </div>
        </div>
      </div>

      {/* Sidebar */}
      <div className="w-72 shrink-0 space-y-4">
        {/* Status */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Status</h3>
          <select
            value={ticket.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm bg-white"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>

        {/* Assignment */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Assignee</h3>
          <select
            value={ticket.assignee?.id || ""}
            onChange={(e) => handleAssign(e.target.value)}
            className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm bg-white"
          >
            <option value="">Unassigned</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {/* Details */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-sm space-y-2">
          <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Details</h3>
          <div>
            <span className="text-gray-500">From:</span>{" "}
            {ticket.senderEmail}
          </div>
          <div>
            <span className="text-gray-500">Priority:</span>{" "}
            <span className="font-medium">{ticket.priority}</span>
          </div>
          <div>
            <span className="text-gray-500">Category:</span>{" "}
            {ticket.category || "Uncategorized"}
          </div>
          {ticket.language && (
            <div>
              <span className="text-gray-500">Language:</span> {ticket.language}
            </div>
          )}
          <div>
            <span className="text-gray-500">Created:</span>{" "}
            {new Date(ticket.createdAt).toLocaleString()}
          </div>
        </div>

        {/* Enrichment */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-xs font-semibold text-gray-500 uppercase">User Context</h3>
            <button
              onClick={handleEnrich}
              disabled={enriching}
              className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
            >
              {enriching ? "Loading..." : "Fetch"}
            </button>
          </div>
          {enrichment ? (
            <div className="text-xs space-y-2">
              {enrichment.userData && (
                <div>
                  <div className="font-medium text-gray-700">User Data</div>
                  <div className="text-gray-500">
                    Plan: {enrichment.userData!.plan}
                  </div>
                  <div className="text-gray-500">
                    Status: {enrichment.userData!.subscriptionStatus}
                  </div>
                  <div className="text-gray-500">
                    Last active:{" "}
                    {new Date(
                      enrichment.userData!.lastActive
                    ).toLocaleDateString()}
                  </div>
                </div>
              )}
              {enrichment.sentry?.recentErrors?.length ? (
                <div>
                  <div className="font-medium text-red-600">Sentry Errors</div>
                  {enrichment.sentry!.recentErrors.map(
                    (e, i) => (
                      <div key={i} className="text-gray-500">
                        {e.title} ({e.count}x)
                      </div>
                    )
                  )}
                </div>
              ) : null}
              {enrichment.posthog?.recordingUrl && (
                <div>
                  <div className="font-medium text-purple-600">PostHog</div>
                  <a
                    href={enrichment.posthog!.recordingUrl!}
                    target="_blank"
                    className="text-blue-500 underline"
                  >
                    View Recordings
                  </a>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-400">
              Click Fetch to load Sentry, PostHog, and user data
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
