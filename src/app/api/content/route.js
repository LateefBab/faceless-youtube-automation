import { NextResponse } from "next/server";

export async function GET(request) {
  try {
    const db = require("../../../lib/db");
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";

    const channels = db.getAllChannels();
    if (channels.length === 0) {
      return NextResponse.json({ ideas: [] });
    }

    const channel = channels[0];
    const ideas =
      status === "all"
        ? db.getContentIdeas(channel.id, null, 100)
        : db.getContentIdeas(channel.id, status, 100);

    return NextResponse.json({ ideas });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
