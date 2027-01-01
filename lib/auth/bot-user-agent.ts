// Cheap first filter for obvious automated clients. Link-preview fetchers are
// listed separately so public pages can still unfurl.

const LINK_PREVIEW_MARKERS = [
  "facebookexternalhit",
  "facebot",
  "twitterbot",
  "slackbot",
  "linkedinbot",
  "discordbot",
  "whatsapp",
  "telegrambot",
  "skypeuripreview",
  "redditbot",
  "embedly",
  "quora link preview",
  "pinterest",
  "vkshare",
  "w3c_validator",
] as const;

const OBVIOUS_BOT_MARKERS = [
  "bot",
  "crawler",
  "spider",
  "crawl",
  "slurp",
  "curl/",
  "wget/",
  "python-requests",
  "python-urllib",
  "scrapy",
  "httpclient",
  "go-http-client",
  "java/",
  "libwww",
  "phantomjs",
  "headless",
  "selenium",
  "puppeteer",
  "playwright",
  "axios/",
  "node-fetch",
  "undici",
  "okhttp",
  "apache-httpclient",
] as const;

function normalizedUserAgent(userAgent: string | null | undefined): string {
  return userAgent?.trim().toLowerCase() ?? "";
}

export function isLinkPreviewFetcher(
  userAgent: string | null | undefined
): boolean {
  const value = normalizedUserAgent(userAgent);
  if (!value) {
    return false;
  }
  return LINK_PREVIEW_MARKERS.some((marker) => value.includes(marker));
}

export function isObviousBotUserAgent(
  userAgent: string | null | undefined
): boolean {
  const value = normalizedUserAgent(userAgent);
  if (!value) {
    return true;
  }
  if (isLinkPreviewFetcher(value)) {
    return true;
  }
  return OBVIOUS_BOT_MARKERS.some((marker) => value.includes(marker));
}
