"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/ui/Sidebar";

export default function ContentPage() {
  const [ideas, setIdeas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [discovering, setDiscovering] = useState(false);

  useEffect(() => {
    loadIdeas();
  }, [filter]);

  async function loadIdeas() {
    try {
      const res = await fetch(`/api/content?status=${filter}`);
      const data = await res.json();
      setIdeas(data.ideas || []);
    } catch (err) {
      console.error("Failed to load ideas:", err);
    } finally {
      setLoading(false);
    }
  }

  async function runDiscovery() {
    setDiscovering(true);
    try {
      await fetch("/api/content/discover", { method: "POST" });
      await loadIdeas();
    } finally {
      setDiscovering(false);
    }
  }

  async function updateIdeaStatus(id, status) {
    await fetch(`/api/content/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadIdeas();
  }

  async function createVideoFromIdea(id) {
    await fetch("/api/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentIdeaId: id }),
    });
    await updateIdeaStatus(id, "used");
  }

  const sourceColors = {
    reddit: "bg-orange-500/20 text-orange-400",
    youtube_trends: "bg-red-500/20 text-red-400",
    ai_generated: "bg-purple-500/20 text-purple-400",
    manual: "bg-blue-500/20 text-blue-400",
  };

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Content Ideas</h1>
            <p className="text-[var(--text-secondary)] text-sm mt-1">
              Auto-discovered viral topics from Reddit &amp; YouTube trends
            </p>
          </div>
          <button
            onClick={runDiscovery}
            disabled={discovering}
            className="btn-primary"
          >
            {discovering ? "Discovering..." : "Discover New Content"}
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-6">
          {["all", "new", "approved", "rejected", "used"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm capitalize ${
                filter === f
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-white"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full" />
          </div>
        ) : ideas.length === 0 ? (
          <div className="card text-center py-16 text-[var(--text-secondary)]">
            <p className="text-lg mb-2">No content ideas yet</p>
            <p className="text-sm">Click &quot;Discover New Content&quot; to scan Reddit and YouTube trends</p>
          </div>
        ) : (
          <div className="space-y-3">
            {ideas.map((idea) => (
              <div key={idea.id} className="card-hover">
                <div className="flex items-start gap-4">
                  {/* Score */}
                  <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-[var(--bg-secondary)] flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-[var(--accent)]">
                      {Math.round(idea.estimated_interest_score)}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      score
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm">{idea.title}</h3>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span
                        className={`badge ${sourceColors[idea.source] || "badge-neutral"}`}
                      >
                        {idea.source.replace("_", " ")}
                      </span>
                      {idea.source_url && (
                        <a
                          href={idea.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)]"
                        >
                          Source
                        </a>
                      )}
                    </div>
                    {idea.raw_content && (
                      <p className="mt-2 text-xs text-[var(--text-secondary)] line-clamp-2">
                        {idea.raw_content.substring(0, 200)}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 flex-shrink-0">
                    {idea.status === "new" && (
                      <>
                        <button
                          onClick={() => updateIdeaStatus(idea.id, "approved")}
                          className="btn-primary text-xs py-1.5 px-3"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => updateIdeaStatus(idea.id, "rejected")}
                          className="btn-danger text-xs py-1.5 px-3"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {idea.status === "approved" && (
                      <button
                        onClick={() => createVideoFromIdea(idea.id)}
                        className="btn-primary text-xs py-1.5 px-3"
                      >
                        Create Video
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
