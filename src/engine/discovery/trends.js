/**
 * Google Trends & YouTube Trending Discovery
 * Finds trending topics relevant to the channel niche.
 */

const NICHE_SEED_KEYWORDS = {
  "personal-finance": [
    "how to invest",
    "passive income",
    "stock market",
    "save money",
    "credit score",
    "side hustle",
    "financial freedom",
    "crypto investing",
    "retirement planning",
    "budget tips",
  ],
  "true-crime": [
    "unsolved mystery",
    "serial killer documentary",
    "cold case",
    "true crime story",
    "missing person case",
    "crime investigation",
  ],
  motivation: [
    "morning routine",
    "self discipline",
    "stoic philosophy",
    "success habits",
    "mindset shift",
    "atomic habits",
    "how to be confident",
  ],
  technology: [
    "AI news",
    "best AI tools",
    "tech review",
    "future technology",
    "robot",
    "smartphone review",
  ],
  horror: [
    "scary story",
    "creepypasta",
    "true scary story",
    "paranormal experience",
    "horror story",
  ],
  education: [
    "how does",
    "explained simply",
    "science facts",
    "history explained",
    "did you know",
    "psychology facts",
  ],
  drama: [
    "reddit story",
    "AITA",
    "relationship drama",
    "revenge story",
    "entitled people",
  ],
  "ai-tools": [
    "ChatGPT tutorial",
    "AI automation",
    "best AI tools 2026",
    "AI for business",
    "make money with AI",
  ],
};

/**
 * Fetch YouTube search suggestions for a keyword.
 * YouTube's suggest API is public and doesn't require auth.
 */
async function getYouTubeSuggestions(keyword) {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(keyword)}&hl=en`;
    const response = await fetch(url, {
      headers: { "User-Agent": "FacelessYT/1.0" },
    });
    const text = await response.text();

    // Parse JSONP response
    const match = text.match(/\((.+)\)/s);
    if (!match) return [];

    const data = JSON.parse(match[1]);
    return (data[1] || []).map((item) => item[0]);
  } catch (error) {
    console.error("YouTube suggestions error:", error.message);
    return [];
  }
}

/**
 * Generate video topic ideas from seed keywords using YouTube suggestions.
 */
async function generateTopicIdeas(niche, count = 20) {
  const seeds = NICHE_SEED_KEYWORDS[niche] || NICHE_SEED_KEYWORDS["education"];
  const allSuggestions = [];

  // Fetch suggestions for each seed keyword in parallel
  const results = await Promise.allSettled(
    seeds.slice(0, 8).map((seed) => getYouTubeSuggestions(seed))
  );

  for (let i = 0; i < results.length; i++) {
    if (results[i].status === "fulfilled") {
      const suggestions = results[i].value;
      for (const suggestion of suggestions) {
        allSuggestions.push({
          topic: suggestion,
          seedKeyword: seeds[i],
          source: "youtube_suggest",
        });
      }
    }
  }

  // Deduplicate and rank
  const seen = new Set();
  const unique = allSuggestions.filter((item) => {
    const key = item.topic.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Score by relevance to niche
  const scored = unique.map((item) => ({
    ...item,
    relevanceScore: scoreTopicRelevance(item.topic, niche),
  }));

  scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return scored.slice(0, count);
}

function scoreTopicRelevance(topic, niche) {
  let score = 50; // base score
  const topicLower = topic.toLowerCase();

  // Boost for viral indicators
  const viralWords = [
    "how to",
    "best",
    "top",
    "secret",
    "why",
    "truth",
    "mistake",
    "never",
    "always",
    "ultimate",
  ];
  for (const word of viralWords) {
    if (topicLower.includes(word)) score += 8;
  }

  // Boost for numbers (listicle format)
  if (/\d+/.test(topic)) score += 10;

  // Boost for question format
  if (topicLower.includes("?") || topicLower.startsWith("how")) score += 7;

  // Boost for current year
  if (topic.includes("2026") || topic.includes("2025")) score += 12;

  // Length sweet spot
  if (topic.length > 20 && topic.length < 60) score += 5;

  return Math.min(score, 100);
}

function getSeedKeywords(niche) {
  return NICHE_SEED_KEYWORDS[niche] || [];
}

module.exports = {
  generateTopicIdeas,
  getYouTubeSuggestions,
  scoreTopicRelevance,
  getSeedKeywords,
  NICHE_SEED_KEYWORDS,
};
