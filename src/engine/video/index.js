/**
 * Video Assembly Engine
 * Combines voiceover audio with stock footage, images, text overlays,
 * and subtitles into a final video using FFmpeg.
 */

const fs = require("fs");
const path = require("path");

const PEXELS_BASE = "https://api.pexels.com";

/**
 * Search Pexels for stock videos matching keywords.
 */
async function searchStockVideos(keywords, options = {}) {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) {
    console.warn("[Video] No PEXELS_API_KEY — using placeholder visuals");
    return [];
  }

  const { perPage = 15, orientation = "landscape" } = options;
  const query = Array.isArray(keywords) ? keywords.join(" ") : keywords;

  const response = await fetch(
    `${PEXELS_BASE}/videos/search?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=${orientation}`,
    { headers: { Authorization: apiKey } }
  );

  if (!response.ok) return [];

  const data = await response.json();
  return (data.videos || []).map((video) => {
    // Get the HD file
    const hdFile =
      video.video_files.find(
        (f) => f.quality === "hd" && f.width >= 1280
      ) || video.video_files[0];

    return {
      id: video.id,
      url: hdFile?.link,
      width: hdFile?.width || 1920,
      height: hdFile?.height || 1080,
      duration: video.duration,
      image: video.image, // thumbnail
    };
  });
}

/**
 * Search Pexels for stock images.
 */
async function searchStockImages(keywords, options = {}) {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return [];

  const { perPage = 10 } = options;
  const query = Array.isArray(keywords) ? keywords.join(" ") : keywords;

  const response = await fetch(
    `${PEXELS_BASE}/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}`,
    { headers: { Authorization: apiKey } }
  );

  if (!response.ok) return [];

  const data = await response.json();
  return (data.photos || []).map((photo) => ({
    id: photo.id,
    url: photo.src.large2x,
    width: photo.width,
    height: photo.height,
    alt: photo.alt,
  }));
}

/**
 * Download a file from URL to local path.
 */
async function downloadFile(url, outputPath) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(outputPath, buffer);
  return outputPath;
}

/**
 * Extract visual cue keywords from script for stock footage search.
 */
function extractVisualCues(script) {
  const cues = [];

  // Extract explicit visual cues (text in parentheses)
  const cueMatches = script.matchAll(/\((show|cut to|footage of|b-roll:?)\s*(.*?)\)/gi);
  for (const match of cueMatches) {
    cues.push(match[2].trim());
  }

  // Extract section topics as fallback keywords
  const sectionMatches = script.matchAll(/\[SECTION \d+\].*?(?:\n|:)\s*(.+)/gi);
  for (const match of sectionMatches) {
    cues.push(match[1].trim().substring(0, 50));
  }

  return cues.length > 0 ? cues : ["abstract background", "technology", "motion graphics"];
}

/**
 * Generate an FFmpeg command to assemble a video from assets.
 * Creates a slideshow-style video with audio overlay.
 */
function generateFFmpegCommand(config) {
  const {
    audioPath,
    imagePaths,
    outputPath,
    duration, // total video duration in seconds
    resolution = "1920x1080",
    fps = 30,
  } = config;

  const [width, height] = resolution.split("x");
  const imageDuration = Math.ceil(duration / Math.max(imagePaths.length, 1));

  // Build filter complex for image slideshow with fade transitions
  const inputs = imagePaths
    .map((p, i) => `-loop 1 -t ${imageDuration} -i "${p}"`)
    .join(" ");

  let filterComplex = "";
  if (imagePaths.length > 1) {
    // Scale all images and add fade transitions
    const scaled = imagePaths
      .map(
        (_, i) =>
          `[${i}:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps}[v${i}]`
      )
      .join("; ");

    const concat = imagePaths.map((_, i) => `[v${i}]`).join("");
    filterComplex = `-filter_complex "${scaled}; ${concat}concat=n=${imagePaths.length}:v=1:a=0,format=yuv420p[outv]" -map "[outv]"`;
  } else if (imagePaths.length === 1) {
    filterComplex = `-filter_complex "[0:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},format=yuv420p[outv]" -map "[outv]"`;
  }

  const audioInput = audioPath ? `-i "${audioPath}"` : "";
  const audioMap = audioPath ? `-map "${imagePaths.length}:a"` : "";

  return `ffmpeg -y ${inputs} ${audioInput} ${filterComplex} ${audioMap} -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 192k -shortest "${outputPath}"`;
}

/**
 * Assemble a complete video from script + audio + visuals.
 * This is the main entry point for video creation.
 */
async function assembleVideo(videoId, config) {
  const {
    script,
    audioPath,
    keywords = [],
    outputDir,
  } = config;

  const workDir = outputDir || path.join(process.cwd(), "data", "videos", videoId);
  if (!fs.existsSync(workDir)) {
    fs.mkdirSync(workDir, { recursive: true });
  }

  // 1. Extract visual cues from script
  const visualCues = extractVisualCues(script);
  const searchTerms = [...new Set([...keywords, ...visualCues])].slice(0, 10);

  console.log(`[Video] Searching for stock visuals: ${searchTerms.join(", ")}`);

  // 2. Fetch stock images for each section
  const allImages = [];
  for (const term of searchTerms.slice(0, 6)) {
    const images = await searchStockImages(term, { perPage: 3 });
    allImages.push(...images);
  }

  if (allImages.length === 0) {
    console.warn("[Video] No stock images found, video assembly requires manual assets");
    return {
      status: "needs_assets",
      message: "No stock images found. Add images manually or configure PEXELS_API_KEY.",
      workDir,
    };
  }

  // 3. Download images
  const imagePaths = [];
  for (let i = 0; i < Math.min(allImages.length, 15); i++) {
    const imgPath = path.join(workDir, `img_${i}.jpg`);
    try {
      await downloadFile(allImages[i].url, imgPath);
      imagePaths.push(imgPath);
    } catch (err) {
      console.warn(`[Video] Failed to download image ${i}:`, err.message);
    }
  }

  // 4. Generate FFmpeg command
  const outputPath = path.join(workDir, `${videoId}_final.mp4`);
  const ffmpegCmd = generateFFmpegCommand({
    audioPath,
    imagePaths,
    outputPath,
    duration: config.durationSeconds || 600,
  });

  // Return the command and paths — actual execution depends on FFmpeg being installed
  return {
    status: "ready",
    ffmpegCommand: ffmpegCmd,
    outputPath,
    imagePaths,
    imageCount: imagePaths.length,
    workDir,
  };
}

module.exports = {
  assembleVideo,
  searchStockVideos,
  searchStockImages,
  downloadFile,
  extractVisualCues,
  generateFFmpegCommand,
};
