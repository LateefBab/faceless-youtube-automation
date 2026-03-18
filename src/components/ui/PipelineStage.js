"use client";

const STAGE_CONFIG = {
  idea: { label: "Idea", color: "bg-gray-500", order: 0 },
  scripting: { label: "Script", color: "bg-blue-500", order: 1 },
  voiceover: { label: "Voice", color: "bg-purple-500", order: 2 },
  visuals: { label: "Visuals", color: "bg-indigo-500", order: 3 },
  assembly: { label: "Assembly", color: "bg-cyan-500", order: 4 },
  thumbnail: { label: "Thumb", color: "bg-orange-500", order: 5 },
  review: { label: "Review", color: "bg-yellow-500", order: 6 },
  scheduled: { label: "Scheduled", color: "bg-green-500", order: 7 },
  published: { label: "Published", color: "bg-emerald-500", order: 8 },
};

export function StageBadge({ stage }) {
  const config = STAGE_CONFIG[stage] || { label: stage, color: "bg-gray-500" };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-white ${config.color}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-white/60" />
      {config.label}
    </span>
  );
}

export function PipelineProgress({ stage }) {
  const config = STAGE_CONFIG[stage] || { order: 0 };
  const progress = ((config.order + 1) / Object.keys(STAGE_CONFIG).length) * 100;

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-1">
        <StageBadge stage={stage} />
        <span className="text-xs text-[var(--text-secondary)]">
          {Math.round(progress)}%
        </span>
      </div>
      <div className="w-full h-1.5 bg-[var(--bg-secondary)] rounded-full overflow-hidden">
        <div
          className="h-full bg-[var(--accent)] rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export function PipelineTimeline({ stage }) {
  const stages = Object.entries(STAGE_CONFIG);
  const currentOrder = (STAGE_CONFIG[stage] || { order: -1 }).order;

  return (
    <div className="flex items-center gap-1 overflow-x-auto">
      {stages.map(([key, config]) => (
        <div
          key={key}
          className={`flex items-center gap-1 ${
            config.order <= currentOrder ? "opacity-100" : "opacity-30"
          }`}
        >
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              config.order < currentOrder
                ? "bg-green-500"
                : config.order === currentOrder
                  ? config.color + " animate-pulse"
                  : "bg-[var(--border)]"
            }`}
          />
          {config.order < stages.length - 1 && (
            <div
              className={`w-4 h-0.5 ${
                config.order < currentOrder
                  ? "bg-green-500"
                  : "bg-[var(--border)]"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
