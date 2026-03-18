"use client";

import { useEffect, useState } from "react";
import Sidebar from "../../components/ui/Sidebar";
import { StageBadge } from "../../components/ui/PipelineStage";

export default function SchedulePage() {
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSchedule();
  }, []);

  async function loadSchedule() {
    try {
      const res = await fetch("/api/schedule");
      const data = await res.json();
      setSchedule(data.schedule || []);
    } catch (err) {
      console.error("Failed to load schedule:", err);
    } finally {
      setLoading(false);
    }
  }

  // Group by day
  const grouped = schedule.reduce((acc, item) => {
    const date = new Date(item.scheduled_at).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    if (!acc[date]) acc[date] = [];
    acc[date].push(item);
    return acc;
  }, {});

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Publishing Schedule</h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1">
            Auto-scheduled for optimal engagement times (Wed 4PM EST peak)
          </p>
        </div>

        {/* Schedule Legend */}
        <div className="card mb-6">
          <h3 className="text-sm font-medium mb-3">Optimal Posting Times (Based on Research)</h3>
          <div className="grid grid-cols-5 gap-4 text-xs">
            <div className="text-center">
              <div className="font-bold text-green-400">Wednesday</div>
              <div className="text-[var(--text-secondary)]">4:00 PM EST</div>
              <div className="text-[10px] text-green-400">BEST</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-blue-400">Tuesday</div>
              <div className="text-[var(--text-secondary)]">3-5 PM EST</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-blue-400">Thursday</div>
              <div className="text-[var(--text-secondary)]">3-5 PM EST</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-gray-400">Friday</div>
              <div className="text-[var(--text-secondary)]">12-3 PM EST</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-gray-400">Saturday</div>
              <div className="text-[var(--text-secondary)]">10 AM-12 PM</div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full" />
          </div>
        ) : Object.keys(grouped).length === 0 ? (
          <div className="card text-center py-16 text-[var(--text-secondary)]">
            <p className="text-lg mb-2">No scheduled videos</p>
            <p className="text-sm">Videos will appear here once they pass through the pipeline</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([date, items]) => (
              <div key={date}>
                <h2 className="text-sm font-semibold text-[var(--text-secondary)] mb-3">
                  {date}
                </h2>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="card-hover flex items-center gap-4">
                      <div className="w-16 text-center flex-shrink-0">
                        <div className="text-lg font-bold">
                          {new Date(item.scheduled_at).toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">EST</div>
                      </div>

                      <div className="w-px h-10 bg-[var(--border)]" />

                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{item.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-[var(--text-secondary)]">
                            {item.video_type === "short" ? "Short" : "Long-form"}
                          </span>
                          <StageBadge stage={item.status || "queued"} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
