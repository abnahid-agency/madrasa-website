import type { NextConfig } from "next";

const imageKitEndpoint = process.env.IMAGEKIT_URL_ENDPOINT?.trim()
let imageKitPattern: {
  protocol: "https"
  hostname: string
  port: string
  pathname: string
} | null = null

if (imageKitEndpoint) {
  try {
    const endpoint = new URL(imageKitEndpoint)
    if (endpoint.protocol === "https:") {
      imageKitPattern = {
        protocol: "https",
        hostname: endpoint.hostname,
        port: endpoint.port,
        pathname: `${endpoint.pathname.replace(/\/+$/, "")}/**`,
      }
    }
  } catch {
    imageKitPattern = null
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "drive.google.com", pathname: "/uc" },
      ...(imageKitPattern ? [imageKitPattern] : []),
    ],
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
