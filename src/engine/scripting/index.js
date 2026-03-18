/**
 * Script Generation Engine
 * Uses OpenAI GPT-4 to generate viral YouTube scripts following
 * the proven Hook → Problem → Story → Climax → CTA formula.
 */

const { OpenAI } = require("openai");

function getClient() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const NICHE_TONE_MAP = {
  "personal-finance": {
    tone: "authoritative yet approachable, like a smart friend explaining money",
    style: "Use specific dollar amounts, percentages, and real examples. Reference studies and data.",
  },
  "true-crime": {
    tone: "suspenseful and dramatic, like a detective telling a case",
    style: "Build tension slowly. Use short punchy sentences for dramatic moments. End sections with cliffhangers.",
  },
  motivation: {
    tone: "empowering and energetic, like a coach giving a halftime speech",
    style: "Use powerful metaphors, rhetorical questions, and call the viewer to action.",
  },
  technology: {
    tone: "excited and knowledgeable, like a tech-savvy friend sharing discoveries",
    style: "Explain complex things simply. Use analogies. Show practical applications.",
  },
  horror: {
    tone: "eerie and unsettling, building dread with every sentence",
    style: "Use sensory details. Short paragraphs. Let silence do the work. Build atmosphere.",
  },
  education: {
    tone: "curious and engaging, like a favorite teacher",
    style: "Ask questions, then answer them. Use the Feynman technique. Make abstract concrete.",
  },
  drama: {
    tone: "conversational and reactive, like telling a friend about something wild",
    style: "React to the story. Take sides. Ask rhetorical questions. Use humor.",
  },
  "ai-tools": {
    tone: "practical and hands-on, like a tutorial from someone who actually uses the tools",
    style: "Be specific about steps. Show results. Compare options honestly.",
  },
};

/**
 * Generate a full YouTube script from a content idea.
 */
async function generateScript(contentIdea, channel, options = {}) {
  const client = getClient();
  const niche = channel.niche || "education";
  const nicheConfig = NICHE_TONE_MAP[niche] || NICHE_TONE_MAP["education"];
  const targetWords = options.targetWords || parseInt(process.env.MIN_SCRIPT_WORDS) || 1200;
  const videoType = options.videoType || "long_form";

  const systemPrompt = `You are an elite YouTube scriptwriter who has written scripts for channels with 10M+ subscribers. You specialize in faceless YouTube content in the ${niche} niche.

Your scripts consistently achieve 60%+ average view duration because you follow these rules:
1. HOOK in the first 10 seconds — shocking stat, bold claim, or irresistible question
2. OPEN LOOP immediately — create a question that won't be answered until the end
3. Use "But... Therefore..." transitions, NEVER "And then..."
4. Pattern interrupt every 60-90 seconds with a mini-hook ("But here's where it gets crazy...")
5. Use specific numbers and data (not "a lot of money" but "$47,000 in 3 months")
6. End every section with a reason to keep watching
7. Close with a strong CTA that feels natural, not forced

Tone: ${nicheConfig.tone}
Style: ${nicheConfig.style}

Format your script with these markers:
[HOOK] - The opening hook (first 10-15 seconds)
[INTRO] - Brief context setup
[SECTION 1] through [SECTION N] - Main content sections
[CLIMAX] - The payoff / most valuable insight
[CTA] - Call to action (subscribe, like, comment prompt)

Also include visual cues in brackets like:
(show chart of...) (cut to footage of...) (text overlay: "key stat") (b-roll: topic)

Write approximately ${targetWords} words.`;

  const userPrompt = videoType === "short"
    ? `Write a YouTube Short script (under 150 words, under 60 seconds) about:

Title: ${contentIdea.title}
${contentIdea.rawContent ? `Source material: ${contentIdea.rawContent.substring(0, 1000)}` : ""}

Make it punchy, one continuous hook. Every second counts.`
    : `Write a complete YouTube script for this video:

Title: ${contentIdea.title}
${contentIdea.rawContent ? `Source material:\n${contentIdea.rawContent.substring(0, 3000)}` : ""}

Target audience: ${channel.target_audience || "general audience"}
Target length: ~${targetWords} words (${Math.round(targetWords / 150)} minutes when spoken)

Remember: The hook must be IRRESISTIBLE. Open with the most compelling part of this story/topic.`;

  const completion = await client.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.8,
    max_tokens: 4000,
  });

  const scriptText = completion.choices[0].message.content;
  const wordCount = scriptText.split(/\s+/).length;

  // Extract the hook for thumbnail/title optimization
  const hookMatch = scriptText.match(/\[HOOK\]([\s\S]*?)(?:\[INTRO\]|\[SECTION)/);
  const hook = hookMatch ? hookMatch[1].trim() : scriptText.substring(0, 200);

  return {
    script: scriptText,
    wordCount,
    hook,
    estimatedDurationSeconds: Math.round((wordCount / 150) * 60),
    model: "gpt-4o",
    tokensUsed: completion.usage?.total_tokens || 0,
  };
}

/**
 * Generate SEO-optimized title, description, and tags.
 */
async function generateSEO(videoTitle, script, niche) {
  const client = getClient();

  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a YouTube SEO expert. Generate optimized metadata for faceless ${niche} videos.

Return a JSON object with:
- "title": SEO title under 60 chars, includes primary keyword, creates curiosity gap
- "description": 200+ word description with keywords in first 2 lines, timestamps, and relevant hashtags
- "tags": Array of 15 relevant tags, mix of broad and specific
- "category": YouTube category name

Use power words: "Secret", "Ultimate", "Proven", "Shocking" where appropriate.
Make the title irresistible to click while delivering on the promise.`,
      },
      {
        role: "user",
        content: `Video title: ${videoTitle}\n\nScript excerpt (first 500 words):\n${script.substring(0, 2000)}`,
      },
    ],
    temperature: 0.7,
    response_format: { type: "json_object" },
  });

  try {
    return JSON.parse(completion.choices[0].message.content);
  } catch {
    return {
      title: videoTitle,
      description: script.substring(0, 500),
      tags: [],
      category: "Education",
    };
  }
}

/**
 * Generate multiple title options for A/B testing.
 */
async function generateTitleOptions(topic, niche, count = 5) {
  const client = getClient();

  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `Generate ${count} YouTube title options for a faceless ${niche} channel. Each title should:
- Be under 60 characters
- Create a curiosity gap
- Include a power word
- Make people NEED to click

Return as a JSON object with "titles" array, each item having "title" and "style" (e.g., "curiosity", "number", "emotional", "controversial", "how-to").`,
      },
      { role: "user", content: `Topic: ${topic}` },
    ],
    temperature: 0.9,
    response_format: { type: "json_object" },
  });

  try {
    return JSON.parse(completion.choices[0].message.content).titles;
  } catch {
    return [{ title: topic, style: "default" }];
  }
}

module.exports = {
  generateScript,
  generateSEO,
  generateTitleOptions,
};
