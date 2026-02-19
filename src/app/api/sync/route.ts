import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchInboxMessages } from "@/lib/graph";

/** Manual sync endpoint: pulls latest emails from Outlook and upserts tickets. */
export async function POST() {
  if (!process.env.AZURE_CLIENT_ID) {
    return NextResponse.json(
      { error: "Outlook not configured" },
      { status: 500 }
    );
  }

  const result = await fetchInboxMessages(50);
  const messages = result.value || [];
  let created = 0;
  let skipped = 0;

  // Fetch all already-known externalIds in a single query to avoid N+1.
  const incomingIds = messages.map((m: { id: string }) => m.id);
  const existingTickets = await prisma.ticket.findMany({
    where: { externalId: { in: incomingIds } },
    select: { externalId: true },
  });
  const existingIds = new Set(existingTickets.map((t) => t.externalId));

  for (const msg of messages) {
    if (existingIds.has(msg.id)) {
      skipped++;
      continue;
    }

    await prisma.ticket.create({
      data: {
        externalId: msg.id,
        conversationId: msg.conversationId,
        subject: msg.subject || "(No subject)",
        body: msg.body?.content || "",
        senderEmail: msg.from?.emailAddress?.address || "",
        senderName: msg.from?.emailAddress?.name || "",
        messages: {
          create: {
            externalId: msg.id,
            body: msg.body?.content || "",
            senderEmail: msg.from?.emailAddress?.address || "",
            senderName: msg.from?.emailAddress?.name || "",
            direction: "INBOUND",
          },
        },
      },
    });
    created++;
  }

  return NextResponse.json({ created, skipped });
}
