import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_navigate = tool({
  description:
    "Navigate a chuskybrowser tab to a URL or use a search macro (@google_search, @youtube_search, etc.). Preferred over Chrome for sites with bot detection.",
  execute: async (input) => callChusky("chusky_navigate", input),
  inputSchema: z.object({
    macro: z
      .enum([
        "@google_search",
        "@youtube_search",
        "@amazon_search",
        "@reddit_search",
        "@wikipedia_search",
        "@twitter_search",
        "@yelp_search",
        "@spotify_search",
        "@netflix_search",
        "@linkedin_search",
        "@instagram_search",
        "@tiktok_search",
        "@twitch_search",
        "@bestbuy_search",
        "@indeed_search",
        "@booking_search",
        "@pubmed_search",
        "@zillow_search",
        "@npm_search",
        "@dockerhub_search",
        "@nhs_search",
        "@legislation_search",
        "@dailymed_search",
        "@huggingface_search",
        "@jsr_search",
        "@bing_news_search",
      ] as [string, ...string[]])
      .describe("Search macro (e.g., @google_search, @youtube_search)")
      .optional(),
    query: z.string().describe("Search query (when using macro)").optional(),
    tabId: z.string().describe("Tab identifier"),
    url: z.string().describe("URL to navigate to").optional(),
  }),
});
