import { type InferSelectModel, sql } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  integer,
  json,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  vector,
} from "drizzle-orm/pg-core";
import { CHANNEL_PROVIDERS } from "@/lib/channels/providers";

export const user = pgTable(
  "User",
  {
    // always_ask | approve_for_me | auto. Used only while DECISIONS_ENABLED is on.
    approvalMode: varchar("approvalMode", { length: 20 })
      .notNull()
      .default("always_ask"),
    // When true, idle conversations can propose durable business-memory facts.
    autoMemoryEnabled: boolean("autoMemoryEnabled").notNull().default(true),
    checkInDays: integer("checkInDays")
      .array()
      .notNull()
      .default([1, 2, 3, 4, 5, 6, 7]),
    // When the agent checks on the owner's open work: the times of day, on a 15-minute grid,
    // and the ISO weekdays they apply to (1 is Monday). No times means off.
    checkInTimes: text("checkInTimes").array().notNull().default([]),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    // Set when the owner asks to delete the account. The account is closed and its data is removed by a follow-up purge.
    deletionRequestedAt: timestamp("deletionRequestedAt", {
      withTimezone: true,
    }),
    email: varchar("email", { length: 64 }).notNull(),
    emailVerified: boolean("emailVerified").notNull().default(false),
    // Owner-enabled retries for unanswered, busy, or failed outbound calls.
    followupCallRetriesEnabled: boolean("followupCallRetriesEnabled")
      .notNull()
      .default(false),
    // Chase cadence for open commitments: standard (+1 day, +3 days) or relaxed.
    followupChaseCadence: varchar("followupChaseCadence", {
      enum: ["standard", "relaxed"],
      length: 16,
    })
      .notNull()
      .default("standard"),
    // When true, Yed chases outside-party commitments. Sends still follow approvalMode.
    followupChasersEnabled: boolean("followupChasersEnabled")
      .notNull()
      .default(true),
    // hangup_draft: hang up and draft a text follow-up. leave_message: leave a short script.
    followupVoicemailBehavior: varchar("followupVoicemailBehavior", {
      enum: ["hangup_draft", "leave_message"],
      length: 24,
    })
      .notNull()
      .default("hangup_draft"),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    // The chat the user last sent a message in. Proactive results are posted
    // here, so they appear where the user was working.
    image: text("image"),
    isAnonymous: boolean("isAnonymous").notNull().default(false),
    lastChatId: uuid("lastChatId"),
    lastCheckInAt: timestamp("lastCheckInAt", { withTimezone: true }),
    // When the daily check last ran for this owner. Keeps the check to once a day.
    name: text("name"),
    // Set when the owner finishes or skips onboarding; the setup dialog shows until then.
    onboardedAt: timestamp("onboardedAt", { withTimezone: true }),
    // Optional cap on overage charges this billing cycle, in cents. Null means no cap.
    overageSpendCapCents: integer("overageSpendCapCents"),
    password: varchar("password", { length: 64 }),
    // Polar's subscription for this owner, kept in step by the Polar webhook.
    polarSubscriptionId: varchar("polarSubscriptionId", { length: 64 }),
    // Used when both Gmail and Outlook are connected. Default Gmail.
    preferredGmailAccountId: varchar("preferredGmailAccountId", { length: 80 }),
    preferredMailApp: varchar("preferredMailApp", {
      enum: ["gmail", "outlook"],
      length: 16,
    })
      .notNull()
      .default("gmail"),
    preferredOutlookAccountId: varchar("preferredOutlookAccountId", {
      length: 80,
    }),
    // Passes that failed in a row, and when the last one failed. A few failures pause the
    // owner's passes for a day.
    proactiveFailedAt: timestamp("proactiveFailedAt", { withTimezone: true }),
    proactiveFailures: integer("proactiveFailures").notNull().default(0),
    // When the paid period ends, and whether the owner has cancelled to end it then.
    subscriptionCancelAtPeriodEnd: boolean("subscriptionCancelAtPeriodEnd")
      .notNull()
      .default(false),
    // Polar's timestamp of the last subscription event applied. Older events are ignored.
    subscriptionEventAt: timestamp("subscriptionEventAt", {
      withTimezone: true,
    }),
    subscriptionPeriodEndsAt: timestamp("subscriptionPeriodEndsAt", {
      withTimezone: true,
    }),
    // Start of the current billing cycle, from Polar. Credits reset on this day each month.
    subscriptionPeriodStartsAt: timestamp("subscriptionPeriodStartsAt", {
      withTimezone: true,
    }),
    subscriptionPlan: varchar("subscriptionPlan", { length: 20 }),
    subscriptionStatus: varchar("subscriptionStatus", { length: 30 }),
    subscriptionTrialEndsAt: timestamp("subscriptionTrialEndsAt", {
      withTimezone: true,
    }),
    timeZone: varchar("timeZone", { length: 100 }),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("User_email_lower_idx").on(sql`lower(${table.email})`),
    index("User_isAnonymous_idx").on(table.isAnonymous),
    index("User_isAnonymous_id_idx").on(table.isAnonymous, table.id),
  ]
);

export type User = InferSelectModel<typeof user>;

export const chat = pgTable("Chat", {
  // One in-flight turn per chat. A second POST is refused until this clears
  // or the claim goes stale.
  activeTurnId: varchar("activeTurnId", { length: 80 }),
  activeTurnStartedAt: timestamp("activeTurnStartedAt", { withTimezone: true }),
  createdAt: timestamp("createdAt").notNull(),
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  title: text("title").notNull(),
  userId: uuid("userId")
    .notNull()
    .references(() => user.id),
  visibility: varchar("visibility", { enum: ["public", "private"] })
    .notNull()
    .default("private"),
});

export type Chat = InferSelectModel<typeof chat>;

export const message = pgTable(
  "Message_v2",
  {
    attachments: json("attachments").notNull(),
    chatId: uuid("chatId")
      .notNull()
      .references(() => chat.id),
    createdAt: timestamp("createdAt").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    parts: json("parts").notNull(),
    role: varchar("role").notNull(),
  },
  (table) => [index("Message_v2_chatId_idx").on(table.chatId)]
);

export type DBMessage = InferSelectModel<typeof message>;

export const vote = pgTable(
  "Vote_v2",
  {
    chatId: uuid("chatId")
      .notNull()
      .references(() => chat.id),
    isUpvoted: boolean("isUpvoted").notNull(),
    messageId: uuid("messageId")
      .notNull()
      .references(() => message.id),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.chatId, table.messageId] }),
  })
);

export type Vote = InferSelectModel<typeof vote>;

export const document = pgTable(
  "Document",
  {
    content: text("content"),
    createdAt: timestamp("createdAt").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    kind: varchar("text", {
      enum: ["text", "code", "image", "sheet", "report"],
    })
      .notNull()
      .default("text"),
    title: text("title").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id, table.createdAt] }),
  })
);

export type Document = InferSelectModel<typeof document>;

export const suggestion = pgTable(
  "Suggestion",
  {
    createdAt: timestamp("createdAt").notNull(),
    description: text("description"),
    documentCreatedAt: timestamp("documentCreatedAt").notNull(),
    documentId: uuid("documentId").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    isResolved: boolean("isResolved").notNull().default(false),
    originalText: text("originalText").notNull(),
    suggestedText: text("suggestedText").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => ({
    documentRef: foreignKey({
      columns: [table.documentId, table.documentCreatedAt],
      foreignColumns: [document.id, document.createdAt],
    }),
    pk: primaryKey({ columns: [table.id] }),
  })
);

export type Suggestion = InferSelectModel<typeof suggestion>;

export const stream = pgTable(
  "Stream",
  {
    chatId: uuid("chatId").notNull(),
    createdAt: timestamp("createdAt").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    // Set for durable turns: the workflow run that holds the stream.
    runId: text("runId"),
  },
  (table) => ({
    chatRef: foreignKey({
      columns: [table.chatId],
      foreignColumns: [chat.id],
    }),
    pk: primaryKey({ columns: [table.id] }),
  })
);

export type Stream = InferSelectModel<typeof stream>;

// Business agent: plans, tasks and company memory. Every row is owned by a
// user, and every query filters on userId before touching a row.

export const plan = pgTable(
  "Plan",
  {
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    objective: text("objective").notNull(),
    status: varchar("status", {
      enum: ["active", "completed", "archived"],
      length: 24,
    })
      .notNull()
      .default("active"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("Plan_userId_idx").on(table.userId),
    index("Plan_userId_updatedAt_idx").on(table.userId, table.updatedAt),
  ]
);

export type Plan = InferSelectModel<typeof plan>;

export const planStep = pgTable(
  "PlanStep",
  {
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    planId: uuid("planId")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    status: varchar("status", {
      enum: ["pending", "in_progress", "done", "skipped"],
    })
      .notNull()
      .default("pending"),
    title: text("title").notNull(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("PlanStep_planId_idx").on(table.planId),
    index("PlanStep_userId_idx").on(table.userId),
    index("PlanStep_planId_position_idx").on(table.planId, table.position),
  ]
);

export type PlanStep = InferSelectModel<typeof planStep>;

export const task = pgTable(
  "Task",
  {
    assignee: text("assignee"),
    completedAt: timestamp("completedAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    description: text("description"),
    dueAt: timestamp("dueAt", { withTimezone: true }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    idempotencyKey: text("idempotencyKey"),
    planId: uuid("planId").references(() => plan.id, { onDelete: "set null" }),
    priority: varchar("priority", {
      enum: ["low", "medium", "high", "urgent"],
    })
      .notNull()
      .default("medium"),
    status: varchar("status", {
      enum: ["open", "in_progress", "done", "cancelled"],
    })
      .notNull()
      .default("open"),
    title: text("title").notNull(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("Task_userId_status_idx").on(table.userId, table.status),
    index("Task_userId_dueAt_idx").on(table.userId, table.dueAt),
    index("Task_planId_idx").on(table.planId),
    index("Task_userId_updatedAt_idx").on(table.userId, table.updatedAt),
    uniqueIndex("Task_userId_idempotencyKey_idx").on(
      table.userId,
      table.idempotencyKey
    ),
  ]
);

export type Task = InferSelectModel<typeof task>;

export const businessMemory = pgTable(
  "BusinessMemory",
  {
    autoSaved: boolean("autoSaved").notNull().default(false),
    content: text("content").notNull(),
    contentHash: text("contentHash"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    embedding: vector("embedding", { dimensions: 1536 }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    key: text("key").notNull(),
    kind: varchar("kind", {
      enum: ["company", "preference", "project", "fact"],
    })
      .notNull()
      .default("fact"),
    source: varchar("source", { length: 32 }),
    sourceId: text("sourceId"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    uniqueIndex("BusinessMemory_userId_key_idx").on(table.userId, table.key),
  ]
);

export type BusinessMemory = InferSelectModel<typeof businessMemory>;

// A Computer workspace is durable user data; its provider runtime can be replaced.
export const agentSandbox = pgTable(
  "AgentSandbox",
  {
    archivedAt: timestamp("archivedAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    deletedAt: timestamp("deletedAt"),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    lastActivityAt: timestamp("lastActivityAt"),
    lastSnapshotId: text("lastSnapshotId"),
    name: text("name"),
    provider: varchar("provider", { length: 32 }).notNull().default("managed"),
    providerSandboxId: text("providerSandboxId").notNull(),
    state: varchar("state", {
      enum: [
        "provisioning",
        "running",
        "paused",
        "stopped",
        "archived",
        "error",
      ],
      length: 24,
    })
      .notNull()
      .default("stopped"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
    volumeId: text("volumeId"),
    workspaceKey: text("workspaceKey").notNull(),
  },
  (table) => [
    index("AgentSandbox_userId_idx").on(table.userId),
    uniqueIndex("AgentSandbox_userId_providerSandboxId_idx").on(
      table.userId,
      table.providerSandboxId
    ),
    uniqueIndex("AgentSandbox_userId_workspaceKey_idx").on(
      table.userId,
      table.workspaceKey
    ),
  ]
);

export type AgentSandbox = InferSelectModel<typeof agentSandbox>;

export const computerSnapshot = pgTable(
  "ComputerSnapshot",
  {
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    name: text("name").notNull(),
    notes: text("notes"),
    snapshotRef: text("snapshotRef").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
    workspaceId: uuid("workspaceId")
      .notNull()
      .references(() => agentSandbox.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("ComputerSnapshot_workspaceId_idx").on(table.workspaceId),
    index("ComputerSnapshot_userId_idx").on(table.userId),
  ]
);

export type ComputerSnapshot = InferSelectModel<typeof computerSnapshot>;

export const computerProcess = pgTable(
  "ComputerProcess",
  {
    command: text("command").notNull(),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    cwd: text("cwd"),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    lastCheckedAt: timestamp("lastCheckedAt"),
    logPath: text("logPath").notNull(),
    pid: integer("pid"),
    port: integer("port"),
    processKey: text("processKey").notNull(),
    scriptPath: text("scriptPath").notNull(),
    startedAt: timestamp("startedAt"),
    status: varchar("status", {
      enum: ["starting", "running", "stopped", "failed", "unknown"],
      length: 24,
    })
      .notNull()
      .default("starting"),
    stoppedAt: timestamp("stoppedAt"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
    workspaceId: uuid("workspaceId")
      .notNull()
      .references(() => agentSandbox.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("ComputerProcess_workspaceId_idx").on(table.workspaceId),
    uniqueIndex("ComputerProcess_workspaceId_processKey_idx").on(
      table.workspaceId,
      table.processKey
    ),
  ]
);

export type ComputerProcess = InferSelectModel<typeof computerProcess>;

// Timers and reminders the agent sets for itself. A one-time timer wakes the
// agent once at fireAt; a recurring one has a cron and keeps firing. Every
// row is owned by a user, and the QStash callback loads it by id only.
export const agentTimer = pgTable(
  "AgentTimer",
  {
    attempts: integer("attempts").notNull().default(0),
    chatId: uuid("chatId").references(() => chat.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    cron: text("cron"),
    deadLetteredAt: timestamp("deadLetteredAt", { withTimezone: true }),
    // The fire instant whose result was already posted. A retry of the same
    // recurring claim must not send that update again.
    deliveredFiredAt: timestamp("deliveredFiredAt", { withTimezone: true }),
    error: text("error"),
    fireAt: timestamp("fireAt", { withTimezone: true }),
    firedAt: timestamp("firedAt", { withTimezone: true }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    idempotencyKey: text("idempotencyKey"),
    kind: varchar("kind", {
      enum: ["reminder", "check", "arm", "call", "followup"],
    })
      .notNull()
      .default("reminder"),
    label: text("label").notNull(),
    payload: text("payload").notNull(),
    qstashMessageId: text("qstashMessageId"),
    result: text("result"),
    scheduleId: text("scheduleId"),
    status: varchar("status", {
      enum: [
        "scheduling",
        "scheduled",
        "firing",
        "done",
        "failed",
        "cancelled",
      ],
    })
      .notNull()
      .default("scheduling"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("AgentTimer_userId_status_idx").on(table.userId, table.status),
    uniqueIndex("AgentTimer_userId_idempotencyKey_idx").on(
      table.userId,
      table.idempotencyKey
    ),
  ]
);

export type AgentTimer = InferSelectModel<typeof agentTimer>;

// The agent's calendar. Events are things planned for a time (a call, a delivery,
// a deadline). A reminder for an event is a timer, linked by timerId, so it fires
// through the same path as every other reminder.
export const calendarEvent = pgTable(
  "CalendarEvent",
  {
    cancelledAt: timestamp("cancelledAt", { withTimezone: true }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    endsAt: timestamp("endsAt", { withTimezone: true }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    // Set when a follow-up creates the event, so a retry reuses the same row.
    idempotencyKey: text("idempotencyKey"),
    notes: text("notes"),
    remindAt: timestamp("remindAt", { withTimezone: true }),
    source: varchar("source", { enum: ["agent", "owner"] })
      .notNull()
      .default("agent"),
    startsAt: timestamp("startsAt", { withTimezone: true }).notNull(),
    status: varchar("status", { enum: ["active", "cancelled"] })
      .notNull()
      .default("active"),
    timerId: uuid("timerId").references(() => agentTimer.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("CalendarEvent_userId_startsAt_idx").on(table.userId, table.startsAt),
    uniqueIndex("CalendarEvent_userId_idempotencyKey_idx").on(
      table.userId,
      table.idempotencyKey
    ),
  ]
);

export type CalendarEvent = InferSelectModel<typeof calendarEvent>;

// Long-lived notes the agent keeps as named files (instructions, profile,
// project notes). Only names and descriptions go into the system prompt; the
// agent reads a file's content on demand with a tool.
export const agentMemoryFile = pgTable(
  "AgentMemoryFile",
  {
    content: text("content").notNull().default(""),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    description: text("description").notNull().default(""),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    name: varchar("name", { length: 64 }).notNull(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // seed | onboarding | agent | owner. Agent and owner writes are never
    // overwritten by onboarding fill.
    writtenBy: varchar("writtenBy", { length: 16 }),
  },
  (table) => [
    uniqueIndex("AgentMemoryFile_userId_name_idx").on(table.userId, table.name),
  ]
);

export type AgentMemoryFile = InferSelectModel<typeof agentMemoryFile>;

export const memoryFileChunk = pgTable(
  "MemoryFileChunk",
  {
    chunkIndex: integer("chunkIndex").notNull(),
    content: text("content").notNull(),
    contentHash: text("contentHash").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }),
    fileId: uuid("fileId")
      .notNull()
      .references(() => agentMemoryFile.id, { onDelete: "cascade" }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("MemoryFileChunk_fileId_chunkIndex_idx").on(
      table.fileId,
      table.chunkIndex
    ),
    index("MemoryFileChunk_userId_idx").on(table.userId),
  ]
);

export const memoryExtractCursor = pgTable(
  "MemoryExtractCursor",
  {
    extractedThrough: timestamp("extractedThrough", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    source: varchar("source", { length: 32 }).notNull(),
    sourceId: text("sourceId").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("MemoryExtractCursor_user_source_idx").on(
      table.userId,
      table.source,
      table.sourceId
    ),
  ]
);
export type MeetingUtterance = {
  id: string;
  speaker: string;
  participantId: number | null;
  text: string;
  startSeconds: number | null;
  endSeconds: number | null;
  receivedAt: string;
};
export type MeetingActivity = {
  id: string;
  type: string;
  message: string;
  createdAt: string;
};
export type MeetingChatMessage = {
  id: string;
  speaker: string;
  participantId: number | null;
  text: string;
  to: string | null;
  receivedAt: string;
};

// A tool the meeting agent ran, and what came back. The agent is shown these
// on every reply so it knows what really happened.
export type MeetingAction = {
  at: string;
  args: string;
  name: string;
  ok: boolean;
  result: string;
};

// A meeting agent: what Yed is for in a meeting, which brain and voice it uses,
// the rules it follows, and the apps it may use. Its apps are the only app
// tools a meeting with this agent gets.
export const meetingAgent = pgTable(
  "MeetingAgent",
  {
    aiModel: varchar("aiModel", { length: 100 }).notNull(),
    apps: json("apps").$type<VoiceAgentApp[]>().notNull().default([]),
    audience: text("audience").notNull().default(""),
    background: text("background").notNull().default(""),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    escalation: text("escalation").notNull().default(""),
    greeting: text("greeting").notNull().default(""),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    mayDo: text("mayDo").notNull().default(""),
    mayNotDo: text("mayNotDo").notNull().default(""),
    name: varchar("name", { length: 120 }).notNull(),
    role: text("role").notNull().default(""),
    tone: text("tone").notNull().default(""),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    voiceModel: varchar("voiceModel", { length: 80 }).notNull(),
  },
  (table) => [index("MeetingAgent_userId_idx").on(table.userId)]
);
export type MeetingAgent = InferSelectModel<typeof meetingAgent>;

// Who is in the meeting, from Recall's participant events. The bot itself is
// never listed.
export type MeetingParticipant = {
  email?: string | null;
  emailDeclined?: boolean;
  id: number;
  name: string;
  pendingSpokenEmail?: string | null;
  preferredEmail?: string | null;
  present: boolean;
  screenshareOn?: boolean;
  speaking?: boolean;
  webcamOn?: boolean;
};

// Latest screenshare PNG kept for the meeting agent. Bytes live in Blob when
// configured; Postgres only stores this metadata so frames cannot flood the row.
export type MeetingScreenshareFrame = {
  blobPath: string | null;
  capturedAt: string;
  participantId: number | null;
  participantName: string | null;
  relativeSeconds: number | null;
};

// Artifact availability after bot.done. Signed download URLs are never stored:
// they expire, so the media route fetches a fresh URL from Recall on demand.
export type MeetingMedia = {
  audioMixed: boolean;
  fetchedAt: string;
  participantEvents: boolean;
  recordingId: string | null;
  speakerTimeline: boolean;
  transcript: boolean;
  videoMixed: boolean;
};

export const meeting = pgTable(
  "Meeting",
  {
    actions: jsonb("actions").$type<MeetingAction[]>().notNull().default([]),
    activity: json("activity").$type<MeetingActivity[]>().notNull().default([]),
    agentId: uuid("agentId").references(() => meetingAgent.id, {
      onDelete: "set null",
    }),
    aiModel: varchar("aiModel", { length: 100 })
      .notNull()
      .default("openai/gpt-6-luna"),
    botId: text("botId").notNull(),
    botName: varchar("botName", { length: 100 }).notNull(),
    calendarEventId: text("calendarEventId"),
    chat: jsonb("chat").$type<MeetingChatMessage[]>().notNull().default([]),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    endedAt: timestamp("endedAt"),
    error: text("error"),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    inspectScreen: boolean("inspectScreen").notNull().default(false),
    joinAt: timestamp("joinAt", { withTimezone: true }),
    media: jsonb("media").$type<MeetingMedia | null>(),
    meetingUrl: text("meetingUrl").notNull(),
    participants: jsonb("participants")
      .$type<MeetingParticipant[]>()
      .notNull()
      .default([]),
    // Short public topic spoken when Yed joins. Null on older rows.
    purpose: text("purpose"),
    // Fuller private instructions for the speaking agent. Not read out.
    purposeInstructions: text("purposeInstructions"),
    screenshareFrame: jsonb(
      "screenshareFrame"
    ).$type<MeetingScreenshareFrame | null>(),
    status: varchar("status", { length: 40 }).notNull().default("joining"),
    transcript: json("transcript")
      .$type<MeetingUtterance[]>()
      .notNull()
      .default([]),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
    voiceModel: varchar("voiceModel", { length: 80 })
      .notNull()
      .default("flux-alexis-en"),
  },
  (table) => [
    index("Meeting_userId_createdAt_idx").on(table.userId, table.createdAt),
    uniqueIndex("Meeting_botId_idx").on(table.botId),
    index("Meeting_calendarEventId_idx").on(table.calendarEventId),
  ]
);
export type Meeting = InferSelectModel<typeof meeting>;

export const meetingCalendar = pgTable(
  "MeetingCalendar",
  {
    autoJoinDefault: boolean("autoJoinDefault").notNull().default(false),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    email: text("email"),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    platform: varchar("platform", { length: 40 }).notNull(),
    recallCalendarId: text("recallCalendarId").notNull(),
    status: varchar("status", { length: 40 }).notNull().default("connecting"),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("MeetingCalendar_recallCalendarId_idx").on(
      table.recallCalendarId
    ),
    uniqueIndex("MeetingCalendar_userId_platform_idx").on(
      table.userId,
      table.platform
    ),
    index("MeetingCalendar_userId_idx").on(table.userId),
  ]
);
export type MeetingCalendar = InferSelectModel<typeof meetingCalendar>;

export const meetingCalendarEvent = pgTable(
  "MeetingCalendarEvent",
  {
    autoJoin: boolean("autoJoin").notNull().default(false),
    botId: text("botId"),
    calendarId: uuid("calendarId")
      .notNull()
      .references(() => meetingCalendar.id, { onDelete: "cascade" }),
    endTime: timestamp("endTime", { withTimezone: true }),
    id: text("id").primaryKey().notNull(),
    isDeleted: boolean("isDeleted").notNull().default(false),
    meetingId: uuid("meetingId").references(() => meeting.id, {
      onDelete: "set null",
    }),
    meetingUrl: text("meetingUrl"),
    startTime: timestamp("startTime", { withTimezone: true }),
    title: text("title").notNull().default(""),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("MeetingCalendarEvent_userId_startTime_idx").on(
      table.userId,
      table.startTime
    ),
    index("MeetingCalendarEvent_calendarId_idx").on(table.calendarId),
  ]
);
export type MeetingCalendarEvent = InferSelectModel<
  typeof meetingCalendarEvent
>;

/**
 * Durable inbox for Recall.ai webhooks. The raw payload is retained so a
 * failed worker can retry without depending on Recall's delivery window.
 */
export const recallWebhookEvent = pgTable(
  "RecallWebhookEvent",
  {
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    error: text("error"),
    id: text("id").primaryKey().notNull(),
    payload: json("payload").notNull().$type<Record<string, unknown>>(),
    qstashMessageId: text("qstashMessageId"),
    status: varchar("status", {
      enum: ["pending", "queued", "processing", "processed"],
      length: 16,
    })
      .notNull()
      .default("pending"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    index("RecallWebhookEvent_status_updatedAt_idx").on(
      table.status,
      table.updatedAt
    ),
  ]
);

export type RecallWebhookEvent = InferSelectModel<typeof recallWebhookEvent>;

// A trigger event from Composio. The webhook stores it and hands the id to a
// QStash worker, which runs the agent on it. Composio's message id is the
// primary key, so a redelivered webhook does not store the event twice.
export const composioTriggerEvent = pgTable(
  "ComposioTriggerEvent",
  {
    attempts: integer("attempts").notNull().default(0),
    chatId: uuid("chatId").references(() => chat.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    deadLetteredAt: timestamp("deadLetteredAt", { withTimezone: true }),
    error: text("error"),
    id: text("id").primaryKey().notNull(),
    payload: json("payload").notNull().$type<Record<string, unknown>>(),
    qstashMessageId: text("qstashMessageId"),
    result: text("result"),
    status: varchar("status", {
      enum: [
        "pending",
        "queued",
        "processing",
        "processed",
        "halted",
        "failed",
      ],
      length: 16,
    })
      .notNull()
      .default("pending"),
    triggerSlug: text("triggerSlug").notNull(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("ComposioTriggerEvent_status_updatedAt_idx").on(
      table.status,
      table.updatedAt
    ),
    index("ComposioTriggerEvent_userId_createdAt_idx").on(
      table.userId,
      table.createdAt
    ),
  ]
);

export type ComposioTriggerEvent = InferSelectModel<
  typeof composioTriggerEvent
>;

// One row per mutating tool call in a durable run, keyed by the step ID. A
// replayed step reads its row instead of running the tool again. A row still
// "started" means the process stopped mid-call, so the outcome is unknown.
export const workflowToolCall = pgTable("WorkflowToolCall", {
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  id: text("id").primaryKey().notNull(),
  output: jsonb("output").$type<unknown>(),
  status: varchar("status", {
    enum: ["started", "done", "failed"],
    length: 16,
  })
    .notNull()
    .default("started"),
  toolName: text("toolName").notNull(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

// Checkpoint for one delegated department run. Each workflow step advances
// the run by a small number of model/tool steps and stores the messages so a
// later step can resume without repeating finished external actions.
export const departmentRun = pgTable(
  "DepartmentRun",
  {
    agent: varchar("agent", { length: 80 }).notNull(),
    chatId: uuid("chatId"),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    messages: jsonb("messages").$type<unknown[]>().notNull().default([]),
    status: varchar("status", {
      enum: ["running", "done", "failed"],
      length: 16,
    })
      .notNull()
      .default("running"),
    stepsDone: integer("stepsDone").notNull().default(0),
    summary: text("summary"),
    task: text("task").notNull(),
    toolCallId: text("toolCallId").notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("DepartmentRun_userId_toolCallId_idx").on(
      table.userId,
      table.toolCallId
    ),
    index("DepartmentRun_chatId_idx").on(table.chatId),
  ]
);
export type DepartmentRun = InferSelectModel<typeof departmentRun>;

export const channelConnection = pgTable(
  "ChannelConnection",
  {
    chatId: uuid("chatId")
      .notNull()
      .references(() => chat.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    externalTenantId: text("externalTenantId").notNull(),
    externalUserId: text("externalUserId").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    preferredForUpdates: boolean("preferredForUpdates")
      .notNull()
      .default(false),
    provider: varchar("provider", {
      enum: CHANNEL_PROVIDERS,
      length: 16,
    }).notNull(),
    threadId: text("threadId").notNull(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("ChannelConnection_identity_idx").on(
      table.provider,
      table.externalTenantId,
      table.externalUserId
    ),
    index("ChannelConnection_userId_idx").on(table.userId),
  ]
);

export type ChannelConnection = InferSelectModel<typeof channelConnection>;

// Ties a message on a messaging platform to the Yed message it became, so a
// reaction, edit or deletion on the platform can find the right message.
export const channelMessageLink = pgTable(
  "ChannelMessageLink",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    externalMessageId: text("externalMessageId").notNull(),
    externalThreadId: text("externalThreadId").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    messageId: uuid("messageId")
      .notNull()
      .references(() => message.id, { onDelete: "cascade" }),
    provider: varchar("provider", {
      enum: CHANNEL_PROVIDERS,
      length: 16,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("ChannelMessageLink_identity_idx").on(
      table.provider,
      table.externalMessageId
    ),
    index("ChannelMessageLink_messageId_idx").on(table.messageId),
  ]
);

export type ChannelMessageLink = InferSelectModel<typeof channelMessageLink>;

export const channelLinkCode = pgTable(
  "ChannelLinkCode",
  {
    codeHash: text("codeHash").notNull(),
    consumedAt: timestamp("consumedAt", { withTimezone: true }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expiresAt", { withTimezone: true }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    // The channel this code links. Null only for codes issued before this column existed.
    provider: varchar("provider", { enum: CHANNEL_PROVIDERS, length: 16 }),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("ChannelLinkCode_codeHash_idx").on(table.codeHash),
    index("ChannelLinkCode_userId_createdAt_idx").on(
      table.userId,
      table.createdAt
    ),
  ]
);

export type ChannelLinkCode = InferSelectModel<typeof channelLinkCode>;

// Canonical Drizzle source for channel-link rate limiting. Keep migrations aligned.
export const channelLinkAttempt = pgTable(
  "ChannelLinkAttempt",
  {
    attempts: integer("attempts").notNull().default(0),
    externalTenantId: text("externalTenantId").notNull(),
    externalUserId: text("externalUserId").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    provider: varchar("provider", {
      enum: CHANNEL_PROVIDERS,
      length: 16,
    }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    windowStartedAt: timestamp("windowStartedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ChannelLinkAttempt_identity_idx").on(
      table.provider,
      table.externalTenantId,
      table.externalUserId
    ),
  ]
);

// Missions: goals Yed runs end to end. A mission is one durable workflow run.
// Its rules decide what it may do alone; anything else waits in the approval queue.
export type MissionRulesJson = {
  autoApprove: string[];
  cycleEveryMinutes: number;
  // When true, messages and outreach wait for the owner even though they
  // normally run alone. Set on missions started from a meeting or call.
  holdExternalSends?: boolean;
  maxCycles: number;
  quietHours: { endHour: number; startHour: number; timeZone: string } | null;
};

export const mission = pgTable(
  "Mission",
  {
    chatId: uuid("chatId").references(() => chat.id, { onDelete: "set null" }),
    completedAt: timestamp("completedAt", { withTimezone: true }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    cycles: integer("cycles").notNull().default(0),
    goal: text("goal").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    // Set when a follow-up starts the mission, so a retry reuses the same row.
    idempotencyKey: text("idempotencyKey"),
    lastError: text("lastError"),
    modelId: varchar("modelId", { length: 120 })
      .notNull()
      .default("openai/gpt-6-luna"),
    planId: uuid("planId").references(() => plan.id, { onDelete: "set null" }),
    // What the mission is waiting for outside the business (a thread, an order,
    // a ticket). A matching event wakes the mission early.
    // Cycles in a row that did not move the plan forward. Reaching the limit ends the mission.
    planStallCount: integer("planStallCount").notNull().default(0),
    rules: json("rules").$type<MissionRulesJson>().notNull(),
    runId: text("runId"),
    // When the owner was last told the mission has stalled, so they are told once a day.
    stallNotifiedAt: timestamp("stallNotifiedAt", { withTimezone: true }),
    // When a scheduled mission may start. Null means it starts as soon as it is created.
    startAt: timestamp("startAt", { withTimezone: true }),
    status: varchar("status", {
      enum: ["active", "waiting", "paused", "stopped", "completed", "failed"],
      length: 16,
    })
      .notNull()
      .default("active"),
    stoppedAt: timestamp("stoppedAt", { withTimezone: true }),
    title: varchar("title", { length: 200 }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
    waitKey: text("waitKey"),
  },
  (table) => [
    index("Mission_userId_status_idx").on(table.userId, table.status),
    index("Mission_status_runId_idx").on(table.status, table.runId),
    uniqueIndex("Mission_userId_idempotencyKey_idx").on(
      table.userId,
      table.idempotencyKey
    ),
  ]
);

// One row per side-effecting action a mission cycle takes. The key is derived from what
// the action is, so a retried cycle finds the record of what already happened instead of
// doing it again.
export const missionActionLog = pgTable(
  "MissionActionLog",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    error: text("error"),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    key: varchar("key", { length: 64 }).notNull().unique(),
    missionId: uuid("missionId")
      .notNull()
      .references(() => mission.id, { onDelete: "cascade" }),
    output: json("output").$type<unknown>(),
    status: varchar("status", {
      enum: ["started", "succeeded", "failed"],
      length: 16,
    }).notNull(),
    toolName: varchar("toolName", { length: 120 }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("MissionActionLog_missionId_idx").on(table.missionId)]
);

// One billing claim per mission cycle attempt. The unique key is taken before
// credits move, so a crash cannot reserve or charge the same attempt twice.
export const missionCycleBilling = pgTable(
  "MissionCycleBilling",
  {
    attempt: integer("attempt").notNull(),
    charged: boolean("charged").notNull().default(false),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    cycle: integer("cycle").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    missionId: uuid("missionId")
      .notNull()
      .references(() => mission.id, { onDelete: "cascade" }),
    periodStart: timestamp("periodStart", { withTimezone: true }),
    released: boolean("released").notNull().default(false),
    reserved: integer("reserved").notNull().default(0),
    usageRecorded: boolean("usageRecorded").notNull().default(false),
  },
  (table) => [
    uniqueIndex("MissionCycleBilling_mission_cycle_attempt_idx").on(
      table.missionId,
      table.cycle,
      table.attempt
    ),
  ]
);

export const missionEvent = pgTable(
  "MissionEvent",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    data: json("data").$type<Record<string, unknown>>(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kind: varchar("kind", { length: 40 }).notNull(),
    missionId: uuid("missionId")
      .notNull()
      .references(() => mission.id, { onDelete: "cascade" }),
    summary: text("summary").notNull(),
  },
  (table) => [
    index("MissionEvent_missionId_idx").on(table.missionId),
    index("MissionEvent_missionId_createdAt_idx").on(
      table.missionId,
      table.createdAt
    ),
  ]
);

export const missionApproval = pgTable(
  "MissionApproval",
  {
    action: varchar("action", { length: 40 }).notNull(),
    approvalMode: varchar("approvalMode", { length: 20 }),
    approvalReason: text("approvalReason"),
    approvedBy: varchar("approvedBy", {
      enum: ["owner", "yed"],
      length: 16,
    }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    decidedAt: timestamp("decidedAt", { withTimezone: true }),
    decisionNote: text("decisionNote"),
    // When the approval stops waiting. Null on rows made before this column existed,
    // which keep the old 7-day limit.
    expiresAt: timestamp("expiresAt", { withTimezone: true }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    missionId: uuid("missionId").references(() => mission.id, {
      onDelete: "cascade",
    }),
    payload: json("payload").$type<Record<string, unknown>>(),
    // Why the owner is being asked. Required for new approvals; null only on rows made
    // before this column existed.
    reason: text("reason"),
    // Last time the owner was reminded, so reminders can be counted.
    remindedAt: timestamp("remindedAt", { withTimezone: true }),
    // Set when a send is claimed. The sweep marks a stale "sending" row unknown.
    sendingAt: timestamp("sendingAt", { withTimezone: true }),
    // "sending" is set before an approved action is sent, so a repeated run cannot
    // send it again. "sent", "failed" and "unknown" record the outcome.
    status: varchar("status", {
      enum: [
        "pending",
        "approved",
        "rejected",
        "expired",
        "sending",
        "sent",
        "failed",
        "unknown",
      ],
      length: 16,
    })
      .notNull()
      .default("pending"),
    summary: text("summary").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("MissionApproval_userId_status_idx").on(table.userId, table.status),
    index("MissionApproval_missionId_idx").on(table.missionId),
  ]
);

export type Mission = InferSelectModel<typeof mission>;
export type MissionEvent = InferSelectModel<typeof missionEvent>;
export type MissionApproval = InferSelectModel<typeof missionApproval>;

// Voice calls. Each business has one Twilio subaccount, which owns its phone
// numbers. The subaccount's auth token is stored encrypted.
export const voiceAccount = pgTable("VoiceAccount", {
  createdAt: timestamp("createdAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  twilioAccountSid: varchar("twilioAccountSid", { length: 64 }).notNull(),
  twilioAuthTokenEnc: text("twilioAuthTokenEnc").notNull(),
  userId: uuid("userId")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
});

// An app the agent may use, as the owner picked it from their connected apps.
export type VoiceAgentApp = { name: string; slug: string };

export const voiceAgent = pgTable("VoiceAgent", {
  apps: json("apps").$type<VoiceAgentApp[]>().notNull().default([]),
  businessDescription: text("businessDescription").notNull().default(""),
  businessName: varchar("businessName", { length: 120 }).notNull().default(""),
  createdAt: timestamp("createdAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  greeting: text("greeting").notNull().default(""),
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  mayDo: text("mayDo").notNull().default(""),
  mayNotDo: text("mayNotDo").notNull().default(""),
  name: varchar("name", { length: 120 }).notNull(),
  thinkModel: varchar("thinkModel", { length: 120 }).notNull(),
  thinkProvider: varchar("thinkProvider", { length: 40 }).notNull(),
  transferNumber: varchar("transferNumber", { length: 20 }),
  updatedAt: timestamp("updatedAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  userId: uuid("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  voice: varchar("voice", { length: 60 }).notNull(),
});

// One business profile per owner: name, what it does, hours, address and policies.
export const voiceBusiness = pgTable("VoiceBusiness", {
  address: text("address").notNull().default(""),
  addressParts: json("addressParts").$type<{
    line1: string;
    line2: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  }>(),
  currency: varchar("currency", { length: 3 }).notNull().default(""),
  description: text("description").notNull().default(""),
  domain: varchar("domain", { length: 253 }).notNull().default(""),
  hours: text("hours").notNull().default(""),
  industry: varchar("industry", { length: 120 }).notNull().default(""),
  name: varchar("name", { length: 120 }).notNull().default(""),
  policies: text("policies").notNull().default(""),
  updatedAt: timestamp("updatedAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  userId: uuid("userId")
    .primaryKey()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const voicePhoneNumber = pgTable(
  "VoicePhoneNumber",
  {
    agentId: uuid("agentId").references(() => voiceAgent.id, {
      onDelete: "set null",
    }),
    // ISO country the number was bought in. Existing rows default to US.
    country: varchar("country", { length: 2 }).notNull().default("US"),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    e164: varchar("e164", { length: 20 }).notNull().unique(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    // When the owner's plan lapsed while this extra number was still held. Cleared when
    // the plan is active again. Lapsed numbers do not take calls.
    lapsedSince: timestamp("lapsedSince", { withTimezone: true }),
    locality: varchar("locality", { length: 120 }),
    // What Twilio charges us each month, and what the business pays us.
    monthlyCostCents: integer("monthlyCostCents").notNull(),
    priceCents: integer("priceCents").notNull(),
    region: varchar("region", { length: 60 }),
    twilioSid: varchar("twilioSid", { length: 64 }).notNull().unique(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("VoicePhoneNumber_userId_idx").on(table.userId)]
);

export type VoiceTurn = {
  at: string;
  role: "assistant" | "user";
  text: string;
};
export type VoiceBrief = {
  // Optional. The apps this call may use. Only narrows the agent's own apps.
  appSlugs?: string[];
  // Set on a call the agent scheduled itself: how many times it has been tried after
  // no answer, busy or failure.
  callbackTries?: number;
  endWhen: string;
  mustCollect: string[];
  mustNotSay: string[];
  mustSay: string[];
  purpose: string;
};

export type VoiceMessage = {
  at: string;
  callbackNumber: string | null;
  callerName: string;
  reason: string;
};

export const voiceCall = pgTable(
  "VoiceCall",
  {
    agentId: uuid("agentId").references(() => voiceAgent.id, {
      onDelete: "set null",
    }),
    // Twilio AMD AnsweredBy, when detection ran.
    answeredBy: varchar("answeredBy", { length: 32 }),
    // For outbound calls: the structured brief the owner approved, and its purpose.
    brief: json("brief").$type<VoiceBrief | null>(),
    // Set once the voice bridge takes the call for its media stream. Single use.
    claimedAt: timestamp("claimedAt", { withTimezone: true }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    direction: varchar("direction", {
      enum: ["inbound", "outbound"],
      length: 10,
    }).notNull(),
    durationSeconds: integer("durationSeconds"),
    endedAt: timestamp("endedAt", { withTimezone: true }),
    endedReason: varchar("endedReason", { length: 60 }),
    fromNumber: varchar("fromNumber", { length: 20 }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    messages: json("messages").$type<VoiceMessage[]>().notNull().default([]),
    phoneNumberId: uuid("phoneNumberId").references(() => voicePhoneNumber.id, {
      onDelete: "set null",
    }),
    purpose: varchar("purpose", { length: 300 }),
    retryCount: integer("retryCount").notNull().default(0),
    retryOfId: uuid("retryOfId"),
    startedAt: timestamp("startedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    status: varchar("status", {
      enum: [
        "queued",
        "in_progress",
        "completed",
        "failed",
        "no_answer",
        "busy",
      ],
      length: 16,
    })
      .notNull()
      .default("queued"),
    // Transcript index of the caller turn that caused the confirmation question.
    stopCallingAskedTurn: integer("stopCallingAskedTurn"),
    // Set when Jev rejects a clear stop, so a later failed Jev call cannot allow it.
    stopCallingJevRejected: boolean("stopCallingJevRejected")
      .notNull()
      .default(false),
    // none, asked, confirmed, or declined. Only confirmed lets the call be marked.
    stopCallingState: varchar("stopCallingState", {
      enum: ["none", "asked", "confirmed", "declined"],
      length: 16,
    })
      .notNull()
      .default("none"),
    toNumber: varchar("toNumber", { length: 20 }).notNull(),
    transcript: json("transcript").$type<VoiceTurn[]>().notNull().default([]),
    twilioSid: varchar("twilioSid", { length: 64 }).unique(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    voicemail: boolean("voicemail").notNull().default(false),
  },
  (table) => [
    index("VoiceCall_userId_startedAt_idx").on(table.userId, table.startedAt),
  ]
);

// Numbers a business must never call. Added by the owner, or when a callee asks
// not to be called again.
export const voiceDoNotCall = pgTable(
  "VoiceDoNotCall",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    e164: varchar("e164", { length: 20 }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("VoiceDoNotCall_userId_e164_key").on(table.userId, table.e164),
  ]
);

export type VoiceAccount = InferSelectModel<typeof voiceAccount>;
export type VoiceAgent = InferSelectModel<typeof voiceAgent>;
export type VoiceBusiness = InferSelectModel<typeof voiceBusiness>;
export type VoicePhoneNumber = InferSelectModel<typeof voicePhoneNumber>;
export type VoiceCall = InferSelectModel<typeof voiceCall>;
export type VoiceDoNotCall = InferSelectModel<typeof voiceDoNotCall>;

// The owner's business knowledge: policies, prices, hours, FAQ answers. The agent
// searches it and proposes changes; a change takes effect only when approved.
export const knowledgeEntry = pgTable(
  "KnowledgeEntry",
  {
    content: text("content").notNull(),
    contentHash: text("contentHash"),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    embedding: vector("embedding", { dimensions: 1536 }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    source: varchar("source", { enum: ["owner", "approved"], length: 16 })
      .notNull()
      .default("owner"),
    tags: json("tags").$type<string[]>().notNull().default([]),
    title: varchar("title", { length: 160 }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("KnowledgeEntry_userId_idx").on(table.userId),
    index("KnowledgeEntry_userId_updatedAt_idx").on(
      table.userId,
      table.updatedAt
    ),
  ]
);

export type KnowledgeEntry = InferSelectModel<typeof knowledgeEntry>;

// Every message the agent sends the owner, so the owner can see what was said and
// the hourly limit can be counted.
export const ownerNotice = pgTable(
  "OwnerNotice",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Set for background notices that must go out once per item or run.
    // Postgres unique indexes treat NULL as distinct, so chat notices stay unconstrained.
    dedupeKey: varchar("dedupeKey", { length: 200 }),
    delivered: varchar("delivered", {
      enum: ["channel", "chat", "none"],
      length: 16,
    }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    text: text("text").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("OwnerNotice_userId_createdAt_idx").on(table.userId, table.createdAt),
    uniqueIndex("OwnerNotice_userId_dedupeKey_idx").on(
      table.userId,
      table.dedupeKey
    ),
  ]
);

export type OwnerNotice = InferSelectModel<typeof ownerNotice>;

// One row per billable action: a chat message, a mission cycle, call minutes or
// meeting hours. Costs are worked out from these rows when they are read, so a
// price change never needs a migration.
// One counter row per user per billing period, for chat and mission credits.
// Charges add to `used` in place, so the table does not grow per step.
export const chatCreditPeriod = pgTable(
  "ChatCreditPeriod",
  {
    periodStart: timestamp("periodStart", { withTimezone: true }).notNull(),
    used: integer("used").notNull().default(0),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.periodStart] }),
  })
);

// One reservation per durable workflow step. A retried credit-check step reads
// this row and does not spend the same credits again.
export const chatCreditReservation = pgTable(
  "ChatCreditReservation",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    credits: integer("credits").notNull(),
    periodStart: timestamp("periodStart", { withTimezone: true }).notNull(),
    // Credits taken from the plan pool. The rest of `credits` came from top-ups.
    planCredits: integer("planCredits").notNull().default(0),
    releasedAt: timestamp("releasedAt", { withTimezone: true }),
    stepId: text("stepId").primaryKey().notNull(),
    topUpCredits: integer("topUpCredits").notNull().default(0),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("ChatCreditReservation_userId_idx").on(table.userId)]
);

// Prepaid chat-credit packs bought through Polar. Spent only after the plan pool.
export const creditTopUp = pgTable(
  "CreditTopUp",
  {
    credits: integer("credits").notNull(),
    expiresAt: timestamp("expiresAt", { withTimezone: true }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    polarOrderId: varchar("polarOrderId", { length: 80 }).notNull(),
    productId: varchar("productId", { length: 80 }).notNull(),
    purchasedAt: timestamp("purchasedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    refundedAt: timestamp("refundedAt", { withTimezone: true }),
    remainingCredits: integer("remainingCredits").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("CreditTopUp_polarOrderId_idx").on(table.polarOrderId),
    index("CreditTopUp_userId_purchasedAt_idx").on(
      table.userId,
      table.purchasedAt
    ),
  ]
);

export type CreditTopUp = InferSelectModel<typeof creditTopUp>;

// Which top-up rows a reservation drew from, so a release can put those credits back.
export const creditTopUpDebit = pgTable(
  "CreditTopUpDebit",
  {
    credits: integer("credits").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    reservationStepId: text("reservationStepId").notNull(),
    topUpId: uuid("topUpId")
      .notNull()
      .references(() => creditTopUp.id, { onDelete: "cascade" }),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("CreditTopUpDebit_reservationStepId_idx").on(table.reservationStepId),
  ]
);

// One-time links sent by email: confirm an address, or reset a password. Only a
// SHA-256 hash of the link's token is stored, so a leaked row cannot be used.
export const authToken = pgTable(
  "AuthToken",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expiresAt", { withTimezone: true }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    purpose: varchar("purpose", { length: 24 }).notNull(),
    tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
    usedAt: timestamp("usedAt", { withTimezone: true }),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => ({
    tokenHashIdx: uniqueIndex("AuthToken_tokenHash_idx").on(table.tokenHash),
    userIdx: index("AuthToken_userId_idx").on(table.userId),
  })
);

// A person who works in another account's workspace. `workspaceId` is the
// account that owns the data and the plan; the member sees and uses that data.
export const workspaceMember = pgTable(
  "WorkspaceMember",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    invitedById: uuid("invitedById").references(() => user.id),
    role: varchar("role", { length: 16 }).notNull(),
    userId: uuid("userId")
      .primaryKey()
      .notNull()
      .references(() => user.id),
    workspaceId: uuid("workspaceId")
      .notNull()
      .references(() => user.id),
  },
  (table) => ({
    workspaceIdx: index("WorkspaceMember_workspaceId_idx").on(
      table.workspaceId
    ),
  })
);

// An invitation to join a workspace. Like auth tokens, only the hash is stored.
export const workspaceInvite = pgTable(
  "WorkspaceInvite",
  {
    acceptedAt: timestamp("acceptedAt", { withTimezone: true }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    email: varchar("email", { length: 254 }).notNull(),
    expiresAt: timestamp("expiresAt", { withTimezone: true }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    invitedById: uuid("invitedById")
      .notNull()
      .references(() => user.id),
    revokedAt: timestamp("revokedAt", { withTimezone: true }),
    role: varchar("role", { length: 16 }).notNull(),
    tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
    workspaceId: uuid("workspaceId")
      .notNull()
      .references(() => user.id),
  },
  (table) => ({
    tokenHashIdx: uniqueIndex("WorkspaceInvite_tokenHash_idx").on(
      table.tokenHash
    ),
    workspaceIdx: index("WorkspaceInvite_workspaceId_idx").on(
      table.workspaceId
    ),
  })
);

export const usageEvent = pgTable(
  "UsageEvent",
  {
    costUsd: real("costUsd").notNull().default(0),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kind: varchar("kind", { length: 40 }).notNull(),
    quantity: real("quantity").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("UsageEvent_userId_createdAt_idx").on(table.userId, table.createdAt),
  ]
);

// One Reach catalog run and its credit hold. The unique run id makes the later
// settlement idempotent: status polls and key replays cannot charge twice.
export const reachRunCharge = pgTable(
  "ReachRunCharge",
  {
    askedProviderUsd: real("askedProviderUsd").notNull().default(0),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    idempotencyKey: varchar("idempotencyKey", { length: 255 }),
    overage: boolean("overage").notNull().default(false),
    reservationId: uuid("reservationId"),
    runId: varchar("runId", { length: 80 }).notNull(),
    settled: boolean("settled").notNull().default(false),
    settledCustomerUsd: real("settledCustomerUsd"),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("ReachRunCharge_userId_runId_idx").on(
      table.userId,
      table.runId
    ),
    uniqueIndex("ReachRunCharge_userId_idempotencyKey_idx").on(
      table.userId,
      table.idempotencyKey
    ),
  ]
);

// A message the person sent while the agent was still answering. The reply stream
// takes it in at the next model step; one that arrives too late is sent as the
// next message instead.
export const chatSteer = pgTable(
  "ChatSteer",
  {
    chatId: uuid("chatId")
      .notNull()
      .references(() => chat.id, { onDelete: "cascade" }),
    consumedAt: timestamp("consumedAt", { withTimezone: true }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    text: text("text").notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [index("ChatSteer_chatId_idx").on(table.chatId, table.consumedAt)]
);

export type FollowupOutcome = {
  evidence: string;
  openQuestions: string[];
  result: "achieved" | "partial" | "not_achieved" | "unknown";
};

export type FollowupRecap = {
  body: string;
  subject: string;
};

// One row per meeting or call that is due a follow-up. The key (kind and id) is the
// primary key, so the same interaction can be queued only once, even when a webhook
// is retried. status moves queued, then running, then done or failed.
export const interactionFollowup = pgTable(
  "InteractionFollowup",
  {
    attempts: integer("attempts").notNull().default(0),
    completedSteps: json("completedSteps")
      .$type<number[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Decisions recorded from the conversation. Empty until the plan is made.
    decisions: json("decisions").$type<string[]>().notNull().default([]),
    // How many times the run waited for a transcript that was still changing.
    deferrals: integer("deferrals").notNull().default(0),
    error: text("error"),
    key: text("key").primaryKey(),
    lastReplyAt: timestamp("lastReplyAt", { withTimezone: true }),
    lastReplySummary: text("lastReplySummary"),
    // Last time the hourly sweep inspected this row for a missing transcript.
    // Separate from updatedAt so a waiting row can still look stuck.
    lastSweptAt: timestamp("lastSweptAt", { withTimezone: true }),
    loopStage: varchar("loopStage", {
      enum: ["extracted", "dispatched", "sent", "chasing", "replied", "done"],
      length: 16,
    }),
    memoryNoteWrittenAt: timestamp("memoryNoteWrittenAt", {
      withTimezone: true,
    }),
    // Goal result for this interaction. Null until the plan is made.
    outcome: json("outcome").$type<FollowupOutcome | null>(),
    // The agent's plan, saved before anything runs, so a retry uses the same plan.
    plan: json("plan"),
    // Participant recap drafted in the same extraction call. Null until planned.
    recap: json("recap").$type<FollowupRecap | null>(),
    recapApprovalMode: varchar("recapApprovalMode", { length: 20 }),
    recapApprovalReason: text("recapApprovalReason"),
    recapApprovedBy: varchar("recapApprovedBy", {
      enum: ["owner", "yed"],
      length: 16,
    }),
    recapStatus: varchar("recapStatus", {
      enum: [
        "drafted",
        "awaiting_approval",
        "sent",
        "failed",
        "owner_task",
        "skipped",
      ],
      length: 24,
    }),
    // Steps begun. Recorded before each step runs, so a crash mid-step is detected on
    // retry instead of the step being run again.
    startedSteps: json("startedSteps").$type<number[]>().notNull().default([]),
    status: varchar("status", {
      enum: ["queued", "running", "done", "failed"],
      length: 16,
    })
      .notNull()
      .default("queued"),
    unresolvedParticipants: json("unresolvedParticipants")
      .$type<string[]>()
      .notNull()
      .default([]),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("InteractionFollowup_userId_idx").on(table.userId),
    index("InteractionFollowup_userId_createdAt_idx").on(
      table.userId,
      table.createdAt
    ),
  ]
);

// One commitment extracted from a meeting or call. Phase 2 and 3 read this
// table for recaps and chasers. chaseCount and lastChasedAt stay at their
// defaults until then.
export const interactionCommitment = pgTable(
  "InteractionCommitment",
  {
    acknowledgedAt: timestamp("acknowledgedAt", { withTimezone: true }),
    approvalId: uuid("approvalId").references(() => missionApproval.id, {
      onDelete: "set null",
    }),
    assignee: text("assignee"),
    assigneeType: varchar("assigneeType", {
      enum: ["yed", "owner", "teammate", "external"],
      length: 16,
    })
      .notNull()
      .default("owner"),
    blockedReason: text("blockedReason"),
    calendarEventId: uuid("calendarEventId").references(
      () => calendarEvent.id,
      {
        onDelete: "set null",
      }
    ),
    chaseCount: integer("chaseCount").notNull().default(0),
    chaseStage: varchar("chaseStage", { length: 24 }),
    contactId: uuid("contactId").references(() => contact.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    description: text("description").notNull(),
    dueAt: timestamp("dueAt", { withTimezone: true }),
    escalatedAt: timestamp("escalatedAt", { withTimezone: true }),
    escalationTaskId: uuid("escalationTaskId").references(() => task.id, {
      onDelete: "set null",
    }),
    evidenceQuote: text("evidenceQuote"),
    followupKey: text("followupKey")
      .notNull()
      .references(() => interactionFollowup.key, { onDelete: "cascade" }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    key: text("key").notNull(),
    lastChasedAt: timestamp("lastChasedAt", { withTimezone: true }),
    missionId: uuid("missionId").references(() => mission.id, {
      onDelete: "set null",
    }),
    priority: varchar("priority", {
      enum: ["low", "medium", "high", "urgent"],
      length: 16,
    })
      .notNull()
      .default("medium"),
    repliedAt: timestamp("repliedAt", { withTimezone: true }),
    sourceId: text("sourceId").notNull(),
    sourceKind: varchar("sourceKind", {
      enum: ["meeting", "call"],
      length: 16,
    }).notNull(),
    status: varchar("status", {
      enum: ["open", "done", "cancelled", "escalated", "blocked"],
      length: 16,
    })
      .notNull()
      .default("open"),
    taskId: uuid("taskId").references(() => task.id, { onDelete: "set null" }),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    uniqueIndex("InteractionCommitment_userId_key_idx").on(
      table.userId,
      table.key
    ),
    index("InteractionCommitment_followupKey_idx").on(table.followupKey),
    index("InteractionCommitment_userId_status_idx").on(
      table.userId,
      table.status
    ),
  ]
);

export type InteractionCommitment = InferSelectModel<
  typeof interactionCommitment
>;

export const CONTACT_SOURCES = [
  "call_number",
  "calendar_attendee",
  "owner_confirmed",
  "existing_lead",
  "recall_email",
  "name_mapping",
  "participant_stated",
] as const;
export type ContactSource = (typeof CONTACT_SOURCES)[number];

// One person per business. Identifiers live on ContactIdentifier so a later CRM
// can keep the same row when a person has both a phone and an email.
export const contact = pgTable(
  "Contact",
  {
    company: varchar("company", { length: 200 }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Set when the person asks not to be contacted. Follow-ups, chasers,
    // and outreach skip a contact with this flag.
    doNotContact: boolean("doNotContact").notNull().default(false),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    leadId: uuid("leadId").references(() => autopilotLead.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 200 }),
    source: varchar("source", {
      enum: [
        "call_number",
        "calendar_attendee",
        "owner_confirmed",
        "existing_lead",
        "recall_email",
        "name_mapping",
        "participant_stated",
      ],
      length: 32,
    }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // New contacts start unverified. Trusted sources set this when the
    // address is saved. Existing rows keep the value they already have.
    verified: boolean("verified").notNull().default(false),
    verifiedAt: timestamp("verifiedAt", { withTimezone: true }),
  },
  (table) => [
    index("Contact_userId_idx").on(table.userId),
    index("Contact_leadId_idx").on(table.leadId),
  ]
);
export type Contact = InferSelectModel<typeof contact>;

export const contactIdentifier = pgTable(
  "ContactIdentifier",
  {
    contactId: uuid("contactId")
      .notNull()
      .references(() => contact.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kind: varchar("kind", { enum: ["email", "phone"], length: 16 }).notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Lowercased email or E.164 phone. Unique per business so two people
    // cannot share the same address.
    value: varchar("value", { length: 320 }).notNull(),
  },
  (table) => [
    uniqueIndex("ContactIdentifier_userId_value_idx").on(
      table.userId,
      table.value
    ),
    index("ContactIdentifier_contactId_idx").on(table.contactId),
  ]
);
export type ContactIdentifier = InferSelectModel<typeof contactIdentifier>;

export const contactInteraction = pgTable(
  "ContactInteraction",
  {
    contactId: uuid("contactId")
      .notNull()
      .references(() => contact.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    followupKey: text("followupKey")
      .notNull()
      .references(() => interactionFollowup.key, { onDelete: "cascade" }),
    kind: varchar("kind", {
      enum: ["meeting", "call", "reply", "chase"],
      length: 16,
    })
      .notNull()
      .default("meeting"),
    occurredAt: timestamp("occurredAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    replyText: text("replyText"),
    summary: text("summary"),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("ContactInteraction_contact_followup_idx").on(
      table.contactId,
      table.followupKey
    ),
    index("ContactInteraction_followupKey_idx").on(table.followupKey),
    index("ContactInteraction_contactId_occurredAt_idx").on(
      table.contactId,
      table.occurredAt
    ),
  ]
);

// Owner-confirmed meeting display name to email. Reused on later meetings.
export const participantNameMap = pgTable(
  "ParticipantNameMap",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    declined: boolean("declined").notNull().default(false),
    email: varchar("email", { length: 320 }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    nameKey: varchar("nameKey", { length: 200 }).notNull(),
    source: varchar("source", { length: 32 })
      .notNull()
      .default("owner_confirmed"),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("ParticipantNameMap_user_name_idx").on(
      table.userId,
      table.nameKey
    ),
  ]
);
export type ParticipantNameMap = InferSelectModel<typeof participantNameMap>;

// One row per item the agent has reviewed for the owner, keyed by what the item was
// and its state (for example "task:<id>:overdue"). A check-in skips anything
// surfaced recently, so the owner is not sent the same nudge every few hours.
export const ownerSurfaced = pgTable(
  "OwnerSurfaced",
  {
    subject: text("subject").notNull(),
    surfacedAt: timestamp("surfacedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id),
  },
  (table) => [primaryKey({ columns: [table.userId, table.subject] })]
);

// Autopilots: a goal a business sets, which the agent works toward on its own. Each has a target
// profile, the channels it may use, and a budget. The lead loop is the first kind.
export const autopilot = pgTable(
  "Autopilot",
  {
    budgetCents: integer("budgetCents").notNull().default(0),
    channels: json("channels").$type<string[]>().notNull().default([]),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deadline: timestamp("deadline", { withTimezone: true }),
    goal: text("goal").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kind: varchar("kind", { length: 40 }).notNull(),
    lastReport: text("lastReport"),
    lastRunAt: timestamp("lastRunAt", { withTimezone: true }),
    leaseToken: varchar("leaseToken", { length: 64 }),
    leaseUntil: timestamp("leaseUntil", { withTimezone: true }),
    name: varchar("name", { length: 120 }).notNull(),
    profile: json("profile")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    spentCents: integer("spentCents").notNull().default(0),
    status: varchar("status", {
      enum: ["active", "paused", "stopped", "completed"],
      length: 16,
    })
      .notNull()
      .default("active"),
    target: integer("target").notNull().default(0),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("Autopilot_userId_idx").on(table.userId)]
);

// A lead found for an autopilot. The key is how we recognise the same person again, so nobody is
// contacted twice, across autopilots, by mistake.
export const autopilotLead = pgTable(
  "AutopilotLead",
  {
    autopilotId: uuid("autopilotId")
      .notNull()
      .references(() => autopilot.id, { onDelete: "cascade" }),
    company: varchar("company", { length: 200 }),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    domain: varchar("domain", { length: 200 }),
    email: varchar("email", { length: 320 }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    leadKey: varchar("leadKey", { length: 400 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    profile: json("profile")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    score: integer("score").notNull().default(0),
    source: varchar("source", { length: 80 }).notNull(),
    status: varchar("status", {
      enum: [
        "new",
        "enriched",
        "scored",
        "qualified",
        "contacted",
        "replied",
        "not_interested",
        "bounced",
        "do_not_contact",
        "won",
      ],
      length: 24,
    })
      .notNull()
      .default("new"),
    title: varchar("title", { length: 200 }),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("AutopilotLead_autopilot_key_idx").on(
      table.autopilotId,
      table.leadKey
    ),
    index("AutopilotLead_userId_key_idx").on(table.userId, table.leadKey),
  ]
);

// Every message the autopilot sends, and any reply it reads back, with the times.
export const autopilotTouch = pgTable(
  "AutopilotTouch",
  {
    body: text("body").notNull(),
    channel: varchar("channel", { length: 40 }).notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    leadId: uuid("leadId")
      .notNull()
      .references(() => autopilotLead.id, { onDelete: "cascade" }),
    providerRef: varchar("providerRef", { length: 200 }),
    replyAt: timestamp("replyAt", { withTimezone: true }),
    replyText: text("replyText"),
    sentAt: timestamp("sentAt", { withTimezone: true }).notNull(),
    subject: varchar("subject", { length: 300 }),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("AutopilotTouch_leadId_idx").on(table.leadId),
    index("AutopilotTouch_userId_idx").on(table.userId),
  ]
);

// A document a department specialist wrote for the owner: a report, a draft, or a table.
// Stored here when the owner has no Notion or Google Docs connected, and opened by link.
export const departmentDocument = pgTable(
  "DepartmentDocument",
  {
    body: text("body").notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    department: varchar("department", { length: 40 }).notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kind: varchar("kind", { length: 20 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("DepartmentDocument_userId_idx").on(table.userId)]
);

// Workspace autonomy for every background agent. Payments, deletions, calls and
// meeting joins always wait; ask-class actions follow autoApprove.
export const businessPolicy = pgTable("BusinessPolicy", {
  autoApprove: json("autoApprove").$type<string[]>().notNull().default([]),
  createdAt: timestamp("createdAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  quietHours: json("quietHours").$type<{
    endHour: number;
    startHour: number;
    timeZone: string;
  } | null>(),
  updatedAt: timestamp("updatedAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  userId: uuid("userId")
    .primaryKey()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export type BusinessPolicyRow = InferSelectModel<typeof businessPolicy>;

export type InstalledRecipeConfig = {
  notes?: string;
  timezone?: string;
};

export type RecipeKpiTargets = Record<string, string>;

export type RecipeApprovalPolicy = {
  autoApprove?: string[];
};

// An installed business recipe: catalog definition plus the owner's schedule,
// trigger binding, KPI targets and approval policy.
export const installedRecipe = pgTable(
  "InstalledRecipe",
  {
    approvalPolicy: json("approvalPolicy")
      .$type<RecipeApprovalPolicy>()
      .notNull()
      .default({}),
    config: json("config").$type<InstalledRecipeConfig>().notNull().default({}),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kpiTargets: json("kpiTargets")
      .$type<RecipeKpiTargets>()
      .notNull()
      .default({}),
    lastRunAt: timestamp("lastRunAt", { withTimezone: true }),
    nextRunAt: timestamp("nextRunAt", { withTimezone: true }),
    recipeId: varchar("recipeId", { length: 120 }).notNull(),
    scheduleKind: varchar("scheduleKind", { length: 40 }),
    status: varchar("status", {
      enum: ["enabled", "paused"],
      length: 16,
    })
      .notNull()
      .default("enabled"),
    title: varchar("title", { length: 200 }).notNull(),
    triggerFilter: json("triggerFilter").$type<Record<string, unknown>>(),
    triggerSlug: text("triggerSlug"),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("InstalledRecipe_userId_recipeId_idx").on(
      table.userId,
      table.recipeId
    ),
    index("InstalledRecipe_status_nextRunAt_idx").on(
      table.status,
      table.nextRunAt
    ),
    index("InstalledRecipe_userId_triggerSlug_idx").on(
      table.userId,
      table.triggerSlug
    ),
  ]
);

export type InstalledRecipe = InferSelectModel<typeof installedRecipe>;

export const recipeRun = pgTable(
  "RecipeRun",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    error: text("error"),
    finishedAt: timestamp("finishedAt", { withTimezone: true }),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    idempotencyKey: varchar("idempotencyKey", { length: 160 }).notNull(),
    installedRecipeId: uuid("installedRecipeId")
      .notNull()
      .references(() => installedRecipe.id, { onDelete: "cascade" }),
    outputSummary: text("outputSummary"),
    retryCount: integer("retryCount").notNull().default(0),
    startedAt: timestamp("startedAt", { withTimezone: true }),
    status: varchar("status", {
      enum: [
        "queued",
        "running",
        "waiting_approval",
        "succeeded",
        "failed",
        "dead",
      ],
      length: 24,
    })
      .notNull()
      .default("queued"),
    stepSummary: text("stepSummary"),
    triggerEventId: text("triggerEventId"),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("RecipeRun_idempotencyKey_idx").on(table.idempotencyKey),
    index("RecipeRun_userId_createdAt_idx").on(table.userId, table.createdAt),
    index("RecipeRun_installedRecipeId_idx").on(table.installedRecipeId),
  ]
);

export type RecipeRun = InferSelectModel<typeof recipeRun>;

// Per-trigger filters so noisy webhooks never start an automation run.
export const eventTriggerFilter = pgTable(
  "EventTriggerFilter",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    enabled: boolean("enabled").notNull().default(true),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    rules: json("rules").$type<EventFilterRules>().notNull().default({}),
    triggerSlug: text("triggerSlug").notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("EventTriggerFilter_userId_triggerSlug_idx").on(
      table.userId,
      table.triggerSlug
    ),
  ]
);

export type EventFilterRules = {
  exclude?: Record<string, string>;
  include?: Record<string, string>;
};

export type EventTriggerFilter = InferSelectModel<typeof eventTriggerFilter>;

// Dead-letter visibility for background runs that exhausted retries.
export const backgroundFailure = pgTable(
  "BackgroundFailure",
  {
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    error: text("error").notNull(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    source: varchar("source", { length: 40 }).notNull(),
    sourceId: text("sourceId").notNull(),
    status: varchar("status", {
      enum: ["open", "acked"],
      length: 16,
    })
      .notNull()
      .default("open"),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("BackgroundFailure_source_sourceId_idx").on(
      table.source,
      table.sourceId
    ),
    index("BackgroundFailure_userId_status_idx").on(table.userId, table.status),
  ]
);

export type BackgroundFailure = InferSelectModel<typeof backgroundFailure>;

// One row per System 1 decision. Written fire-and-forget; a failed insert never
// changes routing or approvals.
export const decisionLog = pgTable(
  "DecisionLog",
  {
    chatId: uuid("chatId"),
    confidence: real("confidence"),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    kind: varchar("kind", { length: 40 }).notNull(),
    latencyMs: integer("latencyMs"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
    missionId: uuid("missionId"),
    modelId: varchar("modelId", { length: 120 }).notNull(),
    outcome: varchar("outcome", { length: 40 }).notNull(),
    probabilities: jsonb("probabilities"),
    shadowMode: boolean("shadowMode").notNull().default(false),
    userId: uuid("userId").references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    index("DecisionLog_userId_createdAt_idx").on(table.userId, table.createdAt),
    index("DecisionLog_kind_createdAt_idx").on(table.kind, table.createdAt),
  ]
);

export type DecisionLog = InferSelectModel<typeof decisionLog>;

// Skills the agent has already loaded for one task scope (chat, call, meeting,
// mission, recipe). Reused while the task is open so the agent does not reload
// the same skill before every tool call.
export const skillLoad = pgTable(
  "SkillLoad",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    scope: varchar("scope", { length: 120 }).notNull(),
    skillName: varchar("skillName", { length: 64 }).notNull(),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("SkillLoad_userId_scope_skillName_idx").on(
      table.userId,
      table.scope,
      table.skillName
    ),
  ]
);

export type SkillLoad = InferSelectModel<typeof skillLoad>;

// One billed Forge call. The unique call id makes a Treg idempotent replay and
// an async settlement apply once. pending stays true until charged_micro is final.
export const forgeCall = pgTable(
  "ForgeCall",
  {
    billedCustomerUsd: real("billedCustomerUsd").notNull().default(0),
    billedProviderUsd: real("billedProviderUsd").notNull().default(0),
    callId: varchar("callId", { length: 120 }).primaryKey().notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    overage: boolean("overage").notNull().default(false),
    pending: boolean("pending").notNull().default(false),
    settled: boolean("settled").notNull().default(false),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    usageEventId: uuid("usageEventId"),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("ForgeCall_userId_idx").on(table.userId)]
);

export type ForgeCall = InferSelectModel<typeof forgeCall>;

// Durable claim for a Polar usage event. The unique source and idempotency key
// are taken before usage is written or Polar is called, so a webhook or QStash
// retry can finish a partial charge without sending a second Polar event.
export const billingCharge = pgTable(
  "BillingCharge",
  {
    createdAt: timestamp("createdAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    idempotencyKey: varchar("idempotencyKey", { length: 200 }).notNull(),
    kind: varchar("kind", { length: 40 }).notNull(),
    payload: jsonb("payload").$type<Record<string, number> | null>(),
    polarReported: boolean("polarReported").notNull().default(false),
    sourceId: varchar("sourceId", { length: 80 }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true })
      .notNull()
      .defaultNow(),
    usageRecorded: boolean("usageRecorded").notNull().default(false),
    userId: uuid("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("BillingCharge_idempotencyKey_idx").on(table.idempotencyKey),
    uniqueIndex("BillingCharge_userId_kind_sourceId_idx").on(
      table.userId,
      table.kind,
      table.sourceId
    ),
  ]
);

export type BillingCharge = InferSelectModel<typeof billingCharge>;

// Cached read-only sweep plans for connected-app check-ins. One row per
// Composio toolkit, shared across owners. Refresh weekly or when the tool
// list hash changes. Repeated execution failures block the plan until later.
export const appSweepPlan = pgTable("AppSweepPlan", {
  blockedUntil: timestamp("blockedUntil", { withTimezone: true }),
  category: varchar("category", { length: 40 }).notNull(),
  failCount: integer("failCount").notNull().default(0),
  generatedAt: timestamp("generatedAt", { withTimezone: true })
    .notNull()
    .defaultNow(),
  lastError: text("lastError"),
  lastFailedAt: timestamp("lastFailedAt", { withTimezone: true }),
  plan: jsonb("plan").$type<Record<string, unknown>>().notNull(),
  toolkitSlug: varchar("toolkitSlug", { length: 80 }).primaryKey().notNull(),
  toolListHash: text("toolListHash").notNull(),
});

export type AppSweepPlan = InferSelectModel<typeof appSweepPlan>;
