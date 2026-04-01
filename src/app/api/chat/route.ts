import { NextResponse } from "next/server";

const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY;
const CUA_API_KEY = process.env.CUA_API_KEY;

const SYSTEM_PROMPT = `You are CUA (Computer Use Agent), an advanced AI assistant that helps users interact with their computers through natural language.

When a user asks you to perform a computer task, respond with:
1. A clear, friendly explanation of what you'll do
2. The exact steps you'd take, written as actionable instructions
3. Any relevant terminal commands in code blocks

Keep responses concise and practical. Focus on giving the user clear instructions they can follow, or that an automated agent would execute.

For example, if asked to "open calculator":
- On Windows: Press Win+R, type "calc", press Enter
- On macOS: Press Cmd+Space, type "Calculator", press Enter  
- On Linux: Open terminal, run \`gnome-calculator\` or \`kcalc\`

Always mention OS-specific variations when relevant. Be direct and helpful.`;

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
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      max_tokens: 1024,
      temperature: 0.6,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Cerebras API error: ${error}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

async function callCUA(
  task: string
): Promise<{ success: boolean; result?: string } | null> {
  if (!CUA_API_KEY) return null;

  try {
    // Try the CUA API for actual computer interaction
    const response = await fetch("https://app.cua.so/api/v1/tasks", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${CUA_API_KEY}`,
      },
      body: JSON.stringify({
        task,
        model: "computer-use-preview",
        environment: "browser",
      }),
      signal: AbortSignal.timeout(10000), // 10s timeout
    });

    if (response.ok) {
      const data = await response.json();
      return { success: true, result: JSON.stringify(data) };
    }

    // If 4xx/5xx, the API might not support this endpoint
    return { success: false, result: `API returned ${response.status}` };
  } catch (error) {
    // Network error or timeout - CUA infrastructure may not be reachable
    return {
      success: false,
      result: error instanceof Error ? error.message : "Connection failed",
    };
  }
}

function detectComputerAction(
  userMessage: string,
  aiResponse: string
): {
  type: string;
  description: string;
} | null {
  const lowerUser = userMessage.toLowerCase();
  const lowerAI = aiResponse.toLowerCase();
  const combined = lowerUser + " " + lowerAI;

  const actionPatterns: { keywords: string[]; type: string }[] = [
    {
      keywords: ["open", "launch", "start", "run app"],
      type: "App Launch",
    },
    {
      keywords: ["navigate", "go to", "visit", "browse", "url", "website"],
      type: "Web Navigation",
    },
    {
      keywords: ["click", "press", "tap", "select"],
      type: "UI Interaction",
    },
    {
      keywords: ["type", "write", "input", "enter text"],
      type: "Keyboard Input",
    },
    {
      keywords: [
        "terminal",
        "command",
        "shell",
        "bash",
        "cmd",
        "powershell",
        "run",
      ],
      type: "Terminal Command",
    },
    {
      keywords: ["create file", "new file", "save", "write file"],
      type: "File Operation",
    },
    {
      keywords: ["install", "npm", "pip", "brew", "apt"],
      type: "Package Install",
    },
    {
      keywords: ["search", "find", "look up", "google"],
      type: "Search",
    },
    {
      keywords: ["screenshot", "screen capture", "screen record"],
      type: "Screen Capture",
    },
    {
      keywords: ["close", "quit", "exit", "stop", "kill"],
      type: "App Control",
    },
  ];

  for (const { keywords, type } of actionPatterns) {
    if (keywords.some((kw) => combined.includes(kw))) {
      // Extract a description from the user message
      const desc =
        userMessage.length > 60
          ? userMessage.slice(0, 60) + "..."
          : userMessage;
      return { type, description: desc };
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
        {
          error: "Cerebras API key not configured",
          content: "The AI service is not configured. Please add a Cerebras API key.",
        },
        { status: 500 }
      );
    }

    const lastUserMessage = messages
      .filter((m: ChatMessage) => m.role === "user")
      .pop();

    // Try CUA for actual computer use
    let cuaResult = null;
    if (lastUserMessage?.content) {
      cuaResult = await callCUA(lastUserMessage.content);
    }

    // Get AI response from Cerebras
    const aiContent = await callCerebras(messages);

    // Detect action type
    const action = lastUserMessage
      ? detectComputerAction(lastUserMessage.content, aiContent)
      : null;

    const response: Record<string, unknown> = {
      content: aiContent,
    };

    if (action) {
      response.action = {
        ...action,
        status: cuaResult?.success ? "completed" : "executing",
      };
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      {
        content:
          "I encountered an error processing your request. Please try again.",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
