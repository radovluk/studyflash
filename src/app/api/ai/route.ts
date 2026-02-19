import { NextRequest, NextResponse } from "next/server";
import { analyzeTicket } from "@/lib/ai";

export async function POST(req: NextRequest) {
  const { subject, body } = await req.json();

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "OpenAI API key not configured" },
      { status: 500 }
    );
  }

  const analysis = await analyzeTicket(subject, body);
  return NextResponse.json(analysis);
}
