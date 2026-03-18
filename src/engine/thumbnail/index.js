/**
 * Thumbnail Generation Engine
 * Creates click-worthy thumbnails using Sharp (image processing)
 * and OpenAI DALL-E for AI-generated visuals.
 */

const fs = require("fs");
const path = require("path");

// Thumbnail design presets based on research
const DESIGN_PRESETS = {
  "curiosity-gap": {
    bgColor: "#1a1a2e",
    textColor: "#FFFFFF",
    accentColor: "#e94560",
    fontSize: 72,
    layout: "text-left-image-right",
    description: "Dark background, bold white text, red accent. Creates mystery.",
  },
  "before-after": {
    bgColor: "#0f3460",
    textColor: "#FFFFFF",
    accentColor: "#16c79a",
    fontSize: 68,
    layout: "split",
    description: "Split layout showing contrast. Green accent for positive.",
  },
  "shocking-stat": {
    bgColor: "#FF0000",
    textColor: "#FFFFFF",
    accentColor: "#FFFF00",
    fontSize: 80,
    layout: "centered",
    description: "Red bg, huge white number, yellow highlight. Maximum urgency.",
  },
  "clean-minimal": {
    bgColor: "#FFFFFF",
    textColor: "#1a1a1a",
    accentColor: "#4361ee",
    fontSize: 64,
    layout: "centered",
    description: "White bg, clean text, blue accent. Stands out against dark thumbnails.",
  },
  "dark-dramatic": {
    bgColor: "#000000",
    textColor: "#FFFFFF",
    accentColor: "#ff6b35",
    fontSize: 76,
    layout: "text-bottom",
    description: "Full black, dramatic lighting. Perfect for true crime/horror.",
  },
};

const NICHE_PRESET_MAP = {
  "personal-finance": "shocking-stat",
  "true-crime": "dark-dramatic",
  motivation: "clean-minimal",
  technology: "curiosity-gap",
  horror: "dark-dramatic",
  education: "clean-minimal",
  drama: "curiosity-gap",
  "ai-tools": "before-after",
};

/**
 * Generate thumbnail text (3-5 words max) from video title.
 */
function generateThumbnailText(title) {
  // Rules: max 5 words, complement (don't repeat) the title
  const words = title.split(/\s+/);

  // Try to extract the most impactful phrase
  const numberMatch = title.match(/\$[\d,]+|\d+[KkMm]?\+?/);
  const powerWords = words.filter((w) =>
    /secret|shocking|truth|never|always|mistake|hack|trick|rule|method/i.test(w)
  );

  if (numberMatch && powerWords.length > 0) {
    return `${numberMatch[0]} ${powerWords[0].toUpperCase()}`;
  }
  if (numberMatch) {
    return numberMatch[0];
  }
  if (powerWords.length > 0) {
    return powerWords.slice(0, 2).join(" ").toUpperCase();
  }

  // Fallback: first 3-4 impactful words
  const stopWords = new Set(["the", "a", "an", "to", "in", "of", "and", "for", "is", "how", "what", "why"]);
  const impactful = words.filter((w) => !stopWords.has(w.toLowerCase())).slice(0, 3);
  return impactful.join(" ").toUpperCase();
}

/**
 * Generate a thumbnail using Sharp.
 * Creates a professional-looking thumbnail with text overlay.
 */
async function generateThumbnail(videoId, config) {
  const sharp = require("sharp");

  const {
    title,
    niche = "education",
    backgroundImagePath = null,
    outputDir,
  } = config;

  const outDir =
    outputDir || process.env.THUMBNAILS_OUTPUT_DIR || path.join(process.cwd(), "data", "thumbnails");
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const presetName = NICHE_PRESET_MAP[niche] || "curiosity-gap";
  const preset = DESIGN_PRESETS[presetName];
  const thumbnailText = generateThumbnailText(title);
  const outputPath = path.join(outDir, `${videoId}_thumb.jpg`);

  const WIDTH = 1280;
  const HEIGHT = 720;

  // Create base image
  let baseImage;
  if (backgroundImagePath && fs.existsSync(backgroundImagePath)) {
    baseImage = sharp(backgroundImagePath).resize(WIDTH, HEIGHT, { fit: "cover" });
  } else {
    // Create solid color background
    baseImage = sharp({
      create: {
        width: WIDTH,
        height: HEIGHT,
        channels: 4,
        background: hexToRgba(preset.bgColor),
      },
    });
  }

  // Create text overlay SVG
  const escapedText = thumbnailText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const svgOverlay = `
    <svg width="${WIDTH}" height="${HEIGHT}">
      <defs>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="4" dy="4" stdDeviation="8" flood-color="#000000" flood-opacity="0.7"/>
        </filter>
      </defs>
      <!-- Semi-transparent overlay for text readability -->
      <rect x="0" y="${HEIGHT * 0.55}" width="${WIDTH}" height="${HEIGHT * 0.45}"
            fill="rgba(0,0,0,0.6)"/>
      <!-- Accent bar -->
      <rect x="40" y="${HEIGHT * 0.6}" width="8" height="${HEIGHT * 0.25}"
            fill="${preset.accentColor}" rx="4"/>
      <!-- Main text -->
      <text x="70" y="${HEIGHT * 0.78}"
            font-family="Arial Black, Arial, sans-serif"
            font-size="${preset.fontSize}" font-weight="900"
            fill="${preset.textColor}" filter="url(#shadow)"
            letter-spacing="2">
        ${escapedText}
      </text>
    </svg>`;

  // Composite text on background
  await baseImage
    .composite([
      {
        input: Buffer.from(svgOverlay),
        top: 0,
        left: 0,
      },
    ])
    .jpeg({ quality: 95 })
    .toFile(outputPath);

  return {
    path: outputPath,
    thumbnailText,
    preset: presetName,
    width: WIDTH,
    height: HEIGHT,
  };
}

/**
 * Generate a thumbnail using DALL-E (for unique AI visuals).
 */
async function generateAIThumbnail(videoId, config) {
  const { OpenAI } = require("openai");
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const { title, niche = "education", outputDir } = config;

  const outDir =
    outputDir || process.env.THUMBNAILS_OUTPUT_DIR || path.join(process.cwd(), "data", "thumbnails");
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const prompt = `Professional YouTube thumbnail for a video titled "${title}".
Style: Cinematic, high contrast, vibrant colors.
Category: ${niche}.
NO TEXT in the image - just a compelling visual that creates curiosity.
16:9 aspect ratio, 4K quality, dramatic lighting.`;

  const response = await client.images.generate({
    model: "dall-e-3",
    prompt,
    n: 1,
    size: "1792x1024",
    quality: "hd",
  });

  const imageUrl = response.data[0].url;

  // Download the generated image
  const imgResponse = await fetch(imageUrl);
  const buffer = Buffer.from(await imgResponse.arrayBuffer());
  const aiImagePath = path.join(outDir, `${videoId}_ai_bg.png`);
  fs.writeFileSync(aiImagePath, buffer);

  // Now overlay text on the AI image
  return generateThumbnail(videoId, {
    ...config,
    backgroundImagePath: aiImagePath,
    outputDir: outDir,
  });
}

function hexToRgba(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b, alpha: 1 };
}

module.exports = {
  generateThumbnail,
  generateAIThumbnail,
  generateThumbnailText,
  DESIGN_PRESETS,
  NICHE_PRESET_MAP,
};
