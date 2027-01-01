import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";
import { securityHeaders } from "./lib/security/headers";

const basePath = process.env.IS_DEMO === "1" ? "/demo" : "";

const nextConfig: NextConfig = {
  ...(basePath
    ? {
        assetPrefix: "/demo-assets",
        basePath,
        redirects: async () => [
          {
            basePath: false,
            destination: basePath,
            permanent: false,
            source: "/",
          },
        ],
      }
    : {}),
  cacheComponents: true,
  devIndicators: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  experimental: {
    cachedNavigations: true,
    inlineCss: true,
    prefetchInlining: true,
    turbopackFileSystemCacheForDev: true,
  },
  headers: async () => [
    {
      headers: securityHeaders(),
      source: "/:path*",
    },
  ],
  images: {
    remotePatterns: [
      {
        hostname: "avatar.vercel.sh",
      },
      {
        hostname: "*.public.blob.vercel-storage.com",
        protocol: "https",
      },
      {
        hostname: "logos.composio.dev",
        protocol: "https",
      },
    ],
  },
  logging: {
    fetches: {
      fullUrl: false,
    },
    incomingRequests: false,
  },
  // Skill bodies and the mission operator skill are read from disk at runtime,
  // so those files must ship with every function that can load a skill.
  outputFileTracingIncludes: {
    "/.well-known/workflow/v1/flow": ["./lib/skills/bodies.json"],
    "/api/agent/autopilot": ["./lib/skills/bodies.json"],
    "/api/agent/callback": ["./lib/skills/bodies.json"],
    "/api/agent/daily-check": ["./lib/skills/bodies.json"],
    "/api/agent/event": ["./lib/skills/bodies.json"],
    "/api/agent/followup": ["./lib/skills/bodies.json"],
    "/api/agent/recipes": ["./lib/skills/bodies.json"],
    "/api/autopilot/[id]/run": ["./lib/skills/bodies.json"],
    "/api/chat": ["./lib/skills/bodies.json"],
    "/api/chat/[id]/stream": ["./lib/skills/bodies.json"],
    "/api/meetings/tools/[meetingId]/[name]": ["./lib/skills/bodies.json"],
    "/api/recipes/[id]/run": ["./lib/skills/bodies.json"],
    "/api/webhooks/composio": ["./lib/skills/bodies.json"],
    "/api/webhooks/photon": ["./lib/skills/bodies.json"],
    "/api/webhooks/slack": ["./lib/skills/bodies.json"],
    "/api/webhooks/telegram": ["./lib/skills/bodies.json"],
    "/api/webhooks/whatsapp": ["./lib/skills/bodies.json"],
    "/api/workflows/missions": [
      "./lib/missions/skills/**/*",
      "./lib/skills/bodies.json",
    ],
  },
  poweredByHeader: false,
  reactCompiler: true,
  // The SVG rasterizer ships a native binary, so it is loaded at run time rather than bundled.
  serverExternalPackages: ["@resvg/resvg-js"],
};

export default withWorkflow(withBotId(nextConfig));
