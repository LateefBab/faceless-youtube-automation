#!/usr/bin/env node
/**
 * Initialize the database and seed with a default channel.
 * Run: npm run db:init
 */
const { getDb, createChannel } = require("./index");

console.log("Initializing database...");

const db = getDb();
console.log("Schema created successfully.");

// Seed a default channel if none exists
const existing = db.prepare("SELECT COUNT(*) as count FROM channels").get();
if (existing.count === 0) {
  const channel = createChannel({
    name: "AI Wealth Builder",
    niche: "personal-finance",
    description:
      "Personal finance tips, investing strategies, and money-making ideas powered by AI research and data.",
    targetAudience:
      "18-45 year olds interested in building wealth, passive income, and financial literacy",
    tone: "conversational",
  });
  console.log(`Default channel created: ${channel.name} (${channel.id})`);
} else {
  console.log(`Database already has ${existing.count} channel(s).`);
}

console.log("Database initialization complete.");
