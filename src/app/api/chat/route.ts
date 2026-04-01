import { NextResponse } from "next/server";
import { getAllConnectedData, getConnectedIntegrations } from "@/lib/integrations";

const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY;

function buildSystemPrompt(): string {
  const connectedTools = getConnectedIntegrations();
  const toolData = getAllConnectedData();

  const toolList =
    connectedTools.length > 0
      ? `\n\nThe user has connected the following tools: ${connectedTools
          .map((t) => t.name)
          .join(", ")}. You can reference data from these tools when answering questions.`
      : "";

  const dataContext = toolData
    ? `\n\nHere is the user's data from their connected tools:\n${toolData}`
    : "";

  return `You are CUA, a versatile AI assistant. You have three modes:

1. **General Assistant**: Answer any question naturally and helpfully, like a knowledgeable friend. Be conversational, clear, and informative.

2. **Computer Use Agent**: When asked to perform computer tasks (open apps, browse web, manage files, run commands), provide clear step-by-step instructions with OS-specific details.

3. **Tool Integration Agent**: When the user has connected tools (Google Drive, Slack, GitHub, etc.), you can access their data and answer questions about it. Reference specific items from their connected tools.

Always be concise, helpful, and natural. Don't be overly formal.${toolList}${dataContext}

If the user asks about connecting tools or integrations, tell them to click the "Integrations" button in the header or type "connect [tool name]".`;
}

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

async function callCerebras(messages: ChatMessage[]) {
  const response = await fetch("https://api.cerebras.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${CEREBRAS_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama3.1-8b",
      messages: [
        { role: "system", content: buildSystemPrompt() },
        ...messages,
      ],
      max_tokens: 1024,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Cerebras API error: ${error}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

function detectAction(
  userMessage: string,
  aiResponse: string
): { type: string; description: string; status: string } | null {
  const lower = (userMessage + " " + aiResponse).toLowerCase();

  const patterns: { keywords: string[]; type: string }[] = [
    { keywords: ["open", "launch", "start"], type: "App Launch" },
    { keywords: ["navigate", "go to", "visit", "browse", "url"], type: "Web Navigation" },
    { keywords: ["click", "press", "select"], type: "UI Interaction" },
    { keywords: ["type", "write", "input"], type: "Keyboard Input" },
    { keywords: ["terminal", "command", "shell", "bash", "run"], type: "Terminal" },
    { keywords: ["create file", "new file", "save file"], type: "File Operation" },
    { keywords: ["install", "npm", "pip", "brew"], type: "Package Install" },
    { keywords: ["search", "find", "google"], type: "Search" },
    { keywords: ["screenshot", "screen"], type: "Screen Capture" },
  ];

  for (const { keywords, type } of patterns) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return {
        type,
        description: userMessage.slice(0, 60),
        status: "executing",
      };
    }
  }

  return null;
}

// Check if user is asking to connect a tool
function detectIntegrationRequest(
  message: string
): { integrationId: string; action: "connect" | "disconnect" } | null {
  const lower = message.toLowerCase();

  const connectPatterns = [
    /connect\s+(?:my\s+)?(\w+)/i,
    /integrate\s+(?:with\s+)?(\w+)/i,
    /add\s+(\w+)\s+integration/i,
    /link\s+(?:my\s+)?(\w+)/i,
  ];

  for (const pattern of connectPatterns) {
    const match = lower.match(pattern);
    if (match) {
      const toolName = match[1].toLowerCase();
      const mapping: Record<string, string> = {
        google: "google-drive",
        drive: "google-drive",
        gmail: "gmail",
        email: "gmail",
        slack: "slack",
        github: "github",
        notion: "notion",
        calendar: "google-calendar",
        jira: "jira",
        hubspot: "hubspot",
      };

      const integrationId = mapping[toolName];
      if (integrationId) {
        return { integrationId, action: "connect" };
      }
    }
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Messages array is required" },
        { status: 400 }
      );
    }

    if (!CEREBRAS_API_KEY) {
      return NextResponse.json(
        { content: "Cerebras API key not configured.", error: "No API key" },
        { status: 500 }
      );
    }

    const lastUserMessage = messages
      .filter((m: ChatMessage) => m.role === "user")
      .pop();

    // Check if user wants to connect a tool
    const integrationRequest = lastUserMessage
      ? detectIntegrationRequest(lastUserMessage.content)
      : null;

    if (integrationRequest) {
      return NextResponse.json({
        content: `I'll help you connect that tool. Please use the integration card below to authenticate.`,
        showIntegration: integrationRequest.integrationId,
      });
    }

    // Get AI response
    const aiContent = await callCerebras(messages);

    // Detect computer actions
    const action = lastUserMessage
      ? detectAction(lastUserMessage.content, aiContent)
      : null;

    const response: Record<string, unknown> = { content: aiContent };
    if (action) response.action = action;

    return NextResponse.json(response);
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      {
        content: "I encountered an error. Please try again.",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
