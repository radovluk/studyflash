import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status");
  const category = req.nextUrl.searchParams.get("category");
  const assigneeId = req.nextUrl.searchParams.get("assigneeId");
  const search = req.nextUrl.searchParams.get("search");

  const where: Prisma.TicketWhereInput = {};
  if (status) where.status = status as Prisma.EnumTicketStatusFilter;
  if (category) where.category = category;
  if (assigneeId) where.assigneeId = assigneeId;
  if (search) {
    where.OR = [
      { subject: { contains: search, mode: "insensitive" } },
      { body: { contains: search, mode: "insensitive" } },
      { senderEmail: { contains: search, mode: "insensitive" } },
      { aiSummary: { contains: search, mode: "insensitive" } },
    ];
  }

  const tickets = await prisma.ticket.findMany({
    where,
    include: { assignee: true, _count: { select: { messages: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tickets);
}

export async function POST(req: NextRequest) {
  const data = await req.json();
  const ticket = await prisma.ticket.create({
    data: {
      externalId: data.externalId,
      conversationId: data.conversationId,
      subject: data.subject,
      body: data.body,
      senderEmail: data.senderEmail,
      senderName: data.senderName,
      status: data.status || "OPEN",
      priority: data.priority || "MEDIUM",
      category: data.category,
      language: data.language,
      aiSummary: data.aiSummary,
      aiDraftReply: data.aiDraftReply,
      assigneeId: data.assigneeId,
      messages: {
        create: {
          body: data.body,
          senderEmail: data.senderEmail,
          senderName: data.senderName,
          direction: "INBOUND",
          externalId: data.externalId,
        },
      },
    },
  });
  return NextResponse.json(ticket, { status: 201 });
}
