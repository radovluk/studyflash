import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createMailSubscription, renewMailSubscription } from "@/lib/graph";

/**
 * POST /api/webhooks/outlook/setup
 *
 * Registers or renews the Microsoft Graph webhook subscription for the
 * shared mailbox inbox. Call this once on first deploy, and whenever the
 * subscription is nearing expiry (Microsoft allows a maximum of 3 days).
 *
 * Requires the NEXT_PUBLIC_APP_URL (or APP_URL) env var so Microsoft knows
 * where to send webhook notifications:
 *   APP_URL=https://your-domain.com
 *
 * GET /api/webhooks/outlook/setup
 * Returns the current subscription status without making any changes.
 */

const RENEW_THRESHOLD_MS = 24 * 60 * 60 * 1000; // renew if < 24 h left

export async function GET() {
  const sub = await prisma.webhookSubscription.findFirst({
    orderBy: { createdAt: "desc" },
  });

  if (!sub) {
    return NextResponse.json({ status: "no_subscription" });
  }

  const hoursLeft = Math.round(
    (sub.expiresAt.getTime() - Date.now()) / 1000 / 60 / 60
  );
  return NextResponse.json({
    status: sub.expiresAt > new Date() ? "active" : "expired",
    graphId: sub.graphId,
    expiresAt: sub.expiresAt,
    hoursLeft,
  });
}

export async function POST(req: NextRequest) {
  if (!process.env.AZURE_CLIENT_ID) {
    return NextResponse.json(
      { error: "Outlook not configured" },
      { status: 500 }
    );
  }

  const appUrl =
    process.env.APP_URL ||
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL;

  if (!appUrl) {
    return NextResponse.json(
      {
        error:
          "APP_URL environment variable is required so Microsoft knows where to send webhook notifications.",
      },
      { status: 400 }
    );
  }

  const webhookUrl = `${appUrl}/api/webhooks/outlook`;

  // Check if we already have a subscription.
  const existing = await prisma.webhookSubscription.findFirst({
    orderBy: { createdAt: "desc" },
  });

  try {
    if (existing && existing.expiresAt > new Date()) {
      const timeLeft = existing.expiresAt.getTime() - Date.now();

      if (timeLeft > RENEW_THRESHOLD_MS) {
        // Still plenty of time — nothing to do.
        return NextResponse.json({
          status: "already_active",
          graphId: existing.graphId,
          expiresAt: existing.expiresAt,
        });
      }

      // Within 24 h of expiry — renew in-place.
      const renewed = await renewMailSubscription(existing.graphId);
      const updatedSub = await prisma.webhookSubscription.update({
        where: { id: existing.id },
        data: { expiresAt: new Date(renewed.expirationDateTime) },
      });
      return NextResponse.json({
        status: "renewed",
        graphId: updatedSub.graphId,
        expiresAt: updatedSub.expiresAt,
      });
    }

    // No subscription or it already expired — create a fresh one.
    const created = await createMailSubscription(webhookUrl);
    const sub = await prisma.webhookSubscription.create({
      data: {
        graphId: created.id,
        expiresAt: new Date(created.expirationDateTime),
      },
    });
    return NextResponse.json({
      status: "created",
      graphId: sub.graphId,
      expiresAt: sub.expiresAt,
    });
  } catch (err) {
    console.error("Webhook setup error:", err);
    return NextResponse.json(
      { error: String(err) },
      { status: 500 }
    );
  }
}
