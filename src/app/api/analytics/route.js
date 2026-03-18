import { NextResponse } from "next/server";

export async function GET() {
  try {
    const db = require("../../../lib/db");
    const channels = db.getAllChannels();

    if (channels.length === 0) {
      return NextResponse.json({ snapshots: [], summary: null });
    }

    const channel = channels[0];
    const snapshots = db.getAnalytics(channel.id, 30);

    // Calculate summary
    const summary = {
      totalViews: 0,
      totalSubscribers: 0,
      totalWatchHours: 0,
      estimatedRevenue: 0,
    };

    if (snapshots.length > 0) {
      const latest = snapshots[snapshots.length - 1];
      summary.totalViews = latest.total_views;
      summary.totalSubscribers = latest.total_subscribers;
      summary.totalWatchHours = snapshots.reduce(
        (sum, s) => sum + (s.total_watch_hours || 0),
        0
      );
      summary.estimatedRevenue = snapshots.reduce(
        (sum, s) => sum + (s.estimated_revenue || 0),
        0
      );
    }

    return NextResponse.json({ snapshots, summary });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
