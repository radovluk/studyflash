import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { assigneeId } = await req.json();

  const ticket = await prisma.ticket.update({
    where: { id: params.id },
    data: {
      assigneeId: assigneeId || null,
      // Only move to IN_PROGRESS when assigning someone, not when removing the assignee.
      ...(assigneeId ? { status: "IN_PROGRESS" } : {}),
    },
    include: { assignee: true },
  });

  return NextResponse.json(ticket);
}
