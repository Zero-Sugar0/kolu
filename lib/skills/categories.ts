// Business categories for Jev skill routing. Jev sees only the category name
// and description, then the skill name and short description. Full skill
// bodies stay unloaded until a skill is chosen.

export type SkillCategory = {
  description: string;
  id: string;
  name: string;
};

export const SKILL_CATEGORIES: SkillCategory[] = [
  {
    description: "Email inboxes, sending, and mailbox tools.",
    id: "email",
    name: "Email",
  },
  {
    description: "Calendars, scheduling, and meeting times.",
    id: "calendar",
    name: "Calendar",
  },
  {
    description: "Customer records, pipelines, and CRM apps.",
    id: "crm",
    name: "CRM",
  },
  {
    description: "Prospecting, outreach, and sales engagement.",
    id: "sales",
    name: "Sales",
  },
  {
    description: "Campaigns, ads, content, and marketing automation.",
    id: "marketing",
    name: "Marketing",
  },
  {
    description: "Help desks, tickets, and customer support.",
    id: "support",
    name: "Support",
  },
  {
    description: "Payments, billing, cards, and money movement.",
    id: "finance",
    name: "Finance",
  },
  {
    description: "Books, invoices, and accounting apps.",
    id: "accounting",
    name: "Accounting",
  },
  {
    description: "People operations, payroll, and HR systems.",
    id: "hr",
    name: "HR",
  },
  {
    description: "Hiring pipelines and applicant tracking.",
    id: "recruiting",
    name: "Recruiting",
  },
  {
    description: "Tasks, projects, and work tracking.",
    id: "projects",
    name: "Projects",
  },
  {
    description: "Files, documents, spreadsheets, and e-sign.",
    id: "documents",
    name: "Documents",
  },
  {
    description: "Team chat and messaging apps.",
    id: "communication",
    name: "Communication",
  },
  {
    description: "Live meetings, notes, and meeting bots.",
    id: "meetings",
    name: "Meetings",
  },
  {
    description: "Phone systems, contact centers, and voice agents.",
    id: "voice",
    name: "Voice",
  },
  {
    description: "Social networks and public posting.",
    id: "social",
    name: "Social",
  },
  {
    description: "Stores, shipping, and commerce operations.",
    id: "ecommerce",
    name: "Ecommerce",
  },
  {
    description: "Product analytics, BI, and reporting.",
    id: "analytics",
    name: "Analytics",
  },
  {
    description: "Code, deploys, incidents, and developer tools.",
    id: "engineering",
    name: "Engineering",
  },
  {
    description: "Identity, secrets, and security tools.",
    id: "security",
    name: "Security",
  },
  {
    description: "Web research, search, and data catalogs.",
    id: "research",
    name: "Research",
  },
  {
    description: "Running the business day, tasks, and follow-ups.",
    id: "operations",
    name: "Operations",
  },
  {
    description: "Contracts, legal ops, and practice management.",
    id: "legal",
    name: "Legal",
  },
  {
    description: "Design, whiteboards, and site builders.",
    id: "design",
    name: "Design",
  },
  {
    description: "Databases, warehouses, and data platforms.",
    id: "data",
    name: "Data",
  },
  {
    description: "AI models, evals, and media generation.",
    id: "ai",
    name: "AI tools",
  },
  {
    description: "Skills that do not fit another business category.",
    id: "other",
    name: "Other",
  },
];

const CATEGORY_BY_ID = new Map(
  SKILL_CATEGORIES.map((category) => [category.id, category])
);

const EXPLICIT: Record<string, string> = {
  "agent-mail-instant": "email",
  "autopilot-leads": "sales",
  "business-operations": "operations",
  "calendar-and-reminders": "calendar",
  chuskybrowser: "research",
  "composio-apps": "operations",
  documents: "documents",
  "follow-ups": "operations",
  "google-calendar": "calendar",
  "google-docs": "documents",
  "google-drive": "documents",
  "google-meet": "meetings",
  "google-sheets": "documents",
  "google-slides": "documents",
  "knowledge-base": "operations",
  memory: "operations",
  "microsoft-teams": "communication",
  reach: "research",
  sandbox: "engineering",
  "tasks-and-plans": "operations",
  "yed-core": "operations",
};

const RULES: { category: string; pattern: RegExp }[] = [
  { category: "email", pattern: /(^|-)(gmail|outlook|mail|smtp|inbox)/ },
  {
    category: "calendar",
    pattern: /(calendar|calendly|^cal$|google-calendar)/,
  },
  {
    category: "crm",
    pattern:
      /(hubspot|salesforce|pipedrive|attio|copper|capsule|freshsales|salesflare|follow-up-boss|dynamics-365$|zoho$|close$)/,
  },
  {
    category: "sales",
    pattern:
      /(apollo|gong|instantly|lemlist|reply-io|smartlead|woodpecker|hunter|lusha|rocketreach|findymail|clearout|neverbounce|zerobounce|clay|outreach)/,
  },
  {
    category: "marketing",
    pattern:
      /(ads|mailchimp|klaviyo|buffer|beehiiv|brevo|customer-io|braze|iterable|omnisend|getresponse|constant-contact|^kit$|typefully|semrush|ahrefs|seo|analytics-instant)/,
  },
  {
    category: "support",
    pattern:
      /(zendesk|intercom|freshdesk|gorgias|help-scout|crisp|livechat|zoho-desk|re-amaze|^plain$|jira-service)/,
  },
  {
    category: "finance",
    pattern:
      /(stripe|paypal|square|ramp|brex|wise|plaid|paystack|razorpay|flutterwave|lemon-squeezy|gumroad|clover|maxio|recurly|tipalti|anrok|taxjar|quaderno)/,
  },
  {
    category: "accounting",
    pattern:
      /(quickbooks|xero|zoho-books|freshbooks|freeagent|sage|netsuite|holded|bexio|freee|rillet)/,
  },
  {
    category: "hr",
    pattern:
      /(bamboo|gusto|deel|hibob|personio|workday|trinet|^remote$|breathe-hr|smarthr|zoho-people|connecteam|deputy|7shifts)/,
  },
  {
    category: "recruiting",
    pattern: /(greenhouse|lever|ashby|workable|breezy|recruitee|zoho-recruit)/,
  },
  {
    category: "projects",
    pattern:
      /(asana|trello|monday|clickup|jira|linear|notion|basecamp|wrike|teamwork|smartsheet|airtable|coda|todoist|microsoft-planner|microsoft-to-do|google-tasks|height|shortcut)/,
  },
  {
    category: "documents",
    pattern:
      /(docs|drive|dropbox|box$|sharepoint|onedrive|docusign|pandadoc|pdf|excel|sheet|slides|word|onenote|notion|coda|confluence|gitbook|mintlify)/,
  },
  {
    category: "communication",
    pattern: /(slack|discord|telegram|whatsapp|google-chat|front$|teams)/,
  },
  {
    category: "meetings",
    pattern:
      /(zoom|meet|webex|fireflies|otter|fathom|grain|avoma|tldv|meetgeek|fellow|tactiq|recall)/,
  },
  {
    category: "voice",
    pattern:
      /(aircall|dialpad|ringcentral|twilio|bland|vapi|retell|8x8|amazon-connect|genesys|nextiva|goto|deepgram|assemblyai|elevenlabs)/,
  },
  {
    category: "social",
    pattern:
      /(linkedin|facebook|instagram|twitter|tiktok|reddit|youtube|product-hunt|spotify)/,
  },
  {
    category: "ecommerce",
    pattern:
      /(shopify|bigcommerce|printful|printify|shippo|shipstation|aftership|trackingmore|woocommerce|wix|squarespace)/,
  },
  {
    category: "analytics",
    pattern:
      /(analytics|mixpanel|amplitude|posthog|segment|metabase|tableau|power-bi|plausible|google-tag)/,
  },
  {
    category: "engineering",
    pattern:
      /(github|gitlab|bitbucket|vercel|docker|sentry|datadog|pagerduty|circleci|buildkite|azure-devops|cloudflare|railway|render|digitalocean|jira$|linear$|postman|launchdarkly|configcat|statsig|rootly|incident)/,
  },
  {
    category: "security",
    pattern:
      /(1password|auth0|crowdstrike|snyk|jumpcloud|doppler|infisical|okta|descope|workos|pingone|microsoft-entra|microsoft-defender|microsoft-intune|microsoft-sentinel|sophos|tailscale|virustotal|abuseipdb|greynoise|securitytrails|shodan|aikido)/,
  },
  {
    category: "research",
    pattern:
      /(^reach$|^forge$|exa|tavily|perplexity|brave-search|serpapi|firecrawl|apify|bright-data|people-data|fullenrich|google-maps|google-search)/,
  },
  {
    category: "operations",
    pattern:
      /(jobber|servicetitan|housecall|maintainx|procore|companycam|fleetio|optimoroute|process-street|safetyculture)/,
  },
  {
    category: "legal",
    pattern:
      /(ironclad|contractbook|clio|lawmatics|smokeball|documenso|docuseal|dropbox-sign|signnow|signeasy|esignatures|boldsign|fynk)/,
  },
  {
    category: "design",
    pattern:
      /(figma|canva|miro|mural|framer|webflow|gamma|storyblok|contentful|sanity|wordpress)/,
  },
  {
    category: "data",
    pattern:
      /(snowflake|databricks|bigquery|clickhouse|mongodb|supabase|neon|planetscale|prisma|turso|dbt|microsoft-fabric|pinecone)/,
  },
  {
    category: "ai",
    pattern:
      /(openai|gemini|mistral|hugging-face|replicate|langfuse|langsmith|braintrust|heygen|elevenlabs|notebooklm|mem0|cursor|devin|daytona|e2b|browserbase)/,
  },
];

export function skillCategoryInfo(id: string): SkillCategory {
  return (
    CATEGORY_BY_ID.get(id) ?? {
      description: "Skills that do not fit another business category.",
      id: "other",
      name: "Other",
    }
  );
}

export function categoryForSkill(name: string): string {
  const explicit = EXPLICIT[name];
  if (explicit) {
    return explicit;
  }
  const haystack = name.trim().toLowerCase();
  for (const rule of RULES) {
    if (rule.pattern.test(haystack)) {
      return rule.category;
    }
  }
  return "other";
}
