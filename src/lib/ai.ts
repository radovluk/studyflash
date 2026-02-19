import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const CATEGORIES = [
  "refund-request",
  "account-issues",
  "bug-report",
  "feature-request",
  "flashcard-issues",
  "subscription",
  "ai-question",
  "general-inquiry",
] as const;

const TEAM_ROUTING: Record<string, string> = {
  "refund-request": "finance",
  "account-issues": "engineering",
  "bug-report": "engineering",
  "feature-request": "product",
  "flashcard-issues": "content",
  subscription: "finance",
  "ai-question": "content",
  "general-inquiry": "support",
};

export interface AiAnalysis {
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  language: string;
  summary: string;
  suggestedTeam: string;
  draftReply: string;
  draftReplyEnglish: string;
}

export async function analyzeTicket(
  subject: string,
  body: string
): Promise<AiAnalysis> {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a support ticket analyzer for Studyflash, an AI-powered flashcard learning platform.
Analyze the ticket and return JSON with these fields:
- category: one of ${JSON.stringify(CATEGORIES)}
- priority: LOW | MEDIUM | HIGH | URGENT (refunds and account access = HIGH, bugs = MEDIUM, questions = LOW)
- language: ISO 639-1 code of the ticket language
- summary: 1-2 sentence English summary of the issue
- draftReply: a helpful, empathetic reply in the SAME language as the ticket. Keep it concise and professional. For refunds, say you'll look into it. For bugs, ask for details. For questions, answer if possible.
- draftReplyEnglish: if the ticket language is NOT English, provide an English translation of draftReply so the support agent can understand it. If the ticket is already in English, set this to an empty string.`,
      },
      {
        role: "user",
        content: `Subject: ${subject}\n\n${body}`,
      },
    ],
  });

  const parsed = JSON.parse(response.choices[0].message.content || "{}");
  return {
    category: parsed.category || "general-inquiry",
    priority: parsed.priority || "MEDIUM",
    language: parsed.language || "en",
    summary: parsed.summary || "",
    suggestedTeam: TEAM_ROUTING[parsed.category] || "support",
    draftReply: parsed.draftReply || "",
    draftReplyEnglish: parsed.draftReplyEnglish || "",
  };
}
