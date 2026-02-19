import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enrichTicket } from "@/lib/enrichment";

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const ticket = await prisma.ticket.findUnique({ where: { id: params.id } });
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const enrichment = await enrichTicket(ticket.senderEmail);

  const updated = await prisma.ticket.update({
    where: { id: params.id },
    data: { enrichment: enrichment as any },
  });

  return NextResponse.json(updated);
}
