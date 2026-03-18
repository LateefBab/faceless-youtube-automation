/**
 * Pipeline Orchestrator
 * The brain of the automation — takes a video through every stage
 * from content idea to YouTube-ready, with minimal human input.
 *
 * Pipeline stages:
 *   idea → scripting → voiceover → visuals → assembly → thumbnail → review → scheduled → published
 */

const db = require("../../lib/db");
const discovery = require("../discovery");
const scripting = require("../scripting");
const voiceover = require("../voiceover");
const video = require("../video");
const thumbnail = require("../thumbnail");
const youtube = require("../youtube");

/**
 * Run the full content discovery → idea creation pipeline.
 */
async function runDiscoveryPipeline(channel) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`[Pipeline] DISCOVERY for "${channel.name}"`);
  console.log(`${"=".repeat(60)}\n`);

  const ideas = await discovery.runDiscovery(channel);

  let savedCount = 0;
  for (const idea of ideas) {
    try {
      db.createContentIdea(idea);
      savedCount++;
    } catch (err) {
      // Duplicate or constraint error — skip
      console.warn(`[Pipeline] Skipping idea: ${err.message}`);
    }
  }

  console.log(`[Pipeline] Saved ${savedCount} new content ideas`);
  return savedCount;
}

/**
 * Process a single video through a specific pipeline stage.
 */
async function processStage(videoRecord, channel) {
  const stage = videoRecord.pipeline_stage;
  const runId = db.createPipelineRun(videoRecord.id, stage);

  try {
    let result;

    switch (stage) {
      case "idea":
        result = await stageScripting(videoRecord, channel);
        break;
      case "scripting":
        result = await stageVoiceover(videoRecord, channel);
        break;
      case "voiceover":
        result = await stageVisuals(videoRecord, channel);
        break;
      case "visuals":
        result = await stageAssembly(videoRecord, channel);
        break;
      case "assembly":
        result = await stageThumbnail(videoRecord, channel);
        break;
      case "thumbnail":
        result = await stageReview(videoRecord, channel);
        break;
      case "review":
        result = await stageSchedule(videoRecord, channel);
        break;
      case "scheduled":
        result = await stagePublish(videoRecord, channel);
        break;
      default:
        throw new Error(`Unknown pipeline stage: ${stage}`);
    }

    db.completePipelineRun(runId, "completed", result);
    console.log(`[Pipeline] Stage "${stage}" completed for "${videoRecord.title}"`);
    return result;
  } catch (error) {
    db.completePipelineRun(runId, "failed", null, error.message);
    db.updateVideo(videoRecord.id, { pipelineError: error.message });
    console.error(`[Pipeline] Stage "${stage}" FAILED for "${videoRecord.title}": ${error.message}`);
    throw error;
  }
}

/**
 * Stage: idea → scripting
 * Generates the video script from the content idea.
 */
async function stageScripting(videoRecord, channel) {
  console.log(`[Stage:Scripting] Generating script for "${videoRecord.title}"`);

  const contentIdea = videoRecord.content_idea_id
    ? db.getContentIdea(videoRecord.content_idea_id)
    : { title: videoRecord.title, rawContent: videoRecord.description };

  const scriptResult = await scripting.generateScript(contentIdea, channel, {
    videoType: videoRecord.video_type,
  });

  // Generate SEO metadata
  const seo = await scripting.generateSEO(
    videoRecord.title,
    scriptResult.script,
    channel.niche
  );

  db.updateVideo(videoRecord.id, {
    scriptRaw: scriptResult.script,
    scriptEdited: scriptResult.script, // Will be the same until human edits
    scriptWordCount: scriptResult.wordCount,
    hookText: scriptResult.hook,
    seoTitle: seo.title,
    seoDescription: seo.description,
    seoTags: JSON.stringify(seo.tags),
    pipelineStage: "scripting",
  });

  return {
    wordCount: scriptResult.wordCount,
    estimatedDuration: scriptResult.estimatedDurationSeconds,
    seoTitle: seo.title,
  };
}

/**
 * Stage: scripting → voiceover
 * Generates AI voiceover from the script.
 */
async function stageVoiceover(videoRecord, channel) {
  console.log(`[Stage:Voiceover] Generating voiceover for "${videoRecord.title}"`);

  const script = videoRecord.script_edited || videoRecord.script_raw;
  if (!script) throw new Error("No script available for voiceover");

  const result = await voiceover.generateVoiceover(script, videoRecord.id, {
    niche: channel.niche,
  });

  db.updateVideo(videoRecord.id, {
    voiceoverPath: result.path,
    voiceoverDurationSeconds: result.durationSeconds,
    pipelineStage: "voiceover",
  });

  return {
    duration: result.durationSeconds,
    characters: result.characterCount,
  };
}

/**
 * Stage: voiceover → visuals
 * Finds and downloads stock footage/images for the video.
 */
async function stageVisuals(videoRecord, channel) {
  console.log(`[Stage:Visuals] Fetching visuals for "${videoRecord.title}"`);

  const script = videoRecord.script_edited || videoRecord.script_raw;
  const keywords = videoRecord.tags ? JSON.parse(videoRecord.tags) : [];

  const result = await video.assembleVideo(videoRecord.id, {
    script,
    audioPath: videoRecord.voiceover_path,
    keywords,
    durationSeconds: videoRecord.voiceover_duration_seconds || 600,
  });

  db.updateVideo(videoRecord.id, {
    pipelineStage: "visuals",
  });

  return {
    imageCount: result.imageCount,
    status: result.status,
  };
}

/**
 * Stage: visuals → assembly
 * Assembles the final video with FFmpeg.
 */
async function stageAssembly(videoRecord, channel) {
  console.log(`[Stage:Assembly] Assembling video for "${videoRecord.title}"`);

  const path = require("path");
  const { execSync } = require("child_process");

  // Check if FFmpeg is available
  try {
    execSync("ffmpeg -version", { stdio: "pipe" });
  } catch {
    console.warn("[Stage:Assembly] FFmpeg not installed — marking as ready for manual assembly");
    db.updateVideo(videoRecord.id, {
      pipelineStage: "assembly",
      pipelineError: "FFmpeg not installed. Install FFmpeg to enable auto-assembly.",
    });
    return { status: "manual_required", reason: "ffmpeg_not_found" };
  }

  // Re-run assembly to get the FFmpeg command
  const script = videoRecord.script_edited || videoRecord.script_raw;
  const keywords = videoRecord.tags ? JSON.parse(videoRecord.tags) : [];

  const result = await video.assembleVideo(videoRecord.id, {
    script,
    audioPath: videoRecord.voiceover_path,
    keywords,
    durationSeconds: videoRecord.voiceover_duration_seconds || 600,
  });

  if (result.status === "ready" && result.ffmpegCommand) {
    try {
      console.log("[Stage:Assembly] Running FFmpeg...");
      execSync(result.ffmpegCommand, { stdio: "pipe", timeout: 600000 });

      db.updateVideo(videoRecord.id, {
        videoPath: result.outputPath,
        videoDurationSeconds: videoRecord.voiceover_duration_seconds,
        pipelineStage: "assembly",
      });

      return { status: "assembled", outputPath: result.outputPath };
    } catch (err) {
      throw new Error(`FFmpeg failed: ${err.message}`);
    }
  }

  db.updateVideo(videoRecord.id, { pipelineStage: "assembly" });
  return { status: result.status };
}

/**
 * Stage: assembly → thumbnail
 * Generates a click-worthy thumbnail.
 */
async function stageThumbnail(videoRecord, channel) {
  console.log(`[Stage:Thumbnail] Creating thumbnail for "${videoRecord.title}"`);

  const result = await thumbnail.generateThumbnail(videoRecord.id, {
    title: videoRecord.seo_title || videoRecord.title,
    niche: channel.niche,
  });

  db.updateVideo(videoRecord.id, {
    thumbnailPath: result.path,
    pipelineStage: "thumbnail",
  });

  return { thumbnailText: result.thumbnailText, preset: result.preset };
}

/**
 * Stage: thumbnail → review
 * If AUTO_PUBLISH is true, skip review. Otherwise, hold for human review.
 */
async function stageReview(videoRecord, channel) {
  const autoPublish = process.env.AUTO_PUBLISH === "true";

  if (autoPublish) {
    console.log(`[Stage:Review] AUTO_PUBLISH enabled — skipping review`);
    db.updateVideo(videoRecord.id, { pipelineStage: "review" });
    return { status: "auto_approved" };
  }

  console.log(`[Stage:Review] Video held for human review: "${videoRecord.title}"`);
  // Stay at "review" stage until manually approved via UI
  return { status: "awaiting_review" };
}

/**
 * Stage: review → scheduled
 * Schedules the video for optimal publish time.
 */
async function stageSchedule(videoRecord, channel) {
  console.log(`[Stage:Schedule] Scheduling "${videoRecord.title}"`);

  const publishAt = youtube.getNextOptimalPublishTime(
    channel.preferred_days,
    channel.preferred_time,
    channel.timezone
  );

  db.updateVideo(videoRecord.id, {
    scheduledPublishAt: publishAt,
    pipelineStage: "scheduled",
  });

  db.addToSchedule(videoRecord.id, channel.id, publishAt);

  return { scheduledFor: publishAt };
}

/**
 * Stage: scheduled → published
 * Uploads to YouTube and sets schedule.
 */
async function stagePublish(videoRecord, channel) {
  console.log(`[Stage:Publish] Publishing "${videoRecord.title}" to YouTube`);

  if (!videoRecord.video_path) {
    throw new Error("No video file available for publishing");
  }

  const result = await youtube.uploadVideo({
    videoPath: videoRecord.video_path,
    title: videoRecord.seo_title || videoRecord.title,
    description: videoRecord.seo_description || videoRecord.description || "",
    tags: videoRecord.seo_tags ? JSON.parse(videoRecord.seo_tags) : [],
    thumbnailPath: videoRecord.thumbnail_path,
    publishAt: videoRecord.scheduled_publish_at,
  });

  db.updateVideo(videoRecord.id, {
    youtubeVideoId: result.videoId,
    youtubeUrl: result.url,
    publishedAt: new Date().toISOString(),
    pipelineStage: "published",
  });

  return { youtubeId: result.videoId, url: result.url };
}

/**
 * Advance all videos that are ready for the next stage.
 * This is the main autonomous loop.
 */
async function advanceAllPipelines(channel) {
  const stagePriority = [
    "idea",
    "scripting",
    "voiceover",
    "visuals",
    "assembly",
    "thumbnail",
    "review",
    "scheduled",
  ];

  let processed = 0;

  for (const stage of stagePriority) {
    const videos = db.getVideosByStage(stage);

    for (const vid of videos) {
      // Skip if auto-publish is off and video is in review
      if (stage === "review" && process.env.AUTO_PUBLISH !== "true") continue;

      // Skip if scheduled but not due yet
      if (stage === "scheduled") {
        const scheduleItems = db.getDueScheduleItems();
        if (!scheduleItems.find((s) => s.video_id === vid.id)) continue;
      }

      try {
        await processStage(vid, channel);
        processed++;
      } catch (err) {
        console.error(`[Pipeline] Error advancing ${vid.title}: ${err.message}`);
      }
    }
  }

  return processed;
}

/**
 * Create new video entries from approved content ideas.
 * This bridges discovery → production.
 */
async function createVideosFromIdeas(channel, count = 3) {
  const ideas = db.getContentIdeas(channel.id, "approved", count);

  const created = [];
  for (const idea of ideas) {
    const vid = db.createVideo({
      channelId: channel.id,
      contentIdeaId: idea.id,
      title: idea.title,
      description: idea.raw_content,
      tags: idea.topic_keywords ? JSON.parse(idea.topic_keywords) : [],
      pipelineStage: "idea",
    });
    db.updateContentIdeaStatus(idea.id, "used");
    created.push(vid);
    console.log(`[Pipeline] Created video from idea: "${idea.title}"`);
  }

  return created;
}

/**
 * Auto-approve top content ideas (for fully autonomous mode).
 */
function autoApproveTopIdeas(channelId, count = 5) {
  const ideas = db.getContentIdeas(channelId, "new", count);
  let approved = 0;

  for (const idea of ideas) {
    if (idea.estimated_interest_score >= 60) {
      db.updateContentIdeaStatus(idea.id, "approved");
      approved++;
    }
  }

  console.log(`[Pipeline] Auto-approved ${approved} content ideas`);
  return approved;
}

module.exports = {
  runDiscoveryPipeline,
  processStage,
  advanceAllPipelines,
  createVideosFromIdeas,
  autoApproveTopIdeas,
};
