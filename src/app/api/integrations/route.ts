import { NextResponse } from "next/server";
import {
  AVAILABLE_INTEGRATIONS,
  getConnectedIntegrations,
  connectIntegration,
  disconnectIntegration,
  getIntegrationData,
} from "@/lib/integrations";

// GET - list all integrations and their status
export async function GET() {
  const connected = getConnectedIntegrations();
  const connectedIds = new Set(connected.map((c) => c.id));

  const all = AVAILABLE_INTEGRATIONS.map((i) => ({
    ...i,
    connected: connectedIds.has(i.id),
    dataCount: connected.find((c) => c.id === i.id)?.dataCount || 0,
  }));

  return NextResponse.json({ integrations: all, connected });
}

// POST - connect an integration
export async function POST(req: Request) {
  const { integrationId, credentials } = await req.json();

  if (!integrationId) {
    return NextResponse.json(
      { error: "integrationId is required" },
      { status: 400 }
    );
  }

  const result = connectIntegration(integrationId, credentials || {});

  if (!result.success) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    message: result.message,
    data: getIntegrationData(integrationId),
  });
}

// DELETE - disconnect an integration
export async function DELETE(req: Request) {
  const { integrationId } = await req.json();
  const removed = disconnectIntegration(integrationId);

  return NextResponse.json({ success: removed });
}
