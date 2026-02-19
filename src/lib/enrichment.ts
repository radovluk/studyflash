/** Enrichment: fetch contextual data from external services for a given user email. */

interface EnrichmentData {
  sentry: SentryData | null;
  posthog: PosthogData | null;
  userData: UserData | null;
}

interface SentryData {
  recentErrors: { title: string; count: number; lastSeen: string }[];
}

interface PosthogData {
  recentSessions: { id: string; duration: number; timestamp: string }[];
  recordingUrl: string | null;
}

interface UserData {
  id: string;
  email: string;
  plan: string;
  createdAt: string;
  lastActive: string;
  subscriptionStatus: string;
}

export async function enrichTicket(email: string): Promise<EnrichmentData> {
  const [sentry, posthog, userData] = await Promise.all([
    fetchSentryData(email),
    fetchPosthogData(email),
    fetchUserData(email),
  ]);
  return { sentry, posthog, userData };
}

async function fetchSentryData(email: string): Promise<SentryData | null> {
  if (!process.env.SENTRY_AUTH_TOKEN) return null;
  try {
    const res = await fetch(
      `https://sentry.io/api/0/projects/${process.env.SENTRY_ORG}/${process.env.SENTRY_PROJECT}/issues/?query=user.email:${encodeURIComponent(email)}&limit=5`,
      { headers: { Authorization: `Bearer ${process.env.SENTRY_AUTH_TOKEN}` } }
    );
    if (!res.ok) return null;
    const issues = await res.json();
    return {
      recentErrors: issues.map((i: any) => ({
        title: i.title,
        count: i.count,
        lastSeen: i.lastSeen,
      })),
    };
  } catch {
    return null;
  }
}

async function fetchPosthogData(email: string): Promise<PosthogData | null> {
  if (!process.env.POSTHOG_API_KEY) return null;
  try {
    const host = process.env.POSTHOG_HOST || "https://eu.posthog.com";
    // PostHog persons are looked up by their $email property, not by distinct_id.
    // distinct_id is typically a UUID set at sign-up, not the email address.
    const filter = JSON.stringify([
      { key: "$email", value: email, operator: "exact", type: "person" },
    ]);
    const res = await fetch(
      `${host}/api/projects/@current/persons/?properties=${encodeURIComponent(filter)}`,
      { headers: { Authorization: `Bearer ${process.env.POSTHOG_API_KEY}` } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const person = data.results?.[0];
    return {
      recentSessions: [],
      recordingUrl: person
        ? `${host}/person/${person.distinct_ids[0]}#recordings`
        : null,
    };
  } catch {
    return null;
  }
}

async function fetchUserData(email: string): Promise<UserData | null> {
  // In production, this would query the Studyflash Postgres database directly.
  // For the MVP, we simulate this with a stub that could be swapped for a real DB query.
  // Example: SELECT id, email, plan, created_at, last_active, subscription_status FROM users WHERE email = $1
  return {
    id: "stub-user-id",
    email,
    plan: "annual",
    createdAt: "2025-01-15T00:00:00Z",
    lastActive: "2026-02-17T14:30:00Z",
    subscriptionStatus: "active",
  };
}
