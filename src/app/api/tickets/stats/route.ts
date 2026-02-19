import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * GET /api/tickets/stats
 * Returns platform-wide ticket counts, independent of any filters.
 * Used by the stats bar so it always reflects the true total state.
 */
export async function GET() {
  const [total, open, inProgress, waiting, resolved, closed] =
    await Promise.all([
      prisma.ticket.count(),
      prisma.ticket.count({ where: { status: "OPEN" } }),
      prisma.ticket.count({ where: { status: "IN_PROGRESS" } }),
      prisma.ticket.count({ where: { status: "WAITING" } }),
      prisma.ticket.count({ where: { status: "RESOLVED" } }),
      prisma.ticket.count({ where: { status: "CLOSED" } }),
    ]);

  return NextResponse.json({ total, open, inProgress, waiting, resolved, closed });
}
