import { z } from "zod";

// A file is either an absolute link or an upload the owner made, served from
// this app's own /api/files route. Uploads are private, so only the owner can
// open them; the chat route checks that when it reads them.
const FILES_ROUTE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/files/`;

const fileUrlSchema = z
  .string()
  .max(2048)
  .refine(
    (url) => z.url().safeParse(url).success || url.startsWith(FILES_ROUTE),
    "Invalid file link"
  );

const textPartSchema = z.object({
  text: z.string().min(1).max(2000),
  type: z.enum(["text"]),
});

const filePartSchema = z.object({
  mediaType: z.enum(["image/jpeg", "image/png"]),
  name: z.string().min(1).max(100),
  type: z.enum(["file"]),
  url: fileUrlSchema,
});

const partSchema = z.union([textPartSchema, filePartSchema]);

const userMessageSchema = z.object({
  id: z.uuid(),
  parts: z.array(partSchema),
  role: z.enum(["user"]),
});

const toolApprovalMessageSchema = z.object({
  id: z.string(),
  parts: z.array(z.record(z.string(), z.unknown())),
  role: z.enum(["user", "assistant"]),
});

export const postRequestBodySchema = z.object({
  id: z.uuid(),
  message: userMessageSchema.optional(),
  messages: z.array(toolApprovalMessageSchema).optional(),
  selectedChatModel: z.string(),
  selectedVisibilityType: z.enum(["public", "private"]),
});

export type PostRequestBody = z.infer<typeof postRequestBodySchema>;
