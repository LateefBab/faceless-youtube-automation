# Faceless YouTube Automation Platform

AI-powered automation platform that runs a complete faceless YouTube channel with minimal human input. Built on proven strategies from top YouTube creators who generate $5K-$50K+/month.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    DASHBOARD (Next.js UI)                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────────┐  │
│  │ Content  │ │ Pipeline │ │ Schedule │ │   Analytics   │  │
│  │  Ideas   │ │  Tracker │ │ Calendar │ │   Dashboard   │  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └───────┬───────┘  │
├───────┼─────────────┼───────────┼────────────────┼──────────┤
│                    API LAYER (Next.js Routes)               │
├───────┼─────────────┼───────────┼────────────────┼──────────┤
│       ▼             ▼           ▼                ▼          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              PIPELINE ORCHESTRATOR                    │   │
│  │                                                      │   │
│  │  idea → script → voice → visuals → assembly →        │   │
│  │  thumbnail → review → schedule → publish             │   │
│  └──────────────────────────────────────────────────────┘   │
│       │           │          │          │          │         │
│  ┌────┴───┐ ┌─────┴──┐ ┌────┴───┐ ┌────┴──┐ ┌────┴──┐     │
│  │Reddit  │ │OpenAI  │ │Eleven  │ │Pexels │ │YouTube│     │
│  │Trends  │ │GPT-4   │ │Labs    │ │Sharp  │ │API v3 │     │
│  └────────┘ └────────┘ └────────┘ └───────┘ └───────┘     │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              AUTONOMOUS SCHEDULER (node-cron)         │   │
│  │  • Content discovery every 6 hours                    │   │
│  │  • Pipeline advancement every 2 hours                 │   │
│  │  • Publish check every 30 minutes                     │   │
│  │  • Analytics snapshot daily at 1 AM                   │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              SQLite DATABASE                           │   │
│  │  channels | content_ideas | videos | pipeline_runs    │   │
│  │  schedule_queue | analytics_snapshots | app_settings   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## Pipeline Stages

Each video flows through 9 automated stages:

| Stage | What Happens | AI Tool |
|-------|-------------|---------|
| **1. Idea** | Content idea from Reddit/Trends discovery | Reddit API, YouTube Suggest |
| **2. Scripting** | Full script + SEO metadata generated | OpenAI GPT-4o |
| **3. Voiceover** | Natural AI voiceover from script | ElevenLabs |
| **4. Visuals** | Stock footage/images fetched for each scene | Pexels API |
| **5. Assembly** | Video assembled from audio + visuals | FFmpeg |
| **6. Thumbnail** | Click-worthy thumbnail with text overlay | Sharp + DALL-E |
| **7. Review** | Human review gate (or auto-approve) | Manual / Auto |
| **8. Scheduled** | Queued for optimal publish time | Algorithm |
| **9. Published** | Uploaded to YouTube with SEO | YouTube Data API |

## Quick Start

```bash
# 1. Install dependencies
cd faceless-app
npm install

# 2. Configure API keys
cp .env.example .env.local
# Edit .env.local with your API keys

# 3. Initialize database
npm run db:init

# 4. Start the dashboard
npm run dev
# Open http://localhost:3000

# 5. Start the autonomous scheduler (separate terminal)
npm run scheduler:start
```

## API Keys Required

| Service | Purpose | Cost | Get Key |
|---------|---------|------|---------|
| **OpenAI** | Script generation | ~$20/mo | platform.openai.com |
| **ElevenLabs** | AI voiceover | ~$5-22/mo | elevenlabs.io |
| **YouTube Data API** | Upload & analytics | Free | console.cloud.google.com |
| **Pexels** | Stock footage | Free | pexels.com/api |
| **Reddit** | Content discovery | Free (optional) | reddit.com/prefs/apps |

**Minimum budget: ~$25/month** (OpenAI + ElevenLabs starter)

## Commands

```bash
npm run dev              # Start dashboard UI
npm run scheduler:start  # Start autonomous scheduler
npm run pipeline:run     # Run one pipeline cycle manually
npm run db:init          # Initialize/reset database
npm run build            # Build for production
```

## Autonomous Mode

Set `AUTO_PUBLISH=true` in `.env.local` to enable fully autonomous operation:
- Auto-discovers trending content from Reddit and YouTube
- Auto-approves high-scoring ideas (score >= 60)
- Auto-generates scripts, voiceovers, visuals, thumbnails
- Auto-schedules at optimal times (Wed 4PM EST peak)
- Auto-publishes to YouTube

## Content Discovery Sources

The engine auto-discovers viral content from:
- **Reddit** — Scans 50+ subreddits matched to your niche
- **YouTube Suggest** — Mines YouTube's autocomplete for trending topics
- **Scoring Algorithm** — Ranks ideas by engagement, recency, and niche relevance

## Optimal Posting Schedule (Built-in)

Based on research across 2M+ videos:
- **Best day:** Wednesday at 4:00 PM EST
- **Strong days:** Tuesday, Thursday 3-5 PM EST
- **Upload 2-3 hours before** peak for algorithm processing

## Project Structure

```
faceless-app/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── dashboard/          # Main dashboard page
│   │   ├── content/            # Content ideas management
│   │   ├── pipeline/           # Video pipeline tracker
│   │   ├── schedule/           # Publishing calendar
│   │   ├── analytics/          # Performance analytics
│   │   ├── settings/           # Channel & API configuration
│   │   └── api/                # REST API routes
│   ├── components/             # React UI components
│   │   └── ui/                 # Reusable UI components
│   ├── engine/                 # Core automation engine
│   │   ├── discovery/          # Content discovery (Reddit + Trends)
│   │   ├── scripting/          # AI script generation (GPT-4)
│   │   ├── voiceover/          # AI voiceover (ElevenLabs)
│   │   ├── video/              # Video assembly (FFmpeg + Pexels)
│   │   ├── thumbnail/          # Thumbnail generation (Sharp + DALL-E)
│   │   ├── youtube/            # YouTube upload & management
│   │   └── pipeline/           # Pipeline orchestrator
│   └── lib/
│       └── db/                 # SQLite database layer
├── data/                       # Local data (DB, generated files)
├── .env.example                # Configuration template
└── package.json
```
