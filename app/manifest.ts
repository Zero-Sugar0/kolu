import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: "#ffffff",
    description:
      "Kolu is your thoughtful AI assistant for questions, writing, and ideas.",
    display: "standalone",
    icons: [
      {
        purpose: "any",
        sizes: "512x512",
        src: "/kolu-logo.png",
        type: "image/png",
      },
    ],
    name: "Kolu — AI assistant",
    short_name: "Kolu",
    start_url: "/",
    theme_color: "#ffffff",
  };
}
