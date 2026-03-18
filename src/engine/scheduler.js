#!/usr/bin/env node
/**
 * Autonomous Scheduler
 * Runs on a cron schedule to keep the entire pipeline flowing
 * with zero human intervention.
 *
 * Schedule:
 *   - Every 6 hours:  Content discovery (find new stories/topics)
 *   - Every 2 hours:  Pipeline advancement (move videos through stages)
 *   - Every 30 min:   Publish check (upload scheduled videos)
 *   - Daily at 1 AM:  Analytics snapshot
 *
 * Run: npm run scheduler:start
 */

const cron = require("node-cron");
const db = require("../lib/db");
const orchestrator = require("./pipeline/orchestrator");
const youtube = require("./youtube");

let isRunning = false;

function log(message) {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${message}`);
}

// ============================================
// Job: Content Discovery (every 6 hours)
// ============================================
async function jobDiscovery() {
  if (isRunning) return log("[Discovery] Skipped — another job is running");
  isRunning = true;

  try {
    log("[Discovery] Starting content discovery...");
    const channels = db.getAllChannels();

    for (const channel of channels) {
      if (channel.status !== "active") continue;

      // 1. Discover new content
      await orchestrator.runDiscoveryPipeline(channel);

      // 2. Auto-approve top ideas (if auto-publish is on)
      if (process.env.AUTO_PUBLISH === "true") {
        orchestrator.autoApproveTopIdeas(
          channel.id,
          parseInt(process.env.DAILY_VIDEO_TARGET) || 1
        );
      }

      // 3. Create videos from approved ideas
      const target = parseInt(process.env.DAILY_VIDEO_TARGET) || 1;
      await orchestrator.createVideosFromIdeas(channel, target);
    }

    log("[Discovery] Complete");
  } catch (err) {
    log(`[Discovery] ERROR: ${err.message}`);
  } finally {
    isRunning = false;
  }
}

// ============================================
// Job: Pipeline Advancement (every 2 hours)
// ============================================
async function jobPipelineAdvance() {
  if (isRunning) return log("[Pipeline] Skipped — another job is running");
  isRunning = true;

  try {
    log("[Pipeline] Advancing all video pipelines...");
    const channels = db.getAllChannels();

    for (const channel of channels) {
      if (channel.status !== "active") continue;
      const processed = await orchestrator.advanceAllPipelines(channel);
      log(`[Pipeline] Advanced ${processed} stages for "${channel.name}"`);
    }

    log("[Pipeline] Complete");
  } catch (err) {
    log(`[Pipeline] ERROR: ${err.message}`);
  } finally {
    isRunning = false;
  }
}

// ============================================
// Job: Publish Check (every 30 minutes)
// ============================================
async function jobPublishCheck() {
  try {
    const dueItems = db.getDueScheduleItems();
    if (dueItems.length === 0) return;

    log(`[Publish] ${dueItems.length} videos due for publishing`);

    for (const item of dueItems) {
      try {
        db.updateScheduleStatus(item.id, "uploading");

        if (!item.video_path) {
          log(`[Publish] Skipping "${item.title}" — no video file`);
          db.updateScheduleStatus(item.id, "failed", "No video file");
          continue;
        }

        const result = await youtube.uploadVideo({
          videoPath: item.video_path,
          title: item.seo_title || item.title,
          description: item.seo_description || "",
          tags: item.seo_tags ? JSON.parse(item.seo_tags) : [],
          thumbnailPath: item.thumbnail_path,
          privacyStatus: "public",
        });

        db.updateScheduleStatus(item.id, "published");
        db.updateVideo(item.video_id, {
          youtubeVideoId: result.videoId,
          youtubeUrl: result.url,
          publishedAt: new Date().toISOString(),
          pipelineStage: "published",
        });

        log(`[Publish] Published: "${item.title}" → ${result.url}`);
      } catch (err) {
        log(`[Publish] FAILED "${item.title}": ${err.message}`);
        db.updateScheduleStatus(item.id, "failed", err.message);
      }
    }
  } catch (err) {
    log(`[Publish] ERROR: ${err.message}`);
  }
}

// ============================================
// Job: Analytics Snapshot (daily at 1 AM)
// ============================================
async function jobAnalytics() {
  try {
    log("[Analytics] Taking daily snapshot...");
    const channels = db.getAllChannels();

    for (const channel of channels) {
      if (!channel.youtube_channel_id) continue;

      try {
        const analytics = await youtube.getChannelAnalytics(
          channel.youtube_channel_id
        );

        if (analytics) {
          const publishedToday = db
            .getVideos(channel.id, { stage: "published" })
            .filter((v) => {
              const d = new Date(v.published_at);
              const today = new Date();
              return d.toDateString() === today.toDateString();
            }).length;

          db.saveAnalyticsSnapshot({
            channelId: channel.id,
            date: new Date().toISOString().split("T")[0],
            totalViews: analytics.totalViews,
            totalSubscribers: analytics.subscribers,
            videosPublished: publishedToday,
          });
        }
      } catch (err) {
        log(`[Analytics] Error for "${channel.name}": ${err.message}`);
      }
    }

    log("[Analytics] Snapshot complete");
  } catch (err) {
    log(`[Analytics] ERROR: ${err.message}`);
  }
}

// ============================================
// Start the scheduler
// ============================================
function start() {
  log("=".repeat(60));
  log("FACELESS YOUTUBE AUTOMATION - Scheduler Started");
  log("=".repeat(60));

  // Content discovery — every 6 hours
  cron.schedule("0 */6 * * *", jobDiscovery);
  log("Scheduled: Content Discovery (every 6 hours)");

  // Pipeline advancement — every 2 hours
  cron.schedule("0 */2 * * *", jobPipelineAdvance);
  log("Scheduled: Pipeline Advancement (every 2 hours)");

  // Publish check — every 30 minutes
  cron.schedule("*/30 * * * *", jobPublishCheck);
  log("Scheduled: Publish Check (every 30 minutes)");

  // Analytics snapshot — daily at 1 AM
  cron.schedule("0 1 * * *", jobAnalytics);
  log("Scheduled: Analytics Snapshot (daily at 1 AM)");

  log("");
  log("Press Ctrl+C to stop");

  // Run initial discovery on startup
  setTimeout(() => {
    log("Running initial discovery cycle...");
    jobDiscovery();
  }, 2000);
}

// Run if called directly
if (require.main === module) {
  start();
}

module.exports = { start, jobDiscovery, jobPipelineAdvance, jobPublishCheck, jobAnalytics };
