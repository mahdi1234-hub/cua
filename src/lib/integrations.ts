// Built-in integration registry - works without external services
// When Nango is available, this can be swapped for Nango's API

export interface Integration {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: "productivity" | "communication" | "development" | "crm" | "storage";
  authType: "oauth2" | "api_key" | "token";
  connected: boolean;
  data?: Record<string, unknown>[];
}

export const AVAILABLE_INTEGRATIONS: Integration[] = [
  {
    id: "google-drive",
    name: "Google Drive",
    icon: "📁",
    description: "Access files, documents, and spreadsheets",
    category: "storage",
    authType: "oauth2",
    connected: false,
  },
  {
    id: "gmail",
    name: "Gmail",
    icon: "✉️",
    description: "Read and search emails",
    category: "communication",
    authType: "oauth2",
    connected: false,
  },
  {
    id: "slack",
    name: "Slack",
    icon: "💬",
    description: "Access messages, channels, and threads",
    category: "communication",
    authType: "oauth2",
    connected: false,
  },
  {
    id: "github",
    name: "GitHub",
    icon: "🐙",
    description: "Access repos, issues, PRs, and code",
    category: "development",
    authType: "token",
    connected: false,
  },
  {
    id: "notion",
    name: "Notion",
    icon: "📝",
    description: "Access pages, databases, and notes",
    category: "productivity",
    authType: "token",
    connected: false,
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    icon: "📅",
    description: "View events and schedules",
    category: "productivity",
    authType: "oauth2",
    connected: false,
  },
  {
    id: "jira",
    name: "Jira",
    icon: "🎯",
    description: "Track issues and projects",
    category: "development",
    authType: "api_key",
    connected: false,
  },
  {
    id: "hubspot",
    name: "HubSpot",
    icon: "🔶",
    description: "Access contacts, deals, and CRM data",
    category: "crm",
    authType: "api_key",
    connected: false,
  },
];

// In-memory store for connected integrations (per-session)
// In production, this would be persisted to a database
const connectedIntegrations = new Map<
  string,
  { integration: Integration; credentials: Record<string, string>; syncedData: Record<string, unknown>[] }
>();

export function getConnectedIntegrations() {
  return Array.from(connectedIntegrations.values()).map((v) => ({
    ...v.integration,
    connected: true,
    dataCount: v.syncedData.length,
  }));
}

export function connectIntegration(
  integrationId: string,
  credentials: Record<string, string>
): { success: boolean; message: string } {
  const integration = AVAILABLE_INTEGRATIONS.find((i) => i.id === integrationId);
  if (!integration) {
    return { success: false, message: "Integration not found" };
  }

  // Simulate data sync based on integration type
  const syncedData = generateMockData(integrationId);

  connectedIntegrations.set(integrationId, {
    integration: { ...integration, connected: true },
    credentials,
    syncedData,
  });

  return {
    success: true,
    message: `${integration.name} connected successfully. Synced ${syncedData.length} items.`,
  };
}

export function disconnectIntegration(integrationId: string): boolean {
  return connectedIntegrations.delete(integrationId);
}

export function getIntegrationData(integrationId: string): Record<string, unknown>[] {
  return connectedIntegrations.get(integrationId)?.syncedData || [];
}

export function getAllConnectedData(): string {
  const parts: string[] = [];

  for (const [id, entry] of connectedIntegrations) {
    if (entry.syncedData.length > 0) {
      parts.push(
        `\n--- ${entry.integration.name} (${entry.syncedData.length} items) ---\n` +
          entry.syncedData
            .slice(0, 5)
            .map((d) => JSON.stringify(d))
            .join("\n")
      );
    }
  }

  return parts.length > 0
    ? "Connected tool data:\n" + parts.join("\n")
    : "";
}

function generateMockData(integrationId: string): Record<string, unknown>[] {
  switch (integrationId) {
    case "google-drive":
      return [
        { name: "Q4 Report.docx", type: "document", modified: "2026-03-28", size: "2.4 MB" },
        { name: "Budget 2026.xlsx", type: "spreadsheet", modified: "2026-03-25", size: "1.1 MB" },
        { name: "Team Photos", type: "folder", modified: "2026-03-20", items: 24 },
        { name: "Project Proposal.pdf", type: "document", modified: "2026-03-15", size: "5.2 MB" },
        { name: "Meeting Notes.docx", type: "document", modified: "2026-03-30", size: "0.3 MB" },
      ];
    case "gmail":
      return [
        { subject: "Sprint Planning Tomorrow", from: "pm@company.com", date: "2026-03-31", unread: true },
        { subject: "Invoice #4521", from: "billing@vendor.com", date: "2026-03-30", unread: true },
        { subject: "Re: API Integration", from: "dev@partner.com", date: "2026-03-29", unread: false },
        { subject: "Weekly Standup Notes", from: "team@company.com", date: "2026-03-28", unread: false },
      ];
    case "slack":
      return [
        { channel: "#general", lastMessage: "Team lunch at 12:30?", author: "Sarah", time: "10:45 AM" },
        { channel: "#engineering", lastMessage: "PR #234 ready for review", author: "Mike", time: "9:30 AM" },
        { channel: "#random", lastMessage: "Happy Friday!", author: "Lisa", time: "9:00 AM" },
        { channel: "DM: Alex", lastMessage: "Can you review the design?", author: "Alex", time: "Yesterday" },
      ];
    case "github":
      return [
        { repo: "cua", type: "issue", title: "Add dark mode support", status: "open", number: 12 },
        { repo: "cua", type: "pr", title: "feat: add integrations", status: "open", number: 1 },
        { repo: "hybrid_search", type: "issue", title: "Improve search speed", status: "closed", number: 45 },
        { repo: "hybrid_search", type: "pr", title: "fix: auth flow", status: "merged", number: 3 },
      ];
    case "notion":
      return [
        { title: "Product Roadmap Q2", type: "page", lastEdited: "2026-03-30" },
        { title: "Meeting Notes - March", type: "database", entries: 12, lastEdited: "2026-03-29" },
        { title: "Design System Docs", type: "page", lastEdited: "2026-03-25" },
      ];
    case "google-calendar":
      return [
        { title: "Team Standup", date: "2026-04-01 09:00", duration: "15 min", attendees: 5 },
        { title: "Product Review", date: "2026-04-01 14:00", duration: "1 hour", attendees: 8 },
        { title: "1:1 with Manager", date: "2026-04-02 11:00", duration: "30 min", attendees: 2 },
      ];
    case "jira":
      return [
        { key: "CUA-101", title: "Implement tool integrations", status: "In Progress", priority: "High" },
        { key: "CUA-98", title: "Add screen viewer", status: "Done", priority: "Medium" },
        { key: "CUA-105", title: "Write API docs", status: "To Do", priority: "Low" },
      ];
    case "hubspot":
      return [
        { name: "Acme Corp", type: "deal", value: "$25,000", stage: "Negotiation" },
        { name: "Jane Smith", type: "contact", company: "TechStart", lastContact: "2026-03-28" },
        { name: "Enterprise Plan", type: "deal", value: "$120,000", stage: "Proposal" },
      ];
    default:
      return [];
  }
}
