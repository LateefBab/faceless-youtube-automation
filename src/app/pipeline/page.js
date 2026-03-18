"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/ui/Sidebar";
import VideoCard from "../../components/ui/VideoCard";

const STAGES = [
  "idea", "scripting", "voiceover", "visuals",
  "assembly", "thumbnail", "review", "scheduled", "published",
];

export default function PipelinePage() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState("all");
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    loadVideos();
  }, [selectedStage]);

  async function loadVideos() {
    try {
      const params = selectedStage !== "all" ? `?stage=${selectedStage}` : "";
      const res = await fetch(`/api/videos${params}`);
      const data = await res.json();
      setVideos(data.videos || []);
    } catch (err) {
      console.error("Failed to load videos:", err);
    } finally {
      setLoading(false);
    }
  }

  async function advancePipeline() {
    setAdvancing(true);
    try {
      await fetch("/api/pipeline", {
        method: "POST",
        body: JSON.stringify({ action: "advance" }),
      });
      await loadVideos();
    } finally {
      setAdvancing(false);
    }
  }

  async function handleAction(action, videoId) {
    if (action === "approve") {
      await fetch(`/api/videos/${videoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pipelineStage: "review" }),
      });
      // Advance this video to scheduling
      await fetch("/api/pipeline", {
        method: "POST",
        body: JSON.stringify({ action: "advance" }),
      });
      await loadVideos();
    }
  }

  // Count videos per stage
  const stageCounts = STAGES.reduce((acc, stage) => {
    acc[stage] = videos.filter((v) => v.pipeline_stage === stage).length;
    return acc;
  }, {});

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Video Pipeline</h1>
            <p className="text-[var(--text-secondary)] text-sm mt-1">
              Track every video from idea to published
            </p>
          </div>
          <button
            onClick={advancePipeline}
            disabled={advancing}
            className="btn-primary"
          >
            {advancing ? "Advancing..." : "Advance All"}
          </button>
        </div>

        {/* Stage Filters */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          <button
            onClick={() => setSelectedStage("all")}
            className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap ${
              selectedStage === "all"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white"
            }`}
          >
            All ({videos.length})
          </button>
          {STAGES.map((stage) => (
            <button
              key={stage}
              onClick={() => setSelectedStage(stage)}
              className={`px-3 py-1.5 rounded-lg text-sm capitalize whitespace-nowrap ${
                selectedStage === stage
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white"
              }`}
            >
              {stage} ({stageCounts[stage] || 0})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full" />
          </div>
        ) : videos.length === 0 ? (
          <div className="card text-center py-16 text-[var(--text-secondary)]">
            <p className="text-lg mb-2">No videos in pipeline</p>
            <p className="text-sm">Go to Content Ideas and approve some topics to start</p>
          </div>
        ) : (
          <div className="space-y-3">
            {videos
              .filter(
                (v) =>
                  selectedStage === "all" ||
                  v.pipeline_stage === selectedStage
              )
              .map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onAction={handleAction}
                />
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
