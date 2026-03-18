import { NextResponse } from "next/server";

export async function GET() {
  try {
    const db = require("../../../lib/db");
    const channels = db.getAllChannels();
    return NextResponse.json({ channels });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const db = require("../../../lib/db");
    const body = await request.json();
    const channel = db.createChannel(body);
    return NextResponse.json({ channel });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
