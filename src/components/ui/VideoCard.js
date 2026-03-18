"use client";

import { PipelineProgress, PipelineTimeline } from "./PipelineStage";

export default function VideoCard({ video, onAction }) {
  const hasError = video.pipeline_error;

  return (
    <div
      className={`card-hover ${hasError ? "border-red-500/30" : ""}`}
    >
      <div className="flex gap-4">
        {/* Thumbnail preview */}
        <div className="w-40 h-24 bg-[var(--bg-secondary)] rounded-lg flex-shrink-0 overflow-hidden flex items-center justify-center">
          {video.thumbnail_path ? (
            <img
              src={`/api/thumbnail/${video.id}`}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[var(--text-secondary)]">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm truncate">{video.title}</h3>

          <div className="flex items-center gap-3 mt-1 text-xs text-[var(--text-secondary)]">
            <span>{video.video_type === "short" ? "Short" : "Long-form"}</span>
            {video.script_word_count > 0 && (
              <span>{video.script_word_count} words</span>
            )}
            {video.voiceover_duration_seconds > 0 && (
              <span>
                {Math.round(video.voiceover_duration_seconds / 60)}min
              </span>
            )}
          </div>

          <div className="mt-3">
            <PipelineTimeline stage={video.pipeline_stage} />
          </div>

          {hasError && (
            <p className="mt-2 text-xs text-red-400 truncate">
              Error: {video.pipeline_error}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 flex-shrink-0">
          {video.pipeline_stage === "review" && (
            <button
              onClick={() => onAction?.("approve", video.id)}
              className="btn-primary text-xs py-1"
            >
              Approve
            </button>
          )}
          {video.youtube_url && (
            <a
              href={video.youtube_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary text-xs py-1 text-center"
            >
              View
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
