import type { MetadataRoute } from "next";

import { designTokens } from "@/theme/tokens";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thư viện UIT",
    short_name: "Thư viện UIT",
    description: "Tra cứu sách và quản lý thư viện",
    start_url: "/",
    display: "standalone",
    background_color: designTokens.color.semantic.light.background.canvas,
    theme_color: designTokens.color.semantic.light.primary.main,
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
