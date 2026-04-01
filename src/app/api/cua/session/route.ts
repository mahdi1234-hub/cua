import { NextResponse } from "next/server";

const CUA_API_KEY = process.env.CUA_API_KEY;

// Create a new CUA computer session
export async function POST(req: Request) {
  try {
    const { task } = await req.json();

    if (!CUA_API_KEY) {
      return NextResponse.json(
        { error: "CUA API key not configured" },
        { status: 500 }
      );
    }

    // Try to create a session with the CUA API
    const endpoints = [
      "https://api.cua.so/v1/sessions",
      "https://app.cua.so/api/v1/sessions",
      "https://api.cua.ai/v1/sessions",
    ];

    let sessionData = null;
    let lastError = "";

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${CUA_API_KEY}`,
          },
          body: JSON.stringify({
            task,
            model: "computer-use-preview",
            environment: "browser",
            stream: true,
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (response.ok) {
          sessionData = await response.json();
          break;
        }
        lastError = `${endpoint}: ${response.status}`;
      } catch (e) {
        lastError = `${endpoint}: ${e instanceof Error ? e.message : "failed"}`;
      }
    }

    if (sessionData) {
      return NextResponse.json({
        status: "active",
        sessionId: sessionData.id || sessionData.session_id,
        screenUrl: sessionData.screen_url || sessionData.stream_url,
        data: sessionData,
      });
    }

    // If CUA API is not reachable, return a simulated session
    // This allows the UI to still show the agent working
    return NextResponse.json({
      status: "simulated",
      sessionId: `sim-${Date.now()}`,
      screenUrl: null,
      message: `CUA cloud environment not available (${lastError}). The agent will describe actions step by step.`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Failed to create session",
      },
      { status: 500 }
    );
  }
}

// Get session status
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("id");

  if (!sessionId || !CUA_API_KEY) {
    return NextResponse.json({ status: "inactive" });
  }

  try {
    const response = await fetch(
      `https://api.cua.so/v1/sessions/${sessionId}`,
      {
        headers: { Authorization: `Bearer ${CUA_API_KEY}` },
        signal: AbortSignal.timeout(5000),
      }
    );

    if (response.ok) {
      const data = await response.json();
      return NextResponse.json(data);
    }
  } catch {
    // Session check failed
  }

  return NextResponse.json({ status: "unknown", sessionId });
}
