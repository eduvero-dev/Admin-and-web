import type { NextConfig } from "next";
const nextPwa = require("@ducanh2912/next-pwa");

const withPWA = nextPwa.default({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  workboxOptions: {
    runtimeCaching: [
      {
        // Classroom iframe pages and their Google-backed API responses contain
        // identity, course, and submission context and must never be cached.
        urlPattern: /\/(?:api\/)?classroom(?:\/|$)/i,
        handler: "NetworkOnly",
        method: "GET",
      },
      {
        // Assessment responses can include roster and assessment data and must
        // never be written to the browser's offline cache.
        urlPattern: /\/api\/assessment(?:\/|$)/i,
        handler: "NetworkOnly",
        method: "GET",
      },
      ...nextPwa.runtimeCaching,
    ],
  },
});

const nextConfig: NextConfig = {
  allowedDevOrigins: ["local.eduvero.com"],
  async headers() {
    return [
      {
        source: "/classroom/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors https://classroom.google.com",
          },
          { key: "Cache-Control", value: "no-store, private" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/api/classroom/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, private" }],
      },
    ];
  },
};

export default withPWA(nextConfig);
