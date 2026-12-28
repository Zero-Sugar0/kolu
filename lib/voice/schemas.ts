// Input rules for the Calls page API. Pure, so they can be tested directly.
import { z } from "zod";
import { briefSchema } from "@/lib/voice/brief";
import { isCurrencyCode, normalizeDomain } from "@/lib/voice/business";
import {
  DEFAULT_NUMBER_COUNTRY,
  NUMBER_COUNTRIES,
} from "@/lib/voice/number-country";
import { THINK_OPTIONS, thinkKey, VOICE_OPTIONS } from "@/lib/voice/options";

const E164 = /^\+[1-9]\d{6,14}$/;
const THINK_KEYS = THINK_OPTIONS.map((option) => thinkKey(option));
const VOICE_IDS = VOICE_OPTIONS.map((voice) => voice.id);

export const businessInputSchema = z.object({
  address: z.string().trim().max(300).default(""),
  addressParts: z
    .object({
      city: z.string().trim().max(80).default(""),
      country: z.string().trim().max(80).default(""),
      line1: z.string().trim().max(120).default(""),
      line2: z.string().trim().max(120).default(""),
      state: z.string().trim().max(80).default(""),
      zip: z.string().trim().max(20).default(""),
    })
    .default({
      city: "",
      country: "",
      line1: "",
      line2: "",
      state: "",
      zip: "",
    }),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .default("")
    .refine((value) => value === "" || isCurrencyCode(value), {
      message: "Choose a currency from the list",
    }),
  description: z.string().trim().max(2000).default(""),
  domain: z
    .string()
    .trim()
    .max(253)
    .default("")
    .refine((value) => normalizeDomain(value) !== null, {
      message: "Enter the website domain, such as example.com",
    })
    .transform((value) => normalizeDomain(value) ?? ""),
  hours: z.string().trim().max(500).default(""),
  industry: z.string().trim().max(120).default(""),
  name: z
    .string()
    .trim()
    .min(1, "Enter the business name the caller should hear")
    .max(120),
  policies: z.string().trim().max(3000).default(""),
});

export const agentInputSchema = z.object({
  apps: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        slug: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/),
      })
    )
    .max(50)
    .default([]),
  greeting: z.string().max(500).default(""),
  mayDo: z.string().max(2000).default(""),
  mayNotDo: z.string().max(2000).default(""),
  name: z.string().trim().min(1).max(120),
  think: z.enum(THINK_KEYS as [string, ...string[]]),
  transferNumber: z
    .union([z.string().regex(E164), z.literal("")])
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
  voice: z.enum(VOICE_IDS as [string, ...string[]]),
});

export type AgentInput = z.infer<typeof agentInputSchema>;

// Turns the form's values into the columns we store.
export function agentColumns(input: AgentInput) {
  const [provider, model] = input.think.split(":") as [string, string];
  return {
    apps: input.apps,
    greeting: input.greeting,
    mayDo: input.mayDo,
    mayNotDo: input.mayNotDo,
    name: input.name,
    thinkModel: model,
    thinkProvider: provider,
    transferNumber: input.transferNumber ?? null,
    voice: input.voice,
  };
}

export const numberCountrySchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.enum(NUMBER_COUNTRIES));

export const buyNumberSchema = z.object({
  country: numberCountrySchema.default(DEFAULT_NUMBER_COUNTRY),
  e164: z.string().regex(E164, "Use a full number starting with +"),
  locality: z.string().max(120).nullable().optional(),
  region: z.string().max(60).nullable().optional(),
});

export const assignNumberSchema = z.object({
  agentId: z.string().uuid().nullable(),
});

// The owner must tick the confirmation: the number and the brief were reviewed.
export const outboundCallSchema = z.object({
  agentId: z.string().uuid(),
  brief: briefSchema,
  confirmed: z.literal(true, {
    message: "Confirm the number and the brief before the call is placed",
  }),
  numberId: z.string().uuid(),
  to: z.string().regex(E164, "Use a full number starting with +"),
});

export const doNotCallSchema = z.object({
  e164: z.string().regex(E164, "Use a full number starting with +"),
});
