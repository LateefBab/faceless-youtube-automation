#!/usr/bin/env node
/**
 * Manual Pipeline Runner
 * Run a single pipeline cycle on-demand.
 * Usage: npm run pipeline:run
 */

const db = require("../lib/db");
const orchestrator = require("./pipeline/orchestrator");

async function main() {
  console.log("=".repeat(60));
  console.log("FACELESS YOUTUBE - Manual Pipeline Run");
  console.log("=".repeat(60));

  const channels = db.getAllChannels();

  if (channels.length === 0) {
    console.log("No channels found. Run 'npm run db:init' first.");
    process.exit(1);
  }

  for (const channel of channels) {
    console.log(`\nProcessing channel: "${channel.name}" (${channel.niche})`);

    // 1. Discover content
    console.log("\n--- Step 1: Content Discovery ---");
    const newIdeas = await orchestrator.runDiscoveryPipeline(channel);
    console.log(`Found ${newIdeas} new content ideas`);

    // 2. Auto-approve top ideas
    console.log("\n--- Step 2: Auto-Approve Ideas ---");
    const approved = orchestrator.autoApproveTopIdeas(channel.id, 3);
    console.log(`Approved ${approved} ideas`);

    // 3. Create videos from approved ideas
    console.log("\n--- Step 3: Create Videos ---");
    const created = await orchestrator.createVideosFromIdeas(channel, 1);
    console.log(`Created ${created.length} video(s)`);

    // 4. Advance all pipelines
    console.log("\n--- Step 4: Advance Pipelines ---");
    const processed = await orchestrator.advanceAllPipelines(channel);
    console.log(`Advanced ${processed} pipeline stage(s)`);
  }

  // Summary
  console.log("\n" + "=".repeat(60));
  console.log("PIPELINE SUMMARY");
  console.log("=".repeat(60));

  const runs = db.getRecentPipelineRuns(10);
  for (const run of runs) {
    const status = run.status === "completed" ? "OK" : "FAIL";
    console.log(
      `  [${status}] ${run.video_title} — ${run.stage} (${run.duration_seconds?.toFixed(1) || "?"}s)`
    );
  }

  console.log("\nDone.");
}

main().catch((err) => {
  console.error("Pipeline error:", err);
  process.exit(1);
});
