import { NextResponse } from "next/server";

export async function GET(request, { params }) {
  try {
    const db = require("../../../../lib/db");
    const { id } = await params;
    const video = db.getVideo(id);

    if (!video) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ video });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const db = require("../../../../lib/db");
    const { id } = await params;
    const body = await request.json();

    const video = db.updateVideo(id, body);
    return NextResponse.json({ video });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
