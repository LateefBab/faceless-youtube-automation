"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/ui/Sidebar";
import StatsCard from "../../components/ui/StatsCard";
import VideoCard from "../../components/ui/VideoCard";
import { StageBadge } from "../../components/ui/PipelineStage";

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentVideos, setRecentVideos] = useState([]);
  const [pipelineRuns, setPipelineRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    try {
      const res = await fetch("/api/pipeline/stats");
      const data = await res.json();
      setStats(data.stats);
      setRecentVideos(data.recentVideos || []);
      setPipelineRuns(data.recentRuns || []);
    } catch (err) {
      console.error("Failed to load dashboard:", err);
    } finally {
      setLoading(false);
    }
  }

  async function runDiscovery() {
    setRunning(true);
    try {
      await fetch("/api/pipeline", { method: "POST", body: JSON.stringify({ action: "discover" }) });
      await loadDashboard();
    } catch (err) {
      console.error("Discovery failed:", err);
    } finally {
      setRunning(false);
    }
  }

  async function runPipeline() {
    setRunning(true);
    try {
      await fetch("/api/pipeline", { method: "POST", body: JSON.stringify({ action: "advance" }) });
      await loadDashboard();
    } catch (err) {
      console.error("Pipeline failed:", err);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-[var(--text-secondary)] text-sm mt-1">
              Your faceless YouTube automation at a glance
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={runDiscovery}
              disabled={running}
              className="btn-secondary flex items-center gap-2"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              {running ? "Running..." : "Discover Content"}
            </button>
            <button
              onClick={runPipeline}
              disabled={running}
              className="btn-primary flex items-center gap-2"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              {running ? "Running..." : "Run Pipeline"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
              <StatsCard
                label="Total Videos"
                value={stats?.totalVideos || 0}
                color="blue"
              />
              <StatsCard
                label="Published"
                value={stats?.publishedVideos || 0}
                color="green"
              />
              <StatsCard
                label="In Pipeline"
                value={stats?.inPipeline || 0}
                color="purple"
              />
              <StatsCard
                label="Content Ideas"
                value={stats?.pendingIdeas || 0}
                color="orange"
              />
              <StatsCard
                label="Scheduled"
                value={stats?.scheduledCount || 0}
                color="cyan"
              />
              <StatsCard
                label="Total Views"
                value={formatNumber(stats?.totalViews || 0)}
                color="green"
              />
            </div>

            {/* Pipeline Stage Breakdown */}
            {stats?.stageBreakdown?.length > 0 && (
              <div className="card mb-8">
                <h2 className="text-lg font-semibold mb-4">Pipeline Overview</h2>
                <div className="flex flex-wrap gap-4">
                  {stats.stageBreakdown.map((item) => (
                    <div
                      key={item.pipeline_stage}
                      className="flex items-center gap-2"
                    >
                      <StageBadge stage={item.pipeline_stage} />
                      <span className="text-lg font-bold">{item.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
              {/* Recent Videos */}
              <div>
                <h2 className="text-lg font-semibold mb-4">Recent Videos</h2>
                <div className="space-y-3">
                  {recentVideos.length > 0 ? (
                    recentVideos.map((video) => (
                      <VideoCard key={video.id} video={video} />
                    ))
                  ) : (
                    <div className="card text-center py-12 text-[var(--text-secondary)]">
                      <p className="text-lg mb-2">No videos yet</p>
                      <p className="text-sm">
                        Click &quot;Discover Content&quot; to start finding viral topics
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Pipeline Activity */}
              <div>
                <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
                <div className="card">
                  {pipelineRuns.length > 0 ? (
                    <div className="space-y-3">
                      {pipelineRuns.map((run) => (
                        <div
                          key={run.id}
                          className="flex items-center gap-3 py-2 border-b border-[var(--border)] last:border-0"
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${
                              run.status === "completed"
                                ? "bg-green-500"
                                : run.status === "failed"
                                  ? "bg-red-500"
                                  : "bg-yellow-500 animate-pulse"
                            }`}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">
                              {run.video_title}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {run.stage} &middot;{" "}
                              {run.duration_seconds
                                ? `${run.duration_seconds.toFixed(1)}s`
                                : "running"}
                            </p>
                          </div>
                          <StageBadge stage={run.stage} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center py-8 text-[var(--text-secondary)]">
                      No pipeline activity yet
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}
