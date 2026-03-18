/**
 * Reddit Content Discovery Engine
 * Auto-discovers trending stories from high-performing subreddits.
 * Uses Reddit's JSON API (no auth needed for reading public posts).
 */

const NICHE_SUBREDDITS = {
  "personal-finance": [
    "personalfinance",
    "financialindependence",
    "investing",
    "stocks",
    "CreditCards",
    "povertyfinance",
    "Fire",
  ],
  "true-crime": [
    "TrueCrime",
    "UnresolvedMysteries",
    "TrueCrimeDiscussion",
    "mysteriesoftheworld",
  ],
  motivation: [
    "GetMotivated",
    "selfimprovement",
    "DecidingToBeBetter",
    "productivity",
    "Stoicism",
  ],
  technology: [
    "technology",
    "Futurology",
    "artificial",
    "MachineLearning",
    "gadgets",
  ],
  horror: ["nosleep", "creepypasta", "LetsNotMeet", "shortscarystories", "Paranormal"],
  education: [
    "explainlikeimfive",
    "todayilearned",
    "AskScience",
    "AskHistorians",
    "YouShouldKnow",
  ],
  drama: [
    "AmItheAsshole",
    "TrueOffMyChest",
    "tifu",
    "MaliciousCompliance",
    "ProRevenge",
    "BestofRedditorUpdates",
  ],
  "ai-tools": [
    "ChatGPT",
    "artificial",
    "StableDiffusion",
    "singularity",
    "LocalLLaMA",
  ],
};

const TIME_FILTERS = ["day", "week", "month"];
const MIN_UPVOTES = 500;
const MIN_COMMENT_RATIO = 0.1; // comments/upvotes - higher = more engaging

async function fetchSubredditPosts(subreddit, timeFilter = "week", limit = 25) {
  const url = `https://www.reddit.com/r/${subreddit}/top.json?t=${timeFilter}&limit=${limit}`;

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "FacelessYT/1.0 (Content Research Bot)" },
    });

    if (!response.ok) {
      console.warn(`Reddit API returned ${response.status} for r/${subreddit}`);
      return [];
    }

    const data = await response.json();
    return (data?.data?.children || []).map((child) => ({
      id: child.data.id,
      subreddit: child.data.subreddit,
      title: child.data.title,
      selftext: child.data.selftext || "",
      url: `https://reddit.com${child.data.permalink}`,
      score: child.data.score,
      numComments: child.data.num_comments,
      createdUtc: child.data.created_utc,
      author: child.data.author,
      isNsfw: child.data.over_18,
    }));
  } catch (error) {
    console.error(`Error fetching r/${subreddit}:`, error.message);
    return [];
  }
}

function scorePost(post) {
  let score = 0;

  // Upvote score (logarithmic - 1000 upvotes = 30pts, 10000 = 40pts)
  score += Math.min(Math.log10(Math.max(post.score, 1)) * 10, 50);

  // Engagement ratio (comments/upvotes)
  const engagementRatio = post.numComments / Math.max(post.score, 1);
  score += Math.min(engagementRatio * 100, 25);

  // Title quality - longer titles with questions/numbers tend to perform better
  if (post.title.includes("?")) score += 5;
  if (/\d+/.test(post.title)) score += 3;
  if (post.title.length > 40 && post.title.length < 100) score += 5;

  // Content length - longer stories = more video material
  const wordCount = post.selftext.split(/\s+/).length;
  if (wordCount > 200) score += 10;
  if (wordCount > 500) score += 5;

  // Recency bonus
  const ageHours = (Date.now() / 1000 - post.createdUtc) / 3600;
  if (ageHours < 24) score += 10;
  else if (ageHours < 72) score += 5;

  return Math.round(Math.min(score, 100));
}

async function discoverContent(niche, options = {}) {
  const {
    timeFilter = "week",
    limit = 25,
    minScore = MIN_UPVOTES,
  } = options;

  const subreddits = NICHE_SUBREDDITS[niche] || NICHE_SUBREDDITS["drama"];
  const allPosts = [];

  // Fetch from all subreddits in parallel
  const results = await Promise.allSettled(
    subreddits.map((sub) => fetchSubredditPosts(sub, timeFilter, limit))
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      allPosts.push(...result.value);
    }
  }

  // Filter and score
  const scoredPosts = allPosts
    .filter((post) => !post.isNsfw && post.score >= minScore)
    .map((post) => ({
      ...post,
      interestScore: scorePost(post),
    }))
    .sort((a, b) => b.interestScore - a.interestScore);

  return scoredPosts;
}

function getSubredditsForNiche(niche) {
  return NICHE_SUBREDDITS[niche] || [];
}

function getAllNiches() {
  return Object.keys(NICHE_SUBREDDITS);
}

module.exports = {
  discoverContent,
  fetchSubredditPosts,
  scorePost,
  getSubredditsForNiche,
  getAllNiches,
  NICHE_SUBREDDITS,
};
