import type { MetadataRoute } from "next";

/** Lets owners add Welcly Studio to their phone's home screen (needed for notifications on iPhone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Welcly Studio",
    short_name: "Welcly",
    description: "Your shop's chatbot: conversations, leads and answers.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#fcfcfa",
    theme_color: "#1d1d1f",
    icons: [
      { src: "/brand/welcly-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/welcly-app-icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
