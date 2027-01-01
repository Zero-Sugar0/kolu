import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import { isPublicHttpUrl } from "@/lib/security/public-url";

const MAX_REDIRECTS = 5;

export type LookupAddress = {
  address: string;
  family: number;
};

export type LookupAll = (hostname: string) => Promise<LookupAddress[]>;

export class BlockedAddressError extends Error {
  constructor(message = "That address is not a public internet host.") {
    super(message);
    this.name = "BlockedAddressError";
  }
}

function ipv4Octets(address: string): [number, number, number, number] | null {
  const parts = address.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const octets = parts.map((part) => Number(part));
  if (
    octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)
  ) {
    return null;
  }
  return [octets[0], octets[1], octets[2], octets[3]];
}

function mappedIpv4(address: string): string | null {
  const lower = address.toLowerCase();
  if (lower.startsWith("::ffff:")) {
    const tail = lower.slice("::ffff:".length);
    if (isIP(tail) === 4) {
      return tail;
    }
    const hex = tail.split(":");
    if (hex.length === 2) {
      const high = Number.parseInt(hex[0] ?? "", 16);
      const low = Number.parseInt(hex[1] ?? "", 16);
      if (Number.isInteger(high) && Number.isInteger(low)) {
        return `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`;
      }
    }
  }
  return null;
}

function isBlockedIpv4(address: string): boolean {
  const octets = ipv4Octets(address);
  if (!octets) {
    return true;
  }
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

function isBlockedIpv6(address: string): boolean {
  const lower = address.toLowerCase();
  if (lower === "::" || lower === "::1") {
    return true;
  }
  if (
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80")
  ) {
    return true;
  }
  const mapped = mappedIpv4(lower);
  if (mapped) {
    return isBlockedIpv4(mapped);
  }
  return false;
}

// True for loopback, private, link-local, metadata, multicast, CGNAT, and
// IPv4-mapped forms of those ranges.
export function isBlockedIp(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    return isBlockedIpv4(address);
  }
  if (version === 6) {
    return isBlockedIpv6(address);
  }
  const mapped = mappedIpv4(address);
  if (mapped) {
    return isBlockedIpv4(mapped);
  }
  return true;
}

export async function defaultLookupAll(
  hostname: string
): Promise<LookupAddress[]> {
  const results = await dnsLookup(hostname, { all: true, verbatim: true });
  return results.map((result) => ({
    address: result.address,
    family: result.family,
  }));
}

export async function resolvePublicAddresses(
  hostname: string,
  lookupAll: LookupAll = defaultLookupAll
): Promise<LookupAddress[]> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isBlockedIp(host)) {
      throw new BlockedAddressError();
    }
    return [{ address: host, family: isIP(host) }];
  }
  const results = await lookupAll(host);
  if (results.length === 0) {
    throw new BlockedAddressError("That host did not resolve.");
  }
  for (const result of results) {
    if (isBlockedIp(result.address)) {
      throw new BlockedAddressError();
    }
  }
  return results;
}

export async function assertPublicResolvedUrl(
  raw: string,
  lookupAll: LookupAll = defaultLookupAll
): Promise<URL> {
  if (!isPublicHttpUrl(raw)) {
    throw new BlockedAddressError();
  }
  const url = new URL(raw);
  await resolvePublicAddresses(url.hostname, lookupAll);
  return url;
}

function pinnedLookup(lookupAll: LookupAll) {
  return (
    hostname: string,
    options: { all?: boolean },
    callback: (
      error: NodeJS.ErrnoException | null,
      address: string | LookupAddress[],
      family?: number
    ) => void
  ) => {
    resolvePublicAddresses(hostname, lookupAll)
      .then((results) => {
        if (options.all) {
          callback(null, results);
          return;
        }
        const [chosen] = results;
        if (!chosen) {
          callback(new BlockedAddressError(), "", 4);
          return;
        }
        callback(null, chosen.address, chosen.family);
      })
      .catch((error: unknown) => {
        const wrapped =
          error instanceof Error ? error : new BlockedAddressError();
        callback(wrapped, "", 4);
      });
  };
}

export function createPinnedAgent(lookupAll: LookupAll = defaultLookupAll) {
  return new Agent({
    connect: {
      lookup: pinnedLookup(lookupAll),
    },
  });
}

type FetchLike = (
  input: string,
  init?: RequestInit & { dispatcher?: Agent }
) => Promise<Response>;

async function pinnedFetch(
  input: string,
  init: RequestInit & { dispatcher?: Agent },
  agent: Agent
): Promise<Response> {
  const response = await undiciFetch(input, {
    ...(init as object),
    dispatcher: agent,
  } as Parameters<typeof undiciFetch>[1]);
  return response as unknown as Response;
}

// Fetches a public URL, resolving DNS at connect time and pinning the checked
// address. Redirects are followed only after the next hop is checked again.
export async function fetchPublicUrl(
  raw: string,
  init: RequestInit = {},
  deps: {
    fetch?: FetchLike;
    lookupAll?: LookupAll;
  } = {}
): Promise<Response> {
  const lookupAll = deps.lookupAll ?? defaultLookupAll;
  const agent = createPinnedAgent(lookupAll);
  const fetcher: FetchLike =
    deps.fetch ??
    ((input, requestInit) => pinnedFetch(input, requestInit ?? {}, agent));

  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    // Redirect hops must be checked in order: each Location depends on the last response.
    // biome-ignore lint/performance/noAwaitInLoops: sequential redirect validation
    await assertPublicResolvedUrl(current, lookupAll);
    const response = await fetcher(current, {
      ...init,
      dispatcher: agent,
      redirect: "manual",
    });
    if (response.status < 300 || response.status >= 400) {
      return response;
    }
    const location = response.headers.get("location");
    if (!location) {
      return response;
    }
    current = new URL(location, current).toString();
  }
  throw new BlockedAddressError("Too many redirects.");
}
