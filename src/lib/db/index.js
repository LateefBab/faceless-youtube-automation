const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const DB_PATH =
  process.env.DATABASE_PATH || path.join(process.cwd(), "data", "faceless.db");

let _db = null;

function getDb() {
  if (_db) return _db;

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");

  // Initialize schema if needed
  const schemaPath = path.join(__dirname, "schema.sql");
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, "utf-8");
    _db.exec(schema);
  }

  return _db;
}

function generateId() {
  return require("uuid").v4();
}

// ---- Channel Operations ----

function createChannel(data) {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO channels (id, name, youtube_channel_id, niche, description, target_audience, tone)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    data.name,
    data.youtubeChannelId || null,
    data.niche,
    data.description || "",
    data.targetAudience || "",
    data.tone || "conversational"
  );
  return getChannel(id);
}

function getChannel(id) {
  return getDb().prepare("SELECT * FROM channels WHERE id = ?").get(id);
}

function getAllChannels() {
  return getDb()
    .prepare("SELECT * FROM channels ORDER BY created_at DESC")
    .all();
}

function updateChannel(id, data) {
  const db = getDb();
  const sets = [];
  const values = [];
  for (const [key, value] of Object.entries(data)) {
    const col = key.replace(/([A-Z])/g, "_$1").toLowerCase();
    sets.push(`${col} = ?`);
    values.push(value);
  }
  sets.push("updated_at = CURRENT_TIMESTAMP");
  values.push(id);
  db.prepare(`UPDATE channels SET ${sets.join(", ")} WHERE id = ?`).run(
    ...values
  );
  return getChannel(id);
}

// ---- Content Ideas ----

function createContentIdea(data) {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO content_ideas (id, channel_id, source, source_url, title, raw_content, topic_keywords, estimated_interest_score, competition_score, niche_relevance)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    data.channelId,
    data.source,
    data.sourceUrl || null,
    data.title,
    data.rawContent || "",
    JSON.stringify(data.topicKeywords || []),
    data.interestScore || 0,
    data.competitionScore || 0,
    data.nicheRelevance || 0
  );
  return getContentIdea(id);
}

function getContentIdea(id) {
  return getDb().prepare("SELECT * FROM content_ideas WHERE id = ?").get(id);
}

function getContentIdeas(channelId, status = null, limit = 50) {
  const db = getDb();
  if (status) {
    return db
      .prepare(
        "SELECT * FROM content_ideas WHERE channel_id = ? AND status = ? ORDER BY estimated_interest_score DESC LIMIT ?"
      )
      .all(channelId, status, limit);
  }
  return db
    .prepare(
      "SELECT * FROM content_ideas WHERE channel_id = ? ORDER BY discovered_at DESC LIMIT ?"
    )
    .all(channelId, limit);
}

function updateContentIdeaStatus(id, status) {
  getDb()
    .prepare("UPDATE content_ideas SET status = ? WHERE id = ?")
    .run(status, id);
}

// ---- Videos ----

function createVideo(data) {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO videos (id, channel_id, content_idea_id, title, description, tags, video_type, pipeline_stage)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    data.channelId,
    data.contentIdeaId || null,
    data.title,
    data.description || "",
    JSON.stringify(data.tags || []),
    data.videoType || "long_form",
    data.pipelineStage || "idea"
  );
  return getVideo(id);
}

function getVideo(id) {
  return getDb().prepare("SELECT * FROM videos WHERE id = ?").get(id);
}

function getVideos(channelId, filters = {}) {
  const db = getDb();
  let query = "SELECT * FROM videos WHERE channel_id = ?";
  const params = [channelId];

  if (filters.stage) {
    query += " AND pipeline_stage = ?";
    params.push(filters.stage);
  }
  if (filters.type) {
    query += " AND video_type = ?";
    params.push(filters.type);
  }

  query += " ORDER BY created_at DESC";

  if (filters.limit) {
    query += " LIMIT ?";
    params.push(filters.limit);
  }

  return db.prepare(query).all(...params);
}

function updateVideo(id, data) {
  const db = getDb();
  const sets = [];
  const values = [];
  for (const [key, value] of Object.entries(data)) {
    const col = key.replace(/([A-Z])/g, "_$1").toLowerCase();
    sets.push(`${col} = ?`);
    values.push(typeof value === "object" ? JSON.stringify(value) : value);
  }
  sets.push("updated_at = CURRENT_TIMESTAMP");
  values.push(id);
  db.prepare(`UPDATE videos SET ${sets.join(", ")} WHERE id = ?`).run(
    ...values
  );
  return getVideo(id);
}

function getVideosByStage(stage) {
  return getDb()
    .prepare(
      "SELECT * FROM videos WHERE pipeline_stage = ? ORDER BY created_at ASC"
    )
    .all(stage);
}

// ---- Pipeline Runs ----

function createPipelineRun(videoId, stage) {
  const db = getDb();
  const id = generateId();
  db.prepare(
    "INSERT INTO pipeline_runs (id, video_id, stage) VALUES (?, ?, ?)"
  ).run(id, videoId, stage);
  return id;
}

function completePipelineRun(id, status, metadata = null, error = null) {
  getDb()
    .prepare(
      `UPDATE pipeline_runs
     SET status = ?, completed_at = CURRENT_TIMESTAMP,
         duration_seconds = (julianday(CURRENT_TIMESTAMP) - julianday(started_at)) * 86400,
         metadata = ?, error_message = ?
     WHERE id = ?`
    )
    .run(status, metadata ? JSON.stringify(metadata) : null, error, id);
}

function getRecentPipelineRuns(limit = 20) {
  return getDb()
    .prepare(
      `SELECT pr.*, v.title as video_title
     FROM pipeline_runs pr
     JOIN videos v ON pr.video_id = v.id
     ORDER BY pr.started_at DESC LIMIT ?`
    )
    .all(limit);
}

// ---- Schedule ----

function addToSchedule(videoId, channelId, scheduledAt) {
  const db = getDb();
  const id = generateId();
  db.prepare(
    "INSERT INTO schedule_queue (id, video_id, channel_id, scheduled_at) VALUES (?, ?, ?, ?)"
  ).run(id, videoId, channelId, scheduledAt);
  return id;
}

function getUpcomingSchedule(channelId, limit = 20) {
  return getDb()
    .prepare(
      `SELECT sq.*, v.title, v.thumbnail_path, v.video_type
     FROM schedule_queue sq
     JOIN videos v ON sq.video_id = v.id
     WHERE sq.channel_id = ? AND sq.status = 'queued'
     ORDER BY sq.scheduled_at ASC LIMIT ?`
    )
    .all(channelId, limit);
}

function getDueScheduleItems() {
  return getDb()
    .prepare(
      `SELECT sq.*, v.title, v.video_path, v.seo_title, v.seo_description, v.seo_tags, v.thumbnail_path
     FROM schedule_queue sq
     JOIN videos v ON sq.video_id = v.id
     WHERE sq.status = 'queued' AND sq.scheduled_at <= datetime('now')
     ORDER BY sq.scheduled_at ASC`
    )
    .all();
}

function updateScheduleStatus(id, status, error = null) {
  getDb()
    .prepare(
      "UPDATE schedule_queue SET status = ?, last_error = ?, retry_count = retry_count + CASE WHEN ? = 'failed' THEN 1 ELSE 0 END WHERE id = ?"
    )
    .run(status, error, status, id);
}

// ---- Analytics ----

function saveAnalyticsSnapshot(data) {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT OR REPLACE INTO analytics_snapshots (id, channel_id, date, total_views, total_subscribers, total_watch_hours, estimated_revenue, avg_ctr, avg_retention, new_subscribers, videos_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    data.channelId,
    data.date,
    data.totalViews || 0,
    data.totalSubscribers || 0,
    data.totalWatchHours || 0,
    data.estimatedRevenue || 0,
    data.avgCtr || 0,
    data.avgRetention || 0,
    data.newSubscribers || 0,
    data.videosPublished || 0
  );
}

function getAnalytics(channelId, days = 30) {
  return getDb()
    .prepare(
      `SELECT * FROM analytics_snapshots
     WHERE channel_id = ? AND date >= date('now', ?)
     ORDER BY date ASC`
    )
    .all(channelId, `-${days} days`);
}

// ---- Dashboard Stats ----

function getDashboardStats(channelId) {
  const db = getDb();

  const totalVideos = db
    .prepare("SELECT COUNT(*) as count FROM videos WHERE channel_id = ?")
    .get(channelId);
  const publishedVideos = db
    .prepare(
      "SELECT COUNT(*) as count FROM videos WHERE channel_id = ? AND pipeline_stage = 'published'"
    )
    .get(channelId);
  const inPipeline = db
    .prepare(
      "SELECT COUNT(*) as count FROM videos WHERE channel_id = ? AND pipeline_stage NOT IN ('published', 'idea')"
    )
    .get(channelId);
  const pendingIdeas = db
    .prepare(
      "SELECT COUNT(*) as count FROM content_ideas WHERE channel_id = ? AND status = 'new'"
    )
    .get(channelId);
  const scheduledCount = db
    .prepare(
      "SELECT COUNT(*) as count FROM schedule_queue WHERE channel_id = ? AND status = 'queued'"
    )
    .get(channelId);
  const totalViews = db
    .prepare(
      "SELECT COALESCE(SUM(views), 0) as total FROM videos WHERE channel_id = ?"
    )
    .get(channelId);

  const stageBreakdown = db
    .prepare(
      "SELECT pipeline_stage, COUNT(*) as count FROM videos WHERE channel_id = ? GROUP BY pipeline_stage"
    )
    .all(channelId);

  return {
    totalVideos: totalVideos.count,
    publishedVideos: publishedVideos.count,
    inPipeline: inPipeline.count,
    pendingIdeas: pendingIdeas.count,
    scheduledCount: scheduledCount.count,
    totalViews: totalViews.total,
    stageBreakdown,
  };
}

module.exports = {
  getDb,
  generateId,
  createChannel,
  getChannel,
  getAllChannels,
  updateChannel,
  createContentIdea,
  getContentIdea,
  getContentIdeas,
  updateContentIdeaStatus,
  createVideo,
  getVideo,
  getVideos,
  updateVideo,
  getVideosByStage,
  createPipelineRun,
  completePipelineRun,
  getRecentPipelineRuns,
  addToSchedule,
  getUpcomingSchedule,
  getDueScheduleItems,
  updateScheduleStatus,
  saveAnalyticsSnapshot,
  getAnalytics,
  getDashboardStats,
};
