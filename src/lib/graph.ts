import { ConfidentialClientApplication } from "@azure/msal-node";

let msalClient: ConfidentialClientApplication | null = null;

function getMsalClient() {
  if (!msalClient) {
    msalClient = new ConfidentialClientApplication({
      auth: {
        clientId: process.env.AZURE_CLIENT_ID!,
        clientSecret: process.env.AZURE_CLIENT_SECRET!,
        authority: `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID}`,
      },
    });
  }
  return msalClient;
}

async function getAccessToken(): Promise<string> {
  const result = await getMsalClient().acquireTokenByClientCredential({
    scopes: ["https://graph.microsoft.com/.default"],
  });
  if (!result?.accessToken) throw new Error("Failed to acquire token");
  return result.accessToken;
}

const MAILBOX = () => process.env.OUTLOOK_SHARED_MAILBOX!;
const BASE = "https://graph.microsoft.com/v1.0";

// Secret shared with Microsoft Graph to validate webhook notifications.
// Must be set via WEBHOOK_CLIENT_STATE env var — never hardcode this.
export const WEBHOOK_CLIENT_STATE =
  process.env.WEBHOOK_CLIENT_STATE || "supportPlatformSecret";

async function graphFetch(path: string, options: RequestInit = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Graph API error ${res.status}: ${text}`);
  }
  return res.json();
}

/** Fetch recent emails from the shared mailbox inbox as plain text bodies. */
export async function fetchInboxMessages(top = 50) {
  return graphFetch(
    `/users/${MAILBOX()}/mailFolders/inbox/messages?$top=${top}&$orderby=receivedDateTime desc`,
    // Request plain text so we store readable content, not raw HTML markup.
    { headers: { Prefer: 'outlook.body-content-type="text"' } }
  );
}

/** Fetch a single message by ID as a plain text body. */
export async function fetchMessage(messageId: string) {
  return graphFetch(`/users/${MAILBOX()}/messages/${messageId}`, {
    headers: { Prefer: 'outlook.body-content-type="text"' },
  });
}

/** Fetch all messages in a conversation thread as plain text bodies. */
export async function fetchConversationMessages(conversationId: string) {
  return graphFetch(
    `/users/${MAILBOX()}/messages?$filter=conversationId eq '${conversationId}'&$orderby=receivedDateTime asc`,
    { headers: { Prefer: 'outlook.body-content-type="text"' } }
  );
}

/** Send a reply to a message (maintains Outlook thread) */
export async function replyToMessage(messageId: string, body: string) {
  return graphFetch(`/users/${MAILBOX()}/messages/${messageId}/reply`, {
    method: "POST",
    body: JSON.stringify({
      message: { body: { contentType: "Text", content: body } },
    }),
  });
}

/** Create a new webhook subscription for inbox notifications (valid for 3 days). */
export async function createMailSubscription(webhookUrl: string) {
  const expiration = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  return graphFetch("/subscriptions", {
    method: "POST",
    body: JSON.stringify({
      changeType: "created",
      notificationUrl: webhookUrl,
      resource: `/users/${MAILBOX()}/mailFolders/inbox/messages`,
      expirationDateTime: expiration.toISOString(),
      clientState: WEBHOOK_CLIENT_STATE,
    }),
  });
}

/** Extend an existing subscription by 3 more days. */
export async function renewMailSubscription(graphSubscriptionId: string) {
  const expiration = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  return graphFetch(`/subscriptions/${graphSubscriptionId}`, {
    method: "PATCH",
    body: JSON.stringify({ expirationDateTime: expiration.toISOString() }),
  });
}
