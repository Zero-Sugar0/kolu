import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: "#ffffff",
    description:
      "Yed is your business teammate: it plans, remembers, researches and gets work done with you.",
    display: "standalone",
    icons: [
      {
        purpose: "any",
        sizes: "512x512",
        src: "/yed-logo.png",
        type: "image/png",
      },
    ],
    name: "Yed — Business teammate",
    short_name: "Yed",
    start_url: "/chat",
    theme_color: "#ffffff",
  };
}
