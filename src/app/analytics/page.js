"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/ui/Sidebar";
import StatsCard from "../../components/ui/StatsCard";

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function loadAnalytics() {
    try {
      const res = await fetch("/api/analytics");
      const data = await res.json();
      setAnalytics(data.snapshots || []);
      setSummary(data.summary || null);
    } catch (err) {
      console.error("Failed to load analytics:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Analytics</h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1">
            Track your channel performance and revenue
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <StatsCard
                label="Total Views"
                value={formatNumber(summary?.totalViews || 0)}
                color="blue"
              />
              <StatsCard
                label="Subscribers"
                value={formatNumber(summary?.totalSubscribers || 0)}
                color="green"
              />
              <StatsCard
                label="Watch Hours"
                value={formatNumber(summary?.totalWatchHours || 0)}
                color="purple"
              />
              <StatsCard
                label="Est. Revenue"
                value={`$${(summary?.estimatedRevenue || 0).toFixed(0)}`}
                color="orange"
              />
            </div>

            {/* RPM Calculator */}
            <div className="card mb-8">
              <h2 className="text-lg font-semibold mb-4">Revenue Estimator</h2>
              <p className="text-sm text-[var(--text-secondary)] mb-4">
                Based on research: Finance $10-15/1K views, Tech $8-12, Education $9-14, Entertainment $3-7
              </p>
              <div className="grid grid-cols-3 gap-6">
                <div className="text-center p-4 bg-[var(--bg-secondary)] rounded-lg">
                  <div className="text-2xl font-bold text-green-400">$1,000</div>
                  <div className="text-sm text-[var(--text-secondary)] mt-1">at 100K views</div>
                  <div className="text-xs text-[var(--text-secondary)]">($10 RPM)</div>
                </div>
                <div className="text-center p-4 bg-[var(--bg-secondary)] rounded-lg">
                  <div className="text-2xl font-bold text-green-400">$5,000</div>
                  <div className="text-sm text-[var(--text-secondary)] mt-1">at 500K views</div>
                  <div className="text-xs text-[var(--text-secondary)]">($10 RPM)</div>
                </div>
                <div className="text-center p-4 bg-[var(--bg-secondary)] rounded-lg">
                  <div className="text-2xl font-bold text-green-400">$12,000</div>
                  <div className="text-sm text-[var(--text-secondary)] mt-1">at 1M views</div>
                  <div className="text-xs text-[var(--text-secondary)]">($12 RPM)</div>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Daily Performance</h2>
              {analytics.length > 0 ? (
                <div className="space-y-2">
                  {analytics.map((day) => (
                    <div
                      key={day.id}
                      className="flex items-center gap-4 py-2 border-b border-[var(--border)] last:border-0"
                    >
                      <span className="text-sm font-medium w-28">{day.date}</span>
                      <div className="flex-1 grid grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-[var(--text-secondary)]">Views: </span>
                          <span className="font-medium">{formatNumber(day.total_views)}</span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Subs: </span>
                          <span className="font-medium">+{day.new_subscribers}</span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Hours: </span>
                          <span className="font-medium">{day.total_watch_hours?.toFixed(1)}</span>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Published: </span>
                          <span className="font-medium">{day.videos_published}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center py-8 text-[var(--text-secondary)]">
                  Analytics data will appear once your channel starts receiving views.
                  Connect your YouTube channel in Settings to enable tracking.
                </p>
              )}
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
