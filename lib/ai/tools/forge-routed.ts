import { type ToolSet, tool } from "ai";
import { z } from "zod";
import { withForgeCharge } from "@/lib/forge/charge";
import { downloadsOf } from "@/lib/forge/result";
import { call, clip, publicErrorBody, type Reply } from "@/lib/forge/sdk";

// Typed tools for the gateway's routed capabilities. Each one mirrors a contract
// in the gateway's catalog: its identity groups (which fields name the subject),
// its filters and its output. The gateway picks the provider, falls back when one
// misses, and bills only the answer it returns.

const MAX_COST_USD = 5;
const DEFAULT_MAX_COST_USD = 0.5;

type Kind = "string" | "integer" | "boolean" | "strings";

type Field = { kind: Kind; help: string; required?: boolean };

type RoutedSpec = {
  name: string;
  contract: string;
  // A provider's own catalog id, for a tool the gateway does not route. Called as given,
  // instead of as treg.<contract>. Only set for ids verified in the catalog.
  catalogId?: string;
  // Sent as a GET with the inputs as the query string, not as a JSON body.
  query?: boolean;
  summary: string;
  fields: Record<string, Field>;
  // Each group names fields that together identify the subject. One complete group is required.
  anyOf?: string[][];
  // Adds X-Treg-Route-Verify on calls that support it, so each hit is checked in the same call.
  verify?: boolean;
  // Lets the caller ask for strict filtering (a place, a domain or a site:
  // operator). Rows that do not match are then dropped by the gateway.
  strict?: boolean;
  // Lets the caller drop hits whose address is not on the company's own domain
  // (such as a former employer's address).
  domainMatch?: boolean;
  // Lets the caller ask for ad-audience hashes (LinkedIn, Meta, Google) of the
  // address, at no extra charge.
  adHashes?: boolean;
};

const s = (help: string, required?: boolean): Field => ({
  help,
  kind: "string",
  required,
});
const n = (help: string): Field => ({ help, kind: "integer" });
const strs = (help: string, required?: boolean): Field => ({
  help,
  kind: "strings",
  required,
});

const LINKEDIN_URL = "LinkedIn profile URL.";
const DOMAIN = "Company domain, such as acme.com.";
const COUNTRY = "Two-letter country code, such as US or GB.";
const LANGUAGE = "Language code, such as en.";
const LIMIT = "Most rows to return.";
const CURSOR = "The next_cursor from the previous page.";

export const ROUTED: RoutedSpec[] = [
  // Social search: X posts. Routed capability x.search.posts, documented in Treg's skill guide,
  // which says to put the recency and likes filters inside q.
  {
    contract: "x.search.posts",
    fields: {
      q: s(
        "Search words. For recent posts with a minimum number of likes, add since_time: and min_faves: inside q.",
        true
      ),
    },
    name: "searchXPosts",
    summary:
      "Search X posts by words, to see what people are saying about a topic, brand or product, and how many likes each post has.",
  },
  // Ads by company domain: Google ads. Catalog id adyntel.google.ads.transparency. The company
  // domain input is confirmed by the provider's own docs.
  {
    catalogId: "adyntel.google.ads.transparency",
    contract: "adyntel.google.ads.transparency",
    fields: {
      company_domain: s(
        "The company's domain, such as competitor.com, without https:// or www.",
        true
      ),
    },
    name: "searchGoogleAds",
    summary:
      "Find the Google ads a company is running now: search, image and video ads, with their text and advertiser. Use it for competitor research on Google.",
  },
  // Ads by company domain: TikTok brand ads. Catalog id adyntel.tiktok-ads.library.search.company.
  {
    catalogId: "adyntel.tiktok-ads.library.search.company",
    contract: "adyntel.tiktok-ads.library.search.company",
    fields: {
      company_domain: s(
        "The company's domain, such as competitor.com, without https:// or www.",
        true
      ),
      influencer_ads: {
        help: "Also include the creators' sponsored ads. Costs one extra credit.",
        kind: "boolean",
      },
    },
    name: "searchTikTokAds",
    summary:
      "Find the TikTok brand ads a company is running, with optional creator ads. Use it for competitor research on TikTok.",
  },
  // Ads by keyword: LinkedIn ads. Catalog id adyntel.linkedin.search.ads.keyword. The keyword
  // and country inputs follow the same shape as the verified Meta ad search.
  {
    catalogId: "adyntel.linkedin.search.ads.keyword",
    contract: "adyntel.linkedin.search.ads.keyword",
    fields: {
      country_code: s("Limit to one country, as a two-letter code such as US."),
      keyword: s("Search words, such as a topic, product or offer.", true),
    },
    name: "searchLinkedInAds",
    summary:
      "Search LinkedIn ads running now, by keyword and optionally by country. Use it to see which companies are advertising on a topic.",
  },
  // Reddit search posts. Catalog id scrapecreators.reddit.search.posts, sent as a GET. Its query
  // input is confirmed by the provider's docs; sort and timeframe values are the documented ones.
  {
    catalogId: "scrapecreators.reddit.search.posts",
    contract: "scrapecreators.reddit.search.posts",
    fields: {
      query: s("Search words, such as a product, brand or question.", true),
      sort: s(
        "Order: relevance, new, top or comment_count. Default relevance."
      ),
      timeframe: s("Time window: all, day, week, month or year."),
    },
    name: "searchRedditPosts",
    query: true,
    summary:
      "Search Reddit posts by words, to see what people are discussing, recommending or complaining about.",
  },
  // Social search: videos by topic. Catalog id treg.tiktok.search.videos, verified.
  {
    contract: "tiktok.search.videos",
    fields: {
      q: s("Search words, such as a topic or a product.", true),
    },
    name: "searchTikTokVideos",
    summary:
      "Search TikTok videos by topic. Returns the videos with their creators and engagement, to see what is being posted in a field and what gets attention.",
  },
  // Ads: Facebook and Instagram ads running now. Catalog id adyntel.meta-ads.library.search,
  // verified with the POST body keyword + country_code.
  {
    catalogId: "adyntel.meta-ads.library.search",
    contract: "adyntel.meta-ads.library.search",
    fields: {
      country_code: s(COUNTRY),
      keyword: s("Search words, such as a brand, product or offer.", true),
    },
    name: "searchMetaAds",
    summary:
      "Search Facebook and Instagram ads running now, by keyword and country. Returns the advertiser's page and the ad text, for competitor ad research.",
  },
  // People: finding and verifying email
  {
    adHashes: true,
    anyOf: [
      ["full_name", "domain"],
      ["first_name", "last_name", "domain"],
      ["linkedin_url"],
      ["linkedin_handle"],
    ],
    contract: "people.email.find",
    domainMatch: true,
    fields: {
      domain: s(DOMAIN),
      first_name: s("First name."),
      full_name: s("Full name, such as Jane Smith."),
      last_name: s("Last name."),
      linkedin_handle: s("LinkedIn handle without the URL."),
      linkedin_url: s(LINKEDIN_URL),
    },
    name: "findWorkEmail",
    summary:
      "Find a person's work email from their name and company domain, or from their LinkedIn profile. The result is the provider's best match, not a confirmed address. Set verify to check each hit in the same call, and read the verdict before anyone sends to it.",
    verify: true,
  },
  {
    anyOf: [["linkedin_url"], ["linkedin_handle"], ["email"]],
    contract: "people.email.find.personal",
    fields: {
      email: s("A known email, to find the personal address linked to it."),
      linkedin_handle: s("LinkedIn handle without the URL."),
      linkedin_url: s(LINKEDIN_URL),
    },
    name: "findPersonalEmail",
    summary:
      "Find a person's personal email from their LinkedIn profile or a known email. The result is the provider's best match. Verify it before anyone sends to it.",
    verify: true,
  },
  {
    contract: "people.email.verify",
    fields: { email: s("The email address to check.", true) },
    name: "verifyEmail",
    summary:
      "Check whether an email address is deliverable. Returns valid, a status such as valid, invalid, catch_all, risky or unknown, and a score. Verify every address before it is sent to, including addresses from a company search.",
  },
  // People: phone numbers
  {
    anyOf: [
      ["full_name", "domain"],
      ["first_name", "last_name", "domain"],
      ["linkedin_url"],
      ["linkedin_handle"],
      ["email"],
    ],
    contract: "people.phone.find",
    fields: {
      domain: s(DOMAIN),
      email: s("A known email for the person."),
      first_name: s("First name."),
      full_name: s("Full name."),
      last_name: s("Last name."),
      linkedin_handle: s("LinkedIn handle without the URL."),
      linkedin_url: s(LINKEDIN_URL),
    },
    name: "findPhoneNumber",
    summary:
      "Find a person's phone number from their LinkedIn profile, email, or name and company domain. The result is the provider's best match, not a confirmed number. Set verify to check the line is live in the same call.",
    verify: true,
  },
  {
    contract: "people.phone.verify",
    fields: {
      country_code: s(COUNTRY),
      phone: s(
        "The phone number to check, ideally in international format.",
        true
      ),
    },
    name: "verifyPhoneNumber",
    summary:
      "Check whether a phone number is valid and returns its line type, carrier and country. Use it before calling or texting a number from a search.",
  },
  {
    contract: "people.phone.live",
    fields: { phone: s("The phone number to check.", true) },
    name: "checkPhoneLive",
    summary:
      "Check whether a phone number is live right now, its current network, and whether it has been ported. A live line does not show whose number it is.",
  },
  {
    contract: "people.contact.verify",
    fields: {
      full_name: s("The name the number should belong to.", true),
      phone: s("The phone number to check against that name.", true),
    },
    name: "verifyPhoneOwner",
    summary:
      "Check whether a phone number belongs to a named person, with a name match, a contact grade and an activity score. Use it before attributing a found number to someone.",
  },
  {
    contract: "people.contact.get",
    fields: { linkedin_url: s(LINKEDIN_URL, true) },
    name: "getPersonContacts",
    summary:
      "List the contact details (emails and count) known for a LinkedIn profile.",
  },
  // People: profiles and search
  {
    anyOf: [
      ["email"],
      ["linkedin_url"],
      ["linkedin_handle"],
      ["full_name", "domain"],
      ["first_name", "last_name", "domain"],
    ],
    contract: "people.enrich",
    fields: {
      domain: s(DOMAIN),
      email: s("A known work email."),
      first_name: s("First name."),
      full_name: s("Full name."),
      last_name: s("Last name."),
      linkedin_handle: s("LinkedIn handle without the URL."),
      linkedin_url: s(LINKEDIN_URL),
    },
    name: "enrichPerson",
    summary:
      "Enrich a person with their title, company, company domain, location and LinkedIn URL, from an email, LinkedIn profile, or name and company domain.",
  },
  {
    anyOf: [["email"]],
    contract: "people.identity.resolve",
    fields: { email: s("The email to resolve.", true) },
    name: "resolvePersonFromEmail",
    summary: "Find the LinkedIn profile and full name behind an email address.",
  },
  {
    anyOf: [
      ["q"],
      ["company_domain"],
      ["title", "company_domain"],
      ["title"],
      ["full_name"],
    ],
    contract: "people.search",
    fields: {
      company_domain: s(DOMAIN),
      country: s(COUNTRY),
      cursor: s(CURSOR),
      full_name: s("Full name to search for."),
      keywords: strs("Keywords the person's profile should contain."),
      limit: n(LIMIT),
      location: s("City, region or country, such as Berlin or Ghana."),
      q: s("Free-text search across people, such as 'head of growth fintech'."),
      title: s("Job title, such as Head of Sales."),
    },
    name: "findPeople",
    strict: true,
    summary:
      "Search people by job title, company domain, location, keywords or name. Returns matching profiles and a next_cursor for more. Verify the addresses you find before outreach.",
  },
  {
    anyOf: [["company_domain", "title"], ["company_domain"], ["title"]],
    contract: "people.search.count",
    fields: {
      company_domain: strs("Company domains to count people at."),
      title: strs("Job titles to count."),
    },
    name: "countPeople",
    summary:
      "Count how many people match a set of company domains and job titles, without returning them. Use it to size a list before a paid search.",
  },
  // Companies
  {
    anyOf: [
      ["domain"],
      ["website"],
      ["name"],
      ["linkedin_url"],
      ["linkedin_handle"],
      ["email"],
    ],
    contract: "companies.enrich",
    fields: {
      domain: s(DOMAIN),
      email: s("A work email at the company."),
      linkedin_handle: s("LinkedIn company handle."),
      linkedin_url: s("LinkedIn company URL."),
      name: s("Company name."),
      website: s("Company website URL."),
    },
    name: "enrichCompany",
    summary:
      "Enrich a company with its description, industry, employee count, founding year, location, domain and LinkedIn URL.",
  },
  {
    contract: "companies.similar",
    fields: { domain: s(DOMAIN, true) },
    name: "findSimilarCompanies",
    summary: "Find companies similar to the company at a domain.",
  },
  {
    anyOf: [["q"], ["name"], ["industry"], ["technology"], ["domain"]],
    contract: "companies.search",
    fields: {
      country: s(COUNTRY),
      cursor: s(CURSOR),
      domain: s(DOMAIN),
      industry: s("Industry, such as financial technology."),
      limit: n(LIMIT),
      name: s("Company name."),
      q: s("Free-text search across companies."),
      technology: s("A technology the company uses, such as Stripe."),
    },
    name: "searchCompanies",
    summary:
      "Search companies by industry, technology used, name or free text. Returns matching companies and a next_cursor for more.",
  },
  {
    contract: "companies.emails.list",
    fields: { domain: s(DOMAIN, true) },
    name: "listCompanyEmails",
    summary:
      "List the email addresses found at a company domain. Each address is an unconfirmed directory entry: verify it before anyone sends to it.",
  },
  {
    anyOf: [["ats", "board"], ["domain"], ["name"]],
    contract: "companies.jobs",
    fields: {
      ats: s("Applicant tracking system, such as greenhouse, lever or ashby."),
      board: s("The company's job board name in that system."),
      country: s(COUNTRY),
      domain: s(DOMAIN),
      limit: n(LIMIT),
      location: s("Job location."),
      name: s("Company name."),
      posted_within_days: n("Only jobs posted in this many days."),
      remote: { help: "Only remote jobs.", kind: "boolean" },
    },
    name: "findCompanyJobs",
    summary:
      "List a company's open job postings, from its domain, name or applicant tracking board. Filter by location, remote or how recently they were posted.",
  },
  {
    contract: "companies.news",
    fields: {
      domain: s(DOMAIN, true),
      limit: n(LIMIT),
    },
    name: "getCompanyNews",
    summary: "Get recent news articles about a company, from its domain.",
  },
  // SEO and search data
  {
    contract: "google.keywords.volume",
    fields: {
      country: s(COUNTRY),
      keywords: strs(
        "Keywords to measure, such as 'payment gateway ghana'.",
        true
      ),
      language: s(LANGUAGE),
    },
    name: "getKeywordVolume",
    summary:
      "Get monthly search volume, competition and related data for a list of keywords from Google.",
  },
  {
    contract: "google.keywords.ideas",
    fields: {
      country: s(COUNTRY),
      keyword: s("A seed keyword to expand into related keyword ideas.", true),
      language: s(LANGUAGE),
      limit: n(LIMIT),
    },
    name: "getKeywordIdeas",
    summary:
      "Expand one seed keyword into related keyword ideas with their search volume.",
  },
  {
    contract: "google.keywords.trends",
    fields: {
      country: s(COUNTRY),
      keywords: strs("Keywords to compare over time.", true),
    },
    name: "getKeywordTrends",
    summary:
      "Get search-interest trends over time for a list of keywords from Google.",
  },
  {
    contract: "google.serp.organic",
    fields: {
      ai_overview: {
        help: "Include the AI overview when Google shows one.",
        kind: "boolean",
      },
      country: s(COUNTRY),
      language: s(LANGUAGE),
      limit: n(LIMIT),
      q: s("The search query, exactly as a user would type it.", true),
    },
    name: "searchGoogle",
    strict: true,
    summary:
      "Get Google's organic search results for a query, with the ranking of each result. Use it to see who ranks for a term.",
  },
  {
    contract: "google.serp.maps",
    fields: {
      country: s(COUNTRY),
      language: s(LANGUAGE),
      q: s("A place search, such as 'dental clinic Accra'.", true),
    },
    name: "searchGoogleMaps",
    summary:
      "Start here for any list of local businesses in a place, such as plumbers in Sydney or dentists in Accra. It returns each business's name, address, rating and review count. Use the other tools afterwards to check each one's phone, social pages, reviews and ads. Do not use people search for local business lists.",
  },
  {
    contract: "google.serp.news",
    fields: {
      country: s(COUNTRY),
      language: s(LANGUAGE),
      limit: n(LIMIT),
      q: s("The news query.", true),
    },
    name: "searchGoogleNews",
    summary:
      "Get Google News results for a query: headlines, publishers and dates. Use it to see how a topic or company is covered in the press.",
  },
  {
    contract: "google.serp.local",
    fields: {
      country: s(COUNTRY),
      language: s(LANGUAGE),
      q: s("The local search query.", true),
    },
    name: "searchGoogleLocal",
    summary:
      "Get Google local results for a query, such as businesses near a place.",
  },
  {
    contract: "bing.serp.organic",
    fields: {
      country: s(COUNTRY),
      language: s(LANGUAGE),
      q: s("The search query.", true),
    },
    name: "searchBing",
    summary:
      "Get Bing's organic search results for a query, with the ranking of each result.",
  },
  {
    contract: "web.search",
    fields: {
      contents: {
        help: "Include the page contents of each result.",
        kind: "boolean",
      },
      limit: n(LIMIT),
      q: s("The search query.", true),
    },
    name: "searchWeb",
    strict: true,
    summary:
      "Search the open web and get matching pages with their titles, links and snippets. Use it to research a topic or find a source.",
  },
  {
    contract: "web.extract",
    fields: { url: s("The page URL to read.", true) },
    name: "extractWebPage",
    summary:
      "Read a web page and return its text and content. Use it to scrape a page the user names or a page a search found.",
  },
  {
    contract: "web.map",
    fields: {
      limit: n(LIMIT),
      q: s("Optional: only URLs about this topic."),
      url: s("The site to map.", true),
    },
    name: "mapWebsite",
    summary:
      "List the URLs of a website, optionally filtered to a topic. Use it to find the pages of a site before extracting them.",
  },
  {
    contract: "web.crawl",
    fields: {
      limit: n(LIMIT),
      url: s("The site to crawl from.", true),
    },
    name: "crawlWebsite",
    summary:
      "Crawl a website from a starting URL and return the content of its pages. Use it to read a whole site rather than one page.",
  },
  {
    contract: "web.backlinks.summary",
    fields: { target: s("A domain or URL to measure.", true) },
    name: "getBacklinkSummary",
    summary:
      "Get the backlink and referring-domain counts for a domain or URL. Use it for SEO authority checks.",
  },
  {
    contract: "web.backlinks.list",
    fields: {
      cursor: s(CURSOR),
      limit: n(LIMIT),
      target: s("A domain or URL whose backlinks to list.", true),
    },
    name: "listBacklinks",
    summary:
      "List the pages that link to a domain or URL, with the anchor text. Use it to find link-building sources.",
  },
  {
    contract: "web.url.metrics",
    fields: { target: s("A domain or URL to measure.", true) },
    name: "getUrlMetrics",
    summary:
      "Get SEO authority metrics for a domain or URL, such as domain rating and organic traffic estimates.",
  },
  {
    contract: "web.answer",
    fields: { q: s("A question to answer from the web, with sources.", true) },
    name: "answerFromWeb",
    summary:
      "Answer a question from current web sources and return the answer with the sources it used.",
  },
  {
    contract: "ai-search.perplexity.answer",
    fields: {
      country: s(COUNTRY),
      prompt: s("The prompt to send to the answer engine.", true),
    },
    name: "askAnswerEngine",
    summary:
      "Ask an AI answer engine a question and get its answer with sources. Use it to see how AI search describes a brand or topic.",
  },
  // Social profiles
  {
    anyOf: [["username"], ["user_id"], ["sec_uid"]],
    contract: "tiktok.user.profile",
    fields: {
      sec_uid: s("TikTok secondary user id."),
      user_id: s("TikTok user id."),
      username: s("TikTok username, without the @."),
    },
    name: "getTikTokProfile",
    summary:
      "Get a TikTok profile: followers, following, likes, video count, verification and biography.",
  },
  {
    anyOf: [["username"], ["user_id"]],
    contract: "instagram.user.profile",
    fields: {
      user_id: s("Instagram user id."),
      username: s("Instagram username, without the @."),
    },
    name: "getInstagramProfile",
    summary:
      "Get an Instagram profile: followers, following, post count, verification, privacy and biography.",
  },
  {
    contract: "youtube.channel.profile",
    fields: { channel_id: s("The YouTube channel id.", true) },
    name: "getYouTubeChannel",
    summary:
      "Get a YouTube channel: name, handle, description, subscriber count, video count and country.",
  },
  {
    contract: "reddit.subreddit.posts",
    fields: {
      cursor: s(CURSOR),
      subreddit: s("The subreddit name, without r/.", true),
    },
    name: "getSubredditPosts",
    summary:
      "List the posts in a subreddit. Use it to read what a community is discussing.",
  },
  {
    anyOf: [["linkedin_url"], ["linkedin_handle"]],
    contract: "linkedin.user.profile",
    fields: {
      linkedin_handle: s("LinkedIn handle without the URL."),
      linkedin_url: s(LINKEDIN_URL),
    },
    name: "getLinkedInProfile",
    summary:
      "Get a LinkedIn person profile: name, headline, location, followers, connections and about section.",
  },
  {
    anyOf: [["linkedin_url"], ["linkedin_handle"]],
    contract: "linkedin.company.profile",
    fields: {
      linkedin_handle: s("LinkedIn company handle."),
      linkedin_url: s("LinkedIn company URL."),
    },
    name: "getLinkedInCompany",
    summary:
      "Get a LinkedIn company profile: name, description, website, followers, industry, size and location.",
  },
  {
    anyOf: [["full_name"], ["first_name", "last_name"], ["q"]],
    contract: "linkedin.search.people",
    fields: {
      first_name: s("First name."),
      full_name: s("Full name."),
      last_name: s("Last name."),
      q: s("Free-text search across LinkedIn people."),
      title: s("Job title filter."),
    },
    name: "searchLinkedInPeople",
    summary:
      "Search LinkedIn people by name or free text, with an optional job title filter.",
  },
];

function fieldSchema(field: Field) {
  let schema: z.ZodType;
  switch (field.kind) {
    case "string":
      schema = z.string().min(1).max(2000);
      break;
    case "integer":
      schema = z.number().int().min(1).max(1000);
      break;
    case "boolean":
      schema = z.boolean();
      break;
    case "strings":
      schema = z.array(z.string().min(1).max(500)).min(1).max(50);
      break;
    default:
      throw new Error("unknown field kind");
  }
  schema = schema.describe(field.help);
  return field.required ? schema : schema.optional();
}

function describeFailure(body: unknown): string {
  if (typeof body === "object" && body !== null) {
    const record = body as {
      detail?: { message?: string } | string;
      message?: string;
    };
    if (typeof record.message === "string") {
      return record.message;
    }
    if (typeof record.detail === "string") {
      return record.detail;
    }
    if (
      record.detail &&
      typeof record.detail === "object" &&
      record.detail.message
    ) {
      return record.detail.message;
    }
  }
  return typeof body === "string" ? body.slice(0, 500) : "The call failed.";
}

function answerOf(reply: Reply) {
  const body = reply.body as { output?: unknown; raw?: unknown } | undefined;
  if (!reply.ok) {
    return {
      error: describeFailure(publicErrorBody(reply)),
      guidance:
        reply.status === 451
          ? "This person opted out. Do not retry the same person with another provider."
          : undefined,
      refusedBy: reply.refusedBy,
      routedTool: reply.routedTool,
      status: reply.status,
    };
  }
  if (reply.asyncDescriptor) {
    return {
      callId: reply.callId,
      hint: "This is a running task. Use forgeWatchTask with the callId to get the result when it finishes.",
      pending: true,
      retryAfterSeconds: reply.asyncDescriptor.interval,
    };
  }
  return {
    cacheHit: reply.cacheHit || undefined,
    callId: reply.callId,
    downloads: downloadsOf(reply.body),
    optedOutRows: reply.optedOutRows ?? undefined,
    output: body?.output ?? null,
    raw: clip(body?.raw ?? null, 8000),
    resultState: reply.resultState,
    routedTool: reply.routedTool,
    routeVariant: reply.routeVariant,
    servedBy: reply.servedBy,
    servedVia: reply.servedVia,
    status: reply.status,
    upstreamFailed: reply.upstreamFailed,
  };
}

function routeHeaders(
  spec: RoutedSpec,
  input: Record<string, unknown>
): Record<string, string> | undefined {
  const headers: Record<string, string> = {};
  if (spec.verify && input.verify === true) {
    headers["X-Treg-Route-Verify"] = "true";
  }
  if (spec.strict && input.strictFilters === true) {
    headers["X-Treg-Route-Strict-Filters"] = "1";
  }
  if (spec.domainMatch && input.strictDomain === true) {
    headers["X-Treg-Route-Domain-Match"] = "strict";
  }
  if (spec.adHashes && input.adHashes === true) {
    headers["X-Treg-Route-Ad-Hashes"] = "true";
  }
  if (input.liveRefresh === true) {
    headers["Cache-Control"] = "no-cache";
  }
  return Object.keys(headers).length ? headers : undefined;
}

function buildTool(spec: RoutedSpec, userId: string) {
  const shape: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(spec.fields)) {
    shape[key] = fieldSchema(field);
  }
  if (spec.verify) {
    shape.verify = z
      .boolean()
      .optional()
      .describe(
        "Check each hit in the same call (its own small charge). Read the verdict before sending to the address or number."
      );
  }
  if (spec.domainMatch) {
    shape.strictDomain = z
      .boolean()
      .optional()
      .describe(
        "Keep only hits on the company's own domain. Use it when an off-domain address would be a mistake, such as a former employer."
      );
  }
  if (spec.adHashes) {
    shape.adHashes = z
      .boolean()
      .optional()
      .describe(
        "Also return the hashed address for LinkedIn, Meta and Google ad audiences, for matching a list in an ad platform."
      );
  }
  if (spec.strict) {
    shape.strictFilters = z
      .boolean()
      .optional()
      .describe(
        "Drop rows that do not match the place, domain or site filter in the query. Use it when the filter must hold exactly."
      );
  }
  shape.maxCostUsd = z
    .number()
    .positive()
    .max(MAX_COST_USD)
    .optional()
    .describe(
      `Most this call may cost the owner in USD. Defaults to $${DEFAULT_MAX_COST_USD.toFixed(2)}.`
    );
  shape.route = z
    .enum(["pro", "flash"])
    .optional()
    .describe(
      "pro is the default checked route. flash is the cheaper rough lookup."
    );
  shape.dailyFree = z
    .boolean()
    .optional()
    .describe("Use the catalog's daily free option when the tool offers one.");
  shape.liveRefresh = z
    .boolean()
    .optional()
    .describe("Force a live call instead of a cached answer.");

  const { anyOf } = spec;
  const base = z.object(shape);
  const schema = anyOf
    ? base.refine(
        (input: Record<string, unknown>) =>
          anyOf.some((group) => group.every((key) => input[key] !== undefined)),
        {
          message: `Give one of: ${anyOf.map((group) => group.join(" + ")).join("; ")}.`,
        }
      )
    : base;

  return tool({
    description: spec.summary,
    execute: async (input: Record<string, unknown>) => {
      const body: Record<string, unknown> = {};
      for (const key of Object.keys(spec.fields)) {
        if (input[key] !== undefined) {
          body[key] = input[key];
        }
      }
      try {
        const asked =
          typeof input.maxCostUsd === "number"
            ? input.maxCostUsd
            : DEFAULT_MAX_COST_USD;
        const credit = await withForgeCharge(
          userId,
          asked,
          (providerCapUsd) => {
            const route: "flash" | "pro" | undefined =
              input.route === "flash" || input.route === "pro"
                ? input.route
                : undefined;
            const options = {
              dailyFree: input.dailyFree === true,
              headers: routeHeaders(spec, input),
              liveRefresh: input.liveRefresh === true,
              maxCostUsd: providerCapUsd,
              route,
              userId,
            };
            return call(
              spec.catalogId ?? `treg.${spec.contract}`,
              spec.query
                ? {
                    ...options,
                    query: body as Record<
                      string,
                      string | number | boolean | undefined
                    >,
                  }
                : { ...options, body }
            );
          }
        );
        if (!credit.ok) {
          return { error: credit.error, ok: false, refused: true };
        }
        return answerOf(credit.value);
      } catch (error) {
        return {
          error: error instanceof Error ? error.message : "The call failed.",
        };
      }
    },
    inputSchema: schema as z.ZodObject<Record<string, z.ZodType>>,
  });
}

// What the typed tools cover, by area, so the agent knows what it can do with
// them before it searches. Built from the same list as the tools, so it stays true.
const AREAS: Record<string, string> = {
  adyntel: "Ads (Facebook and Instagram ads running now)",
  "ai-search": "AI answers with sources",
  bing: "Search and SEO (Bing results)",
  companies: "Companies, company contacts and jobs",
  google: "Search and SEO (Google results, keywords, maps, news)",
  instagram: "Social media profiles",
  people: "People and contact details (emails, phones, search)",
  reddit: "Social media posts (Reddit)",
  tiktok: "Social media (TikTok profiles and videos)",
  web: "Web pages, backlinks and page metrics (SEO)",
  youtube: "Social media channels (YouTube)",
};

export function forgeCapabilitiesReply() {
  const groups = new Map<string, { name: string; summary: string }[]>();
  for (const spec of ROUTED) {
    const area = AREAS[spec.contract.split(".")[0]] ?? "Other";
    const list = groups.get(area) ?? [];
    list.push({ name: spec.name, summary: spec.summary });
    groups.set(area, list);
  }
  return {
    areas: [...groups.entries()].map(([area, tools]) => ({ area, tools })),
    note: "Other external data and AI generation (video, image, voice, music) is in the wider catalog. Use forgeSearch to find it, forgeCall to run it, and forgeWatchTask for jobs that take a while.",
  };
}

export function createRoutedForgeTools(userId: string): ToolSet {
  return {
    ...(Object.fromEntries(
      ROUTED.map((spec) => [spec.name, buildTool(spec, userId)])
    ) as ToolSet),
    forgeCapabilities: tool({
      description:
        "List what the external data tools can do, grouped by area: search and SEO, companies and jobs, people and contacts, social media, and web pages. Call it when you are not sure which tool fits a job, before you search the catalog.",
      execute: async () => forgeCapabilitiesReply(),
      inputSchema: z.object({}),
    }),
  };
}
