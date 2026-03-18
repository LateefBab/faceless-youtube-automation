import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action } = body;

    const db = require("../../../lib/db");
    const orchestrator = require("../../../engine/pipeline/orchestrator");
    const channels = db.getAllChannels();

    if (channels.length === 0) {
      return NextResponse.json({ error: "No channels configured" }, { status: 400 });
    }

    const channel = channels[0];
    let result = {};

    switch (action) {
      case "discover": {
        const newIdeas = await orchestrator.runDiscoveryPipeline(channel);
        const approved = orchestrator.autoApproveTopIdeas(channel.id, 5);
        result = { newIdeas, approved };
        break;
      }
      case "advance": {
        const created = await orchestrator.createVideosFromIdeas(channel, 1);
        const processed = await orchestrator.advanceAllPipelines(channel);
        result = { videosCreated: created.length, stagesProcessed: processed };
        break;
      }
      case "full": {
        const ideas = await orchestrator.runDiscoveryPipeline(channel);
        orchestrator.autoApproveTopIdeas(channel.id, 3);
        const created = await orchestrator.createVideosFromIdeas(channel, 1);
        const processed = await orchestrator.advanceAllPipelines(channel);
        result = {
          ideas,
          videosCreated: created.length,
          stagesProcessed: processed,
        };
        break;
      }
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("Pipeline API error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
