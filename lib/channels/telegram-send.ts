import "server-only";

type TelegramPostable = unknown;

type TelegramFileUpload = {
  data: Buffer | Blob | ArrayBuffer;
  filename: string;
  mimeType?: string;
};

type TelegramRawMessage = {
  id: string;
  raw: unknown;
  threadId: string;
};

import {
  splitTelegramHtml,
  stripTelegramHtml,
  TELEGRAM_CAPTION_LIMIT,
  telegramHtml,
  truncateTelegramHtml,
} from "@/lib/channels/telegram-html";

// Thin Telegram Bot API sender. Chat SDK still owns webhooks and the other
// channels. Every Telegram send and edit goes through here so formatting is
// HTML, not the adapter's MarkdownV2 / sendRichMessage path.

export type TelegramTarget = {
  businessConnectionId?: string;
  chatId: string;
  messageThreadId?: number;
};

export type TelegramSendDeps = {
  fetch?: (url: string, init?: RequestInit) => Promise<Response> | Response;
  token?: string;
};

type TelegramApiResult = {
  description?: string;
  error_code?: number;
  ok: boolean;
  result?: { message_id?: number };
};

const PARSE_ERROR = /can't parse entities/i;

export function parseTelegramThreadId(threadId: string): TelegramTarget {
  const [prefix, first, second, third] = threadId.split(":");
  if (prefix !== "telegram") {
    throw new Error(`Invalid Telegram thread ID: ${threadId}`);
  }
  if (first === "biz") {
    const businessConnectionId = second;
    const chatId = third;
    if (!(businessConnectionId && chatId)) {
      throw new Error(`Invalid Telegram business thread ID: ${threadId}`);
    }
    return { businessConnectionId, chatId };
  }
  const chatId = first;
  if (!chatId) {
    throw new Error(`Invalid Telegram thread ID: ${threadId}`);
  }
  const topic = second;
  if (!topic) {
    return { chatId };
  }
  const messageThreadId = Number.parseInt(topic, 10);
  if (!Number.isFinite(messageThreadId)) {
    throw new Error(
      `Invalid Telegram thread topic ID in thread ID: ${threadId}`
    );
  }
  return { chatId, messageThreadId };
}

export function telegramSourceText(message: TelegramPostable): string {
  if (typeof message === "string") {
    return message;
  }
  if (!message || typeof message !== "object") {
    return "";
  }
  const record = message as Record<string, unknown>;
  if (typeof record.raw === "string") {
    return record.raw;
  }
  if (typeof record.markdown === "string") {
    return record.markdown;
  }
  if ("card" in record) {
    return cardText(record.card);
  }
  if (isCardElement(message)) {
    return cardText(message);
  }
  return "";
}

export function telegramHtmlFromPostable(message: TelegramPostable): string {
  return telegramHtml(telegramSourceText(message));
}

export async function sendTelegramPostable(
  threadId: string,
  message: TelegramPostable,
  replyToMessageId?: string,
  deps?: TelegramSendDeps
): Promise<TelegramRawMessage> {
  const target = parseTelegramThreadId(threadId);
  const files = filesFrom(message);
  const html = telegramHtmlFromPostable(message);
  const replyMarkup = replyMarkupFrom(message);
  if (files.length > 0) {
    return sendTelegramFiles({
      caption: truncateTelegramHtml(html, TELEGRAM_CAPTION_LIMIT),
      deps,
      files,
      replyMarkup,
      replyToMessageId,
      target,
      threadId,
    });
  }
  const parts = splitTelegramHtml(html);
  let last: TelegramRawMessage | undefined;
  for (const [index, part] of parts.entries()) {
    // biome-ignore lint/performance/noAwaitInLoops: Telegram parts must stay in order
    last = await sendTelegramHtml({
      deps,
      html: part,
      replyMarkup: index === parts.length - 1 ? replyMarkup : undefined,
      replyToMessageId: index === 0 ? replyToMessageId : undefined,
      target,
      threadId,
    });
  }
  if (!last) {
    throw new Error("Telegram message text cannot be empty");
  }
  return last;
}

export async function editTelegramPostable(
  threadId: string,
  messageId: string,
  message: TelegramPostable,
  deps?: TelegramSendDeps
): Promise<TelegramRawMessage> {
  const target = parseTelegramThreadId(threadId);
  const html = telegramHtmlFromPostable(message);
  const replyMarkup = replyMarkupFrom(message);
  await telegramCall(
    "editMessageText",
    {
      ...targetParams(target),
      message_id: telegramMessageId(messageId),
      parse_mode: "HTML",
      reply_markup: replyMarkup ?? { inline_keyboard: [] },
      text: html,
    },
    html,
    deps
  );
  return {
    id: messageId,
    raw: { message_id: telegramMessageId(messageId) },
    threadId,
  };
}

async function sendTelegramFiles(input: {
  caption: string;
  deps?: TelegramSendDeps;
  files: TelegramFileUpload[];
  replyMarkup?: unknown;
  replyToMessageId?: string;
  target: TelegramTarget;
  threadId: string;
}): Promise<TelegramRawMessage> {
  let last: TelegramRawMessage | undefined;
  for (const [index, file] of input.files.entries()) {
    const form = new FormData();
    appendTarget(form, input.target);
    form.set("document", fileBlob(file), file.filename);
    if (index === 0 && input.caption) {
      form.set("caption", input.caption);
      form.set("parse_mode", "HTML");
    }
    if (index === 0 && input.replyMarkup) {
      form.set("reply_markup", JSON.stringify(input.replyMarkup));
    }
    if (index === 0 && input.replyToMessageId) {
      form.set(
        "reply_parameters",
        JSON.stringify({
          message_id: telegramMessageId(input.replyToMessageId),
        })
      );
    }
    // biome-ignore lint/performance/noAwaitInLoops: each document is sent in order
    const sent = await telegramForm(
      "sendDocument",
      form,
      input.caption,
      input.deps
    );
    last = rawMessage(input.threadId, sent);
  }
  if (!last) {
    throw new Error("Telegram file upload payload is empty");
  }
  return last;
}

async function sendTelegramHtml(input: {
  deps?: TelegramSendDeps;
  html: string;
  replyMarkup?: unknown;
  replyToMessageId?: string;
  target: TelegramTarget;
  threadId: string;
}): Promise<TelegramRawMessage> {
  const body: Record<string, unknown> = {
    ...targetParams(input.target),
    parse_mode: "HTML",
    text: input.html,
  };
  if (input.replyMarkup) {
    body.reply_markup = input.replyMarkup;
  }
  if (input.replyToMessageId) {
    body.reply_parameters = {
      message_id: telegramMessageId(input.replyToMessageId),
    };
  }
  const sent = await telegramCall("sendMessage", body, input.html, input.deps);
  return rawMessage(input.threadId, sent);
}

async function telegramCall(
  method: string,
  body: Record<string, unknown>,
  html: string,
  deps?: TelegramSendDeps
): Promise<TelegramApiResult> {
  const first = await telegramRequest(method, body, deps);
  if (first.ok) {
    return first;
  }
  if (isParseError(first) && body.parse_mode === "HTML") {
    const plain = {
      ...body,
      parse_mode: undefined,
      text: stripTelegramHtml(html),
    };
    const retry = await telegramRequest(method, plain, deps);
    if (retry.ok) {
      return retry;
    }
    throw telegramError(retry);
  }
  throw telegramError(first);
}

async function telegramForm(
  method: string,
  form: FormData,
  caption: string,
  deps?: TelegramSendDeps
): Promise<TelegramApiResult> {
  const first = await telegramRequest(method, form, deps);
  if (first.ok) {
    return first;
  }
  if (isParseError(first) && caption) {
    form.set("caption", stripTelegramHtml(caption));
    form.delete("parse_mode");
    const retry = await telegramRequest(method, form, deps);
    if (retry.ok) {
      return retry;
    }
    throw telegramError(retry);
  }
  throw telegramError(first);
}

async function telegramRequest(
  method: string,
  body: Record<string, unknown> | FormData,
  deps?: TelegramSendDeps
): Promise<TelegramApiResult> {
  const token = deps?.token ?? process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN is required to send a Telegram message."
    );
  }
  const fetchImpl = deps?.fetch ?? fetch;
  const response = await fetchImpl(
    `https://api.telegram.org/bot${token}/${method}`,
    body instanceof FormData
      ? { body, method: "POST" }
      : {
          body: JSON.stringify(body),
          headers: { "content-type": "application/json" },
          method: "POST",
        }
  );
  return (await response.json()) as TelegramApiResult;
}

function isParseError(result: TelegramApiResult): boolean {
  return (
    result.error_code === 400 && PARSE_ERROR.test(result.description ?? "")
  );
}

function telegramError(result: TelegramApiResult): Error {
  return new Error(result.description ?? "Telegram request failed");
}

function targetParams(target: TelegramTarget): Record<string, unknown> {
  const params: Record<string, unknown> = { chat_id: target.chatId };
  if (target.messageThreadId) {
    params.message_thread_id = target.messageThreadId;
  }
  if (target.businessConnectionId) {
    params.business_connection_id = target.businessConnectionId;
  }
  return params;
}

function appendTarget(form: FormData, target: TelegramTarget) {
  form.set("chat_id", target.chatId);
  if (target.messageThreadId) {
    form.set("message_thread_id", String(target.messageThreadId));
  }
  if (target.businessConnectionId) {
    form.set("business_connection_id", target.businessConnectionId);
  }
}

function rawMessage(
  threadId: string,
  result: TelegramApiResult
): TelegramRawMessage {
  const id = result.result?.message_id;
  return {
    id: id ? String(id) : "",
    raw: result.result ?? {},
    threadId,
  };
}

function telegramMessageId(messageId: string): number {
  const last = messageId.split(":").at(-1) ?? messageId;
  const parsed = Number.parseInt(last, 10);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid Telegram message ID: ${messageId}`);
  }
  return parsed;
}

function filesFrom(message: TelegramPostable): TelegramFileUpload[] {
  if (!message || typeof message !== "object") {
    return [];
  }
  const { files } = message as { files?: unknown };
  return Array.isArray(files) ? (files as TelegramFileUpload[]) : [];
}

function fileBlob(file: TelegramFileUpload): Blob {
  if (file.data instanceof Blob) {
    return file.data;
  }
  return new Blob([file.data], { type: file.mimeType });
}

function replyMarkupFrom(message: TelegramPostable): unknown {
  const card =
    message && typeof message === "object" && "card" in message
      ? (message as { card: unknown }).card
      : isCardElement(message)
        ? message
        : null;
  if (!card) {
    return;
  }
  const buttons = cardButtons(card);
  if (buttons.length === 0) {
    return;
  }
  return {
    inline_keyboard: [
      buttons.map((button) => ({
        callback_data: button.id,
        text: button.label,
      })),
    ],
  };
}

function cardButtons(card: unknown): { id: string; label: string }[] {
  const found: { id: string; label: string }[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") {
      return;
    }
    const record = node as Record<string, unknown>;
    if (
      (record.type === "button" || record.type === "Button") &&
      typeof record.id === "string" &&
      typeof record.label === "string"
    ) {
      found.push({ id: record.id, label: record.label });
    }
    if (Array.isArray(record.children)) {
      for (const child of record.children) {
        visit(child);
      }
    }
  };
  visit(card);
  return found;
}

function cardText(card: unknown): string {
  const lines: string[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") {
      return;
    }
    const record = node as Record<string, unknown>;
    if (typeof record.title === "string" && record.title) {
      lines.push(`**${record.title}**`);
    }
    if (typeof record.content === "string") {
      lines.push(record.content);
    }
    if (typeof record.children === "string") {
      lines.push(record.children);
    }
    if (typeof record.text === "string") {
      lines.push(record.text);
    }
    if (Array.isArray(record.children)) {
      for (const child of record.children) {
        visit(child);
      }
    }
  };
  visit(card);
  return lines.join("\n\n");
}

function isCardElement(message: TelegramPostable): boolean {
  return Boolean(
    message &&
      typeof message === "object" &&
      (message as { type?: unknown }).type === "card"
  );
}
