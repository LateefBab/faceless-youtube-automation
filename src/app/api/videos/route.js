import { NextResponse } from "next/server";

export async function GET(request) {
  try {
    const db = require("../../../lib/db");
    const { searchParams } = new URL(request.url);
    const stage = searchParams.get("stage");

    const channels = db.getAllChannels();
    if (channels.length === 0) {
      return NextResponse.json({ videos: [] });
    }

    const channel = channels[0];
    const filters = {};
    if (stage) filters.stage = stage;

    const videos = db.getVideos(channel.id, filters);
    return NextResponse.json({ videos });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const db = require("../../../lib/db");
    const body = await request.json();

    const channels = db.getAllChannels();
    if (channels.length === 0) {
      return NextResponse.json({ error: "No channels" }, { status: 400 });
    }

    const channel = channels[0];

    if (body.contentIdeaId) {
      const idea = db.getContentIdea(body.contentIdeaId);
      if (!idea) {
        return NextResponse.json({ error: "Idea not found" }, { status: 404 });
      }

      const video = db.createVideo({
        channelId: channel.id,
        contentIdeaId: idea.id,
        title: idea.title,
        description: idea.raw_content,
        tags: idea.topic_keywords ? JSON.parse(idea.topic_keywords) : [],
        pipelineStage: "idea",
      });

      db.updateContentIdeaStatus(idea.id, "used");
      return NextResponse.json({ video });
    }

    const video = db.createVideo({
      channelId: channel.id,
      title: body.title,
      description: body.description || "",
      tags: body.tags || [],
      videoType: body.videoType || "long_form",
      pipelineStage: "idea",
    });

    return NextResponse.json({ video });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
