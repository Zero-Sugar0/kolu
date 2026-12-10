import "server-only";

import type { ModelMessage } from "ai";
import { storeAgentFile } from "@/lib/files/agent-files";
import { ownedPathnameFromUrl, readOwnedFile } from "@/lib/files/uploads";

// A computer screenshot is stored as a file, and its tool result carries only the
// link. The model sees the image for the newest screenshot alone, so older ones
// do not add to the tokens of every later step.
export const SCREENSHOT_URL_KEY = "screenshotUrl";

export async function storeScreenshot(
  base64: string,
  userId: string
): Promise<string> {
  const file = await storeAgentFile({
    content: base64,
    encoding: "base64",
    mediaType: "image/png",
    name: "screenshot",
    userId,
  });
  return file.url;
}

type Details = Record<string, unknown>;
type Shot = { details: Details; url: string };

// Reads a screenshot tool result, whether it is still the link form or already
// the image form.
function shotOf(part: unknown): Shot | null {
  const candidate = part as {
    output?: { type?: string; value?: unknown };
    type?: string;
  };
  if (candidate?.type !== "tool-result" || !candidate.output) {
    return null;
  }
  const { output } = candidate;
  if (output.type === "json") {
    const value = (output.value ?? {}) as Details;
    const url = value[SCREENSHOT_URL_KEY];
    if (typeof url !== "string") {
      return null;
    }
    const { [SCREENSHOT_URL_KEY]: _url, ...details } = value;
    return { details, url };
  }
  if (output.type === "content" && Array.isArray(output.value)) {
    const text = output.value.find(
      (item: { type?: string }) => item?.type === "text"
    ) as { text?: string } | undefined;
    try {
      const details = JSON.parse(text?.text ?? "{}") as Details;
      const url = details[SCREENSHOT_URL_KEY];
      if (typeof url !== "string") {
        return null;
      }
      const { [SCREENSHOT_URL_KEY]: _url, ...rest } = details;
      return { details: rest, url };
    } catch {
      return null;
    }
  }
  return null;
}

export type ScreenshotRead = (
  pathname: string
) => Promise<{ data: Buffer } | null>;

// Keeps the newest screenshot as an image for the model, and every older one as
// its link alone. Returns the same array when nothing changes.
export async function withLatestScreenshot(
  messages: ModelMessage[],
  userId: string,
  read: ScreenshotRead = readOwnedFile
): Promise<ModelMessage[]> {
  const found: Array<{ m: number; p: number; shot: Shot }> = [];
  messages.forEach((message, m) => {
    if (message.role !== "tool" || !Array.isArray(message.content)) {
      return;
    }
    message.content.forEach((part, p) => {
      const shot = shotOf(part);
      if (shot) {
        found.push({ m, p, shot });
      }
    });
  });
  if (found.length === 0) {
    return messages;
  }

  const latest = found.length - 1;
  const latestPath = ownedPathnameFromUrl(found[latest].shot.url, userId);
  const latestStored = latestPath ? await read(latestPath) : null;
  const latestImage = latestStored?.data ?? null;
  let changed = false;
  const copy = messages.map((message) =>
    message.role === "tool" && Array.isArray(message.content)
      ? { ...message, content: [...message.content] }
      : message
  );
  for (let index = 0; index < found.length; index += 1) {
    const { m, p, shot } = found[index];
    const target = copy[m] as { content: unknown[] };
    let output: unknown = {
      type: "json",
      value: { ...shot.details, [SCREENSHOT_URL_KEY]: shot.url },
    };
    if (index === latest && latestImage) {
      output = {
        type: "content",
        value: [
          {
            text: JSON.stringify({
              ...shot.details,
              [SCREENSHOT_URL_KEY]: shot.url,
            }),
            type: "text",
          },
          {
            data: latestImage.toString("base64"),
            mediaType: "image/png",
            type: "image-data",
          },
        ],
      };
    }
    const part = target.content[p] as { output: unknown };
    if (JSON.stringify(part.output) !== JSON.stringify(output)) {
      target.content[p] = { ...(part as object), output };
      changed = true;
    }
  }
  return changed ? copy : messages;
}
