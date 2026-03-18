import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    const db = require("../../../../lib/db");
    const { status } = await request.json();
    const { id } = await params;

    db.updateContentIdeaStatus(id, status);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
