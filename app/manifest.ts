import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: "#ffffff",
    description:
      "Kolu is your business teammate: it plans, remembers, researches and gets work done with you.",
    display: "standalone",
    icons: [
      {
        purpose: "any",
        sizes: "512x512",
        src: "/kolu-logo.png",
        type: "image/png",
      },
    ],
    name: "Kolu — Business teammate",
    short_name: "Kolu",
    start_url: "/chat",
    theme_color: "#ffffff",
  };
}
