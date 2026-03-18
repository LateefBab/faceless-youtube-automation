import { NextResponse } from "next/server";

export async function GET() {
  try {
    const db = require("../../../lib/db");
    const channels = db.getAllChannels();

    if (channels.length === 0) {
      return NextResponse.json({ schedule: [] });
    }

    const channel = channels[0];
    const schedule = db.getUpcomingSchedule(channel.id, 30);

    return NextResponse.json({ schedule });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
