/**
 * YouTube Upload & Management Engine
 * Handles video uploads, scheduling, and analytics via YouTube Data API v3.
 */

const fs = require("fs");
const { google } = require("googleapis");

function getAuthClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.YOUTUBE_CLIENT_ID,
    process.env.YOUTUBE_CLIENT_SECRET,
    process.env.YOUTUBE_REDIRECT_URI
  );

  if (process.env.YOUTUBE_REFRESH_TOKEN) {
    oauth2Client.setCredentials({
      refresh_token: process.env.YOUTUBE_REFRESH_TOKEN,
    });
  }

  return oauth2Client;
}

function getYouTube() {
  return google.youtube({ version: "v3", auth: getAuthClient() });
}

/**
 * Upload a video to YouTube.
 */
async function uploadVideo(config) {
  const {
    videoPath,
    title,
    description,
    tags = [],
    categoryId = "22", // People & Blogs
    privacyStatus = "private", // Start as private, schedule later
    thumbnailPath = null,
    publishAt = null, // ISO 8601 datetime for scheduled publish
  } = config;

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }

  const youtube = getYouTube();

  // Determine status
  const status = {
    privacyStatus: publishAt ? "private" : privacyStatus,
    selfDeclaredMadeForKids: false,
  };

  if (publishAt) {
    status.privacyStatus = "private";
    status.publishAt = publishAt;
  }

  console.log(`[YouTube] Uploading: "${title}"`);

  const response = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: title.substring(0, 100),
        description: description.substring(0, 5000),
        tags: tags.slice(0, 30),
        categoryId,
        defaultLanguage: "en",
      },
      status,
    },
    media: {
      body: fs.createReadStream(videoPath),
    },
  });

  const videoId = response.data.id;
  console.log(`[YouTube] Uploaded successfully: ${videoId}`);

  // Upload thumbnail if provided
  if (thumbnailPath && fs.existsSync(thumbnailPath)) {
    try {
      await youtube.thumbnails.set({
        videoId,
        media: {
          body: fs.createReadStream(thumbnailPath),
        },
      });
      console.log(`[YouTube] Thumbnail set for ${videoId}`);
    } catch (err) {
      console.warn(`[YouTube] Thumbnail upload failed: ${err.message}`);
    }
  }

  return {
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    status: status.privacyStatus,
    publishAt: publishAt || null,
  };
}

/**
 * Update video metadata (title, description, tags).
 */
async function updateVideoMetadata(videoId, metadata) {
  const youtube = getYouTube();

  await youtube.videos.update({
    part: ["snippet"],
    requestBody: {
      id: videoId,
      snippet: {
        title: metadata.title,
        description: metadata.description,
        tags: metadata.tags,
        categoryId: metadata.categoryId || "22",
      },
    },
  });

  return { videoId, updated: true };
}

/**
 * Schedule a private video to go public at a specific time.
 */
async function schedulePublish(videoId, publishAt) {
  const youtube = getYouTube();

  await youtube.videos.update({
    part: ["status"],
    requestBody: {
      id: videoId,
      status: {
        privacyStatus: "private",
        publishAt,
      },
    },
  });

  return { videoId, scheduledFor: publishAt };
}

/**
 * Set a video to public immediately.
 */
async function publishNow(videoId) {
  const youtube = getYouTube();

  await youtube.videos.update({
    part: ["status"],
    requestBody: {
      id: videoId,
      status: {
        privacyStatus: "public",
      },
    },
  });

  return { videoId, status: "public" };
}

/**
 * Get video analytics.
 */
async function getVideoAnalytics(videoId) {
  const youtube = getYouTube();

  const response = await youtube.videos.list({
    part: ["statistics", "snippet"],
    id: [videoId],
  });

  const video = response.data.items?.[0];
  if (!video) return null;

  return {
    videoId,
    title: video.snippet.title,
    views: parseInt(video.statistics.viewCount || 0),
    likes: parseInt(video.statistics.likeCount || 0),
    comments: parseInt(video.statistics.commentCount || 0),
    publishedAt: video.snippet.publishedAt,
  };
}

/**
 * Get channel analytics (subscriber count, total views, etc.).
 */
async function getChannelAnalytics(channelId) {
  const youtube = getYouTube();

  const response = await youtube.channels.list({
    part: ["statistics", "snippet"],
    id: [channelId],
  });

  const channel = response.data.items?.[0];
  if (!channel) return null;

  return {
    channelId,
    title: channel.snippet.title,
    subscribers: parseInt(channel.statistics.subscriberCount || 0),
    totalViews: parseInt(channel.statistics.viewCount || 0),
    videoCount: parseInt(channel.statistics.videoCount || 0),
  };
}

/**
 * Generate the optimal publish datetime based on research.
 * Best times: Wed 4PM EST, Tue/Thu 3-5PM EST
 */
function getNextOptimalPublishTime(preferredDays, preferredTime, timezone) {
  const days = (preferredDays || "tuesday,wednesday,thursday").split(",").map((d) => d.trim().toLowerCase());

  const dayMap = {
    sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
    thursday: 4, friday: 5, saturday: 6,
  };

  const now = new Date();
  const [hours, minutes] = (preferredTime || "16:00").split(":").map(Number);

  // Find the next preferred day
  for (let i = 0; i < 14; i++) {
    const candidate = new Date(now);
    candidate.setDate(candidate.getDate() + i);
    candidate.setHours(hours, minutes, 0, 0);

    const dayName = Object.entries(dayMap).find(
      ([, num]) => num === candidate.getDay()
    )?.[0];

    if (days.includes(dayName) && candidate > now) {
      return candidate.toISOString();
    }
  }

  // Fallback: next day at preferred time
  const fallback = new Date(now);
  fallback.setDate(fallback.getDate() + 1);
  fallback.setHours(hours, minutes, 0, 0);
  return fallback.toISOString();
}

module.exports = {
  uploadVideo,
  updateVideoMetadata,
  schedulePublish,
  publishNow,
  getVideoAnalytics,
  getChannelAnalytics,
  getNextOptimalPublishTime,
};
