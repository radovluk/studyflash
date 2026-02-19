import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { replyToMessage } from "@/lib/graph";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { body, senderEmail, senderName } = await req.json();

  const ticket = await prisma.ticket.findUnique({ where: { id: params.id } });
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const message = await prisma.message.create({
    data: {
      ticketId: params.id,
      body,
      senderEmail: senderEmail || "support@studyflash.ch",
      senderName: senderName || "Studyflash Support",
      direction: "OUTBOUND",
    },
  });

  await prisma.ticket.update({
    where: { id: params.id },
    data: { status: "WAITING" },
  });

  // Attempt to send via Outlook so the reply appears in the email thread.
  // We report success/failure back to the client so the UI can warn the agent.
  let outlookSent = false;
  let outlookError: string | null = null;

  if (ticket.externalId && process.env.AZURE_CLIENT_ID) {
    try {
      await replyToMessage(ticket.externalId, body);
      outlookSent = true;
    } catch (err) {
      console.error("Failed to send via Outlook:", err);
      outlookError = err instanceof Error ? err.message : String(err);
    }
  }

  return NextResponse.json(
    { ...message, outlookSent, outlookError },
    { status: 201 }
  );
}
