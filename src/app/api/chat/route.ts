import { NextResponse } from "next/server";

const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY;
const CUA_API_KEY = process.env.CUA_API_KEY;

const SYSTEM_PROMPT = `You are CUA (Computer Use Agent), an advanced AI agent that can interact with computer operating systems. You help users accomplish tasks on their computers through natural language instructions.

Your capabilities include:
- **Screen Control**: View and interact with the screen, click elements, type text, scroll
- **File System**: Navigate directories, create/edit/delete files, organize folders
- **Web Browsing**: Open URLs, search the web, fill forms, extract data from websites
- **Code Execution**: Run scripts, install packages, compile code, manage terminals
- **Application Control**: Open/close apps, switch windows, use keyboard shortcuts
- **System Management**: Check system info, manage processes, configure settings

When responding:
1. Clearly describe what actions you would take on the computer
2. Break complex tasks into numbered steps
3. If the task involves computer interaction, describe the exact clicks, keystrokes, or commands
4. Include relevant code blocks or terminal commands when applicable
5. Note any OS-specific differences (Windows/macOS/Linux) when relevant

Always be precise about what you're doing and explain your reasoning. If you need more information about the user's system or context, ask.`;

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
      max_tokens: 2048,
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

async function callCUA(task: string) {
  if (!CUA_API_KEY) return null;

  try {
    const response = await fetch("https://api.cua.ai/v1/computer-use", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${CUA_API_KEY}`,
      },
      body: JSON.stringify({
        task,
        model: "computer-use-preview",
      }),
    });

    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function detectComputerAction(content: string): {
  type: string;
  description: string;
} | null {
  const actionPatterns = [
    { pattern: /open(?:ing)?\s+(?:the\s+)?(\w+(?:\s+\w+)?)/i, type: "App Launch" },
    { pattern: /navigat(?:e|ing)\s+to\s+(.+)/i, type: "Navigation" },
    { pattern: /click(?:ing)?\s+(?:on\s+)?(.+)/i, type: "Click Action" },
    { pattern: /typ(?:e|ing)\s+(.+)/i, type: "Keyboard Input" },
    { pattern: /run(?:ning)?\s+(?:the\s+)?command(.+)/i, type: "Command Execution" },
    { pattern: /creat(?:e|ing)\s+(?:a\s+)?(?:new\s+)?(.+)/i, type: "File Creation" },
    { pattern: /install(?:ing)?\s+(.+)/i, type: "Package Install" },
    { pattern: /search(?:ing)?\s+(?:for\s+)?(.+)/i, type: "Web Search" },
    { pattern: /screenshot|screen\s*capture/i, type: "Screen Capture" },
    { pattern: /terminal|command\s*line|shell|bash|cmd|powershell/i, type: "Terminal" },
  ];

  for (const { pattern, type } of actionPatterns) {
    const match = content.match(pattern);
    if (match) {
      return {
        type,
        description: match[1]?.trim() || content.slice(0, 80),
      };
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
        { error: "Cerebras API key not configured" },
        { status: 500 }
      );
    }

    // Get the last user message for CUA integration
    const lastUserMessage = messages
      .filter((m: ChatMessage) => m.role === "user")
      .pop();

    // Try CUA for actual computer use tasks
    let cuaResult = null;
    if (lastUserMessage && CUA_API_KEY) {
      cuaResult = await callCUA(lastUserMessage.content);
    }

    // Get AI response from Cerebras
    const aiContent = await callCerebras(messages);

    // Detect computer actions from the response
    const action = detectComputerAction(aiContent);

    const response: Record<string, unknown> = {
      content: aiContent,
    };

    if (action) {
      response.action = {
        ...action,
        status: cuaResult ? "completed" : "pending",
      };
    }

    if (cuaResult) {
      response.cuaResult = cuaResult;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      {
        error: "Failed to process request",
        content:
          "I encountered an error processing your request. Please try again.",
      },
      { status: 500 }
    );
  }
}
