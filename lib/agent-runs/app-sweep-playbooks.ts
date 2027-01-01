// Category playbooks for connected-app check-in sweeps. New apps need no code:
// classify the toolkit, then follow the matching playbook. Hand-tuned sweeps
// may override a toolkit, but the generic path uses these entries.

export const SWEEP_CATEGORIES = [
  "email",
  "calendar",
  "tasks",
  "code",
  "crm",
  "payments",
  "esignature",
  "support",
  "ecommerce",
  "docs",
  "marketing",
  "other",
] as const;

export type SweepCategory = (typeof SWEEP_CATEGORIES)[number];

export type CategoryPlaybook = {
  aliases: string[];
  category: SweepCategory;
  lookFor: string[];
  proposedAction: {
    action: string;
    summary: string;
  };
  slugHints: string[];
  staleDays: number;
  unansweredHours: number;
  waitingStatuses: string[];
};

export const CATEGORY_PLAYBOOKS: CategoryPlaybook[] = [
  {
    aliases: ["email", "mail", "communication"],
    category: "email",
    lookFor: [
      "threads whose last message is from someone else and unanswered",
      "important mail from real people, excluding newsletters and notifications",
    ],
    proposedAction: {
      action: "send_followup",
      summary: "Draft a reply",
    },
    slugHints: ["gmail", "outlook", "yahoo", "imap"],
    staleDays: 2,
    unansweredHours: 24,
    waitingStatuses: ["unread", "unanswered", "inbox"],
  },
  {
    aliases: ["calendar", "scheduling"],
    category: "calendar",
    lookFor: [
      "events in the next few hours with no description or agenda",
      "overlapping events",
    ],
    proposedAction: {
      action: "draft",
      summary: "Draft an agenda or a new time",
    },
    slugHints: ["googlecalendar", "outlook", "calendly"],
    staleDays: 1,
    unansweredHours: 4,
    waitingStatuses: ["confirmed", "tentative"],
  },
  {
    aliases: ["project management", "productivity", "task management", "tasks"],
    category: "tasks",
    lookFor: ["items overdue, due today, assigned to the owner, or stale"],
    proposedAction: {
      action: "draft",
      summary: "Update or reschedule the item",
    },
    slugHints: [
      "trello",
      "asana",
      "clickup",
      "linear",
      "jira",
      "todoist",
      "monday",
      "notion",
    ],
    staleDays: 7,
    unansweredHours: 24,
    waitingStatuses: [
      "open",
      "todo",
      "in progress",
      "overdue",
      "blocked",
      "pending",
    ],
  },
  {
    aliases: ["developer tools", "code", "devops", "source control"],
    category: "code",
    lookFor: [
      "open pull requests with no review or merge activity",
      "failing checks",
      "review requests waiting on the owner",
    ],
    proposedAction: {
      action: "draft",
      summary: "Review the change or nudge the reviewer",
    },
    slugHints: ["github", "gitlab", "bitbucket"],
    staleDays: 1,
    unansweredHours: 24,
    waitingStatuses: ["open", "pending", "failure", "failed"],
  },
  {
    aliases: ["crm", "sales", "crm & sales"],
    category: "crm",
    lookFor: [
      "deals with no activity",
      "overdue activities or tasks",
      "deals closing this week",
    ],
    proposedAction: {
      action: "send_followup",
      summary: "Log a follow-up on the deal",
    },
    slugHints: [
      "hubspot",
      "salesforce",
      "pipedrive",
      "zoho",
      "activecampaign",
      "close",
    ],
    staleDays: 14,
    unansweredHours: 48,
    waitingStatuses: ["open", "pending", "overdue", "qualified"],
  },
  {
    aliases: ["payments", "billing", "finance", "accounting"],
    category: "payments",
    lookFor: [
      "pending or failed refunds",
      "failed payments",
      "open disputes",
      "overdue invoices",
    ],
    proposedAction: {
      action: "pay",
      summary: "Prepare the refund or invoice reminder for approval",
    },
    slugHints: ["stripe", "quickbooks", "xero", "paypal", "square"],
    staleDays: 1,
    unansweredHours: 24,
    waitingStatuses: [
      "open",
      "unpaid",
      "overdue",
      "failed",
      "pending",
      "needs_response",
      "warning_needs_response",
    ],
  },
  {
    aliases: ["signatures", "e-signature", "esignature", "documents"],
    category: "esignature",
    lookFor: [
      "envelopes sent but not completed",
      "documents waiting for the owner's signature",
    ],
    proposedAction: {
      action: "send_followup",
      summary: "Remind the signer",
    },
    slugHints: [
      "docusign",
      "hellosign",
      "dropboxsign",
      "adobesign",
      "pandadoc",
    ],
    staleDays: 3,
    unansweredHours: 48,
    waitingStatuses: [
      "sent",
      "delivered",
      "waiting",
      "pending",
      "created",
      "correct",
    ],
  },
  {
    aliases: ["support", "helpdesk", "customer support", "customer service"],
    category: "support",
    lookFor: ["tickets unanswered or waiting on the owner"],
    proposedAction: {
      action: "send_followup",
      summary: "Draft a ticket reply",
    },
    slugHints: ["zendesk", "intercom", "freshdesk", "helpscout", "gorgias"],
    staleDays: 2,
    unansweredHours: 12,
    waitingStatuses: ["open", "pending", "new", "hold", "unanswered"],
  },
  {
    aliases: ["ecommerce", "e-commerce", "commerce", "retail"],
    category: "ecommerce",
    lookFor: ["unfulfilled or late orders", "low stock"],
    proposedAction: {
      action: "draft",
      summary: "Prepare the fulfillment or restock step",
    },
    slugHints: ["shopify", "woocommerce", "bigcommerce", "amazon"],
    staleDays: 2,
    unansweredHours: 24,
    waitingStatuses: [
      "unfulfilled",
      "pending",
      "paid",
      "open",
      "partial",
      "low",
    ],
  },
  {
    aliases: ["docs", "storage", "file storage", "documents & files"],
    category: "docs",
    lookFor: ["files or docs waiting on the owner", "shared items gone stale"],
    proposedAction: {
      action: "draft",
      summary: "Review the waiting document",
    },
    slugHints: ["googledrive", "dropbox", "box", "onedrive", "notion"],
    staleDays: 14,
    unansweredHours: 72,
    waitingStatuses: ["pending", "shared", "open"],
  },
  {
    aliases: ["marketing", "email marketing", "ads"],
    category: "marketing",
    lookFor: ["campaigns waiting on approval", "failed sends"],
    proposedAction: {
      action: "draft",
      summary: "Review the waiting campaign",
    },
    slugHints: ["mailchimp", "klaviyo", "hubspot", "activecampaign"],
    staleDays: 7,
    unansweredHours: 48,
    waitingStatuses: ["draft", "pending", "failed", "paused"],
  },
  {
    aliases: ["other"],
    category: "other",
    lookFor: [
      "items that are pending, overdue, failed, or waiting on the owner",
    ],
    proposedAction: {
      action: "draft",
      summary: "Review the waiting item",
    },
    slugHints: [],
    staleDays: 7,
    unansweredHours: 24,
    waitingStatuses: [
      "pending",
      "open",
      "overdue",
      "failed",
      "waiting",
      "unanswered",
    ],
  },
];

export function playbookFor(category: SweepCategory): CategoryPlaybook {
  const found = CATEGORY_PLAYBOOKS.find((entry) => entry.category === category);
  const fallback = CATEGORY_PLAYBOOKS.at(-1);
  if (found) {
    return found;
  }
  if (fallback) {
    return fallback;
  }
  throw new Error("No category playbook is configured.");
}

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function classifyToolkit(input: {
  categories?: string[];
  slug: string;
}): SweepCategory {
  const slug = input.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const categories = (input.categories ?? []).map(normalize);
  for (const playbook of CATEGORY_PLAYBOOKS) {
    if (playbook.category === "other") {
      continue;
    }
    if (
      playbook.aliases.some((alias) =>
        categories.some(
          (category) =>
            category === normalize(alias) || category.includes(normalize(alias))
        )
      )
    ) {
      return playbook.category;
    }
  }
  for (const playbook of CATEGORY_PLAYBOOKS) {
    if (playbook.slugHints.some((hint) => slug.includes(hint))) {
      return playbook.category;
    }
  }
  return "other";
}
