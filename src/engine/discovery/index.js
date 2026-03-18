/**
 * Content Discovery Engine - Orchestrator
 * Combines Reddit, YouTube Trends, and AI to auto-discover content.
 */

const reddit = require("./reddit");
const trends = require("./trends");

/**
 * Run a full content discovery cycle for a channel.
 * Returns scored, deduplicated content ideas ready for the pipeline.
 */
async function runDiscovery(channel, options = {}) {
  const { maxIdeas = 30 } = options;
  const niche = channel.niche || "personal-finance";
  const ideas = [];

  console.log(
    `[Discovery] Starting discovery for "${channel.name}" (niche: ${niche})`
  );

  // 1. Reddit Discovery
  console.log("[Discovery] Scanning Reddit...");
  try {
    const redditPosts = await reddit.discoverContent(niche, {
      timeFilter: "week",
      limit: 25,
    });

    for (const post of redditPosts.slice(0, 15)) {
      ideas.push({
        channelId: channel.id,
        source: "reddit",
        sourceUrl: post.url,
        title: cleanTitle(post.title),
        rawContent: post.selftext.substring(0, 5000),
        topicKeywords: extractKeywords(post.title),
        interestScore: post.interestScore,
        competitionScore: 50, // Default, could be refined with YouTube search
        nicheRelevance: 70,
      });
    }
    console.log(`[Discovery] Found ${redditPosts.length} Reddit posts, kept top ${Math.min(redditPosts.length, 15)}`);
  } catch (err) {
    console.error("[Discovery] Reddit error:", err.message);
  }

  // 2. YouTube Trends/Suggestions
  console.log("[Discovery] Scanning YouTube trends...");
  try {
    const topicIdeas = await trends.generateTopicIdeas(niche, 20);

    for (const topic of topicIdeas) {
      ideas.push({
        channelId: channel.id,
        source: "youtube_trends",
        sourceUrl: null,
        title: formatTopicAsTitle(topic.topic),
        rawContent: `Seed keyword: ${topic.seedKeyword}\nSuggested topic: ${topic.topic}`,
        topicKeywords: [topic.seedKeyword, ...topic.topic.split(" ").slice(0, 5)],
        interestScore: topic.relevanceScore,
        competitionScore: 40,
        nicheRelevance: topic.relevanceScore,
      });
    }
    console.log(`[Discovery] Generated ${topicIdeas.length} topic ideas from YouTube trends`);
  } catch (err) {
    console.error("[Discovery] Trends error:", err.message);
  }

  // 3. Deduplicate
  const deduplicated = deduplicateIdeas(ideas);

  // 4. Sort by combined score
  deduplicated.sort(
    (a, b) =>
      b.interestScore * 0.5 +
      b.nicheRelevance * 0.3 +
      (100 - b.competitionScore) * 0.2 -
      (a.interestScore * 0.5 +
        a.nicheRelevance * 0.3 +
        (100 - a.competitionScore) * 0.2)
  );

  console.log(
    `[Discovery] Complete. ${deduplicated.length} unique ideas (returning top ${maxIdeas})`
  );

  return deduplicated.slice(0, maxIdeas);
}

function cleanTitle(title) {
  return title
    .replace(/\[.*?\]/g, "")
    .replace(/^(AITA|TIFU|TIL|YSK|ELI5)\s*/i, "")
    .trim();
}

function formatTopicAsTitle(topic) {
  // Capitalize first letter of each word for title case
  return topic.replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractKeywords(text) {
  const stopWords = new Set([
    "the", "a", "an", "is", "it", "to", "in", "for", "of", "and",
    "or", "but", "not", "with", "on", "at", "by", "from", "my",
    "i", "me", "we", "you", "he", "she", "they", "this", "that",
    "was", "were", "been", "be", "have", "has", "had", "do", "does",
    "did", "am", "are", "if", "so", "just", "about", "up",
  ]);

  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stopWords.has(word))
    .slice(0, 10);
}

function deduplicateIdeas(ideas) {
  const seen = new Set();
  return ideas.filter((idea) => {
    const key = idea.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .substring(0, 50);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  runDiscovery,
  reddit,
  trends,
};
