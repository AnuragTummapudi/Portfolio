import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    // The standalone Astro export uses root-relative asset URLs. Give the
    // portfolio's existing files (including /scenes) priority on shared paths.
    return {
      beforeFiles: [{ source: "/ride", destination: "/ride/index.html" }],
      afterFiles: [],
      fallback: [
        {
          source: "/:dir(_astro|fonts|models|music|race|scenes|sounds|world)/:file*",
          destination: "/ride/:dir/:file*",
        },
        { source: "/resume.pdf", destination: "/ride/resume.pdf" },
        { source: "/favicon.svg", destination: "/ride/favicon.svg" },
      ],
    };
  },
};

export default nextConfig;
