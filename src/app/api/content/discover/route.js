import { NextResponse } from "next/server";

export async function POST() {
  try {
    const db = require("../../../../lib/db");
    const orchestrator = require("../../../../engine/pipeline/orchestrator");

    const channels = db.getAllChannels();
    if (channels.length === 0) {
      return NextResponse.json({ error: "No channels configured" }, { status: 400 });
    }

    const channel = channels[0];
    const count = await orchestrator.runDiscoveryPipeline(channel);

    return NextResponse.json({ success: true, newIdeas: count });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
