/**
 * Voiceover Generation Engine
 * Uses ElevenLabs API for natural-sounding AI voiceovers.
 */

const fs = require("fs");
const path = require("path");

const VOICE_PRESETS = {
  "personal-finance": {
    voiceId: null, // Uses env default or user selection
    stability: 0.5,
    similarityBoost: 0.75,
    style: 0.3,
    speakerBoost: true,
  },
  "true-crime": {
    voiceId: null,
    stability: 0.6,
    similarityBoost: 0.8,
    style: 0.4,
    speakerBoost: true,
  },
  motivation: {
    voiceId: null,
    stability: 0.4,
    similarityBoost: 0.7,
    style: 0.5,
    speakerBoost: true,
  },
  horror: {
    voiceId: null,
    stability: 0.7,
    similarityBoost: 0.85,
    style: 0.2,
    speakerBoost: false,
  },
  education: {
    voiceId: null,
    stability: 0.5,
    similarityBoost: 0.75,
    style: 0.3,
    speakerBoost: true,
  },
};

/**
 * Strip visual cues and formatting markers from script for voiceover.
 */
function prepareScriptForVoiceover(script) {
  return (
    script
      // Remove section markers
      .replace(/\[(HOOK|INTRO|SECTION \d+|CLIMAX|CTA)\]/g, "")
      // Remove visual cues
      .replace(/\(.*?\)/g, "")
      // Remove markdown-style formatting
      .replace(/[*_#]/g, "")
      // Clean up extra whitespace
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * Generate voiceover audio from script text using ElevenLabs.
 */
async function generateVoiceover(script, videoId, options = {}) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is required");
  }

  const niche = options.niche || "education";
  const preset = VOICE_PRESETS[niche] || VOICE_PRESETS["education"];
  const voiceId =
    options.voiceId || preset.voiceId || process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM"; // Rachel (default)

  const cleanScript = prepareScriptForVoiceover(script);

  // ElevenLabs text-to-speech API
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: cleanScript,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: preset.stability,
          similarity_boost: preset.similarityBoost,
          style: preset.style,
          use_speaker_boost: preset.speakerBoost,
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ElevenLabs API error (${response.status}): ${error}`);
  }

  // Save audio file
  const outputDir =
    process.env.AUDIO_OUTPUT_DIR || path.join(process.cwd(), "data", "audio");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, `${videoId}.mp3`);
  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(outputPath, buffer);

  // Estimate duration from file size (rough: mp3 at 128kbps = 16KB/sec)
  const fileSizeBytes = buffer.length;
  const estimatedDuration = fileSizeBytes / 16000;

  return {
    path: outputPath,
    durationSeconds: Math.round(estimatedDuration),
    fileSizeBytes,
    voiceId,
    model: "eleven_multilingual_v2",
    characterCount: cleanScript.length,
  };
}

/**
 * List available voices from ElevenLabs.
 */
async function listVoices() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return [];

  const response = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": apiKey },
  });

  if (!response.ok) return [];

  const data = await response.json();
  return (data.voices || []).map((v) => ({
    voiceId: v.voice_id,
    name: v.name,
    category: v.category,
    labels: v.labels,
    previewUrl: v.preview_url,
  }));
}

/**
 * Get remaining character quota from ElevenLabs.
 */
async function getQuota() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://api.elevenlabs.io/v1/user", {
    headers: { "xi-api-key": apiKey },
  });

  if (!response.ok) return null;

  const data = await response.json();
  return {
    characterCount: data.subscription?.character_count || 0,
    characterLimit: data.subscription?.character_limit || 0,
    remainingCharacters:
      (data.subscription?.character_limit || 0) -
      (data.subscription?.character_count || 0),
    tier: data.subscription?.tier || "free",
  };
}

module.exports = {
  generateVoiceover,
  prepareScriptForVoiceover,
  listVoices,
  getQuota,
};
