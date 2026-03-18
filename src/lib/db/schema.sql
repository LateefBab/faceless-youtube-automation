-- ============================================
-- FACELESS YOUTUBE AUTOMATION - Database Schema
-- ============================================

-- Channels we manage
CREATE TABLE IF NOT EXISTS channels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  youtube_channel_id TEXT,
  niche TEXT NOT NULL,
  description TEXT,
  target_audience TEXT,
  tone TEXT DEFAULT 'conversational',
  upload_frequency TEXT DEFAULT '3_per_week',
  preferred_days TEXT DEFAULT 'tuesday,wednesday,thursday',
  preferred_time TEXT DEFAULT '16:00',
  timezone TEXT DEFAULT 'America/New_York',
  status TEXT DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Discovered content ideas (from Reddit, trends, etc.)
CREATE TABLE IF NOT EXISTS content_ideas (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL,
  source TEXT NOT NULL, -- 'reddit', 'google_trends', 'manual', 'ai_generated'
  source_url TEXT,
  title TEXT NOT NULL,
  raw_content TEXT,
  topic_keywords TEXT, -- JSON array
  estimated_interest_score REAL DEFAULT 0, -- 0-100
  competition_score REAL DEFAULT 0, -- 0-100 (lower = less competition)
  niche_relevance REAL DEFAULT 0, -- 0-100
  status TEXT DEFAULT 'new', -- 'new', 'approved', 'rejected', 'used'
  discovered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (channel_id) REFERENCES channels(id)
);

-- Video production pipeline
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL,
  content_idea_id TEXT,

  -- Metadata
  title TEXT NOT NULL,
  description TEXT,
  tags TEXT, -- JSON array
  category TEXT,
  video_type TEXT DEFAULT 'long_form', -- 'long_form', 'short'

  -- Script
  script_prompt TEXT,
  script_raw TEXT,
  script_edited TEXT,
  script_word_count INTEGER DEFAULT 0,
  hook_text TEXT,

  -- Production assets
  voiceover_path TEXT,
  voiceover_duration_seconds REAL,
  thumbnail_path TEXT,
  video_path TEXT,
  video_duration_seconds REAL,

  -- SEO
  seo_title TEXT,
  seo_description TEXT,
  seo_tags TEXT, -- JSON array

  -- YouTube
  youtube_video_id TEXT,
  youtube_url TEXT,
  scheduled_publish_at DATETIME,
  published_at DATETIME,

  -- Pipeline status
  pipeline_stage TEXT DEFAULT 'idea',
  -- 'idea' -> 'scripting' -> 'voiceover' -> 'visuals' -> 'assembly' -> 'thumbnail' -> 'review' -> 'scheduled' -> 'published'
  pipeline_error TEXT,

  -- Analytics (updated periodically)
  views INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  watch_time_hours REAL DEFAULT 0,
  avg_view_duration_seconds REAL DEFAULT 0,
  ctr REAL DEFAULT 0, -- click-through rate percentage

  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (channel_id) REFERENCES channels(id),
  FOREIGN KEY (content_idea_id) REFERENCES content_ideas(id)
);

-- Pipeline execution log
CREATE TABLE IF NOT EXISTS pipeline_runs (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  status TEXT DEFAULT 'running', -- 'running', 'completed', 'failed'
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  duration_seconds REAL,
  error_message TEXT,
  metadata TEXT, -- JSON blob for stage-specific data
  FOREIGN KEY (video_id) REFERENCES videos(id)
);

-- Schedule queue
CREATE TABLE IF NOT EXISTS schedule_queue (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL UNIQUE,
  channel_id TEXT NOT NULL,
  scheduled_at DATETIME NOT NULL,
  status TEXT DEFAULT 'queued', -- 'queued', 'uploading', 'published', 'failed'
  retry_count INTEGER DEFAULT 0,
  last_error TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (video_id) REFERENCES videos(id),
  FOREIGN KEY (channel_id) REFERENCES channels(id)
);

-- Analytics snapshots (daily)
CREATE TABLE IF NOT EXISTS analytics_snapshots (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL,
  date DATE NOT NULL,
  total_views INTEGER DEFAULT 0,
  total_subscribers INTEGER DEFAULT 0,
  total_watch_hours REAL DEFAULT 0,
  estimated_revenue REAL DEFAULT 0,
  top_video_id TEXT,
  avg_ctr REAL DEFAULT 0,
  avg_retention REAL DEFAULT 0,
  new_subscribers INTEGER DEFAULT 0,
  videos_published INTEGER DEFAULT 0,
  FOREIGN KEY (channel_id) REFERENCES channels(id)
);

-- App settings
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_content_ideas_channel ON content_ideas(channel_id);
CREATE INDEX IF NOT EXISTS idx_content_ideas_status ON content_ideas(status);
CREATE INDEX IF NOT EXISTS idx_videos_channel ON videos(channel_id);
CREATE INDEX IF NOT EXISTS idx_videos_stage ON videos(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_videos_scheduled ON videos(scheduled_publish_at);
CREATE INDEX IF NOT EXISTS idx_pipeline_runs_video ON pipeline_runs(video_id);
CREATE INDEX IF NOT EXISTS idx_schedule_queue_scheduled ON schedule_queue(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_analytics_channel_date ON analytics_snapshots(channel_id, date);
