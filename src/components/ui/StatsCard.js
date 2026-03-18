"use client";

export default function StatsCard({ label, value, change, icon, color = "blue" }) {
  const colorMap = {
    blue: "from-blue-500/20 to-blue-600/5 border-blue-500/30",
    green: "from-green-500/20 to-green-600/5 border-green-500/30",
    purple: "from-purple-500/20 to-purple-600/5 border-purple-500/30",
    orange: "from-orange-500/20 to-orange-600/5 border-orange-500/30",
    red: "from-red-500/20 to-red-600/5 border-red-500/30",
    cyan: "from-cyan-500/20 to-cyan-600/5 border-cyan-500/30",
  };

  const isPositive = change && !change.startsWith("-");

  return (
    <div
      className={`rounded-xl border bg-gradient-to-br p-5 ${colorMap[color] || colorMap.blue}`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-[var(--text-secondary)]">{label}</span>
        {icon && <span className="text-[var(--text-secondary)]">{icon}</span>}
      </div>
      <div className="text-3xl font-bold tracking-tight">{value}</div>
      {change && (
        <div className="mt-2 text-sm">
          <span className={isPositive ? "text-green-400" : "text-red-400"}>
            {isPositive ? "+" : ""}
            {change}
          </span>
          <span className="text-[var(--text-secondary)] ml-1">vs last week</span>
        </div>
      )}
    </div>
  );
}
