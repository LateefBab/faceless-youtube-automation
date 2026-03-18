"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/ui/Sidebar";

export default function SettingsPage() {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newChannel, setNewChannel] = useState({
    name: "",
    niche: "personal-finance",
    description: "",
    targetAudience: "",
    tone: "conversational",
  });

  useEffect(() => {
    loadChannels();
  }, []);

  async function loadChannels() {
    try {
      const res = await fetch("/api/channels");
      const data = await res.json();
      setChannels(data.channels || []);
    } catch (err) {
      console.error("Failed to load channels:", err);
    } finally {
      setLoading(false);
    }
  }

  async function createChannel(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newChannel),
      });
      setNewChannel({ name: "", niche: "personal-finance", description: "", targetAudience: "", tone: "conversational" });
      await loadChannels();
    } finally {
      setSaving(false);
    }
  }

  const niches = [
    { value: "personal-finance", label: "Personal Finance ($10-15 RPM)" },
    { value: "ai-tools", label: "AI Tools & News ($7-30 RPM)" },
    { value: "true-crime", label: "True Crime ($8-13 RPM)" },
    { value: "education", label: "Education ($9-14 RPM)" },
    { value: "technology", label: "Technology ($8-12 RPM)" },
    { value: "motivation", label: "Motivation ($5-9 RPM)" },
    { value: "horror", label: "Horror Stories ($6-10 RPM)" },
    { value: "drama", label: "Reddit Drama ($4-8 RPM)" },
  ];

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1">
            Manage channels, API keys, and automation preferences
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Create Channel */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Create New Channel</h2>
            <form onSubmit={createChannel} className="space-y-4">
              <div>
                <label className="block text-sm text-[var(--text-secondary)] mb-1">
                  Channel Name
                </label>
                <input
                  type="text"
                  value={newChannel.name}
                  onChange={(e) => setNewChannel({ ...newChannel, name: e.target.value })}
                  placeholder="e.g. AI Wealth Builder"
                  className="input w-full"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[var(--text-secondary)] mb-1">
                  Niche
                </label>
                <select
                  value={newChannel.niche}
                  onChange={(e) => setNewChannel({ ...newChannel, niche: e.target.value })}
                  className="input w-full"
                >
                  {niches.map((n) => (
                    <option key={n.value} value={n.value}>
                      {n.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-[var(--text-secondary)] mb-1">
                  Description
                </label>
                <textarea
                  value={newChannel.description}
                  onChange={(e) => setNewChannel({ ...newChannel, description: e.target.value })}
                  placeholder="What is this channel about?"
                  className="input w-full h-24 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm text-[var(--text-secondary)] mb-1">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={newChannel.targetAudience}
                  onChange={(e) => setNewChannel({ ...newChannel, targetAudience: e.target.value })}
                  placeholder="e.g. 18-45 year olds interested in building wealth"
                  className="input w-full"
                />
              </div>

              <div>
                <label className="block text-sm text-[var(--text-secondary)] mb-1">
                  Tone
                </label>
                <select
                  value={newChannel.tone}
                  onChange={(e) => setNewChannel({ ...newChannel, tone: e.target.value })}
                  className="input w-full"
                >
                  <option value="conversational">Conversational</option>
                  <option value="dramatic">Dramatic</option>
                  <option value="educational">Educational</option>
                  <option value="energetic">Energetic</option>
                  <option value="eerie">Eerie/Suspenseful</option>
                </select>
              </div>

              <button type="submit" disabled={saving} className="btn-primary w-full">
                {saving ? "Creating..." : "Create Channel"}
              </button>
            </form>
          </div>

          {/* Existing Channels */}
          <div>
            <h2 className="text-lg font-semibold mb-4">Your Channels</h2>
            {loading ? (
              <div className="card text-center py-8">Loading...</div>
            ) : channels.length === 0 ? (
              <div className="card text-center py-8 text-[var(--text-secondary)]">
                No channels yet. Create one to get started.
              </div>
            ) : (
              <div className="space-y-3">
                {channels.map((ch) => (
                  <div key={ch.id} className="card-hover">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">{ch.name}</h3>
                      <span
                        className={`badge ${ch.status === "active" ? "badge-success" : "badge-neutral"}`}
                      >
                        {ch.status}
                      </span>
                    </div>
                    <div className="text-sm text-[var(--text-secondary)] space-y-1">
                      <p>Niche: <span className="text-[var(--text-primary)]">{ch.niche}</span></p>
                      <p>Schedule: <span className="text-[var(--text-primary)]">{ch.preferred_days} at {ch.preferred_time}</span></p>
                      {ch.youtube_channel_id && (
                        <p>YouTube: <span className="text-[var(--accent)]">{ch.youtube_channel_id}</span></p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* API Keys Status */}
            <h2 className="text-lg font-semibold mb-4 mt-8">API Configuration</h2>
            <div className="card">
              <div className="space-y-3">
                <ApiKeyStatus name="OpenAI (GPT-4)" envKey="OPENAI_API_KEY" />
                <ApiKeyStatus name="ElevenLabs" envKey="ELEVENLABS_API_KEY" />
                <ApiKeyStatus name="YouTube API" envKey="YOUTUBE_CLIENT_ID" />
                <ApiKeyStatus name="Reddit" envKey="REDDIT_CLIENT_ID" />
                <ApiKeyStatus name="Pexels" envKey="PEXELS_API_KEY" />
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-4">
                Configure API keys in your .env.local file. See .env.example for reference.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function ApiKeyStatus({ name, envKey }) {
  // In a real app, you'd check this server-side
  return (
    <div className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
      <span className="text-sm">{name}</span>
      <span className="badge badge-warning">Check .env.local</span>
    </div>
  );
}
