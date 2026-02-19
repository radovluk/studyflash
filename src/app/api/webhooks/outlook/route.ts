import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchMessage, WEBHOOK_CLIENT_STATE } from "@/lib/graph";

/**
 * Outlook webhook endpoint.
 * Microsoft Graph sends POST with validation token on subscription creation,
 * and POST with notification payloads for new messages.
 */
export async function POST(req: NextRequest) {
  // Subscription validation handshake
  const validationToken = req.nextUrl.searchParams.get("validationToken");
  if (validationToken) {
    return new NextResponse(validationToken, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const body = await req.json();
  const notifications = body.value || [];

  for (const notification of notifications) {
    // Validate the shared secret to reject forged notifications.
    if (notification.clientState !== WEBHOOK_CLIENT_STATE) continue;

    const messageId = notification.resourceData?.id;
    if (!messageId) continue;

    try {
      const message = await fetchMessage(messageId);

      // Deduplicate: skip if we already stored this message.
      const existing = await prisma.message.findUnique({
        where: { externalId: messageId },
      });
      if (existing) continue;

      const senderEmail: string = message.from?.emailAddress?.address || "";
      const senderName: string = message.from?.emailAddress?.name || "";
      const bodyContent: string = message.body?.content || "";

      // Determine direction: if the sender is a known team member this is
      // an agent reply made directly from Outlook (not through the platform).
      const senderIsAgent = !!(await prisma.teamMember.findFirst({
        where: { email: { equals: senderEmail, mode: "insensitive" } },
      }));
      const direction = senderIsAgent ? "OUTBOUND" : "INBOUND";

      // Check if this message belongs to an existing conversation thread.
      const existingTicket = message.conversationId
        ? await prisma.ticket.findFirst({
            where: { conversationId: message.conversationId },
          })
        : null;

      if (existingTicket) {
        await prisma.message.create({
          data: {
            ticketId: existingTicket.id,
            externalId: messageId,
            body: bodyContent,
            senderEmail,
            senderName,
            direction,
          },
        });
        // A customer reply should re-open the ticket so the team notices it.
        if (
          direction === "INBOUND" &&
          (existingTicket.status === "RESOLVED" || existingTicket.status === "CLOSED")
        ) {
          await prisma.ticket.update({
            where: { id: existingTicket.id },
            data: { status: "OPEN" },
          });
        }
      } else {
        // New conversation — create a fresh ticket.
        await prisma.ticket.create({
          data: {
            externalId: messageId,
            conversationId: message.conversationId,
            subject: message.subject || "(No subject)",
            body: bodyContent,
            senderEmail,
            senderName,
            messages: {
              create: {
                externalId: messageId,
                body: bodyContent,
                senderEmail,
                senderName,
                direction,
              },
            },
          },
        });
      }
    } catch (err) {
      console.error("Error processing webhook notification:", err);
    }
  }

  return NextResponse.json({ status: "ok" });
}
