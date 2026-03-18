import { NextResponse } from "next/server";

export async function GET() {
  try {
    const db = require("../../../../lib/db");
    const channels = db.getAllChannels();

    if (channels.length === 0) {
      return NextResponse.json({
        stats: {
          totalVideos: 0,
          publishedVideos: 0,
          inPipeline: 0,
          pendingIdeas: 0,
          scheduledCount: 0,
          totalViews: 0,
          stageBreakdown: [],
        },
        recentVideos: [],
        recentRuns: [],
      });
    }

    const channel = channels[0];
    const stats = db.getDashboardStats(channel.id);
    const recentVideos = db.getVideos(channel.id, { limit: 10 });
    const recentRuns = db.getRecentPipelineRuns(15);

    return NextResponse.json({ stats, recentVideos, recentRuns });
  } catch (error) {
    console.error("Stats API error:", error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
