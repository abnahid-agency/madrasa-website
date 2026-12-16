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
  async headers() {
    const isDevelopment = process.env.NODE_ENV !== "production"
    const contentSecurityPolicy = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://api.imagekit.io https://upload.imagekit.io https://www.googleapis.com https://oauth2.googleapis.com",
      "frame-src 'self' https://drive.google.com https://accounts.google.com",
      "worker-src 'self' blob:",
    ].join("; ")

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          ...(isDevelopment
            ? []
            : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
        ],
      },
    ]
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "drive.google.com", pathname: "/uc" },
      { protocol: "https", hostname: "picsum.photos", pathname: "/seed/**" },
      { protocol: "https", hostname: "1sikufl2xa7fp7bw.public.blob.vercel-storage.com", pathname: "/**" },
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
