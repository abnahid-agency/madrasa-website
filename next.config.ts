import type { NextConfig } from "next";

const imageKitEndpoint = process.env.IMAGEKIT_URL_ENDPOINT?.trim()
let imageKitPattern: {
  protocol: "https"
  hostname: string
  port: string
  pathname: string
} | null = null
let r2ImagePattern: {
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

if (process.env.R2_PUBLIC_BASE_URL?.trim()) {
  try {
    const endpoint = new URL(process.env.R2_PUBLIC_BASE_URL.trim())
    if (endpoint.protocol === "https:") {
      r2ImagePattern = {
        protocol: "https",
        hostname: endpoint.hostname,
        port: endpoint.port,
        pathname: `${endpoint.pathname.replace(/\/+$/, "")}/**`,
      }
    }
  } catch {
    r2ImagePattern = null
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "drive.google.com", pathname: "/uc" },
      { protocol: "https", hostname: "picsum.photos", pathname: "/seed/**" },
      ...(imageKitPattern ? [imageKitPattern] : []),
      ...(r2ImagePattern ? [r2ImagePattern] : []),
    ],
  },
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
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
