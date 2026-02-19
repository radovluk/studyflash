import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

const TEAM_MEMBERS = [
  { email: "anna@studyflash.ch", name: "Anna Müller", role: "admin" },
  { email: "max@studyflash.ch", name: "Max Weber", role: "agent" },
  { email: "lea@studyflash.ch", name: "Lea Fischer", role: "agent" },
  { email: "tom@studyflash.ch", name: "Tom Keller", role: "agent" },
];

function parseTicketFile(content: string): {
  tags: string[];
  body: string;
  subject: string;
} {
  const lines = content.split("\n");
  let tags: string[] = [];
  let body = "";
  let subject = "";

  const tagLine = lines.find((l) => l.startsWith("Tags:"));
  if (tagLine) {
    tags = tagLine
      .replace("Tags:", "")
      .split(",")
      .map((t) => t.trim());
  }

  const separatorIdx = lines.findIndex((l) => l.trim() === "---");
  if (separatorIdx !== -1) {
    body = lines
      .slice(separatorIdx + 1)
      .join("\n")
      .trim();
  } else {
    body = content;
  }

  // Extract subject from MOBILE: prefix or first line
  const mobileMatch = body.match(/^MOBILE:\s*(.+)/m);
  if (mobileMatch) {
    subject = mobileMatch[1].split("\n")[0].trim();
    body = body.replace(/^MOBILE:\s*.+\n?/m, "").trim();
  } else {
    subject = body.split("\n")[0].substring(0, 100);
  }

  return { tags, body, subject: subject || "(No subject)" };
}

function guessCategoryFromTags(tags: string[]): string {
  if (tags.includes("refund-request")) return "refund-request";
  if (tags.includes("account-issues")) return "account-issues";
  if (tags.includes("bug")) return "bug-report";
  if (tags.includes("flashcard-issues")) return "flashcard-issues";
  if (tags.includes("misunderstanding")) return "ai-question";
  if (tags.includes("feature-request")) return "feature-request";
  return "general-inquiry";
}

function guessPriority(category: string): "LOW" | "MEDIUM" | "HIGH" | "URGENT" {
  if (category === "refund-request") return "HIGH";
  if (category === "account-issues") return "HIGH";
  if (category === "bug-report") return "MEDIUM";
  return "LOW";
}

async function seed() {
  console.log("Seeding database...");

  // Create team members
  for (const member of TEAM_MEMBERS) {
    await prisma.teamMember.upsert({
      where: { email: member.email },
      update: {},
      create: member,
    });
  }
  console.log(`Created ${TEAM_MEMBERS.length} team members`);

  // Import tickets
  const ticketsDir = path.join(__dirname, "../data/tickets");
  if (!fs.existsSync(ticketsDir)) {
    console.log("No tickets directory found at", ticketsDir);
    return;
  }

  const files = fs.readdirSync(ticketsDir).filter((f) => f.endsWith(".txt"));
  let count = 0;

  for (const file of files) {
    const content = fs.readFileSync(path.join(ticketsDir, file), "utf-8");
    const { tags, body, subject } = parseTicketFile(content);
    const category = guessCategoryFromTags(tags);
    const priority = guessPriority(category);
    const ticketNumber = file.replace("ticket_", "").replace(".txt", "");

    await prisma.ticket.create({
      data: {
        subject: subject,
        body: body,
        senderEmail: `user_${ticketNumber}@example.com`,
        senderName: `User ${ticketNumber}`,
        status: "OPEN",
        priority,
        category,
        messages: {
          create: {
            body: body,
            senderEmail: `user_${ticketNumber}@example.com`,
            senderName: `User ${ticketNumber}`,
            direction: "INBOUND",
          },
        },
      },
    });
    count++;
  }

  console.log(`Imported ${count} tickets`);
  console.log("Seeding complete!");
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
